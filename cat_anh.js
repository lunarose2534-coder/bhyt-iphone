// Luồng làm việc với tấm ảnh: mở ảnh từ máy ảnh; giữ ảnh đã xoay đúng chiều để cắt từng chỗ cho bác sĩ so và cắt dải chữ cho hai bộ đọc tiếng Việt.
// Khóa mọi đường gọi mạng rồi mới nhận ảnh.
import {catDai, dungNen, tuGoc, veTo, bo, khoaMang, DAI_VIET} from './doc_chu.js';

khoaMang();
const CANH = 4032;          // cạnh dài tối đa của ảnh
let anh;

// Cắt một khung chữ nghiêng, xoay về ngang cho vừa ``rong`` × ``cao`` điểm ảnh; ``le``, ``tren``: phần lấy thêm ở hai đầu, ở trên và dưới, tính theo chiều cao khung.
function cat(k, rong, cao, le, tren = .1) {
  if (!k) return null;
  const g = Math.atan2(k[3] - k[1], k[2] - k[0]), w = Math.hypot(k[2] - k[0], k[3] - k[1]), h = Math.hypot(k[6] - k[0], k[7] - k[1]), W = w + 2 * le * h, H = (1 + 2 * tren) * h, t = Math.min(rong / W, cao / H);
  const [c, b] = veTo(Math.max(1, Math.round(W * t)), Math.max(1, Math.round(H * t)));
  b.scale(t, t); b.translate(le * h, tren * h); b.rotate(-g); b.translate(-k[0], -k[1]); b.drawImage(anh, 0, 0);
  return c.transferToImageBitmap();
}

// Mỗi việc trả [kết quả, những thứ chuyển hẳn sang nơi gọi]
const VIEC = {
  async mo({tep}) {          // giải nén ảnh 24 MP cần gần 300 MB mà Safari giữ lại rất lâu, nên làm ở luồng riêng: đóng luồng là trả hết
    const a = await createImageBitmap(tep), t = CANH / Math.max(a.width, a.height); if (t >= 1) return [a, [a]];
    const [c, b] = veTo(Math.round(a.width * t), Math.round(a.height * t));
    b.drawImage(a, 0, 0, c.width, c.height); a.close(); const kq = c.transferToImageBitmap(); return [kq, [kq]];
  },
  phieu({khung, dong}) {          // phiếu: mảnh có tên chỉ số, mảnh có con số; rồi các dòng có ngày giờ
    const kq = khung.map(([ten, so]) => [cat(ten, 480, 72, .2), cat(so, 330, 90, .6)]).concat(dong.map(k => [cat(k, 900, 72, .2)])); return [kq, kq.flat().filter(Boolean)];
  },
  to({khung}) {          // tờ điều trị: chữ chưa chắc kèm vài chữ hai bên, ngày giờ, rồi cả ô
    const kq = khung.map(([k, loai]) => loai === 'o' ? cat(k, 1200, 2400, .01, .01) : cat(k, 900, 84, .1)); return [kq, kq.filter(Boolean)];
  },
  dai({dong}) {          // tờ điều trị: những dòng cần đọc lại, cắt thành dải cho hai bộ đọc tiếng Việt
    const [c, b] = veTo(anh.width, anh.height); b.drawImage(anh, 0, 0);
    const d = b.getImageData(0, 0, c.width, c.height), kq = [[], []]; bo(c);
    for (const {k, so} of dong) { const q = tuGoc(k); kq[0].push({...catDai(d, q, false, 32, DAI_VIET), so}); kq[1].push(dungNen(catDai(d, q))); }
    bo(d); return [kq, [...kq[0].map(x => x.diem.buffer), ...kq[1].map(x => x.pgm.buffer)]];
  },
};
postMessage({san: true});
self.onmessage = async ({data}) => {
  if (data.anh) { anh = data.anh; return; }
  try { const [kq, chuyen] = await VIEC[data.viec](data); postMessage({kq}, chuyen); } catch (e) { postMessage({loi: String(e && e.message || e)}); }
};
