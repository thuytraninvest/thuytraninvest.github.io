// Mục SỐ LIỆU: /so-lieu/<ngành>/<tong-quan|chi-tiet|so-sanh>
import { $, el, segControl, kpiCard, getJSON } from '../lib/dom.js?v=202701011539';
import { fmt, withUnit, qLabel, pctChg, chgHtml } from '../lib/format.js?v=202701011539';
import { C, draw, dropCharts, chartCard, barDs, lineDs, axisOpts, xCat, yCat, tipLabel, seriesTable, legendItem } from '../lib/charts.js?v=202701011539';
import { render as renderSecOverview, pbRoeDraw, pbHist } from './sec-overview.js?v=202701011539'; // B209: tab Tổng quan chứng khoán
import { SECTORS, sectorBySlug } from '../sectors/index.js?v=202701011539';
import { navigate, setUrl, link } from '../router.js?v=202701011539';
import { xlDraw, trimLabels, PAL } from '../lib/xlchart.js?v=202701011539';
import { withAbbr, RENAME } from '../lib/abbr.js?v=202701011539';

export const TABS = [['tong-quan', 'Ngành'], ['chi-tiet', 'Chi tiết'], ['so-sanh', 'So sánh']];
const cache = {}, ST = {};
let D, SC, st, XL = null, CFG = null, VIEW = {}, tabs = TABS;

const TEMPLATE = `
<div class="subbar"><div class="subbar-in">
  <h1 class="subbar-t" id="sb-title"></h1>
  <nav class="tabs" id="data-tabs"></nav>
  <div class="sb-search" id="sb-search"></div>
</div></div>
<main>
  <section id="p-tong-quan">
    <div class="page-h"><div><h2 id="ov-title"></h2><p id="ov-sub"></p></div></div>
    <div class="grid g4" id="ov-kpis"></div>
    <div class="grid g2 ov-main">
      <div class="card" id="card-rank">
        <div class="card-h"><div><h3>Xếp hạng theo chỉ số</h3><div class="sub" id="rank-sub"></div></div>
          <select id="rank-metric" aria-label="Chọn chỉ số xếp hạng"></select></div>
        <div class="legend" id="rank-legend"></div>
        <div class="chart-box tall"><canvas id="rank-chart"></canvas></div>
      </div>
      <div class="card" id="card-ovc">
        <div class="card-h"><div><h3 id="ovc-title"></h3><div class="sub" id="ovc-sub"></div></div>
          <button class="linkbtn" data-table-for="ovc-chart">Xem bảng</button></div>
        <div class="chart-box tall"><canvas id="ovc-chart"></canvas></div>
        <div class="data-table hidden" id="ovc-chart-table"></div>
      </div>
    </div>
    <div id="ov-extras"></div>
    <div id="ov-table-block">
    <div class="section-t" id="ov-table-title"></div>
    <div class="filters" id="seg-row"><span class="flabel">Nhóm</span><div class="seg" id="seg-filter"></div></div>
    <p class="note" style="margin:-6px 0 10px">Bấm vào một dòng để xem chi tiết.</p>
    <div class="card tbl-wrap"><table id="ov-table"></table></div>
    </div>
  </section>
  <section id="p-nganh" class="hidden">
    <div class="filters"><span class="flabel">Kỳ</span><div class="seg" id="ng-freq"><button data-v="Q">Theo quý</button><button data-v="Y">Theo năm</button></div></div>
    <div class="filters hidden" id="ng-range-row"><span class="flabel">Khoảng</span><div class="seg" id="ng-range"><button data-v="3">3 năm</button><button data-v="5">5 năm</button><button data-v="99">Tất cả</button></div></div>
    <div class="page-h"><div><h2 id="ng-title"></h2><p id="ng-sub"></p></div>
      <select id="ng-metric" aria-label="Chọn chỉ số"></select></div>
    <div class="grid g2" id="ng-charts"></div>
  </section>
  <section id="p-co-cau" class="hidden">
    <div class="page-h"><div><h2 id="cc-title"></h2><p id="cc-sub"></p></div>
      <select id="cc-metric" aria-label="Chọn chỉ số cơ cấu"></select></div>
    <div class="grid g2" id="cc-charts"></div>
  </section>
  <section id="p-chi-tiet" class="hidden">
    <div class="filters">
      <span class="flabel">Mã</span><div id="ent-chips"></div>
      <span class="flabel">Kỳ</span>
      <div class="seg" id="freq-seg" data-k="freq"><button data-v="Q">Theo quý</button><button data-v="Y">Theo năm</button></div>
      <span class="flabel">Khoảng</span>
      <div class="seg" id="range-seg"><button data-v="3">3 năm</button><button data-v="5">5 năm</button><button data-v="99">Tất cả</button></div>
    </div>
    <div class="bank-h"><h2 id="ent-name"></h2></div>
    <div class="grid g6" id="ent-kpis"></div>
    <div class="filters" style="margin-top:20px"><span class="flabel">Nhóm chỉ số</span><div class="chips" id="cat-chips"></div></div>
    <div class="grid g3" id="ent-charts"></div>
    <div id="grp-extras"></div>
    <div id="dt-extras"></div>
  </section>
  <section id="p-bctc" class="hidden">
    <div class="filters"><span class="flabel">Mã</span><div id="bc2-chips"></div><span class="flabel">Kỳ</span><div class="seg" id="bc2-freq"><button data-v="Q">Theo quý</button><button data-v="Y">Theo năm</button></div><span class="flabel">Khoảng</span><div class="seg" id="bc2-range"><button data-v="3">3 năm</button><button data-v="5">5 năm</button><button data-v="99">Tất cả</button></div></div>
    <div class="page-h"><div><h2 id="bc2-name"></h2><p id="bc2-sub">Biểu đồ dựng theo File Sản xuất · số liệu theo quý, tỷ đồng</p></div></div>
    <div class="filters"><span class="flabel">Nhóm chỉ số</span><div class="chips" id="bc2-cats"></div></div>
    <div class="grid g3" id="bc2-charts"></div>
  </section>
  <section id="p-so-sanh" class="hidden">
    <div class="filters hidden" id="cmp-mode-row"><span class="flabel">Kiểu</span><div class="seg" id="cmp-mode"><button data-v="r">Xếp hạng</button><button data-v="t">Theo thời gian</button></div></div>
    <div id="cmp-rank" class="hidden">
    <div class="filters"><span class="flabel">Kỳ</span><div class="seg" id="rk-freq"><button data-v="Q">Theo quý</button><button data-v="Y">Theo năm</button></div></div>
    <div class="page-h"><div><h2 id="rk-title"></h2><p id="rk-sub"></p></div>
      <select id="rk-metric" aria-label="Chọn chỉ số xếp hạng"></select></div>
    <div class="grid g2" id="rk-charts"></div>
    <div id="rk-table-block" class="hidden"><div class="section-t" id="rk-table-title"></div>
      <p class="note" style="margin:-6px 0 10px">Bấm vào một dòng để xem chi tiết.</p>
      <div class="card tbl-wrap"><table id="rk-table"></table></div></div>
    </div>
    <div id="cmp-time">
    <div class="page-h"><div><h2 id="cmp-h"></h2><p id="cmp-hint">Chọn tối đa 3 mã và một chỉ số.</p></div></div>
    <div class="filters"><span class="flabel">Mã</span><div class="chips" id="cmp-chips"></div></div>
    <div class="filters">
      <span class="flabel">Chỉ số</span><select id="cmp-metric" aria-label="Chọn chỉ số so sánh"></select>
      <span class="flabel">Kỳ</span><div class="seg" id="cmp-freq"><button data-v="Q">Theo quý</button><button data-v="Y">Theo năm</button></div>
      <span class="flabel">Khoảng</span>
      <div class="seg" id="cmp-range"><button data-v="3">3 năm</button><button data-v="5">5 năm</button><button data-v="99">Tất cả</button></div>
    </div>
    <div class="card" id="card-cmp">
      <div class="card-h"><div><h3 id="cmp-title"></h3><div class="sub" id="cmp-sub"></div></div><button class="linkbtn" data-table-for="cmp-chart">Xem bảng</button></div>
      <div class="legend" id="cmp-legend"></div>
      <div class="chart-box tall"><canvas id="cmp-chart"></canvas></div>
      <div class="data-table hidden" id="cmp-chart-table"></div>
    </div>
    <div id="cmp-table-block"><div class="section-t">Chỉ số kỳ gần nhất</div>
    <div class="card tbl-wrap"><table id="cmp-table"></table></div></div>
    </div>
  </section>
</main>`;

/* ---------- truy xuất dữ liệu ---------- */
export async function loadSector(key) {
  if (!cache[key]) { cache[key] = await getJSON(`data/sectors/${key}.json`); if (key === 'securities') fixFunding(cache[key]); fixGrowth(cache[key], key); }
  return cache[key];
}
/* B202 (Khoa 25/12/2026): tăng trưởng YoY khi kỳ gốc LỖ hoặc = 0 → bỏ số (cùng chuẩn B189), tránh % sai dấu/vô nghĩa
   (vd NVB, PCB, SGB, ABB, VDS, ORS). Kỳ gốc: cùng quý năm trước (series), năm trước (seriesY). CTCK dùng dấu biên LN (doanh thu luôn > 0). */
const GROWTH_BASE = {
  bank: { 'Tăng trưởng NII YoY (%)': 'Thu nhập lãi thuần (NII)', 'Tăng trưởng NonII YoY (%)': 'Thu nhập ngoài lãi (NonII)',
    'Tăng trưởng TOI YoY (%)': 'Tổng thu nhập hoạt động (TOI)', 'Tăng trưởng LNTT YoY (%)': 'Lợi nhuận trước thuế (PBT)' },
  securities: { 'Tăng trưởng LNTT YoY (%)': 'Biên LNTT (%)', 'Tăng trưởng LNST YoY (%)': 'Biên LNST (%)' },
  production: { 'Tăng trưởng doanh thu YoY': 'Doanh thu thuần', 'Tăng trưởng LNG YoY': 'Lợi nhuận gộp', 'Tăng trưởng LNST YoY': 'Lợi nhuận ròng' } };
function fixGrowth(d, key) {
  const M = GROWTH_BASE[key]; if (!M || !d) return;
  [['series', 4], ['seriesY', 1]].forEach(([part, lag]) => {
    const S = d[part]; if (!S) return;
    Object.entries(M).forEach(([g, b]) => {
      if (!S[g] || !S[b]) return;
      Object.keys(S[g]).forEach((c) => { const base = S[b][c] || [];
        S[g][c] = (S[g][c] || []).map((v, i) => { const x = base[i - lag]; return v != null && x != null && x <= 0 ? null : v; }); });
    });
  });
}
/* CTCK: Funding cost trong file là số âm theo quý → hiển thị số dương quy năm, = Margin rate − Margin spread
   (khớp chart tab Ngành); số năm = bình quân 4 quý của năm. */
function fixFunding(d) {
  /* B202 (25/12/2026): file đã lưu Funding cost dương, quy năm (= |chi phí lãi vay| × 4 / nợ vay) và Margin spread = Margin rate − Funding cost → không tính lại */
  return;
  const S = d.series || {}, mr = S['Margin rate (%)'], sp = S['Margin spread (%)'], F = 'Funding cost (%)';
  if (!mr || !sp || !S[F]) return;
  const nf = {};
  Object.keys(S[F]).forEach((c) => { nf[c] = d.quarters.map((_, i) => { const a = (mr[c] || [])[i], b = (sp[c] || [])[i];
    return a != null && b != null && a !== 0 ? a - b : null; }); });
  S[F] = nf;
  if (d.seriesY && d.seriesY[F] && d.years) {
    const ny = {};
    Object.keys(nf).forEach((c) => { ny[c] = d.years.map((y) => { const v = d.quarters.map((q, i) => (q.endsWith(' ' + y) ? nf[c][i] : null)).filter((x) => x != null);
      return v.length ? v.reduce((s, x) => s + x, 0) / v.length : null; }); });
    d.seriesY[F] = ny;
  }
}
/* B173 (Khoa 22/12): CTCK — ROE/ROA theo quý (chưa quy năm) đổi thành 4 QUÝ GẦN NHẤT (giống khoanguyeninvest.vn):
   ROE = LNST 4 quý / VCSH công ty mẹ bình quân 4 mốc cuối quý; ROA = LNST 4 quý / tổng tài sản bình quân 4 mốc (B174, Khoa 22/12).
   LNST quý = Biên LNST (dòng 167) × DT hoạt động (dòng 180); tổng tài sản = (Tổng tài sản / VCSH) × VCSH.
   Thay trong D.series nên so sánh/xếp hạng/ô chỉ số/ROE & P/B dùng chung; số năm (seriesY) giữ nguyên. */
function ttmSec(d, x) {
  if (!d || d.__ttm || !x || !x.rows || !x.rows['167'] || !x.rows['180']) return; d.__ttm = true;
  const S = d.series, EQ = S['VCSH thuộc về cổ đông công ty mẹ'] || {}, LV = S['Tổng tài sản / VCSH (%)'] || {};
  const at = (a, q) => { const j = d.quarters.indexOf(q.replace('/', ' ')); return a && j >= 0 ? a[j] : null; };
  const calc = (c) => { const XQ = x.quarters, e = XQ.map((q) => at(EQ[c], q)), ta = XQ.map((q, i) => { const l = at(LV[c], q); return l == null || e[i] == null ? null : l * e[i]; });
    const ni = XQ.map((_, i) => { const m = (x.rows['167'].v[c] || [])[i], r = (x.rows['180'].v[c] || [])[i]; return m == null || r == null ? null : m * r; });
    const roll = (den) => XQ.map((_, i) => { if (i < 4) return null; const n4 = ni.slice(i - 3, i + 1), d4 = den.slice(i - 3, i + 1); // B174: 4 mốc cuối quý (khớp khoanguyeninvest)
      if (n4.some((v) => v == null) || d4.some((v) => v == null)) return null; const dv = d4.reduce((t, v) => t + v, 0) / 4; return dv > 0 ? n4.reduce((t, v) => t + v, 0) / dv : null; });
    return { roe: roll(e), roa: roll(ta) }; };
  const R = {}; x.codes.forEach((c) => { R[c] = calc(c); });
  // dòng 155/153 của XL giữ số TỪNG QUÝ: chart Chi tiết ROE/ROA (B107) tự tính 4 quý và vẽ thêm đường từng quý
  [['ROE (%)', 'roe'], ['ROA (%)', 'roa']].forEach(([n, k]) => { if (!S[n]) return; Object.keys(S[n]).forEach((c) => { if (!R[c]) return;
    S[n][c] = d.quarters.map((q) => { const i = x.quarters.indexOf(q.replace(' ', '/')); return i < 0 ? null : R[c][k][i]; }); }); });
  // dòng "TB ngành" (nếu còn hiện ở đâu đó) = bình quân các CTCK có số
  ['ROE (%)', 'ROA (%)'].forEach((n) => { if (S[n] && S[n].TB) S[n].TB = d.quarters.map((_, j) => { const v = x.codes.map((c) => (S[n][c] || [])[j]).filter((t) => t != null); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; }); });
}
/* B178 (Khoa 22/12): SX & BĐS — chart Chi tiết "Hiệu quả sử dụng vốn" đọc dòng 10 (ROA) / 11 (ROE) của file Excel = LNST 1 quý × 4.
   Đổi số theo quý sang 4 QUÝ GẦN NHẤT: LN ròng (dòng 7) 4 quý / bình quân 4 mốc VCSH (dòng 30) hoặc tổng tài sản (dòng 75). Số năm (.y) giữ nguyên. */
function ttmXL(x) {
  if (!x || x.__ttm || !x.rows || !x.rows['7'] || !x.rows['30'] || !x.rows['75']) return; x.__ttm = true;
  const R = x.rows, roll = (n, den) => n.map((_, i) => { if (i < 3) return null; let a = 0, b = 0; for (let j = i - 3; j <= i; j++) { if (n[j] == null || den[j] == null) return null; a += n[j]; b += den[j]; } return b > 0 ? a / (b / 4) : null; });
  // B199 (Khoa 24/12): ROE chuẩn sách giáo khoa — LNST cổ đông mẹ (pm7) / VCSH cổ đông mẹ (pm30); thiếu thì dùng số hợp nhất như cũ. ROA giữ hợp nhất
  const pm = (id, c) => (R[id] && R[id].v[c]) || null;
  [['10', '75'], ['11', '30']].forEach(([r, d]) => { if (!R[r]) return; Object.keys(R[r].v).forEach((c) => { const par = r === '11' && pm('pm7', c) && pm('pm30', c);
    const n = par ? pm('pm7', c) : R['7'].v[c], den = par ? pm('pm30', c) : R[d].v[c]; if (n && den) R[r].v[c] = roll(n, den); }); });
  (x.detail || []).forEach((c) => c.parts.forEach((p) => p.series.forEach((sr) => { if (String(sr.row) === '10' && sr.name === 'ROA') sr.name = 'ROA (4 quý)'; if (String(sr.row) === '11' && sr.name === 'ROE') sr.name = 'ROE (4 quý)'; })));
}
/* B176 (Khoa 22/12): Sản xuất — ROE/ROA trong file là LNST 1 quý × 4 / bình quân đầu–cuối quý; đổi sang 4 QUÝ GẦN NHẤT cho đồng bộ NH & CTCK:
   ROE = LN ròng 4 quý / VCSH bình quân 4 mốc cuối quý; ROA = LN ròng 4 quý / tổng tài sản bình quân 4 mốc. Số năm (seriesY) giữ nguyên. */
function ttmProd(d) {
  if (!d || d.__ttm) return; d.__ttm = true;
  const S = d.series, NI = S['Lợi nhuận ròng'] || {}, E = S['VCSH'] || {}, TA = S['Tổng tài sản'] || {};
  const roll = (n, den) => n.map((_, i) => { if (i < 3) return null; let a = 0, b = 0; for (let j = i - 3; j <= i; j++) { if (n[j] == null || den[j] == null) return null; a += n[j]; b += den[j]; } return b > 0 ? a / (b / 4) : null; });
  const PNI = S['LNST cổ đông mẹ'] || {}, PE = S['VCSH cổ đông mẹ'] || {}; // B199: ROE theo cổ đông mẹ (thiếu → hợp nhất)
  [['ROE', E], ['ROA', TA]].forEach(([k, den]) => { if (!S[k]) return; Object.keys(S[k]).forEach((c) => { const par = k === 'ROE' && PNI[c] && PE[c];
    const n = par ? PNI[c] : NI[c], dn = par ? PE[c] : den[c]; if (n && dn) S[k][c] = roll(n, dn); }); });
}
/* B199 (Khoa 24/12): Ngân hàng — ROE trong file Vietcap = LNST hợp nhất 4 quý / VCSH (gồm thiểu số) bình quân đầu–cuối kỳ.
   Đổi sang chuẩn chung của web: LNST cổ đông mẹ 4 quý / VCSH công ty mẹ bình quân 4 mốc cuối quý (giống SX, BĐS, CTCK).
   Thay cả D.series (Ngành, So sánh, xếp hạng) và dòng 12 / 13 của file biểu đồ (chart ROE trang Chi tiết). */
/* B203 (Khoa 25/12/2026): NIM / YOEA / COF theo quý đổi sang 4 QUÝ GẦN NHẤT (cùng kiểu ROE/ROA, gần số báo chí lũy kế).
   4 quý = bình quân có trọng số 4 tỷ lệ quý (×4) theo quy mô bình quân từng quý = tổng thu nhập/chi phí lãi 4 quý ÷ quy mô bình quân 4 quý.
   NIM/YOEA: quy mô quý = 4 × NII / NIM; COF: tiền gửi KH + tiền gửi TCTD + GTCG + vay TCTD bình quân đầu–cuối quý (thiếu → trọng số đều).
   Thay tại chỗ D.series + dòng Chi tiết 4/61/10 nên Tổng quan, So sánh, Xếp hạng, Chi tiết, Ngành dùng chung; số năm giữ nguyên. */
/* B205 (Khoa 29/12/2026): đưa 2 số tuyệt đối có sẵn trong file Chi tiết vào tab So sánh để so nhiều NH theo quý/năm:
   Dư nợ nhóm 2 (dòng 129) và Chi phí trích lập dự phòng (dòng 54, đổi dấu thành số dương). Đặt ngay sau 'Nợ nhóm 2 (%)'. */
const BANK_ABS = [['Dư nợ nhóm 2', '129', 1], ['Chi phí trích lập dự phòng', '54', -1]];
function addBankAbs(d, x) {
  if (!d || !x || !x.rows || d.__abs) return; d.__abs = true;
  const XQ = x.quarters || [], XY = (x.years || []).map(String), cat = (d.categories || []).find((c) => c.items.includes('Nợ nhóm 2 (%)'));
  BANK_ABS.forEach(([name, r, sg]) => { const R = x.rows[r]; if (!R || !R.v) return;
    const f = (v) => (v == null ? null : sg * v);
    d.series[name] = {}; d.seriesY = d.seriesY || {}; d.seriesY[name] = {};
    Object.keys(R.v).forEach((c) => {
      d.series[name][c] = d.quarters.map((q) => { const j = XQ.indexOf(q.replace(' ', '/')); return j < 0 ? null : f(R.v[c][j]); });
      if (R.y && R.y[c]) d.seriesY[name][c] = (d.years || []).map((y) => { const j = XY.indexOf(String(y)); return j < 0 ? null : f(R.y[c][j]); }); });
    const avg = (S, n) => Array.from({ length: n }, (_, i) => { const v = Object.values(S).map((a) => a[i]).filter((x) => x != null); return v.length ? v.reduce((t, x) => t + x, 0) / v.length : null; });
    d.series[name].TB = avg(d.series[name], d.quarters.length); d.seriesY[name].TB = avg(d.seriesY[name], (d.years || []).length); // TB ngành = bình quân 1 NH, như các số tuyệt đối khác
    d.meta = d.meta || {}; d.meta[name] = { ...(d.meta[name] || {}), unit: 'tỷ' };
    if (cat && !cat.items.includes(name)) { const i = cat.items.indexOf('Nợ nhóm 2 (%)'); cat.items.splice(i + 1 + BANK_ABS.findIndex((b) => b[0] === name), 0, name); }
  });
}
function ttmBankRates(d, x) {
  if (!d || d.__ttmR) return; d.__ttmR = true;
  const S = d.series, NII = S['Thu nhập lãi thuần (NII)'], K = { nim: 'NIM (%)', yoea: 'YOEA (%)', cof: 'COF (%)' };
  if (!NII || !S[K.nim]) return;
  const XR = x && x.rows, XQ = (x && x.quarters) || [];
  const fundW = (c) => { // quy mô nguồn vốn chịu lãi bình quân quý, theo chỉ số quý của d
    if (!XR || !XR['67']) return d.quarters.map(() => null);
    const vay = (S['Vay TCTD khác'] || {})[c] || [];
    const F = d.quarters.map((q, i) => { const j = XQ.indexOf(q.replace(' ', '/')); if (j < 0) return null;
      const a = ['67', '68', '69'].map((r) => ((XR[r] && XR[r].v[c]) || [])[j]); return a.some((v) => v == null) ? null : a[0] + a[1] + a[2] + (vay[i] || 0); });
    return F.map((v, i) => (i && v != null && F[i - 1] != null ? (v + F[i - 1]) / 2 : null)); };
  const roll = (r, w) => r.map((_, i) => { if (i < 3) return null; const js = [i - 3, i - 2, i - 1, i];
    if (js.some((j) => r[j] == null)) return null; const ok = js.every((j) => w && w[j] > 0);
    let a = 0, b = 0; js.forEach((j) => { const wt = ok ? w[j] : 1; a += r[j] * wt; b += wt; }); return a / b; });
  const out = { nim: {}, yoea: {}, cof: {} };
  Object.keys(S[K.nim]).forEach((c) => { if (c === 'TB') return;
    const nim = S[K.nim][c] || [], nii = NII[c] || [];
    const WI = nim.map((r, i) => (r && nii[i] != null ? (4 * nii[i]) / r : null));
    out.nim[c] = roll(nim, WI); if (S[K.yoea] && S[K.yoea][c]) out.yoea[c] = roll(S[K.yoea][c], WI);
    if (S[K.cof] && S[K.cof][c]) out.cof[c] = roll(S[K.cof][c], fundW(c)); });
  Object.entries(out).forEach(([k, m]) => Object.entries(m).forEach(([c, a]) => { S[K[k]][c] = a; }));
  if (XR) { const at = (q) => d.quarters.indexOf(q.replace('/', ' '));
    [['4', 'nim'], ['61', 'yoea'], ['10', 'cof']].forEach(([r, k]) => { if (!XR[r]) return;
      Object.keys(XR[r].v).forEach((c) => { if (out[k][c]) XR[r].v[c] = XQ.map((q) => { const i = at(q); return i < 0 ? null : out[k][c][i]; }); }); }); }
}
function ttmBank(d, x) {
  if (!d || d.__ttm) return; d.__ttm = true;
  const S = d.series, NI = S['LNST cổ đông mẹ'], E = S['VCSH thuộc về công ty mẹ'], RO = S['ROE (%)'];
  if (!NI || !E || !RO) return;
  const roll = (n, e, i) => { if (i < 3) return null; let a = 0, b = 0; for (let j = i - 3; j <= i; j++) { if (n[j] == null || e[j] == null) return null; a += n[j]; b += e[j]; } return b > 0 ? a / (b / 4) : null; };
  const R = {}; Object.keys(NI).forEach((c) => { if (E[c]) R[c] = d.quarters.map((_, i) => roll(NI[c], E[c], i)); });
  Object.keys(R).forEach((c) => { RO[c] = R[c]; });
  // toàn ngành = tổng LNST mẹ 4 quý / tổng VCSH mẹ bình quân (các NH đủ số)
  const agg = d.quarters.map((_, i) => { let a = 0, b = 0, k = 0; Object.keys(R).forEach((c) => { if (R[c][i] == null) return; for (let j = i - 3; j <= i; j++) { a += NI[c][j]; b += E[c][j] / 4; } k++; }); return k && b > 0 ? a / b : null; });
  if (RO.TB) RO.TB = agg;
  if (x && x.rows) { const at = (q) => d.quarters.indexOf(q.replace('/', ' '));
    if (x.rows['12']) Object.keys(x.rows['12'].v).forEach((c) => { if (R[c]) x.rows['12'].v[c] = x.quarters.map((q) => { const i = at(q); return i < 0 ? null : R[c][i]; }); });
    if (x.rows['13'] && x.rows['13'].v['*']) x.rows['13'].v['*'] = x.quarters.map((q) => { const i = at(q); return i < 0 ? null : agg[i]; }); }
}
const ent = (code) => D.entities.find((e) => e.code === code) || { code, name: code, segment: '', focus: '' };
const LB = () => new Set(SC.lowerBetter || []);
const unitOf = (n) => (SC.unitOverride || {})[n] || (D.meta[n] || {}).unit || (n.includes('%') ? '%' : 'tỷ');
const short = (n) => ((SC && ((SC.key === 'securities' && { 'ROE (%)': 'ROE (4 quý)', 'ROA (%)': 'ROA (4 quý)' }) || (SC.key === 'production' && { ROE: 'ROE (4 quý)', ROA: 'ROA (4 quý)' }) || (SC.key === 'bank' && { 'NIM (%)': 'NIM (4 quý)', 'YOEA (%)': 'YOEA (4 quý)', 'COF (%)': 'COF (4 quý)' }) || {})[n]) || RENAME[n] || n).replace(/ \(%\)$/, ''); // B173: CTCK ghi rõ 4 quý
// Ngân hàng: "TB ngành" của các tỷ lệ = bình quân có trọng số theo quy mô (giống tab Ngành), thay cho trung bình cộng trong file
const TBW = new Map();
function tbW(n, yearly) {
  if (SC.key !== 'bank' || !XL || !XL.rows || !XL.rows['103'] || unitOf(n) !== '%') return null;
  const k = (yearly ? 'Y|' : 'Q|') + n;
  if (TBW.has(k)) return TBW.get(k);
  let out = null;
  const T = bankTotals();
  if (T && !yearly && D.series[n]) {
    const a = aggSeries(T, n, '%');
    out = D.quarters.map((q) => { const i = XL.quarters.indexOf(q.replace(' ', '/')); return i < 0 ? null : a[i]; });
  } else if (T && yearly && D.seriesY && D.seriesY[n] && !AGG_G[n]) {
    const w = AGG_W[n] || ['103'], R = XL.rows;
    out = D.years.map((y, j) => { const i = XL.quarters.indexOf('Q4/' + y); if (i < 0) return null; let num = 0, den = 0;
      XL.codes.forEach((c) => { const x = (D.seriesY[n][c] || [])[j], wt = Array.isArray(w) ? w.reduce((u, r) => u + (((R[r] && R[r].v[c]) || [])[i] || 0), 0) : null;
        const wt2 = wt != null ? wt : (() => { const di = D.quarters.indexOf('Q4 ' + y), a = (D.series[w] || {})[c]; return a && di >= 0 ? a[di] : null; })();
        if (x != null && wt2) { num += x * wt2; den += wt2; } });
      return den ? num / den : null; });
  }
  TBW.set(k, out); return out;
}
const S = (n, code) => (code === 'TB' && tbW(n)) || ((D.series[n] || {})[code]) || [];
const last = (n, code, back = 0) => { const a = S(n, code); return a[a.length - 1 - back] ?? null; };
const lastQ = () => qLabel(D.quarters[D.quarters.length - 1]);
export function sumEnt(data, n, back = 0) {
  let s = 0, k = 0;
  for (const b of data.entities) { const a = (data.series[n] || {})[b.code] || [], v = a[a.length - 1 - back]; if (v != null) { s += v; k++; } }
  return k ? s : null;
}
function aggOf(n) {
  const y = SC.yAgg || {};
  if ((y.sum || []).includes(n)) return 'sum';
  if ((y.last || []).includes(n)) return 'last';
  return SC.aggDefault ? SC.aggDefault(unitOf(n)) : 'last';
}
function view(n, code, freq, range) {
  const Y = D.seriesY || {};
  if ((freq === 'Y' && Y[n]) || (!D.series[n] && Y[n])) {
    const k = Math.min(D.years.length, range);
    return { labels: D.years.slice(-k), values: ((code === 'TB' && tbW(n, true)) || Y[n][code] || []).slice(-k), yearly: true };
  }
  const arr = S(n, code), Q = D.quarters;
  if (freq === 'Q') { const k = Math.min(Q.length, range * 4); return { labels: Q.slice(-k).map(qLabel), values: arr.slice(-k) }; }
  const years = [...new Set(Q.map((q) => q.slice(-4)))], agg = aggOf(n), labels = [], values = [];
  for (const y of years) {
    const idx = Q.map((q, i) => (q.endsWith(y) ? i : -1)).filter((i) => i >= 0);
    const xs = idx.map((i) => arr[i]).filter((x) => x != null);
    let v = null;
    if (xs.length) v = agg === 'sum' ? xs.reduce((a, b) => a + b, 0) : agg === 'avg' ? xs.reduce((a, b) => a + b, 0) / xs.length : xs[xs.length - 1];
    labels.push(idx.length < 4 ? `${y} (${idx.length * 3}T)` : y); values.push(v);
  }
  const k = Math.min(years.length, range + (labels[labels.length - 1].includes('T') ? 1 : 0));
  return { labels: labels.slice(-k), values: values.slice(-k) };
}
function trim(labels, sets) {
  let s = 0;
  while (s < labels.length - 1 && sets.every((v) => v[s] == null)) s++;
  return { labels: labels.slice(s), sets: sets.map((v) => v.slice(s)) };
}
const path = (tab, q = '') => `/so-lieu/${SC.slug}/${tab}${q}`;

