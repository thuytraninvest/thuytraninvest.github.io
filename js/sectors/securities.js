// Cấu hình ngành Chứng khoán
import { el, tableCard } from '../lib/dom.js?v=202701011523';
import { fmt, nf0, nf2, qLabel } from '../lib/format.js?v=202701011523';
import { C, draw, chartCard, barDs, lineDs, axisOpts, xCat, yCat, tipLabel, seriesTable, legendItem } from '../lib/charts.js?v=202701011523';

export default {
  slug: 'chung-khoan', key: 'securities', label: 'Chứng khoán', title: 'Toàn cảnh ngành Chứng khoán', ent: 'công ty chứng khoán',
  refLabel: 'TB ngành', excelTB: false, noTB: true, // bỏ trung bình ngành (danh sách CTCK không đại diện toàn ngành)
  tabs: [['tong-quan', 'Tổng quan'], ['chi-tiet', 'Chi tiết'], ['so-sanh', 'So sánh']], // B209: thêm tab Tổng quan (thị trường & ngành)
  // // bỏ tab Ngành (16/12 Khoa: 18 CTCK không đại diện ngành, không cộng gộp)
  cmpAll: true, xl: 'securities_charts', note: 'ROE, ROA quy năm theo 4 quý gần nhất (LNST 4 quý / bình quân 4 mốc cuối quý); biên lợi nhuận tính theo từng quý.',
  def: 'SSI', cmp: ['SSI', 'VCK', 'KAI'], cmpMetric: 'Margin spread (%)', rank: 'ROE (%)', lowerBetter: ['Funding cost (%)'],
  combos: [{ bar: 'Dư nợ margin', line: 'Tỷ lệ margin ĐANG CHO VAY (%)', title: 'Dư nợ margin', lineLabel: 'Tăng trưởng YoY', yoy: true }], // B108 (Khoa 18/12): đường = tăng trưởng dư nợ margin YoY (tỷ lệ margin đang cho vay đã có chart riêng)
  ovKpis: [], // bỏ ô số liệu toàn ngành (dữ liệu không đủ toàn ngành)
  // 19 chỉ số của sheet "Vị thế" (thứ tự như Excel) + các chỉ số đã có
  rankList: ['Tăng trưởng LNTT YoY (%)', 'Tỷ trọng DT môi giới (%)', 'Tăng trưởng tài sản tự doanh (%)', 'ROA (%)', 'ROE (%)',
    'Tăng trưởng doanh thu YoY (%)', 'Biên LN môi giới (%)', 'Tăng trưởng LNST YoY (%)', 'Biên LNTT (%)', // 'Dư nợ margin' đã gộp vào chart Tăng trưởng margin
    'Biên LN tự doanh (%)', 'Margin spread (%)', 'Tăng trưởng margin (%)', 'Biên LNST (%)', 'Biên lợi nhuận gộp (%)',
    'Tỷ lệ margin ĐANG CHO VAY (%)', 'LN môi giới', 'LN cho vay', 'LN tự doanh',
    'Margin rate (%)', 'Funding cost (%)', 'Take rate cổ phiếu (%)', 'Take rate môi giới (%)', 'Tự doanh / VCSH', 'Tổng tài sản / VCSH (%)'],
  cols: [
    { k: 'TTS', h: 'Tổng TS (tỷ)', snap: 'TTS', u: 'tỷ' }, { k: 'VCSH', h: 'VCSH (tỷ)', snap: 'VCSH', u: 'tỷ' },
    { k: 'MARGIN', h: 'Dư nợ margin (tỷ)', snap: 'MARGIN', u: 'tỷ' }, { k: 'MARGIN_VCSH', h: 'Margin/VCSH', snap: 'MARGIN_VCSH', u: '%' },
    { k: 'DT', h: 'DT hoạt động quý', snap: 'DT', u: 'tỷ' }, { k: 'PBT', h: 'LNTT quý (tỷ)', snap: 'PBT', u: 'tỷ' },
    { k: 'PBT_YoY', h: 'LNTT YoY', snap: 'PBT_YoY', u: 'chg' }, { k: 'ROE (%)', h: 'ROE (4 quý)' },
    { k: 'Margin spread (%)', h: 'Margin spread' }, { k: 'Take rate cổ phiếu (%)', h: 'Take rate CP' }],
  sortKey: 'MARGIN',
  kpis: ['ROE (%)', 'Biên LNTT (%)', 'Dư nợ margin', 'Margin spread (%)', 'Tỷ trọng DT môi giới (%)', 'Tự doanh / VCSH'],
  cmpKeys: ['ROE (%)', 'ROA (%)', 'Biên LNTT (%)', 'Dư nợ margin', 'Margin rate (%)', 'Funding cost (%)', 'Margin spread (%)',
    'Tỷ trọng DT môi giới (%)', 'Take rate cổ phiếu (%)', 'Take rate môi giới (%)', 'Tài sản tự doanh', 'Tự doanh / VCSH', 'Tổng tài sản / VCSH (%)'],
  yAgg: {
    sum: ['LN cho vay', 'CP mảng cho vay', 'LN môi giới', 'DT tự doanh', 'LN tự doanh', 'EPS cơ bản'],
    last: ['ROE (%)', 'ROA (%)', 'Tổng tài sản / VCSH (%)', 'Nợ phải trả / VCSH (%)', 'Tự doanh / Tổng tài sản', 'Tự doanh / VCSH', 'Tỷ lệ margin ĐANG CHO VAY (%)',
      'Dư nợ margin', 'Tài sản tự doanh', 'FVTPL', 'HTM', 'AFS', 'VCSH thuộc về cổ đông công ty mẹ', 'BVPS'],
  },
  aggDefault: (unit) => (unit === '%' ? 'avg' : 'sum'),
  // detailExtras: bỏ (16/12) — 'Lợi nhuận theo mảng' và 'Quy mô quý gần nhất' trùng với các biểu đồ Chi tiết phía trên
};

