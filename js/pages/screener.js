// B191 (Khoa 24/12): Bộ lọc cổ phiếu — chỉ trong các mã đang có trên web (Ngân hàng, Chứng khoán, Bất động sản, Sản xuất).
// Số BCTC (tiền ròng, tăng trưởng 4 quý) lấy từ dữ liệu Vietcap trên web; P/E, P/B, ROE, cổ tức, vốn hóa lấy từ VNDirect;
// YTD = giá đóng cửa gần nhất so với phiên cuối năm trước. Số VNDirect + giá lưu trong trình duyệt tới mốc 15h kế tiếp.
import { el, getJSON } from '../lib/dom.js?v=202701011515';
import { SECTORS } from '../sectors/index.js?v=202701011515';

const h = (tag, attrs, ...kids) => { const e = el(tag, attrs); kids.forEach((k) => { if (k != null) e.append(k); }); return e; };
const FF = 'https://api-finfo.vndirect.com.vn/v4/';
const RATIOS = 'PRICE_TO_EARNINGS,PRICE_TO_BOOK,MARKETCAP,DIVIDEND_YIELD,ROAE_TR_AVG4Q,NET_PROFIT_QR_GRYOY,NET_SALES_QR_GRYOY';

// Ngưỡng của từng nút lọc (Khoa chốt 24/12/2026)
const PRESETS = [
  { k: 'cash', label: 'Tiền mặt nhiều', note: 'Tiền ròng (tiền + đầu tư ngắn hạn − vay) ≥ 30% vốn hóa · chỉ Sản xuất và Bất động sản',
    f: (r) => r.ncCap != null && r.ncCap >= 0.3, sort: ['ncCap', -1] },
  { k: 'growth', label: 'Tăng trưởng cao', note: 'LNST 4 quý > 30% và doanh thu (ngân hàng: TOI) 4 quý > 20% so cùng kỳ · LNST 4 quý năm trước ≥ 300 tỷ · vốn hóa ≥ 1.000 tỷ',
    f: (r) => r.g != null && r.g > 0.3 && r.gr != null && r.gr > 0.2 && r.base >= 300 && r.cap >= 1000, sort: ['g', -1] },
  { k: 'cheap', label: 'Định giá rẻ', note: 'P/E < 7, P/B < 1,2 và ROE > 15%',
    f: (r) => r.pe > 0 && r.pe < 7 && r.pb > 0 && r.pb < 1.2 && r.roe > 0.15, sort: ['pe', 1] },
  { k: 'div', label: 'Cổ tức cao', note: 'Tỷ suất cổ tức tiền mặt 12 tháng ≥ 7% (⚠ trên 20%: thường là cổ tức đặc biệt một lần)',
    f: (r) => r.dy != null && r.dy >= 0.07, sort: ['dy', -1] },
  { k: 'ytd', label: 'Dẫn đầu YTD', note: 'Giá tăng ≥ 20% so với phiên cuối năm trước',
    f: (r) => r.ytd != null && r.ytd >= 0.2, sort: ['ytd', -1] },
];
const COLS = [
  ['c', 'Mã'], ['grp', 'Ngành'], ['px', 'Giá (nghìn)'], ['ytd', 'YTD'], ['g', 'LNST 4Q YoY'], ['gr', 'DT 4Q YoY'],
  ['pe', 'P/E'], ['pb', 'P/B'], ['roe', 'ROE'], ['dy', 'Cổ tức'], ['cash', 'Tiền + ĐTNH (tỷ)'], ['nc', 'Tiền ròng (tỷ)'], ['ncCap', 'Tiền ròng / Vốn hóa'], ['cap', 'Vốn hóa (tỷ)'],
];

