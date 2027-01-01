// VĨ MÔ: số liệu vĩ mô Việt Nam lấy trực tiếp từ WiChart mỗi lần mở trang; danh sách chỉ số ở content/macro.json
import { el, getJSON } from '../lib/dom.js?v=202701011424';
import { dropCharts, brushZoom } from '../lib/charts.js?v=202701011424';
import { xlDraw } from '../lib/xlchart.js?v=202701011424';

const API = 'https://api.wichart.vn/vietnambiz/vi-mo?name=';
const cache = {};

// B208 (Khoa 01/01/2027): nguồn lỗi/chặn → dùng số liệu gốc đã lưu trong repo (data/snapshot/FILE.json), ghi rõ "bản lưu ngày …"
const SNAP = {};
function rawOf(url, file, code) {
  return fetch(url).then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); }).catch((err) => {
    SNAP[file] = SNAP[file] || getJSON(`data/snapshot/${file}.json`);
    return SNAP[file].then((s) => { const it = s.items && s.items[code]; if (!it) throw err;
      const d = new Date(s.savedAt), up = `bản lưu ${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()} (nguồn đang lỗi)`;
      return { ...it.raw, timeUpdate: up, __snap: up }; });
  });
}
const h = (tag, attrs, ...kids) => { const e = el(tag, attrs); kids.forEach((k) => e.append(k)); return e; };
const nfd = (d) => new Intl.NumberFormat('vi-VN', { minimumFractionDigits: d, maximumFractionDigits: d });
const vn = (t) => new Date(t + 7 * 3600e3); // mốc thời gian của nguồn = 0h giờ Việt Nam
const RANGES = [['1N', 1], ['3N', 3], ['5N', 5], ['10N', 10], ['Tất cả', 99]];

// kỳ số liệu: ngày / tháng / quý / năm (theo khoảng cách giữa các điểm)
function freqOf(data) {
  const g = []; for (let i = Math.max(1, data.length - 12); i < data.length; i++) g.push((data[i][0] - data[i - 1][0]) / 864e5);
  g.sort((a, b) => a - b); const m = g[Math.floor(g.length / 2)] || 30;
  return m < 15 ? 'D' : m < 45 ? 'M' : m < 200 ? 'Q' : 'Y';
}
function per(t, f) {
  const d = vn(t), y = d.getUTCFullYear(), mo = d.getUTCMonth() + 1;
  if (f === 'D') return `${String(d.getUTCDate()).padStart(2, '0')}/${String(mo).padStart(2, '0')}/${y}`;
  if (f === 'M') return `T${mo}/${y}`;
  if (f === 'Q') return `Q${Math.ceil(mo / 3)}/${y}`;
  return String(y);
}

