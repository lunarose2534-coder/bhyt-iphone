// Đọc chữ trong ảnh chụp, chạy hẳn trong máy: tìm dòng chữ, nắn thẳng từng dòng, đọc bằng hai bộ khác nhau rồi trả cả hai để nơi dùng so chéo.
// Tệp này chỉ nhìn ra chữ và chỗ của chữ. Chữ nào là chỉ số gì thì phần mềm trong gói quyết định.
// Bộ tìm và hai bộ đọc: PP-OCRv6 (Apache-2.0), chạy bằng onnxruntime-web (MIT).

const CANH_TIM = 1280;          // cạnh dài của ảnh đưa vào bộ tìm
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
    const trai = new Map(), phai = new Map(); let so = 0;
    while (n) {
      const i = ngan[--n], x = i % w, y = (i - x) / w; so++;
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
    if (tong / Math.max(1, dem) < DIEM_KHUNG) continue;
    const them = k.r * k.c * NO / (k.r + k.c);      // = 2 × diện tích × NO / chu vi
    ra.push({...k, r: k.r + them, c: k.c + them, diem: tong / dem});
  }
  return ra;
}

// --------------------------------------------------------------- ảnh

// Cắt một khung nghiêng thành dải ngang cao CAO điểm ảnh. Ảnh to hơn dải thì lấy trung bình nhiều điểm để không vỡ nét.
export function catDai(anh, k, lat = false) {
  const {data, width: W, height: H} = anh, rong = Math.max(8, Math.round(k.r * CAO / k.c)), ra = new Uint8ClampedArray(rong * CAO * 3);
  const t = k.c / CAO, n = Math.max(1, Math.min(4, Math.round(t))), g = k.g + (lat ? Math.PI : 0), cg = Math.cos(g) * t, sg = Math.sin(g) * t;
  const x0 = k.x - rong / 2 * cg + CAO / 2 * sg, y0 = k.y - rong / 2 * sg - CAO / 2 * cg;
  for (let v = 0, o = 0; v < CAO; v++) for (let u = 0; u < rong; u++, o += 3) {
    let r = 0, gr = 0, b = 0;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      const p = u + (i + .5) / n, q = v + (j + .5) / n;
      const x = Math.min(W - 1.001, Math.max(0, x0 + p * cg - q * sg - .5)), y = Math.min(H - 1.001, Math.max(0, y0 + p * sg + q * cg - .5));
      const xi = x | 0, yi = y | 0, fx = x - xi, fy = y - yi, a = (yi * W + xi) * 4, c = a + W * 4, w1 = (1 - fx) * (1 - fy), w2 = fx * (1 - fy), w3 = (1 - fx) * fy, w4 = fx * fy;
      r += data[a] * w1 + data[a + 4] * w2 + data[c] * w3 + data[c + 4] * w4;
      gr += data[a + 1] * w1 + data[a + 5] * w2 + data[c + 1] * w3 + data[c + 5] * w4;
      b += data[a + 2] * w1 + data[a + 6] * w2 + data[c + 2] * w3 + data[c + 6] * w4;
    }
    ra[o] = r / (n * n); ra[o + 1] = gr / (n * n); ra[o + 2] = b / (n * n);
  }
  return {rong, cao: CAO, diem: ra};
}

// Độ nét của dải chữ: chỗ chuyển từ mực sang giấy gọn trong bao nhiêu điểm ảnh. Ảnh nhòe thì dấu thập phân mất trước tiên nên nơi dùng cần biết số này.
export function doNet({rong, cao, diem}) {
  const x = new Float32Array(rong * cao);
  for (let i = 0, j = 0; i < x.length; i++, j += 3) x[i] = .299 * diem[j] + .587 * diem[j + 1] + .114 * diem[j + 2];
  const xep = Float32Array.from(x).sort(), tuong = xep[Math.floor(xep.length * .95)] - xep[Math.floor(xep.length * .03)];
  if (tuong < 8) return 0;
  const g = new Float32Array((rong - 1) * cao);
  for (let v = 0, k = 0; v < cao; v++) for (let u = 1; u < rong; u++) g[k++] = Math.abs(x[v * rong + u] - x[v * rong + u - 1]);
  return Math.round(g.sort()[Math.floor(g.length * .98)] / tuong * 1e3) / 1e3;
}

const veTo = (w, h) => { const c = new OffscreenCanvas(w, h), b = c.getContext('2d', {willReadFrequently: true}); b.imageSmoothingEnabled = true; b.imageSmoothingQuality = 'high'; return [c, b]; };

// --------------------------------------------------------------- bộ đọc