/* ---------- cấu hình hiển thị: config/display.json (chỉnh trên trang admin.html) ---------- */
const show = (tab, key) => ((VIEW[tab] || {})[key]) !== false;
// ngành có biểu đồ Excel: danh sách chỉ số (dùng cho So sánh) nằm ở "So sánh › Chỉ số"
const indBox = () => (SC.xl ? (VIEW['So sánh'] || {})['Chỉ số'] : (VIEW['Chi tiết'] || {})['Biểu đồ chỉ số']) || {};
const showInd = (cat, n) => ((indBox()[cat] || {})[n]) !== false;
// thứ tự chỉ số trong mỗi nhóm theo trang quản trị (kéo-thả); chỉ số chưa có trong cài đặt xếp sau, giữ thứ tự gốc
const indOrder = (cat, items) => { const ks = Object.keys(indBox()[cat] || {}); const at = (n, i) => { const j = ks.indexOf(n); return j < 0 ? 1e6 + i : j; };
  return items.map((n, i) => [at(n, i), n]).sort((a, b) => a[0] - b[0]).map((x) => x[1]); };
const visibleCats = () => D.categories.map((c) => ({ name: c.name, items: indOrder(c.name, c.items.filter((n) => showInd(c.name, n))) })).filter((c) => c.items.length);
const visibleInd = (n) => D.categories.some((c) => c.items.includes(n) && showInd(c.name, n)) || !D.categories.some((c) => c.items.includes(n));
// Ẩn các khu vực phụ (thẻ hoặc cả nhóm) theo tên trong cấu hình
function applyHidden(box, tab) {
  const off = Object.entries(VIEW[tab] || {}).filter(([, v]) => v === false).map(([k]) => k);
  for (const k of off) {
    box.querySelectorAll('.section-t').forEach((h) => {
      if (!h.textContent.startsWith(k)) return;
      let n = h.nextElementSibling;
      while (n && !n.classList.contains('section-t')) { const nx = n.nextElementSibling; n.remove(); n = nx; }
      h.remove();
    });
    box.querySelectorAll('.card').forEach((c) => { const t = c.querySelector('h3'); if (t && t.textContent.startsWith(k)) c.remove(); });
  }
  box.querySelectorAll('.grid').forEach((g) => { if (!g.children.length) g.remove(); });
  box.querySelectorAll('.section-t').forEach((h) => { const n = h.nextElementSibling; if (!n || n.classList.contains('section-t')) h.remove(); });
}

/* ================= render chính ================= */
export async function render(root, { slug, tab, query }) {
  const sc = sectorBySlug(slug) || SECTORS[0];
  if (sc.comingSoon) return renderComingSoon(root, sc);
  tabs = sc.tabs || TABS;
  if (tab === 'bctc' && sc.bctcAsDetail) tab = 'chi-tiet'; // BĐS: tab BCTC đã gộp vào Chi tiết
  if (tab === 'tong-quan' && tabs.some((t) => t[0] === 'nganh')) tab = 'nganh';
  if (!tabs.some((t) => t[0] === tab)) tab = tabs[0][0];
  root.innerHTML = TEMPLATE;
  SC = sc; D = await loadSector(sc.key);
  XL = sc.xl ? await loadSector(sc.xl) : null; // biểu đồ dựng theo file Excel
  TBW.clear();
  if (sc.key === 'securities') ttmSec(D, XL); // B173: ROE/ROA quy năm theo 4 quý
  if (sc.key === 'production') ttmProd(D); // B176: Sản xuất cũng tính ROE/ROA 4 quý
  if (sc.key === 'bank') ttmBankRates(D, XL); // B203: NIM/YOEA/COF 4 quý
  if (sc.key === 'bank') addBankAbs(D, XL); // B205: số tuyệt đối nhóm 2, trích lập cho So sánh
  if (sc.key === 'bank') ttmBank(D, XL); // B199: ROE ngân hàng theo cổ đông mẹ, 4 quý / bình quân 4 mốc
  if (sc.key === 'production') ttmXL(XL); // B178: chart Chi tiết "Hiệu quả sử dụng vốn" cũng 4 quý
  // thêm mốc thời gian theo phút để thấy ngay thay đổi từ trang quản trị (không bị bộ nhớ đệm giữ bản cũ)
  if (!CFG) CFG = await getJSON(`config/display.json?t=${Math.floor(Date.now() / 60000)}`).catch(() => ({}));
  VIEW = CFG[sc.slug] || {};
  if (!ST[sc.key]) {
    const c = sc.cmp.filter((x) => D.entities.some((e) => e.code === x));
    ST[sc.key] = { ent: sc.def, cat: D.categories[0].name, freq: 'Q', range: 3, seg: 'Tất cả', sortKey: sc.sortKey, sortDir: -1,
      rank: sc.rank, cmp: c, cmpColor: Object.fromEntries(c.map((x, i) => [x, i])), cmpMetric: sc.cmpMetric, cmpRange: 5 };
  }
  st = ST[sc.key];
  if (query.get('ma') && D.entities.some((e) => e.code === query.get('ma'))) st.ent = query.get('ma');
  $('sb-title').textContent = `Số liệu · ${sc.label}`;
  $('data-tabs').replaceChildren(...tabs.map(([t, label]) => {
    const a = el('a', { class: 'tab', href: link(path(t)), 'aria-selected': String(t === tab) }, label);
    return a;
  }));
  sbSearch(); $('sb-search').classList.toggle('hidden', !['tong-quan', 'nganh', 'co-cau'].includes(tab)); // chỉ ở tab Ngành, Cơ cấu
  const secT = sc.bctcAsDetail && tab === 'chi-tiet' ? 'bctc' : tab; // BĐS: Chi tiết dùng khung biểu đồ BCTC
  ['tong-quan', 'nganh', 'co-cau', 'chi-tiet', 'bctc', 'so-sanh'].forEach((t) => $('p-' + t).classList.toggle('hidden', t !== secT));
  document.getElementById('foot-note').textContent = `Dữ liệu cập nhật đến ${qLabel(D.asOf)}. ${sc.note}`;
  document.title = `${sc.label} · ${tabs.find((t) => t[0] === tab)[1]} — Thủy Trần Invest`;
  dropCharts();
  if (sc.key === 'securities' && secT === 'tong-quan') { renderSecOverview($('p-tong-quan'), { D, closePx, pbInputs }); return; } // B212: truyền D (ROE 4 quý), giá & đầu vào P/B // B209
  ({ 'tong-quan': renderOverview, nganh: renderNganh, 'co-cau': renderCoCau, 'chi-tiet': renderDetail, bctc: renderBCTC, 'so-sanh': renderCompare })[secT]();
}

// Ô nhập mã trên thanh tab của mỗi ngành: gõ mã (hoặc chọn trong danh sách) -> mở tab Chi tiết của mã đó
function sbSearch() {
  const box = $('sb-search'), codes = D.entities.map((e) => e.code);
  box.replaceChildren();
  const dl = el('datalist', { id: 'sb-codes' });
  dl.replaceChildren(...D.entities.map((e) => el('option', { value: e.code }, e.name || '')));
  const msg = el('span', { class: 'code-msg' });
  const inp = el('input', { type: 'text', class: 'code-input', list: 'sb-codes', placeholder: 'Nhập mã, ví dụ: ' + (codes[0] || 'HPG'), maxlength: '6', autocomplete: 'off', spellcheck: 'false', 'aria-label': 'Nhập mã cổ phiếu để xem chi tiết' });
  const go = (final) => {
    const v = inp.value.trim().toUpperCase(); msg.textContent = '';
    if (!v) return;
    if (codes.includes(v)) { st.ent = v; inp.value = ''; inp.blur(); navigate(path('chi-tiet', `?ma=${v}`)); }
    else if (final) msg.textContent = `Ngành này chưa có mã ${v}`;
  };
  inp.oninput = () => { if (inp.value.trim().length >= 3) go(false); };
  inp.onkeydown = (e) => { if (e.key === 'Enter') go(true); };
  box.append(inp, dl, msg);
}

function renderComingSoon(root, sc) {
  root.innerHTML = `<main><div class="empty card"><h2></h2><p>Phần này đang chờ bộ dữ liệu tổng hợp. Khi có file, số liệu sẽ được cập nhật tại đây.</p><a class="btn" href="#/so-lieu/ngan-hang">Xem ngành Ngân hàng</a></div></main>`;
  root.querySelector('h2').textContent = `${sc.label} — sắp có`;
  document.getElementById('foot-note').textContent = '';
}

/* ================= TỔNG QUAN ================= */
function renderOverview() {
  $('ov-title').textContent = SC.title;
  $('ov-sub').textContent = `${D.entities.filter((e) => showCode(e.code)).length} ${SC.ent} · dữ liệu ${lastQ()}`;
  $('rank-legend').innerHTML = legendItem(C.s[0], SC.ent[0].toUpperCase() + SC.ent.slice(1), 'box') + (SC.excelTB ? legendItem(C.ref, SC.refLabel, 'dash') : '');
  const lb = LB();
  $('ov-kpis').classList.toggle('hidden', !SC.ovKpis.length || !show('Tổng quan', 'Ô số liệu'));
  $('card-rank').classList.toggle('hidden', !show('Tổng quan', 'Xếp hạng theo chỉ số'));
  $('card-ovc').classList.toggle('hidden', !SC.ovChart || !show('Tổng quan', 'Biểu đồ tổng theo quý')); // bỏ biểu đồ cộng toàn ngành: dữ liệu không đại diện ngành
  document.querySelector('.ov-main').classList.toggle('g2', !$('card-ovc').classList.contains('hidden'));
  $('ov-table-block').classList.toggle('hidden', !!SC.noOvTable || !show('Tổng quan', 'Bảng chỉ số')); // BĐS: bỏ hẳn bảng chỉ số
  document.querySelector('.ov-main').classList.toggle('hidden', $('card-rank').classList.contains('hidden') && $('card-ovc').classList.contains('hidden'));
  $('ov-kpis').replaceChildren(...SC.ovKpis.map((k) => {
    if (k.sum) {
      const v = sumEnt(D, k.sum), v4 = sumEnt(D, k.sum, 4);
      return kpiCard(`${k.label} ${lastQ()}`, withUnit(v, 'tỷ'), `${chgHtml(pctChg(v, v4), '%')} so với cùng kỳ`);
    }
    if (k.snapSum) {
      const sum = (f) => D.snapshot.reduce((a, s) => a + (s[f] || 0), 0);
      return kpiCard(`${k.label} ${lastQ()}`, withUnit(sum(k.snapSum), 'tỷ'), `${chgHtml(pctChg(sum(k.snapSum), sum(k.prev)), '%')} so với cùng kỳ`);
    }
    const n = k.tb, u = unitOf(n), v = last(n, 'TB'), v4 = last(n, 'TB', 4);
    const d = v4 == null || v == null ? null : u === '%' ? v - v4 : pctChg(v, v4);
    return kpiCard(k.label || `${short(n)} ${SC.refLabel === 'TB ngành' ? 'trung bình ngành' : 'trung vị ngành'}`, fmt(v, u),
      `${chgHtml(d, u === '%' ? 'pp' : '%', lb.has(n))} so với cùng kỳ`);
  }));

  const sel = $('rank-metric');
  const rl = SC.rankList.filter((n) => D.series[n] && visibleInd(n));
  sel.replaceChildren(...rl.map((n) => el('option', { value: n }, short(n))));
  if (!rl.includes(st.rank)) st.rank = rl[0];
  sel.value = st.rank; sel.onchange = () => { st.rank = sel.value; renderRank(); };
  renderRank();

  const oc = SC.ovChart;
  if (oc) {
  const n = Math.min(oc.n || 12, D.quarters.length), Q = D.quarters.slice(-n);
  const tr = trim(Q.map(qLabel), [Q.map((_, i) => sumEnt(D, oc.name, n - 1 - i))]);
  $('ovc-title').textContent = oc.title; $('ovc-sub').textContent = oc.sub;
  draw('ovc-chart', {
    type: 'bar', data: { labels: tr.labels, datasets: [barDs(oc.title, tr.sets[0], C.s[0])] },
    options: { scales: { x: xCat, y: axisOpts('tỷ') }, plugins: { tooltip: { callbacks: { label: (c) => ` ${fmt(c.parsed.y, 'tỷ')} tỷ` } } } },
  }, seriesTable(tr.labels, [{ label: 'Tỷ đồng', data: tr.sets[0] }], 'tỷ'));
  }

  if (SC.overviewExtras) { SC.overviewExtras($('ov-extras'), D, showCode); applyHidden($('ov-extras'), 'Tổng quan'); }

  if (SC.noOvTable) return;
  $('ov-table-title').textContent = `Bảng chỉ số ${D.entities.filter((e) => showCode(e.code)).length} ${SC.ent}`;
  const segs = [...new Set(D.entities.map((b) => b.segment).filter(Boolean))];
  $('seg-row').classList.toggle('hidden', !segs.length);
  if (!['Tất cả', ...segs].includes(st.seg)) st.seg = 'Tất cả';
  $('seg-filter').replaceChildren(...['Tất cả', ...segs].map((s) => el('button', { 'data-v': s }, s)));
  segControl($('seg-filter'), st.seg, (v) => { st.seg = v; renderOvTable(); });
  renderOvTable();
}

// Tab Ngành (Ngân hàng): chỉ số CHUNG của cả ngành theo quý — số tiền: tổng các ngân hàng; tỷ lệ: bình quân có trọng số theo quy mô
const W_EA = ['103', '104', '105', '106'], W_FUND = ['67', '68', '69'];
const AGG_W = { 'NIM (%)': W_EA, 'YOEA (%)': W_EA, 'ROA (%)': W_EA, 'Lãi dự thu / Tổng tài sản (%)': W_EA, 'COF (%)': W_FUND, 'CASA (%)': ['67'],
  'LDR (%)': ['67'], 'Tiền gửi của TCTD khác / Nợ phải trả': W_FUND, 'LLR (%)': ['130', '131', '132'],
  'ROE (%)': 'VCSH thuộc về công ty mẹ', 'CIR (%)': 'Tổng thu nhập hoạt động (TOI)', 'Chi phí dự phòng / TOI (%)': 'Tổng thu nhập hoạt động (TOI)' };
const AGG_G = { 'Tăng trưởng NII YoY (%)': ['Thu nhập lãi thuần (NII)', 4], 'Tăng trưởng TOI YoY (%)': ['Tổng thu nhập hoạt động (TOI)', 4],
  'Tăng trưởng LNTT YoY (%)': ['Lợi nhuận trước thuế (PBT)', 4], 'Tăng trưởng tín dụng YTD (%)': [['103'], 'ytd'], 'Tăng trưởng tiền gửi YTD (%)': [['67'], 'ytd'] };
// số tiền gốc của các chỉ số tăng trưởng (để vẽ cột số tuyệt đối + đường tăng trưởng)
const AGG_AMT_NAME = { 'Tăng trưởng NII YoY (%)': 'Thu nhập lãi thuần (NII)', 'Tăng trưởng TOI YoY (%)': 'Tổng thu nhập hoạt động (TOI)',
  'Tăng trưởng LNTT YoY (%)': 'Lợi nhuận trước thuế (PBT)', 'Tăng trưởng tiền gửi YTD (%)': 'Tiền gửi khách hàng', 'Tăng trưởng tín dụng YTD (%)': 'Dư nợ cho vay KH' };