const nf = (d) => new Intl.NumberFormat('vi-VN', { minimumFractionDigits: d, maximumFractionDigits: d });
const pct = (v) => (v == null || !isFinite(v) ? '–' : (v > 0 ? '+' : '') + nf(0).format(v * 100) + '%');
const pct1 = (v) => (v == null || !isFinite(v) ? '–' : nf(1).format(v * 100) + '%');
const x1 = (v) => (v == null || !isFinite(v) || v <= 0 ? '–' : nf(1).format(v));
const sum4 = (a, off = 0) => { if (!a) return null; const n = a.length - off, x = a.slice(n - 4, n); return x.length === 4 && x.every((v) => v != null) ? x.reduce((s, v) => s + v, 0) : null; };
const last = (a) => (a && a.length ? a[a.length - 1] : null);

// mốc 15h giờ VN kế tiếp — số VNDirect và giá dùng chung tới mốc này
function untilCut() {
  const vn = new Date(Date.now() + 7 * 3600e3), h0 = vn.getUTCHours();
  return Date.UTC(vn.getUTCFullYear(), vn.getUTCMonth(), vn.getUTCDate(), 15 - 7) + (h0 >= 15 ? 86400e3 : 0);
}
async function vndData(codes) {
  const key = 'tti-scr2:' + codes.length; // B196: đổi khóa để bỏ bộ nhớ cũ (YTD tính sai theo giá chưa điều chỉnh)
  try { const o = JSON.parse(localStorage.getItem(key) || 'null'); if (o && o.until > Date.now()) return o; } catch (e) { /* không có bộ nhớ trình duyệt */ }
  const R = {}, P = {};
  // B206 (Khoa 29/12): trước đây gọi VNDirect ~280 lần (2 lần/mã, nối 12 đợt) + 4 lần chỉ số nối nhau → 25–60 giây.
  // Nay gộp 40 mã/lần và gọi song song tất cả: 4 lần chỉ số + 8 lần giá ≈ 1–4 giây.
  const vn = new Date(Date.now() + 7 * 3600e3), y = vn.getUTCFullYear(), today = vn.toISOString().slice(0, 10), h0 = vn.getUTCHours();
  const recent = new Date(Date.now() - 12 * 86400e3).toISOString().slice(0, 10);
  const groups = []; for (let i = 0; i < codes.length; i += 40) groups.push(codes.slice(i, i + 40));
  const Y0 = {}, L = {};
  await Promise.all(groups.flatMap((g) => {
    const w = g.join(',');
    return [
      getJSON(`${FF}ratios/latest?order=reportDate&filter=ratioCode:${RATIOS}&where=code:${w}&size=400`).then((j) => (j.data || []).forEach((x) => { const v = +x.value; if (x.code && isFinite(v)) (R[x.code] = R[x.code] || {})[x.ratioCode] = v; })).catch(() => {}),
      // giá phiên cuối năm trước (adClose: đã điều chỉnh cổ tức/chia tách — B196) và phiên gần nhất (bỏ nến đang chạy hôm nay nếu chưa tới 15h)
      getJSON(`${FF}stock_prices?q=code:${w}~date:gte:${y - 1}-12-20~date:lte:${y - 1}-12-31&sort=date:asc&size=2000`).then((j) => (j.data || []).forEach((x) => { Y0[x.code] = x; })).catch(() => {}),
      getJSON(`${FF}stock_prices?q=code:${w}~date:gte:${recent}&sort=date:asc&size=2000`).then((j) => (j.data || []).forEach((x) => { if (h0 >= 15 || x.date !== today) L[x.code] = x; })).catch(() => {}),
    ];
  }));
  codes.forEach((c) => { const y0 = Y0[c], l = L[c]; P[c] = [y0 ? (y0.adClose || y0.close) : null, l ? l.close : null, l ? l.date : null]; });
  const o = { R, P, until: untilCut() };
  try { localStorage.setItem(key, JSON.stringify(o)); } catch (e) { /* bỏ qua */ }
  return o;
}

