// Luồng riêng đọc chữ trong ảnh chụp. Tải bộ đọc xong thì khóa mọi đường gọi mạng rồi mới nhận ảnh. Ảnh chỉ nằm trong bộ nhớ của luồng này.
import * as ort from './doc/ort.wasm.min.mjs';
import {moBoDoc} from './doc_chu.js';

let bo, anh;          // anh: ảnh vừa đọc, đã xoay đúng chiều, giữ lại để cắt từng chỗ cho bác sĩ so
const mo = (async () => {
  ort.env.wasm.numThreads = 1; ort.env.wasm.proxy = false;
  ort.env.wasm.wasmPaths = new URL('./doc/', import.meta.url).href;
  bo = await moBoDoc(ort, async t => new Uint8Array(await (await fetch('./doc/' + t)).arrayBuffer()));
  const cam = () => { throw new Error('MANG_BI_CHAN'); };
  for (const ten of ['fetch', 'XMLHttpRequest', 'WebSocket', 'EventSource', 'WebTransport', 'importScripts'])
    if (ten in self) Object.defineProperty(self, ten, {value: cam, writable: false, configurable: false});
})();

// Cắt một khung chữ nghiêng, xoay về ngang cho vừa ``rong`` × ``cao`` điểm ảnh; ``le``: phần lấy thêm ở hai đầu, tính theo chiều cao chữ.
function cat(k, rong, cao, le) {
  if (!k) return null;
  const g = Math.atan2(k[3] - k[1], k[2] - k[0]), w = Math.hypot(k[2] - k[0], k[3] - k[1]), h = Math.hypot(k[6] - k[0], k[7] - k[1]), W = w + 2 * le * h, H = 1.2 * h, t = Math.min(rong / W, cao / H);
  const c = new OffscreenCanvas(Math.max(1, Math.round(W * t)), Math.max(1, Math.round(H * t))), b = c.getContext('2d');
  b.imageSmoothingQuality = 'high'; b.scale(t, t); b.translate(le * h, .1 * h); b.rotate(-g); b.translate(-k[0], -k[1]); b.drawImage(anh, 0, 0);
  return c.transferToImageBitmap();
}

self.onmessage = async ({data}) => {
  const {ma} = data;
  try {
    await mo;
    if (data.viec === 'doc') {
      const {to, ...r} = await bo.docAnh(data.anh, (da, tong) => postMessage({ma, da, tong}));
      data.anh.close?.(); anh = to;
      postMessage({ma, kq: r});
    } else if (data.viec === 'cat') {
      const kq = data.khung.map(([ten, so]) => [cat(ten, 480, 72, .2), cat(so, 330, 90, .6)]).concat(data.dong.map(k => [cat(k, 900, 72, .2)]));          // mảnh có tên chỉ số, mảnh có con số; rồi các dòng có ngày giờ
      postMessage({ma, kq}, kq.flat().filter(Boolean));
    } else if (data.viec === 'quen') { anh = null; postMessage({ma, kq: true}); }
  } catch (e) { postMessage({ma, loi: String(e && e.message || e)}); }
};