function aggAmount(name) {
  const g = AGG_G[name]; if (!g) return null;
  const Q = XL.quarters, C0 = XL.codes, R = XL.rows || {}, src = g[0];
  if (Array.isArray(src)) return Q.map((_, i) => C0.reduce((t, c) => t + src.reduce((u, r) => u + ((((R[r] && R[r].v[c]) || [])[i]) || 0), 0), 0) || null);
  const di = Q.map((q) => D.quarters.indexOf(q.replace('/', ' ')));
  return Q.map((_, i) => C0.reduce((t, c) => { const a = D.series[src] && D.series[src][c]; return t + ((a && di[i] >= 0 ? a[di[i]] : 0) || 0); }, 0) || null);
}
function aggSeries(T, name, unit) {
  const Q = XL.quarters, C0 = XL.codes, R = XL.rows || {};
  const di = Q.map((q) => D.quarters.indexOf(q.replace('/', ' ')));
  const dv = (n, c, i) => { const a = D.series[n] && D.series[n][c]; return a && di[i] >= 0 ? a[di[i]] : null; };
  const rv = (r, c, i) => { const a = R[r] && R[r].v[c]; return a ? a[i] : null; };
  const dsum = (n) => Q.map((_, i) => C0.reduce((t, c) => t + (dv(n, c, i) || 0), 0) || null);
  const rsum = (rs) => Q.map((_, i) => C0.reduce((t, c) => t + rs.reduce((u, r) => u + (rv(r, c, i) || 0), 0), 0) || null);
  if (AGG_G[name]) { const [src, k] = AGG_G[name], a = Array.isArray(src) ? rsum(src) : dsum(src); return k === 'ytd' ? T.ytd(a) : T.ch(a, k); }
  if (unit !== '%') return dsum(name);
  const w = AGG_W[name] || ['103'];
  return Q.map((_, i) => { let n = 0, d = 0;
    C0.forEach((c) => { const x = dv(name, c, i), wt = Array.isArray(w) ? w.reduce((u, r) => u + (rv(r, c, i) || 0), 0) : dv(w, c, i);
      if (x != null && wt) { n += x * wt; d += wt; } });
    return d ? n / d : null; });
}
// Tab Ngành (Chứng khoán): nhóm CTCK đang theo dõi, theo quý — số tiền: tổng; tỷ lệ: bình quân có trọng số
function renderNganhSec() {
  const R = XL.rows || {}, Q = XL.quarters, C0 = XL.codes, n = C0.length;
  const rv = (r, c, i) => { const a = R[r] && R[r].v[c]; return a ? a[i] : null; };
  const sum = (rs, pos) => Q.map((_, i) => C0.reduce((t, c) => t + rs.reduce((u, r) => { const x = rv(r, c, i); return u + (x == null || (pos && x < 0) ? 0 : x); }, 0), 0) || null);
  const div = (a, b) => a.map((v, i) => (v != null && b[i] ? v / b[i] : null));
  const ch = (a, k) => a.map((v, i) => (i >= k && a[i - k] ? v / Math.abs(a[i - k]) - (a[i - k] < 0 ? -1 : 1) : null));
  const di = Q.map((q) => D.quarters.indexOf(q.replace('/', ' ')));
  const wavg = (name, wr) => Q.map((_, i) => { let x = 0, d = 0; C0.forEach((c) => { const a = D.series[name] && D.series[name][c], v = a && di[i] >= 0 ? a[di[i]] : null, w = rv(wr, c, i);
    if (v != null && w > 0) { x += v * w; d += w; } }); return d ? x / d : null; });
  const B = (name, data, ci = 0) => ({ name, data, unit: 'tỷ', ci }), L = (name, data, ci, dash) => ({ name, data, unit: '%', ci, dash });
  const bars = (ss, g = 'clustered') => ({ kind: 'bar', grouping: g, series: ss }), lines = (ss) => ({ kind: 'line', series: ss });
  const DT = sum(['180']), PBT = sum(['181']), MG = sum(['118']), VC = sum(['119']), TD = sum(['59', '60', '61']);
  const segDT = [['4', 'FVTPL'], ['5', 'HTM'], ['6', 'AFS'], ['7', 'Cho vay'], ['8', 'Môi giới'], ['9', 'Khác']];
  const segLN = [['30', 'FVTPL'], ['31', 'HTM'], ['32', 'AFS'], ['33', 'Cho vay'], ['34', 'Môi giới'], ['35', 'Khác']];
  const charts = [
    { key: 'Doanh thu hoạt động và LNTT', parts: [bars([B('Doanh thu hoạt động', DT, 0), B('LNTT', PBT, 1)]), lines([L('Biên LNTT', div(PBT, DT), 2), L('LNTT YoY', ch(PBT, 4), 3, [5, 3])])] },
    { key: 'Doanh thu theo mảng', parts: [bars(segDT.map(([r, t], j) => B(t, sum([r]), j)), 'stacked'), lines([L('Doanh thu YoY', ch(DT, 4), 4, [5, 3])])] },
    { key: 'Lợi nhuận theo mảng', parts: [bars(segLN.map(([r, t], j) => B(t, sum([r]), j)), 'stacked')] },
    { key: 'Dư nợ margin', parts: [bars([B('Dư nợ margin', MG)]), lines([L('Tăng trưởng QoQ', ch(MG, 1), 2), L('Tăng trưởng YoY', ch(MG, 4), 3, [5, 3]), L('Margin / VCSH', div(MG, VC), 4, [2, 3])])] },
    { key: 'Room margin: đã cho vay so với có thể cho vay', parts: [bars([B('Đã cho vay', sum(['129']), 0), B('Có thể cho vay', sum(['130'], true), 1)]), lines([L('Tỷ lệ margin đang cho vay', div(sum(['129']), sum(['130'], true)), 2)])] },
    { key: 'Lợi suất margin, chi phí vốn và margin spread', sub: 'tỷ lệ năm · bình quân có trọng số theo dư nợ margin · chi phí vốn = margin rate − spread',
      parts: (() => { const mr = wavg('Margin rate (%)', '118'), sp = wavg('Margin spread (%)', '118'); // chi phí vốn = lợi suất − spread (khớp cách tính spread trong file)
        return [lines([L('Margin rate', mr, 0), L('Funding cost', mr.map((v, i) => (v != null && sp[i] != null ? v - sp[i] : null)), 2, [5, 3]), L('Margin spread', sp, 3, [2, 3])])]; })() },
    { key: 'Tài sản tự doanh', parts: [bars([B('FVTPL', sum(['59']), 0), B('HTM', sum(['60']), 1), B('AFS', sum(['61']), 2)], 'stacked'), lines([L('Tăng trưởng YoY', ch(TD, 4), 3, [5, 3])])] },
    { key: 'Cơ cấu danh mục tự doanh', parts: [bars([['90', 'Cổ phiếu niêm yết'], ['91', 'Cổ phiếu chưa niêm yết'], ['92', 'Chứng chỉ quỹ'], ['93', 'Trái phiếu'], ['94', 'Tiền gửi, CCTG']].map(([r, t], j) => B(t, sum([r]), j)), 'percentStacked')] },
    { key: 'Mảng môi giới', parts: [bars([B('DT môi giới', sum(['97']), 0), B('LN môi giới', sum(['98']), 1)]), lines([L('Biên LN môi giới', div(sum(['98']), sum(['97'])), 2), L('DT môi giới YoY', ch(sum(['97']), 4), 3, [5, 3])])] },
    { key: 'ROE (quý)', sub: 'tỷ lệ theo quý, chưa quy năm · bình quân có trọng số theo VCSH', parts: [lines([L('ROE', wavg('ROE (%)', '119'), 0)])] },
  ];
  ngDraw(charts, Q, `Nhóm ${n} ${SC.ent} — theo quý, đến ${Q[Q.length - 1]}`,
    `Nhóm ${n} CTCK đang theo dõi, không phải toàn ngành · số tiền: tổng ${n} CTCK · tỷ lệ: bình quân có trọng số · xếp hạng từng CTCK xem ở tab So sánh`);
}
// BĐS: tab Ngành = nhóm DN BĐS đang theo dõi, cộng từ số từng mã (dữ liệu từ Q1/2018). VHM chi phối số tổng nên tách riêng.
function renderNganhRE() {
  const S = D.series, Q = D.quarters.map((q) => q.replace(' ', '/')), codes = D.entities.map((e) => e.code), n = codes.length, BIG = 'VHM';
  const g = (k, c) => (S[k] && S[k][c]) || [];
  const sum = (ks, ex) => Q.map((_, i) => { let t = 0, ok = false; codes.forEach((c) => { if (ex && c === BIG) return; ks.forEach((k) => { const x = g(k, c)[i]; if (x != null) { t += x; ok = true; } }); }); return ok ? t : null; });
  const only = (ks) => Q.map((_, i) => { let t = 0, ok = false; ks.forEach((k) => { const x = g(k, BIG)[i]; if (x != null) { t += x; ok = true; } }); return ok ? t : null; });
  const div = (a, b) => a.map((v, i) => (v != null && b[i] ? v / b[i] : null));
  const ch = (a, k) => a.map((v, i) => (i >= k && v != null && a[i - k] ? v / Math.abs(a[i - k]) - (a[i - k] < 0 ? -1 : 1) : null));
  const B = (name, data, ci = 0) => ({ name, data, unit: 'tỷ', ci }), L = (name, data, ci, dash) => ({ name, data, unit: '%', ci, dash });
  const bars = (ss, gr = 'clustered') => ({ kind: 'bar', grouping: gr, series: ss }), lines = (ss) => ({ kind: 'line', series: ss });
  const split = (k) => [B(BIG, only([k]), 0), B(`${n - 1} DN còn lại`, sum([k], true), 1)];
  const NMTT = sum(['Người mua trả tiền trước']), NMTTx = sum(['Người mua trả tiền trước'], true);
  const HTK = sum(['Hàng tồn kho']), HTKx = sum(['Hàng tồn kho'], true);
  const NPT = sum(['NỢ PHẢI TRẢ']), VCSH = sum(['Vốn chủ sở hữu']), TTS = NPT.map((v, i) => (v != null && VCSH[i] != null ? v + VCSH[i] : null));
  const NPTx = sum(['NỢ PHẢI TRẢ'], true), VCSHx = sum(['Vốn chủ sở hữu'], true), TTSx = NPTx.map((v, i) => (v != null && VCSHx[i] != null ? v + VCSHx[i] : null));
  const VAY = sum(['Vay ngắn hạn', 'Vay dài hạn']), VAYx = sum(['Vay ngắn hạn', 'Vay dài hạn'], true);
  const DT = sum(['Doanh thu thuần']), LG = sum(['Lợi nhuận gộp']), LN = sum(['Lợi nhuận sau thuế']), TIEN = sum(['Tiền và tương đương tiền']), NNH = sum(['Nợ ngắn hạn']);
  const DTCTH = sum(['DT chưa thực hiện ngắn hạn', 'DT chưa thực hiện dài hạn']);
  const charts = [
    { key: 'Người mua trả tiền trước', sub: `tỷ đồng · tách ${BIG} vì chiếm phần lớn số tổng`, parts: [bars(split('Người mua trả tiền trước'), 'stacked'),
      lines([L('YoY (tổng)', ch(NMTT, 4), 2), L(`YoY (không gồm ${BIG})`, ch(NMTTx, 4), 3, [5, 3]), L(`QoQ (không gồm ${BIG})`, ch(NMTTx, 1), 4, [2, 3])])] },
    { key: 'Hàng tồn kho', sub: 'tỷ đồng · tỷ lệ = tổng hàng tồn kho / tổng tài sản', parts: [bars(split('Hàng tồn kho'), 'stacked'),
      lines([L('Hàng tồn kho / TTS (tổng)', div(HTK, TTS), 2), L(`Hàng tồn kho / TTS (không gồm ${BIG})`, div(HTKx, TTSx), 3, [5, 3]), L('YoY (tổng)', ch(HTK, 4), 4, [2, 3])])] },
    { key: 'Doanh thu thuần và LNST', parts: [bars([B('Doanh thu thuần', DT, 0), B('LNST', LN, 1)]), lines([L('Biên LNST', div(LN, DT), 2), L('Doanh thu YoY', ch(DT, 4), 3, [5, 3])])] },
    { key: 'Biên lợi nhuận', sub: 'tổng lợi nhuận / tổng doanh thu', parts: [lines([L('Biên lợi nhuận gộp', div(LG, DT), 0), L('Biên LNST', div(LN, DT), 2, [5, 3])])] },
    { key: 'Nợ vay và nợ vay / VCSH', sub: 'tỷ đồng · tỷ lệ = tổng nợ vay / tổng VCSH', parts: [bars([B('Vay ngắn hạn', sum(['Vay ngắn hạn']), 0), B('Vay dài hạn', sum(['Vay dài hạn']), 1)], 'stacked'),
      lines([L('Nợ vay / VCSH (tổng)', div(VAY, VCSH), 2), L(`Nợ vay / VCSH (không gồm ${BIG})`, div(VAYx, VCSHx), 3, [5, 3])])] },
    { key: 'Tiền mặt và tiền / nợ ngắn hạn', sub: 'tỷ đồng · tỷ lệ = tổng tiền / tổng nợ ngắn hạn', parts: [bars([B('Tiền và tương đương tiền', TIEN, 0)]), lines([L('Tiền / Nợ ngắn hạn', div(TIEN, NNH), 2)])] },
    { key: 'Nợ phải trả / Tổng tài sản', sub: 'tỷ đồng · tổng tài sản = nợ phải trả + VCSH', parts: [bars([B('Nợ phải trả', NPT, 0), B('Vốn chủ sở hữu', VCSH, 1)], 'stacked'),
      lines([L('Nợ phải trả / TTS (tổng)', div(NPT, TTS), 2), L(`Nợ phải trả / TTS (không gồm ${BIG})`, div(NPTx, TTSx), 3, [5, 3])])] },
    { key: 'Doanh thu chưa thực hiện', sub: 'tỷ đồng · ngắn hạn + dài hạn', parts: [bars([B('Ngắn hạn', sum(['DT chưa thực hiện ngắn hạn']), 0), B('Dài hạn', sum(['DT chưa thực hiện dài hạn']), 1)], 'stacked'),
      lines([L('YoY (tổng)', ch(DTCTH, 4), 2)])] },
  ];
  ngDraw(charts, Q, `Nhóm ${n} ${SC.ent} BĐS — theo quý, đến ${Q[Q.length - 1]}`,
    `Nhóm ${n} doanh nghiệp BĐS đang theo dõi, không phải toàn ngành · số tiền: tổng ${n} DN · tỷ lệ: tổng/tổng · xếp hạng từng DN xem ở tab So sánh`);
}
// phần vẽ chung cho tab Ngành dựng từ số từng mã (Chứng khoán, BĐS)
function ngDraw(charts, Q, title, sub) {
  $('ng-freq').parentElement.classList.add('hidden');
  const grid = $('ng-charts'); grid.replaceChildren(); dropCharts('ng-');
  $('ng-title').textContent = title; $('ng-sub').textContent = sub;
  const all = xlOrder('Ngành', charts.filter((c) => xlShow('Ngành', c.key)));
  if (st.ngSel && !all.some((c) => c.key === st.ngSel)) st.ngSel = '';
  const sel = $('ng-metric');
  sel.replaceChildren(el('option', { value: '' }, `Tất cả chỉ số (${all.length})`), ...all.map((c) => el('option', { value: c.key }, c.key)));
  sel.value = st.ngSel || ''; sel.onchange = () => { st.ngSel = sel.value; renderNganh(); };
  grid.classList.toggle('g2', !st.ngSel);
  $('ng-range-row').classList.remove('hidden');
  if (!st.ngRange) st.ngRange = 3;
  segControl($('ng-range'), st.ngRange, (v) => { st.ngRange = +v; renderNganh(); });
  const k = Math.min(Q.length, st.ngRange * 4), cut = (a) => a.slice(-k);
  all.filter((c) => !st.ngSel || c.key === st.ngSel).forEach((c, i) => xlDraw(grid, 'ng-' + i, { title: c.key, sub: c.sub, labels: cut(Q),
    parts: c.parts.map((p) => ({ ...p, series: p.series.map((x) => ({ ...x, data: cut(x.data), toggle: p.series.length > 1 || c.parts.length > 1 })) })) }));
}
// độ phủ quý mới nhất: bao nhiêu mã đã có số (mùa BCTC các mã báo cáo lệch nhau) — Khoa 17/12
function coverLast() {
  if (XL && XL.rows && XL.rows['103'] && SC.key === 'bank') { const i = XL.quarters.length - 1, cs = XL.codes;
    return { q: XL.quarters[i], have: cs.filter((k) => ((XL.rows['103'].v[k] || [])[i]) != null).length, total: cs.length }; }
  if (!D || !D.series) return null;
  const i = D.quarters.length - 1, cs = D.entities.map((e) => e.code), ks = Object.keys(D.series).slice(0, 12);
  return { q: D.quarters[i].replace(' ', '/'), have: cs.filter((k) => ks.some((n) => ((D.series[n][k] || [])[i]) != null)).length, total: cs.length };
}
const coverNote = () => { const c = coverLast(); return c && c.have < c.total ? ` · ⚠ ${c.q} mới có ${c.have}/${c.total} ${SC.ent} báo cáo — số quý này chưa đủ` : ''; };
function renderNganh() {
  if (SC.key === 'realestate') return renderNganhRE();
  if (SC.key === 'securities') return renderNganhSec();
  $('ng-freq').parentElement.classList.add('hidden');
  const grid = $('ng-charts'); grid.replaceChildren(); dropCharts('ng-');
  const T = bankTotals();
  if (!T) return;
  if (!SYS_TD) sysCredit().then(() => { if (!$('p-nganh').classList.contains('hidden')) renderNganh(); });
  const n = XL.codes.length, last = T.q[T.q.length - 1];
  $('ng-title').textContent = `Toàn ngành ${n} ${SC.ent} — theo quý, đến ${last}`;
  $('ng-sub').textContent = `Số tiền: tổng ${n} ${SC.ent} · tỷ lệ: bình quân có trọng số theo quy mô · xếp hạng từng ${SC.ent} xem ở tab So sánh` + coverNote();
  T.yoea = aggSeries(T, 'YOEA (%)', '%');
  const tn = tnCharts(T, SYS_TD || {});
  // 4 chỉ số kỳ hạn cho vay (ngắn / trung / dài / trung và dài) gom thành 1 biểu đồ cơ cấu
  const TERM = ['Cho vay Ngắn hạn', 'Cho vay Trung hạn', 'Cho vay Dài hạn', 'Cho vay Trung và Dài hạn'], TERM_KEY = 'Cơ cấu cho vay theo thời hạn';
  // các tỷ lệ cùng đơn vị gom thành 1 biểu đồ nhiều đường (khóa mới thay cho các khóa cũ trong cài đặt)
  const MERGE = [{ key: 'Tỷ lệ nợ xấu và nợ nhóm 2', of: ['Tỷ lệ nợ xấu', 'Nợ nhóm 2'] },
    { key: 'Chi phí trên thu nhập hoạt động (CIR, dự phòng / TOI)', of: ['Tỷ lệ chi phí trên doanh thu', 'Chi phí dự phòng / Thu nhập hoạt động'] },
    { key: 'Phụ thuộc vốn liên ngân hàng', of: ['Vay các TCTD khác', 'Tiền gửi của TCTD khác / Nợ phải trả'] }];
  const DROP = ['Tỷ suất sinh lời trên các tài sản có sinh lãi', 'Trích lập/Cho vay']; // YOEA đã nằm trong biểu đồ chính YOEA–COF–NIM; Trích lập/Cho vay trùng ý với Chi phí tín dụng (Khoa 17/12)
  // tiền gửi + CASA: 1 biểu đồ (cột chồng không kỳ hạn / có kỳ hạn & khác, đường tăng trưởng YoY, YTD và tỷ lệ CASA)
  const DEP = ['Tăng trưởng tiền gửi', 'Tiền gửi không kỳ hạn'], DEP_KEY = 'Tiền gửi khách hàng và CASA';
  const byKey = Object.fromEntries(XL.nganh.map((c) => [c.key, c]));
  const src = []; XL.nganh.filter((c) => !DROP.includes(c.key)).forEach((c) => {
    const mg = MERGE.find((m) => m.of.includes(c.key));
    if (DEP.includes(c.key)) { if (!src.some((x) => x.key === DEP_KEY)) src.push({ key: DEP_KEY, dep: true }); return; }
    if (mg) { if (!src.some((x) => x.key === mg.key)) src.push({ key: mg.key, merge: mg }); }
    else if (!TERM.includes(c.key)) src.push(c); else if (!src.some((x) => x.key === TERM_KEY)) src.push({ key: TERM_KEY, term: true }); });
  const more = src.filter((c) => xlShow('Ngành', c.key)).map((c) => {
    if (c.term) {
      const R = XL.rows, tot = (r, i) => XL.codes.reduce((t, k) => t + (((R[r] && R[r].v[k]) || [])[i] || 0), 0);
      const sh = (rs) => T.q.map((_, i) => { const a = tot('83', i) + tot('84', i) + tot('85', i); return a ? rs.reduce((u, r) => u + tot(r, i), 0) / a : null; });
      return { key: TERM_KEY, title: 'Cơ cấu cho vay theo thời hạn', sub: `tỷ trọng trên tổng dư nợ ${n} ${SC.ent}`, parts: [
        { kind: 'bar', grouping: 'percentStacked', series: [{ name: 'Ngắn hạn', data: sh(['83']), unit: '%', ci: 0 }, { name: 'Trung hạn', data: sh(['84']), unit: '%', ci: 1 }, { name: 'Dài hạn', data: sh(['85']), unit: '%', ci: 2 }] },
        { kind: 'line', series: [{ name: 'Trung và dài hạn', data: sh(['84', '85']), unit: '%', ci: 4 }] }] };
    }
    if (c.dep) {
      const R = XL.rows, tot = (r) => T.q.map((_, i) => XL.codes.reduce((t, k) => t + (((R[r] && R[r].v[k]) || [])[i] || 0), 0) || null);
      const all = tot('67'), casa = tot('166'), rest = all.map((v, i) => (v == null ? null : v - (casa[i] || 0)));
      return { key: DEP_KEY, title: DEP_KEY, parts: [
        { kind: 'bar', grouping: 'stacked', series: [{ name: 'Tiền gửi không kỳ hạn (CASA)', data: casa, unit: 'tỷ', ci: 0 }, { name: 'Có kỳ hạn và khác', data: rest, unit: 'tỷ', ci: 1 }] },
        { kind: 'line', series: [{ name: 'Tỷ lệ CASA', data: all.map((v, i) => (v ? casa[i] / v : null)), unit: '%', ci: 4 },
          { name: 'Tăng trưởng YoY', data: T.ch(all, 4), unit: '%', ci: 3, dash: [5, 3] }, { name: 'Tăng trưởng YTD', data: T.ytd(all), unit: '%', ci: 2, dash: [2, 3] }] }] };
    }
    if (c.merge) { // số tiền -> cột (tổng ngành), tỷ lệ -> đường (bình quân có trọng số); bấm chú thích để ẩn/hiện từng đường
      const ms = c.merge.of.filter((k) => byKey[k]).map((k) => byKey[k]), bars = ms.filter((x) => x.unit !== '%'), lines = ms.filter((x) => x.unit === '%');
      const parts = [];
      if (bars.length) parts.push({ kind: 'bar', grouping: 'clustered', series: bars.map((x, j) => ({ name: nm(x.sub), data: aggSeries(T, x.sub, x.unit), unit: x.unit, ci: j })) });
      if (lines.length) parts.push({ kind: 'line', series: lines.map((x, j) => ({ name: nm(x.sub), data: aggSeries(T, x.sub, '%'), unit: '%', ci: bars.length ? 2 + j : [0, 2, 3, 4][j], dash: (bars.length || j) ? [5, 3] : undefined })) });
      return { key: c.key, title: c.key, sub: bars.length ? undefined : 'tỷ lệ · bình quân có trọng số', parts };
    }
    const amt = aggAmount(c.sub);
    if (amt) { // tăng trưởng: cột = số tiền (tổng ngành), đường = tăng trưởng YoY (+ YTD nếu là chỉ số YTD)
      const ytdK = AGG_G[c.sub][1] === 'ytd';
      return { key: c.key, title: withAbbr(nm(c.title)), parts: [{ kind: 'bar', grouping: 'clustered', series: [{ name: AGG_AMT_NAME[c.sub], data: amt, unit: 'tỷ', ci: 0 }] },
        { kind: 'line', series: [{ name: 'Tăng trưởng YoY', data: T.ch(amt, 4), unit: '%', ci: 3, dash: [5, 3] }, ...(ytdK ? [{ name: 'Tăng trưởng YTD', data: T.ytd(amt), unit: '%', ci: 2 }] : [])] }] };
    }
    const data = aggSeries(T, c.sub, c.unit), t = withAbbr(nm(c.title));
    const parts = c.unit === '%' ? [{ kind: 'line', series: [{ name: nm(c.sub), data, unit: '%', ci: 0 }] }]
      : [{ kind: 'bar', grouping: 'clustered', series: [{ name: nm(c.sub), data, unit: c.unit, ci: 0 }] }, { kind: 'line', series: [{ name: 'Tăng trưởng YoY', data: T.ch(data, 4), unit: '%', ci: 3, dash: [5, 3] }] }];
    return { key: c.key, title: t, sub: c.unit === '%' ? (/^Tăng trưởng/.test(c.sub) ? `tính trên tổng ${n} ${SC.ent}` : 'tỷ lệ · bình quân có trọng số') : undefined, parts };
  });
  // B54 (Khoa 17/12): các chart tỷ lệ cần quy mô → thêm cột số tiền toàn ngành (trục trái), tỷ lệ giữ là đường (trục phải)
  {
    const R = XL.rows, tot = (r) => T.q.map((_, i) => { let t = 0, ok = false; XL.codes.forEach((k) => { const x = ((R[r] && R[r].v[k]) || [])[i]; if (x != null) { t += x; ok = true; } }); return ok ? t : null; });
    const dSum = (name) => T.q.map((q) => { const j = D.quarters.indexOf(q.replace('/', ' ')); if (j < 0) return null; let t = 0, ok = false;
      XL.codes.forEach((k) => { const x = ((D.series[name] || {})[k] || [])[j]; if (x != null) { t += x; ok = true; } }); return ok ? t : null; });
    const abs = (a) => a.map((v) => (v == null ? null : Math.abs(v)));
    const sumR = (rs) => { const a = rs.map(tot); return T.q.map((_, i) => (a.some((x) => x[i] == null) ? null : a.reduce((t, x) => t + x[i], 0))); };
    const IEA = sumR(['103', '104', '105', '106']), FUND = sumR(['67', '68', '69']);
    const B = (name, data, ci) => ({ name, data, unit: 'tỷ', ci });
    const ADD = {
      'Dư nợ cho vay / Tổng tiền gửi': () => [B('Dư nợ cho vay KH', T.L, 0), B('Tiền gửi khách hàng', tot('67'), 1)],
      'Chi phí trên thu nhập hoạt động (CIR, dự phòng / TOI)': () => [B('Tổng thu nhập hoạt động (TOI)', dSum('Tổng thu nhập hoạt động (TOI)'), 0), B('Chi phí hoạt động', abs(tot('55')), 1), B('Chi phí trích lập', T.dp, 3)],
      'Dự phòng rủi ro': () => [B('Số dư dự phòng tổn thất cho vay', dSum('Dự phòng tổn thất cho vay'), 0), B('Dư nợ xấu (nhóm 3–5)', T.npl, 1)],
      'Lãi dự thu / Tổng tài sản (%)': () => [B('Lãi dự thu', dSum('Lãi dự thu'), 0)],
      // B69 (Khoa 17/12): các chart chỉ có đường tỷ lệ → thêm cột quy mô (tỷ đồng)
      'Toàn ngành · Chi phí tín dụng (4 quý gần nhất)': () => [B('Trích lập 4 quý gần nhất', T.dp.map((_, i) => { if (i < 3) return null; let t = 0; for (let k = i - 3; k <= i; k++) { if (T.dp[k] == null) return null; t += T.dp[k]; } return t; }), 0)],
      'Toàn ngành · Lợi suất tài sản (YOEA), chi phí vốn (COF) và NIM': () => [B('Tài sản sinh lãi', IEA, 0), B('Nguồn vốn chịu lãi', FUND, 1)],
      'NIM (%)': () => [B('Tài sản sinh lãi', IEA, 0)],
      'Chi phí vốn huy động': () => [B('Nguồn vốn chịu lãi', FUND, 0)],
      'Dự phòng / Cho vay': () => [B('Số dư dự phòng tổn thất cho vay', dSum('Dự phòng tổn thất cho vay'), 0)],
      'Tỷ lệ nợ xấu và nợ nhóm 2': () => [B('Dư nợ xấu (nhóm 3–5)', T.npl, 0), B('Dư nợ nhóm 2', T.g2, 1)],
      // B87 (Khoa 18/12): thêm cột vốn ngắn hạn = mẫu số SMLR, từng NH = cho vay trung & dài hạn / SMLR rồi cộng lại
      'Vốn ngắn hạn cho vay trung và dài hạn': () => {
        const R = XL.rows, v = (r, k, i) => (((R[r] && R[r].v[k]) || [])[i]);
        const st = T.q.map((_, i) => { let t = 0, any = false; XL.codes.forEach((k) => { const m = (v('84', k, i) || 0) + (v('85', k, i) || 0), r = v('148', k, i); if (m && r > 0) { t += m / r; any = true; } }); return any ? t : null; });
        return [B('Vốn ngắn hạn', st, 1), B('Cho vay trung và dài hạn', sumR(['84', '85']), 0)];
      },
      'Tỷ suất sinh lời trên VCSH': () => [B('VCSH thuộc về công ty mẹ', dSum('VCSH thuộc về công ty mẹ'), 0)],
      'Tỷ suất sinh lời trên tài sản': () => [B('Tài sản sinh lãi', IEA, 0)],
    };
    [...tn, ...more].forEach((c) => { const f = ADD[c.key]; if (!f || c.parts.some((p) => p.kind === 'bar')) return;
      c.parts = [{ kind: 'bar', grouping: 'clustered', series: f() }, ...c.parts.map((p) => ({ ...p, series: p.series.map((x) => ({ ...x, dash: undefined })) }))];
      if (c.key === 'Toàn ngành · Chi phí tín dụng (4 quý gần nhất)') { c.sub = 'trích lập 4 quý / dư nợ bình quân · cột: tỷ đồng (trái) · đường: tỷ lệ (phải)'; return; } // B79: rút gọn 1 dòng
      const sub0 = c.sub && !/^tỷ lệ · bình quân/.test(c.sub) ? c.sub + ' · ' : '';
      c.sub = sub0 + 'tỷ đồng (cột, trục trái) · tỷ lệ (đường, trục phải) · tỷ lệ bình quân có trọng số'; });
  }
  // B84/B85 (Khoa 18/12): CIR (và dự phòng / TOI) 4 quý gần nhất (TTM = chi phí 4 quý / TOI 4 quý, khớp cách báo chí, CTCK tính) là đường chính; CIR từng quý giữ làm đường mờ
  {
    const c = [...tn, ...more].find((x) => x.key === 'Chi phí trên thu nhập hoạt động (CIR, dự phòng / TOI)');
    const bars = c && c.parts.find((p) => p.kind === 'bar'), lp = c && c.parts.find((p) => p.kind === 'line');
    const qi = lp ? lp.series.findIndex((x) => /CIR|chi phí trên doanh thu/i.test(x.name)) : -1;
    if (bars && qi >= 0) {
      const q = lp.series[qi], toi = bars.series[0].data;
      // chi phí hoạt động = CIR × TOI từng NH (dòng 55 của PCB trống Q1–Q2/2026 → cột cũ bị hụt ~1.100 tỷ); dùng luôn cho cột
      const opx = toi.map((v, i) => (v != null && q.data[i] != null ? v * q.data[i] : null)); bars.series[1].data = opx;
      const s4 = (a, i) => { if (i < 3) return null; let t = 0; for (let k = i - 3; k <= i; k++) { if (a[k] == null) return null; t += a[k]; } return t; };
      const ttm = toi.map((_, i) => { const a = s4(opx, i), b = s4(toi, i); return a != null && b ? a / b : null; });
      lp.series.splice(qi, 1, { ...q, name: 'CIR 4 quý gần nhất', data: ttm }, { ...q, name: 'CIR từng quý', faint: true });
      // B85: dự phòng / TOI cũng tính 4 quý (trích lập 4 quý / TOI 4 quý); từng quý giữ làm đường mờ
      const di = lp.series.findIndex((x) => /dự phòng/i.test(x.name));
      if (di >= 0) {
        const d = lp.series[di], dp = toi.map((v, i) => (v != null && d.data[i] != null ? v * d.data[i] : null));
        const dT = toi.map((_, i) => { const a = s4(dp, i), b = s4(toi, i); return a != null && b ? a / b : null; });
        lp.series.splice(di, 1, { ...d, name: 'Dự phòng / TOI 4 quý gần nhất', data: dT }, { ...d, name: 'Dự phòng / TOI từng quý', faint: true });
      }
    }
  }
  // B86 (Khoa 18/12): vốn liên ngân hàng = tiền gửi của TCTD khác + vay TCTD khác (khớp số báo chí, vd WiData 3,75 triệu tỷ Q3/2026).
  // Cột chồng 2 khoản; đường chính = tỷ trọng trong tổng huy động (tiền gửi KH + tiền gửi & vay TCTD + giấy tờ có giá); đường cũ giữ, mặc định ẩn.
  {
    const c = [...tn, ...more].find((x) => x.key === 'Phụ thuộc vốn liên ngân hàng');
    const bp = c && c.parts.find((p) => p.kind === 'bar'), lp = c && c.parts.find((p) => p.kind === 'line'), R = XL.rows;
    if (bp && bp.series[0] && R['67'] && R['68'] && R['69']) {
      const tot = (r) => T.q.map((_, i) => { let t = 0, any = false; XL.codes.forEach((k) => { const v = ((R[r].v[k]) || [])[i]; if (v != null) { t += v; any = true; } }); return any ? t : null; });
      const dep = tot('68'), cus = tot('67'), gtcg = tot('69'), vay = bp.series[0].data;
      const ib = dep.map((v, i) => (v == null || vay[i] == null ? null : v + vay[i]));
      const sh = ib.map((v, i) => (v == null || cus[i] == null || gtcg[i] == null ? null : v / (v + cus[i] + gtcg[i])));
      bp.grouping = 'stacked';
      bp.series = [{ name: 'Tiền gửi của TCTD khác', data: dep, unit: 'tỷ', ci: 0 }, { ...bp.series[0], name: 'Vay TCTD khác', ci: 1 }];
      const old = lp ? lp.series.map((x) => ({ ...x, defHidden: true, toggle: true })) : [];
      const L = { kind: 'line', series: [{ name: 'Vốn liên ngân hàng / tổng huy động', data: sh, unit: '%', ci: 3, toggle: true }, ...old] };
      if (lp) Object.assign(lp, L); else c.parts.push(L);
      c.sub = 'tỷ đồng (cột chồng, trục trái) · tỷ trọng (trục phải) · tổng huy động = tiền gửi KH + tiền gửi & vay TCTD + giấy tờ có giá';
    }
  }
  // B94 (Khoa 18/12): NIM/YOEA/COF đường chính = theo quý quy năm (×4, như NH & CTCK công bố); thêm đường mờ 4 quý gần nhất
  // 4 quý = bình quân có trọng số các quý theo quy mô bình quân từng quý (tài sản sinh lãi cho NIM/YOEA, nguồn vốn chịu lãi cho COF)
  {
    const c = [...tn, ...more].find((x) => x.key === 'Toàn ngành · Lợi suất tài sản (YOEA), chi phí vốn (COF) và NIM');
    const bp = c && c.parts.find((p) => p.kind === 'bar'), lp = c && c.parts.find((p) => p.kind === 'line');
    if (bp && lp && bp.series.length >= 2) {
      const avg = (a) => a.map((v, i) => (i && v != null && a[i - 1] != null ? (v + a[i - 1]) / 2 : null));
      const ttm = (r, w) => r.map((_, i) => { if (i < 3) return null; let n = 0, d = 0; for (let j = i - 3; j <= i; j++) { if (r[j] == null || !w[j]) return null; n += r[j] * w[j]; d += w[j]; } return n / d; });
      const WI = avg(bp.series[0].data), WF = avg(bp.series[1].data);
      void ttm; void WI; void WF; // B203: số đã là 4 quý gần nhất (ttmBankRates) → bỏ đường mờ
      c.sub = 'tỷ lệ 4 quý gần nhất · bình quân có trọng số theo quy mô';
    }
  }
  // B93 (Khoa 18/12): LDR 2 đường — LDR của web (cho vay / tiền gửi KH + TCTD + GTCG) và LDR thô báo chí hay dùng (cho vay / tiền gửi KH)
  {
    const c = [...tn, ...more].find((x) => x.key === 'Dư nợ cho vay / Tổng tiền gửi');
    const bp = c && c.parts.find((p) => p.kind === 'bar'), lp = c && c.parts.find((p) => p.kind === 'line');
    if (bp && lp && bp.series.length >= 2) {
      const L = bp.series[0].data, Dp = bp.series[1].data;
      lp.series.forEach((x) => { if (/LDR/.test(x.name)) x.name = 'LDR (cho vay / tiền gửi KH + TCTD + GTCG)'; });
      lp.series.push({ name: 'LDR thô (cho vay / tiền gửi KH)', data: L.map((v, i) => (v != null && Dp[i] ? v / Dp[i] : null)), unit: '%', ci: 4, toggle: true });
    }
  }
  // bật/tắt và thứ tự: theo trang quản trị (Ngân hàng › Ngành) — biểu đồ mới chưa có trong cài đặt thì hiện, xếp sau
  const all = xlOrder('Ngành', [...tn, ...more].filter((c) => xlShow('Ngành', c.key)));
  if (st.ngSel && !all.some((c) => c.key === st.ngSel)) st.ngSel = '';
  const sel = $('ng-metric'), isTn = (c) => c.key.startsWith('Toàn ngành · ');
  const grp = (label, items) => { const g = el('optgroup', { label }); g.append(...items.map((c) => el('option', { value: c.key }, c.title.replace('Toàn ngành · ', '')))); return g; };
  sel.replaceChildren(el('option', { value: '' }, `Tất cả chỉ số (${all.length})`), ...[grp('Chỉ tiêu chính', all.filter(isTn)), grp('Các chỉ số khác', all.filter((c) => !isTn(c)))].filter((g) => g.children.length));
  sel.value = st.ngSel || ''; sel.onchange = () => { st.ngSel = sel.value; renderNganh(); };
  grid.classList.toggle('g2', !st.ngSel);
  // khoảng hiển thị: mặc định 3 năm (12 quý gần nhất); tăng trưởng đã tính trên đủ dữ liệu rồi mới cắt
  $('ng-range-row').classList.remove('hidden');
  if (!st.ngRange) st.ngRange = 3;
  segControl($('ng-range'), st.ngRange, (v) => { st.ngRange = +v; renderNganh(); });
  const k = Math.min(T.q.length, st.ngRange * 4), cut = (a) => a.slice(-k);
  all.filter((c) => !st.ngSel || c.key === st.ngSel).forEach((c, i) => xlDraw(grid, 'ng-' + i, { title: c.title.replace('Toàn ngành · ', ''), sub: c.sub, labels: cut(T.q),
    parts: c.parts.map((p) => ({ ...p, series: p.series.map((x) => ({ ...x, data: cut(x.data), toggle: p.series.length > 1 || c.parts.length > 1 })) })) }));
}

function renderRank() {
  const n = st.rank, unit = unitOf(n), lb = LB().has(n);
  const rows = D.entities.filter((b) => showCode(b.code)).map((b) => ({ code: b.code, v: last(n, b.code) })).filter((r) => r.v != null).sort((a, b) => (lb ? a.v - b.v : b.v - a.v));
  const tb = last(n, 'TB');
  $('rank-sub').textContent = `${lastQ()} · ${lb ? 'thấp hơn là tốt hơn, xếp từ tốt nhất' : 'xếp từ cao xuống thấp'}`;
  draw('rank-chart', {
    type: 'bar', data: { labels: rows.map((r) => r.code), datasets: [{ ...barDs(short(n), rows.map((r) => r.v), C.s[0]), maxBarThickness: 18 }] },
    options: {
      indexAxis: 'y', layout: { padding: { top: 18 } }, scales: { y: yCat, x: axisOpts(unit) },
      plugins: { refLine: { value: SC.excelTB ? tb : null, label: `${SC.refLabel} ${fmt(tb, unit)}` }, tooltip: { callbacks: { label: (c) => ` ${fmt(c.parsed.x, unit)}   ${short(n)}` } } },
      onClick: (_, els) => { if (els.length) openEnt(rows[els[0].index].code); },
    },
  });
}

function renderOvTable(tid = st.ovTid || 'ov-table') {
  const cols = [{ k: 'code', h: 'Mã', l: true }, ...(D.entities.some((e) => e.segment) ? [{ k: 'seg', h: 'Nhóm', l: true }] : []), ...SC.cols];
  const snap = Object.fromEntries((D.snapshot || []).map((s) => [s.code, s]));
  const rows = D.entities.map((e) => {
    const r = { code: e.code, seg: e.segment };
    cols.forEach((c) => {
      if (c.get) r[c.k] = c.get(e.code, D);
      else if (c.snap) r[c.k] = (snap[e.code] || {})[c.snap] ?? null;
      else if (c.k !== 'code' && c.k !== 'seg') r[c.k] = last(c.k, e.code);
    });
    return r;
  }).filter((r) => (st.seg === 'Tất cả' || r.seg === st.seg) && showCode(r.code));
  const k = st.sortKey, dir = st.sortDir;
  rows.sort((a, b) => (typeof a[k] === 'string' ? a[k].localeCompare(b[k]) : ((a[k] ?? -1e18) - (b[k] ?? -1e18))) * dir);
  const thead = el('thead'), tr = el('tr');
  cols.forEach((c) => {
    const th = el('th', { class: 'sortable' + (c.l ? ' l' : '') }, c.h + (k === c.k ? (dir < 0 ? ' ▼' : ' ▲') : ''));
    th.onclick = () => { if (st.sortKey === c.k) st.sortDir *= -1; else { st.sortKey = c.k; st.sortDir = c.l ? 1 : -1; } renderOvTable(tid); };
    tr.appendChild(th);
  });
  thead.appendChild(tr);
  const tb = el('tbody');
  rows.forEach((r) => {
    const row = el('tr'); row.onclick = () => openEnt(r.code);
    cols.forEach((c) => {
      const td = el('td', { class: (c.l ? 'l' : '') + (c.k === 'code' ? ' code' : '') });
      const u = c.u || (c.snap || c.get || c.l ? null : unitOf(c.k));
      if (u === 'chg') td.innerHTML = chgHtml(r[c.k], '%');
      else if (c.k === 'seg') { if (r.seg) td.appendChild(el('span', { class: 'tag' }, r.seg)); }
      else if (u === 'n') td.textContent = r[c.k] == null ? '–' : (r[c.k] > 0 ? '+' : '') + r[c.k];
      else td.textContent = u ? fmt(r[c.k], u) : (r[c.k] ?? '–');
      row.appendChild(td);
    });
    tb.appendChild(row);
  });
  $(tid).replaceChildren(thead, tb);
}

/* ================= NGÀNH / CƠ CẤU (dựng theo sheet Excel) ================= */
const xlShow = (tab, key, group) => {
  const v = VIEW[tab] || {}, o = group ? ((v['Biểu đồ'] || {})[group] || {}) : v;
  return o[key] !== false;
};
// thứ tự biểu đồ theo trang quản trị (kéo-thả ở mục Ngành / Cơ cấu); biểu đồ chưa có trong cài đặt giữ thứ tự gốc, xếp sau
const xlOrder = (tab, list) => { const ks = Object.keys(VIEW[tab] || {}); const at = (c, i) => { const j = ks.indexOf(c.key); return j < 0 ? 1e6 + i : j; };
  return list.map((c, i) => [at(c, i), c]).sort((a, b) => a[0] - b[0]).map((x) => x[1]); };
const nm = (n) => ((SC && ((SC.key === 'securities' && { 'ROE (%)': 'ROE (4 quý)', 'ROA (%)': 'ROA (4 quý)' }) || (SC.key === 'production' && { ROE: 'ROE (4 quý)', ROA: 'ROA (4 quý)' }) || {})[n]) || n || '').replace(/ \(%\)/g, '').replace(/\s+/g, ' ').trim(); // B173
// Bố cục do trang quản trị chỉnh: biểu đồ nằm ở nhóm nào, thứ tự ra sao (theo "Biểu đồ" trong config/display.json)
function xlLayout(tab, detail) {
  const B = (VIEW[tab] || {})['Biểu đồ'] || {}, pos = {}; let i = 0;
  for (const [g, o] of Object.entries(B)) for (const k of Object.keys(o || {})) pos[k] = { g, i: i++ };
  return detail.map((c, j) => ({ ...c, group: pos[c.key] ? pos[c.key].g : c.group, _o: pos[c.key] ? pos[c.key].i : 1e6 + j }))
    .sort((a, b) => a._o - b._o);
}

// Mã hiển thị ở tab Ngành / Cơ cấu (chọn trên trang quản trị) — TB ngành vẫn tính trên đủ danh sách
const MA = 'Mã hiển thị';
const showCode = (c) => { const g = (VIEW[MA] || {})['Mã'] || {}; const o = g[Object.keys(g)[0]] || {}; return o[c] !== false; };
function pickCodes(cats, arrs) {
  const keep = cats.map((c, i) => (showCode(c) ? i : -1)).filter((i) => i >= 0);
  return { cats: keep.map((i) => cats[i]), arrs: arrs.map((a) => keep.map((i) => a[i])) };
}

