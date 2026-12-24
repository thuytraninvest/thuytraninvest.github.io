"""B199 (Khoa 24/12/2026): lấy LNST cổ đông công ty mẹ + VCSH cổ đông công ty mẹ từ file BCTC Vietcap (đã đọc thành {sheet: [dòng]})
và ghi vào dữ liệu web để tính ROE chuẩn sách giáo khoa (LNST mẹ 4 quý / VCSH mẹ bình quân 4 mốc cuối quý).
  - Sản xuất: production.json series 'LNST cổ đông mẹ', 'VCSH cổ đông mẹ' + production_charts.json dòng pm7 / pm30
  - BĐS:      realestate_bctc.json dòng pm7 / pm30
  - Ngân hàng: bank.json series 'LNST cổ đông mẹ' (VCSH công ty mẹ đã có sẵn)
Đơn vị tỷ đồng. Gọi sau khi các bước cập nhật khác đã chạy xong (admin_api.run)."""
import re
QRE = re.compile(r'^Q([1-4])[ /](\d{4})$')
NI = ['lợi nhuận của cổ đông của công ty mẹ', 'cổ đông của công ty mẹ', 'lợi nhuận sau thuế của cổ đông công ty mẹ']
EQ = ['vốn chủ sở hữu']
NCI = ['lợi ích cổ đông không kiểm soát', 'lợi ích của cổ đông thiểu số']
lab = lambda x: re.sub(r'^[A-Z0-9IVX]+\.\s*', '', str(x).strip()).lower() if x is not None else None
num = lambda v: float(f'{v / 1e9:.6g}') if isinstance(v, (int, float)) and not isinstance(v, bool) else None

def _read(R):
    hdr = {}
    for r in R[:20]:
        m = {j: str(h).strip() for j, h in enumerate(r or []) if isinstance(h, str) and QRE.match(str(h).strip())}
        if len(m) >= 2: hdr = {QRE.sub(r'Q\1 \2', h): j for j, h in m.items()}; break
    rows = {}
    for r in R:
        if r and r[0] is not None and lab(r[0]) not in rows: rows[lab(r[0])] = r
    return hdr, rows
def _pick(hdr, rows, names, quarters):
    for n in names:
        r = rows.get(n)
        if r is None: continue
        out = [num(r[hdr[q]]) if q in hdr and hdr[q] < len(r) else None for q in quarters]
        if any(v is not None for v in out): return out
    return None

def series(vc, quarters):
    """→ (LNST mẹ, VCSH mẹ) theo danh sách quý 'Qn YYYY' (None nếu thiếu)"""
    qk = [str(q).replace('/', ' ') for q in quarters]
    ni = pe = None
    if vc.get('Income Statement'):
        h, r = _read(vc['Income Statement']); ni = _pick(h, r, NI, qk)
    if vc.get('Balance Sheet'):
        h, r = _read(vc['Balance Sheet']); eq = _pick(h, r, EQ, qk); nci = _pick(h, r, NCI, qk) or [0] * len(qk)
        if eq: pe = [None if e is None else float(f'{e - (n or 0):.6g}') for e, n in zip(eq, nci)]
    return ni, pe

def _pad_series(d, L):
    for c in list(d): d[c] = (d[c] or []) + [None] * (L - len(d[c] or []))
def _merge(old, new):
    """giữ số cũ ở các quý file Vietcap mới không có (file chỉ chứa vài năm gần nhất)"""
    if not old: return new
    return [n if n is not None else (old[i] if i < len(old) else None) for i, n in enumerate(new)]

def apply(J, done, written=()):
    """done: [(code, sector, vc)] các mã vừa cập nhật thành công. Trả danh sách đường dẫn file đã sửa."""
    touched = set()
    for code, sec, vc in done:
        if sec == 'production':
            D = J('data/sectors/production.json'); X = J('data/sectors/production_charts.json')
            ni, pe = series(vc, D['quarters'])
            if ni and pe:
                for k, v in (('LNST cổ đông mẹ', ni), ('VCSH cổ đông mẹ', pe)):
                    S = D['series'].setdefault(k, {}); _pad_series(S, len(D['quarters'])); S[code] = _merge(S.get(code), v)
                    D.setdefault('meta', {}).setdefault(k, {'unit': 'tỷ'})
                touched.add('data/sectors/production.json')
            ni, pe = series(vc, X['quarters'])
            if ni and pe:
                for r, v in (('pm7', ni), ('pm30', pe)):
                    row = X['rows'].setdefault(r, {'unit': 'tỷ', 'v': {}}); _pad_series(row['v'], len(X['quarters'])); row['v'][code] = _merge(row['v'].get(code), v)
                touched.add('data/sectors/production_charts.json')
        elif sec == 'realestate':
            X = J('data/sectors/realestate_bctc.json'); ni, pe = series(vc, X['quarters'])
            if ni and pe:
                for r, v in (('pm7', ni), ('pm30', pe)):
                    row = X['rows'].setdefault(r, {'unit': 'tỷ', 'v': {}}); _pad_series(row['v'], len(X['quarters'])); row['v'][code] = _merge(row['v'].get(code), v)
                touched.add('data/sectors/realestate_bctc.json')
        elif sec == 'bank':
            D = J('data/sectors/bank.json'); ni, _ = series(vc, D['quarters'])
            if ni:
                S = D['series'].setdefault('LNST cổ đông mẹ', {}); _pad_series(S, len(D['quarters'])); S[code] = _merge(S.get(code), ni)
                D.setdefault('meta', {}).setdefault('LNST cổ đông mẹ', {'unit': 'tỷ'})
                touched.add('data/sectors/bank.json')
    # mã KHÔNG cập nhật quý này: đệm None cho đủ độ dài khi danh sách quý dài thêm (mọi file sẽ được ghi)
    for p, keys in (('data/sectors/production.json', ['LNST cổ đông mẹ', 'VCSH cổ đông mẹ']), ('data/sectors/bank.json', ['LNST cổ đông mẹ'])):
        if p in touched or p in written:
            D = J(p)
            for k in keys: _pad_series(D['series'].get(k, {}), len(D['quarters']))
    for p in ('data/sectors/production_charts.json', 'data/sectors/realestate_bctc.json'):
        if p in touched or p in written:
            X = J(p)
            for r in ('pm7', 'pm30'): _pad_series(X['rows'].get(r, {}).get('v', {}), len(X['quarters']))
    return sorted(touched)