// gom chỉ tiêu BCTC theo ngành từ dữ liệu trên web
async function bctc() {
  const [bank, sec, prod, re, reB, secX] = await Promise.all(['bank', 'securities', 'production', 'realestate', 'realestate_bctc', 'securities_charts']
    .map((f) => getJSON(`data/sectors/${f}.json`).catch(() => null)));
  const out = {}, name = {};
  const add = (D, grp, fn) => { if (!D) return; (D.entities || []).forEach((e) => { const c = e.code || e; name[c] = e.name || ''; out[c] = { c, grp, ...fn(c, D.series || {}) }; }); };
  const growth = (np, dt) => { const a = sum4(np), b = sum4(np, 4), x = sum4(dt), y = sum4(dt, 4);
    return { g: a != null && b > 0 && a > 0 ? a / b - 1 : null, gr: x != null && y > 0 ? x / y - 1 : null, base: b }; };
  const cash = (S, c, stinv) => { const t = last(S['Tiền và tương đương tiền']?.[c]), v1 = last(S['Vay ngắn hạn']?.[c]), v2 = last(S['Vay dài hạn']?.[c]);
    return t == null ? null : t + (stinv || 0) - (v1 || 0) - (v2 || 0); };
  const gross = (S, c, stinv) => { const t = last(S['Tiền và tương đương tiền']?.[c]); return t == null ? null : t + (stinv || 0); };
  // B199 (Khoa 24/12): ROE giống trang Chi tiết của web = LNST cổ đông mẹ 4 quý gần nhất / VCSH cổ đông mẹ bình quân 4 mốc cuối quý (thiếu số mẹ → hợp nhất)
  const roe4 = (n, e) => { if (!n || !e) return null; const a = n.slice(-4), b = e.slice(-4); if (a.length < 4 || b.length < 4 || [...a, ...b].some((v) => v == null)) return null; const d = b.reduce((t, v) => t + v, 0) / 4; return d > 0 ? a.reduce((t, v) => t + v, 0) / d : null; };
  add(bank, 'Ngân hàng', (c, S) => ({ ...growth(S['Lợi nhuận sau thuế (PAT)']?.[c], S['Tổng thu nhập hoạt động (TOI)']?.[c]), roe4: roe4(S['LNST cổ đông mẹ']?.[c] || S['Lợi nhuận sau thuế (PAT)']?.[c], S['VCSH thuộc về công ty mẹ']?.[c]) }));
  const xr = (id, c) => secX && secX.rows && secX.rows[id] && secX.rows[id].v[c];
  add(sec, 'Chứng khoán', (c, S) => { const m = xr('167', c), q = xr('180', c); const ni = m && q ? m.map((v, i) => (v == null || q[i] == null ? null : v * q[i])) : null;
    return { q: true, roe4: roe4(ni, S['VCSH thuộc về cổ đông công ty mẹ']?.[c]) }; }); // CK: tăng trưởng tạm lấy quý gần nhất của VNDirect
  add(prod, 'Sản xuất', (c, S) => ({ ...growth(S['Lợi nhuận ròng']?.[c], S['Doanh thu thuần']?.[c]), nc: cash(S, c, last(S['Giá trị thuần đầu tư ngắn hạn']?.[c])), cash: gross(S, c, last(S['Giá trị thuần đầu tư ngắn hạn']?.[c])), roe4: S['LNST cổ đông mẹ']?.[c] && S['VCSH cổ đông mẹ']?.[c] ? roe4(S['LNST cổ đông mẹ'][c], S['VCSH cổ đông mẹ'][c]) : roe4(S['Lợi nhuận ròng']?.[c], S['VCSH']?.[c]) }));
  const st61 = reB && reB.rows && reB.rows['61'] && reB.rows['61'].v;
  add(re, 'Bất động sản', (c, S) => ({ ...growth(S['Lợi nhuận sau thuế']?.[c], S['Doanh thu thuần']?.[c]), nc: cash(S, c, st61 ? last(st61[c]) : 0), cash: gross(S, c, st61 ? last(st61[c]) : 0), roe4: reB?.rows?.pm7?.v?.[c] && reB?.rows?.pm30?.v?.[c] ? roe4(reB.rows.pm7.v[c], reB.rows.pm30.v[c]) : roe4(reB?.rows?.['7']?.v?.[c], reB?.rows?.['30']?.v?.[c]) }));
  return { rows: out, name, asOf: (prod || bank || {}).asOf || '' };
}