/* ===== Toàn ngành theo quý (chỉ ngành Ngân hàng): cộng gộp các ngân hàng trong file dữ liệu ===== */
// Tự tính lại mỗi khi file dữ liệu có quý mới. Tín dụng toàn hệ thống lấy từ NHNN qua WiChart.
let SYS_TD = null; // { 'Q3/2026': số dư tỷ đồng }
// Tín dụng toàn hệ thống: đọc bản lưu trong kho (data/macro/tin_dung_he_thong.json, Admin cập nhật) trước;
// WiChart chỉ bổ sung quý mới hơn / cập nhật số WiChart — số "Nhập tay" trong bản lưu luôn được giữ. WiChart lỗi vẫn có số.
async function sysCredit() {
  if (SYS_TD) return SYS_TD;
  const m = {}, manual = new Set();
  try { const f = await getJSON(`data/macro/tin_dung_he_thong.json?t=${Math.floor(Date.now() / 600000)}`);
    Object.entries(f.q || {}).forEach(([q, r]) => { if (r && r.v != null) { m[q] = r.v; if (r.src === 'Nhập tay') manual.add(q); } }); } catch (e) { /* chưa có bản lưu */ }
  try {
    const j = await fetch('https://api.wichart.vn/vietnambiz/vi-mo?name=td').then((r) => r.json());
    const s = ((j.chart && j.chart.series) || j.series || [])[0];
    (s ? s.data : []).forEach(([t, v]) => { const d = new Date(t + 7 * 3600e3), mo = d.getUTCMonth() + 1, q = `Q${mo / 3}/${d.getUTCFullYear()}`;
      if (mo % 3 === 0 && v != null && !manual.has(q)) m[q] = v; });
  } catch (e) { /* WiChart lỗi: dùng bản lưu */ }
  SYS_TD = m;
  return SYS_TD;
}
function bankTotals() {
  const R = XL.rows || {}, Q = XL.quarters, C0 = XL.codes;
  if (!R['103'] || !R['129']) return null;
  const val = (r, c, i) => { const a = (R[r] && R[r].v[c]) || []; return a[i] == null ? null : a[i]; };
  const sum = (rs, i) => C0.reduce((t, c) => t + rs.reduce((u, r) => u + (val(r, c, i) || 0), 0), 0);
  const wavg = (r, ws, i) => { let n = 0, d = 0; C0.forEach((c) => { const x = val(r, c, i), w = ws.reduce((u, k) => u + (val(k, c, i) || 0), 0); if (x != null && w) { n += x * w; d += w; } }); return d ? n / d : null; };
  const T = { q: Q, L: [], dep: [], npl: [], g2: [], dp: [], nim: [], cof: [] };
  Q.forEach((_, i) => { T.L.push(sum(['103'], i)); T.dep.push(sum(['67'], i)); // B166: tiền gửi KH toàn ngành
    T.npl.push(sum(['130', '131', '132'], i)); T.g2.push(sum(['129'], i));
    T.dp.push(-sum(['54'], i)); T.nim.push(wavg('4', ['103', '104', '105', '106'], i)); T.cof.push(wavg('10', ['67', '68', '69'], i)); });
  const ch = (a, k) => a.map((v, i) => (i >= k && a[i - k] ? v / a[i - k] - 1 : null));
  const ytd = (a) => a.map((v, i) => { const y = +Q[i].slice(-4), j = Q.indexOf('Q4/' + (y - 1)); return j >= 0 && a[j] ? v / a[j] - 1 : null; });
  T.cc = T.dp.map((v, i) => (i ? (v * 4) / ((T.L[i] + T.L[i - 1]) / 2) : null)); // năm hóa theo quý (×4)
  // chuẩn chính (Khoa 17/12): 4 quý gần nhất = tổng trích lập 4 quý / dư nợ bình quân 5 điểm cuối quý (khớp NIM, ROE… tính theo 4 quý)
  T.ccT = T.dp.map((_, i) => { if (i < 4) return null; let t = 0, l = 0; for (let k = i - 3; k <= i; k++) { if (T.dp[k] == null) return null; t += T.dp[k]; }
    for (let k = i - 4; k <= i; k++) { if (!T.L[k]) return null; l += T.L[k]; } return t / (l / 5); });
  // B163 (Khoa 19/12): nợ xấu hình thành mới toàn ngành — số tiền quý = tỷ lệ quý (dòng 143) × dư nợ bình quân đầu–cuối quý, cộng các NH;
  // tốc độ 4 quý = tổng 4 quý / dư nợ bình quân 5 điểm cuối quý (cùng chuẩn Chi phí tín dụng)
  T.nf = Q.map((_, i) => { if (!i || !R['143']) return null; let t = 0, n = 0; C0.forEach((c) => { const r = val('143', c, i), a = val('103', c, i), b = val('103', c, i - 1); if (r != null && a && b) { t += r * (a + b) / 2; n++; } }); return n ? t : null; });
  T.nfT = T.nf.map((_, i) => { if (i < 4) return null; let t = 0, l = 0; for (let k = i - 3; k <= i; k++) { if (T.nf[k] == null) return null; t += T.nf[k]; }
    for (let k = i - 4; k <= i; k++) { if (!T.L[k]) return null; l += T.L[k]; } return t / (l / 5); });
  // B164 (Khoa 19/12): nợ xấu đã xử lý trong quý = dự phòng đầu quý + trích lập − dự phòng cuối quý (khớp với nợ xấu mới − tăng nợ xấu)
  { const DPS = (D.series || {})['Dự phòng tổn thất cho vay'] || {};
    const prov = Q.map((q) => { const j = D.quarters.indexOf(q.replace('/', ' ')); if (j < 0) return null; let t = 0, ok = false; C0.forEach((c) => { const x = (DPS[c] || [])[j]; if (x != null) { t += Math.abs(x); ok = true; } }); return ok ? t : null; });
    T.wo = Q.map((_, i) => (i && prov[i] != null && prov[i - 1] != null && T.dp[i] != null ? prov[i - 1] + T.dp[i] - prov[i] : null));
    T.woT = T.wo.map((_, i) => { if (i < 4) return null; let t = 0, l = 0; for (let k = i - 3; k <= i; k++) { if (T.wo[k] == null) return null; t += T.wo[k]; }
      for (let k = i - 4; k <= i; k++) { if (!T.L[k]) return null; l += T.L[k]; } return t / (l / 5); }); }
  // B167 (Khoa 21/12): cơ cấu nguồn vốn toàn ngành — NPT từng NH = tiền gửi TCTD (dòng 68) / tỷ lệ "Tiền gửi của TCTD khác / Nợ phải trả";
  // nợ khác (NHNN & CP, vốn tài trợ, phái sinh, nợ khác) = NPT − các khoản đã tách. Chỉ cộng NH có đủ số trong quý.
  { const SR = D.series || {}, dv = (n, c, q) => { const j = D.quarters.indexOf(q.replace('/', ' ')); const a = (SR[n] || {})[c]; return j < 0 || !a ? null : a[j]; };
    const K = ['eq', 'td', 'casa', 'gt', 'ib', 'vay', 'oth']; T.fs = {}; K.forEach((k) => { T.fs[k] = []; });
    Q.forEach((q, i) => { const t = { eq: 0, td: 0, casa: 0, gt: 0, ib: 0, vay: 0, oth: 0 }; let n = 0;
      C0.forEach((c) => { const r68 = val('68', c, i), rt = dv('Tiền gửi của TCTD khác / Nợ phải trả', c, q), kh = val('67', c, i), ca = val('166', c, i), gt = val('69', c, i), eq = dv('VCSH thuộc về công ty mẹ', c, q), vay = dv('Vay TCTD khác', c, q) || 0;
        if (r68 == null || !rt || rt < 0.005 || kh == null || gt == null || eq == null) return;
        const npt = r68 / rt, ib = r68 + vay, oth = npt - ib - kh - gt; if (oth < 0) return;
        t.eq += eq; t.casa += ca || 0; t.td += kh - (ca || 0); t.gt += gt; t.ib += r68; t.vay += vay; t.oth += oth; n++; });
      K.forEach((k) => T.fs[k].push(n ? t[k] : null)); }); }
  // lũy kế từ đầu năm (số phát sinh) so với cùng kỳ năm trước
  const cum = (a) => { let t = 0, y0 = null, ok = false; return a.map((v, i) => { const y = Q[i].slice(-4); if (y !== y0) { t = 0; y0 = y; ok = Q[i].startsWith('Q1'); } if (v == null) { ok = false; return null; } t += v; return ok ? t : null; }); };
  const cumYoY = (a) => { const c = cum(a); return ch(c, 4); };
  Object.assign(T, { ch, ytd, cumYoY });
  return T;
}
// danh sách biểu đồ toàn ngành (xếp đầu sổ chọn chỉ số)
const SECC = ['#14532D', '#4A79A0', '#B9C0BC', '#B8903F', '#8CC9A1']; // B168: màu 6 nhóm ngành cho vay
function tnCharts(T, sys) {
  const bar = (name, data, ci = 0) => ({ name, data, unit: 'tỷ', ci });
  const ln = (name, data, ci, dash) => ({ name, data, unit: '%', ci, dash });
  const combo = (bars, lines) => [{ kind: 'bar', grouping: 'clustered', series: bars }, { kind: 'line', series: lines }];
  const g = (a) => [ln('Tăng trưởng QoQ', T.ch(a, 1), 2), ln('Tăng trưởng YoY', T.ch(a, 4), 3, [5, 3])];
  const out = [
    // B166 (Khoa 19/12): dư nợ cho vay và tiền gửi KH toàn ngành cạnh nhau; QoQ mặc định ẩn, bấm chú thích để bật
    { key: 'Toàn ngành · Dư nợ tín dụng và tăng trưởng', title: 'Toàn ngành · Dư nợ tín dụng, tiền gửi và tăng trưởng', sub: 'tỷ đồng (trục trái) · tỷ lệ (trục phải)',
      parts: combo([bar('Dư nợ cho vay KH', T.L, 0), bar('Tiền gửi khách hàng', T.dep, 1)], [{ ...ln('YTD tín dụng', T.ytd(T.L), 4), fix: '#C2185B' }, { ...ln('YTD tiền gửi', T.ytd(T.dep), 4), fix: '#B8903F' },
        { ...ln('QoQ tín dụng', T.ch(T.L, 1), 2), fix: '#D9785A', toggle: true, defHidden: true }, { ...ln('QoQ tiền gửi', T.ch(T.dep, 1), 2), fix: '#4A79A0', toggle: true, defHidden: true }]) },
    // B169 (Khoa 21/12): chênh lệch cho vay − tiền gửi KH của các NH niêm yết (khác số "toàn hệ thống" báo chí hay dẫn từ NHNN)
    { key: 'Toàn ngành · Chênh lệch cho vay và tiền gửi KH', title: 'Toàn ngành · Chênh lệch cho vay và tiền gửi KH', sub: 'tỷ đồng (trục trái) · tỷ lệ (trục phải) · cộng các NH niêm yết, không phải toàn hệ thống',
      parts: [{ kind: 'area', series: [{ ...bar('Chênh lệch cho vay − tiền gửi KH', T.L.map((v, i) => (v == null || T.dep[i] == null ? null : v - T.dep[i]))), fix: '#227C45' }] },
        { kind: 'line', series: [{ ...ln('Cho vay / Tiền gửi KH', T.L.map((v, i) => (T.dep[i] ? v / T.dep[i] : null)), 3), fix: '#1E88E5' }] }] },
    // B167 (Khoa 21/12): cơ cấu nguồn vốn toàn ngành (cột chồng 100%)
    ...(T.fs.eq.some((v) => v != null) ? [{ key: 'Toàn ngành · Cơ cấu nguồn vốn', title: 'Toàn ngành · Cơ cấu nguồn vốn', sub: 'tỷ trọng trong tổng nguồn vốn (nợ phải trả + vốn chủ sở hữu)',
      parts: [{ kind: 'bar', grouping: 'percentStacked', series: [{ ...bar('Vốn chủ sở hữu', T.fs.eq), fix: '#14532D' }, { ...bar('Tiền gửi KH có kỳ hạn', T.fs.td), fix: '#227C45' }, { ...bar('Tiền gửi KH không kỳ hạn (CASA)', T.fs.casa), fix: '#8CC9A1' },
        { ...bar('Giấy tờ có giá', T.fs.gt), fix: '#B8903F' }, { ...bar('Tiền gửi của TCTD khác', T.fs.ib), fix: '#D9785A' }, { ...bar('Vay liên ngân hàng (vay TCTD khác)', T.fs.vay), fix: '#7A5C9E' }, { ...bar('NHNN, phái sinh & nợ khác', T.fs.oth), fix: '#B9C0BC' }] }] }] : []),
  ];
  const S = T.q.map((q) => (sys[q] == null ? null : sys[q]));
  if (S.some((v) => v != null)) {
    const last = S.map((v, i) => [v, i]).filter((x) => x[0] != null).pop(), sh = T.L[last[1]] / last[0];
    out.push({ key: 'Toàn ngành · Tín dụng niêm yết so với toàn hệ thống', title: 'Toàn ngành · Tín dụng niêm yết so với toàn hệ thống',
      sub: `tỷ đồng (trục trái) · tỷ lệ (trục phải) · niêm yết chiếm ${fmt(sh, '%')} hệ thống (${T.q[last[1]]})`,
      parts: combo([bar(`${XL.codes.length} NH niêm yết`, T.L, 0), bar('Toàn hệ thống (NHNN)', S, 1)], [ln('QoQ niêm yết', T.ch(T.L, 1), 6), ln('QoQ toàn hệ thống', T.ch(S, 1), 7, [2, 3]), ln('YTD niêm yết', T.ytd(T.L), 4), ln('YTD toàn hệ thống', T.ytd(S), 5)]) }); // B82 (Khoa 18/12): thêm YTD
  }
  out.push(
    // số dư (nợ xấu, nhóm 2): thêm YTD = so với cuối năm trước; trích lập là số phát sinh → "lũy kế từ đầu năm so với cùng kỳ" (Khoa 17/12)
    { key: 'Toàn ngành · Nợ xấu (nhóm 3–5) và tăng trưởng', title: 'Toàn ngành · Nợ xấu (nhóm 3–5) và tăng trưởng', parts: combo([bar('Dư nợ xấu', T.npl)], [...g(T.npl), ln('Tăng trưởng YTD', T.ytd(T.npl), 4)]) },
    { key: 'Toàn ngành · Nợ nhóm 2 và tăng trưởng', title: 'Toàn ngành · Nợ nhóm 2 và tăng trưởng', parts: combo([bar('Dư nợ nhóm 2', T.g2)], [...g(T.g2), ln('Tăng trưởng YTD', T.ytd(T.g2), 4)]) },
    { key: 'Toàn ngành · Chi phí trích lập dự phòng và tăng trưởng', title: 'Toàn ngành · Chi phí trích lập dự phòng và tăng trưởng', parts: combo([bar('Trích lập dự phòng', T.dp)], [...g(T.dp), ln('Lũy kế từ đầu năm YoY', T.cumYoY(T.dp), 4)]) },
    { key: 'Toàn ngành · Chi phí tín dụng (4 quý gần nhất)', title: 'Toàn ngành · Chi phí tín dụng (4 quý gần nhất)', sub: 'tổng trích lập 4 quý gần nhất / dư nợ cho vay bình quân · đường năm hóa theo quý (×4) đang ẩn, bấm chú thích để bật',
      parts: [{ kind: 'line', series: [ln('Chi phí tín dụng (4 quý gần nhất)', T.ccT, 0), { ...ln('Năm hóa theo quý (×4)', T.cc, 2), toggle: true, defHidden: true }] }] },
    ...(T.nf.some((v) => v != null) ? [{ key: 'Toàn ngành · Tốc độ hình thành nợ xấu mới', title: 'Toàn ngành · Tốc độ hình thành và xử lý nợ xấu',
      sub: 'tỷ đồng/quý (trục trái) · tỷ lệ 4 quý gần nhất / dư nợ bình quân (trục phải) · xử lý = dự phòng đầu quý + trích lập − dự phòng cuối quý',
      parts: combo([bar('Nợ xấu hình thành mới', T.nf, 0), bar('Nợ xấu đã xử lý', T.wo, 1)], [ln('Tốc độ hình thành (4 quý)', T.nfT, 3), ln('Tốc độ xử lý (4 quý)', T.woT, 6), ln('Chi phí tín dụng (4 quý)', T.ccT, 2)]) }] : []),
    { key: 'Toàn ngành · Lợi suất tài sản (YOEA), chi phí vốn (COF) và NIM', title: 'Toàn ngành · Lợi suất tài sản (YOEA), chi phí vốn (COF) và NIM', sub: 'tỷ lệ · bình quân có trọng số theo quy mô', parts: [{ kind: 'line', series: [ln('NIM', T.nim, 0), ln('COF', T.cof, 2, [5, 3]), ...(T.yoea ? [ln('YOEA', T.yoea, 4, [2, 3])] : [])] }] },
  );
  return out;
}

// Chứng khoán: danh sách xếp hạng dựng từ dữ liệu từng mã (kỳ gần nhất), cùng khuôn với Ngân hàng
function rankItemsD() {
  return SC.rankList.filter((n) => D.series[n] && visibleInd(n)).map((n) => {
    const lb = LB().has(n), rows = D.entities.map((e) => ({ c: e.code, v: last(n, e.code) })).filter((r) => r.v != null).sort((a, b) => (lb ? a.v - b.v : b.v - a.v));
    return { key: n, title: short(n), sub: n, unit: unitOf(n), cats: rows.map((r) => r.c), v: rows.map((r) => r.v), tb: null };
  });
}
function renderXepHang() {
  const fromD = !(XL && XL.nganh && XL.nganh.length);
  const NG = fromD ? rankItemsD() : XL.nganh;
  const hasY = !fromD && XL.nganh.some((c) => c.y);
  $('rk-freq').parentElement.classList.toggle('hidden', !hasY);
  if (!st.rkFreq || !hasY) st.rkFreq = 'Q';
  segControl($('rk-freq'), st.rkFreq, (v) => { st.rkFreq = v; renderCompare(); });
  const yr = st.rkFreq === 'Y';
  const nShow = (fromD ? D.entities.map((e) => e.code) : XL.codes).filter(showCode).length;
  $('rk-title').textContent = `Xếp hạng ${nShow} ${SC.ent} — ${fromD ? lastQ() : yr ? 'Năm ' + XL.yearNganh : XL.quarterNganh}`;
  $('rk-sub').textContent = fromD ? 'Mỗi biểu đồ xếp từ cao xuống thấp (chỉ số "thấp là tốt" xếp từ tốt nhất)' + coverNote() : 'Mỗi biểu đồ xếp từ cao xuống thấp · nét đứt: trung bình ngành (tỷ lệ: bình quân có trọng số theo quy mô)' + (nShow < XL.codes.length ? ` (tính trên đủ ${XL.codes.length} ${SC.ent})` : ' (theo file dữ liệu)') + (yr ? '' : coverNote());
  const grid = $('rk-charts'); grid.replaceChildren(); dropCharts('rk-');
  // sổ chọn chỉ số (giống ngành Chứng khoán): "Tất cả" hoặc 1 biểu đồ
  const RK = VIEW['Xếp hạng'] ? 'Xếp hạng' : fromD ? 'Xếp hạng' : 'Ngành'; // bật/tắt, thứ tự riêng cho phần xếp hạng (Admin › Xếp hạng)
  // gộp các chỉ số cộng dồn được thành cột chồng; bỏ 4 chỉ số kỳ hạn cho vay (đã có ở tab Cơ cấu)
  const RK_DROP = ['Cho vay Ngắn hạn', 'Cho vay Trung hạn', 'Cho vay Dài hạn', 'Cho vay Trung và Dài hạn'];
  const RK_STACK = [{ key: 'Nợ xấu và nợ nhóm 2', of: ['Tỷ lệ nợ xấu', 'Nợ nhóm 2'], sub: 'Nợ nhóm 2–5 trên dư nợ cho vay · xếp theo tổng' },
    { key: 'CIR và chi phí dự phòng / TOI', of: ['Tỷ lệ chi phí trên doanh thu', 'Chi phí dự phòng / Thu nhập hoạt động'], sub: 'Phần thu nhập hoạt động bị chi phí và dự phòng lấy đi · xếp theo tổng' }];
  const byK = Object.fromEntries(NG.map((c) => [c.key, c]));
  // B130 (Khoa 19/12): gộp 2 chỉ số cùng cột số tiền vào 1 chart — 2 loại chấm, xếp theo chấm thứ nhất
  const RK_MERGE = SC.key === 'securities' ? [{ into: 'Biên LN môi giới (%)', add: 'Tỷ trọng DT môi giới (%)', title: 'Biên LN & tỷ trọng DT môi giới' },
    { into: 'Biên LNTT (%)', add: 'Tăng trưởng LNTT YoY (%)', title: 'Biên LNTT & tăng trưởng LNTT' },
    { into: 'Take rate cổ phiếu (%)', add: 'Take rate môi giới (%)', title: 'Take rate cổ phiếu & môi giới (gồm phái sinh)' },
    { into: 'Margin spread (%)', add: ['Margin rate (%)', 'Tỷ lệ margin ĐANG CHO VAY (%)'], title: 'Margin: lãi suất, spread & tỷ lệ đang cho vay', hide: ['Tăng trưởng margin (%)'], ax3: ['Tỷ lệ margin ĐANG CHO VAY (%)'] } /* B137 (Khoa 19/12): bỏ tăng trưởng, thay tỷ lệ đang cho vay (trục phải ngoài, thang riêng) */] : [];
  // nợ xấu (nhóm 3–5) và nợ nhóm 2 theo số tiền, từng NH, kỳ đang xếp hạng
  const RK_ABS = 'Nợ xấu và nợ nhóm 2 (tỷ đồng)';
  // số tuyệt đối đặt ngay sau chỉ số tỷ lệ/tăng trưởng tương ứng (Khoa 17/12: cần cả con số tuyệt đối)
  // row: dòng file biểu đồ (mảng = cộng), d: chuỗi dữ liệu từng mã (mảng = cộng), flow: số phát sinh (năm = cả năm), neg: số âm trong file → lấy trị tuyệt đối
  const RK_AMT = ({
    bank: [
      { after: 'Tăng trưởng tín dụng', key: 'Dư nợ cho vay khách hàng (tỷ đồng)', row: ['103'] },
      { after: 'Tăng trưởng tiền gửi', key: 'Tiền gửi khách hàng (tỷ đồng)', row: ['67'] },
      { after: 'Tiền gửi không kỳ hạn', key: 'Tiền gửi không kỳ hạn – CASA (tỷ đồng)', row: ['166'] },
      { after: 'CIR và chi phí dự phòng / TOI', key: 'Chi phí hoạt động (tỷ đồng)', row: ['55'], flow: true, neg: true },
      { after: 'Tăng trưởng Doanh thu hoạt động', key: 'Tổng thu nhập hoạt động – TOI (tỷ đồng)', d: ['Tổng thu nhập hoạt động (TOI)'], flow: true },
      { after: 'Tăng trưởng thu nhập lãi thuần', key: 'Thu nhập lãi thuần – NII (tỷ đồng)', d: ['Thu nhập lãi thuần (NII)'], flow: true },
      { after: 'Tăng trưởng LNTT YoY (%)', key: 'Lợi nhuận trước thuế (tỷ đồng)', d: ['Lợi nhuận trước thuế (PBT)'], flow: true },
      { after: 'Dự phòng rủi ro', key: 'Dự phòng tổn thất cho vay (tỷ đồng)', d: ['Dự phòng tổn thất cho vay'] },
      { after: 'Trích lập/Cho vay', key: 'Chi phí trích lập dự phòng (tỷ đồng)', row: ['54'], flow: true, neg: true },
      { after: 'Tỷ suất sinh lời trên VCSH', key: 'Vốn chủ sở hữu (tỷ đồng)', d: ['VCSH thuộc về công ty mẹ'] },
      { after: 'Lãi dự thu / Tổng tài sản (%)', key: 'Lãi dự thu (tỷ đồng)', d: ['Lãi dự thu'] },
      // B53
      { after: 'NIM (%)', key: 'Thu nhập lãi thuần – NII (tỷ đồng)', d: ['Thu nhập lãi thuần (NII)'], flow: true },
      { after: 'Dư nợ cho vay / Tổng tiền gửi', key: 'Dư nợ cho vay (tỷ đồng)', row: ['103'], grp: 'clustered' },
      { after: 'Dư nợ cho vay / Tổng tiền gửi', key: 'Tiền gửi khách hàng (tỷ đồng)', row: ['67'], grp: 'clustered' },
      { after: 'Tỷ suất sinh lời trên tài sản', key: 'Tài sản sinh lãi (tỷ đồng)', row: ['103', '104', '105', '106'] },
      { after: 'Chi phí vốn huy động', key: 'Tiền gửi khách hàng (tỷ đồng)', row: ['67'] },
    ],
    securities: [
      { after: 'Tăng trưởng LNTT YoY (%)', key: 'Lợi nhuận trước thuế (tỷ đồng)', row: ['181'], flow: true },
      { after: 'Biên LNTT (%)', key: 'Lợi nhuận trước thuế (tỷ đồng)', row: ['181'], flow: true }, // B117 (Khoa 18/12): cột LNTT, chấm cam = biên
      { after: 'Biên LNST (%)', key: 'Lợi nhuận sau thuế (tỷ đồng)', mul: ['167', '180'], flow: true },
      { after: 'Tăng trưởng doanh thu YoY (%)', key: 'Doanh thu hoạt động (tỷ đồng)', row: ['180'], flow: true },
      { after: 'Tỷ trọng DT môi giới (%)', key: 'Doanh thu môi giới (tỷ đồng)', row: ['97'], flow: true },
      { after: 'Tăng trưởng tài sản tự doanh (%)', key: 'Tài sản tự doanh (tỷ đồng)', d: ['Tài sản tự doanh'] },
      { after: 'Biên LN tự doanh (%)', key: 'Doanh thu tự doanh (tỷ đồng)', d: ['DT tự doanh'], flow: true },
      { after: 'ROE (%)', key: 'Vốn chủ sở hữu (tỷ đồng)', d: ['VCSH thuộc về cổ đông công ty mẹ'] },
      // B53
      { after: 'Tăng trưởng margin (%)', key: 'Dư nợ margin (tỷ đồng)', d: ['Dư nợ margin'] },
      { after: 'Margin rate (%)', key: 'Dư nợ margin (tỷ đồng)', d: ['Dư nợ margin'] },
      { after: 'Margin spread (%)', key: 'Dư nợ margin (tỷ đồng)', d: ['Dư nợ margin'] },
      { after: 'Tỷ lệ margin ĐANG CHO VAY (%)', key: 'Dư nợ margin (tỷ đồng)', d: ['Dư nợ margin'] },
      { after: 'Take rate cổ phiếu (%)', key: 'Doanh thu môi giới (tỷ đồng)', row: ['97'], flow: true },
      { after: 'Take rate môi giới (%)', key: 'Doanh thu môi giới (tỷ đồng)', row: ['97'], flow: true },
      { after: 'Biên LN môi giới (%)', key: 'Doanh thu môi giới (tỷ đồng)', row: ['97'], flow: true },
      { after: 'Tự doanh / VCSH', key: 'Tài sản tự doanh (tỷ đồng)', d: ['Tài sản tự doanh'] },
    ],
    realestate: [
      { after: 'Tiền mặt/Nợ ngắn hạn', key: 'Tiền và tương đương tiền (tỷ đồng)', d: ['Tiền và tương đương tiền'] },
      { after: 'Tổng nợ vay/VCSH', key: 'Tổng nợ vay (tỷ đồng)', d: ['Vay ngắn hạn', 'Vay dài hạn'] },
      { after: 'Nợ phải trả/TTS', key: 'Nợ phải trả (tỷ đồng)', d: ['NỢ PHẢI TRẢ'] },
      { after: 'Nợ phải trả/TTS', key: 'Vốn chủ sở hữu (tỷ đồng)', d: ['Vốn chủ sở hữu'] },
      // B53
      { after: 'Hàng tồn kho/Tổng tài sản', key: 'Hàng tồn kho (tỷ đồng)', d: ['Hàng tồn kho'] },
      { after: 'Tăng trưởng người mua trả tiền trước (QoQ)', key: 'Người mua trả tiền trước (tỷ đồng)', d: ['Người mua trả tiền trước'] },
    ],
  })[SC.key] || [];
  const amtOf = (a, code) => {
    const add = (xs) => { const v = xs.filter((x) => x != null); return v.length ? v.reduce((t, x) => t + x, 0) : null; };
    let r;
    if ((a.row || a.mul) && !(XL && XL.rows)) return null;
    if (a.mul) { // B117: số tiền = tích 2 dòng (vd. LNST = biên LNST × doanh thu)
      const qLab = fromD ? lastQ().replace(' ', '/') : String(XL.quarterNganh).replace(' ', '/'), iQ = XL.quarters.indexOf(qLab), iY = (XL.years || []).map(String).indexOf(String(XL.yearNganh));
      const g = (id) => { const o = XL.rows[id]; if (!o) return null; const arr = yr ? (o.y || {})[code] : o.v[code], x = arr ? arr[yr ? iY : iQ] : null; return x == null ? null : x; };
      const x = g(a.mul[0]), y = g(a.mul[1]); return x == null || y == null ? null : x * y;
    }
    if (a.row) { const qLab = fromD ? lastQ().replace(' ', '/') : String(XL.quarterNganh).replace(' ', '/'), iQ = XL.quarters.indexOf(qLab), iY = (XL.years || []).map(String).indexOf(String(XL.yearNganh));
      r = add(a.row.map((id) => { const o = XL.rows[id]; if (!o) return null; const arr = yr ? (o.y || {})[code] : o.v[code], x = arr ? arr[yr ? iY : iQ] : null; return x == null ? null : x; }));
    } else {
      const qs = D.quarters, n = qs.length - 1;
      r = add(a.d.map((dn) => { if (yr && a.flow) { const arr = ((D.seriesY || {})[dn] || {})[code], j = D.years.map(String).indexOf(String(XL.yearNganh)); return arr && j >= 0 ? arr[j] : null; }
        const i = yr ? qs.indexOf('Q4 ' + XL.yearNganh) : n, arr = (D.series[dn] || {})[code]; return arr && i >= 0 ? arr[i] : null; }));
    }
    return r == null ? null : a.neg ? Math.abs(r) : r; };
  const absOf = (code) => { const R = XL.rows, iQ = XL.quarters.indexOf(String(XL.quarterNganh).replace(' ', '/')), iY = (XL.years || []).map(String).indexOf(String(XL.yearNganh));
    const g = (r) => { const o = R[r]; if (!o) return null; const a = yr ? (o.y || {})[code] : o.v[code], x = a ? a[yr ? iY : iQ] : null; return x == null ? null : x; };
    const n = ['130', '131', '132'].map(g); return { g2: g('129'), npl: n.every((x) => x == null) ? null : n.reduce((t, x) => t + (x || 0), 0) }; };
  const items = []; NG.forEach((c) => {
    if (RK_DROP.includes(c.key) || RK_MERGE.some((m) => [].concat(m.add, m.hide || []).includes(c.key))) return;
    const g = RK_STACK.find((x) => x.of.includes(c.key));
    if (!g) items.push(c); else if (!items.some((x) => x.key === g.key)) {
      items.push({ key: g.key, title: g.key, stack: g });
      if (g.key === 'Nợ xấu và nợ nhóm 2' && XL && XL.rows && XL.rows['129']) items.push({ key: RK_ABS, title: RK_ABS, abs: true }); // số tuyệt đối (Khoa 17/12)
    }
  });
  const list = xlOrder(RK, items.filter((c) => xlShow(RK, c.key)));
  if (st.rkSel && !list.some((c) => c.key === st.rkSel)) st.rkSel = '';
  const sel = $('rk-metric');
  sel.replaceChildren(el('option', { value: '' }, `Tất cả chỉ số (${list.length})`), ...list.map((c) => el('option', { value: c.key }, c.stack ? c.title : (RK_MERGE.find((m) => m.into === c.key) || {}).title || withAbbr(nm(c.title)))));
  sel.value = st.rkSel || ''; sel.onchange = () => { st.rkSel = sel.value; renderCompare(); };
  grid.classList.toggle('g2', !st.rkSel);

  list.filter((c) => !st.rkSel || c.key === st.rkSel).forEach((c0, i) => {
    if (c0.amt) {
      const codes = (fromD ? D.entities.map((e) => e.code) : XL.codes).filter((k) => amtOf(c0.amt, k) != null).sort((a, b) => amtOf(c0.amt, b) - amtOf(c0.amt, a));
      const { cats, arrs: [v] } = pickCodes(codes, [codes.map((k) => amtOf(c0.amt, k))]);
      xlDraw(grid, 'rk-' + i, { title: c0.title, sub: c0.amt.flow ? (yr ? 'tỷ đồng · cả năm' : 'tỷ đồng · trong quý') : 'tỷ đồng · số dư cuối kỳ', labels: cats, allLabels: true,
        parts: [{ kind: 'bar', grouping: 'clustered', series: [{ name: c0.title.replace(' (tỷ đồng)', ''), data: v, unit: 'tỷ' }] }] });
      return;
    }
    if (c0.abs) {
      const A = Object.fromEntries(XL.codes.map((k) => [k, absOf(k)]));
      const codes = XL.codes.filter((k) => A[k].g2 != null || A[k].npl != null).sort((a, b) => ((A[b].g2 || 0) + (A[b].npl || 0)) - ((A[a].g2 || 0) + (A[a].npl || 0)));
      const { cats, arrs } = pickCodes(codes, [codes.map((k) => A[k].g2), codes.map((k) => A[k].npl)]);
      xlDraw(grid, 'rk-' + i, { title: c0.title, sub: 'tỷ đồng · nợ nhóm 2 + nợ xấu (nhóm 3–5) · xếp theo tổng', labels: cats, allLabels: true,
        parts: [{ kind: 'bar', grouping: 'stacked', series: [{ name: 'Nợ nhóm 2', data: arrs[0], unit: 'tỷ', ci: 1 }, { name: 'Nợ xấu (nhóm 3–5)', data: arrs[1], unit: 'tỷ', ci: 0 }] }] });
      return;
    }
    if (c0.stack) { // cột chồng: giá trị từng mã của các chỉ số thành phần, xếp theo tổng
      const ms = c0.stack.of.map((k) => byK[k]).filter(Boolean).map((m) => (yr && m.y ? { ...m, ...m.y } : m));
      const val = ms.map((m) => Object.fromEntries(m.cats.map((k, j) => [k, m.v[j]])));
      const codes = [...new Set(ms.flatMap((m) => m.cats))].sort((a, b) => val.reduce((t, o) => t + (o[b] || 0), 0) - val.reduce((t, o) => t + (o[a] || 0), 0));
      const { cats, arrs } = pickCodes(codes, val.map((o) => codes.map((k) => o[k] ?? null)));
      const isNpl = c0.key === 'Nợ xấu và nợ nhóm 2' && XL && XL.rows && XL.rows['129'];
      const rawOf = (m) => (isNpl ? cats.map((k) => { const a = absOf(k); return /nhóm 2/i.test(m.sub) ? a.g2 : a.npl; }) : undefined); // di chuột thấy cả số tiền
      const parts = [{ kind: 'bar', grouping: 'stacked', series: ms.map((m, j) => ({ name: nm(m.sub), data: arrs[j], unit: '%', raw: rawOf(m), rawUnit: 'tỷ' })) }];
      const tbs = ms.map((m) => { const tw = tbW(m.sub, yr); return tw ? tw[tw.length - 1] : m.tb; });
      if (tbs.every((x) => x != null) && !SC.noTB) parts.push({ kind: 'line', series: [{ name: 'TB ngành (tổng)', data: cats.map(() => tbs.reduce((a, b) => a + b, 0)), unit: '%', tb: true }] });
      xlDraw(grid, 'rk-' + i, { title: c0.title, sub: c0.stack.sub, labels: cats, parts, allLabels: true });
      return;
    }
    const c = yr && c0.y ? { ...c0, ...c0.y } : c0;
    const { cats, arrs: [v] } = pickCodes(c.cats, [c.v]);
    const am = RK_AMT.filter((a) => a.after === c0.key && c.unit !== 'tỷ');
    const mm = RK_MERGE.find((m) => m.into === c0.key), mg = mm ? [].concat(mm.add).map((k) => byK[k] && { ...byK[k], _k: k }).filter(Boolean).map((o) => (yr && o.y ? { ...o, ...o.y } : o)) : [];
    // có số tiền đi kèm (Khoa 17/12): cột = số tiền (trục trái), chấm = tỷ lệ (trục phải), vẫn xếp theo tỷ lệ
    const parts = am.length
      ? [{ kind: 'bar', grouping: am.length > 1 && !am[0].grp ? 'stacked' : 'clustered', series: am.map((a, j) => ({ name: a.key.replace(' (tỷ đồng)', ''), data: cats.map((k) => amtOf(a, k)), unit: 'tỷ', ci: j })) },
        { kind: 'line', series: [{ name: nm(c.sub), data: v, unit: c.unit, ci: 2, dots: true, toggle: false }, ...mg.map((o, j) => ({ name: /ĐANG CHO VAY/.test(nm(o.sub)) ? nm(o.sub).replace('ĐANG CHO VAY', 'đang cho vay') : nm(o.sub), ax3: (mm.ax3 || []).includes(o._k), data: cats.map((k) => { const j = o.cats.indexOf(k); return j < 0 ? null : o.v[j]; }), unit: o.unit, ci: 1, fix: ['#1E88E5', '#C2185B'][j], dots: true })) /* B131: chấm thứ 3 hồng đậm thay than đen (Khoa 19/12: đen bị chìm) */] }]
      : [{ kind: 'bar', grouping: 'clustered', series: [{ name: nm(c.sub), data: v, unit: c.unit }] }];
    const tw = tbW(c.sub, yr), tbv = tw ? tw[tw.length - 1] : c.tb;
    if (tbv != null && !SC.noTB) parts.push({ kind: 'line', series: [{ name: 'TB ngành', data: cats.map(() => tbv), unit: c.unit, tb: true }] });
    const pbOn = !yr && am.length && ((SC.key === 'securities' && c0.key === 'ROE (%)' && D.series.BVPS) || (SC.key === 'bank' && c0.key === 'Tỷ suất sinh lời trên VCSH' && D.series['VCSH thuộc về công ty mẹ'] && D.series['Số lượng cổ phiếu lưu hành'])); // B136: thêm ngân hàng (BVPS = VCSH công ty mẹ / số CP lưu hành) // B135 (Khoa 19/12): ROE kèm chấm P/B (giá hiện tại / BVPS quý gần nhất)
    const spec = { title: mm ? mm.title : pbOn ? 'ROE & P/B' : withAbbr(nm(c.title)), labels: cats, parts, allLabels: true,
      sub: am.length ? `cột: ${am.map((a) => a.key.replace(' (tỷ đồng)', '')).join(' + ')} (tỷ đồng, trục trái) · chấm: ${[c, ...mg].map((o) => short(nm(o.sub)).replace('ĐANG CHO VAY', 'đang cho vay')).join(', ')} (trục phải) · xếp theo ${mg.length ? short(nm(c.sub)) : 'chấm'}${pbOn ? ' · chấm xanh: P/B = vốn hóa hiện tại / (VCSH cổ đông mẹ ' + lastQ() + ' + tiền chào bán sau quý)' + ' (trục phải ngoài cùng, lần)' : ''}` : undefined };
    if (pbOn && SC.key === 'bank') { bankPbRoe(grid, 'rk-' + i, cats, v); return; } // B213 (Khoa 01/01): ngân hàng dùng chart P/B 5 năm & ROE, bỏ cột VCSH và đường TB ngành
    xlDraw(grid, 'rk-' + i, spec);
    if (pbOn) (async () => {
      const lastV = (a) => { if (!a) return null; for (let j = a.length - 1; j >= 0; j--) if (a[j] != null) return a[j]; return null; };
      /* B201c (Khoa 25/12): P/B = giá hiện tại × số CP lưu hành hiện tại / (VCSH cổ đông mẹ quý gần nhất + tiền thu từ đợt chào bán CHƯA vào VCSH quý đó).
         Số CP hiện tại, số CP cuối quý, đợt phát hành (giá, số lượng, ngày niêm yết): VNDirect. Đợt chào bán có giá > 0, chưa niêm yết trước ngày cuối quý,
         và phần CP đó đã nằm trong số CP hiện tại → cộng tiền vào VCSH (vd. MSB 936 triệu CP × 10.000đ). Chia thưởng / cổ tức cổ phiếu: không cộng tiền. */
      const eqk = SC.key === 'bank' ? 'VCSH thuộc về công ty mẹ' : Object.keys(D.series).find((x) => /^VCSH thuộc về cổ đông công ty mẹ/.test(x));
      const shQ = (k) => (SC.key === 'bank' ? lastV((D.series['Số lượng cổ phiếu lưu hành'] || {})[k]) : ((v, b) => (v != null && b > 0 ? v * 1e9 / b : null))(lastV((D.series[eqk] || {})[k]), lastV((D.series.BVPS || {})[k])));
      const qe = ((q) => { const m = /Q([1-4])[ /](\d{4})/.exec(q || ''); return m ? `${m[2]}-${['03-31', '06-30', '09-30', '12-31'][m[1] - 1]}` : null; })(D.quarters[D.quarters.length - 1]);
      const [px, qa] = await Promise.all([Promise.all(cats.map((k) => closePx(k))), Promise.all(cats.map((k) => pbInputs(k, qe)))]);
      const pb = cats.map((k, j) => { const e = lastV((D.series[eqk] || {})[k]), a = qa[j] || {}, n = a.n || shQ(k); return px[j] && e > 0 && n > 0 ? px[j] * n / (e * 1e9 + (a.cash || 0)) : null; });
      if (!pb.some((x) => x != null)) return;
      const cv = document.getElementById('rk-' + i), card = cv && cv.closest('.card'); if (!card) return;
      const tmp = document.createElement('div'); card.replaceWith(tmp);
      const sp = { ...spec, parts: spec.parts.map((p, pi) => (pi === 1 ? { ...p, series: [...p.series, { name: 'P/B', data: pb, unit: 'x', fix: '#1E88E5', dots: true, ax3: true }] } : p)) };
      xlDraw(tmp, 'rk-' + i, sp); tmp.replaceWith(...tmp.childNodes);
    })();
  });
  const tbl = fromD && !SC.noOvTable && show('Tổng quan', 'Bảng chỉ số');
  $('rk-table-block').classList.toggle('hidden', !tbl);
  if (tbl) { $('rk-table-title').textContent = `Bảng chỉ số ${nShow} ${SC.ent}`; renderOvTable('rk-table'); }

}

