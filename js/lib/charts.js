// Nền tảng biểu đồ dùng chung: màu, plugin (crosshair, đường TB, watermark), thẻ biểu đồ, xem bảng
import { el, $, buildTable } from './dom.js?v=202612252159';
import { fmt, fmtAxis } from './format.js?v=202612252159';

const css = (v) => getComputedStyle(document.documentElement).getPropertyValue(v).trim();
export const C = {
  s: [1, 2, 3, 4, 5, 6].map((i) => css('--series-' + i)),
  ref: css('--ref'), grid: css('--grid'), text2: css('--text-secondary'), text: css('--text-primary'), surface: css('--surface-1'),
};

const Chart = window.Chart;
Chart.defaults.font.family = getComputedStyle(document.body).fontFamily;
Chart.defaults.font.size = 12;
Chart.defaults.color = C.text2;
Chart.defaults.animation = false;
Chart.defaults.maintainAspectRatio = false;
Chart.defaults.plugins.legend.display = false;
Object.assign(Chart.defaults.plugins.tooltip, {
  backgroundColor: '#ffffff', titleColor: C.text2, bodyColor: C.text, borderColor: '#d9dee5', borderWidth: 1,
  padding: 10, boxWidth: 14, boxHeight: 2, titleFont: { weight: '600' }, bodyFont: { weight: '600' },
});

export const charts = {};
const tables = {};

const crosshair = {
  id: 'crosshair',
  afterDatasetsDraw(chart) {
    const a = chart.tooltip?.getActiveElements?.();
    if (!a || !a.length || chart.config.type !== 'line') return;
    const x = a[0].element.x, { top, bottom } = chart.chartArea, ctx = chart.ctx;
    ctx.save(); ctx.strokeStyle = '#b8c0ca'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(x, top); ctx.lineTo(x, bottom); ctx.stroke(); ctx.restore();
  },
};
const refLine = {
  id: 'refLine',
  afterDatasetsDraw(chart, _, opts) {
    if (opts.value == null) return;
    const { top, bottom } = chart.chartArea, ctx = chart.ctx, x = chart.scales.x.getPixelForValue(opts.value);
    ctx.save(); ctx.setLineDash([5, 4]); ctx.strokeStyle = C.ref; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(x, top); ctx.lineTo(x, bottom); ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = C.text2; ctx.font = '600 11px ' + Chart.defaults.font.family;
    ctx.textAlign = x > chart.chartArea.right - 130 ? 'right' : 'left';
    ctx.fillText(opts.label, x + (ctx.textAlign === 'left' ? 4 : -4), top - 6); ctx.restore();
  },
};
// Logo TFin mờ chìm dưới mọi biểu đồ — vẽ trước dữ liệu nên không che số liệu
const WM = new Image();
WM.src = 'assets/img/logo.png'; // logo đầy đủ (biểu tượng + chữ THUY TRAN INVEST)
WM.onload = () => Object.values(charts).forEach((c) => c.draw());
const watermark = {
  id: 'watermark',
  beforeDatasetsDraw(chart, _, opts) {
    if (!WM.complete || !WM.naturalWidth) return;
    const { left, top, width, height } = chart.chartArea;
    let w = Math.min(width * 0.4, 260), h = w * WM.naturalHeight / WM.naturalWidth;
    if (h > height * 0.6) { h = height * 0.6; w = h * WM.naturalWidth / WM.naturalHeight; }
    if (w < 60) return;
    const ctx = chart.ctx; ctx.save(); ctx.globalAlpha = opts.opacity ?? 0.12; // B72 (Khoa 17/12): đậm hơn 1 chút (trước 0.08)
    ctx.drawImage(WM, left + (width - w) / 2, top + (height - h) / 2, w, h); ctx.restore();
  },
};
Chart.register(crosshair, refLine, watermark);