export async function render(root) {
  document.title = 'Bộ lọc — Thủy Trần Invest';
  document.getElementById('foot-note').textContent = '';
  root.innerHTML = '<main><div class="page-h"><div><h1>Bộ lọc cổ phiếu</h1><p></p></div></div><div id="sc-box"><div class="card empty">Đang tải dữ liệu…</div></div></main>';
  const box = root.querySelector('#sc-box');
  let B, V;
  try { B = await bctc(); V = await vndData(Object.keys(B.rows)); } catch (e) { box.replaceChildren(h('div', { class: 'card empty' }, 'Chưa tải được dữ liệu, anh chị thử tải lại trang sau.')); return; }
  const slug = Object.fromEntries(SECTORS.map((s) => [s.label, s.slug]));
  const rows = Object.values(B.rows).map((r) => {
    const R = V.R[r.c] || {}, P = V.P[r.c] || [], cap = R.MARKETCAP ? R.MARKETCAP / 1e9 : null;
    const o = { ...r, cap, pe: R.PRICE_TO_EARNINGS, pb: R.PRICE_TO_BOOK,
      // B198 (Khoa 24/12): ROE = P/B ÷ P/E (= EPS ÷ BVPS, cổ đông mẹ) để khớp với P/E, P/B; ROE gốc VNDirect lệch ở PAN, FRT, IDC, VGC. Thiếu/lỗ → dùng ROE gốc
      // B199: ưu tiên ROE tính từ BCTC trên web (giống trang Chi tiết); thiếu số → P/B ÷ P/E → ROE gốc VNDirect
      roe: r.roe4 ?? (R.PRICE_TO_EARNINGS > 0 && R.PRICE_TO_BOOK > 0 ? R.PRICE_TO_BOOK / R.PRICE_TO_EARNINGS : R.ROAE_TR_AVG4Q), dy: R.DIVIDEND_YIELD, px: P[1], pxDate: P[2], ytd: P[0] && P[1] ? P[1] / P[0] - 1 : null };
    if (r.q) { o.g = R.NET_PROFIT_QR_GRYOY ?? null; o.gr = R.NET_SALES_QR_GRYOY ?? null; o.base = Infinity; }
    o.ncCap = r.nc != null && cap ? r.nc / cap : null;
    return o;
  });
  const pxDate = rows.map((r) => r.pxDate).filter(Boolean).sort().at(-1) || '';
  root.querySelector('.page-h p').textContent = `BCTC đến ${B.asOf} · giá đóng cửa ${pxDate.split('-').reverse().join('/')} · bấm nút để lọc, bấm nhiều nút để kết hợp điều kiện`;

  const on = new Set(['cash']); let q = '', grp = '', sortK = 'ncCap', sortD = -1; // B193: mặc định bật sẵn Tiền mặt nhiều
  const pills = h('div', { class: 'sc-pills' }), notes = h('div', { class: 'sc-notes' });
  PRESETS.forEach((p) => {
    const b = h('button', { type: 'button', class: 'chip', 'aria-pressed': String(on.has(p.k)) }, p.label);
    b.onclick = () => { if (on.has(p.k)) on.delete(p.k); else { on.add(p.k); [sortK, sortD] = p.sort; } b.setAttribute('aria-pressed', String(on.has(p.k))); draw(); };
    pills.append(b);
  });
  const search = h('input', { type: 'search', class: 'sc-search', placeholder: 'Tìm mã', 'aria-label': 'Tìm mã' });
  search.oninput = () => { q = search.value.trim().toUpperCase(); draw(); };
  const sel = h('select', { class: 'sc-sel', 'aria-label': 'Ngành' }, h('option', { value: '' }, 'Tất cả ngành'), ...SECTORS.map((s) => h('option', { value: s.label }, s.label)));
  sel.onchange = () => { grp = sel.value; draw(); };
  const clear = h('button', { type: 'button', class: 'btn ghost' }, 'Bỏ lọc');
  clear.onclick = () => { on.clear(); q = ''; grp = ''; search.value = ''; sel.value = ''; pills.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', 'false')); [sortK, sortD] = ['cap', -1]; draw(); };
  const count = h('div', { class: 'sc-count' }), tw = h('div', { class: 'card tbl-wrap sc-tbl' });
  box.replaceChildren(pills, notes, h('div', { class: 'sc-tools' }, search, sel, clear, count), tw,
    h('p', { class: 'note' }, 'Nguồn: tiền ròng và tăng trưởng 4 quý tính từ BCTC (Vietcap) trên web; P/E, P/B, cổ tức, vốn hóa: VNDirect; ROE = LNST cổ đông mẹ 4 quý gần nhất ÷ VCSH cổ đông mẹ bình quân 4 mốc cuối quý (BCTC trên web, giống trang Chi tiết); YTD so với giá đóng cửa phiên cuối năm trước. Chứng khoán (*) tạm dùng tăng trưởng quý gần nhất. Không phải khuyến nghị đầu tư.'));

  function cell(r, k) {
    switch (k) {
      case 'c': { const a = h('a', { href: `#/so-lieu/${slug[r.grp]}/chi-tiet?ma=${r.c}`, class: 'sc-code', title: B.name[r.c] || '' }, r.c + (r.q ? '*' : '')); return a; }
      case 'grp': return r.grp;
      case 'px': return r.px == null ? '–' : nf(2).format(r.px).replace(/,?0+$/, '').replace(/,$/, '');
      case 'ytd': case 'g': case 'gr': return pct(r[k]);
      case 'pe': case 'pb': return x1(r[k]);
      case 'roe': return pct1(r.roe);
      case 'dy': return r.dy == null ? '–' : r.dy > 0.2 ? h('span', {}, pct1(r.dy) + ' ', h('span', { class: 'sc-warn', title: 'Trên 20%: thường là cổ tức đặc biệt một lần, khó lặp lại' }, '⚠')) : pct1(r.dy); // B207: ⚠ màu cam nổi bật
      case 'ncCap': return r.ncCap == null ? '–' : pct(r.ncCap).replace('+', '');
      case 'cash': case 'nc': return r[k] == null ? '–' : nf(0).format(r[k]);
      case 'cap': return r.cap == null ? '–' : nf(0).format(r.cap);
      default: return '';
    }
  }
  function draw() {
    notes.replaceChildren(...PRESETS.filter((p) => on.has(p.k)).map((p) => h('div', {}, h('b', {}, p.label + ': '), p.note)));
    let L = rows.filter((r) => (!grp || r.grp === grp) && (!q || r.c.includes(q)) && PRESETS.every((p) => !on.has(p.k) || p.f(r)));
    L = L.sort((a, b) => { const x = a[sortK], y = b[sortK]; if (typeof x === 'string' || typeof y === 'string') return String(x).localeCompare(String(y), 'vi') * sortD;
      const nx = x == null || !isFinite(x), ny = y == null || !isFinite(y); if (nx || ny) return nx - ny; return (x - y) * sortD; });
    count.textContent = `${L.length} mã`;
    const t = h('table'), hr = h('tr');
    COLS.forEach(([k, l]) => { const th = h('th', { class: (k === 'c' || k === 'grp' ? 'l ' : '') + 'sc-th' + (k === sortK ? ' on' : '') }, l + (k === sortK ? (sortD < 0 ? ' ↓' : ' ↑') : ''));
      th.onclick = () => { if (sortK === k) sortD = -sortD; else { sortK = k; sortD = k === 'c' || k === 'grp' || k === 'pe' || k === 'pb' ? 1 : -1; } draw(); }; hr.append(th); });
    t.append(h('thead', {}, hr));
    const tb = h('tbody');
    L.forEach((r) => { const tr = h('tr'); COLS.forEach(([k]) => tr.append(h('td', k === 'c' || k === 'grp' ? { class: 'l' } : {}, cell(r, k)))); tb.append(tr); });
    if (!L.length) tb.append(h('tr', {}, h('td', { class: 'l', colspan: String(COLS.length) }, 'Không có mã nào thỏa tất cả điều kiện đang chọn.')));
    t.append(tb); tw.replaceChildren(t);
  }
  draw();
}
