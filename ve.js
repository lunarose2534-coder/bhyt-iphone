// Vài hàm nhỏ để dựng giao diện. Chữ luôn đi qua textContent, không bao giờ thành mã HTML.
export const $ = id => document.getElementById(id);
export const hien = (id, co) => { $(id).hidden = !co; };
export function tao(the, thuoc = {}, ...con) {
  const e = document.createElement(the);
  for (const [k, v] of Object.entries(thuoc)) if (v != null) k in e && k !== 'list' ? e[k] = v : e.setAttribute(k, v);
  e.append(...con.filter(c => c != null && c !== false));
  return e;
}
// Mảnh ảnh đã cắt (ImageBitmap) → phần tử để đặt lên màn
export const manh = (b, lop) => { const c = tao('canvas', {className: lop, 'aria-hidden': 'true'}); if (b) { c.width = b.width; c.height = b.height; c.getContext('bitmaprenderer').transferFromImageBitmap(b); } return c; };
// Dọn một vùng màn, trả ngay bộ nhớ của các mảnh ảnh trong đó thay vì chờ trình duyệt dọn
export const don = khung => { for (const c of khung.querySelectorAll('canvas')) c.width = c.height = 0; khung.replaceChildren(); };
export const nut = (chu, lop, lam, them = {}) => tao('button', {type: 'button', textContent: chu, className: lop, onclick: lam, ...them});

// Hàng nút chọn một trong vài thứ. Bấm lại vào nút đang chọn thì bỏ chọn, trừ khi ``giu``.
export function chonMot(cac, dang, khiDoi, {ten, giu} = {}) {
  const khung = tao('div', {className: 'chon_mot', role: 'radiogroup', 'aria-label': ten});
  const to = gt => { for (const n of khung.children) n.setAttribute('aria-checked', String(n.dataset.gt === gt)); };
  khung.append(...cac.map(c => {
    const n = nut(c.ten, '', () => { const moi = !giu && n.getAttribute('aria-checked') === 'true' ? '' : c.gt; to(moi); khiDoi(moi); }, {role: 'radio'});
    n.dataset.gt = c.gt; return n;
  }));
  khung.dat = to; to(dang || ''); return khung;
}
