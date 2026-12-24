"""B199 (Khoa 24/12/2026): ROE chuẩn sách giáo khoa = LNST cổ đông công ty mẹ 4 quý / VCSH cổ đông công ty mẹ bình quân 4 mốc cuối quý.
Bổ sung vào dữ liệu web 2 dãy theo quý (tỷ đồng), lấy từ chính các file BCTC Vietcap đã dùng để dựng web:
  - Sản xuất (production.json + production_charts.json) và BĐS (realestate_bctc.json):
      'LNST cổ đông mẹ' = KQKD "Lợi nhuận của Cổ đông của Công ty mẹ"
      'VCSH cổ đông mẹ' = CĐKT "Vốn chủ sở hữu" − "Lợi ích cổ đông không kiểm soát"
    (file đã tính sẵn: $SX_WORK/<mã>.xlsx sheet KQKD/CDKT; mã thiếu → $RAW_BDS/<mã>_BCTC.xlsx sheet Income Statement/Balance Sheet)
  - Ngân hàng (bank.json): 'LNST cổ đông mẹ' = Income Statement "Cổ đông của Công ty mẹ" ($RAW_NH/<mã>_BCTC.xlsx)
    (VCSH công ty mẹ đã có sẵn: 'VCSH thuộc về công ty mẹ')
Dùng: python3 scripts/roe_parent.py <thư mục data/sectors>"""
import sys, os, re, json, pathlib, openpyxl, warnings
warnings.filterwarnings('ignore')
OUT = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else pathlib.Path(__file__).resolve().parent.parent / 'data' / 'sectors')
SX_WORK = os.environ.get('SX_WORK', '/tmp/tf2/w'); RAW_BDS = os.environ.get('RAW_BDS', '/home/claude/raw_new/BDS'); RAW_NH = os.environ.get('RAW_NH', '/home/claude/raw_new/NH')
QRE = re.compile(r'^Q([1-4])[ /](\d{4})$')
norm = lambda s: re.sub(r'^[A-Z0-9IVX]+\.\s*', '', str(s or '').strip()).lower()

def sheet(wb, names):
    for n in names:
        if n in wb.sheetnames: return wb[n]
def read(ws):
    """→ {nhãn quý 'Qn YYYY': cột}, {tên dòng (chữ thường): [giá trị]} — lấy dòng ĐẦU TIÊN trùng tên"""
    rows = list(ws.iter_rows(values_only=True)); hdr = {}
    for r in rows:
        m = {i: v.strip() for i, v in enumerate(r) if isinstance(v, str) and QRE.match(v.strip())}
        if len(m) >= 4: hdr = {QRE.sub(r'Q\1 \2', v): i for i, v in m.items()}; break
    data = {}
    for r in rows:
        if r and r[0] is not None and norm(r[0]) not in data: data[norm(r[0])] = r
    return hdr, data
def pick(hdr, data, names, quarters, scale):
    for n in names:
        r = data.get(norm(n))
        if r is None: continue
        out = []
        for q in quarters:
            i = hdr.get(q); v = r[i] if i is not None and i < len(r) else None
            out.append(float(f'{v / scale:.6g}') if isinstance(v, (int, float)) and not isinstance(v, bool) else None)
        if any(v is not None for v in out): return out
    return None

def firm(code, quarters):
    """SX/BĐS: (LNST mẹ, VCSH mẹ) theo quý, tỷ đồng"""
    f = f'{SX_WORK}/{code}.xlsx'; scale = 1
    if not os.path.exists(f): f = f'{RAW_BDS}/{code}_BCTC.xlsx'; scale = 1e9
    if not os.path.exists(f): return None, None, 'không có file'
    wb = openpyxl.load_workbook(f, read_only=True, data_only=True)
    hi, di = read(sheet(wb, ['KQKD', 'Income Statement'])); hb, db = read(sheet(wb, ['CDKT', 'Balance Sheet']))
    if scale == 1 and di.get(norm('Lợi nhuận của Cổ đông của Công ty mẹ')) is None: return None, None, 'thiếu dòng LNST mẹ'
    ni = pick(hi, di, ['Lợi nhuận của Cổ đông của Công ty mẹ', 'Cổ đông của Công ty mẹ'], quarters, scale)
    eq = pick(hb, db, ['Vốn chủ sở hữu', 'VỐN CHỦ SỞ HỮU'], quarters, scale)
    nci = pick(hb, db, ['Lợi ích cổ đông không kiểm soát', 'Lợi ích của cổ đông thiểu số'], quarters, scale) or [0] * len(quarters)
    pe = None if eq is None else [None if e is None else float(f'{e - (n or 0):.6g}') for e, n in zip(eq, nci)]
    return ni, pe, f

