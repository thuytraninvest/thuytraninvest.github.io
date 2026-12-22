// HÀNG HÓA: giá lấy trực tiếp từ WiChart mỗi lần mở trang; danh sách mặt hàng ở content/commodities.json
import { el, getJSON } from '../lib/dom.js?v=202612222224';
import { C, draw, chartCard, lineDs, xCat, legendItem, dropCharts } from '../lib/charts.js?v=202612222224';
import { PAL } from '../lib/xlchart.js?v=202612222224';

const API = 'https://api.wichart.vn/vietnambiz/vi-mo?key=hanghoa&name=';
const cache = {}; // giữ dữ liệu trong phiên, chuyển trang không tải lại
const h = (tag, attrs, ...kids) => { const e = el(tag, attrs); kids.forEach((k) => e.append(k)); return e; };
const nfd = (d) => new Intl.NumberFormat('vi-VN', { minimumFractionDigits: d, maximumFractionDigits: d });
const num = (v) => (v == null ? '–' : nfd(Math.abs(v) < 100 ? 2 : 0).format(v));
const dmy = (t) => { const d = new Date(t + 7 * 3600e3); return `${String(d.getUTCDate()).padStart(2, '0')}/${String(d.getUTCMonth() + 1).padStart(2, '0')}/${d.getUTCFullYear()}`; };
const RANGES = [['3T', 92], ['6T', 183], ['1N', 366], ['Tất cả', 1e9]];

const INV = 'https://api.investing.com/api/financialdata/'; // mặt hàng có "inv": giá đóng cửa ngày từ Investing (vd. Baltic Dry Index)
async function load(item) {
  if (!cache[item.code] && item.inv) {
    cache[item.code] = fetch(`${INV}${item.inv}/historical/chart/?period=MAX&interval=P1D&pointscount=120`).then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then((j) => {
        const data = (j.data || []).filter((p) => p[4] != null).map((p) => [p[0], p[4]]).sort((a, b) => a[0] - b[0]);
        return { title: item.name, updated: data.length ? dmy(data[data.length - 1][0]) : '', series: data.length ? [{ name: item.name, unit: item.unit || '', data }] : [] };
      });
  }
  if (!cache[item.code]) {
    cache[item.code] = fetch(API + item.code).then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); }).then((j) => {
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
  let sel = query.get('ma') || all[0].code, range = 366;

  const box = root.querySelector('#cm-groups');
  const tiles = {};
  K.groups.forEach((g) => {
    const grid = h('div', { class: 'cm-grid' });
    g.items.forEach((it) => {
      const t = h('button', { class: 'cm-tile', type: 'button', 'aria-pressed': String(it.code === sel) },
        h('div', { class: 'cm-name' }, it.name), h('div', { class: 'cm-val' }, '…'), h('div', { class: 'cm-sub' }, ''));
      t.onclick = () => { sel = it.code; Object.entries(tiles).forEach(([c, x]) => x.setAttribute('aria-pressed', String(c === sel))); detail().then(() => root.querySelector('#cm-detail').scrollIntoView({ behavior: 'smooth', block: 'start' })); history.replaceState(null, '', `#/hang-hoa?ma=${sel}`); };
      tiles[it.code] = t; grid.append(t);
      load(it).then((d) => {
        const s = d.series[it.main ?? 0] || d.series[0];
        if (!s) throw new Error('no data');
        const n = s.data.length, last = s.data[n - 1], prev = s.data[n - 2];
        const chg = prev && prev[1] ? last[1] / prev[1] - 1 : null;
        t.querySelector('.cm-val').replaceChildren(num(last[1]), h('span', { class: 'cm-unit' }, ' ' + s.unit));
        const c = h('span', { class: chg > 0 ? 'up' : chg < 0 ? 'down' : '' }, chg == null ? '' : `${chg > 0 ? '▲' : chg < 0 ? '▼' : ''} ${nfd(2).format(Math.abs(chg) * 100)}%`);
        t.querySelector('.cm-sub').replaceChildren(c, ` · ${dmy(last[0])}`);
      }).catch(() => { t.querySelector('.cm-val').textContent = 'Chưa lấy được giá'; t.classList.add('cm-err'); });
    });
    box.append(h('div', { class: 'section-t' }, g.name), grid);
  });

  async function detail() {
    const it = all.find((x) => x.code === sel) || all[0];
    const dv = root.querySelector('#cm-detail');
    dropCharts('cm-');
    dv.replaceChildren(h('div', { class: 'section-t' }, 'Biểu đồ'));
    const seg = h('div', { class: 'seg' }, ...RANGES.map(([l, d]) => {
      const b = h('button', { type: 'button', 'aria-pressed': String(d === range) }, l);
      b.onclick = () => { range = d; detail(); }; return b;
    }));
    dv.append(h('div', { class: 'filters' }, h('span', { class: 'flabel' }, 'Khoảng'), seg));
    const grid = h('div', {}); dv.append(grid);
    let d;
    try { d = await load(it); } catch { grid.append(h('div', { class: 'card empty' }, 'Chưa lấy được dữ liệu từ nguồn, anh chị thử tải lại trang sau.')); return; }
    const end = Math.max(...d.series.map((s) => s.data[s.data.length - 1][0])), from = end - range * 864e5;
    const times = [...new Set(d.series.flatMap((s) => s.data.map((p) => p[0])).filter((t) => t >= from))].sort((a, b) => a - b);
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
  }
  detail();
}
