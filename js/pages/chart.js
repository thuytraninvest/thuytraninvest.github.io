// CHART: biểu đồ giá cổ phiếu (nến + MA + RSI/MACD + P/E, P/B) và thông tin mã.
// Giá & P/E, P/B: VNDirect (gọi thẳng từ trình duyệt). Khuyến nghị CTCK: Simplize. Thư viện vẽ: TradingView Lightweight Charts (vendor/).
import { el } from '../lib/dom.js?v=202612242127';

const PRICE = 'https://dchart-api.vndirect.com.vn/dchart/history';
const FINFO = 'https://api-finfo.vndirect.com.vn/v4';
const RECO = 'https://api.simplize.vn/api/company/analysis-report/list';
const LOGO = (c) => `https://cdn.simplize.vn/simplizevn/logo/${c}.jpeg`;
const INDEX = { VNINDEX: 'Chỉ số VN-Index', VN30: 'Chỉ số VN30', HNXINDEX: 'Chỉ số HNX-Index', UPCOMINDEX: 'Chỉ số UPCoM-Index' };
// P/E, P/B của chỉ số: VNDirect có VN30; VN-Index dùng VNAllShare (toàn bộ cổ phiếu HOSE đủ chuẩn) làm đại diện
const IDX_VAL = { VNINDEX: 'VNALL', VN30: 'VN30' };
const hasVal = (c) => !INDEX[c] || !!IDX_VAL[c];

const COL = { up: '#16A34A', down: '#DC2626', ma20: '#F97316', ma30: '#2563EB', ma50: '#059669', ma200: '#7C3AED', rsi: '#7C3AED', macd: '#2563EB', sig: '#F59E0B', pe: '#1A3D73', pb: '#0E7490', grid: '#EEF1F6', text: '#475569' };
const MAS = [20, 30, 50, 200];
const TOG_DEF = { ma20: true, ma30: false, ma50: true, ma200: true, rsi: false, macd: false, pe: false, pb: false, nn: false };

const nf = (d) => new Intl.NumberFormat('vi-VN', { minimumFractionDigits: d, maximumFractionDigits: d });
const fP = (v) => (v == null || isNaN(v) ? '–' : nf(2).format(v));
const fN = (v) => (v == null || isNaN(v) ? '–' : nf(0).format(v));
const fPct = (v, d = 1) => (v == null || isNaN(v) ? '–' : (v > 0 ? '+' : '') + nf(d).format(v * 100) + '%');
const fTy = (v) => (v == null || isNaN(v) ? '–' : nf(v >= 100 ? 0 : 2).format(v) + ' tỷ');
const ymd = (t) => new Date(t * 1000).toISOString().slice(0, 10);
const dmy = (s) => s.slice(8, 10) + '/' + s.slice(5, 7) + '/' + s.slice(0, 4);
const tone = (v) => (v > 0 ? 'up' : v < 0 ? 'down' : '');
const h = (tag, attrs, ...kids) => { const e = el(tag, attrs); kids.forEach((k) => k != null && e.append(k)); return e; };
const getJ = async (u) => { const r = await fetch(u); if (!r.ok) throw new Error(r.status); return r.json(); };

/* ---------- chỉ báo ---------- */
function sma(v, n) { const o = Array(v.length).fill(null); let s = 0; for (let i = 0; i < v.length; i++) { s += v[i]; if (i >= n) s -= v[i - n]; if (i >= n - 1) o[i] = s / n; } return o; }
function ema(v, n) { const o = Array(v.length).fill(null), k = 2 / (n + 1); let e = null; for (let i = 0; i < v.length; i++) { if (v[i] == null) continue; e = e == null ? v[i] : v[i] * k + e * (1 - k); if (i >= n - 1) o[i] = e; } return o; }
function rsi(c, n = 14) {
  const o = Array(c.length).fill(null); let g = 0, l = 0;
  for (let i = 1; i < c.length; i++) {
    const d = c[i] - c[i - 1], up = Math.max(d, 0), dn = Math.max(-d, 0);
    if (i <= n) { g += up / n; l += dn / n; if (i === n) o[i] = l ? 100 - 100 / (1 + g / l) : 100; continue; }
    g = (g * (n - 1) + up) / n; l = (l * (n - 1) + dn) / n; o[i] = l ? 100 - 100 / (1 + g / l) : 100;
  }
  return o;
}
function macd(c) { const a = ema(c, 12), b = ema(c, 26), m = c.map((_, i) => (a[i] != null && b[i] != null ? a[i] - b[i] : null)); const s = ema(m.map((x) => x ?? 0), 9).map((x, i) => (m[i] == null || i < 33 ? null : x)); return { m, s, h: m.map((x, i) => (x != null && s[i] != null ? x - s[i] : null)) }; }

