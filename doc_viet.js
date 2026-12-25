// Luồng riêng cho một trong hai bộ đọc chữ tiếng Việt có dấu, chỉ mở khi ảnh là tờ điều trị. Tải bộ đọc xong thì khóa mọi đường gọi mạng rồi mới nhận chữ.
// Luồng mang tên «tu»: Tesseract đọc theo từ; tên khác: AsterNet đọc theo nét.
import {moDocViet, moDocTu, khoaMang} from './doc_chu.js';

const tai = async t => new Uint8Array(await (await fetch('./doc/' + t)).arrayBuffer());
const mo = (async () => {
  let doc;
  if (self.name === 'tu') {
    let Loi; self.define = Object.assign((_, lay) => { Loi = lay(); }, {amd: true});          // tệp này viết theo lối cũ, trao lõi ra qua «define»
    await import('./doc/tesseract-core-simd-lstm.js'); doc = await moDocTu(Loi, tai);
  } else {
    const ort = await import('./doc/ort.wasm.min.mjs');
    ort.env.wasm.numThreads = 1; ort.env.wasm.proxy = false; ort.env.wasm.wasmPaths = new URL('./doc/', import.meta.url).href;
    doc = await moDocViet(ort, tai);
  }
  khoaMang(); return doc;
})();
mo.then(() => postMessage({san: true}), () => postMessage({san: false}));

self.onmessage = async ({data: {dai}}) => {
  try {
    const doc = await mo, kq = [];
    for (const [i, d] of dai.entries()) { kq.push(await doc(d)); postMessage({da: i + 1, tong: dai.length}); }
    postMessage({kq});
  } catch (e) { postMessage({loi: String(e && e.message || e)}); }
};
