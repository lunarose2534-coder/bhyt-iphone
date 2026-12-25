// Chụp phiếu, đọc số ngay trong máy, cho bác sĩ so từng số với mảnh cắt từ ảnh rồi mới dùng. Ảnh không được lưu và không rời máy.
import {$, hien, tao, nut, chonMot} from './ve.js';

const CANH = 4032, IM = 120000;          // cạnh dài tối đa của ảnh; bộ đọc nằm không quá lâu thì đóng để trả bộ nhớ
let luong = null, henDong = 0, ma = 0, choDap = null;

function dongLuong() { luong?.terminate(); luong = null; choDap?.hong(new Error('DA_BO')); choDap = null; }
function hoiLuong(tin, chuyen = [], bao) {
  clearTimeout(henDong);
  if (!luong) {
    const nay = luong = new Worker('./doc_anh.js', {type: 'module'});
    nay.onmessage = ({data}) => {
      if (luong !== nay || data.ma !== choDap?.ma) return;
      if (data.tong) return choDap.bao?.(data.da, data.tong);
      const c = choDap; choDap = null; henDong = setTimeout(dongLuong, IM);
      data.loi ? c.hong(new Error(data.loi)) : c.xong(data.kq);
    };
    nay.onerror = () => { if (luong === nay) { const c = choDap; choDap = null; dongLuong(); c?.hong(new Error('BO_DOC_DUNG')); } };
  }
  return new Promise((xong, hong) => { choDap = {ma: ++ma, xong, hong, bao}; luong.postMessage({ma, ...tin}, chuyen); });
}

async function moAnh(tep) {
  const a = await createImageBitmap(tep), t = CANH / Math.max(a.width, a.height);
  if (t >= 1) return a;
  const c = new OffscreenCanvas(Math.round(a.width * t), Math.round(a.height * t)), b = c.getContext('2d');
  b.imageSmoothingQuality = 'high'; b.drawImage(a, 0, 0, c.width, c.height); a.close();
  return c.transferToImageBitmap();
}
const manh = (b, lop) => { const c = tao('canvas', {className: lop, 'aria-hidden': 'true'}); if (b) { c.width = b.width; c.height = b.height; c.getContext('bitmaprenderer').transferFromImageBitmap(b); } return c; };
const hai = n => String(n).padStart(2, '0');

