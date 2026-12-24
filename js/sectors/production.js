// Cấu hình nhóm Sản xuất — dựng từ File Sản xuất (BCTC từng mã, tính lại theo công thức của file)
export default {
  slug: 'san-xuat', key: 'production', label: 'Sản xuất', title: 'Doanh nghiệp sản xuất', ent: 'doanh nghiệp',
  refLabel: '', note: 'Số liệu theo quý, đơn vị tỷ đồng; ROE = LNST cổ đông mẹ 4 quý gần nhất / VCSH cổ đông mẹ bình quân 4 mốc cuối quý; ROA = LN ròng 4 quý / tổng tài sản bình quân 4 mốc; các chỉ tiêu khác tính theo công thức của file dữ liệu.',
  tabs: [['chi-tiet', 'Chi tiết'], ['so-sanh', 'So sánh']],
  xl: 'production_charts', cmpAll: true,
  def: 'HPG', cmp: ['HPG', 'FPT', 'VNM'], cmpMetric: 'Doanh thu thuần', rank: 'Doanh thu thuần',
  lowerBetter: ['NỢ/VỐN CHỦ (D/E)', '(Vay NH + DH)/VCSH', 'Số ngày phải thu (DSO)', 'Số ngày tồn kho (DIO)', 'Kỳ lưu chuyển tiền mặt (CCC)', 'CP bán hàng & QLDN / Doanh thu'],
  ovKpis: [], rankList: [], cols: [], sortKey: 'Doanh thu thuần',
  kpis: ['Doanh thu thuần', 'Lợi nhuận ròng', 'Biên LN gộp', 'ROE', 'NỢ/VỐN CHỦ (D/E)', 'Hàng tồn kho'],
  kpiLabels: { 'Lợi nhuận ròng': 'LNST', 'NỢ/VỐN CHỦ (D/E)': 'Nợ/VCSH' },
  cmpKeys: ['Doanh thu thuần', 'Lợi nhuận gộp', 'Lợi nhuận ròng', 'Biên LN gộp', 'Biên LN ròng', 'ROA', 'ROE',
    'Tăng trưởng doanh thu YoY', 'Tăng trưởng LNST YoY', 'NỢ/VỐN CHỦ (D/E)', '(Vay NH + DH)/VCSH', 'Hàng tồn kho', 'Vòng quay hàng tồn kho',
    'Số ngày phải thu (DSO)', 'Số ngày tồn kho (DIO)', 'Kỳ lưu chuyển tiền mặt (CCC)', 'CFO'],
  aggDefault: (unit) => (unit === 'tỷ' ? 'sum' : 'last'),
};
