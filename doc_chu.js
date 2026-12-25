// Đọc chữ trong ảnh chụp, chạy hẳn trong máy: tìm dòng chữ, nắn thẳng từng dòng, đọc bằng hai bộ khác nhau rồi trả cả hai để nơi dùng so chéo.
// Tệp này chỉ nhìn ra chữ và chỗ của chữ. Chữ nào là chỉ số gì thì phần mềm trong gói quyết định.
// Bộ tìm và hai bộ đọc: PP-OCRv6 (Apache-2.0), chạy bằng onnxruntime-web (MIT).

const CANH_TIM = 1280, CANH_LON = 1920, CHU_NHO = .0125;          // cạnh dài của ảnh đưa vào bộ tìm; chữ thấp hơn .0125 lần cạnh dài (chụp cả màn hình ở cỡ 100%) thì tìm lại trên ảnh lớn hơn
const NGUONG = .3, DIEM_KHUNG = .5, NO = 1.6, CAO = 48;

// --------------------------------------------------------------- hình học

function baoLoi(p) {                 // bao lồi, p đã xếp theo x rồi y
  const o = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]), nua = q => {
    const r = [];
    for (const x of q) { while (r.length > 1 && o(r[r.length - 2], r[r.length - 1], x) <= 0) r.pop(); r.push(x); }
    r.pop(); return r;
  };
  return p.length < 3 ? p : [...nua(p), ...nua([...p].reverse())];
}

// Hình chữ nhật nhỏ nhất ôm mọi điểm → {x, y (tâm), r (cạnh dài), c (cạnh ngắn), g (góc của cạnh dài, radian)}
function chuNhat(diem) {
  const h = baoLoi(diem); let tot = null;
  for (let i = 0; i < h.length; i++) {
    const [ax, ay] = h[i], [bx, by] = h[(i + 1) % h.length], d = Math.hypot(bx - ax, by - ay);
    if (!d) continue;
    const ux = (bx - ax) / d, uy = (by - ay) / d;
    let a0 = Infinity, a1 = -Infinity, b0 = Infinity, b1 = -Infinity;
    for (const [x, y] of h) { const a = x * ux + y * uy, b = y * ux - x * uy; a0 = Math.min(a0, a); a1 = Math.max(a1, a); b0 = Math.min(b0, b); b1 = Math.max(b1, b); }
    const dt = (a1 - a0) * (b1 - b0);
    if (!tot || dt < tot.dt) { const m = (a0 + a1) / 2, n = (b0 + b1) / 2; tot = {dt, x: m * ux - n * uy, y: m * uy + n * ux, r: a1 - a0, c: b1 - b0, g: Math.atan2(uy, ux)}; }
  }
  if (!tot) { const [x, y] = diem[0]; tot = {x, y, r: 1, c: 1, g: 0}; }
  if (tot.r < tot.c) { [tot.r, tot.c] = [tot.c, tot.r]; tot.g += Math.PI / 2; }
  while (tot.g > Math.PI / 2) tot.g -= Math.PI;
  while (tot.g <= -Math.PI / 2) tot.g += Math.PI;
  return tot;
}

const goc4 = ({x, y, r, c, g}) => {
  const a = Math.cos(g) * r / 2, b = Math.sin(g) * r / 2, m = -Math.sin(g) * c / 2, n = Math.cos(g) * c / 2;
  return [x - a - m, y - b - n, x + a - m, y + b - n, x + a + m, y + b + n, x - a + m, y - b + n];
};