export async function moBoDoc(ort, tai) {
  const mo = async (tep, bang) => ({s: await ort.InferenceSession.create(await tai(tep), {executionProviders: ['wasm'], graphOptimizationLevel: 'all'}), bang: bang && ['', ...new TextDecoder().decode(await tai(bang)).split('\n'), ' ']});
  const tim = await mo('tim.onnx'), lon = await mo('doc_lon.onnx', 'doc_lon.txt'), nho = await mo('doc_nho.onnx', 'doc_nho.txt');
  const chay = async (m, x, kich) => { const v = new ort.Tensor('float32', x, kich), r = await m.s.run({[m.s.inputNames[0]]: v}), o = r[m.s.outputNames[0]]; return o; };

  async function timKhung(anh) {
    const tl = Math.min(1, CANH_TIM / Math.max(anh.width, anh.height)), w = Math.max(32, Math.round(anh.width * tl / 32) * 32), h = Math.max(32, Math.round(anh.height * tl / 32) * 32);
    const [, b] = veTo(w, h); b.drawImage(anh, 0, 0, w, h);
    const d = b.getImageData(0, 0, w, h).data, n = w * h, x = new Float32Array(3 * n);
    for (let i = 0; i < n; i++) { x[i] = d[i * 4 + 2] / 127.5 - 1; x[n + i] = d[i * 4 + 1] / 127.5 - 1; x[2 * n + i] = d[i * 4] / 127.5 - 1; }
    const o = await chay(tim, x, [1, 3, h, w]), sx = anh.width / w, sy = anh.height / h;
    return khungChu(o.data, w, h).map(k => {         // về toạ độ ảnh gốc; hai chiều phóng gần bằng nhau
      const p = goc4(k), q = chuNhat([[p[0] * sx, p[1] * sy], [p[2] * sx, p[3] * sy], [p[4] * sx, p[5] * sy], [p[6] * sx, p[7] * sy]].sort((a, b) => a[0] - b[0] || a[1] - b[1]));
      return {...q, diem: k.diem};
    });
  }

  // → {chu, tin: độ chắc từng chữ, vt: chỗ của từng chữ theo chiều dài dòng, 0..1}
  async function doc(m, dai) {
    const w = Math.max(192, dai.rong), n = w * CAO, x = new Float32Array(3 * n);
    for (let v = 0; v < CAO; v++) for (let u = 0; u < dai.rong; u++) { const i = v * w + u, j = (v * dai.rong + u) * 3; x[i] = dai.diem[j + 2] / 127.5 - 1; x[n + i] = dai.diem[j + 1] / 127.5 - 1; x[2 * n + i] = dai.diem[j] / 127.5 - 1; }
    const o = await chay(m, x, [1, 3, CAO, w]), [, T, C] = o.dims, y = o.data, chu = [], tin = [], vt = [];
    for (let t = 0, truoc = 0; t < T; t++) {
      let k = 0, c = -Infinity;
      for (let i = 0, z = t * C; i < C; i++) if (y[z + i] > c) { c = y[z + i]; k = i; }
      if (k && k !== truoc) { chu.push(m.bang[k] ?? ''); tin.push(Math.round(c * 1000) / 1000); vt.push(Math.round((t + .5) / T * w / dai.rong * 1e4) / 1e4); }
      else if (k && c > tin[tin.length - 1]) tin[tin.length - 1] = Math.round(c * 1000) / 1000;
      truoc = k;
    }
    return {chu, tin, vt};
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

  // anh: ImageBitmap → {anh: ảnh đã xoay đúng chiều, dong}
  async function docAnh(anh, bao = () => {}) {
    let khung = await timKhung(anh), [to, bv] = veTo(anh.width, anh.height); bv.drawImage(anh, 0, 0);
    let diem = bv.getImageData(0, 0, anh.width, anh.height);
    const xoay = khung.length ? await chieu(anh, khung, diem) : 0;
    if (xoay) {
      const [W, H] = xoay % 180 ? [anh.height, anh.width] : [anh.width, anh.height], [t2, b2] = veTo(W, H), g = -xoay * Math.PI / 180;
      b2.translate(W / 2, H / 2); b2.rotate(g); b2.drawImage(anh, -anh.width / 2, -anh.height / 2);
      khung = khung.map(k => { const dx = k.x - anh.width / 2, dy = k.y - anh.height / 2; let q = k.g + g; while (q > Math.PI / 2) q -= Math.PI; while (q <= -Math.PI / 2) q += Math.PI; return {...k, x: W / 2 + dx * Math.cos(g) - dy * Math.sin(g), y: H / 2 + dx * Math.sin(g) + dy * Math.cos(g), g: q}; });
      to = t2; b2.resetTransform(); diem = b2.getImageData(0, 0, W, H);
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
    return {to, xoay, rong: to.width, cao: to.height, dong};
  }
  return {docAnh};
}