// Cơ cấu: sổ chọn theo chủ đề — chọn 1 chủ đề thì hiện cả biểu đồ số tiền và biểu đồ tỷ trọng của chủ đề đó
const CC_LABEL = { 'tiền gửi': 'Nguồn huy động (tiền gửi KH, TCTD, giấy tờ có giá)', 'tiền gửi (2)': 'Tiền gửi theo loại (không kỳ hạn, có kỳ hạn…)',
  'các khoảng dự phòng': 'Các khoản dự phòng', 'nợ': 'Nợ theo nhóm (nhóm 2–5)' };
const ccTopic = (k) => k.replace(/^(Cơ cấu|Tỷ trọng)\s+/, '');
const ccLabel = (t) => CC_LABEL[t] || (t.charAt(0).toUpperCase() + t.slice(1));
function renderCoCau() {
  $('cc-title').textContent = `Cơ cấu theo ${SC.ent} — ${XL.quarterNganh}`;
  $('cc-sub').textContent = 'Biểu đồ chồng theo từng ' + SC.ent + '; biểu đồ tỷ trọng quy về 100%';
  const grid = $('cc-charts'); grid.replaceChildren(); dropCharts('cc-');
  const list = xlOrder('Cơ cấu', XL.cocau.filter((c) => xlShow('Cơ cấu', c.key)));
  const topics = []; list.forEach((c) => { const t = ccTopic(c.key); if (!topics.includes(t)) topics.push(t); });
  if (st.ccSel && !topics.includes(st.ccSel)) st.ccSel = '';
  const sel = $('cc-metric');
  sel.replaceChildren(el('option', { value: '' }, `Tất cả chủ đề (${topics.length})`), ...topics.map((t) => el('option', { value: t }, ccLabel(t))));
  sel.value = st.ccSel || ''; sel.onchange = () => { st.ccSel = sel.value; renderCoCau(); };
  let show = list.filter((c) => !st.ccSel || ccTopic(c.key) === st.ccSel);
  // chủ đề chỉ có biểu đồ số tiền (vd. Cơ cấu nợ): tự thêm biểu đồ tỷ trọng ngay sau — cả khi xem "Tất cả chủ đề" (B91, Khoa 18/12)
  show = show.flatMap((c) => (c.grouping !== 'percentStacked' && !show.some((x) => x !== c && x.grouping === 'percentStacked' && ccTopic(x.key) === ccTopic(c.key))
    ? [c, { ...c, title: c.title.replace(/^Cơ cấu/, 'Tỷ trọng'), grouping: 'percentStacked' }] : [c]));
  // B89 (Khoa 18/12): chart các khoản dự phòng — "Dự phòng cho vay khách hàng" lên đầu (màu xanh)
  show = show.map((c) => (/dự phòng/i.test(c.title) && c.series.some((x) => x.name === 'Dự phòng cho vay khách hàng')
    ? { ...c, series: [...c.series.filter((x) => x.name === 'Dự phòng cho vay khách hàng'), ...c.series.filter((x) => x.name !== 'Dự phòng cho vay khách hàng')] } : c));
  show.forEach((c, i) => {
    const { cats, arrs } = pickCodes(c.cats, c.series.map((x) => x.v));
    xlDraw(grid, 'cc-' + i, { title: c.title, labels: cats, tall: true, allLabels: true,
      parts: [{ kind: 'bar', grouping: c.grouping, series: c.series.map((x, j) => ({ name: x.name, data: arrs[j], unit: c.unit })) }] });
  });
}

// Chi tiết theo Excel: đủ các biểu đồ của sheet "Chi tiết" cho từng mã
// KPI riêng từng mã (số cửa hàng, doanh thu theo mảng…): data/kpi/<MÃ>.json, theo tháng/quý
// logo công ty thay cho mã (Simplize -> Vietstock -> chữ mã nếu không tải được)
const LOGO = [(c) => `https://cdn.simplize.vn/simplizevn/logo/${c}.jpeg`, (c) => `https://finance.vietstock.vn/image/${c}`];
function nameWithLogo(code, name) {
  const txt = el('span', { class: 'ent-code' }, `${code} · `), img = el('img', { class: 'ent-logo', alt: code, title: code, hidden: '' });
  let k = 0; const next = () => { if (k < LOGO.length) img.src = LOGO[k++](code); else img.remove(); };
  img.onload = () => { if (img.naturalWidth < 20) return next(); img.hidden = false; txt.remove(); }; // ảnh 1x1 = không có logo
  img.onerror = next; next();
  return [img, txt, name || ''];
}
let KPIIDX = null; const KPID = {};
async function ensureKpi(code) {
  if (!KPIIDX) KPIIDX = await getJSON('data/kpi/index.json').catch(() => ({ codes: [] }));
  if (KPIIDX.codes.includes(code) && !KPID[code]) KPID[code] = await getJSON(`data/kpi/${code}.json`).catch(() => ({ charts: [] }));
}
const kpiNeedsLoad = (code) => !KPIIDX || (KPIIDX.codes.includes(code) && !KPID[code]);
function kpiSeries(R, P, x, B) {
  const a = (R[x.row] || []).slice();
  const lag = x.fn === 'qoq' ? 1 : /^Q/.test(P[0] || '') ? 4 : /^T/.test(P[0] || '') ? 12 : 1;
  if (x.fn === 'div') { const d = R[x.den] || []; return a.map((v, i) => (v == null || !d[i] ? null : (v / d[i]) * (x.k || 1))); }
  if (x.fn === 'yoy' || x.fn === 'qoq') {
    const base = x.fn === 'yoy' && B ? B[x.row] || [] : null; // năm tự cộng: năm dở so với cùng số quý/tháng năm trước
    return a.map((v, i) => { const b = base ? base[i] : a[i - lag]; return (!base && i < lag) || v == null || !b ? null : v / Math.abs(b) - 1; });
  }
  return a.map((v) => (v === 0 && x.unit === 'cửa hàng' ? null : v == null || !x.k ? v : v * x.k)); // k: đổi đơn vị (vd. tấn -> nghìn tấn)
}
/* Không có sheet năm: tự cộng từ quý/tháng. Số tiền -> cộng; số cửa hàng và tỷ lệ (|giá trị| ≤ 1,5) -> lấy kỳ cuối năm.
   Năm chưa đủ kỳ ghi '2026 (9T)' và tăng trưởng so với cùng số kỳ năm trước. */
function kpiYearly(K) {
  if (K._Y) return K._Y;
  const P = K.periods || [], per = /^Q/.test(P[0] || '') ? 3 : 1, full = per === 3 ? 4 : 12;
  const yOf = (p) => +p.split('/')[1], sub = (p) => +p.slice(1).split('/')[0];
  const years = [...new Set(P.map(yOf))];
  const idx = Object.fromEntries(years.map((y) => [y, P.map((p, i) => (yOf(p) === y ? i : -1)).filter((i) => i >= 0)]));
  const label = (y) => (idx[y].length >= full ? String(y) : `${y} (${Math.max(...idx[y].map((i) => sub(P[i]))) * per}T)`);
  const ratio = (a) => a.every((v) => v == null || Math.abs(v) <= 1.5);
  // cách gộp: 'sum' số tiền · 'last' số cửa hàng, lũy kế, tỷ lệ · 'avg' doanh thu/cửa hàng (bình quân 1 kỳ)
  const agg = (a, ii, how) => { const xs = ii.map((i) => a[i]).filter((v) => v != null); if (!xs.length) return null;
    const sum = xs.reduce((s, v) => s + v, 0); return how === 'last' ? xs[xs.length - 1] : how === 'avg' ? sum / xs.length : sum; };
  const R = {}, B = {};
  for (const [k, a] of Object.entries(K.rows)) {
    const last = /\/\s*cửa hàng/i.test(k) ? 'avg' : ratio(a) || /cửa hàng|lu[ỹỹ] kế/i.test(k) ? 'last' : 'sum';
    R[k] = years.map((y) => agg(a, idx[y], last));
    B[k] = years.map((y, j) => { // gốc so sánh: năm trước, cùng các kỳ đã có của năm này
      if (!j) return null; const subs = new Set(idx[y].map((i) => sub(P[i])));
      return agg(a, idx[years[j - 1]].filter((i) => subs.has(sub(P[i]))), last);
    });
  }
  return (K._Y = { P: years.map(label), R, B });
}
function drawKpi(grid, code, group) {
  const K = KPID[code]; if (!K) return;
  const hasY = (K.periodsY || []).length, auto = st.freq === 'Y' && !hasY && (K.periods || []).length;
  const yr = auto || (st.freq === 'Y' && hasY) || !(K.periods || []).length;
  const AY = auto ? kpiYearly(K) : null;
  const P = AY ? AY.P : yr ? K.periodsY : K.periods, R = AY ? AY.R : yr ? K.rowsY : K.rows, B = AY ? AY.B : null;
  const n = yr ? 1 : /^Q/.test(P[0] || '') ? 4 : 12, k = Math.min(P.length, st.range * n);
  // biểu đồ gộp có thể tách riêng (TFin Admin › Hiển thị biểu đồ › Tách biểu đồ KPI)
  const merged = (c) => ((((VIEW['Tách biểu đồ KPI'] || {})['Mã'] || {})[code] || {})[c.toggle]) !== false;
  // biểu đồ theo tháng (c.m): dùng periodsM/rowsM; ẩn khi xem theo năm
  K.charts.flatMap((c) => (c.split && !merged(c) ? c.split : [c]))
    .filter((c) => c.group === group && xlShow('Chi tiết', c.key, c.group) && !(c.m && (yr || !(K.periodsM || []).length))).forEach((c, i) => {
    const PP = c.m ? K.periodsM : P, RR = c.m ? K.rowsM : R, kk = c.m ? Math.min(PP.length, st.range * 12) : k;
    const parts = c.parts.map((p) => ({ kind: p.kind, grouping: p.grouping, sec: p.sec,
      series: p.series.filter((x) => !(yr && x.fn === 'qoq')).map((x) => ({ name: x.name, data: kpiSeries(RR, PP, x, c.m ? null : B).slice(-kk), unit: x.unit })) }))
      .filter((p) => p.series.length);
    const L = PP.slice(-kk), s0 = trimLabels(L, parts.flatMap((p) => p.series.map((x) => x.data)));
    parts.forEach((p) => p.series.forEach((x) => { x.data = x.data.slice(s0); }));
    xlDraw(grid, 'bc-k' + i, { title: c.title, labels: L.slice(s0), parts });
  });
}

// Tăng trưởng huy động / tín dụng: thay đường % trong file bằng 2 đường tự tính YoY và YTD (bấm chú thích để bật/tắt)
const GROW = [{ title: 'Tăng trưởng huy động', bars: [67, 68, 69] }, { title: 'Tăng trưởng tín dụng', bars: [76, 77] }];
function growLines(c, parts, code, yr, k) {
  const g = GROW.find((x) => x.title === c.title && c.parts.some((p) => p.kind === 'bar' && x.bars.every((r) => p.series.some((s) => s.row === r))));
  if (!g) return;
  const full = (row) => { const r = XL.rows[row], d = yr ? r.y : r.v; return d[code] || d['*'] || []; };
  const ser = g.bars.map(full), n = Math.max(...ser.map((a) => a.length));
  const tot = Array.from({ length: n }, (_, i) => (ser.every((a) => a[i] == null) ? null : ser.reduce((x, a) => x + (a[i] || 0), 0)));
  const off = (L, j) => (j >= 0 && L[j] ? 1 : 0);
  const gr = (a, b) => (a == null || !b ? null : a / b - 1);
  const lab = yr ? XL.years.map(String) : XL.quarters, sh = lab.length - n; // số liệu canh phải theo nhãn kỳ
  const yoy = tot.map((v, i) => gr(v, tot[i - (yr ? 1 : 4)]));
  const ytd = yr ? null : tot.map((v, i) => { const q = lab[i + sh] || '', y = +q.slice(3); const j = lab.indexOf('Q4/' + (y - 1)) - sh; return off(lab, j + sh) ? gr(v, tot[j]) : null; });
  const line = parts.find((p) => p.kind === 'line');
  // ngành NH báo tăng trưởng từ đầu năm: YTD là đường chính; YoY mặc định ẩn, bấm chú thích để bật
  const S = [];
  if (ytd) S.push({ name: 'Tăng trưởng YTD (%)', data: ytd.slice(-k), unit: '%', toggle: true });
  S.push({ name: 'Tăng trưởng YoY (%)', data: yoy.slice(-k), unit: '%', toggle: true, defHidden: !!ytd });
  if (line) line.series = S; else parts.push({ kind: 'line', grouping: 'standard', sec: false, series: S });
}

/* B69 (Khoa 17/12): chart Chi tiết chỉ có đường tỷ lệ → thêm cột quy mô (tỷ đồng, trục trái).
   r(row) = chuỗi số của mã theo dòng bộ biểu đồ (đã cắt theo khoảng xem), d(name) = chuỗi từ dữ liệu từng mã (D). */
function scaleBars(key, r, d) {
  const B = (name, data, ci) => ({ name, data, unit: 'tỷ', ci });
  const S = (rows) => { const a = rows.map(r); return a[0].map((_, i) => (a.some((x) => x[i] == null) ? null : a.reduce((t, x) => t + x[i], 0))); };
  const mul = (a, b) => a.map((v, i) => (v == null || b[i] == null ? null : v * b[i]));
  const abs = (a) => a.map((v) => (v == null ? null : Math.abs(v)));
  const M = {
    bank: {
      NIM: () => [B('Tài sản sinh lãi', S(['103', '104', '105', '106']), 0)],
      COF: () => [B('Nguồn vốn chịu lãi', S(['67', '68', '69']), 0)],
      CASA: () => [B('Tiền gửi không kỳ hạn (CASA)', r('166'), 0), B('Tiền gửi khách hàng', r('67'), 1)],
      CIR: () => [B('Tổng thu nhập hoạt động (TOI)', r('42'), 0), B('Chi phí hoạt động', abs(r('55')), 1)],
      ROE: () => [B('Vốn chủ sở hữu', r('154'), 0)],
      ROA: () => [B('Tài sản sinh lãi', S(['103', '104', '105', '106']), 0)],
      'Tăng trưởng huy động từng mảng': () => [B('Tiền gửi KH', r('67'), 0), B('Tiền gửi TCTD khác', r('68'), 1), B('Giấy tờ có giá', r('69'), 2)],
      'Tăng trưởng tiền gửi': () => [B('Tiền gửi KH', r('67'), 0)],
      'Tăng trưởng tín dụng (2)': () => [B('Dư nợ cho vay KH', r('103'), 0)],
      'Tăng trưởng Huy động & Tín dụng': () => [B('Dư nợ cho vay KH', r('103'), 0), B('Tiền gửi KH', r('67'), 1)],
      'Tăng trưởng thu nhập lãi thuần': () => [B('Thu nhập lãi thuần (NII)', r('28'), 0), B('LNST', d('Lợi nhuận sau thuế (PAT)'), 1)],
      'Tăng trưởng thu nhập ngoài lãi': () => [B('Hoạt động dịch vụ', r('37'), 0), B('Kinh doanh ngoại hối', r('38'), 1), B('Kinh doanh & đầu tư chứng khoán', r('39'), 2), B('Thu nhập khác', r('40'), 3)],
      'Tăng trưởng cho vay theo thời hạn YTD': () => [B('Cho vay ngắn hạn', r('83'), 0), B('Cho vay trung hạn', r('84'), 1), B('Cho vay dài hạn', r('85'), 2)],
      'Tăng trưởng cho vay theo thời hạn YoY': () => [B('Cho vay ngắn hạn', r('83'), 0), B('Cho vay trung hạn', r('84'), 1), B('Cho vay dài hạn', r('85'), 2)],
      LLR: () => [B('Dự phòng cho vay KH', abs(r('174')), 0), B('Dư nợ xấu (nhóm 3–5)', S(['130', '131', '132']), 1)],
      NPL: () => [B('Dư nợ xấu (nhóm 3–5)', S(['130', '131', '132']), 0)],
      LDR: () => [B('Dư nợ cho vay KH', r('103'), 0), B('Tiền gửi KH', r('67'), 1)],
      'Tỷ lệ thanh khoản LDR': () => [B('Dư nợ cho vay KH', r('103'), 0), B('Tiền gửi KH', r('67'), 1)],
    },
    securities: {
      'Biên lợi nhuận gộp': () => [B('Doanh thu hoạt động', r('180'), 0), B('Lợi nhuận gộp', S(['30', '31', '32', '33', '34', '35']), 1)],
      'Biên LNTT': () => [B('Doanh thu hoạt động', r('180'), 0), B('LNTT', r('181'), 1)],
      'Biên LNST': () => [B('Doanh thu hoạt động', r('180'), 0), B('LNST', mul(r('167'), r('180')), 1)],
      ROA: () => [B('Tổng tài sản', mul(d('Tổng tài sản / VCSH (%)'), r('119')), 0)],
      ROE: () => [B('VCSH', r('119'), 0)],
      'Tăng trưởng từng mảng': () => [B('LN môi giới', r('98'), 0), B('LN tự doanh', r('102'), 1), B('LN cho vay', r('106'), 2), B('LN IB', r('110'), 3)],
      'BLN Môi giới': () => [B('Doanh thu môi giới', r('97'), 0), B('LN môi giới', r('98'), 1)],
      'BLN Tự doanh': () => [B('LN tự doanh', r('102'), 0), B('Lợi nhuận gộp', S(['30', '31', '32', '33', '34', '35']), 1)],
    },
  };
  const BLN = {
    'Biên lợi nhuận': () => [B('Doanh thu thuần', r('4'), 0), B('Lợi nhuận gộp', r('5'), 1), B('Lợi nhuận ròng', r('7'), 2)],
    'Hiệu quả sử dụng vốn': () => [B('Tổng tài sản', r('75'), 0), B('VCSH', r('30'), 1)],
    'Khả năng thanh toán lãi vay': () => [B('LN trước lãi vay (EBIT)', mul(r('32'), r('109')), 0), B('Chi phí lãi vay', abs(r('109')), 1)],
    'Vòng quay hàng tồn kho': () => [B('Hàng tồn kho', r('34'), 0)],
    'Tiền mặt / Nợ ngắn hạn': () => [B('Tiền và tương đương tiền', r('60'), 0), B('Nợ ngắn hạn', d('Nợ ngắn hạn'), 1)],
    '(Tiền mặt + đầu tư ngắn hạn) / Tổng tài sản': () => [B('Tiền + đầu tư ngắn hạn', S(['60', '61']), 0), B('Tổng tài sản', r('75'), 1)],
    'Hàng tồn kho / Tổng tài sản': () => [B('Hàng tồn kho', r('34'), 0), B('Tổng tài sản', r('75'), 1)],
  };
  M.production = BLN; M.realestate = BLN;
  const f = (M[SC.key] || {})[key];
  try { return f ? f() : null; } catch (e) { return null; }
}
function withScale(key, parts, r, d) {
  if (parts.some((p) => p.kind === 'bar')) return parts;
  const bars = scaleBars(key, r, d); if (!bars || !bars.some((b) => b.data.some((v) => v != null))) return parts;
  return [{ kind: 'bar', grouping: 'clustered', series: bars }, ...parts.map((p) => ({ ...p, series: p.series.map((x) => ({ ...x, dash: undefined })) }))];
}
/* B85 (Khoa 18/12): Chi tiết NH theo quý — các tỷ lệ dao động mạnh tính thêm theo 4 quý gần nhất (TTM)
   CIR: chi phí 4 quý / TOI 4 quý (đường chính) + CIR từng quý (đường mờ) + TB ngành 4 quý (trung bình các NH, như TB gốc).
   Nợ xấu hình thành mới, Trích lập/Cho vay: tổng 4 quý / dư nợ bình quân 5 điểm cuối quý (cùng chuẩn Chi phí tín dụng ở tab Ngành). */
