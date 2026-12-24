// Cấu hình ngành Ngân hàng

export default {
  slug: 'ngan-hang', key: 'bank', label: 'Ngân hàng', title: 'Toàn cảnh ngành Ngân hàng', ent: 'ngân hàng',
  refLabel: 'TB ngành', note: 'Các tỷ lệ (NIM, ROE, ROA, CIR…) tính theo 4 quý gần nhất; ROE = LNST cổ đông mẹ 4 quý / VCSH công ty mẹ bình quân 4 mốc cuối quý. Số toàn ngành và TB ngành của các tỷ lệ: bình quân có trọng số theo quy mô (từ 2022).',
  tabs: [['nganh', 'Ngành'], ['co-cau', 'Cơ cấu'], ['chi-tiet', 'Chi tiết'], ['so-sanh', 'So sánh']], // bỏ Tổng quan, dựng theo các sheet Excel
  xl: 'bank_charts', excelTB: true, cmpAll: true,
  def: 'MBB', cmp: ['MBB', 'TCB', 'VPB'], cmpMetric: 'ROE (%)', rank: 'ROE (%)',
  lowerBetter: ['NPL (%)', 'CIR (%)', 'COF (%)', 'Nợ nhóm 2 (%)', 'Nợ xấu hình thành mới (%)', 'Chi phí dự phòng / TOI (%)',
    'Nợ dưới tiêu chuẩn (%)', 'Nợ nghi ngờ (%)', 'Nợ có khả năng mất vốn (%)', 'Lãi dự thu / Tổng tài sản (%)', 'Lãi dự thu / VCSH (%)'],
  ovKpis: [], // bỏ ô số liệu toàn ngành (dữ liệu không đủ toàn ngành)
  rankList: ['ROE (%)', 'NIM (%)', 'CASA (%)', 'Lợi nhuận trước thuế (PBT)', 'Tăng trưởng tín dụng YTD (%)', 'Tăng trưởng tiền gửi YTD (%)', 'NPL (%)', 'Nợ nhóm 2 (%)', 'CIR (%)', 'COF (%)', 'LLR (%)'],
  cols: [
    { k: 'TTS', h: 'Tổng TS (tỷ)', snap: 'TTS', u: 'tỷ' }, { k: 'CV', h: 'Cho vay KH (tỷ)', snap: 'CV', u: 'tỷ' },
    { k: 'PBT', h: 'LNTT quý (tỷ)', snap: 'PBT', u: 'tỷ' }, { k: 'PBT_YoY', h: 'LNTT YoY', snap: 'PBT_YoY', u: 'chg' },
    { k: 'NIM (%)', h: 'NIM' }, { k: 'CASA (%)', h: 'CASA' }, { k: 'ROE (%)', h: 'ROE' }, { k: 'NPL (%)', h: 'NPL' },
    { k: 'CIR (%)', h: 'CIR' }, { k: 'Tăng trưởng tín dụng YTD (%)', h: 'Tín dụng YTD' }],
  sortKey: 'PBT',
  kpis: ['ROE (%)', 'NIM (%)', 'CASA (%)', 'NPL (%)', 'CIR (%)', 'Lợi nhuận trước thuế (PBT)'],
  kpiLabels: { 'Lợi nhuận trước thuế (PBT)': 'LNTT' },
  cmpKeys: ['ROE (%)', 'ROA (%)', 'NIM (%)', 'CASA (%)', 'COF (%)', 'CIR (%)', 'NPL (%)', 'Nợ nhóm 2 (%)', 'LLR (%)', 'Tăng trưởng tín dụng YTD (%)', 'LDR (%)', 'Lợi nhuận trước thuế (PBT)'],
  aggDefault: (unit) => (unit === '%' ? 'last' : 'sum'),
};
