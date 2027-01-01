// HÀNG HÓA: giá lấy trực tiếp từ WiChart mỗi lần mở trang; danh sách mặt hàng ở content/commodities.json
import { el, getJSON } from '../lib/dom.js?v=202701011458';
import { C, draw, chartCard, lineDs, xCat, legendItem, dropCharts, brushZoom } from '../lib/charts.js?v=202701011458';
import { PAL } from '../lib/xlchart.js?v=202701011458';

const API = 'https://api.wichart.vn/vietnambiz/vi-mo?key=hanghoa&name=';
const cache = {}; // giữ dữ liệu trong phiên, chuyển trang không tải lại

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
const num = (v) => (v == null ? '–' : nfd(Math.abs(v) < 100 ? 2 : 0).format(v));
const dmy = (t) => { const d = new Date(t + 7 * 3600e3); return `${String(d.getUTCDate()).padStart(2, '0')}/${String(d.getUTCMonth() + 1).padStart(2, '0')}/${d.getUTCFullYear()}`; };
const RANGES = [['3T', 92], ['6T', 183], ['1N', 366], ['Tất cả', 1e9]];

const INV = 'https://api.investing.com/api/financialdata/'; // mặt hàng có "inv": giá đóng cửa ngày từ Investing (vd. Baltic Dry Index)
async function load(item) {
  if (!cache[item.code] && item.inv) {
    cache[item.code] = rawOf(`${INV}${item.inv}/historical/chart/?period=MAX&interval=P1D&pointscount=120`, 'hang_hoa', item.code)
      .then((j) => {
        const data = (j.data || []).filter((p) => p[4] != null).map((p) => [p[0], p[4]]).sort((a, b) => a[0] - b[0]);
        return { title: item.name, updated: j.__snap || (data.length ? dmy(data[data.length - 1][0]) : ''), series: data.length ? [{ name: item.name, unit: item.unit || '', data }] : [] };
      });
  }
  if (!cache[item.code]) {
    cache[item.code] = rawOf(API + item.code, 'hang_hoa', item.code).then((j) => {
      const c = j.chart || {};
      const series = (c.series || []).map((s, i) => ({
        name: (item.series && item.series[i]) || s.name,
        unit: item.unit || s.unit,
        data: (s.data || []).filter((p) => p[1] != null).sort((a, b) => a[0] - b[0]),
      })).filter((s) => s.data.length);
      return { title: c.name, updated: j.timeUpdate, series };
    });
  }
  return cache[item.code];
}

export async function render(root, { query }) {
  document.title = 'Hàng hóa — Thủy Trần Invest';
  document.getElementById('foot-note').textContent = '';
  const K = await getJSON(`content/commodities.json?t=${Math.floor(Date.now() / 60000)}`);
  root.innerHTML = '<main><div class="page-h"><div><h1></h1><p></p></div></div><div id="cm-groups"></div>'
    + '<div id="cm-detail"></div><p class="note cm-src"></p></main>';
  root.querySelector('h1').textContent = K.title;
  root.querySelector('.page-h p').textContent = K.intro;
  root.querySelector('.cm-src').textContent = K.source;
  const all = K.groups.flatMap((g) => g.items);
  let sel = all.some((x) => x.code === query.get('ma')) ? query.get('ma') : all[0].code, range = 366, zoom = null; // zoom: [từ, đến] khi kéo chuột chọn 1 đoạn
  // B183 (Khoa 23/12): bỏ lưới ô giá — chọn mặt hàng bằng ô sổ xuống, mới vào chỉ hiện chart đầu tiên; thứ tự theo content/commodities.json (admin › Vĩ mô & Hàng hóa)
  const box = root.querySelector('#cm-groups'), pick = h('select', { 'aria-label': 'Chọn mặt hàng', class: 'cm-select' });
  K.groups.forEach((g) => {
    const opts = g.items.map((it) => { const o = h('option', { value: it.code }, it.name); if (it.code === sel) o.selected = true; return o; });
    if (g.name && K.groups.length > 1) pick.append(h('optgroup', { label: g.name }, ...opts)); else pick.append(...opts);
  });
  pick.onchange = () => { sel = pick.value; zoom = null; detail(); history.replaceState(null, '', `#/hang-hoa?ma=${sel}`); };
  box.append(h('div', { class: 'cm-pick' }, h('span', { class: 'flabel' }, 'Mặt hàng'), pick));
  async function detail() {
    const it = all.find((x) => x.code === sel) || all[0];
    const dv = root.querySelector('#cm-detail');
    dropCharts('cm-');
    dv.replaceChildren();
    const seg = h('div', { class: 'seg' }, ...RANGES.map(([l, d]) => {
      const b = h('button', { type: 'button', 'aria-pressed': String(!zoom && d === range) }, l);
      b.onclick = () => { range = d; zoom = null; detail(); }; return b;
    }));
    const rs = h('button', { type: 'button', class: 'btn ghost zoom-reset' }, '↺ Xem lại toàn bộ'); rs.onclick = () => { zoom = null; detail(); };
    dv.append(h('div', { class: 'filters' }, h('span', { class: 'flabel' }, 'Khoảng'), seg, zoom ? rs : h('span', { class: 'zoom-hint' }, 'Mẹo: kéo chuột ngang trên biểu đồ để phóng to 1 đoạn')));
    const grid = h('div', {}); dv.append(grid);
    let d;
    try { d = await load(it); } catch { grid.append(h('div', { class: 'card empty' }, 'Chưa lấy được dữ liệu từ nguồn, anh chị thử tải lại trang sau.')); return; }
    if (it.code !== sel) return; // đã chọn mặt hàng khác trong lúc tải
    const end = Math.max(...d.series.map((s) => s.data[s.data.length - 1][0])), from = end - range * 864e5;
    const times = [...new Set(d.series.flatMap((s) => s.data.map((p) => p[0])).filter((t) => (zoom ? t >= zoom[0] && t <= zoom[1] : t >= from)))].sort((a, b) => a - b);
    const labels = times.map(dmy);
    const sets = d.series.map((s, i) => { const m = new Map(s.data.map((p) => [p[0], p[1]])); return { ...lineDs(s.name, times.map((t) => m.get(t) ?? null), PAL[i % PAL.length]), unit: s.unit }; });
    const unit = d.series[0].unit;
    chartCard(grid, 'cm-chart', it.name, `${unit} · cập nhật ${String(d.updated || '').replace(/^Ngày\s*/, '')}`,
      sets.length > 1 ? sets.map((s) => legendItem(s.borderColor, s.label)).join('') : '', true);
    draw('cm-chart', {
      type: 'line', data: { labels, datasets: sets },
      options: { interaction: { mode: 'index', intersect: false },
        scales: { x: xCat, y: { grid: { color: C.grid, drawTicks: false }, border: { display: false }, ticks: { padding: 6, maxTicksLimit: 6, callback: (v) => num(v) } } },
        plugins: { tooltip: { callbacks: { label: (c) => ` ${num(c.raw)} ${c.dataset.unit}   ${c.dataset.label}` } } } },
    }, { head: ['Ngày', ...sets.map((s) => s.label)], rows: labels.map((l, i) => [l, ...sets.map((s) => num(s.data[i]))]).reverse() });
    brushZoom('cm-chart', (i0, i1) => { zoom = [times[i0], times[i1]]; detail(); }); // B184
  }
  detail();
}