function ttmDetail(key, parts, code, k) {
  const R = XL.rows, full = (row, c = code) => ((R[row] && R[row].v[c]) || []).slice();
  const sum4 = (a, i) => { if (i < 3) return null; let t = 0; for (let j = i - 3; j <= i; j++) { if (a[j] == null) return null; t += a[j]; } return t; };
  const avg5 = (L, i) => { if (i < 4) return null; let t = 0; for (let j = i - 4; j <= i; j++) { if (!L[j]) return null; t += L[j]; } return t / 5; };
  const cirT = (c) => { const cir = full('8', c), toi = full('42', c), opx = toi.map((v, i) => (v != null && cir[i] != null ? v * cir[i] : null));
    return toi.map((_, i) => { const a = sum4(opx, i), b = sum4(toi, i); return a != null && b > 0 ? a / b : null; }); }; // TOI 4 quý âm (vd NVB Q4/2024) → bỏ
  const line = parts.find((p) => p.kind === 'line'), bar = parts.find((p) => p.kind === 'bar');
  if (key === 'CIR' && line) {
    const qi = line.series.findIndex((x) => !x.tb); if (qi < 0) return;
    const q = line.series[qi], mine = cirT(code).slice(-k);
    // B95: TB ngành 4 quý = tổng chi phí 4 quý / tổng TOI 4 quý của các NH (bình quân có trọng số, không còn trung bình cộng đơn giản)
    const opx4 = (c) => { const cir = full('8', c), toi = full('42', c); return toi.map((_, i) => { const a = sum4(toi.map((v, j) => (v != null && cir[j] != null ? v * cir[j] : null)), i), b = sum4(toi, i); return a != null && b > 0 ? [a, b] : null; }); };
    const P = XL.codes.map(opx4), n = Math.max(...P.map((x) => x.length));
    const tb = Array.from({ length: n }, (_, i) => { let a = 0, b = 0; P.forEach((x) => { const v = x[i - n + x.length]; if (v) { a += v[0]; b += v[1]; } }); return b ? a / b : null; }).slice(-k);
    line.series = [{ ...q, name: 'CIR 4 quý gần nhất', data: mine }, { ...q, name: 'CIR từng quý', faint: true },
      ...line.series.filter((x) => x.tb).map((x) => ({ ...x, name: 'TB ngành (4 quý)', data: tb }))];
  }
  if (key === 'Tỷ lệ nợ xấu hình thành mới' && bar) {
    const L = full('103'), nf = full('143'), dp = full('54').map((v) => (v == null ? null : -v));
    const num = nf.map((v, i) => (v == null || !i || !L[i] || !L[i - 1] ? null : v * (L[i] + L[i - 1]) / 2));
    const t = (a) => a.map((_, i) => { const x = sum4(a, i), y = avg5(L, i); return x != null && y ? x / y : null; }).slice(-k);
    bar.series = bar.series.map((x) => (/hình thành/i.test(x.name) ? { ...x, name: 'Nợ xấu hình thành mới (4 quý)', data: t(num) }
      : /Trích lập/i.test(x.name) ? { ...x, name: 'Trích lập / Cho vay (4 quý)', data: t(dp) } : x));
  }
}
/* B88 (Khoa 18/12): Chi tiết NH — bổ sung cho đủ các chart của tab Ngành (số của riêng NH, tính trên toàn chuỗi rồi mới cắt theo khoảng xem).
   Trả về [{group, key, title, parts}] + sửa tại chỗ vài chart có sẵn (thêm đường tăng trưởng, đổi tên chart tỷ trọng trùng tên). */
// B94: tỷ lệ 4 quý gần nhất từ tỷ lệ theo quý (×4): bình quân có trọng số theo quy mô bình quân từng quý.
// NIM/YOEA: quy mô quý = 4 × NII / NIM (đúng mẫu số công thức); COF: tiền gửi KH + tiền gửi TCTD + GTCG + vay TCTD
function rate4q(code, k) {
  const R = XL.rows, lab = XL.quarters, n = lab.length;
  const pad = (a) => { a = a || []; return Array.from({ length: n }, (_, i) => { const v = a[i - (n - a.length)]; return v == null ? null : v; }); };
  const row = (r) => pad(R[r] && R[r].v[code]);
  const ds = (name) => { const src = (D.series[name] || {})[code]; return lab.map((q) => { const j = D.quarters.indexOf(q.replace('/', ' ')); return j < 0 || !src ? null : src[j]; }); };
  const nim = row('4'), yoea = row('61'), cof = row('10'), nii = ds('Thu nhập lãi thuần (NII)'), vay = ds('Vay TCTD khác');
  if (!nim.some((v) => v != null)) return null;
  const WI = nim.map((r, i) => (r && nii[i] != null ? (4 * nii[i]) / r : null));
  const f = [row('67'), row('68'), row('69')], F = lab.map((_, i) => (f.some((a) => a[i] == null) ? null : f[0][i] + f[1][i] + f[2][i] + (vay[i] || 0)));
  const WF = F.map((v, i) => (i && v != null && F[i - 1] != null ? (v + F[i - 1]) / 2 : null));
  const t = (r, w) => r.map((_, i) => { if (i < 3) return null; let a = 0, b = 0; for (let j = i - 3; j <= i; j++) { if (r[j] == null || !(w[j] > 0)) return null; a += r[j] * w[j]; b += w[j]; } return a / b; }).slice(-k);
  return { nim: t(nim, WI), yoea: t(yoea, WI), cof: t(cof, WF) };
}
function bankDetailExtras(code, yr, k) {
  const R = XL.rows, lab = yr ? XL.years.map(String) : XL.quarters, n = lab.length;
  const pad = (a) => { a = a || []; return Array.from({ length: n }, (_, i) => { const v = a[i - (n - a.length)]; return v == null ? null : v; }); };
  const row = (r, c = code) => pad(R[r] ? (yr ? R[r].y : R[r].v)[c] : null);
  const dser = (name, c = code) => { const src = yr ? ((D.seriesY || {})[name] || {})[c] : ((D.series[name] || {})[c]), dl = yr ? (D.years || []).map(String) : D.quarters;
    return lab.map((q) => { const j = dl.indexOf(yr ? q : q.replace('/', ' ')); return j < 0 || !src ? null : (src[j] == null ? null : src[j]); }); };
  const add = (...as) => lab.map((_, i) => (as.some((a) => a[i] == null) ? null : as.reduce((t, a) => t + a[i], 0)));
  const gr = (a, b) => (a == null || b == null || b <= 0 ? null : a / b - 1); // gốc âm/0 (vd hoàn nhập dự phòng) → không tính %
  const qoq = (a) => a.map((v, i) => (i ? gr(v, a[i - 1]) : null));
  const yoy = (a) => a.map((v, i) => gr(v, a[i - (yr ? 1 : 4)]));
  const ytd = (a) => a.map((v, i) => { const y = +lab[i].slice(3), j = lab.indexOf('Q4/' + (y - 1)); return j >= 0 ? gr(v, a[j]) : null; });
  const cut = (a) => a.slice(-k);
  const B = (name, data, ci, extra) => ({ name, data: cut(data), unit: 'tỷ', ci, ...extra });
  const Lp = (name, data, ci, extra) => ({ name, data: cut(data), unit: '%', ci, toggle: true, ...extra });
  const growthLines = (a) => [...(yr ? [] : [Lp('Tăng trưởng QoQ', qoq(a), 2, { defHidden: true })]), Lp('Tăng trưởng YoY', yoy(a), 3), ...(yr ? [] : [Lp('Tăng trưởng YTD', ytd(a), 4)])];
  const agg = (f) => lab.map((_, i) => { let t = 0, any = false; XL.codes.forEach((c) => { const v = f(c, i); if (v != null) { t += v; any = true; } }); return any ? t : null; });
  const out = [];
  // Chất lượng tài sản
  const npl = add(row('130'), row('131'), row('132'));
  out.push({ group: 'Chất lượng tài sản', key: 'Nợ xấu (nhóm 3–5) và tăng trưởng', title: 'Nợ xấu (nhóm 3–5) và tăng trưởng', parts: [{ kind: 'bar', grouping: 'clustered', series: [B('Dư nợ xấu', npl, 0)] }, { kind: 'line', series: growthLines(npl) }] });
  const g2 = row('129');
  out.push({ group: 'Chất lượng tài sản', key: 'Nợ nhóm 2 và tăng trưởng', title: 'Nợ nhóm 2 và tăng trưởng', parts: [{ kind: 'bar', grouping: 'clustered', series: [B('Dư nợ nhóm 2', g2, 0)] }, { kind: 'line', series: growthLines(g2) }] });
  const dp = row('54').map((v) => (v == null ? null : -v));
  const cumYoY = yr ? null : dp.map((_, i) => { const y = lab[i].slice(3), q = +lab[i][1]; let a = 0, b = 0; for (let j = 0; j < q; j++) { const x = dp[i - j], z = dp[i - j - 4]; if (x == null || z == null) return null; a += x; b += z; } return gr(a, b); });
  out.push({ group: 'Chất lượng tài sản', key: 'Chi phí trích lập dự phòng và tăng trưởng', title: 'Chi phí trích lập dự phòng và tăng trưởng', parts: [{ kind: 'bar', grouping: 'clustered', series: [B('Trích lập dự phòng', dp, 0)] },
    { kind: 'line', series: [...(yr ? [] : [Lp('Tăng trưởng QoQ', qoq(dp), 2, { defHidden: true })]), Lp('Tăng trưởng YoY', yoy(dp), 3), ...(cumYoY ? [Lp('Lũy kế từ đầu năm YoY', cumYoY, 4)] : [])] }] });
  const L = row('103');
  if (yr) {
    const cc = dp.map((v, i) => (v == null || !L[i] || !L[i - 1] ? null : v / ((L[i] + L[i - 1]) / 2)));
    out.push({ group: 'Chất lượng tài sản', key: 'Chi phí tín dụng', title: 'Chi phí tín dụng', parts: [{ kind: 'bar', grouping: 'clustered', series: [B('Trích lập trong năm', dp, 0)] }, { kind: 'line', series: [Lp('Chi phí tín dụng', cc, 3)] }] });
  } else {
    const s4 = dp.map((_, i) => { if (i < 3) return null; let t = 0; for (let j = i - 3; j <= i; j++) { if (dp[j] == null) return null; t += dp[j]; } return t; });
    const a5 = L.map((_, i) => { if (i < 4) return null; let t = 0; for (let j = i - 4; j <= i; j++) { if (!L[j]) return null; t += L[j]; } return t / 5; });
    const ccT = s4.map((v, i) => (v == null || !a5[i] ? null : v / a5[i]));
    const cc4 = dp.map((v, i) => (v == null || !i || !L[i] || !L[i - 1] ? null : (v * 4) / ((L[i] + L[i - 1]) / 2)));
    const T = bankTotals(), tb = T ? pad(T.ccT) : null;
    out.push({ group: 'Chất lượng tài sản', key: 'Chi phí tín dụng', title: 'Chi phí tín dụng (4 quý gần nhất)', parts: [{ kind: 'bar', grouping: 'clustered', series: [B('Trích lập 4 quý gần nhất', s4, 0)] },
      { kind: 'line', series: [Lp('Chi phí tín dụng (4 quý gần nhất)', ccT, 3), Lp('Năm hóa theo quý (×4)', cc4, 2, { defHidden: true }), ...(tb ? [{ ...Lp('Toàn ngành (4 quý)', tb, 5), tb: true }] : [])] }] });
  }
  // B168 (Khoa 21/12): tỷ trọng cho vay theo ngành của từng NH (cột chồng 100%); "DV cộng đồng & cá nhân" + "Khác" gộp thành "Cá nhân & khác"
  // vì mỗi NH xếp cho vay cá nhân một kiểu (ACB, TCB để vào "Các ngành khác"). Quý NH không công bố đủ (vd. chỉ có Khác = 100%) thì bỏ trống; NH có dưới 4 quý đủ số thì không hiện chart (B175).
  { const NG = ['Bất động sản và tư vấn', 'Xây dựng', 'Sản xuất', 'Thương mại', 'Dịch vụ cộng đồng và cá nhân', 'Ngành khác'], sv0 = NG.map((g) => dser(`Cho vay ${g} (%)`));
    const full = sv0[0].map((_, i) => sv0.every((x) => x[i] != null)), f = (a) => a.map((v, i) => (full[i] ? v : null));
    const G = [['Bất động sản và tư vấn', f(sv0[0])], ['Xây dựng', f(sv0[1])], ['Sản xuất', f(sv0[2])], ['Thương mại', f(sv0[3])], ['Cá nhân & khác', sv0[4].map((v, i) => (full[i] ? v + sv0[5][i] : null))]];
    if (full.filter(Boolean).length >= 4) out.push({ group: 'Cơ cấu cho vay', key: 'Tỷ trọng cho vay theo ngành', title: 'Tỷ trọng cho vay theo ngành', sub: 'tỷ trọng dư nợ cho vay theo ngành kinh tế (thuyết minh BCTC) · "Cá nhân & khác" gồm dịch vụ cộng đồng, cá nhân, nông nghiệp và ngành khác',
      parts: [{ kind: 'bar', grouping: 'percentStacked', series: G.map(([n, d], j) => ({ name: n, data: d, unit: '%', fix: SECC[j] })) }] }); }
  out.push({ group: 'Chất lượng tài sản', key: 'Dự phòng / Cho vay', title: 'Dự phòng / Cho vay', parts: [{ kind: 'bar', grouping: 'clustered', series: [B('Số dư dự phòng tổn thất cho vay', dser('Dự phòng tổn thất cho vay'), 0)] },
    { kind: 'line', series: [Lp('Dự phòng / Cho vay', dser('Dự phòng / Cho vay (%)'), 3), { ...Lp('TB ngành', dser('Dự phòng / Cho vay (%)', 'TB'), 5), tb: true }] }] });
  // An toàn vốn: vốn liên ngân hàng (thay chart cũ "Tiền gửi của TCTD khác / Nợ phải trả") và SMLR
  const dep = row('68'), vay = dser('Vay TCTD khác'), cus = row('67'), gt = row('69');
  const share = (d, v, c, g) => lab.map((_, i) => (d[i] == null || c[i] == null || g[i] == null ? null : (d[i] + (v[i] || 0)) / (d[i] + (v[i] || 0) + c[i] + g[i])));
  const iDep = agg((c, i) => row('68', c)[i]), iVay = agg((c, i) => dser('Vay TCTD khác', c)[i]), iCus = agg((c, i) => row('67', c)[i]), iGt = agg((c, i) => row('69', c)[i]);
  out.push({ group: 'An toàn vốn', key: 'Phụ thuộc vốn liên ngân hàng', title: 'Phụ thuộc vốn liên ngân hàng', parts: [{ kind: 'bar', grouping: 'stacked', series: [B('Tiền gửi của TCTD khác', dep, 0), B('Vay TCTD khác', vay, 1)] },
    { kind: 'line', series: [Lp('Vốn liên ngân hàng / tổng huy động', share(dep, vay, cus, gt), 3), { ...Lp('Toàn ngành', share(iDep, iVay, iCus, iGt), 5), tb: true }, Lp('Tiền gửi của TCTD khác / Nợ phải trả', row('162'), 2, { defHidden: true })] }] });
  const mlt = add(row('84'), row('85')), sm = row('148');
  const st = mlt.map((v, i) => (v && sm[i] > 0 ? v / sm[i] : null));
  const iM = agg((c, i) => { const m = (row('84', c)[i] || 0) + (row('85', c)[i] || 0), r = row('148', c)[i]; return m && r > 0 ? m : null; });
  const iS = agg((c, i) => { const m = (row('84', c)[i] || 0) + (row('85', c)[i] || 0), r = row('148', c)[i]; return m && r > 0 ? m / r : null; });
  out.push({ group: 'An toàn vốn', key: 'Vốn ngắn hạn cho vay trung và dài hạn (SMLR)', title: 'Vốn ngắn hạn cho vay trung và dài hạn (SMLR)', parts: [{ kind: 'bar', grouping: 'clustered', series: [B('Vốn ngắn hạn', st, 1), B('Cho vay trung và dài hạn', mlt, 0)] },
    { kind: 'line', series: [Lp('SMLR', sm, 3), { ...Lp('Toàn ngành', iM.map((v, i) => (v != null && iS[i] ? v / iS[i] : null)), 5), tb: true }] }] });
  return { out, loans: L, bond: row('160'), growthLines, cut };
}
// B123 (Khoa 19/12): Danh mục cổ phiếu tự doanh — số liệu nhập tay từ thuyết minh BCTC (data/sectors/securities_portfolio.json)
let PORT = null; const PRICE_NOW = {};
// B170 (Khoa 21/12): chỉ dùng giá ĐÓNG CỬA phiên đã kết thúc (trước 15h giờ VN bỏ nến đang chạy của hôm nay);
// lưu trong trình duyệt tới mốc 15h kế tiếp → mở lại trang không phải tải giá lần nữa
// B201c: đầu vào P/B — số CP hiện tại, số CP cuối quý, tiền chào bán chưa vào VCSH quý (VNDirect); lưu tới 15h kế tiếp
const PBIN = {};
async function pbInputs(k, qe) {
  const id = k + '@' + qe; if (!qe) return null; if (PBIN[id] !== undefined) return PBIN[id];
  const vn = new Date(Date.now() + 7 * 3600e3), h = vn.getUTCHours(), key = 'tti-pb:' + id;
  const cut = Date.UTC(vn.getUTCFullYear(), vn.getUTCMonth(), vn.getUTCDate(), 15 - 7) + (h >= 15 ? 86400e3 : 0);
  try { const o = JSON.parse(localStorage.getItem(key) || 'null'); if (o && o.until > Date.now()) return (PBIN[id] = o.v); } catch (e) { /* không có bộ nhớ trình duyệt */ }
  const F = 'https://api-finfo.vndirect.com.vn/v4/', from = new Date(Date.parse(qe) - 183 * 86400e3).toISOString().slice(0, 10);
  try {
    const [a, b, c] = await Promise.all([getJSON(`${F}ratios?q=code:${k}~itemCode:51004&sort=reportDate:desc&size=1&fields=reportDate,value`),
      getJSON(`${F}ratios?q=code:${k}~itemCode:51004~reportDate:${qe}&size=1&fields=reportDate,value`),
      getJSON(`${F}events?q=code:${k}~effectiveDate:gte:${from}~locale:VN&size=80`)]);
    const n = +(a.data && a.data[0] && a.data[0].value) || null, nq = +(b.data && b.data[0] && b.data[0].value) || null;
    let room = n && nq ? Math.max(0, n - nq) : 0, cash = 0;
    const E = c.data || [], lst = E.filter((x) => x.type === 'LISTED' && +x.numberOfShares > 0);
    E.filter((x) => x.type === 'ISSUE' && +x.price > 0 && +x.numberOfShares > 0).sort((x, y) => (x.effectiveDate < y.effectiveDate ? 1 : -1)).forEach((x) => {
      const N = +x.numberOfShares, L = lst.filter((l) => +l.numberOfShares >= N * 0.85 && +l.numberOfShares <= N * 1.02 && l.effectiveDate >= x.effectiveDate).sort((p, q) => (p.effectiveDate < q.effectiveDate ? -1 : 1))[0];
      if (L && L.effectiveDate <= qe) return; // đã niêm yết trước cuối quý → tiền đã vào VCSH
      const m = Math.min(L ? +L.numberOfShares : N, room); if (m <= 0) return; room -= m; cash += m * +x.price;
    });
    PBIN[id] = n ? { n, cash } : null;
    try { if (PBIN[id]) localStorage.setItem(key, JSON.stringify({ v: PBIN[id], until: cut })); } catch (e) { /* bỏ qua */ }
  } catch (e) { PBIN[id] = null; }
  return PBIN[id];
}
// B213: chart P/B 5 năm & ROE cho ngân hàng — cùng kiểu chart Tổng quan chứng khoán; P/B hiện tại giữ cách tính cũ (B201c), ROE = số của chỉ số đang xếp hạng
async function bankPbRoe(grid, id, cats, roeV) {
  const wrap = el('div', { style: 'grid-column:1/-1' }); grid.appendChild(wrap);
  wrap.appendChild(el('div', { class: 'card empty' }, 'Đang tải P/B 5 năm…'));
  const S = D.series, eqk = 'VCSH thuộc về công ty mẹ';
  const lastV = (a) => { if (!a) return null; for (let j = a.length - 1; j >= 0; j--) if (a[j] != null) return a[j]; return null; };
  const qe = ((q) => { const m = /Q([1-4])[ /](\d{4})/.exec(q || ''); return m ? `${m[2]}-${['03-31', '06-30', '09-30', '12-31'][m[1] - 1]}` : null; })(D.quarters[D.quarters.length - 1]);
  let H = null;
  const [px, qa] = await Promise.all([Promise.all(cats.map((k) => closePx(k))), Promise.all(cats.map((k) => pbInputs(k, qe))),
    pbHist(cats).then((x) => { H = x; }).catch(() => {})]);
  const from1 = H ? new Date(Date.parse(H.from) + 60 * 864e5).toISOString().slice(0, 10) : '';
  const rows = cats.map((k, j) => {
    const e = lastV((S[eqk] || {})[k]), a = qa[j] || {}, n = a.n || lastV((S['Số lượng cổ phiếu lưu hành'] || {})[k]);
    const now = px[j] && e > 0 && n > 0 ? px[j] * n / (e * 1e9 + (a.cash || 0)) : null, hs = H && H.S[k];
    const sh = hs && hs.first > from1;
    return { k, now, roe: roeV[j], hs, since: sh ? `từ ${+hs.first.slice(5, 7)}/${hs.first.slice(0, 4)}` : '', sinceS: sh ? `từ ${+hs.first.slice(5, 7)}/${hs.first.slice(2, 4)}` : '' };
  }).sort((a, b) => (b.roe ?? -9) - (a.roe ?? -9));
  wrap.replaceChildren();
  if (!H) wrap.appendChild(el('div', { class: 'card empty' }, 'Chưa lấy được lịch sử P/B từ VNDirect — đang hiện P/B hiện tại và ROE.'));
  pbRoeDraw(wrap, id, rows, { title: 'P/B 5 năm & ROE các ngân hàng', eqQ: qLabel(D.quarters[D.quarters.length - 1].replace(' ', ' ')) });
}
async function closePx(k) {
  if (PRICE_NOW[k] !== undefined) return PRICE_NOW[k];
  const vn = new Date(Date.now() + 7 * 3600e3), today = vn.toISOString().slice(0, 10), h = vn.getUTCHours();
  const cut = Date.UTC(vn.getUTCFullYear(), vn.getUTCMonth(), vn.getUTCDate(), 15 - 7) + (h >= 15 ? 86400e3 : 0), key = 'tti-px:' + k;
  try { const o = JSON.parse(localStorage.getItem(key) || 'null'); if (o && o.until > Date.now()) return (PRICE_NOW[k] = o.v); } catch (e) { /* không có bộ nhớ trình duyệt */ }
  try { const t = Math.floor(Date.now() / 1000); const j = await getJSON(`https://dchart-api.vndirect.com.vn/dchart/history?resolution=D&symbol=${k}&from=${t - 86400 * 10}&to=${t}`);
    let n = (j.c || []).length - 1; if (n >= 0 && h < 15 && new Date((j.t[n] + 7 * 3600) * 1000).toISOString().slice(0, 10) === today) n--;
    PRICE_NOW[k] = n >= 0 ? Math.round(j.c[n] * 1000) : null;
    try { if (PRICE_NOW[k] != null) localStorage.setItem(key, JSON.stringify({ v: PRICE_NOW[k], until: cut })); } catch (e) { /* bỏ qua */ } } catch (e) { PRICE_NOW[k] = null; }
  return PRICE_NOW[k];
}
async function drawPortfolio(grid, code) {
  try { PORT = PORT || await getJSON('data/sectors/securities_portfolio.json'); } catch (e) { return; }
  const P = PORT[code]; if (!P) return;
  const qs = Object.keys(P).sort((a, b) => { const f = (x) => +x.slice(3) * 10 + +x[1]; return f(b) - f(a); });
  const card = el('div', { class: 'card', style: 'grid-column:1/-1' }); grid.prepend(card);
  let q = qs[0], kind = P[qs[0]].FVTPL ? 'FVTPL' : 'AFS';
  const nf = (v, d = 0) => Math.abs(v).toLocaleString('vi-VN', { minimumFractionDigits: d, maximumFractionDigits: d });
  const sg = (v, d) => (v > 0 ? '+' : v < 0 ? '−' : '') + nf(v, d), cl = (v) => (v > 0 ? '#1E7B3C' : v < 0 ? '#C62828' : 'inherit');
  const ll = (a, p) => `<td style="color:${cl(a)}"><b>${sg(a, 1)}</b> <span style="font-size:.85em">(${sg(p, 1)}%)</span></td>`;
  const render = async () => {
    const R = P[q], K = R[kind] || { ma: [] }, ma = K.ma || [], kh = K.khac;
    const latest = q === qs[0]; // giá hiện tại chỉ áp cho quý mới nhất (quý cũ: số lượng đã thay đổi vì thưởng/mua bán)
    const now = !latest ? ma.map(() => null) : await Promise.all(ma.map(async (r) => { return closePx(r.ma); }));
    const tot = ma.reduce((t, r) => t + r.gthl, 0) + (kh ? kh.gthl : 0), totC = ma.reduce((t, r) => t + r.gia_goc, 0) + (kh ? kh.gia_goc : 0), mx = Math.max(1, ...ma.map((r) => r.gthl), kh ? kh.gthl : 0);
    const bar = (v, c = '#227C45') => `<div style="display:flex;align-items:center;gap:6px"><div style="flex:1;background:#EEF4EF;border-radius:3px;height:8px;min-width:36px;overflow:hidden"><div style="width:${v / mx * 100}%;background:${c};height:8px;border-radius:3px"></div></div><span style="width:44px;text-align:right">${nf(v / tot * 100, 1)}%</span></div>`;
    const hasPrev = ma.some((r) => r.kl_truoc != null);
    const rows = ma.map((r, i) => { const pn = now[i], vn = pn ? r.kl * pn : null, d = r.kl_truoc != null ? r.kl - r.kl_truoc : null;
      return `<tr><td class="l"><b>${r.ma}</b></td><td>${nf(r.kl)}</td>${hasPrev ? `<td style="color:${cl(d || 0)}">${d == null ? '—' : d === 0 ? '0' : sg(d, 0)}</td>` : ''}<td>${nf(r.gia_goc / r.kl)}</td><td>${nf(r.gia)}</td><td>${pn ? nf(pn) : '—'}</td><td>${nf(r.gthl / 1e9, 1)}</td>${ll((r.gthl - r.gia_goc) / 1e9, (r.gthl / r.gia_goc - 1) * 100)}${vn ? ll((vn - r.gia_goc) / 1e9, (vn / r.gia_goc - 1) * 100) : '<td>—</td>'}<td>${bar(r.gthl)}</td></tr>`; }).join('');
    const sold = ''; // B128: bỏ dòng 'bán hết' — xem từng quý qua ô chọn quý
    const dash = '<td>—</td>', khac = kh ? `<tr><td class="l">${ma.length ? 'Cổ phiếu khác' : 'Cổ phiếu niêm yết'}</td>${dash}${hasPrev ? dash : ''}${dash}${dash}${dash}<td>${nf(kh.gthl / 1e9, 1)}</td>${ll((kh.gthl - kh.gia_goc) / 1e9, (kh.gthl / kh.gia_goc - 1) * 100)}${dash}<td>${bar(kh.gthl, '#9FC9A9')}</td></tr>` : '';
    const btn = (k) => `<button data-k="${k}" class="chip" aria-pressed="${k === kind}">${k}</button>`;
    card.innerHTML = `<div class="card-h"><div><h3>Danh mục cổ phiếu tự doanh</h3><div class="sub">Cổ phiếu niêm yết ${kind} · ${R.ngay}${ma.length ? ' · giá hiện tại: đóng cửa phiên gần nhất' : ''}</div></div><div style="display:flex;gap:6px;align-items:center">${['FVTPL', 'AFS'].filter((k) => R[k]).map(btn).join('')}<select class="pf-q" style="padding:4px 8px;border-radius:8px;border:1px solid #cfd8d2">${qs.map((x) => `<option ${x === q ? 'selected' : ''}>${x}</option>`).join('')}</select></div></div>
      <div class="data-table" style="margin-top:10px;overflow-x:auto"><table style="width:100%;font-size:.92em"><thead><tr><th class="l">Mã</th><th>Số lượng (cp)</th>${hasPrev ? `<th>+/− SL so với ${R.ky_truoc ? R.ky_truoc.slice(0, 5) + '/' + R.ky_truoc.slice(8) : 'quý trước'}</th>` : ''}<th>Giá vốn (đ)</th><th>Giá ${R.ngay.slice(0, 5)} (đ)</th><th>Giá hiện tại (đ)</th><th>Giá trị ${R.ngay.slice(0, 5)} (tỷ)</th><th>Lãi/lỗ tạm tính ${R.ngay.slice(0, 5)} (tỷ)</th><th>Lãi/lỗ theo giá hiện tại (tỷ)</th><th style="width:130px">Tỷ trọng</th></tr></thead>
      <tbody>${rows}${sold}${khac}<tr style="border-top:2px solid #cfd8d2"><td class="l"><b>Tổng</b></td>${dash}${hasPrev ? dash : ''}${dash}${dash}${dash}<td><b>${nf(tot / 1e9, 1)}</b></td>${ll((tot - totC) / 1e9, (tot / totC - 1) * 100)}${dash}<td></td></tr></tbody></table></div>`;
    card.querySelectorAll('button[data-k]').forEach((b) => { b.onclick = () => { kind = b.dataset.k; render(); }; });
    card.querySelector('.pf-q').onchange = (e) => { q = e.target.value; if (!P[q][kind]) kind = P[q].FVTPL ? 'FVTPL' : 'AFS'; render(); };
  };
  render();
}
// B154 (Khoa 19/12) — chỉ số thị trường gắn với từng mã, lấy giá tương lai từ Investing (đọc thẳng trên trình duyệt như trang Hàng hóa)
// BSR: crack spread 3-2-1 = (2 × xăng RBOB + 1 × dầu sưởi) × 42 / 3 − dầu Brent (USD/thùng) — Khoa 19/12: dùng Brent (BSR mua dầu theo giá Brent)
const INVF = (id) => fetch(`https://api.investing.com/api/financialdata/${id}/historical/chart/?period=MAX&interval=P1M&pointscount=160`)
  .then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); }).then((j) => new Map((j.data || []).map((d) => [new Date(d[0]).toISOString().slice(0, 7), d[4]])));