/* ---------- dữ liệu ---------- */
const cache = {};
async function loadDaily(code) {
  const now = Math.floor(Date.now() / 1000);
  const j = await getJ(`${PRICE}?resolution=D&symbol=${code}&from=0&to=${now}`);
  if (j.s !== 'ok' || !j.t || !j.t.length) throw new Error('nodata');
  return j.t.map((t, i) => ({ time: ymd(t), open: j.o[i], high: j.h[i], low: j.l[i], close: j.c[i], volume: j.v[i] }));
}
async function refreshTail(code, bars) { // cập nhật phiên hôm nay (giá trong phiên)
  const now = Math.floor(Date.now() / 1000);
  const j = await getJ(`${PRICE}?resolution=D&symbol=${code}&from=${now - 86400 * 7}&to=${now}`);
  if (j.s !== 'ok') return false;
  let ch = false;
  j.t.forEach((t, i) => {
    const b = { time: ymd(t), open: j.o[i], high: j.h[i], low: j.l[i], close: j.c[i], volume: j.v[i] };
    const k = bars.findIndex((x) => x.time === b.time);
    if (k >= 0) { if (JSON.stringify(bars[k]) !== JSON.stringify(b)) { bars[k] = b; ch = true; } } else if (!bars.length || b.time > bars[bars.length - 1].time) { bars.push(b); ch = true; }
  });
  return ch;
}
async function loadRatios(code) {
  const pe = {}, pb = {};
  if (INDEX[code]) {
    const j = await getJ(`${FINFO}/ratios?q=ratioCode:PRICE_TO_EARNINGS,PRICE_TO_BOOK~group:INDEX~code:${IDX_VAL[code]}&sort=reportDate:desc&size=10000&fields=reportDate,ratioCode,value`);
    (j.data || []).forEach((x) => { if (x.value == null) return; (x.ratioCode === 'PRICE_TO_EARNINGS' ? pe : pb)[x.reportDate] = x.value; });
    return { pe, pb };
  }
  const j = await getJ(`${FINFO}/ratios?q=code:${code}~itemCode:51006,51012&sort=reportDate:desc&size=10000&fields=reportDate,itemCode,value`);
  (j.data || []).forEach((x) => { if (x.value == null) return; (x.itemCode === '51006' ? pe : pb)[x.reportDate] = x.value; });
  return { pe, pb };
}
async function loadIdxVal(code, size = 10000) { // GTGD chỉ số: khớp lệnh (nmValue) và cả phiên gồm thỏa thuận (accumulatedVal), đồng
  const j = await getJ(`${FINFO}/vnmarket_prices?sort=date:desc&q=code:${code}&size=${size}&fields=date,nmValue,ptValue,accumulatedVal`);
  const o = {}; (j.data || []).forEach((x) => { o[x.date] = { nm: x.nmValue, pt: x.ptValue, all: x.accumulatedVal }; }); return o;
}
async function loadForeign(code, size = 10000) { // khối ngoại: giá trị mua, bán, ròng (đồng); room (CP) — VNDirect, từ 2018
  const j = await getJ(`${FINFO}/foreigns?q=code:${code}&sort=tradingDate:desc&size=${size}&fields=tradingDate,buyVal,sellVal,netVal,buyVol,sellVol,netVol,totalRoom,currentRoom`);
  const o = {}; (j.data || []).forEach((x) => { o[x.tradingDate] = { b: x.buyVal, s: x.sellVal, n: x.netVal, bv: x.buyVol, sv: x.sellVol, nv: x.netVol, tr: x.totalRoom, cr: x.currentRoom }; }); return o;
}
// cộng số theo ngày vào từng nến (ngày / tuần / tháng), đơn vị tỷ đồng
function bucket(map, data, f) {
  const ks = Object.keys(map || {}).sort(); const out = Array(data.length).fill(null); let i = 0;
  for (let j = 0; j < data.length; j++) { let t = 0, n = 0; while (i < ks.length && ks[i] <= data[j].time) { if (j > 0 && ks[i] <= data[j - 1].time) { i++; continue; } const v = map[ks[i]][f]; if (v != null) { t += v; n++; } i++; } out[j] = n ? t / 1e9 : null; }
  return out;
}
// biểu đồ cột nhỏ: giá trị mua ròng khối ngoại N phiên (tỷ đồng)
function fgnBars(pts) {
  const NS = 'http://www.w3.org/2000/svg', W = 300, H = 150, L = 4, R = 46, T = 8, B = 22, pw = W - L - R, ph = H - T - B;
  const vs = pts.map((p) => p[1]); let lo = Math.min(0, ...vs), hi = Math.max(0, ...vs); if (lo === hi) hi = 1;
  const raw = (hi - lo) / 4, mag = 10 ** Math.floor(Math.log10(raw)), st = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((x) => x >= raw);
  lo = Math.floor(lo / st) * st; hi = Math.ceil(hi / st) * st;
  const y = (v) => T + (hi - v) / (hi - lo) * ph, bw = pw / pts.length;
  const svg = document.createElementNS(NS, 'svg'); svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.setAttribute('class', 'ch-nnbar');
  const add = (tag, at, txt) => { const e = document.createElementNS(NS, tag); Object.entries(at).forEach(([k, v]) => e.setAttribute(k, v)); if (txt != null) e.textContent = txt; svg.appendChild(e); return e; };
  for (let v = lo; v <= hi + st / 2; v += st) { add('line', { x1: L, x2: L + pw, y1: y(v), y2: y(v), stroke: v === 0 ? '#64748B' : '#EEF1F6', 'stroke-width': 1 }); add('text', { x: W - 2, y: y(v) + 3.5, 'text-anchor': 'end', class: 'ax' }, nf(0).format(v)); }
  pts.forEach(([d, v], i) => {
    const x = L + i * bw + bw * 0.18, top = y(Math.max(v, 0)), hgt = Math.max(1, Math.abs(y(v) - y(0)));
    const r = add('rect', { x, y: top, width: bw * 0.64, height: hgt, fill: v >= 0 ? 'rgba(22,163,74,.55)' : 'rgba(220,38,38,.55)', rx: 1 }); // cùng màu cột khối lượng
    const t = document.createElementNS(NS, 'title'); t.textContent = `${dmy(d)}: ${v > 0 ? '+' : ''}${nf(1).format(v)} tỷ`; r.appendChild(t);
    if (i % 2 === 0) add('text', { x: L + i * bw + bw / 2, y: H - 6, 'text-anchor': 'middle', class: 'ax' }, d.slice(8, 10) + '/' + d.slice(5, 7));
  });
  return h('div', { class: 'ch-nnwrap' }, h('div', { class: 'ch-nnhd' }, h('span', {}, `GT mua ròng ${pts.length} phiên`), h('span', {}, 'tỷ đồng')), svg);
}
async function loadLatest(code) {
  const j = await getJ(`${FINFO}/ratios/latest?filter=itemCode:51001,51002,51003,51004,51006,51012&where=code:${code}&order=reportDate&fields=itemCode,value`);
  const o = {}; (j.data || []).forEach((x) => { o[x.itemCode] = x.value; }); return o;
}
async function loadStock(code) { const j = await getJ(`${FINFO}/stocks?q=code:${code}`); return (j.data || [])[0] || null; }
async function loadReco(code) { const j = await getJ(`${RECO}?ticker=${code}&isWl=false&page=0&size=60`); return j.data || []; }

// tăng trưởng DT, LN quý gần nhất lấy từ số liệu TFin (nếu mã có trên TFin)
const SECT = [
  ['data/sectors/bank.json', 'Tăng trưởng TOI YoY (%)', 'Tăng trưởng LNTT YoY (%)', 'TOI', 'LNTT'],
  ['data/sectors/securities.json', 'Tăng trưởng doanh thu YoY (%)', 'Tăng trưởng LNST YoY (%)', 'DT', 'LN'],
  ['data/sectors/production.json', 'Tăng trưởng doanh thu YoY', 'Tăng trưởng LNST YoY', 'DT', 'LN'],
];
const sectCache = {};
async function tfinGrowth(code) {
  const v = window.TFIN_VERSION || '';
  for (const [f, a, b, la, lb] of SECT) {
    sectCache[f] = sectCache[f] || getJ(`${f}?v=${v}`).catch(() => null);
    const d = await sectCache[f]; if (!d || !d.entities.some((e) => e.code === code)) continue;
    const s1 = (d.series[a] || {})[code] || [], s2 = (d.series[b] || {})[code] || [];
    let i = Math.max(s1.length, s2.length) - 1; while (i >= 0 && s1[i] == null && s2[i] == null) i--;
    return { q: d.quarters[i], dt: s1[i], ln: s2[i], la, lb, name: d.entities.find((e) => e.code === code).name };
  }
  const f = 'data/sectors/realestate_bctc.json';
  sectCache[f] = sectCache[f] || getJ(`${f}?v=${v}`).catch(() => null);
  const d = await sectCache[f];
  if (d && d.codes.includes(code)) {
    const s1 = (d.rows['90'] || { v: {} }).v[code] || [], s2 = (d.rows['96'] || { v: {} }).v[code] || [];
    let i = Math.max(s1.length, s2.length) - 1; while (i >= 0 && s1[i] == null && s2[i] == null) i--;
    return { q: d.quarters[i], dt: s1[i], ln: s2[i], la: 'DT', lb: 'LN', name: (d.names || {})[code] };
  }
  return null;
}