// Từ bản đồ «chỗ này có chữ» → các khung dòng chữ, đã nới ra cho trọn nét
export function khungChu(xs, w, h) {
  const m = new Uint8Array(w * h), ra = [], ngan = new Int32Array(w * h);
  for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++)
    if (xs[i] > NGUONG) { m[i] = 1; if (x + 1 < w) m[i + 1] = 1; if (y + 1 < h) { m[i + w] = 1; if (x + 1 < w) m[i + w + 1] = 1; } }
  for (let bat = 0; bat < m.length; bat++) {
    if (m[bat] !== 1) continue;
    let n = 0; ngan[n++] = bat; m[bat] = 2;
    const trai = new Map(), phai = new Map(); let so = 0, rieng = 0;
    while (n) {
      const i = ngan[--n], x = i % w, y = (i - x) / w; so++; rieng += xs[i];
      if (!(trai.get(y) <= x)) trai.set(y, x);
      if (!(phai.get(y) >= x)) phai.set(y, x);
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const u = x + dx, v = y + dy;
        if (u >= 0 && v >= 0 && u < w && v < h && m[v * w + u] === 1) { m[v * w + u] = 2; ngan[n++] = v * w + u; }
      }
    }
    if (so < 12) continue;
    const d = []; for (const [y, x] of trai) d.push([x, y]); for (const [y, x] of phai) d.push([x, y]);
    const k = chuNhat(d.sort((a, b) => a[0] - b[0] || a[1] - b[1]));
    if (k.c < 3) continue;
    let tong = 0, dem = 0;
    const cg = Math.cos(k.g), sg = Math.sin(k.g), bx = Math.abs(cg) * k.r / 2 + Math.abs(sg) * k.c / 2, by = Math.abs(sg) * k.r / 2 + Math.abs(cg) * k.c / 2;
    for (let y = Math.max(0, Math.floor(k.y - by)); y <= Math.min(h - 1, k.y + by); y++) for (let x = Math.max(0, Math.floor(k.x - bx)); x <= Math.min(w - 1, k.x + bx); x++) {
      const a = (x - k.x) * cg + (y - k.y) * sg, b = (y - k.y) * cg - (x - k.x) * sg;
      if (Math.abs(a) <= k.r / 2 && Math.abs(b) <= k.c / 2) { tong += xs[y * w + x]; dem++; }
    }
    if (tong / Math.max(1, dem) < DIEM_KHUNG && !(k.r > 3 * k.c && rieng / so >= DIEM_KHUNG)) continue;          // dòng dài chữ nhỏ: khung chữ nhật lẫn nhiều nền nên điểm trung bình thấp, tính riêng phần có chữ thì vẫn cao
    const them = k.r * k.c * NO / (k.r + k.c);      // = 2 × diện tích × NO / chu vi
    ra.push({...k, r: k.r + them, c: k.c + them, diem: tong / dem});
  }
  return ra;
}

// --------------------------------------------------------------- ảnh

// Cắt một khung nghiêng thành dải ngang cao ``cao`` điểm ảnh, không dài quá ``dai``. Ảnh to hơn dải thì lấy trung bình nhiều điểm để không vỡ nét.
export function catDai(anh, k, lat = false, cao = CAO, dai = Infinity) {
  const {data, width: W, height: H} = anh, that = Math.max(8, Math.round(k.r * cao / k.c)), rong = Math.min(dai, that), ep = that / rong, ra = new Uint8ClampedArray(rong * cao * 3);
  const t = k.c / cao, n = Math.max(1, Math.min(4, Math.round(t))), g = k.g + (lat ? Math.PI : 0), cg = Math.cos(g) * t, sg = Math.sin(g) * t;
  const x0 = k.x - that / 2 * cg + cao / 2 * sg, y0 = k.y - that / 2 * sg - cao / 2 * cg;
  for (let v = 0, o = 0; v < cao; v++) for (let u = 0; u < rong; u++, o += 3) {
    let r = 0, gr = 0, b = 0;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      const p = (u + (i + .5) / n) * ep, q = v + (j + .5) / n;
      const x = Math.min(W - 1.001, Math.max(0, x0 + p * cg - q * sg - .5)), y = Math.min(H - 1.001, Math.max(0, y0 + p * sg + q * cg - .5));
      const xi = x | 0, yi = y | 0, fx = x - xi, fy = y - yi, a = (yi * W + xi) * 4, c = a + W * 4, w1 = (1 - fx) * (1 - fy), w2 = fx * (1 - fy), w3 = (1 - fx) * fy, w4 = fx * fy;
      r += data[a] * w1 + data[a + 4] * w2 + data[c] * w3 + data[c + 4] * w4;
      gr += data[a + 1] * w1 + data[a + 5] * w2 + data[c + 1] * w3 + data[c + 5] * w4;
      b += data[a + 2] * w1 + data[a + 6] * w2 + data[c + 2] * w3 + data[c + 6] * w4;
    }
    ra[o] = r / (n * n); ra[o + 1] = gr / (n * n); ra[o + 2] = b / (n * n);
  }
  return {rong, cao, diem: ra};
}

