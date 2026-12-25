// Luồng riêng đọc chữ trong một tấm ảnh, chạy hai lượt: luồng mang tên «tim» tìm các dòng chữ, luồng «doc» đọc từng dòng.
// Tải bộ đọc xong thì khóa mọi đường gọi mạng rồi mới nhận ảnh. Ảnh chỉ nằm trong bộ nhớ, xong việc thì trả lại nơi gọi.
import * as ort from './doc/ort.wasm.min.mjs';
import {moTim, moDoc, khoaMang} from './doc_chu.js';

const TIM = self.name === 'tim', mo = (async () => {
  ort.env.wasm.numThreads = 1; ort.env.wasm.proxy = false; ort.env.wasm.wasmPaths = new URL('./doc/', import.meta.url).href;
  const viec = await (TIM ? moTim : moDoc)(ort, async t => new Uint8Array(await (await fetch('./doc/' + t)).arrayBuffer()));
  khoaMang(); return viec;
})();
mo.then(() => postMessage({san: true}), () => postMessage({san: false}));

self.onmessage = async ({data: {anh, khung}}) => {
  try {
    const viec = await mo, kq = TIM ? {khung: await viec(anh), anh} : await viec(anh, khung, (da, tong) => postMessage({da, tong}));
    postMessage({kq}, [kq.anh]);
  } catch (e) { postMessage({loi: String(e && e.message || e)}); }
};
