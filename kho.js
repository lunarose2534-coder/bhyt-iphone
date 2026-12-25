// Kho trong máy (IndexedDB): gói phần mềm và các báo cáo. Không có gì ở đây được gửi đi.
const mo = new Promise((ok, hong) => {
  const y = indexedDB.open('ra-ho-so', 1);
  y.onupgradeneeded = () => { y.result.createObjectStore('goi'); y.result.createObjectStore('bao_cao', {keyPath: 'id'}); };
  y.onsuccess = () => ok(y.result);
  y.onerror = () => hong(y.error);
});
async function lam(bang, kieu, viec) {
  const db = await mo;
  return new Promise((ok, hong) => {
    const t = db.transaction(bang, kieu), y = viec(t.objectStore(bang));
    t.oncomplete = () => ok(y.result);
    t.onerror = t.onabort = () => hong(t.error || y.error || new Error('KHO_TU_CHOI'));
  });
}
export const layGoi = () => lam('goi', 'readonly', k => k.get('goi'));
export const catGoi = goi => lam('goi', 'readwrite', k => k.put(goi, 'goi'));
export const layNhap = () => lam('goi', 'readonly', k => k.get('nhap'));          // bệnh án đang ghép từ ảnh, nằm cùng bảng để khỏi đổi phiên bản kho
export const catNhap = n => lam('goi', 'readwrite', k => k.put(n, 'nhap'));
export const xoaNhap = () => lam('goi', 'readwrite', k => k.delete('nhap'));
export const catBaoCao = b => lam('bao_cao', 'readwrite', k => k.put(b));
export const cacBaoCao = () => lam('bao_cao', 'readonly', k => k.getAll());
export const xoaBaoCao = id => lam('bao_cao', 'readwrite', k => k.delete(id));
export const xoaHet = () => lam('bao_cao', 'readwrite', k => k.clear());