const MKT = {
  BSR: { group: 'Biên lọc dầu (crack spread)', key: 'Crack spread 3-2-1', load: async () => {
    const [w, g, h] = await Promise.all([INVF(8833), INVF(954867), INVF(8988)]);
    const ms = [...w.keys()].filter((m) => g.has(m) && h.has(m) && w.get(m) > 0).sort();
    return { labels: ms.map((m) => `${m.slice(5)}/${m.slice(0, 4)}`), parts: [
      { kind: 'bar', grouping: 'clustered', sec: true, series: [{ name: 'Crack spread 3-2-1', data: ms.map((m) => (2 * g.get(m) + h.get(m)) * 42 / 3 - w.get(m)), unit: 'USD/thùng', fix: '#227C45' }] },
      { kind: 'line', grouping: 'standard', sec: true, series: [{ name: 'Dầu Brent', data: ms.map((m) => w.get(m)), unit: 'USD/thùng', fix: '#B8903F' }] }] };
  } },
};
const MKT_CACHE = {};
function drawMkt(grid, code) {
  const M = MKT[code], k = st.range * 12;
  (MKT_CACHE[code] = MKT_CACHE[code] || M.load()).then((d) => {
    if (st.ent !== code || st.cat !== M.group) return;
    const s0 = Math.max(0, d.labels.length - k);
    xlDraw(grid, 'bc-m0', { title: 'Crack spread 3-2-1 & giá dầu Brent', labels: d.labels.slice(s0),
      parts: d.parts.map((p) => ({ ...p, series: p.series.map((x) => ({ ...x, data: x.data.slice(s0) })) })) });
    const note = el('p', { class: 'muted', style: 'font-size:12px;margin:4px 2px 0' }, 'Crack spread 3-2-1 = (2 thùng xăng RBOB + 1 thùng dầu sưởi − 3 thùng dầu Brent) / 3, giá đóng cửa cuối tháng hợp đồng tương lai (Investing.com). Đo biên lợi nhuận gộp của nhà máy lọc dầu — biên rộng thì BSR thường lãi tốt.');
    $('grp-extras').replaceChildren(note);
  }).catch(() => { MKT_CACHE[code] = null; grid.appendChild(el('p', { class: 'muted' }, 'Chưa tải được giá dầu từ Investing — thử tải lại trang.')); });
}
// B158 (Khoa 19/12) — BĐS KCN: quỹ đất từng dự án (tổng hợp báo cáo CTCK, tin công bố; mỗi số có nguồn + ngày) — nay lưu riêng từng mã ở data/projects/
let PRJ_IDX = null; const PRJ_CACHE = {};
const KCN_G = 'Dự án KCN';
const KCN_TT = [['cho_thue', 'Đang cho thuê'], ['trien_khai', 'Đang giải phóng mặt bằng / xây hạ tầng'], ['chu_truong', 'Đã có chủ trương / pháp lý'], ['tuong_lai', 'Quỹ đất tương lai'], ['lap_day', 'Đã lấp đầy'], ['lien_doanh', 'Liên doanh, liên kết']];
function drawKcn(grid, K) {
  const P = K.p, esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const nf = (v, d = 0) => (v == null ? '—' : v.toLocaleString('vi-VN', { maximumFractionDigits: d }));
  const own = P.filter((p) => p.tt !== 'lien_doanh'), act = own.filter((p) => p.tt === 'cho_thue'), nw = own.filter((p) => ['trien_khai', 'chu_truong', 'tuong_lai'].includes(p.tt));
  const sumC = act.reduce((t, p) => t + (p.con || 0), 0), sumN = nw.reduce((t, p) => t + (p.con != null ? p.con : p.tp || 0), 0);
  const wt = (p) => p.tp || p.tong || 1, priced = act.filter((p) => p.gia), avgP = priced.length ? priced.reduce((t, p) => t + p.gia * wt(p), 0) / priced.reduce((t, p) => t + wt(p), 0) : null;
  const tile = (lab, v) => `<div style="flex:1;min-width:120px;background:var(--surface-2,#F4F7F5);border-radius:8px;padding:8px 12px"><div style="font-size:12px;color:var(--text-secondary)">${lab}</div><div style="font-size:18px;font-weight:700">${v}</div></div>`;
  const bar = (v) => (v == null ? '—' : `<div style="display:flex;align-items:center;gap:6px;justify-content:flex-end"><div style="width:60px;background:#E6EEE8;border-radius:3px;height:7px;overflow:hidden"><div style="width:${Math.min(100, v)}%;background:#227C45;height:7px"></div></div><span style="min-width:38px;text-align:right">${nf(v)}%</span></div>`);
  const short = (t) => { const x = String(t || ''); return x.length > 60 ? x.slice(0, 58).replace(/[ ,;]+\S*$/, '') + '…' : x; };
  const row = (p) => `<tr><td class="l"><b>${esc(p.ten.replace(/^(KCN|CCN) /, (m) => (m === 'CCN ' ? 'CCN ' : '')))}</b></td><td class="l">${esc(p.tinh.replace(/ \(.*\)$/, ''))}</td><td>${p.sh != null && p.sh < 100 ? nf(p.sh) + '%' : ''}</td><td>${nf(p.tp)}</td><td>${nf(p.con)}</td><td>${bar(p.ld)}</td><td>${nf(p.gia)}</td><td class="l" style="font-size:.9em;color:var(--text-secondary);white-space:normal;min-width:150px" title="${esc(p.gc || '')}">${esc(short(p.gc))}</td></tr>`;
  const sec = ([t, lab], open) => { const L = P.filter((p) => p.tt === t); if (!L.length) return '';
    return `<tbody class="kcn-g"><tr class="kcn-h" data-t="${t}" style="cursor:pointer"><td class="l" colspan="8" style="background:var(--surface-2,#F4F7F5);font-weight:700">${open ? '▾' : '▸'} ${lab} <span style="font-weight:400;color:var(--text-secondary)">· ${L.length} dự án${L.some((p) => p.tp) ? ' · ' + nf(L.reduce((a, p) => a + (p.tp || 0), 0)) + ' ha thương phẩm' : ''}</span></td></tr>${L.map(row).join('').replace(/<tr>/g, `<tr${open ? '' : ' hidden'}>`)}</tbody>`; };
  const OPEN = new Set(['cho_thue', 'trien_khai']), srcs = [...new Set(Object.values(K.src).map((x) => x.t.split(/ [–(]/)[0]))].join(', ');
  const card = el('div', { class: 'card', style: 'grid-column:1/-1' });
  card.innerHTML = `<div class="card-h"><div><h3>Dự án khu công nghiệp</h3><div class="sub">Cập nhật ${K.cap_nhat} · nguồn: ${esc(srcs)}</div></div></div>
    <div style="font-size:13.5px;line-height:1.5;margin:6px 0 10px">${K.tom.map((t) => esc(t)).join(' ')}</div>
    <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:8px">${tile('Còn trống (KCN đang cho thuê)', act.some((p) => p.con != null) ? nf(sumC) + ' ha' : '—')}${tile('Quỹ đất mới chưa cho thuê', nw.length ? nf(sumN) + ' ha' : '—')}${tile('Giá thuê bình quân', avgP ? nf(avgP) + ' USD/m²' : '—')}</div>
    <div class="data-table" style="overflow-x:auto;max-height:none"><table style="width:100%;font-size:.92em"><thead><tr><th class="l">Dự án</th><th class="l">Tỉnh</th><th>Sở hữu</th><th>Thương phẩm (ha)</th><th>Còn lại (ha)</th><th>Lấp đầy</th><th>Giá (USD/m²)</th><th class="l">Tiến độ</th></tr></thead>${KCN_TT.map((x) => sec(x, OPEN.has(x[0]))).join('')}</table></div>`;
  card.querySelectorAll('.kcn-h').forEach((h) => { h.onclick = () => { const rs = [...h.parentNode.querySelectorAll('tr:not(.kcn-h)')], hide = !rs[0].hidden; rs.forEach((r) => { r.hidden = hide; }); h.firstElementChild.firstChild.textContent = (hide ? '▸' : '▾') + h.firstElementChild.firstChild.textContent.slice(1); }; });
  grid.appendChild(card);
}
// B159 (Khoa 19/12) — BĐS nhà ở: danh mục dự án (nay lưu riêng từng mã ở data/projects/)
const BDS_G = 'Dự án';
const BDS_TT = [['mo_ban', 'Đang bán / bàn giao'], ['trien_khai', 'Đang xây / sắp mở bán'], ['phap_ly', 'Đang hoàn thiện pháp lý'], ['tuong_lai', 'Quỹ đất tương lai'], ['chuyen_nhuong', 'Chuyển nhượng / thoái vốn'], ['da_xong', 'Đã bàn giao xong']];
function drawBds(grid, K) {
  const P = K.p, esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const nf = (v) => (v == null ? '—' : v.toLocaleString('vi-VN', { maximumFractionDigits: 1 }));
  const short = (t) => { const x = String(t || ''); return x.length > 70 ? x.slice(0, 68).replace(/[ ,;]+\S*$/, '') + '…' : x; };
  const row = (p) => `<tr><td class="l"><b>${esc(p.ten)}</b>${p.sh != null && p.sh < 100 ? ` <span style="color:var(--text-secondary);font-size:.9em">(${nf(p.sh)}%)</span>` : ''}</td><td class="l">${esc(p.tinh.replace(/ \(.*\)$/, ''))}</td><td>${nf(p.dt)}</td><td class="l" style="white-space:normal">${esc(p.sp || '')}</td><td class="l" style="font-size:.9em;color:var(--text-secondary);white-space:normal;min-width:180px" title="${esc(p.gc || '')}">${esc(short(p.gc))}</td></tr>`;
  const sec = ([t, lab], open) => { const L = P.filter((p) => p.tt === t); if (!L.length) return '';
    return `<tbody><tr class="kcn-h" style="cursor:pointer"><td class="l" colspan="5" style="background:var(--surface-2,#F4F7F5);font-weight:700">${open ? '▾' : '▸'} ${lab} <span style="font-weight:400;color:var(--text-secondary)">· ${L.length} dự án</span></td></tr>${L.map(row).join('').replace(/<tr>/g, `<tr${open ? '' : ' hidden'}>`)}</tbody>`; };
  const OPEN = new Set(['mo_ban', 'trien_khai']), srcs = [...new Set(Object.values(K.src).map((x) => x.t))].join(', ');
  const card = el('div', { class: 'card', style: 'grid-column:1/-1' });
  card.innerHTML = `<div class="card-h"><div><h3>Danh mục dự án</h3><div class="sub">Cập nhật ${K.cap_nhat} · nguồn: ${esc(srcs)}</div></div></div>
    <div style="font-size:13.5px;line-height:1.5;margin:6px 0 10px">${K.tom.map((t) => esc(t)).join(' ')}</div>
    <div class="data-table" style="overflow-x:auto;max-height:none"><table style="width:100%;font-size:.92em"><thead><tr><th class="l">Dự án (sở hữu)</th><th class="l">Tỉnh</th><th>Quy mô (ha)</th><th class="l">Sản phẩm</th><th class="l">Tiến độ</th></tr></thead>${BDS_TT.map((x) => sec(x, OPEN.has(x[0]))).join('')}</table></div>`;
  card.querySelectorAll('.kcn-h').forEach((h) => { h.onclick = () => { const rs = [...h.parentNode.querySelectorAll('tr:not(.kcn-h)')], hide = !rs[0].hidden; rs.forEach((r) => { r.hidden = hide; }); h.firstElementChild.firstChild.textContent = (hide ? '▸' : '▾') + h.firstElementChild.firstChild.textContent.slice(1); }; });
  grid.appendChild(card);
}
// B143 (Khoa 19/12) — SX & BĐS: cơ cấu doanh thu = DT bán hàng (thuần) + DT tài chính, kèm tỷ trọng DT tài chính
const KQ_DT = { group: 'Kết quả kinh doanh', key: 'Cơ cấu doanh thu', title: 'Cơ cấu doanh thu: bán hàng & tài chính', parts: [
  { kind: 'bar', grouping: 'stacked', sec: true, series: [{ name: 'Doanh thu bán hàng', row: 4 }, { name: 'Doanh thu tài chính', row: 117 }] },
  { kind: 'line', grouping: 'standard', sec: false, series: [{ name: 'Tỷ trọng DT tài chính / tổng DT', row: '_dttc', fix: '#B8903F' }] }] };
// B146: cột LN theo đúng chỉ tiêu BCTC (LN gộp + LN TC + liên kết + khác + CP BH&QLDN âm) — cộng lại = LNTT
const KQ_LN = { group: 'Kết quả kinh doanh', key: 'Cơ cấu lợi nhuận', title: 'Cơ cấu lợi nhuận trước thuế: kinh doanh chính & tài chính', parts: [
  { kind: 'bar', grouping: 'stacked', sec: true, series: [{ name: 'Lợi nhuận gộp', row: 5 }, { name: 'LN tài chính', row: 19 }, { name: 'LN công ty liên kết', row: 20 }, { name: 'LN khác', row: 21 }, { name: 'CP bán hàng & QLDN', row: 22 }] },
  { kind: 'line', grouping: 'standard', sec: false, series: [{ name: 'Tỷ trọng LN tài chính / LNTT', row: '_lntc', fix: '#7A5C9E' }] }] };
function kqDetail(X, list) {
  if (!['production', 'realestate'].includes(SC.key)) return list; // B157: chỉ SX & BĐS (NH có dòng 4/117 nhưng nghĩa khác)
  if (!X || !X.rows || !X.rows['4'] || !X.rows['117']) return list;
  if (!X.rows._dttc) {
    const mk = (a, b) => { const o = {}; for (const c of Object.keys(a || {})) { const f = (b || {})[c] || []; o[c] = a[c].map((v, i) => (v == null || f[i] == null || v + f[i] <= 0 ? null : f[i] / (v + f[i]))); } return o; };
    X.rows._dttc = { unit: '%', v: mk(X.rows['4'].v, X.rows['117'].v), y: mk(X.rows['4'].y, X.rows['117'].y) };
  }
  const ok2 = ['5', '19', '20', '21', '22'].every((r) => X.rows[r]);
  if (ok2 && !X.rows._lnkd) { // LN kinh doanh chính = LN gộp + chi phí hoạt động (dòng 22 mang dấu âm = −(CPBH + QLDN)); LNTT = tổng 4 phần
    const kd = (f) => { const o = {}; for (const c of Object.keys(X.rows['5'][f] || {})) { const op = (X.rows['22'][f] || {})[c] || []; o[c] = X.rows['5'][f][c].map((v, i) => (v == null ? null : v + (op[i] || 0))); } return o; };
    const tc = (f, K) => { const o = {}; for (const c of Object.keys(K)) { const g = (r) => ((X.rows[r][f] || {})[c] || []);
      o[c] = K[c].map((v, i) => { if (v == null) return null; const t = v + (g('19')[i] || 0) + (g('20')[i] || 0) + (g('21')[i] || 0); return t > 0 && g('19')[i] != null ? g('19')[i] / t : null; }); } return o; };
    const v = kd('v'), y = kd('y');
    X.rows._lnkd = { unit: 'tỷ', v, y }; X.rows._lntc = { unit: '%', v: tc('v', v), y: tc('y', y) };
  }
  if (list.some((c) => c.key === KQ_DT.key)) return list;
  // B145 (Khoa 19/12): gộp cơ cấu doanh thu & lợi nhuận vào 1 chart — mỗi kỳ 2 cột chồng đứng cạnh nhau
  return [...list, !X.rows._lnkd ? KQ_DT : { ...KQ_DT, title: 'Cơ cấu doanh thu & lợi nhuận',
    parts: [KQ_DT.parts[0], KQ_LN.parts[0], { ...KQ_DT.parts[1], series: [...KQ_DT.parts[1].series, ...KQ_LN.parts[1].series] }] }];
}
// B141/B142 (Khoa 19/12) — SX & BĐS: chart "Biểu đồ doanh thu và lợi nhuận" xếp cột DT → LN gộp → LN ròng;
// chart "Doanh thu" gộp luôn LN gộp & LNST (3 cột + 3 đường YoY). Các chart lặp đã tắt trong config.
function kqFix(X) {
  const ok = ['production', 'realestate'].includes(SC.key) && X && X.rows && X.rows['93'] && X.rows['96'];
  return (c) => {
    if (!ok) return c;
    if (c.key === 'Hàng tồn kho' && X.rows['38'] && c.parts.some((p) => p.kind === 'bar' && p.series.some((x) => x.row === 34))) // B149: gộp vòng quay HTK (trục ngoài bên phải, lần)
      return { ...c, title: 'Hàng tồn kho & vòng quay', parts: [...c.parts.filter((p) => p.kind !== 'line'), ...c.parts.filter((p) => p.kind === 'line').map((p, i) => (i ? p : { ...p, series: [...p.series, { name: 'Vòng quay hàng tồn kho', row: 38, ax3: true, fix: '#C2185B' }] }))] };
    if (c.key === 'Tỷ trọng khoản phải thu' && SC.key === 'realestate' && X.rows['47'] && X.rows['40'] && X.rows['76']) // B150 (Khoa 19/12): BĐS gộp phải thu NH + DH + tỷ trọng vào 1 chart
      return { ...c, title: 'Phải thu ngắn hạn & dài hạn', parts: [
        { kind: 'bar', grouping: 'stacked', sec: true, series: [{ name: 'Phải thu ngắn hạn', row: 47 }, { name: 'Phải thu dài hạn', row: 40 }] },
        { kind: 'line', grouping: 'standard', sec: false, series: [{ name: 'Phải thu / Tổng tài sản', row: 76, fix: '#B8903F' }] }] }; // tăng trưởng YoY phải thu DH nổ hàng nghìn % khi nền gần 0 → bỏ
    if (c.key === 'Biểu đồ lưu chuyển dòng tiền' && ['13', '14', '15', '60'].every((r) => X.rows[r])) // B153 (Khoa 19/12): kiểu cột chồng HĐKD/ĐT/TC + tiền cuối kỳ
      return { ...c, title: 'Lưu chuyển tiền tệ', parts: [
        { kind: 'bar', grouping: 'stacked', sec: true, series: [{ name: 'Từ hoạt động kinh doanh', row: 13, fix: '#227C45' }, { name: 'Từ hoạt động đầu tư', row: 14, fix: '#D9785A' }, { name: 'Từ hoạt động tài chính', row: 15, fix: '#B8903F' }] },
        { kind: 'line', grouping: 'standard', sec: true, series: [{ name: 'Tiền và tương đương tiền cuối kỳ', row: 60, fix: '#4A79A0' }] }] };
    if (c.key === 'Biểu đồ doanh thu và lợi nhuận') return { ...c, parts: c.parts.map((p) => (p.kind === 'bar' ? { ...p, series: [...p.series].reverse() } : p)) };
    if (c.key !== 'Doanh thu' || !c.parts.some((p) => p.series.some((x) => x.row === 90))) return c;
    return { ...c, title: 'Doanh thu, lợi nhuận và tăng trưởng YoY', parts: [
      { kind: 'bar', grouping: 'clustered', sec: true, series: [{ name: 'Doanh thu thuần', row: 4 }, { name: 'Lợi nhuận gộp', row: 5 }, { name: 'Lợi nhuận ròng', row: 7 }] },
      { kind: 'line', grouping: 'standard', sec: false, series: [{ name: 'Tăng trưởng doanh thu YoY', row: 90 }, { name: 'Tăng trưởng LNG YoY', row: 93 }, { name: 'Tăng trưởng LNST YoY', row: 96 }] }] };
  };
}
function renderDetailXL(code) {
  if (kpiNeedsLoad(code)) { ensureKpi(code).then(() => { if (st.ent === code) renderDetail(); }); }
  const order = D.categories.map((c) => c.name);
  const DET = xlLayout('Chi tiết', kqDetail(XL, XL.detail)).map(kqFix(XL));
  const KG = KPID[code] ? [...new Set(KPID[code].charts.map((c) => c.group))] : [];
  const groups = [...new Set(DET.map((c) => c.group))].sort((a, b) => order.indexOf(a) - order.indexOf(b))
    .filter((g) => DET.some((c) => c.group === g && xlShow('Chi tiết', c.key, g)));
  const EXG = MKT[code] && xlShow('Chi tiết', MKT[code].key, MKT[code].group) ? [MKT[code].group] : []; // B154: chỉ số thị trường riêng của mã (vd. BSR: crack spread)
  { const at = groups.indexOf('Kết quả kinh doanh') + 1; groups.splice(at, 0, ...KG, ...EXG); } // B151 (Khoa 19/12): nhóm data riêng của mã (KPI) đứng ngay sau Kết quả kinh doanh
  if (!groups.includes(st.cat)) st.cat = groups[0];
  $('cat-chips').replaceChildren(...groups.map((g) => {
    const x = el('button', { class: 'chip', 'aria-pressed': String(g === st.cat) }, g);
    x.onclick = () => { st.cat = g; renderDetail(); }; return x;
  }));
  dropCharts('bc-');
  const grid = $('ent-charts'); grid.replaceChildren();
  if (KG.includes(st.cat)) { drawKpi(grid, code, st.cat); $('grp-extras').replaceChildren(); return; }
  if (EXG.includes(st.cat)) { drawMkt(grid, code); $('grp-extras').replaceChildren(); return; }
  if (SC.key === 'securities' && st.cat === 'Tự doanh' && xlShow('Chi tiết', 'Danh mục cổ phiếu tự doanh', 'Tự doanh')) drawPortfolio(grid, code); // B123: danh mục cổ phiếu tự doanh (thuyết minh BCTC)
  const yr = st.freq === 'Y' && XL.years;
  const Q = yr ? XL.years.map(String) : XL.quarters.map((q) => q.replace('/', ' ')), k = Math.min(Q.length, st.range * (yr ? 1 : 4));
  // biểu đồ kết hợp đã có (vd. dư nợ margin & tỷ lệ margin) giữ ở đầu nhóm của chỉ số cột
  (SC.combos || []).forEach((cb, j) => {
    if (D.series[cb.bar] && (D.categories.find((c) => c.items.includes(cb.bar)) || {}).name === st.cat && xlShow('Chi tiết', cb.title || cb.bar, st.cat)) drawCombo(grid, 'bc-cb' + j, code, cb);
  });
  const val = (row) => { const r = XL.rows[row], d = yr ? r.y : r.v; return ((d[code] || d['*'] || [])).slice(-k); };
  // B75 (Khoa 18/12): dư nợ KHCN/KHDN đa số NH chỉ công bố quý 4 → chart cột KHCN/KHDN chỉ hiện khi xem theo NĂM;
  // xem theo QUÝ dùng chart "Tăng trưởng tín dụng (2)" (cột dư nợ cho vay). Mỗi chế độ chỉ còn 1 chart tín dụng.
  const skipKey = SC.key !== 'bank' ? null : yr ? 'Tăng trưởng tín dụng (2)' : 'Tăng trưởng tín dụng';
  const BX = SC.key === 'bank' && XL.rows['130'] ? bankDetailExtras(code, yr, k) : null;
  const RENAME = { 'Cơ cấu nợ phải trả có lãi': 'Tỷ trọng nợ phải trả có lãi', 'Cơ cấu tài sản có lãi': 'Tỷ trọng tài sản có lãi', 'Cơ cấu danh mục đầu tư': 'Tỷ trọng danh mục đầu tư' };
  // B78 (Khoa 18/12): gộp "Tỷ lệ thanh khoản LDR" vào chart LDR — thêm đường SMLR, bỏ chart trùng
  const mergeLDR = SC.key === 'bank' && XL.rows['148'] && DET.some((c) => c.key === 'LDR');
  DET.filter((c) => c.group === st.cat && c.key !== skipKey && !(BX && c.key === 'Tiền gửi của TCTD khác / Nợ phải trả') && !(mergeLDR && c.key === 'Tỷ lệ thanh khoản LDR') && xlShow('Chi tiết', c.key, c.group)).map((c) => (mergeLDR && c.key === 'LDR'
    ? { ...c, parts: c.parts.map((p) => (p.kind === 'line' ? { ...p, series: [...p.series, { name: 'SMLR (%)', row: 148 }] } : p)) } : c)).forEach((c, i) => {
    const noTB = (x) => SC.noTB && (x.tb || /^TB/i.test(String(x.name || '')));
    const parts = c.parts.map((p) => ({ kind: p.kind, grouping: p.grouping, sec: p.sec,
      series: p.series.filter((x) => !noTB(x)).map((x) => ({ name: x.tb ? 'TB ngành' : nm(x.name), data: val(x.row), unit: XL.rows[x.row].unit, tb: x.tb, ...(x.fix ? { fix: x.fix } : {}), ...(x.ax3 ? { ax3: true } : {}) })) }))
      .filter((p) => p.series.length);
    if (!parts.length) return;
    const dS = (n) => { const src = yr ? ((D.seriesY || {})[n] || {})[code] : (D.series[n] || {})[code], lab = yr ? (D.years || []).map(String) : D.quarters;
      return Q.slice(-k).map((q) => { const j = lab.indexOf(q); return j < 0 || !src ? null : src[j]; }); };
    const rv = (row) => (XL.rows[row] ? val(row) : Q.slice(-k).map(() => null));
    const parts2 = withScale(c.key, parts, rv, dS); parts.splice(0, parts.length, ...parts2);
    if (!yr && SC.key === 'bank') ttmDetail(c.key, parts, code, k);
    growLines(c, parts, code, yr, k);
    if (false && !yr && SC.key === 'bank' && ['NIM', 'COF', 'Biên lãi ròng'].includes(c.key)) { // B203: tắt — số chính đã là 4 quý // B94: thêm đường mờ 4 quý gần nhất cho NIM / YOEA / COF
      const lp = parts.find((p) => p.kind === 'line'), T4 = rate4q(code, k);
      if (lp && T4) lp.series = lp.series.flatMap((x) => { const key = /NIM/.test(x.name) ? 'nim' : /YOEA/.test(x.name) ? 'yoea' : /COF/.test(x.name) ? 'cof' : null;
        return x.tb || !key ? [x] : [{ ...x, name: x.name + ' (theo quý)' }, { ...x, name: x.name + ' 4 quý gần nhất', data: T4[key], faint: true, toggle: true, defHidden: c.key === 'Biên lãi ròng' }]; }); // chart gộp 3 chỉ số: đường 4 quý mặc định ẩn cho đỡ rối
    }
    if (c.key === 'LDR' && SC.key === 'bank' && XL.rows['103'] && XL.rows['67']) { // B93: thêm LDR thô (cho vay / tiền gửi KH)
      const lp = parts.find((p) => p.kind === 'line'), Lv = val('103'), Dv = val('67');
      if (lp) {
        lp.series.forEach((x) => { if (!x.tb && x.name === 'LDR') x.name = 'LDR (cho vay / tiền gửi KH + TCTD + GTCG)'; });
        lp.series.push({ name: 'LDR thô (cho vay / tiền gửi KH)', data: Lv.map((v, i) => (v != null && Dv[i] ? v / Dv[i] : null)), unit: '%', toggle: true });
      }
    }
    if (SC.key === 'securities' && c.key === 'Biên LNTT' && XL.rows['180'] && XL.rows['181']) { // B98 (Khoa 18/12): đổi thành "Doanh thu, LNTT" — 2 đường = tăng trưởng YoY của doanh thu & LNTT
      const n = (yr ? XL.years : XL.quarters).length, lag = yr ? 1 : 4;
      const full = (r) => { const a = (yr ? XL.rows[r].y : XL.rows[r].v)[code] || []; return Array.from({ length: n }, (_, i) => { const v = a[i - (n - a.length)]; return v == null ? null : v; }); };
      const yoy = (a) => a.map((v, i) => (v == null || a[i - lag] == null || a[i - lag] <= 0 ? null : v / a[i - lag] - 1)).slice(-k);
      const lp = parts.find((p) => p.kind === 'line'); if (lp) lp.series = [{ name: 'Doanh thu YoY', data: yoy(full('180')), unit: '%', ci: 2, toggle: true }, { name: 'LNTT YoY', data: yoy(full('181')), unit: '%', ci: 3, toggle: true }];
    }
    if (SC.key === 'securities' && c.key === 'Lợi nhuận trước thuế' && XL.rows['181']) { // B105 (Khoa 18/12): "Kết quả hoạt động" đã gồm LN tài chính & liên kết -> tách ra để cột chồng = LNTT
      const bp = parts.find((p) => p.kind === 'bar'), S = (nm) => bp && bp.series.find((x) => x.name === nm);
      const hd = S('LN từ HĐKD'), tc = S('LN tài chính'), lk = S('LN công ty liên kết');
      if (hd && tc) {
        const n = (yr ? XL.years : XL.quarters).length, a = (yr ? XL.rows['181'].y : XL.rows['181'].v)[code] || [];
        const pbt = Array.from({ length: n }, (_, i) => { const v = a[i - (n - a.length)]; return v == null ? null : v; }).slice(-k);
        const kq = hd.data.slice(), z = (v) => v || 0;
        hd.data = kq.map((v, i) => (v == null ? null : v - z(tc.data[i]) - z(lk && lk.data[i])));
        bp.series.push({ ...hd, name: 'LN khác', ci: 3, data: kq.map((v, i) => (v == null || pbt[i] == null ? null : pbt[i] - v)) });
      }
    }
    if (SC.key === 'securities' && !yr && (c.key === 'ROE' || c.key === 'ROA') && XL.rows['119']) { // B107 (Khoa 18/12): ROE/ROA 4 quý gần nhất như báo chí (tổng LNST 4 quý / bình quân 5 kỳ cuối quý)
      const QQ = XL.quarters, n = QQ.length;
      const fr = (r) => { const a = (XL.rows[r] && XL.rows[r].v[code]) || []; return Array.from({ length: n }, (_, i) => { const v = a[i - (n - a.length)]; return v == null ? null : v; }); };
      const E = fr('119'), q = fr(c.key === 'ROE' ? '155' : '153');
      let den = E;
      if (c.key === 'ROA') { const src = ((D.series['Tổng tài sản / VCSH (%)'] || {})[code]) || [], lab = D.quarters.map((x) => String(x).replace(' ', '/'));
        den = QQ.map((x, i) => { const j = lab.indexOf(String(x).replace(' ', '/')); return j < 0 || src[j] == null || E[i] == null ? null : src[j] * E[i]; }); }
      const ln = q.map((v, i) => (v == null || den[i] == null || den[i - 1] == null ? null : v * (den[i] + den[i - 1]) / 2));
      const ttm = ln.map((_, t) => { if (t < 4) return null; let s = 0, e = 0; for (let j = t - 3; j <= t; j++) { if (den[j] == null || ln[j] == null) return null; e += den[j]; s += ln[j]; } return e > 0 ? s / (e / 4) : null; }) /* B174: bình quân 4 mốc cuối quý */.slice(-k);
      const lp = parts.find((p) => p.kind === 'line'), qi = lp ? lp.series.findIndex((x) => !x.tb) : -1;
      if (qi >= 0) { const x = lp.series[qi]; lp.series.splice(qi, 1, { ...x, name: c.key + ' 4 quý gần nhất', data: ttm }, { ...x, name: c.key + ' từng quý', faint: true, toggle: true }); }
    }
    if (SC.key === 'securities' && c.key === 'Lợi suất cho vay Margin' && XL.rows['136'] && XL.rows['137']) { // B111 (Khoa 18/12): chia dư nợ BÌNH QUÂN đầu–cuối kỳ (như báo chí); theo năm bỏ ×4 (công thức gốc nhân 4 cả số năm)
      const n = (yr ? XL.years : XL.quarters).length;
      const fr = (r) => { const a = (yr ? XL.rows[r].y : XL.rows[r].v)[code] || []; return Array.from({ length: n }, (_, i) => { const v = a[i - (n - a.length)]; return v == null ? null : v; }); };
      const I = fr('136').map((v) => (v == null ? null : yr ? v / 4 : v)), L = fr('137');
      const yv = I.map((v, i) => (v == null || L[i] == null || L[i - 1] == null || L[i] + L[i - 1] <= 0 ? null : v / ((L[i] + L[i - 1]) / 2))).slice(-k);
      parts.forEach((p) => p.series.forEach((x) => {
        if (p.kind === 'line' && !x.tb) x.data = yv;
        if (p.kind === 'bar' && /Lãi thu/.test(x.name)) { x.data = I.slice(-k); if (yr) x.name = 'Lãi thu từ Margin trong năm'; }
      }));
    }
    if (SC.key === 'securities' && c.key === 'Tài sản tự doanh') { // B118 (Khoa 19/12): gộp 'Cơ cấu tài sản tự doanh' vào đây = 3 đường tỷ trọng % ẩn sẵn
      const bp = parts.find((p) => p.kind === 'bar'), lp = parts.find((p) => p.kind === 'line');
      if (bp && lp) { const tot = bp.series[0].data.map((_, i) => bp.series.reduce((t, x) => t + (x.data[i] || 0), 0));
        // B120 (Khoa 19/12): gộp 'Hiệu suất đầu tư mảng tự doanh' vào đây — cột LN Tự doanh + đường hiệu suất (quy năm, TS bình quân) là đường chính; tăng trưởng TS ẩn sẵn
        lp.series.forEach((x) => { if (!x.tb) { x.defHidden = true; x.toggle = true; } });
        if (XL.rows['102'] && XL.rows['141']) { const n = (yr ? XL.years : XL.quarters).length;
          const fr = (r) => { const a = (yr ? XL.rows[r].y : XL.rows[r].v)[code] || []; return Array.from({ length: n }, (_, i) => { const v = a[i - (n - a.length)]; return v == null ? null : v; }); };
          const LN = fr('102'), TS = fr('141');
          parts.splice(parts.indexOf(bp) + 1, 0, { kind: 'bar', grouping: 'clustered', sec: bp.sec, series: [{ name: 'LN Tự doanh', data: LN.slice(-k), unit: bp.series[0].unit, ci: 5, toggle: true }] });
          lp.series.unshift({ name: 'Hiệu suất tự doanh' + (yr ? '' : ' (quy năm)'), data: LN.map((v, i) => (v == null || TS[i] == null || TS[i - 1] == null || TS[i] + TS[i - 1] <= 0 ? null : v * (yr ? 1 : 4) / ((TS[i] + TS[i - 1]) / 2))).slice(-k), unit: '%', ci: 2, toggle: true }); }
        bp.series.forEach((x, j) => lp.series.push({ name: 'Tỷ trọng ' + x.name.replace('Tài sản ', ''), data: x.data.map((v, i) => (v == null || !(tot[i] > 0) ? null : v / tot[i])), unit: '%', ci: 3 + j, toggle: true, defHidden: true })); }
    }
    if (SC.key === 'securities' && c.key === 'Hiệu suất đầu tư mảng tự doanh') parts.forEach((p) => { // B114: TS Tự doanh trước, LN sau; B115: theo quý quy năm ×4
      if (p.kind === 'bar') p.series.reverse();
      if (p.kind === 'line' && XL.rows['102'] && XL.rows['141']) { // B116: chia tài sản tự doanh BÌNH QUÂN đầu–cuối kỳ (như lợi suất margin)
        const n = (yr ? XL.years : XL.quarters).length;
        const fr = (r) => { const a = (yr ? XL.rows[r].y : XL.rows[r].v)[code] || []; return Array.from({ length: n }, (_, i) => { const v = a[i - (n - a.length)]; return v == null ? null : v; }); };
        const LN = fr('102'), TS = fr('141');
        const hv = LN.map((v, i) => (v == null || TS[i] == null || TS[i - 1] == null || TS[i] + TS[i - 1] <= 0 ? null : v * (yr ? 1 : 4) / ((TS[i] + TS[i - 1]) / 2))).slice(-k);
        p.series = p.series.map((x) => (x.tb ? x : { ...x, name: x.name + (yr ? '' : ' (quy năm)'), data: hv }));
      }
    });
    if (SC.key === 'securities' && c.key === 'Cấu trúc phân bổ tài sản') parts.forEach((p) => { if (p.kind === 'bar') p.grouping = 'percentStacked'; }); // B112 (Khoa 18/12): đổi sang tỷ trọng %, chuyển vào nhóm Tự doanh
    if (SC.key === 'securities' && c.key === 'Chi phí lãi vay') { // B110 (Khoa 18/12): BCTC ghi chi phí mang dấu âm -> đổi dấu; theo quý thì quy năm (×4) để so được với lợi suất margin
      const lp = parts.find((p) => p.kind === 'line');
      if (lp) lp.series = lp.series.map((x) => (x.tb ? x : { ...x, name: 'Chi phí lãi vay / Vay nợ bình quân' + (yr ? '' : ' (quy năm)'), data: x.data.map((v) => (v == null ? null : -v * (yr ? 1 : 4))) }));
    }
    if (c.key === 'Các khoản dự phòng') parts.forEach((p) => { // B90 (Khoa 18/12): dự phòng cho vay KH lên đầu (màu xanh), như tab Cơ cấu
      const f = (x) => /cho vay khách hàng/i.test(x.name); p.series = [...p.series.filter(f), ...p.series.filter((x) => !f(x))]; });
    if (BX) { // B88: thêm đường tăng trưởng cho dư nợ tín dụng & trái phiếu (giống tab Ngành)
      const bp = parts.find((p) => p.kind === 'bar'), lp0 = parts.find((p) => p.kind === 'line');
      const more = c.key === 'Tăng trưởng tín dụng (2)' ? BX.growthLines(BX.loans).filter((x) => !/YTD/.test(x.name))
        : c.key === 'Dư nợ đầu tư Trái phiếu' ? BX.growthLines(BX.bond).filter((x) => /YoY/.test(x.name)) : [];
      if (more.length && bp) { if (lp0) lp0.series.push(...more); else parts.push({ kind: 'line', series: more }); }
    }
    const s0 = trimLabels(Q.slice(-k), parts.flatMap((p) => p.series.filter((x) => !x.tb).map((x) => x.data)));
    parts.forEach((p) => p.series.forEach((x) => { x.data = x.data.slice(s0); }));
    xlDraw(grid, 'bc-' + i, { title: (SC.key === 'securities' && ({ 'Biên LNTT': 'Doanh thu, LNTT', 'Mảng cho vay': 'Biên lợi nhuận cho vay', 'Cấu trúc phân bổ tài sản': 'Tỷ trọng phân bổ tài sản', 'Tài sản tự doanh': 'Tài sản & hiệu suất tự doanh' })[c.key]) || (BX && c.parts.some((p) => p.kind === 'area') && RENAME[c.key]) || c.title, labels: Q.slice(-k).slice(s0), parts });
  });
  if (BX) BX.out.filter((c) => c.group === st.cat && xlShow('Chi tiết', c.key, c.group)).forEach((c, j) => {
    const parts = c.parts.map((p) => ({ ...p, series: p.series.filter((x) => x.data.some((v) => v != null)) })).filter((p) => p.series.length);
    if (!parts.some((p) => p.kind === 'bar')) return;
    const s0 = trimLabels(Q.slice(-k), parts.flatMap((p) => p.series.filter((x) => !x.tb).map((x) => x.data)));
    parts.forEach((p) => p.series.forEach((x) => { x.data = x.data.slice(s0); }));
    xlDraw(grid, 'bc-x' + j, { title: c.title, labels: Q.slice(-k).slice(s0), parts });
  });
  const gx = $('grp-extras'); gx.replaceChildren();
  if (SC.groupExtras) { SC.groupExtras(gx, code, st.cat, XL); applyHidden(gx, 'Chi tiết'); }
}

// Tab "Báo cáo tài chính" (BĐS): biểu đồ theo File Sản xuất, danh sách mã riêng
let BC2 = null;
// BĐS › Chi tiết: các chỉ số bộ BCTC chưa có (lấy từ số từng mã)
const RE_G = 'Sức khỏe tài chính';
const RE_EXTRA = [
  { group: RE_G, key: 'Tiền mặt / Nợ ngắn hạn', title: 'Tiền mặt / Nợ ngắn hạn', parts: [{ kind: 'line', series: [{ name: 'Tiền mặt / Nợ ngắn hạn', d: 'Tiền mặt/Nợ ngắn hạn', unit: '%' }] }] },
  { group: RE_G, key: '(Tiền mặt + đầu tư ngắn hạn) / Tổng tài sản', title: '(Tiền mặt + đầu tư ngắn hạn) / Tổng tài sản', parts: [{ kind: 'line', series: [{ name: '(Tiền + ĐTNH) / TTS', d: '(Tiền mặt + đầu tư ngắn hạn)/Tổng tài sản', unit: '%' }] }] },
  { group: RE_G, key: 'Hàng tồn kho / Tổng tài sản', title: 'Hàng tồn kho / Tổng tài sản', parts: [{ kind: 'line', series: [{ name: 'Hàng tồn kho / TTS', d: 'Hàng tồn kho/Tổng tài sản', unit: '%' }] }] },
  { group: RE_G, key: 'Nợ phải trả / Tổng tài sản', title: 'Nợ phải trả và nợ phải trả / Tổng tài sản', parts: [
    { kind: 'bar', grouping: 'stacked', series: [{ name: 'Nợ ngắn hạn', d: 'Nợ ngắn hạn', unit: 'tỷ' }, { name: 'Nợ dài hạn', d: 'Nợ dài hạn', unit: 'tỷ' }] },
    { kind: 'line', series: [{ name: 'Nợ phải trả / TTS', d: 'Nợ phải trả/TTS', unit: '%' }] }] },
];
async function renderBCTC() {
  if (!BC2) BC2 = await loadSector(SC.bctc);
  ttmXL(BC2); // B178: BĐS — ROE/ROA 4 quý
  const X = BC2, codes = X.codes, asDet = !!SC.bctcAsDetail;
  if (asDet && codes.includes(st.ent)) st.bc2 = st.ent;
  if (!codes.includes(st.bc2)) st.bc2 = codes.includes(st.ent) ? st.ent : codes[0];
  if (!st.bc2Range) st.bc2Range = 3;
  const code = st.bc2;
  codeSearch($('bc2-chips'), codes, code, (c) => { st.bc2 = c; if (asDet) { st.ent = c; setUrl(path('chi-tiet', `?ma=${c}`)); } renderBCTC(); });
  if (!st.bc2Freq) st.bc2Freq = 'Q';
  segControl($('bc2-freq'), st.bc2Freq, (v) => { st.bc2Freq = v; renderBCTC(); });
  segControl($('bc2-range'), st.bc2Range, (v) => { st.bc2Range = +v; renderBCTC(); });
  const nm = (D.entities.find((e) => e.code === code) || {}).name || X.names?.[code] || '';
  $('bc2-name').replaceChildren(...(nm ? nameWithLogo(code, nm) : [code]));
  const BT = asDet ? 'Chi tiết' : 'Báo cáo tài chính';
  const det0 = kqDetail(X, asDet ? [...X.detail, ...RE_EXTRA] : X.detail); // BĐS: thêm các chỉ số sức khỏe tài chính (từ số từng mã) mà bộ BCTC chưa có
  const DET = xlLayout(BT, det0).map(kqFix(X)), g0 = [...new Set(det0.map((c) => c.group))];
  const groups = g0.filter((g) => DET.some((c) => c.group === g && xlShow(BT, c.key, c.group)));
  // B160 (Khoa 19/12): dự án lưu riêng từng mã — data/projects/<MÃ>.json (loai: kcn | nha_o), danh sách ở data/projects/index.json
  if (asDet) { try { PRJ_IDX = PRJ_IDX || await getJSON('data/projects/index.json'); } catch (e) { PRJ_IDX = { codes: {} }; } }
  const prjKind = asDet ? PRJ_IDX.codes[code] : null;
  let PRJ = null;
  if (prjKind) { try { PRJ = PRJ_CACHE[code] = PRJ_CACHE[code] || await getJSON(`data/projects/${code}.json`); } catch (e) { PRJ = null; } }
  const hasKcn = !!PRJ && prjKind === 'kcn' && xlShow(BT, KCN_G, KCN_G), hasBds = !!PRJ && prjKind === 'nha_o' && xlShow(BT, BDS_G, BDS_G);
  if (hasKcn || hasBds) groups.splice(groups.indexOf('Kết quả kinh doanh') + 1, 0, hasKcn ? KCN_G : BDS_G);
  if (!groups.includes(st.bc2Cat)) st.bc2Cat = groups[0];
  $('bc2-cats').replaceChildren(...groups.map((g) => {
    const b = el('button', { class: 'chip', 'aria-pressed': String(g === st.bc2Cat) }, g);
    b.onclick = () => { st.bc2Cat = g; renderBCTC(); }; return b;
  }));
  dropCharts('b2-');
  const grid = $('bc2-charts'); grid.replaceChildren();
  const yr = st.bc2Freq === 'Y' && X.years;
  const Q = yr ? X.years.map(String) : X.quarters.map((q) => q.replace('/', ' ')), k = Math.min(Q.length, st.bc2Range * (yr ? 1 : 4));
  $('bc2-sub').textContent = asDet ? `Số liệu theo ${yr ? 'năm' : 'quý'}, tỷ đồng · tính từ báo cáo tài chính` : `Biểu đồ dựng theo File Sản xuất · số liệu theo ${yr ? 'năm' : 'quý'}, tỷ đồng`;
  const dSer = (n) => { // chuỗi từ dữ liệu từng mã (D), khớp theo nhãn kỳ của bộ BCTC
    const src = yr ? ((D.seriesY || {})[n] || {})[code] : (D.series[n] || {})[code], lab = yr ? D.years.map(String) : D.quarters;
    return Q.map((q) => { const j = lab.indexOf(q); return j < 0 || !src ? null : src[j]; }).slice(-k); };
  if (hasKcn && st.bc2Cat === KCN_G) { drawKcn(grid, PRJ); return; }
  if (hasBds && st.bc2Cat === BDS_G) { drawBds(grid, PRJ); return; }
  DET.filter((c) => c.group === st.bc2Cat && xlShow(BT, c.key, c.group)).forEach((c, i) => {
    const parts = c.parts.map((p) => ({ kind: p.kind, grouping: p.grouping, sec: p.sec,
      series: p.series.map((x) => (x.d ? { name: x.name, data: dSer(x.d), unit: x.unit }
        : { name: x.name, data: (((yr ? X.rows[x.row].y : X.rows[x.row].v)[code]) || []).slice(-k), unit: X.rows[x.row].unit, ...(x.fix ? { fix: x.fix } : {}), ...(x.ax3 ? { ax3: true } : {}) })) }));
    const rv = (row) => (X.rows[row] ? (((yr ? X.rows[row].y : X.rows[row].v)[code]) || []).slice(-k) : Q.slice(-k).map(() => null));
    if (asDet) parts.splice(0, parts.length, ...withScale(c.key, parts, rv, dSer));
    const s0 = trimLabels(Q.slice(-k), parts.flatMap((p) => p.series.map((x) => x.data)));
    parts.forEach((p) => p.series.forEach((x) => { x.data = x.data.slice(s0); }));
    xlDraw(grid, 'b2-' + i, { title: c.title, labels: Q.slice(-k).slice(s0), parts });
  });
}

/* ================= CHI TIẾT ================= */
function openEnt(code) { st.ent = code; navigate(path('chi-tiet', `?ma=${code}`)); }

// Ô nhập mã (không phân biệt hoa/thường) thay cho dãy nút chọn
function codeSearch(box, codes, code, pick) {
  let inp = box.querySelector('input');
  if (!inp) {
    const msg = el('span', { class: 'code-msg' });
    inp = el('input', { type: 'text', class: 'code-input', placeholder: 'Nhập mã cổ phiếu, ví dụ: HPG', maxlength: '6', autocomplete: 'off', spellcheck: 'false', 'aria-label': 'Mã cổ phiếu' });
    const go = (final) => {
      const v = inp.value.trim().toUpperCase(); msg.textContent = '';
      if (!v) return;
      if (box._codes.includes(v)) { if (v !== box._code) box._pick(v); }
      else if (final || v.length >= 3) msg.textContent = `Chưa có dữ liệu mã ${v}`;
    };
    inp.oninput = () => go(false);
    inp.onkeydown = (e) => { if (e.key === 'Enter') go(true); };
    const wrap = el('div', { class: 'code-search' }); wrap.append(inp, msg); box.replaceChildren(wrap);
  }
  box._codes = codes; box._code = code; box._pick = pick;
  if (document.activeElement !== inp) inp.value = code;
}

function renderDetail() {
  const b = ent(st.ent), code = b.code, lb = LB();
  codeSearch($('ent-chips'), D.entities.map((x) => x.code), code, (c) => { st.ent = c; setUrl(path('chi-tiet', `?ma=${c}`)); renderDetail(); });
  const xlQ = XL && !XL.years; // biểu đồ Excel chỉ có số quý
  if (xlQ) st.freq = 'Q';
  $('range-seg').querySelector('[data-v="5"]').classList.toggle('hidden', !!xlQ); if (xlQ && st.range === 5) st.range = 99;
  $('freq-seg').classList.toggle('hidden', !!xlQ); $('freq-seg').previousElementSibling.classList.toggle('hidden', !!xlQ);
  segControl($('freq-seg'), st.freq, (v) => { st.freq = v; renderDetail(); });
  segControl($('range-seg'), st.range, (v) => { st.range = +v; renderDetail(); });
  $('ent-name').replaceChildren(...nameWithLogo(b.code, b.name));

  $('ent-kpis').classList.toggle('hidden', !show('Chi tiết', 'Ô số liệu'));
  $('ent-kpis').replaceChildren(...SC.kpis.filter((n) => D.series[n]).map((n) => {
    const u = unitOf(n), v = last(n, code), v4 = last(n, code, 4), tb = last(n, 'TB');
    const chg = u === '%' ? chgHtml(v4 == null || v == null ? null : v - v4, 'pp', lb.has(n)) : chgHtml(pctChg(v, v4), '%', lb.has(n));
    const lbl = (SC.kpiLabels || {})[n] || short(n);
    return kpiCard(u === 'tỷ' ? `${lbl} ${lastQ()}` : lbl, withUnit(v, u), `YoY ${chg}` + (SC.excelTB && tb != null ? ` · ${SC.refLabel} ${withUnit(tb, u)}` : ''));
  }));

  if (XL) { renderDetailXL(code); dropCharts('dx-'); const ex0 = $('dt-extras'); ex0.replaceChildren(); if (SC.detailExtras) { SC.detailExtras(ex0, code, D); applyHidden(ex0, 'Chi tiết'); } return; }

  const cats = visibleCats();
  if (!cats.some((c) => c.name === st.cat)) st.cat = cats[0]?.name;
  $('cat-chips').replaceChildren(...cats.map((c) => {
    const x = el('button', { class: 'chip', 'aria-pressed': String(c.name === st.cat) }, c.name);
    x.onclick = () => { st.cat = c.name; renderDetail(); }; return x;
  }));

  dropCharts('bc-');
  const grid = $('ent-charts'); grid.replaceChildren();
  const combos = SC.combos || [], comboLines = new Set(combos.map((c) => c.line));
  (cats.find((c) => c.name === st.cat) || { items: [] }).items.forEach((n, i) => {
    const id = 'bc-' + i, unit = unitOf(n);
    const cb = combos.find((c) => c.bar === n);
    if (comboLines.has(n) && combos.some((c) => c.line === n && D.series[c.bar] && visibleInd(c.bar))) return; // đã vẽ chung với cột
    if (cb && D.series[cb.line]) { drawCombo(grid, id, code, cb); return; }
    const v = view(n, code, st.freq, st.range), t = view(n, 'TB', st.freq, st.range);
    const tr = trim(v.labels, [v.values, t.values]);
    if (tr.sets[0].every((x) => x == null)) return;
    const isLine = unit !== 'tỷ';
    const sub = ({ 'tỷ': 'tỷ đồng', 'đ': 'đồng', x: 'lần' }[unit] || 'tỷ lệ') + (v.yearly && st.freq === 'Q' ? ' · số liệu theo năm' : '') + (lb.has(n) ? ' · thấp hơn là tốt hơn' : '');
    chartCard(grid, id, short(n), sub, legendItem(C.s[0], code, isLine ? 'line' : 'box'));
    const main = isLine ? lineDs(code, tr.sets[0], C.s[0]) : barDs(code, tr.sets[0], C.s[0]);
    draw(id, {
      type: isLine ? 'line' : 'bar', data: { labels: tr.labels, datasets: [main] },
      options: { interaction: { mode: 'index', intersect: false }, scales: { x: xCat, y: axisOpts(unit) }, plugins: { tooltip: { callbacks: { label: tipLabel(unit) } } } },
    }, seriesTable(tr.labels, [main], unit));
  });

  dropCharts('dx-'); const ex = $('dt-extras'); ex.replaceChildren();
  if (SC.detailExtras) { SC.detailExtras(ex, code, D); applyHidden(ex, 'Chi tiết'); }
}

/* ================= SO SÁNH ================= */
// màu cố định theo mã (khi cho chọn không giới hạn) hoặc theo thứ tự chọn (tối đa 3)
// So sánh theo thời gian: mỗi mã 1 màu tương phản rõ (mã thứ 1 xanh rừng, 2 cam, 3 xanh dương sáng, 4 than đen…) — Khoa 16/12
const CMP_PAL = ['#227C45', '#D9785A', '#1E88E5', '#2B2B2B', '#7A5C9E', '#C2185B', '#E3B505', '#5DAE6E', '#8C6D46', '#4BACC6']; // xanh rừng, cam, xanh dương sáng, than đen, tím, hồng, vàng tươi…
const colOf = (code) => CMP_PAL[(st.cmpColor[code] ?? Math.max(0, st.cmp.indexOf(code))) % CMP_PAL.length];
function renderCompare() {
  // Ngân hàng: thêm kiểu "Xếp hạng các ngân hàng" (các biểu đồ từng ngân hàng tại một kỳ, trước nằm ở tab Ngành)
  const canRank = !!((XL && XL.nganh && XL.nganh.length && SC.key === 'bank') || SC.key === 'securities' || SC.key === 'realestate');
  $('cmp-mode-row').classList.toggle('hidden', !canRank);
  if (!canRank) st.cmpMode = 't'; else if (!st.cmpMode) st.cmpMode = 'r'; // B74 (Khoa 17/12): mặc định Xếp hạng
  segControl($('cmp-mode'), st.cmpMode || 't', (v) => { st.cmpMode = v; renderCompare(); });
  const rk = st.cmpMode === 'r';
  $('cmp-rank').classList.toggle('hidden', !rk); $('cmp-time').classList.toggle('hidden', rk);
  if (rk) { dropCharts('cmp-'); return renderXepHang(); }
  dropCharts('rk-');
  $('cmp-h').textContent = `So sánh ${SC.ent}`;
  const ENT = D.entities.filter((e) => showCode(e.code));
  if (ENT.length) {
    st.cmp = st.cmp.filter((c) => ENT.some((e) => e.code === c));
    if (!st.cmp.length) { st.cmp = [ENT[0].code]; st.cmpColor = { [ENT[0].code]: 0 }; }
  }
  const ABC = ['bank', 'securities'].includes(SC.key); // B161 (Khoa 19/12): NH & CK xếp mã theo ABC
  const CH = [...(ENT.length ? ENT : D.entities)]; if (ABC) CH.sort((a, b) => a.code.localeCompare(b.code));
  $('cmp-chips').replaceChildren(...CH.map((x) => {
    const on = st.cmp.includes(x.code);
    const c = el('button', { class: 'chip', 'aria-pressed': String(on) });
    if (on) { const d = el('span', { class: 'dot' }); d.style.background = colOf(x.code); c.appendChild(d); }
    c.appendChild(document.createTextNode(x.code));
    c.onclick = () => {
      const i = st.cmp.indexOf(x.code);
      if (i >= 0) { st.cmp.splice(i, 1); delete st.cmpColor[x.code]; }
      else {
        if (!SC.cmpAll && st.cmp.length >= 3) { const out = st.cmp.shift(); delete st.cmpColor[out]; }
        const used = new Set(Object.values(st.cmpColor));
        let k = 0; while (used.has(k)) k++; st.cmpColor[x.code] = k; st.cmp.push(x.code);
      }
      renderCompare();
    };
    return c;
  }));
  $('cmp-hint').textContent = SC.cmpAll ? 'Chọn một hoặc nhiều mã và một chỉ số.' : 'Chọn tối đa 3 mã và một chỉ số.';
  if (SC.cmpAll) {
    const L = ENT.length ? ENT : D.entities, allOn = st.cmp.length === L.length;
    const b = el('button', { class: 'chip chip-all', type: 'button', 'aria-pressed': String(allOn) }, allOn ? 'Bỏ chọn tất cả' : 'Chọn tất cả');
    b.onclick = () => { st.cmp = allOn ? [st.cmp[0] || L[0].code] : L.map((e) => e.code); renderCompare(); };
    $('cmp-chips').prepend(b);
  }
  $('card-cmp').classList.toggle('hidden', !show('So sánh', 'Biểu đồ so sánh'));
  $('cmp-table-block').classList.toggle('hidden', !show('So sánh', 'Bảng chỉ số kỳ gần nhất'));
  const cats = visibleCats();
  if (!cats.some((c) => c.items.includes(st.cmpMetric))) st.cmpMetric = cats[0]?.items.find((n) => D.series[n]);
  const sel = $('cmp-metric'); sel.replaceChildren();
  for (const c of cats) {
    const g = el('optgroup', { label: c.name });
    c.items.filter((n) => D.series[n]).forEach((n) => { const o = el('option', { value: n }, short(n)); if (n === st.cmpMetric) o.selected = true; g.appendChild(o); });
    if (g.children.length) sel.appendChild(g);
  }
  sel.onchange = () => { st.cmpMetric = sel.value; renderCompare(); };
  segControl($('cmp-range'), st.cmpRange, (v) => { st.cmpRange = +v; renderCompare(); });

  const n = st.cmpMetric, unit = unitOf(n);
  const hasY = !!(D.seriesY && D.seriesY[n]);
  if (!hasY || !st.cmpFreq) st.cmpFreq = hasY ? (st.cmpFreq || 'Q') : 'Q';
  $('cmp-freq').classList.toggle('hidden', !hasY); $('cmp-freq').previousElementSibling.classList.toggle('hidden', !hasY);
  segControl($('cmp-freq'), st.cmpFreq, (v) => { st.cmpFreq = v; renderCompare(); });
  const fq = st.cmpFreq, per = fq === 'Y' ? 'theo năm' : 'theo quý';
  $('cmp-title').textContent = short(n);
  $('cmp-sub').textContent = (unit === '%' ? 'Tỷ lệ ' + per : unit === 'x' ? 'Số lần, ' + per : 'Tỷ đồng ' + per) + (LB().has(n) ? ' · thấp hơn là tốt hơn' : '');
  const t = view(n, 'TB', fq, st.cmpRange);
  const tr = trim(t.labels, [...st.cmp.map((code) => view(n, code, fq, st.cmpRange).values), t.values]);
  const sets = st.cmp.map((code, i) => lineDs(code, tr.sets[i], colOf(code)));
  if (SC.excelTB) sets.push(lineDs(SC.refLabel, tr.sets[st.cmp.length], C.ref, true));
  $('cmp-legend').innerHTML = st.cmp.map((c) => legendItem(colOf(c), c)).join('') + (SC.excelTB ? legendItem(C.ref, SC.refLabel, 'dash') : '');
  draw('cmp-chart', {
    type: 'line', data: { labels: tr.labels, datasets: sets },
    options: { interaction: { mode: 'index', intersect: false }, scales: { x: xCat, y: axisOpts(unit) }, plugins: { tooltip: { callbacks: { label: tipLabel(unit) } } } },
  }, seriesTable(tr.labels, sets, unit));

  const cols = [...st.cmp, ...(SC.excelTB ? ['TB'] : [])], thead = el('thead'), trh = el('tr');
  trh.appendChild(el('th', { class: 'l' }, `Chỉ số (${lastQ()})`));
  cols.forEach((c) => trh.appendChild(el('th', {}, c === 'TB' ? SC.refLabel : c)));
  thead.appendChild(trh);
  const tb = el('tbody');
  SC.cmpKeys.filter((k) => D.series[k] && visibleInd(k)).forEach((k) => {
    const row = el('tr'); row.style.cursor = 'pointer';
    row.onclick = () => { st.cmpMetric = k; renderCompare(); window.scrollTo({ top: 0, behavior: 'smooth' }); };
    row.appendChild(el('td', { class: 'l' }, short(k) + (LB().has(k) ? ' ↓' : '')));
    cols.forEach((c) => row.appendChild(el('td', {}, fmt(last(k, c), unitOf(k)))));
    tb.appendChild(row);
  });
  $('cmp-table').replaceChildren(thead, tb);
}

// Biểu đồ kết hợp: cột (tỷ đồng, trục trái) + đường tỷ lệ (%, trục phải)
function drawCombo(grid, id, code, cb) {
  const ub = unitOf(cb.bar), ul = cb.yoy ? '%' : unitOf(cb.line);
  const b = view(cb.bar, code, st.freq, st.range);
  let l = view(cb.line, code, st.freq, st.range);
  if (cb.yoy) { // B108/B109 (Khoa 18/12): cột dư nợ + đường so với quý trước (hiện), YoY & so với đầu năm (ẩn sẵn, bấm chú thích để hiện)
    const f = view(cb.bar, code, st.freq, 99), Yr = st.freq === 'Y' || f.yearly, fv = f.values;
    const g = (i, j) => (j < 0 || fv[i] == null || fv[j] == null || fv[j] <= 0 ? null : fv[i] / fv[j] - 1);
    const qn = (x) => { const m = String(x).match(/Q([1-4])/); return m ? +m[1] : null; };
    const idx = new Map(f.labels.map((x, i) => [x, i]));
    const tr0 = trim(b.labels, [b.values]), at = (fn) => tr0.labels.map((x) => (idx.has(x) ? fn(idx.get(x)) : null));
    const nb = cb.barLabel || short(cb.bar);
    const yoy = { name: 'Tăng trưởng YoY', data: at((i) => g(i, i - (Yr ? 1 : 4))), unit: '%', ci: 3, toggle: true, defHidden: !Yr };
    const lines = Yr ? [{ ...yoy, ci: 2 }] : [{ name: 'So với quý trước', data: at((i) => g(i, i - 1)), unit: '%', ci: 2, toggle: true }, yoy,
      { name: 'So với đầu năm (YTD)', data: at((i) => { const q = qn(f.labels[i]); return q == null ? null : g(i, i - q); }), unit: '%', ci: 4, toggle: true, defHidden: true }];
    if (tr0.sets[0].every((x) => x == null)) return;
    xlDraw(grid, id, { title: cb.title, labels: tr0.labels, parts: [{ kind: 'bar', series: [{ name: nb, data: tr0.sets[0], unit: ub, ci: 0, toggle: false }] }, { kind: 'line', series: lines }] });
    return;
  }
  const tr = trim(b.labels, [b.values, l.values]);
  if (tr.sets[0].every((x) => x == null) && tr.sets[1].every((x) => x == null)) return;
  const nb = cb.barLabel || short(cb.bar), nl = cb.lineLabel || short(cb.line);
  chartCard(grid, id, cb.title, `cột: ${nb} (tỷ đồng, trục trái) · đường: ${nl} (%, trục phải)`,
    legendItem(C.s[0], nb, 'box') + legendItem(C.s[2], nl, 'line'));
  const bar = { ...barDs(nb, tr.sets[0], C.s[0]), yAxisID: 'y', order: 1 };
  const line = { ...lineDs(nl, tr.sets[1], C.s[2]), yAxisID: 'y1', order: 0 };
  draw(id, {
    type: 'bar', data: { labels: tr.labels, datasets: [bar, { ...line, type: 'line' }] },
    options: {
      interaction: { mode: 'index', intersect: false },
      scales: { x: xCat, y: axisOpts(ub), y1: { ...axisOpts(ul), position: 'right', grid: { drawOnChartArea: false } } },
      plugins: { tooltip: { callbacks: { label: (c) => tipLabel(c.dataset.yAxisID === 'y1' ? ul : ub)(c) } } },
    },
  }, { head: ['Kỳ', nb + ' (tỷ)', nl], rows: tr.labels.map((x, i) => [x, fmt(tr.sets[0][i], ub), fmt(tr.sets[1][i], ul)]) });
}