// Vùng số tạm, dùng lại từ dòng này sang dòng khác. Cấp mảng mới cho từng dòng thì mỗi trang bỏ lại vài trăm MB, Safari chưa kịp dọn là đầy bộ nhớ.
const tam = {};
const muon = (ten, n) => { if (!(tam[ten]?.length >= n)) tam[ten] = new Float32Array(n + (n >> 1)); return tam[ten].subarray(0, n); };

// Độ nét của dải chữ: chỗ chuyển từ mực sang giấy gọn trong bao nhiêu điểm ảnh. Ảnh nhòe thì dấu thập phân mất trước tiên nên nơi dùng cần biết số này.
export function doNet({rong, cao, diem}) {
  const x = muon('x', rong * cao), xep = muon('y', rong * cao);
  for (let i = 0, j = 0; i < x.length; i++, j += 3) x[i] = .299 * diem[j] + .587 * diem[j + 1] + .114 * diem[j + 2];
  xep.set(x); xep.sort(); const tuong = xep[Math.floor(xep.length * .95)] - xep[Math.floor(xep.length * .03)];
  if (tuong < 8) return 0;
  const g = xep.subarray(0, (rong - 1) * cao);
  for (let v = 0, k = 0; v < cao; v++) for (let u = 1; u < rong; u++) g[k++] = Math.abs(x[v * rong + u] - x[v * rong + u - 1]);
  return Math.round(g.sort()[Math.floor(g.length * .98)] / tuong * 1e3) / 1e3;
}

// Khóa mọi đường gọi mạng của luồng đang chạy.
export function khoaMang() {
  const cam = () => { throw new Error('MANG_BI_CHAN'); };
  for (const ten of ['fetch', 'XMLHttpRequest', 'WebSocket', 'EventSource', 'WebTransport', 'importScripts'])
    if (ten in self) Object.defineProperty(self, ten, {value: cam, writable: false, configurable: false});
}

// Trả ngay bộ nhớ của tờ vẽ, ảnh điểm hay mảng số lớn đã dùng xong. Để Safari tự dọn thì mỗi ảnh chụp nằm lại cả trăm MB.
export function bo(...ds) { for (const d of ds) { const b = (d.data || d).buffer; if (b) b.transfer?.(0); else d.width = d.height = 0; } }
export const veTo = (w, h) => { const c = new OffscreenCanvas(w, h), b = c.getContext('2d', {willReadFrequently: true}); b.imageSmoothingEnabled = true; b.imageSmoothingQuality = 'high'; return [c, b]; };

// Tám số bốn góc (như ``dong[].k``) → lại thành khung {x, y, r, c, g}
export const tuGoc = k => ({x: (k[0] + k[2] + k[4] + k[6]) / 4, y: (k[1] + k[3] + k[5] + k[7]) / 4, r: (Math.hypot(k[2] - k[0], k[3] - k[1]) + Math.hypot(k[4] - k[6], k[5] - k[7])) / 2,
  c: (Math.hypot(k[6] - k[0], k[7] - k[1]) + Math.hypot(k[4] - k[2], k[5] - k[3])) / 2, g: Math.atan2(k[3] + k[5] - k[1] - k[7], k[2] + k[4] - k[0] - k[6])});

// Dải chữ → độ xám 0..255 với chữ đen trên nền trắng đều, hết bóng tay và vân màn hình. Nền ở mỗi chỗ là điểm sáng nhất quanh đó, lấy trung bình cho mượt.
function trangNen({rong: W, cao: H, diem}) {
  const n = W * H, x = muon('x', n), y = muon('y', n), z = muon('z', n);
  for (let i = 0, j = 0; i < n; i++, j += 3) x[i] = .299 * diem[j] + .587 * diem[j + 1] + .114 * diem[j + 2];
  const quet = (a, ra, buoc, dai, so, cach, r, lonNhat) => {          // cửa sổ trượt bán kính r dọc theo một chiều
    for (let d = 0; d < so; d++) for (let i = 0, tong = 0; i < dai; i++) {
      if (lonNhat) { let m = 0; for (let j = Math.max(0, i - r); j <= Math.min(dai - 1, i + r); j++) m = Math.max(m, a[d * cach + j * buoc]); ra[d * cach + i * buoc] = m; continue; }
      if (!i) for (let j = -r; j <= r; j++) tong += a[d * cach + Math.min(dai - 1, Math.max(0, j)) * buoc];
      else tong += a[d * cach + Math.min(dai - 1, i + r) * buoc] - a[d * cach + Math.max(0, i - r - 1) * buoc];
      ra[d * cach + i * buoc] = tong / (2 * r + 1);
    }
  }, k = Math.max(1, H >> 2);
  quet(x, y, 1, W, H, W, k, true); quet(y, z, W, H, W, 1, k, true); quet(z, y, 1, W, H, W, 2 * k, false); quet(y, z, W, H, W, 1, 2 * k, false);
  for (let i = 0; i < n; i++) x[i] = Math.min(255, x[i] / Math.max(1, z[i]) * 255);
  y.set(x); const toi = y.sort()[Math.floor(n * .02)], he = 255 / Math.max(30, 245 - toi);
  return Uint8ClampedArray.from(x, v => (v - toi) * he);
}

