// CHỨNG KHOÁN · TỔNG QUAN (Khoa 31/12/2026 – 01/01/2027): các chart thị trường và ngành chứng khoán
// Chart 2 (B210): khối ngoại mua/bán ròng cổ phiếu HOSE theo tháng — trên: miền lũy kế ròng (tính lại từ 0 ở đầu khoảng xem), dưới: cột ròng từng tháng
//   nguồn: VNDirect finfo foreigns mã STOCK_HOSE (chỉ cổ phiếu, khớp lệnh + thỏa thuận) — khớp số HOSE công bố tháng 10/2026 (23.706 vs 23.705 tỷ)
// Chart 3 (B211): thị phần môi giới HOSE theo quý (top 10 HOSE công bố) — mỗi CTCK 1 đường, quý ngoài top 10 để trống (HOSE không công bố số)
//   nguồn: data/macro/thi_phan_moi_gioi_hose.json (Khoa nhập/cập nhật ở trang quản trị → Cập nhật BCTC → Thị phần môi giới HOSE)
// Chart 1 (B209): giao dịch bình quân mỗi phiên trên HOSE theo tháng — khớp lệnh + thỏa thuận (cột chồng) + tăng trưởng YoY (đường, trục phải)
//   nguồn: VNDirect finfo vnmarket_prices (mã VNINDEX = toàn sàn HOSE): nmValue (khớp lệnh), ptValue (thỏa thuận), đồng
import { el } from '../lib/dom.js?v=202701011515';
import { C, draw, chartCard, legendItem, dropCharts, xCat } from '../lib/charts.js?v=202701011515';

const FF = 'https://api-finfo.vndirect.com.vn/v4/';
const h = (tag, attrs, ...kids) => { const e = el(tag, attrs); kids.forEach((k) => e.append(k)); return e; };
const nf = (d) => new Intl.NumberFormat('vi-VN', { minimumFractionDigits: d, maximumFractionDigits: d });
const RANGES = [['1 năm', 12], ['3 năm', 36], ['5 năm', 60], ['Tất cả', 999]];
const COL = { nm: '#1B6438', pt: '#A8D1B4', yoy: '#D9785A' };
const st = { r1: 36, r2: 36, r3: 999, off3: new Set() };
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

const SH_COL = { VPS: '#1B6438', SSI: '#D9785A', TCBS: '#4A79A0', VCI: '#B8903F', HSC: '#7B5EA7', MBS: '#2A9D8F', VND: '#C03535',
  MAS: '#E0A100', KIS: '#5DAE6E', VPBS: '#0F766E', VCBS: '#8C6D46', FPTS: '#9AA6B6', VDSC: '#DB6E9E' };
const SH_EXTRA = ['#6B7280', '#A16207', '#1D4ED8'];
const qKey = (q) => { const [a, y] = q.slice(1).split('/'); return +y * 4 + +a - 1; };
const qOf = (k) => `Q${(k % 4) + 1}/${Math.floor(k / 4)}`;