/* ---------- gộp tuần / tháng ---------- */
function group(bars, tf) {
  if (tf === 'D') return bars;
  const key = (s) => {
    if (tf === 'M') return s.slice(0, 7);
    const d = new Date(s + 'T00:00:00Z'), w = (d.getUTCDay() + 6) % 7; d.setUTCDate(d.getUTCDate() - w); return d.toISOString().slice(0, 10);
  };
  const out = [];
  bars.forEach((b) => {
    const k = key(b.time), o = out[out.length - 1];
    if (o && o._k === k) { o.high = Math.max(o.high, b.high); o.low = Math.min(o.low, b.low); o.close = b.close; o.volume += b.volume; o.time = b.time; }
    else out.push({ _k: k, time: b.time, open: b.open, high: b.high, low: b.low, close: b.close, volume: b.volume });
  });
  return out.map(({ _k, ...b }) => b);
}

/* ---------- trang ---------- */
let STATE = null;
window.addEventListener('resize', () => { if (STATE && STATE.sizeBox) STATE.sizeBox(); });
export function dispose() {
  if (!STATE) return;
  clearInterval(STATE.timer); STATE.ro && STATE.ro.disconnect(); try { STATE.chart && STATE.chart.remove(); } catch (e) { /* đã gỡ */ }
  STATE = null;
}

function loadLib() { // thư viện biểu đồ chỉ tải khi mở trang Chart
  if (window.LightweightCharts) return Promise.resolve();
  return new Promise((ok, no) => { const s = document.createElement('script'); s.src = `vendor/lightweight-charts.js?v=${window.TFIN_VERSION || ''}`; s.onload = ok; s.onerror = no; document.head.appendChild(s); });
}