export function draw(id, cfg, tableData) {
  if (charts[id]) charts[id].destroy();
  // vẽ tối thiểu 2x: màn hình Windows tỷ lệ 100% làm chữ xoay dọc bị tách (vd. "OC B")
  cfg.options = { ...(cfg.options || {}), devicePixelRatio: Math.max(2, window.devicePixelRatio || 1) };
  charts[id] = new Chart($(id), cfg);
  if (tableData) { tables[id] = tableData; renderTable(id); }
}
/* B184 (Khoa 23/12): kéo chuột ngang trên biểu đồ để chọn 1 đoạn thời gian -> onPick(chỉ số đầu, chỉ số cuối) theo nhãn trục X.
   Chỉ với chuột (điện thoại kéo là cuộn trang); kéo xong không mở khung phóng to. */
export function brushZoom(id, onPick) {
  const cv = $(id); if (!cv || cv._brush) return; cv._brush = true;
  const wrap = cv.parentElement, box = el('div', { class: 'brush-sel hidden' }); wrap.appendChild(box);
  let x0 = null, moved = false;
  const area = () => charts[id] && charts[id].chartArea;
  const clampX = (x) => { const a = area(); return Math.max(a.left, Math.min(a.right, x)); };
  const idx = (x) => { const ch = charts[id], n = ch.data.labels.length; return Math.max(0, Math.min(n - 1, Math.round(ch.scales.x.getValueForPixel(x)))); };
  const pos = (e) => e.clientX - cv.getBoundingClientRect().left;
  const show = (x1) => { const a = area(), l = Math.min(x0, x1), w = Math.abs(x1 - x0);
    Object.assign(box.style, { left: cv.offsetLeft + l + 'px', top: cv.offsetTop + a.top + 'px', width: w + 'px', height: a.bottom - a.top + 'px' }); box.classList.remove('hidden'); };
  cv.style.cursor = 'crosshair';
  cv.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'mouse' || e.button !== 0 || !area()) return;
    const x = pos(e), a = area(); if (x < a.left || x > a.right) return;
    x0 = x; moved = false; cv.setPointerCapture(e.pointerId);
  });
  cv.addEventListener('pointermove', (e) => { if (x0 == null) return; const x = clampX(pos(e)); if (Math.abs(x - x0) > 6) { moved = true; show(x); } });
  cv.addEventListener('pointerup', (e) => {
    if (x0 == null) return; const x1 = clampX(pos(e)), a0 = x0; x0 = null; box.classList.add('hidden');
    if (!moved) return; cv._dragged = true; // chặn lần bấm (click) đi kèm -> không mở khung phóng to
    const i0 = idx(Math.min(a0, x1)), i1 = idx(Math.max(a0, x1)); if (i1 > i0) onPick(i0, i1);
  });
  cv.addEventListener('click', (e) => { if (cv._dragged) { cv._dragged = false; e.stopPropagation(); } }, true);
}
export function dropCharts(prefix = '') {
  Object.keys(charts).filter((k) => k.startsWith(prefix)).forEach((k) => { charts[k].destroy(); delete charts[k]; });
}

export const axisOpts = (unit, extra = {}) => ({
  grid: { color: C.grid, drawTicks: false }, border: { display: false },
  ticks: { padding: 6, callback: (v) => fmtAxis(v, unit), maxTicksLimit: 6 }, ...extra,
});
export const xCat = { grid: { display: false }, border: { color: '#d5dbe3' }, ticks: { maxRotation: 0, autoSkip: true, autoSkipPadding: 10 } };
export const yCat = { grid: { display: false }, border: { display: false }, ticks: { color: C.text, font: { weight: '600' } } };

export const lineDs = (label, data, color, dashed) => ({
  type: 'line', label, data, borderColor: color, backgroundColor: color, borderWidth: 2, pointRadius: 0,
  pointHoverRadius: 4, pointHoverBorderWidth: 2, pointHoverBorderColor: C.surface, tension: 0.25, spanGaps: true,
  borderDash: dashed ? [5, 4] : [],
  order: dashed ? -1 : 0, // đường TB ngành (nét đứt) luôn vẽ đè lên cột
});
export const barDs = (label, data, color) => ({
  type: 'bar', label, data, backgroundColor: color, hoverBackgroundColor: color + 'cc', borderRadius: 4,
  borderSkipped: 'start', borderWidth: 0, maxBarThickness: 28, categoryPercentage: 0.8, barPercentage: 0.9,
});
export const tipLabel = (unit) => (ctx) => ` ${fmt(ctx.parsed.y ?? ctx.parsed.x, unit)}   ${ctx.dataset.label}`;
export const seriesTable = (labels, sets, unit) => ({
  head: ['Kỳ', ...sets.map((s) => s.label)], rows: labels.map((l, i) => [l, ...sets.map((s) => fmt(s.data[i], unit))]),
});
export const legendItem = (color, text, kind = 'line') =>
  `<span><i class="${kind === 'box' ? 'box' : kind === 'dash' ? 'dash' : ''}" style="${kind === 'box' ? 'background' : 'border-color'}:${color}"></i>${text}</span>`;

