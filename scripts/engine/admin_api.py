"""Điểm vào cho trang admin (Pyodide): nhận các file BCTC Vietcap đã đọc thành bảng, tính lại, trả các file JSON mới.
Cũng chạy được trên máy (python3) để kiểm tra."""
import json, copy
import fin
import realestate as RE
from production import chiso
from update import production_code, same
import parent  # B199: LNST / VCSH cổ đông mẹ cho ROE

SECTOR_FILES = {
    'bank': ('data/sectors/bank_charts.json', 'data/sectors/bank.json', 'data/engine/bank_model.json'),
    'securities': ('data/sectors/securities_charts.json', 'data/sectors/securities.json', 'data/engine/securities_model.json'),
}

def classify(code, ctx):
    if code in ctx['bank_codes']: return 'bank'
    if code in ctx['securities_codes']: return 'securities'
    if code in ctx['production_codes']: return 'production'
    if code in ctx['realestate_codes']: return 'realestate'
    return None

def _count(old, new):
    n = c = 0
    for k in ('v', 'y'):
        for a, b in zip((old or {}).get(k) or [], (new or {}).get(k) or []):
            if a is None and b is None: continue
            n += 1
            if not same(a, b) if (a is not None and b is not None) else True: c += 1
    return n, c

def run(jobs, load):
    """jobs: [{'code','vc','sector'(tuỳ chọn cho mã mới),'name'(tuỳ chọn)}]; load(path)->text.
    Trả {'files': {path: text}, 'report': [...]}"""
    files, report = {}, []
    cache = {}
    def J(path):
        if path not in cache: cache[path] = json.loads(load(path))
        return cache[path]
    ctx = {'bank_codes': J(SECTOR_FILES['bank'][2])['codes'], 'securities_codes': J(SECTOR_FILES['securities'][2])['codes'],
           'production_codes': J('data/sectors/production_charts.json')['codes'], 'realestate_codes': J('data/sectors/realestate_bctc.json')['codes']}
    fin_touched = {}
    done = []  # B199: (mã, ngành, vc) cập nhật thành công
    for job in jobs:
        code = job['code'].upper(); sec = classify(code, ctx) or job.get('sector')
        if sec is None:
            report.append({'code': code, 'status': 'new', 'msg': 'Mã mới — chọn ngành (Sản xuất / Bất động sản) và nhập tên đầy đủ'}); continue
        try:
            if sec in ('production', 'realestate'):
                pm = J('data/engine/production_model.json')
                X = J('data/sectors/production_charts.json' if sec == 'production' else 'data/sectors/realestate_bctc.json')
                D = J('data/sectors/production.json') if sec == 'production' else None
                if code not in X['codes'] and not job.get('name'):
                    report.append({'code': code, 'status': 'new', 'msg': 'Cần tên đầy đủ của công ty'}); continue
                st = production_code(pm, job['vc'], code, X, D, job.get('name'))
                done.append((code, sec, job['vc']))
                report.append({'code': code, 'sector': sec, 'status': 'ok', 'cells': st['cells'], 'changed': st['changed'],
                               'lastQuarter': st['lastQuarter'], 'new': code not in ctx[sec + '_codes']})
                files['data/sectors/production_charts.json' if sec == 'production' else 'data/sectors/realestate_bctc.json'] = True
                if D is not None: files['data/sectors/production.json'] = True
                if sec == 'realestate':  # tab Tổng quan / Chi tiết / So sánh của BĐS
                    hq, q = chiso(pm, job['vc'], code, 'Q', RE.WANT); hy, y = chiso(pm, job['vc'], code, 'Y', RE.WANT)
                    RE.set_code(J('data/sectors/realestate.json'), code, hq, q, [int(h) for h in hy], y, job.get('name') or X.get('names', {}).get(code))
                    files['data/sectors/realestate.json'] = True
            else:
                M = J(SECTOR_FILES[sec][2])
                if code not in M['codes']:
                    if not job.get('name'):
                        report.append({'code': code, 'status': 'new', 'msg': 'Cần tên đầy đủ của công ty'}); continue
                    st = fin.add_code(M, code, job['vc']); M.setdefault('entnames', {})[code] = job['name']
                else:
                    st = fin.update_code(M, code, job['vc'])
                fin_touched.setdefault(sec, []).append((code, st))
                if sec == 'bank': done.append((code, sec, job['vc']))
                files[SECTOR_FILES[sec][2]] = True
        except Exception as e:
            report.append({'code': code, 'sector': sec, 'status': 'error', 'msg': str(e)[:300]})
    for sec, lst in fin_touched.items():
        chp, dp, mp = SECTOR_FILES[sec]
        M = J(mp); ch_old = copy.deepcopy(J(chp))
        C = fin.compute(M, M['sheets'])
        fin.assemble(M, C, J(chp), J(dp))
        files[chp] = True; files[dp] = True
        for code, st in lst:
            n = c = 0
            for r, row in J(chp)['rows'].items():
                o, w = ch_old['rows'].get(r, {}), row
                for k in ('v', 'y'):
                    a = (o.get(k) or {}); b = (w.get(k) or {})
                    a = a.get(code) or a.get('*') or []; b = b.get(code) or b.get('*') or []
                    for x, y in zip(a, b):
                        if x is None and y is None: continue
                        n += 1
                        if x is None or y is None or not same(x, y): c += 1
            report.append({'code': code, 'sector': sec, 'status': 'ok', 'cells': n, 'changed': c,
                           'lastQuarter': J(chp)['quarters'][-1].replace('/', ' '), 'new': bool(st.get('new'))})
    for p in parent.apply(J, done, set(files)): files[p] = True  # B199
    out = {p: json.dumps(cache[p], ensure_ascii=False, separators=(',', ':')) for p in files}
    return {'files': out, 'report': report}