export async function render(root, { query }) {
  dispose();
  const libP = loadLib().catch(() => null);
  document.title = 'Chart — Thủy Trần Invest';
  const foot = document.getElementById('foot-note'); if (foot) foot.textContent = '';
  const code0 = (query.get('ma') || 'FPT').toUpperCase();
  root.innerHTML = '';
  const main = h('main', { class: 'ch-page' });
  root.appendChild(main);
  const search = h('input', { class: 'ch-search', placeholder: 'Nhập mã, ví dụ: FPT, VNINDEX', value: code0, list: 'ch-codes', 'aria-label': 'Mã cổ phiếu', autocomplete: 'off' });
  const dl = h('datalist', { id: 'ch-codes' });
  const head = h('div', { class: 'ch-top' }, h('h1', {}, 'Chart'), search, dl);
  const tools = h('div', { class: 'ch-tools' });
  const legend = h('div', { class: 'ch-legend' });
  const box = h('div', { class: 'ch-box' });
  const full = h('button', { class: 'ch-full', type: 'button', title: 'Phóng to' }, '⛶');
  const msg = h('div', { class: 'ch-msg' });
  const stage = h('div', { class: 'ch-stage' }, box, legend, full, msg); // trang Chart không đặt logo TFin chìm (Khoa dặn 10/12)
  const side = h('aside', { class: 'ch-side card' });
  const note = h('p', { class: 'note ch-src' }, 'Giá, P/E, P/B: VNDirect · Khuyến nghị CTCK: Simplize · Biểu đồ: ', h('a', { href: 'https://www.tradingview.com/', target: '_blank', rel: 'noopener' }, 'TradingView Lightweight Charts'));
  main.append(head, h('div', { class: 'ch-wrap' }, h('div', { class: 'ch-main card' }, tools, stage), side), note);
  full.onclick = () => { const f = main.querySelector('.ch-main'); if (document.fullscreenElement) document.exitFullscreen(); else f.requestFullscreen && f.requestFullscreen(); };
  ['bank', 'securities', 'production'].forEach(async (s) => {
    try { const d = await getJ(`data/sectors/${s}.json?v=${window.TFIN_VERSION || ''}`); d.entities.forEach((e) => dl.appendChild(h('option', { value: e.code }, e.name))); } catch (e) { /* bỏ qua */ }
  });
  Object.keys(INDEX).forEach((k) => dl.appendChild(h('option', { value: k }, INDEX[k])));

  const go = () => { const c = search.value.trim().toUpperCase(); if (c && c !== (STATE && STATE.code)) { history.replaceState(null, '', `#/chart?ma=${c}`); open(c); } };
  search.addEventListener('change', go);
  search.addEventListener('keydown', (e) => { if (e.key === 'Enter') go(); });

  let openSeq = 0;
  async function open(code) {
    const keep = STATE ? { tf: STATE.tf, tog: STATE.tog } : (open.keep || null);
    const seq = ++openSeq; open.keep = keep; // mở mã mới khi mã cũ chưa tải xong: bỏ lượt cũ
    dispose();
    msg.textContent = 'Đang tải dữ liệu…'; msg.hidden = false; box.replaceChildren(); legend.replaceChildren(); side.replaceChildren();
    let bars;
    await libP;
    try { bars = await loadDaily(code); } catch (e) { if (seq === openSeq) msg.textContent = `Không lấy được dữ liệu giá của mã ${code}.`; return; }
    if (seq !== openSeq) return;
    dispose(); open.keep = null;
    msg.hidden = true;
    STATE = { code, bars, tf: keep ? keep.tf : 'D', tog: keep ? keep.tog : { ...TOG_DEF }, ratios: null, draw: { mode: null, pts: [], items: [], defs: [] } };
    buildTools();
    drawChart();
    buildSide();
    // P/E, P/B (tải sau, không chặn biểu đồ)
    if (INDEX[code]) loadIdxVal(code).then((v) => { if (STATE && STATE.code === code) { STATE.ival = v; setLegend(-1); STATE.fillSide && STATE.fillSide(); } }).catch(() => {});
    loadForeign(code).then((v) => { if (STATE && STATE.code === code) { STATE.fgn = v; if (STATE.tog.nn) updateLast(); else setLegend(-1); STATE.fillSide && STATE.fillSide(); } }).catch(() => {});
    if (hasVal(code)) loadRatios(code).then((r) => { if (STATE && STATE.code === code) { STATE.ratios = r; if (STATE.tog.pe || STATE.tog.pb) drawChart(); STATE.fillIdx && STATE.fillIdx(); } }).catch(() => {});
    // cập nhật trong phiên: 15 giây / lần, 9:00–15:05 giờ VN, thứ 2–6
    const S0 = STATE;
    const timer = setInterval(async () => {
      if (STATE !== S0) { clearInterval(timer); return; } // đã chuyển mã: dừng hẳn, không ghi giá mã cũ vào mã mới
      const n = new Date(Date.now() + 7 * 3600e3), m = n.getUTCHours() * 60 + n.getUTCMinutes(), wd = n.getUTCDay();
      if (wd === 0 || wd === 6 || m < 540 || m > 905 || document.hidden) return;
      try {
        const tail = { bars: S0.bars.slice(-10) }; // tải vào bản sao, chỉ ghép khi vẫn đang xem đúng mã
        if (!(await refreshTail(code, tail.bars)) || STATE !== S0) return;
        const iv = INDEX[code] && S0.ival ? await loadIdxVal(code, 3).catch(() => ({})) : null;
        const fg = S0.fgn ? await loadForeign(code, 3).catch(() => ({})) : null;
        if (STATE !== S0) return;
        const t0 = tail.bars[0].time; S0.bars.splice(S0.bars.findIndex((b) => b.time === t0), S0.bars.length, ...tail.bars);
        if (iv) Object.assign(S0.ival, iv); if (fg) Object.assign(S0.fgn, fg);
        updateLast(); buildSide(true); S0.fillSide && S0.fillSide();
      } catch (e) { /* mạng chập chờn */ }
    }, 15000);
    S0.timer = timer;
  }

  function buildTools() {
    const S = STATE;
    const btn = (label, on, fn, title) => { const b = h('button', { type: 'button', class: 'ch-t' + (on ? ' on' : ''), title: title || label }, label); b.onclick = () => fn(b); return b; };
    const tf = ['D', 'W', 'M'].map((k) => btn(k, S.tf === k, () => { S.tf = k; buildTools(); drawChart(); }, { D: 'Theo ngày', W: 'Theo tuần', M: 'Theo tháng' }[k]));
    const ind = [['ma20', 'MA20'], ['ma30', 'MA30'], ['ma50', 'MA50'], ['ma200', 'MA200'], ['rsi', 'RSI'], ['macd', 'MACD'], ['pe', 'P/E'], ['pb', 'P/B'], ['nn', 'NN']]
      .filter(([k]) => !(!hasVal(S.code) && (k === 'pe' || k === 'pb')))
      .map(([k, l]) => btn(l, S.tog[k], () => { S.tog[k] = !S.tog[k]; buildTools(); drawChart(); }, k === 'nn' ? 'Khối ngoại mua/bán ròng (tỷ đồng)' : l));
    const dr = [['trend', '╱', 'Đường xu hướng: bấm 2 điểm'], ['hline', '—', 'Đường ngang: bấm 1 điểm'], ['ruler', '📏', 'Thước đo: bấm 2 điểm']]
      .map(([k, l, t]) => btn(l, S.draw.mode === k, () => { S.draw.mode = S.draw.mode === k ? null : k; S.draw.pts = []; buildTools(); }, t));
    const clr = btn('✕', false, () => { clearDrawings(); }, 'Xoá hình vẽ');
    tools.replaceChildren(h('div', { class: 'ch-grp' }, ...tf), h('div', { class: 'ch-grp' }, ...ind), h('div', { class: 'ch-grp' }, ...dr, clr));
  }

  function clearDrawings() {
    const S = STATE; if (!S) return;
    removeItems(); S.draw.defs = []; S.draw.pts = [];
  }
  function removeItems() {
    const S = STATE; if (!S) return;
    S.draw.items.forEach((it) => { try { if (it.line) S.candle.removePriceLine(it.line); if (it.series) S.chart.removeSeries(it.series); if (it.label) it.label.remove(); } catch (e) { /* bỏ qua */ } });
    S.draw.items = [];
  }
  // hình vẽ lưu dạng định nghĩa (giờ + giá) để vẽ lại khi đổi chỉ báo / khung / có giá mới
  const snap = (t) => { const d = STATE.data, i = d.findIndex((x) => x.time >= t); return (i < 0 ? d[d.length - 1] : d[i]).time; };
  function applyDef(def) {
    const S = STATE, LW = window.LightweightCharts;
    if (def.type === 'hline') { S.draw.items.push({ line: S.candle.createPriceLine({ price: def.price, color: '#0C1F3D', lineWidth: 1, lineStyle: 0, axisLabelVisible: true, title: '' }) }); return; }
    const ta = snap(def.a.time), tb = snap(def.b.time); if (ta === tb) return;
    const s = S.chart.addSeries(LW.LineSeries, { color: def.type === 'ruler' ? '#7C3AED' : '#0C1F3D', lineWidth: 2, lineStyle: def.type === 'ruler' ? 2 : 0, priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false, pointMarkersVisible: true, autoscaleInfoProvider: () => null });
    s.setData([{ time: ta, value: def.a.price }, { time: tb, value: def.b.price }]);
    const item = { series: s };
    if (def.type === 'ruler') {
      const ia = S.data.findIndex((x) => x.time === ta), ib = S.data.findIndex((x) => x.time === tb);
      item.label = h('div', { class: 'ch-ruler' }, `${fPct(def.b.price / def.a.price - 1, 2)} · ${fP(def.b.price - def.a.price)} · ${ib - ia} ${S.tf === 'D' ? 'phiên' : S.tf === 'W' ? 'tuần' : 'tháng'}`);
      item.at = { time: tb, price: Math.max(def.a.price, def.b.price) };
      stage.appendChild(item.label);
    }
    S.draw.items.push(item);
  }
  function placeLabels() {
    const S = STATE; if (!S || !S.chart) return;
    const off = box.offsetTop, offL = box.offsetLeft;
    S.draw.items.forEach((it) => {
      if (!it.label) return;
      const x = S.chart.timeScale().timeToCoordinate(it.at.time), y = S.candle.priceToCoordinate(it.at.price);
      it.label.hidden = x == null || y == null; if (it.label.hidden) return;
      it.label.style.left = offL + x + 8 + 'px'; it.label.style.top = off + y - 22 + 'px';
    });
  }

  function drawChart() {
    const S = STATE, LW = window.LightweightCharts;
    if (!S || !LW) { msg.hidden = false; msg.textContent = 'Không tải được thư viện biểu đồ.'; return; }
    if (S.chart) { try { S.chart.remove(); } catch (e) { /* bỏ qua */ } S.chart = null; }
    S.ro && S.ro.disconnect();
    S.draw.items.forEach((it) => it.label && it.label.remove()); S.draw.items = []; S.draw.pts = [];
    box.replaceChildren();
    const data = group(S.bars, S.tf);
    S.data = data;
    const chart = LW.createChart(box, {
      autoSize: true,
      layout: { background: { type: 'solid', color: 'transparent' }, textColor: COL.text, fontFamily: 'inherit', fontSize: 11, panes: { separatorColor: '#E2E8F0' } },
      grid: { vertLines: { color: COL.grid }, horzLines: { color: COL.grid } },
      rightPriceScale: { borderColor: '#E2E8F0' },
      timeScale: { borderColor: '#E2E8F0', rightOffset: 6, barSpacing: S.tf === 'D' ? 7 : 9 },
      crosshair: { mode: 0 },
      localization: { locale: 'vi-VN', priceFormatter: (p) => (Math.abs(p) >= 1e5 ? (Math.abs(p) >= 1e6 ? nf(Math.abs(p) >= 1e7 ? 0 : 1).format(p / 1e6) + 'tr' : nf(0).format(p / 1e3) + 'k') : nf(2).format(p)) },
    });
    S.chart = chart;
    const lc = data.length > 1 && data[data.length - 1].close < data[data.length - 2].close ? COL.down : COL.up;
    const candle = chart.addSeries(LW.CandlestickSeries, { upColor: COL.up, downColor: COL.down, borderVisible: false, wickUpColor: COL.up, wickDownColor: COL.down, priceLineStyle: 1, priceLineColor: lc });
    candle.setData(data.map(({ volume, ...b }) => b));
    S.candle = candle;
    const close = data.map((b) => b.close);
    S.ma = {};
    MAS.forEach((n) => {
      const k = 'ma' + n; if (!S.tog[k]) return;
      const v = sma(close, n), s = chart.addSeries(LW.LineSeries, { color: COL[k], lineWidth: 1, priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false });
      s.setData(data.map((b, i) => (v[i] == null ? { time: b.time } : { time: b.time, value: v[i] }))); S.ma[n] = v;
    });
    // khối lượng
    let pane = 1;
    const vol = chart.addSeries(LW.HistogramSeries, { priceFormat: { type: 'custom', minMove: 1, formatter: (v) => (v >= 1e6 ? nf(v >= 1e7 ? 0 : 1).format(v / 1e6) + 'tr' : v >= 1e3 ? nf(0).format(v / 1e3) + 'k' : nf(0).format(v)) }, priceLineVisible: false, lastValueVisible: false }, pane);
    vol.setData(data.map((b, i) => ({ time: b.time, value: b.volume, color: (i && b.close < data[i - 1].close) || b.close < b.open ? 'rgba(220,38,38,.55)' : 'rgba(22,163,74,.55)' })));
    S.vol = vol;
    S.gtgd20 = sma(data.map((b) => b.volume * b.close / 1e6), 20);
    const panes = [];
    if (S.tog.rsi) {
      pane++; const r = rsi(close), s = chart.addSeries(LW.LineSeries, { color: COL.rsi, lineWidth: 1, priceLineVisible: false }, pane);
      s.setData(data.map((b, i) => (r[i] == null ? { time: b.time } : { time: b.time, value: r[i] })));
      [70, 30].forEach((y) => s.createPriceLine({ price: y, color: '#94A3B8', lineWidth: 1, lineStyle: 2, axisLabelVisible: false }));
      S.rsi = r; panes.push('rsi');
    }
    if (S.tog.macd) {
      pane++; const m = macd(close);
      const hs = chart.addSeries(LW.HistogramSeries, { priceLineVisible: false, lastValueVisible: false }, pane);
      hs.setData(data.map((b, i) => (m.h[i] == null ? { time: b.time } : { time: b.time, value: m.h[i], color: m.h[i] >= 0 ? 'rgba(22,163,74,.5)' : 'rgba(220,38,38,.5)' })));
      const a = chart.addSeries(LW.LineSeries, { color: COL.macd, lineWidth: 1, priceLineVisible: false, lastValueVisible: false }, pane);
      a.setData(data.map((b, i) => (m.m[i] == null ? { time: b.time } : { time: b.time, value: m.m[i] })));
      const sg = chart.addSeries(LW.LineSeries, { color: COL.sig, lineWidth: 1, priceLineVisible: false, lastValueVisible: false }, pane);
      sg.setData(data.map((b, i) => (m.s[i] == null ? { time: b.time } : { time: b.time, value: m.s[i] })));
      S.macd = m; panes.push('macd');
    }
    S.val = {}; S.bands = [];
    ['pe', 'pb'].forEach((k) => {
      if (!S.tog[k] || !hasVal(S.code)) return;
      pane++;
      const s = chart.addSeries(LW.LineSeries, { color: COL[k], lineWidth: 1.5, priceLineVisible: false, priceFormat: { type: 'price', precision: 2, minMove: 0.01 } }, pane);
      if (!S.ratios) { s.setData([]); panes.push(k); return; }
      const src = S.ratios[k]; let last = null;
      const pts = data.map((b) => { // tuần/tháng: lấy giá trị ngày cuối kỳ có số
        const v = src[b.time]; if (v != null) last = v; else if (S.tf !== 'D') { /* giữ last */ } else last = null;
        return v != null ? { time: b.time, value: v } : (S.tf !== 'D' && last != null ? { time: b.time, value: last } : { time: b.time });
      });
      s.setData(pts);
      // đường định giá: trung bình ± 1 và ± 2 độ lệch chuẩn của ĐOẠN ĐANG XEM (kéo/zoom thì tính lại), trục co theo đường P/E, P/B
      const lines = [['TB', 0, '#475569'], ['+1σ', 2, '#94A3B8'], ['−1σ', 2, '#94A3B8'], ['+2σ', 1, '#DC2626'], ['−2σ', 1, '#16A34A']].map(([t, st, c]) => s.createPriceLine({ price: 0, color: c, lineWidth: 1, lineStyle: st, axisLabelVisible: true, title: t, lineVisible: false }));
      const B = { pts, lines, s, cap: k === 'pe' ? 200 : 50, lo: null, hi: null };
      B.asp = (orig) => { const r = orig(); if (!r || B.lo == null) return r; return { priceRange: { minValue: Math.min(r.priceRange.minValue, B.lo), maxValue: Math.max(r.priceRange.maxValue, B.hi) } }; };
      s.applyOptions({ autoscaleInfoProvider: B.asp });
      S.bands = S.bands || []; S.bands.push(B);
      S.val[k] = src; panes.push(k);
    });
    S.nn = null;
    if (S.tog.nn) { // khối ngoại mua/bán ròng, tỷ đồng
      pane++; const nv = bucket(S.fgn, data, 'n');
      const s = chart.addSeries(LW.HistogramSeries, { priceLineVisible: false, lastValueVisible: false, priceFormat: { type: 'custom', minMove: 0.01, formatter: (v) => nf(Math.abs(v) >= 100 ? 0 : 1).format(v) } }, pane);
      s.setData(data.map((b, i) => (nv[i] == null ? { time: b.time } : { time: b.time, value: nv[i], color: nv[i] >= 0 ? 'rgba(22,163,74,.6)' : 'rgba(220,38,38,.6)' })));
      S.nn = nv; panes.push('nn');
    }
    const ps = chart.panes();
    ps[0].setStretchFactor(5); if (ps[1]) ps[1].setStretchFactor(1.4);
    for (let i = 2; i < ps.length; i++) ps[i].setStretchFactor(['pe', 'pb'].includes(panes[i - 2]) ? 2 : 1.4);
    S.sizeBox = () => { // khung nến cao theo màn hình (màn lớn thì to hơn)
      const mainH = Math.min(900, Math.max(380, window.innerHeight - 400));
      box.style.height = (mainH + 120 + panes.reduce((x, p) => x + (p === 'pe' || p === 'pb' ? 150 : 110), 0)) + 'px';
      const ps2 = chart.panes(); if (ps2[1]) ps2[0].setStretchFactor(mainH / 120 * ps2[1].getStretchFactor());
    };
    S.sizeBox();
    const n = data.length, show = S.tf === 'D' ? 130 : S.tf === 'W' ? 104 : 72;
    chart.timeScale().setVisibleLogicalRange({ from: Math.max(0, n - show), to: n + 4 });
    S.panes = panes;
    const upd = () => (S.bands || []).forEach((B) => {
      const r = chart.timeScale().getVisibleLogicalRange(); if (!r) return;
      const v = B.pts.slice(Math.max(0, Math.floor(r.from)), Math.ceil(r.to) + 1).map((p) => p.value).filter((x) => x != null && x > 0 && x < B.cap);
      if (v.length < 10) { B.lines.forEach((l) => l.applyOptions({ lineVisible: false, axisLabelVisible: false })); return; }
      const mu = v.reduce((x, y) => x + y, 0) / v.length, sd = Math.sqrt(v.reduce((x, y) => x + (y - mu) ** 2, 0) / v.length);
      const ch = B.lo == null || Math.abs(B.lo - (mu - 2 * sd)) > 1e-9 || Math.abs(B.hi - (mu + 2 * sd)) > 1e-9;
      B.lo = mu - 2 * sd; B.hi = mu + 2 * sd;
      [mu, mu + sd, mu - sd, mu + 2 * sd, mu - 2 * sd].forEach((pr, i) => B.lines[i].applyOptions({ price: pr, lineVisible: true, axisLabelVisible: true }));
      if (ch) { B.s.applyOptions({ autoscaleInfoProvider: B.asp }); B.s.priceScale().applyOptions({ autoScale: true }); } // co lại trục để luôn thấy đủ ±2σ
    });
    chart.timeScale().subscribeVisibleLogicalRangeChange(() => requestAnimationFrame(upd)); requestAnimationFrame(upd);
    chart.subscribeCrosshairMove((p) => setLegend(p && p.time ? data.findIndex((b) => b.time === p.time) : -1));
    chart.subscribeClick(onClick);
    (S.draw.defs || []).forEach(applyDef);
    chart.timeScale().subscribeVisibleLogicalRangeChange(() => requestAnimationFrame(placeLabels));
    S.ro = new ResizeObserver(() => requestAnimationFrame(placeLabels)); S.ro.observe(box);
    requestAnimationFrame(placeLabels);
    setLegend(-1);
  }

  function updateLast() { // vẽ lại khi có giá trong phiên (giữ khung nhìn)
    const S = STATE; if (!S || !S.chart) return;
    const r = S.chart.timeScale().getVisibleLogicalRange();
    drawChart();
    if (r) S.chart.timeScale().setVisibleLogicalRange(r);
  }

  function setLegend(i) {
    const S = STATE; if (!S || !S.data) return;
    const d = S.data, k = i < 0 ? d.length - 1 : i, b = d[k], p = d[k - 1];
    const ch = p ? b.close / p.close - 1 : null;
    const it = (lab, val, cls) => h('span', { class: 'ch-li' + (cls ? ' ' + cls : '') }, lab ? lab + ' ' : '', h('b', {}, val));
    const row1 = h('div', {}, it('', dmy(b.time)), it('Mở', fP(b.open)), it('Cao', fP(b.high)), it('Thấp', fP(b.low)), it('Đóng', `${fP(b.close)} (${fPct(ch, 2)})`, tone(ch)),
      ...MAS.filter((n) => S.ma[n]).map((n) => h('span', { class: 'ch-li', style: `color:${COL['ma' + n]}` }, `MA${n} `, h('b', {}, fP(S.ma[n][k])))));
    const g = b.volume * b.close / 1e6, g20 = S.gtgd20[k];
    const ix = !!INDEX[S.code];
    let G = g, G20 = g20, GA = null;
    if (ix) { // chỉ số: GTGD lấy từ VNDirect (khớp lệnh), không tính KL × điểm
      const sumv = (j, f) => { if (!S.ival) return null; const lo = j > 0 ? d[j - 1].time : ''; let t = 0, n = 0; Object.keys(S.ival).forEach((dt) => { if (dt > lo && dt <= d[j].time && S.ival[dt][f] != null) { t += S.ival[dt][f]; n++; } }); return n ? t / 1e9 : null; };
      G = sumv(k, 'nm'); GA = sumv(k, 'all');
      const arr = []; for (let j = Math.max(0, k - 19); j <= k; j++) { const v = sumv(j, 'nm'); if (v != null) arr.push(v); } G20 = arr.length ? arr.reduce((x, y) => x + y, 0) / arr.length : null;
    }
    const row2 = h('div', { class: 'ch-l2' }, it('KL', fN(b.volume)), it(ix ? 'GTGD khớp lệnh' : 'GTGD', fTy(G)), ix && GA != null ? it('Cả phiên (gồm thỏa thuận)', fTy(GA)) : null, it(`GTGD TB 20 ${S.tf === 'D' ? 'phiên' : 'kỳ'}`, fTy(G20)), G != null && G20 ? it('', `${nf(0).format(G / G20 * 100)}% TB20`) : null,
      S.nn ? h('span', { class: 'ch-li ' + tone(S.nn[k]) }, 'NN ròng ', h('b', {}, fTy(S.nn[k]))) : null,
      S.rsi ? h('span', { class: 'ch-li', style: `color:${COL.rsi}` }, 'RSI14 ', h('b', {}, fP(S.rsi[k]))) : null,
      S.macd ? h('span', { class: 'ch-li', style: `color:${COL.macd}` }, 'MACD ', h('b', {}, fP(S.macd.m[k])), ' / ', h('b', { style: `color:${COL.sig}` }, fP(S.macd.s[k]))) : null,
      ...['pe', 'pb'].filter((x) => S.val[x]).map((x) => { let v = null; for (let j = k; j >= 0 && v == null; j--) v = S.val[x][d[j].time]; return h('span', { class: 'ch-li', style: `color:${COL[x]}` }, x === 'pe' ? 'P/E ' : 'P/B ', h('b', {}, fP(v))); }));
    legend.replaceChildren(row1, row2);
  }

  function onClick(p) {
    const S = STATE; if (!S || !S.draw.mode || !p || !p.point) return;
    const li = p.logical != null ? Math.round(p.logical) : null, bar = li != null ? S.data[Math.min(Math.max(li, 0), S.data.length - 1)] : null;
    const time = p.time || (bar && bar.time); if (!time) return;
    const price = S.candle.coordinateToPrice(p.point.y); if (price == null) return;
    const mode = S.draw.mode;
    S.draw.defs = S.draw.defs || [];
    if (mode === 'hline') { const def = { type: 'hline', price }; S.draw.defs.push(def); applyDef(def); S.draw.mode = null; buildTools(); return; }
    S.draw.pts.push({ time, price });
    if (S.draw.pts.length < 2) return;
    let [a, b] = S.draw.pts; if (a.time > b.time) [a, b] = [b, a];
    S.draw.pts = [];
    if (a.time === b.time) return;
    const def = { type: mode, a, b }; S.draw.defs.push(def); applyDef(def); placeLabels();
    S.draw.mode = null; buildTools();
  }

  async function buildSide(onlyQuote) {
    const S = STATE; if (!S) return; const code = S.code, d = S.bars, b = d[d.length - 1], p = d[d.length - 2];
    const ch = p ? b.close / p.close - 1 : null, v20 = d.slice(-21, -1).reduce((x, y) => x + y.volume, 0) / Math.min(20, Math.max(1, d.length - 1));
    const quote = h('div', { class: 'ch-q' },
      h('div', { class: 'ch-px ' + tone(ch) }, fP(b.close), h('small', {}, ` ${p ? (ch >= 0 ? '+' : '') + fP(b.close - p.close) : ''} (${fPct(ch)})`)),
      h('div', { class: 'muted' }, dmy(b.time)),
      h('div', {}, 'KL ', h('b', {}, fN(b.volume)), v20 ? h('span', { class: 'muted' }, ` (${nf(0).format(b.volume / v20 * 100)}% TB20)`) : null));
    if (onlyQuote && S.side) { S.side.quote.replaceWith(quote); S.side.quote = quote; return; }
    const logo = h('img', { class: 'ch-logo', alt: '' }); logo.onerror = () => logo.remove(); logo.onload = () => { if (logo.naturalWidth < 20) logo.remove(); };
    if (!INDEX[code]) logo.src = LOGO(code);
    const nm = h('div', { class: 'ch-nm' }, INDEX[code] || ''), fl = h('span', { class: 'ch-fl' }, INDEX[code] ? '' : '');
    const top = h('div', { class: 'ch-id' }, logo, h('div', {}, h('div', { class: 'ch-code' }, code, fl), nm));
    const tabs = h('div', { class: 'ch-tabs' }), body = h('div', { class: 'ch-body' });
    side.replaceChildren(top, quote, tabs, body);
    S.side = { quote };
    const fgnBox = h('div', {});
    const kv = (rows) => h('table', { class: 'ch-kv' }, ...rows.map(([a, v, c]) => h('tr', {}, h('td', {}, a), h('td', { class: c || '' }, v))));
    const fillFgn = () => { // khối ngoại phiên gần nhất: 3 ô mua / bán / ròng (KL + giá trị), room còn lại, cột mua ròng 10 phiên
      const F = S.fgn; if (!F) return; let ks = Object.keys(F).sort(); if (!ks.length) return;
      while (ks.length > 1 && !F[ks[ks.length - 1]].b && !F[ks[ks.length - 1]].s) ks = ks.slice(0, -1); // đầu phiên chưa có giao dịch NN: hiện phiên trước
      const L = F[ks[ks.length - 1]], nn = L.n / 1e9, nv = L.nv != null ? L.nv : (L.bv || 0) - (L.sv || 0);
      const box = (lab, vol, val, cls) => h('div', { class: 'nn-box' }, h('div', { class: 'nn-lab' }, lab), h('div', { class: 'nn-vol ' + cls }, fN(vol)), h('div', { class: 'nn-val' }, fTy(val)));
      const sh = S.shares;
      const room = !INDEX[code] && L.cr != null && L.tr > 0 ? h('div', { class: 'nn-room' }, h('span', {}, 'Room NN còn'), h('span', {}, sh > 0 ? h('b', {}, nf(1).format(L.cr / sh * 100) + '%') : null, h('span', { class: 'muted' }, ' ' + fN(L.cr)))) : null;
      fgnBox.replaceChildren(h('h4', { class: 'nn-hd' }, 'KHỐI NGOẠI', h('span', { class: 'muted' }, ' · ' + dmy(ks[ks.length - 1]))),
        h('div', { class: 'nn-grid' }, box('NN mua', L.bv, L.b / 1e9, 'up'), box('NN bán', L.sv, L.s / 1e9, 'down'), box('Ròng', nv, Math.abs(nn), tone(nn))),
        ...(room ? [room] : []), fgnBars(ks.slice(-10).map((k) => [k, (F[k].n || 0) / 1e9])));
    };
    if (INDEX[code]) {
      const gdBox = h('div', {}), valBox = h('div', {});
      body.append(gdBox, fgnBox, valBox);
      const fillGd = () => { // GTGD chỉ số: khớp lệnh, thỏa thuận, cả phiên, TB 20 phiên (khớp lệnh)
        const V = S.ival; if (!V) return; const ks = Object.keys(V).sort(); if (!ks.length) return;
        const L = V[ks[ks.length - 1]], l20 = ks.slice(-20).map((k) => V[k].nm).filter((x) => x != null), t20 = l20.length ? l20.reduce((x, y) => x + y, 0) / l20.length / 1e9 : null;
        const pt = L.pt != null ? L.pt : (L.all != null && L.nm != null ? L.all - L.nm : null);
        gdBox.replaceChildren(h('h4', {}, `Giá trị giao dịch · ${dmy(ks[ks.length - 1])}`), kv([
          ['Khớp lệnh', fTy(L.nm / 1e9)], ['Thỏa thuận', fTy(pt == null ? null : pt / 1e9)], ['Cả phiên', fTy(L.all / 1e9)],
          ['TB 20 phiên (khớp lệnh)', fTy(t20)], ['So với TB20', t20 && L.nm != null ? nf(0).format(L.nm / 1e9 / t20 * 100) + '%' : '–']]));
      };
      if (!IDX_VAL[code]) valBox.appendChild(h('p', { class: 'muted' }, 'Chỉ số thị trường — chưa có số P/E, P/B.'));
      else {
        const t = h('table', { class: 'ch-kv' }); valBox.append(h('h4', {}, 'Định giá chỉ số'), t, h('p', { class: 'note' }, code === 'VNINDEX' ? 'P/E, P/B của VN-Index lấy theo rổ VNAllShare (toàn bộ cổ phiếu HOSE đủ chuẩn) — nguồn VNDirect.' : 'Nguồn VNDirect.'));
        S.fillIdx = () => { const R = S.ratios; if (!R) return; const last = (o) => { const k = Object.keys(o).sort().pop(); return k ? [o[k], k] : [null, '']; };
          const [pe, d1] = last(R.pe), [pb] = last(R.pb); t.replaceChildren(...[['P/E', pe], ['P/B', pb]].map(([a, v]) => h('tr', {}, h('td', {}, a), h('td', {}, v == null ? '–' : nf(2).format(v)))), h('tr', {}, h('td', {}, 'Ngày số liệu'), h('td', {}, d1 ? dmy(d1) : '–'))); };
        S.fillIdx();
      }
      S.fillSide = () => { fillGd(); fillFgn(); }; S.fillSide(); return;
    }
    S.fillSide = fillFgn;
    const TABS = [['tq', 'Tổng quan'], ['kn', 'CTCK khuyến nghị']]; let cur = 'tq';
    const showTab = () => { tabs.replaceChildren(...TABS.map(([k, l]) => { const t = h('button', { type: 'button', class: 'ch-tab' + (k === cur ? ' on' : '') }, l); t.onclick = () => { cur = k; showTab(); }; return t; })); body.replaceChildren(k_body[cur]); };
    const k_body = { tq: h('div', {}, fgnBox, h('p', { class: 'muted' }, 'Đang tải…')), kn: h('div', {}, h('p', { class: 'muted' }, 'Đang tải…')) };
    showTab(); fillFgn();
    // tên, sàn
    loadStock(code).then((st) => { if (!st || STATE !== S) return; fl.textContent = ' ' + (st.floor || ''); if (!nm.textContent) nm.textContent = st.companyName || ''; }).catch(() => {});
    // tổng quan
    // chỉ số VNDirect hiện ngay; % DT, LN quý (từ số liệu TFin, tải nặng hơn) thêm vào sau
    loadLatest(code).catch(() => ({})).then((L) => {
      if (STATE !== S) return;
      const g20 = d.slice(-20).reduce((x, y) => x + y.volume * y.close / 1e6, 0) / Math.min(20, d.length);
      if (L['51004'] > 0) { S.shares = L['51004']; fillFgn(); }
      const roe = L['51006'] > 0 && L['51012'] ? L['51012'] / L['51006'] : null;
      const rows = [
        ['Vốn hóa', L['51003'] ? nf(1).format(L['51003'] / 1e12) + ' nghìn tỷ' : '–'],
        ['CP lưu hành', L['51004'] ? nf(1).format(L['51004'] / 1e6) + ' tr CP' : '–'],
        ['TB GTGD 20 phiên', fTy(g20)],
        ['P/E', L['51006'] ? nf(1).format(L['51006']) : '–'],
        ['P/B', L['51012'] ? nf(1).format(L['51012']) : '–'],
        ['ROE (4 quý)', roe != null ? nf(1).format(roe * 100) + '%' : '–'],
        ['Cao / thấp 52 tuần', L['51001'] ? `${fP(L['51001'] / 1000)} / ${fP(L['51002'] / 1000)}` : '–'],
      ];
      const tb = h('table', { class: 'ch-kv' }, ...rows.map(([a, v]) => h('tr', {}, h('td', {}, a), (v instanceof HTMLElement ? v : h('td', {}, v)))));
      k_body.tq = h('div', {}, fgnBox, h('h4', {}, 'Chỉ số cơ bản'), tb);
      if (cur === 'tq') body.replaceChildren(k_body.tq);
      tfinGrowth(code).catch(() => null).then((G) => {
        if (STATE !== S || !G) return;
        if (G.name) nm.textContent = G.name;
        [[`+/- ${G.la} ${G.q} (YoY)`, G.dt], [`+/- ${G.lb} ${G.q} (YoY)`, G.ln]].forEach(([a, v]) => tb.appendChild(h('tr', {}, h('td', {}, a), h('td', { class: tone(v) }, fPct(v)))));
      });
    });
    // khuyến nghị CTCK
    loadReco(code).then((R) => {
      if (STATE !== S) return;
      const cls = (r) => { const t = (r || '').toUpperCase(); if (/MUA|KHẢ QUAN|TĂNG TỶ TRỌNG|OUTPERFORM|BUY|ADD/.test(t) && !/KÉM/.test(t)) return 'buy'; if (/BÁN|GIẢM|KÉM|SELL|UNDERPERFORM/.test(t)) return 'sell'; if (/TRUNG LẬP|NẮM GIỮ|THEO DÕI|HOLD|NEUTRAL/.test(t)) return 'hold'; return null; };
      const pd = (s) => s.split('/').reverse().join('-');
      const yr = new Date(Date.now() - 365 * 86400e3).toISOString().slice(0, 10);
      const L = R.filter((r) => r.targetPrice && cls(r.recommend)).map((r) => ({ ...r, d: pd(r.issueDate), c: cls(r.recommend) })).sort((a, b) => (a.d < b.d ? 1 : -1));
      const y = L.filter((r) => r.d >= yr), last5 = L.slice(0, 5), px = b.close * 1000;
      if (!L.length) { k_body.kn = h('p', { class: 'muted' }, 'Chưa có báo cáo khuyến nghị có giá mục tiêu.'); if (cur === 'kn') body.replaceChildren(k_body.kn); return; }
      const avg = last5.reduce((x, r) => x + r.targetPrice, 0) / last5.length, up = avg / px - 1;
      const cnt = { buy: 0, hold: 0, sell: 0 }; y.forEach((r) => cnt[r.c]++); const tot = y.length || 1;
      const bar = h('div', { class: 'ch-cbar' }, ...['buy', 'hold', 'sell'].map((k) => h('span', { class: 'c-' + k, style: `width:${cnt[k] / tot * 100}%` })));
      const lab = { buy: 'MUA', hold: 'TRUNG LẬP', sell: 'BÁN' };
      const tbl = h('table', { class: 'ch-rec' }, h('tr', {}, h('th', {}, 'CTCK · ngày'), h('th', {}, 'Khuyến nghị'), h('th', {}, 'Giá MT'), h('th', {}, 'Upside')),
        ...L.slice(0, 12).map((r) => { const u = r.targetPrice / px - 1; return h('tr', {},
          h('td', {}, h('a', { href: r.attachedLink, target: '_blank', rel: 'noopener', title: r.title }, r.source, ' ↗'), h('div', { class: 'muted' }, r.issueDate)),
          h('td', {}, h('span', { class: 'rb rb-' + r.c }, r.recommend || lab[r.c])), h('td', {}, fP(r.targetPrice / 1000)), h('td', { class: tone(u) }, fPct(u))); }));
      k_body.kn = h('div', {},
        h('div', { class: 'ch-tp' }, h('div', {}, 'Giá mục tiêu ', h('b', {}, fP(avg / 1000)), h('span', { class: tone(up) }, ' ' + fPct(up, 0))),
          h('div', { class: 'muted' }, `Trung bình ${last5.length} báo cáo gần nhất · giá hiện tại ${fP(b.close)}`), bar,
          h('div', { class: 'ch-cnt' }, h('span', {}, h('b', {}, cnt.buy), ' mua'), h('span', {}, h('b', {}, cnt.hold), ' trung lập'), h('span', {}, h('b', {}, cnt.sell), ' bán')),
          h('div', { class: 'muted' }, `${y.length} báo cáo / 12 tháng`)),
        tbl, h('p', { class: 'note' }, 'Upside so với giá hiện tại · bấm ↗ để mở báo cáo gốc · nguồn Simplize'));
      if (cur === 'kn') body.replaceChildren(k_body.kn);
    }).catch(() => { k_body.kn = h('p', { class: 'muted' }, 'Không tải được dữ liệu khuyến nghị.'); if (cur === 'kn') body.replaceChildren(k_body.kn); });
  }

  open(code0);
}
