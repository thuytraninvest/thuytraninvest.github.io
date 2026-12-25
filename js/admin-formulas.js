// Mục "Công thức": tra cứu toàn bộ công thức tính số liệu trên web (theo từng ngành) + tải về file Excel.
import { $, el } from './lib/dom.js?v=202612252143';

let F = null, sec = 0;

function render() {
  const s = F.sectors[sec], q = $('fx-q').value.trim().toLowerCase();
  $('fx-note').textContent = s.note;
  const hasY = s.items.some((x) => x.readY);
  const t = el('table', { class: 'bc-tbl fx-tbl' }), h = el('tr');
  ['Chỉ tiêu', hasY ? 'Công thức theo quý' : 'Công thức', ...(hasY ? ['Công thức theo năm'] : [])].forEach((x) => h.appendChild(el('th', {}, x)));
  t.appendChild(h);
  s.items.filter((x) => !q || (x.name + ' ' + x.read + ' ' + (x.readY || '')).toLowerCase().includes(q)).forEach((x) => {
    const tr = el('tr');
    tr.appendChild(el('td', { class: 'b' }, x.name));
    const td = el('td'); td.appendChild(el('div', {}, x.read || '—'));
    if (x.f) td.appendChild(el('code', { class: 'fx-raw' }, x.f));
    tr.appendChild(td);
    if (hasY) {
      const ty = el('td'); ty.appendChild(el('div', {}, x.readY || '—'));
      if (x.fY) ty.appendChild(el('code', { class: 'fx-raw' }, x.fY));
      if (x.fix) ty.appendChild(el('div', { class: 'fx-fix' }, x.fix));
      tr.appendChild(ty);
    }
    t.appendChild(tr);
  });
  $('fx-list').replaceChildren(t);
}

function download() {
  const wb = window.XLSX.utils.book_new();
  for (const s of F.sectors) {
    const rows = [[s.name], [s.note], [], ['Chỉ tiêu', 'Công thức theo quý (diễn giải)', 'Công thức theo năm (diễn giải)', 'Công thức Excel theo quý', 'Công thức Excel theo năm', 'Ghi chú']];
    s.items.forEach((x) => rows.push([x.name, x.read || '', x.readY || '', x.f || '', x.fY || '', x.fix || '']));
    const ws = window.XLSX.utils.aoa_to_sheet(rows);
    ws['!cols'] = [{ wch: 38 }, { wch: 70 }, { wch: 70 }, { wch: 50 }, { wch: 50 }, { wch: 40 }];
    window.XLSX.utils.book_append_sheet(wb, ws, s.name.slice(0, 31));
  }
  window.XLSX.writeFile(wb, `ThuyTranInvest_cong_thuc_${F.generated}.xlsx`);
}

export async function initFormulas() {
  try { F = await (await fetch('data/engine/formulas.json', { cache: 'no-store' })).json(); }
  catch { $('fx-list').textContent = 'Chưa có file công thức.'; return; }
  const sel = $('fx-sec');
  F.sectors.forEach((s, i) => sel.appendChild(el('option', { value: String(i) }, `${s.name} (${s.items.length})`)));
  sel.onchange = () => { sec = +sel.value; render(); };
  $('fx-q').oninput = render; $('fx-dl').onclick = download;
  render();
}