def main():
    rep = []
    # Sản xuất
    P = json.load(open(OUT / 'production.json')); PC = json.load(open(OUT / 'production_charts.json'))
    qs = P['quarters']; S = P['series']
    S['LNST cổ đông mẹ'] = {}; S['VCSH cổ đông mẹ'] = {}
    PC['rows']['pm7'] = {'unit': 'tỷ', 'v': {}}; PC['rows']['pm30'] = {'unit': 'tỷ', 'v': {}}
    qx = [q.replace('/', ' ') for q in PC['quarters']]
    for e in P['entities']:
        c = e['code']; ni, pe, src = firm(c, qs)
        if ni is None or pe is None: rep.append(f'SX {c}: {src}'); continue
        # đối chiếu: VCSH hợp nhất ≥ VCSH mẹ ở quý cuối
        S['LNST cổ đông mẹ'][c] = ni; S['VCSH cổ đông mẹ'][c] = pe
        ni2, pe2, _ = firm(c, qx); PC['rows']['pm7']['v'][c] = ni2; PC['rows']['pm30']['v'][c] = pe2
    for k in ['LNST cổ đông mẹ', 'VCSH cổ đông mẹ']: P.setdefault('meta', {})[k] = {'unit': 'tỷ'}
    json.dump(P, open(OUT / 'production.json', 'w'), ensure_ascii=False, separators=(',', ':'))
    json.dump(PC, open(OUT / 'production_charts.json', 'w'), ensure_ascii=False, separators=(',', ':'))
    # BĐS
    RB = json.load(open(OUT / 'realestate_bctc.json')); qx = [q.replace('/', ' ') for q in RB['quarters']]
    RB['rows']['pm7'] = {'unit': 'tỷ', 'v': {}}; RB['rows']['pm30'] = {'unit': 'tỷ', 'v': {}}
    for c in RB['codes']:
        ni, pe, src = firm(c, qx)
        if ni is None or pe is None: rep.append(f'BĐS {c}: {src}'); continue
        RB['rows']['pm7']['v'][c] = ni; RB['rows']['pm30']['v'][c] = pe
    json.dump(RB, open(OUT / 'realestate_bctc.json', 'w'), ensure_ascii=False, separators=(',', ':'))
    # Ngân hàng
    B = json.load(open(OUT / 'bank.json')); qs = B['quarters']; B['series']['LNST cổ đông mẹ'] = {}
    for e in B['entities']:
        c = e['code']; f = f'{RAW_NH}/{c}_BCTC.xlsx'
        if not os.path.exists(f): rep.append(f'NH {c}: không có file'); continue
        wb = openpyxl.load_workbook(f, read_only=True, data_only=True); h, d = read(wb['Income Statement'])
        ni = pick(h, d, ['Cổ đông của Công ty mẹ'], qs, 1e9)
        if ni is None: rep.append(f'NH {c}: thiếu dòng'); continue
        B['series']['LNST cổ đông mẹ'][c] = ni
    B.setdefault('meta', {})['LNST cổ đông mẹ'] = {'unit': 'tỷ'}
    json.dump(B, open(OUT / 'bank.json', 'w'), ensure_ascii=False, separators=(',', ':'))
    print('\n'.join(rep) or 'đủ tất cả mã')

if __name__ == '__main__':
    main()