function renderTable(id) {
  const box = $(id + '-table');
  if (box && tables[id]) box.replaceChildren(buildTable(tables[id].head, tables[id].rows));
}
// Nút "Xem bảng" bật/tắt bảng số liệu dưới biểu đồ
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-table-for]'); if (!b) return;
  const box = $(b.dataset.tableFor + '-table'); box.classList.toggle('hidden');
  b.textContent = box.classList.contains('hidden') ? 'Xem bảng' : 'Ẩn bảng';
});

// Thẻ biểu đồ dựng động
export function chartCard(box, id, title, sub, legendHtml, tall) {
  const card = el('div', { class: 'card' }), h = el('div', { class: 'card-h' }), hd = el('div');
  hd.appendChild(el('h3', {}, title)); if (sub) hd.appendChild(el('div', { class: 'sub' }, sub));
  h.appendChild(hd); h.appendChild(el('button', { class: 'linkbtn', 'data-table-for': id }, 'Xem bảng'));
  card.appendChild(h);
  if (legendHtml) { const lg = el('div', { class: 'legend' }); lg.innerHTML = legendHtml; card.appendChild(lg); }
  const cb = el('div', { class: 'chart-box' + (tall ? ' tall' : '') }); cb.appendChild(el('canvas', { id })); card.appendChild(cb);
  card.appendChild(el('div', { class: 'data-table hidden', id: id + '-table' }));
  box.appendChild(card);
  return card;
}