function detailExtras(box, code, D) {
  const s = (D.snapshot || []).find((x) => x.code === code);
  if (!s || s.LN_MG == null) return;
  box.appendChild(el('div', { class: 'section-t' }, `Cơ cấu lợi nhuận ${qLabel(D.asOf)}`));
  const g = el('div', { class: 'grid g2' }); box.appendChild(g);
  const parts = [['Môi giới', s.LN_MG], ['Cho vay margin', s.LN_CV], ['Tự doanh FVTPL', s.LN_FVTPL], ['Tự doanh HTM', s.LN_HTM], ['Tự doanh AFS', s.LN_AFS], ['Khác', s.LN_KHAC]];
  chartCard(g, 'dx-mix', 'Lợi nhuận theo mảng', 'tỷ đồng, có thể âm');
  draw('dx-mix', {
    type: 'bar', data: { labels: parts.map((p) => p[0]), datasets: [{ ...barDs('Lợi nhuận', parts.map((p) => p[1]), C.s[0]), borderSkipped: false }] },
    options: { indexAxis: 'y', scales: { y: { ...yCat, ticks: { color: C.text } }, x: axisOpts('tỷ') }, plugins: { tooltip: { callbacks: { label: (c) => ` ${fmt(c.parsed.x, 'tỷ')} tỷ` } } } },
  }, { head: ['Mảng', 'Lợi nhuận (tỷ)'], rows: parts.map((p) => [p[0], fmt(p[1], 'tỷ')]) });
  tableCard(g, 'Quy mô quý gần nhất', 'tỷ đồng', ['Chỉ tiêu', code], [
    ['Tổng tài sản', fmt(s.TTS, 'tỷ')], ['Vốn chủ sở hữu', fmt(s.VCSH, 'tỷ')], ['Dư nợ margin', fmt(s.MARGIN, 'tỷ')],
    ['Margin / VCSH', fmt(s.MARGIN_VCSH, '%')], ['FVTPL', fmt(s.FVTPL, 'tỷ')], ['HTM', fmt(s.HTM, 'tỷ')], ['AFS', fmt(s.AFS, 'tỷ')],
    ['Doanh thu hoạt động', fmt(s.DT, 'tỷ')], ['LNTT', fmt(s.PBT, 'tỷ')]]);
}
