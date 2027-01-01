// CHỨNG KHOÁN · TỔNG QUAN (Khoa 31/12/2026 – 01/01/2027): các chart thị trường và ngành chứng khoán
// Chart 2 (B210): khối ngoại mua/bán ròng cổ phiếu HOSE theo tháng — trên: miền lũy kế ròng (tính lại từ 0 ở đầu khoảng xem), dưới: cột ròng từng tháng
//   nguồn: VNDirect finfo foreigns mã STOCK_HOSE (chỉ cổ phiếu, khớp lệnh + thỏa thuận) — khớp số HOSE công bố tháng 10/2026 (23.706 vs 23.705 tỷ)
// Chart 1 (B209): giao dịch bình quân mỗi phiên trên HOSE theo tháng — khớp lệnh + thỏa thuận (cột chồng) + tăng trưởng YoY (đường, trục phải)
//   nguồn: VNDirect finfo vnmarket_prices (mã VNINDEX = toàn sàn HOSE): nmValue (khớp lệnh), ptValue (thỏa thuận), đồng
import { el } from '../lib/dom.js?v=202701011458';
import { C, draw, chartCard, legendItem, dropCharts, xCat } from '../lib/charts.js?v=202701011458';

const FF = 'https://api-finfo.vndirect.com.vn/v4/';
const h = (tag, attrs, ...kids) => { const e = el(tag, attrs); kids.forEach((k) => e.append(k)); return e; };
const nf = (d) => new Intl.NumberFormat('vi-VN', { minimumFractionDigits: d, maximumFractionDigits: d });
const RANGES = [['1 năm', 12], ['3 năm', 36], ['5 năm', 60], ['Tất cả', 999]];
const COL = { nm: '#1B6438', pt: '#A8D1B4', yoy: '#D9785A' };
const st = { r1: 36, r2: 36 };
const UP = '#227C45', DN = '#C03535', YW = 64; // YW: bề rộng trục Y cố định để 2 khung chart 2 thẳng cột tháng

// bộ nhớ trình duyệt: giữ tới 15h hôm sau (số phiên đã chốt không đổi trong ngày)
function untilCut() {
  const vn = new Date(Date.now() + 7 * 3600e3); const cut = Date.UTC(vn.getUTCFullYear(), vn.getUTCMonth(), vn.getUTCDate(), 15) - 7 * 3600e3;
  return Date.now() < cut ? cut : cut + 864e5;
}
async function cached(key, fn) {
  try { const o = JSON.parse(localStorage.getItem(key) || 'null'); if (o && o.until > Date.now()) return o.v; } catch (e) { /* không có bộ nhớ */ }
  const v = await fn();
  try { localStorage.setItem(key, JSON.stringify({ until: untilCut(), v })); } catch (e) { /* bỏ qua */ }
  return v;
}

// giao dịch HOSE theo tháng: { k: 'YYYY-MM', n: số phiên, nm, pt: tổng tỷ đồng trong tháng }
const hoseMonthly = () => cached('tti-sec-hose1', async () => {
  const r = await fetch(`${FF}vnmarket_prices?q=code:VNINDEX~date:gte:2018-01-01&sort=date:asc&size=5000&fields=date,nmValue,ptValue`);
  if (!r.ok) throw new Error(r.status);
  const M = new Map();
  ((await r.json()).data || []).forEach((d) => {
    const k = d.date.slice(0, 7), m = M.get(k) || { k, n: 0, nm: 0, pt: 0 }; m.n++; m.nm += (d.nmValue || 0) / 1e9; m.pt += (d.ptValue || 0) / 1e9; M.set(k, m);
  });
  return [...M.values()];
});

// khối ngoại cổ phiếu HOSE theo tháng: { k, n, buy, sell, net } tỷ đồng
const foreignMonthly = () => cached('tti-sec-nn1', async () => {
  const r = await fetch(`${FF}foreigns?q=code:STOCK_HOSE~tradingDate:gte:2018-01-01&sort=tradingDate:asc&size=5000`);
  if (!r.ok) throw new Error(r.status);
  const M = new Map();
  ((await r.json()).data || []).forEach((d) => {
    const k = d.tradingDate.slice(0, 7), m = M.get(k) || { k, n: 0, buy: 0, sell: 0, net: 0 };
    m.n++; m.buy += (d.buyVal || 0) / 1e9; m.sell += (d.sellVal || 0) / 1e9; m.net += (d.netVal || 0) / 1e9; M.set(k, m);
  });
  return [...M.values()];
});

function seg(cur, onPick) {
  return h('div', { class: 'seg' }, ...RANGES.map(([l, n]) => {
    const b = h('button', { type: 'button', 'aria-pressed': String(n === cur) }, l); b.onclick = () => onPick(n); return b;
  }));
}