// Bấm vào biểu đồ -> phóng to trong khung nổi, có nút tải ảnh PNG
const bgWhite = { id: 'bgWhite', beforeDraw(ch) { const c = ch.ctx; c.save(); c.globalCompositeOperation = 'destination-over'; c.fillStyle = '#fff'; c.fillRect(0, 0, ch.width, ch.height); c.restore(); } };
let zoomChart = null;
// Ảnh tải về: bo góc + viền mỏng xanh navy TFin, nền trắng
const FRAME = '#14452A'; // màu thương hiệu Thủy Trần Invest
function framed(src) {
  const k = src.width / src.clientWidth || 2, pad = Math.round(14 * k), rad = Math.round(16 * k), lw = Math.max(2, Math.round(1.5 * k));
  const out = document.createElement('canvas'); out.width = src.width + pad * 2; out.height = src.height + pad * 2;
  const g = out.getContext('2d'), w = out.width, h = out.height, o = lw / 2;
  const path = () => { g.beginPath(); g.roundRect(o, o, w - lw, h - lw, rad); };
  path(); g.fillStyle = '#fff'; g.fill();
  g.save(); path(); g.clip(); g.drawImage(src, pad, pad); g.restore();
  path(); g.lineWidth = lw; g.strokeStyle = FRAME; g.stroke();
  return out;
}
function closeZoom() { if (zoomChart) { zoomChart.destroy(); zoomChart = null; } document.getElementById('chart-zoom')?.remove(); document.body.classList.remove('no-scroll'); }
function openZoom(id) {
  const src = charts[id]; if (!src) return;
  const card = document.getElementById(id).closest('.card');
  const title = card?.querySelector('.card-h h3')?.textContent || '';
  const sub = card?.querySelector('.card-h .sub')?.textContent || '';
  const h2 = [...document.querySelectorAll('main section:not(.hidden) h2')].find((x) => x.offsetParent && x.textContent.includes(' · '));
  const code = h2 ? h2.textContent.split(' · ')[0].trim() : '';
  const name = (code && !title.startsWith(code) ? code + ' · ' : '') + title;
  closeZoom();
  const ov = el('div', { class: 'zoom-ov', id: 'chart-zoom' }), box = el('div', { class: 'zoom-box' });
  const bar = el('div', { class: 'zoom-bar' });
  const dl = el('button', { class: 'zoom-btn' }, 'Tải ảnh (PNG)'), x = el('button', { class: 'zoom-x', 'aria-label': 'Đóng' }, '×');
  const cp = el('button', { class: 'zoom-btn ghost' }, 'Sao chép ảnh');
  bar.append(cp, dl, x);
  const cv = el('canvas'), wrap = el('div', { class: 'zoom-chart' }); wrap.appendChild(cv);
  box.append(bar, wrap); ov.appendChild(box); document.body.appendChild(ov); document.body.classList.add('no-scroll');
  const o = src.config.options || {};
  zoomChart = new Chart(cv, {
    type: src.config.type,
    data: { labels: [...src.data.labels], datasets: src.data.datasets.map((d) => ({ ...d, data: [...d.data] })) },
    // khung phóng to: chữ trục, chú thích, dòng phụ to lên tương ứng (Khoa 17/12)
    options: { ...o, devicePixelRatio: 2, layout: { padding: { top: 16, right: 20, bottom: 14, left: 18 } },
      scales: Object.fromEntries(Object.entries(o.scales || {}).map(([k, sc]) => [k, { ...sc, ticks: { ...(sc.ticks || {}),
        font: { ...((sc.ticks && sc.ticks.font) || {}), size: Math.round((((sc.ticks && sc.ticks.font && sc.ticks.font.size) || 11) * 1.35)) } } }])),
      plugins: { ...(o.plugins || {}),
        title: { display: true, text: name, align: 'start', color: C.text, font: { size: 20, weight: '700' }, padding: { bottom: 2 } },
        subtitle: { display: !!sub, text: sub, align: 'start', color: C.text2, font: { size: 14 }, padding: { bottom: 10 } },
        legend: { display: true, position: 'top', align: 'start', labels: { boxWidth: 14, boxHeight: 14, color: C.text2, padding: 16, font: { size: 14 },
          sort: (a, b) => a.datasetIndex - b.datasetIndex /* B162: giữ đúng thứ tự chú thích như ngoài thẻ (Chart.js mặc định xếp theo 'order' → cột bị đẩy xuống cuối) */ } } } },
    plugins: [bgWhite],
  });
  dl.onclick = () => {
    const a = document.createElement('a');
    const slug = name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[đĐ]/g, (m) => (m === 'đ' ? 'd' : 'D'))
      .replace(/[^A-Za-z0-9]+/g, '_').replace(/^_|_$/g, '');
    a.download = `ThuyTranInvest_${slug}.png`;
    a.href = framed(cv).toDataURL('image/png'); a.click();
  };
  // Sao chép ảnh: chép đúng ảnh có viền khung (giống ảnh tải về)
  cp.onclick = () => framed(cv).toBlob(async (b) => {
    try { await navigator.clipboard.write([new ClipboardItem({ 'image/png': b })]); } catch (err) { /* trình duyệt không cho chép: bỏ qua */ }
  }, 'image/png');
  // Chuột phải -> "Sao chép hình ảnh" của trình duyệt: đặt tạm ảnh có viền lên trên biểu đồ để trình duyệt chép ảnh đó
  wrap.addEventListener('mousedown', (e) => {
    if (e.button !== 2 || wrap.querySelector('.zoom-img')) return;
    const img = el('img', { class: 'zoom-img', alt: name, src: framed(cv).toDataURL('image/png') });
    const drop = () => img.remove();
    img.addEventListener('mouseleave', drop); img.addEventListener('click', drop); setTimeout(drop, 8000);
    wrap.appendChild(img);
  });
  x.onclick = closeZoom;
  ov.addEventListener('click', (e) => { if (e.target === ov) closeZoom(); });
}
document.addEventListener('click', (e) => {
  const c = e.target.closest('.chart-box canvas'); if (c && c.id && charts[c.id]) openZoom(c.id);
});
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeZoom(); });
