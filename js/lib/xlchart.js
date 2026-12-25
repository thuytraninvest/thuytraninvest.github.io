// Vẽ biểu đồ theo định nghĩa lấy từ file Excel: cột / đường / vùng; cụm, chồng, chồng 100%; 2 trục khi khác đơn vị.
import { fmt } from './format.js?v=202612252159';
import { C, draw, charts, chartCard, axisOpts, xCat, legendItem } from './charts.js?v=202612252159';

// Bảng màu cố định (đủ cho 16 mã) — mã nào cũng giữ một màu
export const PAL = [...C.s, '#5B6B82', '#D4A017', '#2E7D5B', '#B03A6F', '#6C8EBF', '#8C6D46', '#3B3F8F', '#7FA36B', '#C0504D', '#4BACC6'];
const alpha = (hex, a) => hex + Math.round(a * 255).toString(16).padStart(2, '0');
const UNIT_TXT = { '%': 'tỷ lệ', 'tỷ': 'tỷ đồng', x: 'lần', 'đ': 'đồng' };

// Đảo thứ tự cột chồng: mỗi lần bấm, phần kế tiếp xuống dưới cùng (xoay vòng).
// Chỉ nhớ trong lúc đang xem trang; rời trang / tải lại thì về thứ tự mặc định.
let REV = {};
const saveRev = () => {};
let REV_PAGE = location.hash.split('?')[0];
window.addEventListener('hashchange', () => { const p = location.hash.split('?')[0]; if (p !== REV_PAGE) { REV = {}; REV_PAGE = p; } });
const rotate = (a, k) => (k ? a.slice(k).concat(a.slice(0, k)) : a); // phần đầu mảng nằm dưới cùng: phần dưới cùng lên trên cùng, phần kế tiếp xuống dưới
const isStack = (p) => p.kind !== 'line' && (p.grouping === 'stacked' || p.grouping === 'percentStacked');

