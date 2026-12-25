"""B202 (Khoa 25/12/2026) — sửa 2 chỉ số Sản xuất / BĐS tính sai từ công thức gốc:
  1) Khả năng thanh toán lãi vay = EBIT / |chi phí lãi vay|, EBIT = LNTT + |chi phí lãi vay|
     (công thức cũ lấy LNTT + chi phí lãi vay (số âm) = LNTT − lãi vay → thấp hơn đúng 2 lần)
  2) Dòng tiền thuần HĐKD trước lãi vay = CFO + lãi vay thực trả (công thức cũ lấy CFO − lãi vay thực trả)
Nguồn LNTT, chi phí lãi vay: KQKD trong file tính sẵn $SX_WORK/<mã>.xlsx (thiếu → BCTC gốc $RAW_BDS/<mã>_BCTC.xlsx).
Ghi chú: sau khi chạy, số NĂM của dòng 32 được đặt lại = số cũ + 2 (theo BCTC năm, khớp engine).
Dùng: python3 scripts/fix_b202.py <thư mục data/sectors>"""
import sys, os, json, pathlib, openpyxl, warnings, re
warnings.filterwarnings('ignore')
OUT = pathlib.Path(sys.argv[1]); SX_WORK = os.environ.get('SX_WORK', '/tmp/tf2/w'); RAW_BDS = os.environ.get('RAW_BDS', '/home/claude/raw_new/BDS')
QRE = re.compile(r'^Q([1-4])[ /](\d{4})$')

def kq(code):
    """→ {'Qn YYYY': (LNTT, chi phí lãi vay)} tỷ đồng"""
    f = f'{SX_WORK}/{code}.xlsx'
    if os.path.exists(f):
        rows = list(openpyxl.load_workbook(f, read_only=True, data_only=True)['KQKD'].iter_rows(values_only=True)); h = rows[0]
        pbt, it = rows[17], rows[8]; sc = 1
    else:
        f = f'{RAW_BDS}/{code}_BCTC.xlsx'
        if not os.path.exists(f): return {}
        rows = list(openpyxl.load_workbook(f, read_only=True, data_only=True)['Income Statement'].iter_rows(values_only=True)); h = rows[10]
        lab = {str(r[0]).strip(): r for r in rows if r and r[0]}
        pbt = lab.get('Tổng lợi nhuận kế toán trước thuế') or lab.get('Lợi nhuận kế toán trước thuế'); it = lab.get('Trong đó: Chi phí lãi vay') or lab.get('Chi phí lãi vay'); sc = 1e9
        if not pbt or not it: return {}
    out = {}
    for j, x in enumerate(h):
        if isinstance(x, str) and QRE.match(x.strip()):
            a, b = pbt[j] if j < len(pbt) else None, it[j] if j < len(it) else None
            out[QRE.sub(r'Q\1 \2', x.strip())] = (a / sc if isinstance(a, (int, float)) else None, b / sc if isinstance(b, (int, float)) else None)
    return out

def cov(p, i):
    return None if p is None or not i else round((p + abs(i)) / abs(i), 6)

def main():
    stat = {'q': 0, 'q_oldmatch': 0, 'y': 0}
    def fix_cov(get_q, set_q, get_y, set_y, codes, quarters, years):
        for c in codes:
            K = kq(c)
            if not K: continue
            for j, q in enumerate(quarters):
                p, i = K.get(q.replace('/', ' '), (None, None)); v = cov(p, i); old = get_q(c, j) if get_q else None
                if v is None: continue
                if old is not None and i and abs(old - ((p + i) / -i)) <= max(0.01, abs(old) * 0.001): stat['q_oldmatch'] += 1
                set_q(c, j, v); stat['q'] += 1
            for j, y in enumerate(years):
                qs = [K.get(f'Q{k} {y}') for k in range(1, 5)]
                if any(x is None or x[0] is None or x[1] is None for x in qs): continue
                v = cov(sum(x[0] for x in qs), sum(x[1] for x in qs))
                if v is not None: set_y(c, j, v); stat['y'] += 1
    # Sản xuất
    P = json.load(open(OUT / 'production.json')); S, SY = P['series'], P['seriesY']; k = 'Khả năng thanh toán lãi vay'
    def setter(d, c, j, v):
        a = d.setdefault(c, []); a.extend([None] * (j + 1 - len(a))); a[j] = v
    fix_cov(lambda c, j: (S[k].get(c) or [])[j] if j < len(S[k].get(c) or []) else None, lambda c, j, v: setter(S[k], c, j, v),
            None, lambda c, j, v: setter(SY[k], c, j, v), [e['code'] for e in P['entities']], P['quarters'], P['years'])
    a, b, t = 'Dòng tiền thuần từ HĐKD', 'Lãi vay thực trả', 'Dòng tiền thuần HĐKD trước lãi vay'
    for SS in (S, SY):
        for c in SS.get(t, {}):
            x, y = SS[a].get(c) or [], SS[b].get(c) or []
            SS[t][c] = [None if (i >= len(x) or x[i] is None) else round(x[i] + (y[i] if i < len(y) and y[i] is not None else 0), 6) for i in range(len(SS[t][c]))]
    json.dump(P, open(OUT / 'production.json', 'w'), ensure_ascii=False, separators=(',', ':'))
    # file biểu đồ Sản xuất + BĐS (dòng 32 = khả năng thanh toán lãi vay; 112 = 111 + 110)
    for fn in ('production_charts.json', 'realestate_bctc.json'):
        X = json.load(open(OUT / fn)); R = X['rows']
        fix_cov(None, lambda c, j, v: setter(R['32']['v'], c, j, v), None, lambda c, j, v: setter(R['32'].setdefault('y', {}), c, j, v),
                list(R['32']['v'].keys()), X['quarters'], X['years'])
        for key in ('v', 'y'):
            for c, arr in R['112'].get(key, {}).items():
                x, y = R['111'][key].get(c) or [], R['110'][key].get(c) or []
                R['112'][key][c] = [None if (i >= len(x) or x[i] is None) else round(x[i] + (y[i] if i < len(y) and y[i] is not None else 0), 6) for i in range(len(arr))]
        json.dump(X, open(OUT / fn, 'w'), ensure_ascii=False, separators=(',', ':'))
    print(stat)

if __name__ == '__main__':
    main()
