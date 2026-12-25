// Luồng riêng đọc chữ trong một tấm ảnh. Tải bộ đọc xong thì khóa mọi đường gọi mạng rồi mới nhận ảnh. Ảnh chỉ nằm trong bộ nhớ; đọc xong thì trả lại nơi gọi, đã xoay đúng chiều.
import * as ort from './doc/ort.wasm.min.mjs';
import {moBoDoc, khoaMang} from './doc_chu.js';

const mo = (async () => {
  ort.env.wasm.numThreads = 1; ort.env.wasm.proxy = false; ort.env.wasm.wasmPaths = new URL('./doc/', import.meta.url).href;
  const bo = await moBoDoc(ort, async t => new Uint8Array(await (await fetch('./doc/' + t)).arrayBuffer()));
  khoaMang(); return bo;
})();
mo.then(() => postMessage({san: true}), () => postMessage({san: false}));

self.onmessage = async ({data: {anh}}) => {
  try {
    const {to, ...kq} = await (await mo).docAnh(anh, (da, tong) => postMessage({da, tong})); kq.anh = to.transferToImageBitmap();
    postMessage({kq}, [kq.anh]);
  } catch (e) { postMessage({loi: String(e && e.message || e)}); }
};