// Dải chữ đã làm trắng nền, thêm lề và đầu tệp PGM: thứ bộ đọc Tesseract nhận.
export function dungNen(dai, le = 12) {
  const x = trangNen(dai), {rong: W, cao: H} = dai, w = W + 2 * le, h = H + 2 * le, dau = new TextEncoder().encode(`P5\n${w} ${h}\n255\n`), ra = new Uint8Array(dau.length + w * h).fill(255);
  ra.set(dau); for (let v = 0; v < H; v++) ra.set(x.subarray(v * W, v * W + W), dau.length + (v + le) * w + le);
  return {pgm: ra, rong: W, le};
}

// --------------------------------------------------------------- bộ đọc

// ma: chữ chắc nhất ở từng bước (0 = không có chữ), chac: độ chắc của nó. Bỏ chữ lặp → {chu, tin: độ chắc từng chữ, vt: chỗ của từng chữ theo chiều dài dòng, 0..1}
function giaiMa(ma, chac, bang, tl) {
  const chu = [], tin = [], vt = [], T = ma.length;
  for (let t = 0, truoc = 0; t < T; t++) {
    const k = ma[t], c = Math.round(chac[t] * 1e3) / 1e3;
    if (k && k !== truoc) { chu.push(bang[k] ?? ''); tin.push(c); vt.push(Math.round((t + .5) / T * tl * 1e4) / 1e4); }
    else if (k && c > tin[tin.length - 1]) tin[tin.length - 1] = c;
    truoc = k;
  }
  return {chu, tin, vt};
}

const moMau = async (ort, tai, tep) => ort.InferenceSession.create(await tai(tep), {executionProviders: ['wasm'], graphOptimizationLevel: 'all'});

// Hai bộ đọc chữ tiếng Việt có dấu, chỉ dùng cho tờ điều trị. Mỗi bộ chạy ở một luồng nên trang đầy chữ không phải chờ gấp đôi.
export const DAI_VIET = 1020;          // AsterNet không nhận dòng dài hơn
export async function moDocViet(ort, tai) {          // AsterNet (MIT)
  const s = await moMau(ort, tai, 'doc_viet.onnx'), bang = ['', ...JSON.parse(new TextDecoder().decode(await tai('doc_viet.json')))];
  const chay = async ({rong, cao, diem}) => {
    const w = Math.ceil(rong / 4) * 4, n = w * cao, x = muon('vao', 3 * n).fill(1);
    for (let v = 0; v < cao; v++) for (let u = 0; u < rong; u++) { const i = v * w + u, j = (v * rong + u) * 3; x[i] = diem[j] / 127.5 - 1; x[n + i] = diem[j + 1] / 127.5 - 1; x[2 * n + i] = diem[j + 2] / 127.5 - 1; }
    const o = (await s.run({[s.inputNames[0]]: new ort.Tensor('float32', x, [1, 3, cao, w])}))[s.outputNames[0]], [T, , C] = o.dims, y = o.data, ma = [], chac = [];
    for (let t = 0; t < T; t++) { const z = t * C; let k = 0; for (let i = 1; i < C; i++) if (y[z + i] > y[z + k]) k = i; ma.push(k); chac.push(Math.exp(y[z + k])); }
    return giaiMa(ma, chac, bang, w / rong);
  };
  // Trên giấy thì đọc thẳng ảnh màu tốt hơn; trên ảnh chụp màn hình bộ này gần như không thấy chữ nếu chưa làm trắng nền. ``so``: số chữ mà bộ đọc nhỏ đã thấy ở dòng ấy.
  let trang = false;
  const lam = (d, co) => chay(co ? {...d, diem: trangNen(d).reduce((r, v, i) => { r[3 * i] = r[3 * i + 1] = r[3 * i + 2] = v; return r; }, new Uint8Array(3 * d.rong * d.cao))} : d);
  return async d => {
    let r = await lam(d, trang);
    if (r.chu.length < .5 * d.so) { const q = await lam(d, !trang); if (q.chu.length > r.chu.length) { r = q; trang = !trang; } }
    return r;
  };
}
export async function moDocTu(Loi, tai) {          // Tesseract (Apache-2.0)
  const m = await Loi({wasmBinary: await tai('tesseract-core-simd-lstm.wasm'), TesseractProgress() {}, print() {}, printErr() {}}), a = new m.TessBaseAPI();
  m.FS.writeFile('vie.traineddata', await tai('vie.traineddata'));
  if (a.Init(null, 'vie', 1)) throw new Error('KHONG_MO_DUOC_BO_DOC_TU');
  a.SetVariable('tessedit_pageseg_mode', '7');
  return ({pgm, rong, le}) => {
    m.FS.writeFile('/input', pgm); const chu = [], tin = [], vt = [];
    if (a.SetImageFile(1, 0) || a.Recognize(null)) return null;
    for (const dong of a.GetTSVText(0).split('\n')) {
      const [cap, , , , , , x, , w, , chac, tu] = dong.split('\t'); if (cap !== '5' || !tu?.trim()) continue;
      const cho = Math.round((+x + w / 2 - le) / rong * 1e4) / 1e4;
      for (const c of (chu.length ? ' ' : '') + tu.trim()) { chu.push(c); tin.push(Math.round(chac * 10) / 1e3); vt.push(cho); }
    }
    return {chu, tin, vt};
  };
}

