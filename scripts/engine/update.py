"""Ghép kết quả tính của 1 mã vào các file JSON của web (dùng chung cho build trên máy và trang admin)."""
import json
from production import chiso, SGA

# dòng biểu đồ bổ sung (không có trong file Excel): id dòng trong *_charts.json → tên chỉ số
EXTRA_ROWS = {'x1': SGA}
PARENT_KEYS = {'LNST cổ đông mẹ', 'VCSH cổ đông mẹ'}  # B199
# B202: chi phí theo yếu tố (thuyết minh) — quý DN không công bố Vietcap để 0 → ghi trống, không vẽ 0
ZERO_NULL = {'Chi phí nguyên vật liệu', 'Chi phí khấu hao', 'Chi phí bằng tiền khác', 'Chi phí nhân công', 'Chi phí dịch vụ mua ngoài'}
def _zn(lab, a): return [None if (lab in ZERO_NULL and v == 0) else v for v in a]

def _align(head, vals, target):
    """Đưa chuỗi theo tiêu đề 'head' về đúng thứ tự 'target' (thiếu -> None)."""
    pos = {str(h): i for i, h in enumerate(head)}
    return [vals[pos[str(t)]] if str(t) in pos and pos[str(t)] < len(vals) else None for t in target]

def _extend(lst, new, key=str):
    """Thêm các kỳ mới (chỉ nhận kỳ SAU kỳ cuối, vd. quý mới) vào cuối danh sách kỳ; trả số kỳ thêm."""
    have = {key(x) for x in lst}
    def order(x):
        s = key(x)
        return (int(s[3:]), int(s[1])) if s.startswith('Q') else (int(s), 0)
    last = order(lst[-1]) if lst else None
    add = [x for x in new if key(x) not in have and (last is None or order(x) > last)]
    lst.extend(add); return len(add)

def _qkey(q): return str(q).replace('/', ' ')

def production_code(model, vc, code, X, D=None, name=None):
    """Cập nhật 1 mã Sản xuất/BĐS: X = production_charts.json hoặc realestate_bctc.json (dict), D = production.json (hoặc None).
    Trả thống kê thay đổi."""
    rowlab = {**model['rowlabels'], **EXTRA_ROWS}
    want = set(rowlab.values()) | (set(D['series']) if D is not None else set())
    hq, q = chiso(model, vc, code, 'Q', want)
    hy, y = chiso(model, vc, code, 'Y', want)
    # kỳ mới
    nq = _extend(X['quarters'], [h.replace(' ', '/') for h in hq], key=_qkey)
    ny = _extend(X['years'], [int(h) for h in hy], key=str)
    if nq or ny:  # đệm None cho các mã khác
        for r in X['rows'].values():
            for k in ('v', 'y'):
                L = len(X['quarters']) if k == 'v' else len(X['years'])
                for c in r.get(k, {}): r[k][c] = (r[k][c] or []) + [None] * (L - len(r[k][c] or []))
    tq = [_qkey(x) for x in X['quarters']]
    changed = 0; total = 0
    for r, lab in rowlab.items():
        if r not in X['rows']: continue
        newv = _zn(lab, _align(hq, q.get(lab, []), tq)); newy = _zn(lab, _align(hy, y.get(lab, []), X['years']))
        old = X['rows'][r]['v'].get(code); oldy = X['rows'][r].get('y', {}).get(code)
        for a, b in zip(newv + newy, (old or [None] * len(newv)) + (oldy or [None] * len(newy))):
            total += 1
            if not same(a, b): changed += 1
        X['rows'][r]['v'][code] = newv; X['rows'][r].setdefault('y', {})[code] = newy
    if code not in X['codes']: X['codes'].append(code); X['codes'].sort()
    if name: X.setdefault('names', {})[code] = name
    X['asOf'] = _qkey(X['quarters'][-1])
    if D is not None:
        _extend(D['quarters'], hq, key=_qkey); _extend(D['years'], [int(h) for h in hy], key=str)
        for lab in D['series']:
            if lab in PARENT_KEYS: continue  # B199: do parent.py ghi (giữ số cũ, tự đệm độ dài)
            for k, L in (('series', D['quarters']), ('seriesY', D['years'])):
                for c in D[k][lab]: D[k][lab][c] = (D[k][lab][c] or []) + [None] * (len(L) - len(D[k][lab][c] or []))
            D['series'][lab][code] = _zn(lab, _align(hq, q.get(lab, []), [_qkey(x) for x in D['quarters']]))
            D['seriesY'].setdefault(lab, {})[code] = _zn(lab, _align(hy, y.get(lab, []), D['years']))
        if not any(e['code'] == code for e in D['entities']):
            D['entities'].append({'code': code, 'name': name or code}); D['entities'].sort(key=lambda e: e['code'])
        elif name:
            for e in D['entities']:
                if e['code'] == code: e['name'] = name
        D['asOf'] = D['quarters'][-1]
    return {'code': code, 'cells': total, 'changed': changed, 'newQuarters': nq, 'newYears': ny,
            'lastQuarter': hq[-1] if hq else None}

def same(a, b):
    if a is None or b is None: return a is None and b is None
    return abs(a - b) <= 1e-5 * max(1, abs(a), abs(b))