// B172 (Khoa 21/12): chỉ số tự tính từ 2 chỉ số WiChart — Tín dụng / GDP = dư nợ tín dụng cuối quý / GDP danh nghĩa 4 quý gần nhất
async function derive(it) {
  const [td, gdp] = await Promise.all([load({ code: 'td', scale: 1000 }), load({ code: 'gdp', scale: 1000 })]);
  const ym = (t) => { const d = vn(t); return d.getUTCFullYear() * 12 + d.getUTCMonth(); };
  const C = new Map(td.series[0].data.map(([t, v]) => [ym(t), v])), G = gdp.series[0].data; // GDP giá hiện hành theo quý
  const ratio = [];
  G.forEach(([t], i) => { if (i < 3) return; const y4 = G[i][1] + G[i - 1][1] + G[i - 2][1] + G[i - 3][1], c = C.get(ym(t)); if (c != null) ratio.push([t, c / y4]);
  });
  // cột: quy mô dư nợ tín dụng và GDP danh nghĩa 4 quý (nghìn tỷ đồng); đường: Tín dụng / GDP (trục phải)
  const cs = ratio.map(([t]) => [t, C.get(ym(t))]), gs = ratio.map(([t]) => { const i = G.findIndex((p) => p[0] === t); return [t, G[i][1] + G[i - 1][1] + G[i - 2][1] + G[i - 3][1]]; });
  // theo năm: dư nợ cuối năm / GDP cả năm (chỉ năm đủ 4 quý)
  // năm chưa đủ 4 quý (vd. 2026 đến Q3): thêm 1 cột tạm = dư nợ cuối quý gần nhất / GDP 4 quý gần nhất (cùng cách tính, không chia cho GDP 3 quý)
  const yr = ratio.filter(([t], i) => vn(t).getUTCMonth() === 11 || i === ratio.length - 1), lab = {}, lt = ratio[ratio.length - 1][0];
  if (vn(lt).getUTCMonth() !== 11) lab[lt] = `${vn(lt).getUTCMonth() + 1}T/${vn(lt).getUTCFullYear()}`;
  const yc = yr.map(([t]) => [t, C.get(ym(t))]), yg = yr.map(([t, r]) => [t, C.get(ym(t)) / r]);
  return { updated: gdp.updated, series: [{ name: 'Dư nợ tín dụng', kind: 'bar', unit: 'nghìn tỷ đồng', data: cs }, { name: 'GDP danh nghĩa 4 quý', kind: 'bar', unit: 'nghìn tỷ đồng', data: gs },
    { name: 'Tín dụng / GDP', kind: 'line', unit: '%', data: ratio }],
    seriesY: [{ name: 'Dư nợ tín dụng cuối năm', kind: 'bar', unit: 'nghìn tỷ đồng', data: yc }, { name: 'GDP danh nghĩa cả năm (năm chưa hết: 4 quý gần nhất)', kind: 'bar', unit: 'nghìn tỷ đồng', data: yg },
      { name: 'Tín dụng / GDP', kind: 'line', unit: '%', data: yr }], labY: lab };
}
async function load(it) {
  if (it.derive && !cache[it.code]) cache[it.code] = derive(it);
  if (!cache[it.code]) {
    cache[it.code] = rawOf(API + it.code, 'vi_mo', it.code).then((j) => {
      const series = ((j.chart || {}).series || []).map((s, i) => {
        const pct = s.unit === '%';
        // % của nguồn: phần lớn là số thập phân (0,1 = 10%); vài chỉ số (CPI, lãi suất, thất nghiệp) đã là % -> đổi về thập phân
        const k = pct ? (it.pct ? 100 : 1) : (it.scale || 1);
        const data = (s.data || []).filter((p) => p[1] != null).map((p) => [p[0], p[1] / k]).sort((a, b) => a[0] - b[0]);
        return { name: (it.series && it.series[i]) || s.name, kind: s.type === 'bar' ? 'bar' : 'line', unit: pct ? '%' : (it.unit || s.unit), data };
      }).filter((s) => s.data.length);
      return { updated: j.timeUpdate, series };
    });
  }
  return cache[it.code];
}
const fmtV = (v, u) => (v == null ? '–' : u === '%' ? nfd(2).format(v * 100) + '%' : nfd(Math.abs(v) < 100 ? 2 : 0).format(v));