async function chart1(box) {
  const wrap = h('div', {}); box.append(wrap);
  let M;
  try { M = await hoseMonthly(); } catch { wrap.append(h('div', { class: 'card empty' }, 'Chưa lấy được dữ liệu giao dịch HOSE từ nguồn, anh chị thử tải lại trang sau.')); return; }
  const idx = new Map(M.map((m) => [m.k, m]));
  const rows = M.filter((m) => m.k >= '2019-01').map((m) => {
    const tot = (m.nm + m.pt) / m.n, prev = idx.get(`${+m.k.slice(0, 4) - 1}${m.k.slice(4)}`);
    return { ...m, lab: `T${+m.k.slice(5)}/${m.k.slice(0, 4)}`, nmA: m.nm / m.n, ptA: m.pt / m.n, tot, yoy: prev ? tot / ((prev.nm + prev.pt) / prev.n) - 1 : null };
  });
  const paint = () => {
    dropCharts('sec-c1'); wrap.replaceChildren();
    wrap.append(h('div', { class: 'filters' }, h('span', { class: 'flabel' }, 'Khoảng'), seg(st.r1, (n) => { st.r1 = n; paint(); })));
    const R = rows.slice(-st.r1), last = R[R.length - 1];
    chartCard(wrap, 'sec-c1', 'Giá trị giao dịch bình quân mỗi phiên trên HOSE',
      `tỷ đồng/phiên (trục trái) · tăng trưởng so cùng kỳ (trục phải) · nguồn VNDirect, đến ${last.lab}${last.n < 15 ? ' (tháng đang chạy)' : ''} · từ 28/12/2026 gồm cả cổ phiếu chuyển từ HNX sang`,
      legendItem(COL.nm, 'Khớp lệnh', 'box') + legendItem(COL.pt, 'Thỏa thuận', 'box') + legendItem(COL.yoy, 'Tăng trưởng YoY (tổng)'), true);
    draw('sec-c1', {
      data: { labels: R.map((r) => r.lab), datasets: [
        { type: 'bar', label: 'Khớp lệnh', data: R.map((r) => r.nmA), backgroundColor: COL.nm, stack: 's', yAxisID: 'y', borderRadius: 0, maxBarThickness: 26, order: 2 },
        { type: 'bar', label: 'Thỏa thuận', data: R.map((r) => r.ptA), backgroundColor: COL.pt, stack: 's', yAxisID: 'y', borderRadius: { topLeft: 4, topRight: 4 }, maxBarThickness: 26, order: 2 },
        { type: 'line', label: 'Tăng trưởng YoY', data: R.map((r) => r.yoy), borderColor: COL.yoy, backgroundColor: COL.yoy, borderWidth: 2, pointRadius: 0, pointHoverRadius: 4, tension: 0.25, yAxisID: 'y1', spanGaps: true, order: 0 },
      ] },
      options: { interaction: { mode: 'index', intersect: false },
        scales: { x: { ...xCat, stacked: true },
          y: { stacked: true, beginAtZero: true, grid: { color: C.grid, drawTicks: false }, border: { display: false }, ticks: { padding: 6, maxTicksLimit: 6, callback: (v) => nf(0).format(v) } },
          y1: { position: 'right', grid: { drawTicks: false, color: (c) => (c.tick && c.tick.value === 0 ? '#9AA6B6' : 'transparent') }, border: { display: false, dash: [4, 4] }, // vạch 0% nét đứt
             border: { display: false }, ticks: { color: COL.yoy, padding: 6, maxTicksLimit: 6, callback: (v) => nf(0).format(v * 100) + '%' } } },
        plugins: { tooltip: { callbacks: {
          label: (c) => (c.dataset.yAxisID === 'y1' ? ` ${c.raw == null ? '–' : nf(1).format(c.raw * 100) + '%'}   ${c.dataset.label}` : ` ${nf(0).format(c.raw)} tỷ   ${c.dataset.label}`),
          footer: (it) => { const r = R[it[0].dataIndex]; return `Tổng ${nf(0).format(r.tot)} tỷ/phiên · thỏa thuận ${nf(1).format(r.ptA / r.tot * 100)}% · ${r.n} phiên`; } } } } },
    }, { head: ['Tháng', 'Số phiên', 'Khớp lệnh (tỷ/phiên)', 'Thỏa thuận (tỷ/phiên)', 'Tổng (tỷ/phiên)', 'Tăng trưởng YoY'],
      rows: R.map((r) => [r.lab, r.n, nf(0).format(r.nmA), nf(0).format(r.ptA), nf(0).format(r.tot), r.yoy == null ? '–' : nf(1).format(r.yoy * 100) + '%']).reverse() });
  };
  paint();
}

// vạch chia tròn (1/2/5 × 10^n) trong [lo, hi], khoảng 3–5 vạch, luôn gồm 0 nếu 0 nằm trong khoảng
function niceTicks(lo, hi) {
  const raw = (hi - lo) / 4, p = 10 ** Math.floor(Math.log10(raw)), st = [1, 2, 5, 10].map((m) => m * p).find((x) => x >= raw);
  const out = []; for (let v = Math.ceil(lo / st) * st; v <= hi; v += st) out.push({ value: v });
  return out;
}