// Bộ tìm dòng chữ: ảnh → các khung {x, y, r, c, g, diem}, toạ độ tính trên ảnh ấy
export async function moTim(ort, tai) {
  const s = await moMau(ort, tai, 'tim.onnx');
  async function timCo(anh, canh) {
    const tl = Math.min(1, canh / Math.max(anh.width, anh.height)), w = Math.max(32, Math.round(anh.width * tl / 32) * 32), h = Math.max(32, Math.round(anh.height * tl / 32) * 32);
    const [c, b] = veTo(w, h); b.drawImage(anh, 0, 0, w, h);
    const nho = b.getImageData(0, 0, w, h), d = nho.data, n = w * h, x = new Float32Array(3 * n);
    for (let i = 0; i < n; i++) { x[i] = d[i * 4 + 2] / 127.5 - 1; x[n + i] = d[i * 4 + 1] / 127.5 - 1; x[2 * n + i] = d[i * 4] / 127.5 - 1; }
    bo(c, nho);
    const y = (await s.run({[s.inputNames[0]]: new ort.Tensor('float32', x, [1, 3, h, w])}))[s.outputNames[0]].data, sx = anh.width / w, sy = anh.height / h, ra = khungChu(y, w, h);
    bo(x, y);
    return ra.map(k => {         // về toạ độ ảnh gốc; hai chiều phóng gần bằng nhau
      const p = goc4(k), q = chuNhat([[p[0] * sx, p[1] * sy], [p[2] * sx, p[3] * sy], [p[4] * sx, p[5] * sy], [p[6] * sx, p[7] * sy]].sort((a, b) => a[0] - b[0] || a[1] - b[1]));
      return {...q, diem: k.diem};
    });
  }
  // Chữ nhỏ thì bộ tìm hay bỏ sót nửa dòng mà không có dấu hiệu gì, nên tìm lại trên ảnh lớn hơn.
  return async anh => {
    const ds = await timCo(anh, CANH_TIM), dai = ds.filter(k => k.r > 4 * k.c).map(k => k.c).sort((a, b) => a - b), canh = Math.max(anh.width, anh.height);
    return canh > CANH_TIM && dai[dai.length >> 1] < CHU_NHO * canh ? timCo(anh, CANH_LON) : ds;
  };
}