/* spec: { title, sub, labels, tall, parts: [{ kind: 'bar'|'line'|'area', grouping, series: [{ name, data, unit, tb }] }] } */
export function xlDraw(grid, id, spec) {
  // màu theo thứ tự gốc (đảo thứ tự vẫn giữ màu từng chỉ tiêu)
  let c0 = 0;
  const colored = spec.parts.map((p) => ({ ...p, series: p.series.map((s) => ({ ...s, color: s.tb ? C.ref : s.fix ? s.fix : (s.ci != null ? PAL[s.ci] : PAL[c0++ % PAL.length]) })) }));
  // đường vẽ nét liền nên cần màu tương phản: không dùng xanh lá sáng cho đường; chart có cột (xanh) thì đường cũng không dùng xanh rừng
  // → đổi sang màu chưa dùng trong chart (cam, xanh dương sáng #1E88E5 thay xanh dương xám — Khoa 16/12, than đen)
  {
    const hasBar = colored.some((p) => p.kind === 'bar'), bad = hasBar ? [PAL[0], PAL[1], PAL[3], PAL[4], PAL[5]] : [PAL[1], PAL[3], PAL[4], PAL[5]]; // vàng (lẫn cam), tím (lẫn xanh dương) không dùng cho đường; đường thứ 3 = than đen (Khoa chọn A 16/12)
    const used = new Set(colored.flatMap((p) => p.series.map((s) => s.color))), alt = [PAL[2], '#1E88E5', '#2B2B2B', '#C2185B', '#E3B505'].filter((c) => !used.has(c));
    const barC = new Set(colored.filter((p) => p.kind === 'bar').flatMap((p) => p.series.map((s) => s.color))); // đường trùng màu một cột cũng đổi
    colored.filter((p) => p.kind === 'line').forEach((p) => p.series.forEach((s, i) => { if (s.faint && i) { s.color = p.series[i - 1].color; return; } if (!s.tb && !s.fix && (bad.includes(s.color) || barC.has(s.color)) && alt.length) s.color = alt.shift(); })); // chỉ áp cho đường, không áp cho vùng (area) — vùng giữ bảng màu gốc
  }
  const canRev = colored.some((p) => isStack(p) && p.series.length > 1);
  const rot = canRev ? (REV[spec.title] || 0) : 0, rev = rot > 0;
  const parts = colored.map((p) => (rot && isStack(p) ? { ...p, series: rotate(p.series, rot % p.series.length) } : p)).map((p) => {
    if (p.grouping !== 'percentStacked') return p;
    const tot = spec.labels.map((_, i) => p.series.reduce((a, s) => a + Math.abs(s.data[i] ?? 0), 0));
    return { ...p, series: p.series.map((s) => ({ ...s, unit: '%', raw: s.data, rawUnit: s.unit,
      // vùng chồng: kỳ có tổng mà chỉ tiêu này trống -> 0 (tránh vùng bị nhảy/vỡ)
      data: s.data.map((v, i) => (!tot[i] ? null : v == null ? (p.kind === 'area' ? 0 : null) : Math.abs(v) / tot[i])) })) };
  });
  const all = parts.flatMap((p) => p.series);
  if (!all.length || all.every((s) => s.data.every((v) => v == null || v === 0))) return null; // không có số liệu -> không vẽ
  // trục trái = đơn vị của phần cột/vùng đầu tiên; đơn vị khác sang trục phải
  // Excel đặt 2 trục (sec) -> giữ 2 trục kể cả khi cùng đơn vị (vd. NPL ~2% và LLR ~100%)
  const p1 = parts.find((p) => p.kind !== 'line') || parts[0];
  const bySec = parts.some((p) => p.sec !== undefined && p.sec !== p1.sec);
  const onLeft = (p, s) => (bySec ? p.sec === p1.sec : s.unit === p1.series[0].unit);
  const u1 = p1.series[0].unit;
  const right = parts.flatMap((p) => p.series.filter((s) => !s.ax3 && !onLeft(p, s)));
  const u2 = right.length ? right[0].unit : undefined;
  const sets = [], nSer = parts.reduce((t, p) => t + p.series.length, 0);
  parts.forEach((p, pi) => {
    const stacked = p.grouping === 'stacked' || p.grouping === 'percentStacked';
    p.series.forEach((s, si) => {
      const color = s.color;
      const yAxisID = s.ax3 ? 'y2' : onLeft(p, s) ? 'y' : 'y1'; // B135: ax3 = trục phải thứ 2 (vd. P/B lần cạnh ROE %)
      const tg = nSer > 1; // B138 (Khoa 19/12): mọi chỉ tiêu (cả chấm chính, đường TB ngành) bấm chú thích là ẩn/hiện được ngay trên ô, không cần phóng to // mọi chart có từ 2 chỉ tiêu: bấm chú thích để bật/tắt (gạch ngang) — Khoa 16/12
      const base = { label: s.name, data: s.data, unit: s.unit, raw: s.raw, rawUnit: s.rawUnit, yAxisID, toggle: tg, hidden: tg && ((spec.title + '|' + s.name) in VIS ? !VIS[spec.title + '|' + s.name] : !!s.defHidden) };
      if (p.kind === 'bar') {
        sets.push({ ...base, type: 'bar', backgroundColor: color, hoverBackgroundColor: alpha(color, 0.8), borderRadius: stacked ? 0 : 3,
          borderWidth: stacked ? { top: 1 } : 0, borderColor: C.surface, maxBarThickness: 30, categoryPercentage: 0.8, barPercentage: 0.9,
          stack: stacked ? 'b' + pi : 'c' + pi + '-' + si, order: 2 });
      } else if (p.kind === 'area') {
        sets.push({ ...base, type: 'line', borderColor: color, backgroundColor: alpha(color, stacked ? 0.75 : 0.25), borderWidth: 1.5,
          pointRadius: 0, pointHoverRadius: 3, tension: 0.2, spanGaps: true, fill: stacked ? (si === 0 ? 'origin' : '-1') : 'origin',
          stack: stacked ? 'a' + pi : 'a' + pi + '-' + si, order: 3 });
      } else {
        if (s.dots) { // chấm (không nối): dùng cho tỷ lệ trên chart xếp hạng có cột số tiền
          sets.push({ ...base, type: 'line', showLine: false, borderColor: color, backgroundColor: color, borderWidth: 0, pointRadius: (c) => Math.max(3, Math.min(6, c.chart.width / 200)), pointHoverRadius: (c) => Math.max(4.5, Math.min(8, c.chart.width / 140)), /* B70 (Khoa 17/12): chấm tỷ lệ thuận cỡ chart — ô nhỏ 3px, phóng to ~6px */
            pointBorderWidth: 0, /* không viền trắng: viền chỉ lộ ra khi chấm nằm trên cột, làm chấm trông to nhỏ không đều (Khoa 17/12) */ borderDash: [], stack: 'd' + pi + '-' + si, order: -2 }); return; }
        sets.push({ ...base, type: 'line', borderColor: s.faint ? alpha(color, 0.45) : color, backgroundColor: color, borderWidth: s.faint ? 1.5 : 2, /* B84: faint = đường phụ mờ (vd CIR từng quý cạnh CIR 4 quý) */ pointRadius: 0, pointHoverRadius: 4,
          pointHoverBorderWidth: 2, pointHoverBorderColor: C.surface, tension: 0.25, spanGaps: true,
          borderDash: s.tb ? [5, 4] : [], /* chỉ đường TB ngành nét đứt (Khoa 16/12: mọi đường khác nét liền) */ stack: 'l' + pi + '-' + si, order: s.tb ? -1 : 0 });
      }
    });
  });
  const anyStack = parts.some((p) => p.kind !== 'line' && (p.grouping === 'stacked' || p.grouping === 'percentStacked'));
  const pct100 = parts.some((p) => p.grouping === 'percentStacked');
  const unitTxt = (u) => UNIT_TXT[u] || u;
  const sub = spec.sub ?? (u2 ? (u1 === u2 ? `${unitTxt(u1)} · cột: trục trái, đường: trục phải` : `${unitTxt(u1)} (trục trái) · ${unitTxt(u2)} (trục phải)`) : (pct100 ? 'tỷ trọng %' : unitTxt(u1)));
  const legend = sets.map((d) => legendItem(d.type === 'bar' || d.fill ? d.backgroundColor.slice(0, 7) : d.borderColor,
    d.label, d.type === 'bar' || d.fill || d.showLine === false ? 'box' : d.borderDash.length ? 'dash' : 'line')).join('');
  const card = chartCard(grid, id, spec.title, sub, legend, spec.tall);
  if (canRev) {
    const b = document.createElement('button');
    b.className = 'linkbtn stack-rev'; b.type = 'button'; b.textContent = '⇅ Đảo thứ tự';
    b.title = 'Mỗi lần bấm, phần kế tiếp xuống dưới cùng'; b.setAttribute('aria-pressed', String(rev));
    b.onclick = () => {
      const n = Math.max(...colored.filter(isStack).map((p) => p.series.length));
      REV[spec.title] = ((REV[spec.title] || 0) + 1) % n; if (!REV[spec.title]) delete REV[spec.title];
      saveRev();
      const tmp = document.createElement('div');
      card.replaceWith(tmp); // vẽ lại đúng chỗ cũ (canvas phải nằm trong trang mới vẽ được)
      xlDraw(tmp, id, spec);
      tmp.replaceWith(...tmp.childNodes);
    };
    const tb = card.querySelector('.card-h [data-table-for]');
    const wrap = document.createElement('div'); wrap.className = 'card-acts';
    tb.replaceWith(wrap); wrap.append(b, tb);
  }
  const scales = { x: { ...xCat, stacked: anyStack, ...(spec.allLabels || spec.labels.length <= 6 ? { ticks: { ...xCat.ticks, autoSkip: false, font: { size: 10, ...(spec.allLabels ? { weight: '600' } : {}) }, ...(spec.allLabels ? { color: C.text } : {}), ...(spec.labels.length > 18 ? { maxRotation: 90, minRotation: 90 } : {}) } } : {}) }, y: { ...axisOpts(u1), stacked: anyStack, ...(pct100 && u1 === '%' ? { max: 1, min: 0 } : {}) } };
  if (u2) scales.y1 = { ...axisOpts(u2), position: 'right', grid: { drawOnChartArea: false }, stacked: false };
  // B189 (Khoa 23/12): chuẩn phân tích — tăng trưởng YoY/QoQ không tính khi kỳ so sánh LỖ hoặc bằng 0 (% vô nghĩa, ví dụ lỗ 10 → lãi 50 ra -600%).
  // Ghép đường "Tăng trưởng X YoY/QoQ" với cột X cùng chart; kỳ gốc ≤ 0 thì để trống, rê chuột vào cột thấy ghi chú "lỗ → lãi"…
  {
    const norm = (t) => String(t).toLowerCase().replace(/\(%\)|\(yoy\)|\(qoq\)|yoy|qoq|tăng trưởng|^tt |\(pbt\)/g, '').replace(/\s+/g, ' ').trim();
    const ALIAS = { lnst: ['lợi nhuận ròng', 'lnst', 'lợi nhuận sau thuế'], lng: ['lợi nhuận gộp'], lntt: ['lợi nhuận trước thuế', 'lntt'], 'doanh thu': ['doanh thu thuần', 'doanh thu hoạt động', 'doanh thu'], nii: ['thu nhập lãi thuần'], nonii: ['thu nhập ngoài lãi'], toi: ['tổng thu nhập hoạt động', 'thu nhập hoạt động'] };
    const bars = sets.filter((d) => d.type === 'bar');
    const yearly = spec.labels.length && spec.labels.every((l) => /^\d{4}/.test(String(l)) && !/Q|T\d/.test(String(l)));
    sets.filter((d) => d.unit === '%' && /YoY|QoQ/i.test(d.label)).forEach((g) => {
      const key = norm(g.label), cands = ALIAS[key] || [key];
      const b = bars.find((x) => cands.some((c) => norm(x.label) === c)) || bars.find((x) => cands.some((c) => c.length > 3 && norm(x.label).includes(c)));
      if (!b) return;
      const k = /QoQ/i.test(g.label) || yearly ? 1 : 4, src = b.raw && b.rawUnit !== '%' ? b.raw : b.data;
      const lab = (v) => (v < 0 ? 'lỗ' : v > 0 ? 'lãi' : '0');
      g.data = g.data.map((v, i) => { const base = src[i - k], cur = src[i];
        if (v == null || base == null || base > 0) return v;
        (b.note = b.note || [])[i] = `${/QoQ/i.test(g.label) ? 'QoQ' : 'YoY'}: ${lab(base)} → ${cur == null ? '?' : lab(cur)}`; return null; });
    });
  }
  // B188 (Khoa 23/12): trục phải % bị vài quý bất thường (nền thấp, doanh thu gần 0…) kéo lên hàng nghìn % -> các đường còn lại dẹt.
  // Giới hạn trục theo mức thường gặp (80% số quý): đường tăng trưởng tối đa ±300%; tỷ lệ khác (biên, CIR…) chỉ cắt khi có quý vọt hẳn ra ngoài.
  // Quý vượt khung chạm mép, rê chuột vẫn thấy số thật.
  if (scales.y1 && u2 === '%') {
    const gs = sets.filter((d) => d.yAxisID === 'y1');
    const vals = gs.flatMap((d) => d.data).filter((v) => v != null && isFinite(v));
    if (vals.length >= 4) {
      const growth = gs.every((d) => /YoY|QoQ|YTD|tăng trưởng|^TB ngành/i.test(d.label)) || /^Tăng trưởng/i.test(spec.title || ''); // đường TB ngành đi kèm không làm mất nhận diện
      const a = vals.map(Math.abs).sort((x, y) => x - y), p80 = a[Math.floor((a.length - 1) * 0.8)], mx = a[a.length - 1];
      let lim = Math.max(0.5, Math.ceil(p80 * 1.5 * 2) / 2); if (growth) lim = Math.min(3, lim); // làm tròn 50%
      const hi = Math.max(...vals) > lim * 1.05, lo = Math.min(...vals) < -lim * 1.05;
      if ((hi || lo) && (growth || mx > 2 * Math.max(p80, 0.5))) {
        if (hi) scales.y1.max = lim; if (lo) scales.y1.min = -lim;
        // quý vượt khung: ghim ở mép trục + tam giác ▲/▼ (không ghi chữ cho đỡ rối — rê chuột xem số thật) (đường liền, không mất điểm); bảng & tooltip vẫn số thật
        const top = hi ? lim : Infinity, bot = lo ? -lim : -Infinity;
        gs.forEach((d) => {
          const real = d.data.slice(); d.capRaw = real; if (!d.raw) { d.raw = real; d.rawUnit = d.unit; }
          const cut = real.map((v) => (v == null ? 0 : v > top ? 1 : v < bot ? -1 : 0));
          d.data = real.map((v, i) => (cut[i] > 0 ? top : cut[i] < 0 ? bot : v)); d.cut = cut;
          d.cubicInterpolationMode = 'monotone'; // không cho đường cong vọt quá mép
          d.pointStyle = cut.map((k) => (k ? 'triangle' : 'circle')); d.pointRotation = cut.map((k) => (k < 0 ? 180 : 0));
          d.pointRadius = cut.map((k) => (k ? 5 : 0)); d.pointBackgroundColor = d.borderColor; d.pointBorderWidth = 0; d.clip = 8; // tam giác ở mép không bị cắt nửa
        });
        const sb = card.querySelector('.card-h .sub');
        if (sb) sb.textContent += ` · trục phải tối đa ±${Math.round(lim * 100)}% (rê chuột xem số thật)`;
      }
    }
  }
  if (spec.fit) { scales.y.beginAtZero = false; if (scales.y1) scales.y1.beginAtZero = false; } // B185: chart toàn đường -> trục Y ôm sát dữ liệu, không ép từ 0
  const a3 = parts.flatMap((p) => p.series).find((x) => x.ax3);
  if (a3) scales.y2 = { ...axisOpts(a3.unit), position: 'right', grid: { drawOnChartArea: false }, stacked: false, beginAtZero: true, ticks: { ...(axisOpts(a3.unit).ticks || {}), color: a3.fix || undefined } };
  const head = ['Kỳ', ...sets.map((d) => d.label)];
  const rows = spec.labels.map((l, i) => [l, ...sets.map((d) => fmt(d.raw ? d.raw[i] : d.data[i], d.raw ? d.rawUnit : d.unit))]);
  draw(id, {
    type: 'bar', data: { labels: spec.labels, datasets: sets },
    options: {
      interaction: { mode: 'index', intersect: false }, scales,
      plugins: { tooltip: { callbacks: { label: (c) => {
        const d = c.dataset, v = d.capRaw ? d.capRaw[c.dataIndex] : c.raw;
        return ` ${fmt(v, d.unit)}${d.raw && d.rawUnit !== '%' ? ` (${fmt(d.raw[c.dataIndex], d.rawUnit)}${d.rawUnit === 'tỷ' ? ' tỷ' : ''})` : ''}   ${d.label}${d.note && d.note[c.dataIndex] ? '  · ' + d.note[c.dataIndex] : ''}`;
      } } } },
    },
  }, { head, rows });
  // đường có toggle (vd. tăng trưởng YoY / YTD): bấm chú thích để bật/tắt, nhớ trên trình duyệt
  const lgs = card.querySelectorAll('.legend > *'), ch = charts[id];
  sets.forEach((d, i) => {
    const it = lgs[i]; if (!d.toggle || !it || !ch) return;
    it.style.cursor = 'pointer'; it.title = 'Bấm để bật/tắt'; it.style.opacity = d.hidden ? 0.35 : 1; it.style.textDecoration = d.hidden ? 'line-through' : '';
    it.onclick = () => { const key = spec.title + '|' + d.label, vis = ch.isDatasetVisible(i); ch.setDatasetVisibility(i, !vis); ch.update();
      VIS[key] = !vis; saveVis(); it.style.opacity = vis ? 0.35 : 1; it.style.textDecoration = vis ? 'line-through' : ''; };
  });
  return true;
}
// bật/tắt đường do người xem chọn (ghi đè mặc định) — B83 (Khoa 18/12): nhớ luôn trên trình duyệt đó
const VIS_KEY = 'tti_chart_vis';
const VIS = (() => { try { return JSON.parse(localStorage.getItem(VIS_KEY) || '{}') || {}; } catch (e) { return {}; } })();
const saveVis = () => { try { localStorage.setItem(VIS_KEY, JSON.stringify(VIS)); } catch (e) { /* trình duyệt chặn lưu → chỉ nhớ trong phiên */ } };

// Cắt các kỳ đầu không có số liệu
export function trimLabels(labels, arrays) {
  let s = 0;
  while (s < labels.length - 1 && arrays.every((a) => a[s] == null)) s++;
  return s;
}