// hoi: hỏi phần mềm trong gói; mau: bản khai ô nhập (để lấy các lựa chọn về người bệnh, loại mẫu)
export function moChup({hoi, mau}) {
  let xong = null;           // đang có màn soát mở thì là hàm kết thúc nó
  const dong = kq => { const x = xong; xong = null; hien('soat', false); hien('nha', true); $('soat_than').replaceChildren(); x?.(kq); };
  $('soat_bo').onclick = () => { if (choDap) dongLuong(); dong(null); };

  function cho(chu) {
    const thanh = tao('progress', {max: 1, value: 0}), dongChu = tao('p', {className: 'nhe', textContent: chu, role: 'status'});
    $('soat_than').replaceChildren(tao('section', {className: 'khoi'}, tao('h2', {textContent: 'Đang đọc ảnh'}), thanh, dongChu, tao('p', {className: 'nhe', textContent: 'Đọc ngay trong máy, ảnh không gửi đi đâu.'})));
    return (da, tong) => { thanh.max = tong; thanh.value = da; dongChu.textContent = `Đang đọc dòng ${da} trên ${tong}`; };
  }
  function hong(chu, khiChupLai) {
    $('soat_than').replaceChildren(tao('section', {className: 'khoi'}, tao('h2', {textContent: 'Chưa đọc được'}), tao('p', {textContent: chu}), khiChupLai && nut('Chụp lại', 'chinh', khiChupLai)));
  }

  // ``nguoi``: {tuoi, gioi} đang có; ``dangCo``: mô tả ngắn số của lần trước, có thì phải hỏi ảnh này cùng người bệnh ấy hay không
  function soat(r, manhAnh, {nguoi, dangCo, thu, tong, khiChupLai}) {
    return new Promise(ok => {
      const chuaXem = new Set(), o = mau().o, cu = dangCo ? {} : nguoi, trangThai = {gioi: r.gioi || cu.gioi || '', loai_mau: r.loai_mau === 'unknown' ? '' : r.loai_mau, cung: dangCo ? '' : 'cung'}, dong_ = [];
      const cuoi = $('soat_dung'), demLai = () => {
        const so = dong_.filter(d => d.nhap.value.trim()).length;
        cuoi.textContent = !trangThai.cung ? 'Chọn người bệnh ở trên' : chuaXem.size ? `Còn ${chuaXem.size} số cần xem` : so ? `Dùng ${so} số này` : 'Không có số nào để dùng';
        cuoi.classList.toggle('cho', !trangThai.cung || chuaXem.size > 0); cuoi.disabled = !so && !!trangThai.cung && !chuaXem.size;
      };
      const veSo = (s, i) => {
        const id = 'so_' + i, [ten, tri] = manhAnh[i] || [], co = s.co.length > 0;
        const nhap = tao('input', {id, inputMode: s.am ? 'text' : 'decimal', autocomplete: 'off', enterKeyHint: 'done', value: s.so});
        const dv = s.cac_don_vi.length > 1 ? tao('select', {className: 'dv', 'aria-label': 'Đơn vị của ' + s.ten}, ...s.cac_don_vi.map(d => tao('option', {value: d, textContent: d || 'phần', selected: d === s.don_vi}))) : tao('span', {className: 'dv', textContent: s.don_vi});
        const li = tao('li', {className: co ? 'co' : ''}, tao('div', {className: 'ten'}, manh(ten, 'manh'), tao('label', {htmlFor: id, textContent: s.ten})), manh(tri, 'manh tri'), nhap, dv);
        const xemRoi = () => { if (chuaXem.delete(li)) li.classList.add('da_xem'); demLai(); };
        nhap.oninput = xemRoi; if (dv.options) dv.onchange = xemRoi;
        nhap.onkeydown = e => { if (e.key === 'Enter') nhap.blur(); };
        if (co) {
          chuaXem.add(li);
          li.append(tao('p', {className: 'ly_do', textContent: s.co.join(' ')}), tao('div', {className: 'hai_nut'}, nut('Đúng rồi', '', () => { if (nhap.value.trim()) xemRoi(); else nhap.focus(); }), nut('Bỏ số này', '', () => { nhap.value = ''; xemRoi(); li.classList.add('bo'); })));
        }
        dong_.push({s, nhap, dv, li}); return li;
      };
      const co = r.so.filter(s => s.co.length), sach = r.so.filter(s => !s.co.length), nay = new Date();
      const ngay = tao('input', {type: 'date', 'aria-label': 'Ngày lấy mẫu', value: r.ngay ? r.ngay.split('/').reverse().join('-') : `${nay.getFullYear()}-${hai(nay.getMonth() + 1)}-${hai(nay.getDate())}`}), gio = tao('input', {type: 'time', 'aria-label': 'Giờ lấy mẫu', value: r.gio || `${hai(nay.getHours())}:${hai(nay.getMinutes())}`});
      const khongTuoi = !r.so.some(s => s.khoa === 'tuoi'), tuoi = khongTuoi && tao('input', {id: 'so_tuoi', inputMode: 'decimal', autocomplete: 'off', value: cu.tuoi || ''});
      const oGioi = o.gioi && chonMot(o.gioi.cac, trangThai.gioi, v => { trangThai.gioi = v; }, {ten: o.gioi.ten}), nhacTuoi = khongTuoi && tao('small', {textContent: 'Ảnh không có tuổi. Ghi vào đây để đọc được khí máu và tính được điểm.', hidden: !!cu.tuoi});
      // Tuổi, giới của người đang giữ chỉ được điền khi bác sĩ nói ảnh này cùng người ấy.
      const chonNguoi = v => {
        trangThai.cung = v; const cung = v === 'cung';
        if (tuoi && nguoi.tuoi && (cung ? !tuoi.value : tuoi.value === nguoi.tuoi)) { tuoi.value = cung ? nguoi.tuoi : ''; nhacTuoi.hidden = cung; }
        if (!r.gioi && nguoi.gioi && (cung ? !trangThai.gioi : trangThai.gioi === nguoi.gioi)) { trangThai.gioi = cung ? nguoi.gioi : ''; oGioi.dat(trangThai.gioi); }
        demLai();
      };
      // Ngày giờ quyết định thứ tự các phiếu khi rà, nên cũng có mảnh ảnh để so và phải xem khi đọc chưa chắc.
      const coGio = [...r.co_gio, ...(r.ngay && new Date(r.ngay.split('/').reverse().join('-')) > Date.now() ? ['Ngày này chưa tới, xem lại.'] : [])];
      const oGio = tao('div', {className: 'o doc' + (coGio.length ? ' co' : '')}, tao('span', {className: 'nhan', textContent: 'Lúc lấy mẫu, lúc đo' + (r.ngay && r.gio ? '' : ': chưa đọc đủ trên ảnh, đang để giờ hiện tại')}), ...manhAnh.slice(r.so.length).map(([m]) => manh(m, 'manh')), tao('div', {className: 'hai_nut'}, ngay, gio));
      if (coGio.length) {
        const roi = () => { if (chuaXem.delete(oGio)) oGio.classList.add('da_xem'); demLai(); };
        chuaXem.add(oGio); ngay.oninput = gio.oninput = roi; oGio.append(tao('p', {className: 'ly_do', textContent: coGio.join(' ')}), nut('Đúng rồi', 'ly_do', roi));
      }
      const phan = (ten, ds, tu, phu) => ds.length > 0 && tao('section', {className: 'khoi'}, tao('h2', {textContent: `${ten} (${ds.length})`}), phu && tao('p', {className: 'nhe', textContent: phu}), tao('ul', {className: 'ds_so'}, ...ds.map((s, i) => veSo(s, tu + i))));
      $('soat_than').replaceChildren(...[
        r.mo && tao('p', {className: 'canh', textContent: 'Ảnh mờ, nên chụp lại. Chụp thẳng, đủ sáng, giữ yên tay.'}), r.mo && khiChupLai && nut('Chụp lại', 'phu', khiChupLai),
        dangCo && tao('section', {className: 'khoi'}, tao('h2', {textContent: 'Ảnh này của ai?'}), tao('p', {textContent: 'Ứng dụng đang giữ số của một người bệnh: ' + dangCo + '.'}), chonMot([{gt: 'cung', ten: 'Cùng người bệnh'}, {gt: 'khac', ten: 'Người bệnh khác'}], '', chonNguoi, {ten: 'Ảnh này của ai', giu: true}), tao('p', {className: 'nhe', textContent: 'Chọn «Người bệnh khác» thì số cũ được xóa trước khi điền số mới.'})),
        phan('Cần xem lại', co, 0, 'Những số này máy đọc chưa chắc. So với ảnh, sửa nếu sai, rồi bấm «Đúng rồi».'),
        tao('section', {className: 'khoi'}, tao('h2', {textContent: 'Người bệnh và mẫu'}),
          khongTuoi && tao('div', {className: 'o'}, tao('label', {htmlFor: 'so_tuoi', textContent: 'Tuổi'}), tuoi, tao('span', {className: 'dv', textContent: 'năm'}), nhacTuoi),
          o.gioi && tao('div', {className: 'o doc'}, tao('span', {className: 'nhan', textContent: o.gioi.ten}), oGioi),
          r.khi_mau && tao('div', {className: 'o doc'}, tao('span', {className: 'nhan', textContent: o.loai_mau.ten + (trangThai.loai_mau ? '' : ', chưa thấy ghi trên ảnh')}), chonMot(o.loai_mau.cac, trangThai.loai_mau, v => { trangThai.loai_mau = v; }, {ten: o.loai_mau.ten})),
          oGio),
        phan('Đọc rõ', sach, co.length, 'So lướt với ảnh bên cạnh. Sai thì sửa ngay trong ô, xóa trắng ô là bỏ số ấy.'),
      ].filter(Boolean));
      $('soat_ten').textContent = tong > 1 ? `Soát số, ảnh ${thu} trên ${tong}` : 'Soát số từ ảnh'; hien('soat_cuoi', true); $('soat_than').scrollTop = 0; demLai();
      cuoi.onclick = () => {
        if (!trangThai.cung) return $('soat_than').scrollTo({top: 0, behavior: 'smooth'});
        if (chuaXem.size) return [...chuaXem][0].scrollIntoView({behavior: 'smooth', block: 'center'});
        const so = dong_.filter(d => d.nhap.value.trim()).map(d => ({khoa: d.s.khoa, ten: d.s.ten, so: d.nhap.value.trim().replace('.', ','), don_vi: d.dv.options ? d.dv.value : d.s.don_vi}));
        const [n, t, g] = [ngay.value || null, so.find(s => s.khoa === 'tuoi')?.so || tuoi?.value?.trim() || '', gio.value || null];
        if (!n || !g) { (n ? gio : ngay).focus(); return; }
        ok({id: crypto.randomUUID(), khac: trangThai.cung === 'khac', tuoi: t, gioi: trangThai.gioi, loai_mau: r.khi_mau ? trangThai.loai_mau : '', ngay: n.split('-').reverse().join('/'), gio: g, so: so.filter(s => s.khoa !== 'tuoi')});
      };
    });
  }

  // Đọc và soát lần lượt từng ảnh → các phiếu bác sĩ đã nhận. ``khiChupLai``: mở lại máy ảnh.
  return async function doc(tep, boiCanh, khiChupLai) {
    const ra = [], [bo, huy] = (() => { let h; return [new Promise(ok => { h = ok; }), () => h('BO')]; })();
    xong = huy; hien('nha', false); hien('soat', true);
    for (const [i, f] of tep.entries()) {
      hien('soat_cuoi', false); $('soat_ten').textContent = tep.length > 1 ? `Ảnh ${i + 1} trên ${tep.length}` : 'Đọc ảnh';
      const bao = cho('Đang mở bộ đọc chữ'), lai = khiChupLai && (() => { dong(null); khiChupLai(); });
      try {
        let anh; try { anh = await moAnh(f); } catch { hong('Không mở được ảnh này. Chọn ảnh khác hoặc chụp lại.', lai); await bo; break; }
        const chu = await Promise.race([hoiLuong({viec: 'doc', anh}, [anh], bao), bo]); if (chu === 'BO') break;
        const r = await hoi('phieu', chu); if (!xong) break;
        if (!r.so.some(s => s.khoa !== 'tuoi')) { hong(r.so_dong ? 'Không nhận ra chỉ số nào trong ảnh. Chụp thẳng, đủ sáng, lấy trọn phiếu; phiếu phải in máy, chưa đọc được chữ viết tay.' : 'Không thấy chữ trong ảnh.', lai); await bo; break; }
        r.so = [...r.so.filter(s => s.co.length), ...r.so.filter(s => !s.co.length)];
        const m = await hoiLuong({viec: 'cat', khung: r.so.map(s => [s.khung_ten, s.khung_so]), dong: r.khung_gio}); if (!xong) break;
        const kq = await Promise.race([soat(r, m, {...boiCanh, nguoi: ra.length ? {tuoi: ra[0].tuoi, gioi: ra[0].gioi} : boiCanh.nguoi, dangCo: ra.length ? '' : boiCanh.dangCo, thu: i + 1, tong: tep.length, khiChupLai: lai}), bo]);
        if (kq === 'BO') break;
        ra.push(kq);
      } catch (e) {
        if (!xong) break;
        hong(e.message === 'BO_DOC_DUNG' ? 'Bộ đọc chữ dừng giữa chừng, thường do máy thiếu bộ nhớ. Đóng bớt ứng dụng khác rồi thử lại.' : `Đọc ảnh bị lỗi (${e.message}). Chụp lại hoặc gõ số bằng tay.`, lai); await bo; break;
      }
    }
    if (luong && !choDap) hoiLuong({viec: 'quen'}).catch(() => {});
    if (xong) dong(null);
    return ra;
  };
}
export const giaiPhong = dongLuong;