export async function render(root, { query }) {
  document.title = 'Vĩ mô — Thủy Trần Invest';
  document.getElementById('foot-note').textContent = '';
  const K = await getJSON(`content/macro.json?t=${Math.floor(Date.now() / 60000)}`);
  root.innerHTML = '<main><div class="page-h"><div><h1></h1><p></p></div></div><div id="vm-groups"></div>'
    + '<div id="vm-detail"></div><p class="note cm-src"></p></main>';
  root.querySelector('h1').textContent = K.title;
  root.querySelector('.page-h p').textContent = K.intro;
  root.querySelector('.cm-src').textContent = K.source;
  const all = K.groups.flatMap((g) => g.items);
  let sel = all.some((x) => x.code === query.get('ma')) ? query.get('ma') : all[0].code, years = null, byYear = false, zoom = null; // zoom: [từ, đến] khi kéo chuột chọn 1 đoạn
  // B183 (Khoa 23/12): bỏ lưới ô số liệu — chọn chỉ số bằng ô sổ xuống, mới vào chỉ hiện chart đầu tiên; thứ tự theo content/macro.json (admin › Vĩ mô & Hàng hóa)
  const box = root.querySelector('#vm-groups'), pick = h('select', { 'aria-label': 'Chọn chỉ số vĩ mô', class: 'cm-select' });
  K.groups.forEach((g) => {
    const opts = g.items.map((it) => { const o = h('option', { value: it.code }, it.name); if (it.code === sel) o.selected = true; return o; });
    if (g.name && K.groups.length > 1) pick.append(h('optgroup', { label: g.name }, ...opts)); else pick.append(...opts);
  });
  pick.onchange = () => { sel = pick.value; years = null; byYear = false; zoom = null; detail(); history.replaceState(null, '', `#/vi-mo?ma=${sel}`); };
  box.append(h('div', { class: 'cm-pick' }, h('span', { class: 'flabel' }, 'Chỉ số'), pick));
  async function detail() {
    const it = all.find((x) => x.code === sel) || all[0];
    const dv = root.querySelector('#vm-detail');
    dropCharts('vm-');
    dv.replaceChildren();
    const grid = h('div', {});
    let d;
    try { d = await load(it); } catch { dv.append(h('div', { class: 'card empty' }, 'Chưa lấy được dữ liệu từ nguồn, anh chị thử tải lại trang sau.')); return; }
    if (it.code !== sel) return; // đã chọn chỉ số khác trong lúc tải
    if (d.seriesY && byYear) d = { ...d, series: d.seriesY, lab: d.labY }; // B172: chỉ số có bản theo năm
    const main = d.series[it.main ?? 0] || d.series[0], f = freqOf(main.data);
    if (years == null) years = f === 'D' ? 1 : f === 'Y' ? 99 : 5;
    const seg = h('div', { class: 'seg' }, ...RANGES.map(([l, y]) => {
      const b = h('button', { type: 'button', 'aria-pressed': String(!zoom && y === years) }, l);
      b.onclick = () => { years = y; zoom = null; detail(); }; return b;
    }));
    const fq = !d.seriesY && !byYear ? null : h('div', { class: 'seg' }, ...[['Theo quý', false], ['Theo năm', true]].map(([l, v]) => {
      const b = h('button', { type: 'button', 'aria-pressed': String(v === byYear) }, l); b.onclick = () => { byYear = v; years = null; zoom = null; detail(); }; return b; }));
    const rs = h('button', { type: 'button', class: 'btn ghost zoom-reset' }, '↺ Xem lại toàn bộ'); rs.onclick = () => { zoom = null; detail(); };
    dv.append(h('div', { class: 'filters' }, ...(fq ? [h('span', { class: 'flabel' }, 'Kỳ'), fq] : []), h('span', { class: 'flabel' }, 'Khoảng'), seg,
      zoom ? rs : h('span', { class: 'zoom-hint' }, 'Mẹo: kéo chuột ngang trên biểu đồ để phóng to 1 đoạn')), grid);
    const end = Math.max(...d.series.map((s) => s.data[s.data.length - 1][0])), from = end - years * 366 * 864e5;
    const times = [...new Set(d.series.flatMap((s) => s.data.map((p) => p[0])).filter((t) => (zoom ? t >= zoom[0] && t <= zoom[1] : t >= from)))].sort((a, b) => a - b);
    const labels = times.map((t) => (d.lab && d.lab[t]) || per(t, f));
    const u0 = (d.series.find((s) => s.kind === 'bar') || d.series[0]).unit;
    const byKind = (kind) => d.series.filter((s) => s.kind === kind);
    const mk = (ss) => ss.map((s) => { const m = new Map(s.data.map((p) => [p[0], p[1]])); return { name: s.name, unit: s.unit, data: times.map((t) => m.get(t) ?? null) }; });
    const parts = [];
    if (byKind('bar').length) parts.push({ kind: 'bar', grouping: 'standard', sec: false, series: mk(byKind('bar')) });
    const ln = byKind('line'), same = ln.filter((s) => s.unit === u0 && !s.sec), diff = ln.filter((s) => s.unit !== u0 || s.sec); // sec: đường riêng trục phải (vd. tăng trưởng cạnh Tín dụng/GDP)
    if (same.length) parts.push({ kind: 'line', grouping: 'standard', sec: false, series: mk(same) });
    if (diff.length) parts.push({ kind: 'line', grouping: 'standard', sec: true, series: mk(diff) });
    const units = [...new Set(d.series.map((s) => s.unit))].map((u) => (u === '%' ? '%' : u));
    const sub = `${units.join(' · ')} · cập nhật ${String(d.updated || '').replace(/^Ngày\s*/, '')}`;
    const sub2 = it.note ? `${sub} · ${it.note}` : sub; // B172: ghi chú cách tính (content/macro.json)
    xlDraw(grid, 'vm-chart', { title: it.name, sub: sub2, labels, parts, tall: true, fit: parts.every((p) => p.kind === 'line') }); // B185: toàn đường (tỷ giá, lãi suất…) thì không ép trục từ 0
    brushZoom('vm-chart', (i0, i1) => { zoom = [times[i0], times[i1]]; detail(); }); // B184
  }
  detail();
}