// Hai bộ đọc: (ảnh, các khung đã tìm) → {anh: ảnh đã xoay đúng chiều, xoay, rong, cao, dong}
export async function moDoc(ort, tai) {
  const mo = async ten => ({s: await moMau(ort, tai, ten + '.onnx'), bang: ['', ...new TextDecoder().decode(await tai(ten + '.txt')).split('\n'), ' ']}), lon = await mo('doc_lon'), nho = await mo('doc_nho');
  async function doc(m, dai) {
    const w = Math.max(192, dai.rong), n = w * CAO, x = muon('vao', 3 * n).fill(0);
    for (let v = 0; v < CAO; v++) for (let u = 0; u < dai.rong; u++) { const i = v * w + u, j = (v * dai.rong + u) * 3; x[i] = dai.diem[j + 2] / 127.5 - 1; x[n + i] = dai.diem[j + 1] / 127.5 - 1; x[2 * n + i] = dai.diem[j] / 127.5 - 1; }
    const {ma, chac} = await m.s.run({[m.s.inputNames[0]]: new ort.Tensor('float32', x, [1, 3, CAO, w])});
    return giaiMa(ma.data, chac.data, m.bang, w / dai.rong);
  }
  const chac = r => r.tin.length ? r.tin.reduce((a, b) => a + b) / r.tin.length : 0;

  // Ảnh chụp úp xuống bàn hay bị ghi sai chiều. Xem chữ nằm ngang hay dọc, rồi đọc thử vài dòng dài ở hai chiều, lấy chiều đọc chắc hơn.
  async function chieu(anh, khung, diem) {
    const dai = khung.filter(k => k.r > 2.2 * k.c).sort((a, b) => b.r - a.r), doc_ = dai.reduce((s, k) => s + (Math.abs(k.g) > Math.PI / 4 ? k.r : -k.r), 0) > 0;
    const thu = dai.slice(0, 5); let xuoi = 0, nguoc = 0;
    for (const k of thu) {
      const g = doc_ && k.g < 0 ? k.g + Math.PI : k.g;       // dọc: coi là chữ chạy từ trên xuống
      xuoi += chac(await doc(nho, catDai(diem, {...k, g}))); nguoc += chac(await doc(nho, catDai(diem, {...k, g}, true)));
    }
    return (doc_ ? 90 : 0) + (nguoc > xuoi + .02 * thu.length ? 180 : 0);     // số độ chữ đang bị quay theo chiều kim đồng hồ
  }

  return async (anh, khung, bao) => {
    const [c, b] = veTo(anh.width, anh.height); b.drawImage(anh, 0, 0);
    let diem = b.getImageData(0, 0, anh.width, anh.height); bo(c);
    const xoay = khung.length ? await chieu(anh, khung, diem) : 0;
    if (xoay) {
      const [W, H] = xoay % 180 ? [anh.height, anh.width] : [anh.width, anh.height], [c2, b2] = veTo(W, H), g = -xoay * Math.PI / 180;
      b2.translate(W / 2, H / 2); b2.rotate(g); b2.drawImage(anh, -anh.width / 2, -anh.height / 2);
      khung = khung.map(k => { const dx = k.x - anh.width / 2, dy = k.y - anh.height / 2; let q = k.g + g; while (q > Math.PI / 2) q -= Math.PI; while (q <= -Math.PI / 2) q += Math.PI; return {...k, x: W / 2 + dx * Math.cos(g) - dy * Math.sin(g), y: H / 2 + dx * Math.sin(g) + dy * Math.cos(g), g: q}; });
      bo(diem); anh.close(); b2.resetTransform(); diem = b2.getImageData(0, 0, W, H); anh = c2.transferToImageBitmap();
    }
    const dong = [];
    for (const [i, k] of khung.sort((a, b) => a.y - b.y).entries()) {
      if (k.c < 7) continue;
      const kk = Math.abs(k.g) > Math.PI / 4 && k.r < 2.2 * k.c ? {...k, r: k.c, c: k.r, g: k.g > 0 ? k.g - Math.PI / 2 : k.g + Math.PI / 2} : k;       // ô gần vuông («9», «H»): lấy cạnh ngang làm chiều đọc
      const d = catDai(diem, kk), b = await doc(nho, d);
      // Bộ nhỏ đọc hết mọi dòng; bộ lớn chậm hơn bốn lần nên chỉ đọc lại dòng có số, dòng quá ngắn và dòng bộ nhỏ không chắc.
      const a = /\d/.test(b.chu.join('')) || b.chu.length < 3 || chac(b) < .9 ? await doc(lon, d) : null;
      if (a?.chu.length || b.chu.length) dong.push({k: goc4(kk).map(v => Math.round(v)), a, b, net: doNet(d)});
      bao(i + 1, khung.length);
    }
    return {anh, xoay, rong: anh.width, cao: anh.height, dong};
  };
}