async function chart2(box) {
  const wrap = h('div', {}); box.append(wrap);
  let M;
  try { M = await foreignMonthly(); } catch { wrap.append(h('div', { class: 'card empty' }, 'Chưa lấy được dữ liệu khối ngoại từ nguồn, anh chị thử tải lại trang sau.')); return; }
  const rows = M.filter((m) => m.k >= '2019-01').map((m) => ({ ...m, lab: `T${+m.k.slice(5)}/${m.k.slice(0, 4)}` }));
  const yFix = { afterFit: (a) => { a.width = YW; } };
  const paint = () => {
    dropCharts('sec-c2'); wrap.replaceChildren();
    wrap.append(h('div', { class: 'filters' }, h('span', { class: 'flabel' }, 'Khoảng'), seg(st.r2, (n) => { st.r2 = n; paint(); })));
    const R = rows.slice(-st.r2), last = R[R.length - 1];
    let c = 0; const cum = R.map((r) => (c += r.net));
    const card = chartCard(wrap, 'sec-c2', 'Khối ngoại mua/bán ròng cổ phiếu trên HOSE',
      `tỷ đồng · trên: lũy kế ròng từ ${R[0].lab} · dưới: ròng từng tháng · gồm khớp lệnh và thỏa thuận · nguồn VNDirect, đến ${last.lab}${last.n < 15 ? ' (tháng đang chạy)' : ''}`,
      legendItem(UP, 'Mua ròng', 'box') + legendItem(DN, 'Bán ròng', 'box') + legendItem('#5b6675', 'Lũy kế ròng'));
    const top = h('div', { class: 'chart-box' }); top.append(h('canvas', { id: 'sec-c2a' }));
    const bot = card.querySelector('.chart-box'); bot.style.height = '200px'; card.insertBefore(top, bot);
    const tip = { callbacks: { label: (x) => ` ${nf(0).format(x.raw)} tỷ   ${x.dataset.label}`,
      footer: (it) => { const r = R[it[0].dataIndex]; return `Mua ${nf(0).format(r.buy)} · Bán ${nf(0).format(r.sell)} · ${r.n} phiên`; } } };
    draw('sec-c2a', {
      type: 'line', data: { labels: R.map((r) => r.lab), datasets: [{ label: 'Lũy kế ròng', data: cum, borderColor: '#5b6675', borderWidth: 1.5, pointRadius: 0, pointHoverRadius: 4, tension: 0.2,
        fill: { target: 'origin', above: UP + '40', below: DN + '40' } }] },
      options: { interaction: { mode: 'index', intersect: false },
        scales: { x: { ...xCat, ticks: { display: false } }, y: { ...yFix, max: Math.max(0, ...cum) + (Math.max(0, ...cum) - Math.min(0, ...cum)) * 0.04, min: Math.min(0, ...cum) - (Math.max(0, ...cum) - Math.min(0, ...cum)) * 0.04, grid: { color: C.grid, drawTicks: false }, border: { display: false }, afterBuildTicks: (ax) => { ax.ticks = niceTicks(ax.min, ax.max); }, // vạch chia tròn, luôn có 0
          ticks: { padding: 6, callback: (v) => nf(0).format(v) } } },
        plugins: { tooltip: tip } },
    });
    draw('sec-c2', {
      type: 'bar', data: { labels: R.map((r) => r.lab), datasets: [{ label: 'Ròng trong tháng', data: R.map((r) => r.net), backgroundColor: R.map((r) => (r.net >= 0 ? UP : DN)), borderRadius: 3, borderSkipped: 'start', maxBarThickness: 26 }] },
      options: { interaction: { mode: 'index', intersect: false },
        scales: { x: xCat, y: { ...yFix, grid: { drawTicks: false, color: (g) => (g.tick && g.tick.value === 0 ? '#9AA6B6' : C.grid) }, border: { display: false }, ticks: { padding: 6, maxTicksLimit: 5, callback: (v) => nf(0).format(v) } } },
        plugins: { tooltip: tip } },
    }, { head: ['Tháng', 'Số phiên', 'Mua (tỷ)', 'Bán (tỷ)', 'Ròng (tỷ)', `Lũy kế từ ${R[0].lab} (tỷ)`],
      rows: R.map((r, i) => [r.lab, r.n, nf(0).format(r.buy), nf(0).format(r.sell), nf(0).format(r.net), nf(0).format(cum[i])]).reverse() });
  };
  paint();
}

export async function render(sec) {
  sec.replaceChildren(h('div', { class: 'page-h' }, h('div', {}, h('h2', {}, 'Tổng quan thị trường & ngành chứng khoán'),
    h('p', {}, 'Thanh khoản thị trường, dòng vốn khối ngoại, thị phần môi giới và định giá các công ty chứng khoán.'))));
  const box = h('div', { class: 'sec-ov' }); sec.append(box);
  await chart1(box);
  await chart2(box);
}