async function chart3(box) {
  const wrap = h('div', {}); box.append(wrap);
  let J;
  try { J = await fetch(`data/macro/thi_phan_moi_gioi_hose.json?t=${Math.floor(Date.now() / 60000)}`).then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); }); }
  catch { wrap.append(h('div', { class: 'card empty' }, 'Chưa tải được số liệu thị phần môi giới.')); return; }
  const ks = Object.keys(J.q).map(qKey), hi = Math.max(...ks);
  let lo = Math.min(...ks); for (let k = hi; k >= lo; k--) if (!J.q[qOf(k)]) { lo = k + 1; break; } // chỉ vẽ đoạn liền mạch gần nhất (quý còn thiếu số thì chưa vẽ)
  const all = []; for (let k = lo; k <= hi; k++) all.push(qOf(k));
  const name = (c) => (J.names && J.names[c]) || c;
  const paint = () => {
    dropCharts('sec-c3'); wrap.replaceChildren();
    const Q = all.slice(-Math.min(st.r3 === 999 ? all.length : st.r3 / 3, all.length));
    wrap.append(h('div', { class: 'filters' }, h('span', { class: 'flabel' }, 'Khoảng'), seg(st.r3, (n) => { st.r3 = n; paint(); })));
    const val = (q, c) => { const t = J.q[q].top.find((x) => x[0] === c); return t ? t[1] : null; };
    const last = Q[Q.length - 1];
    const codes = [...new Set(Q.flatMap((q) => J.q[q].top.map((x) => x[0])))]
      .sort((a, b) => (val(last, b) ?? -1) - (val(last, a) ?? -1) || Math.max(...Q.map((q) => val(q, b) ?? 0)) - Math.max(...Q.map((q) => val(q, a) ?? 0)));
    let ex = 0; const col = Object.fromEntries(codes.map((c) => [c, SH_COL[c] || SH_EXTRA[ex++ % SH_EXTRA.length]]));
    const card = chartCard(wrap, 'sec-c3', 'Thị phần môi giới trên HOSE (top 10 mỗi quý)',
      `% giá trị giao dịch môi giới · nguồn HOSE, đến ${last} · quý công ty nằm ngoài top 10 để trống vì HOSE không công bố · bấm tên để ẩn/hiện`, '', true);
    const lg = h('div', { class: 'legend sh-legend' }); card.insertBefore(lg, card.querySelector('.chart-box'));
    codes.forEach((c, i) => {
      const it = h('span', { style: `cursor:pointer;${st.off3.has(c) ? 'opacity:.35' : ''}` }); it.innerHTML = `<i style="border-color:${col[c]}"></i>${name(c)}`;
      it.onclick = () => { if (st.off3.has(c)) st.off3.delete(c); else st.off3.add(c); paint(); };
      lg.append(it);
    });
    draw('sec-c3', {
      type: 'line', data: { labels: Q, datasets: codes.filter((c) => !st.off3.has(c)).map((c) => ({ label: name(c), code: c, data: Q.map((q) => val(q, c)),
        borderColor: col[c], backgroundColor: col[c], borderWidth: 2, pointRadius: 2.5, pointHoverRadius: 5, tension: 0.2, spanGaps: false })) },
      options: { interaction: { mode: 'index', intersect: false },
        scales: { x: xCat, y: { beginAtZero: true, grid: { color: C.grid, drawTicks: false }, border: { display: false }, ticks: { padding: 6, maxTicksLimit: 6, callback: (v) => nf(0).format(v) + '%' } } },
        plugins: { tooltip: { itemSort: (a, b) => (b.raw ?? -1) - (a.raw ?? -1), filter: (x) => x.raw != null,
          callbacks: { label: (x) => ` ${nf(2).format(x.raw)}%   ${x.dataset.label}`, footer: (it) => `Top 10 chiếm ${nf(2).format(J.q[Q[it[0].dataIndex]].top.reduce((s, t) => s + t[1], 0))}%` } } } },
    }, { head: ['Quý', ...codes.map(name), 'Tổng top 10'],
      rows: Q.map((q) => [q, ...codes.map((c) => { const v = val(q, c); return v == null ? '–' : nf(2).format(v) + '%'; }), nf(2).format(J.q[q].top.reduce((s, t) => s + t[1], 0)) + '%']).reverse() });
  };
  paint();
}

export async function render(sec) {
  sec.replaceChildren(h('div', { class: 'page-h' }, h('div', {}, h('h2', {}, 'Tổng quan thị trường & ngành chứng khoán'),
    h('p', {}, 'Thanh khoản thị trường, dòng vốn khối ngoại, thị phần môi giới và định giá các công ty chứng khoán.'))));
  const box = h('div', { class: 'sec-ov' }); sec.append(box);
  await chart1(box);
  await chart2(box);
  await chart3(box);
}
