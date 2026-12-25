// Chụp phiếu hay tờ điều trị, đọc ngay trong máy, cho bác sĩ so với mảnh cắt từ ảnh rồi mới dùng. Ảnh không được lưu và không rời máy.
import {$, hien, tao, nut, chonMot, manh, don} from './ve.js';
import {soatTo, khungCan, NET_KEM} from './soat_to.js';

const CANH = 4032;          // cạnh dài tối đa của ảnh
const QUA_MO = 'Ảnh nhòe quá, đọc sẽ sai nhiều nên không dùng. Chụp lại: để máy song song với tờ giấy, gần hơn, đủ sáng, chờ nét rồi mới bấm.';
const LOI = {
  KHONG_MO_BO_DOC: 'Không mở được bộ đọc chữ. Đóng hẳn ứng dụng rồi mở lại. Nếu vẫn vậy, mở ứng dụng một lần khi có mạng.',
  BO_DOC_DUNG: 'Bộ đọc chữ dừng giữa chừng, thường do máy thiếu bộ nhớ. Đóng bớt ứng dụng khác rồi thử lại.',
};

// Các bộ đọc chiếm vài trăm MB và chỉ đóng luồng mới trả lại được cho máy. Vì vậy luồng nào cũng chỉ sống đúng lúc cần: đọc xong là đóng, lúc bác sĩ soát thì không còn luồng nào mở.
const luong = new Map();          // luồng đang mở → việc phải làm khi bị bỏ giữa chừng
let luot = 0;
function dongLuong(w) { w.terminate(); luong.delete(w); }
function dongHet() { luot++; for (const [w, bo] of [...luong]) { dongLuong(w); bo(); } }
// Mở một luồng, chờ nó tải đủ bộ đọc, hỏng thì thử lại → null khi không mở được. Mở lần lượt: không có mạng mà mở hai luồng cùng lúc thì Safari có lần không nạp được tệp cho luồng thứ hai.
const moLuong = (tep, name = '', lan = 2) => new Promise(ok => {
  const w = new Worker(tep, {type: 'module', name}), hong = () => { dongLuong(w); ok(lan ? moLuong(tep, name, lan - 1) : null); };
  luong.set(w, () => ok(null)); w.onerror = hong; w.onmessage = ({data}) => data.san ? ok(w) : hong();
});
const hoiLuong = (w, tin, chuyen = [], bao) => new Promise((xong, hong) => {
  luong.set(w, () => hong(new Error('DA_BO'))); w.onerror = () => hong(new Error('BO_DOC_DUNG'));
  w.onmessage = ({data}) => data.tong ? bao(data.da, data.tong) : data.loi ? hong(new Error(data.loi)) : xong(data.kq);
  w.postMessage(tin, chuyen);
});

// → {xoay, rong, cao, dong, anh: ảnh đã xoay đúng chiều}
async function docAnh(anh, bao) {
  const w = await moLuong('./doc_anh.js'); if (!w) throw new Error('KHONG_MO_BO_DOC');
  const kq = await hoiLuong(w, {anh}, [anh], bao); dongLuong(w); return kq;
}
async function giuAnh(anh) {
  const w = await moLuong('./cat_anh.js'); if (!w) throw new Error('KHONG_MO_BO_DOC');
  w.postMessage({anh}, [anh]); return w;
}
// Hai bộ đọc chữ tiếng Việt, chỉ mở khi gặp tờ điều trị → [kết quả của từng bộ, hoặc null khi bộ ấy không chạy được]
async function moViet() { const nay = luot, net = await moLuong('./doc_viet.js', 'net'); return [net, nay === luot ? await moLuong('./doc_viet.js', 'tu') : null]; }
function docViet(ds, dai, bao) {
  const da = [0, 0];
  return Promise.all(ds.map((w, i) => w && hoiLuong(w, {dai: dai[i]}, dai[i].map(x => (x.diem || x.pgm).buffer), (n, tong) => { da[i] = n; bao(da[0] + da[1], 2 * tong); }).catch(() => null).then(kq => { dongLuong(w); return kq; })));
}

async function moAnh(tep) {
  const a = await createImageBitmap(tep), t = CANH / Math.max(a.width, a.height);
  if (t >= 1) return a;
  const c = new OffscreenCanvas(Math.round(a.width * t), Math.round(a.height * t)), b = c.getContext('2d');
  b.imageSmoothingQuality = 'high'; b.drawImage(a, 0, 0, c.width, c.height); a.close();
  const nho = c.transferToImageBitmap(); c.width = c.height = 0; return nho;
}
const hai = n => String(n).padStart(2, '0');

// hoi: hỏi phần mềm trong gói; mau: bản khai ô nhập (để lấy các lựa chọn về người bệnh, loại mẫu)
export function moChup({hoi, mau}) {
  let xong = null;           // đang có màn soát mở thì là hàm kết thúc nó
  const dong = kq => { const x = xong; xong = null; dongHet(); hien('soat', false); hien('nha', true); don($('soat_than')); x?.(kq); };
  $('soat_bo').onclick = () => dong(null);

  function cho(chu) {
    const thanh = tao('progress', {max: 1, value: 0}), dongChu = tao('p', {className: 'nhe', textContent: chu, role: 'status'});
    don($('soat_than')); $('soat_than').append(tao('section', {className: 'khoi'}, tao('h2', {textContent: 'Đang đọc ảnh'}), thanh, dongChu, tao('p', {className: 'nhe', textContent: 'Đọc ngay trong máy, ảnh không gửi đi đâu.'})));
    return (da, tong, chu) => { thanh.max = tong; thanh.value = da; dongChu.textContent = chu || `Đang đọc dòng ${da} trên ${tong}`; };
  }
  function hong(chu, khiChupLai, vanLay) {
    $('soat_than').replaceChildren(tao('section', {className: 'khoi'}, tao('h2', {textContent: 'Chưa đọc được'}), tao('p', {textContent: chu}), khiChupLai && nut('Chụp lại', 'chinh', khiChupLai), vanLay && nut('Đây là phiếu kết quả, vẫn lấy số', 'phu', vanLay)));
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

  // Ảnh là tờ điều trị: đọc lại các dòng của bảng bằng hai bộ đọc tiếng Việt, để phần mềm so chéo rồi cho bác sĩ soát.
  async function docTo(chu, them, boiCanh, {cat, bao, bo, con}) {
    const bao2 = (da, tong) => bao(da, tong, `Đây là tờ điều trị. Đang đọc kỹ chữ có dấu, dòng ${Math.min(them.length, (da >> 1) + 1)} trên ${them.length}`); bao2(0, 1);
    const dong = them.map(i => ({k: chu.dong[i].k, so: (chu.dong[i].b || chu.dong[i].a).chu.length})), [dai, ds] = await Promise.all([hoiLuong(cat, {viec: 'dai', dong}), moViet()]);
    const viet = await docViet(ds, dai, bao2); if (!con()) return null;
    if (!viet.some(Boolean)) throw new Error('bộ đọc chữ tiếng Việt không mở được');
    for (const [j, i] of them.entries()) { chu.dong[i].v = viet[0]?.[j] || null; chu.dong[i].t = viet[1]?.[j] || null; }
    const r = await hoi('to', {...chu, da_co: boiCanh.da_co}); if (!con()) return null;
    if (r.net < NET_KEM) return 'MO';
    if (!r.muc.some(m => m.dien_bien.chu || m.y_lenh.chu)) return 'TRONG';
    const can = khungCan(r); (await hoiLuong(cat, {viec: 'to', khung: can.map(([k, loai]) => [k, loai])})).forEach((b, i) => can[i][2](b)); if (!con()) return null;
    dongLuong(cat);
    return Promise.race([soatTo(r, {...boiCanh, thieuBo: !viet.every(Boolean)}), bo]);
  }

  // Đọc và soát lần lượt từng ảnh → các phiếu, tờ điều trị bác sĩ đã nhận. ``khiChupLai``: mở lại máy ảnh.
  return async function doc(tep, boiCanh, khiChupLai) {
    const ra = [], [bo, huy] = (() => { let h; return [new Promise(ok => { h = ok; }), () => h('BO')]; })();
    const con = () => xong === huy;          // lượt này còn đang mở, chưa bị bỏ hay thay bằng lượt khác
    xong = huy; hien('nha', false); hien('soat', true);
    for (const [i, f] of tep.entries()) {
      hien('soat_cuoi', false); $('soat_ten').textContent = tep.length > 1 ? `Ảnh ${i + 1} trên ${tep.length}` : 'Đọc ảnh';
      const bao = cho('Đang mở bộ đọc chữ'), lai = khiChupLai && (() => { dong(null); khiChupLai(); });
      try {
        let anh; try { anh = await moAnh(f); } catch { hong('Không mở được ảnh này. Chọn ảnh khác hoặc chụp lại.', lai); await bo; break; }
        if (!con()) break;
        const {anh: ngang, ...chu} = await docAnh(anh, bao);
        // Ảnh sau trong cùng loạt nối tiếp ảnh trước: người bệnh đang giữ và những lần ghi đã có (``da_co``) lấy cả từ các ảnh vừa soát.
        const moi = ra.some(p => p.khac), da_co = [...(moi ? [] : boiCanh.da_co), ...ra.flatMap(p => p.muc || [])], r = await hoi('phieu', {...chu, nhan_to: true, da_co}); if (!con()) break;
        const nguoi = ra.reduce((a, p) => ({tuoi: p.tuoi || a.tuoi, gioi: p.gioi || a.gioi, chan_doan: p.chan_doan || a.chan_doan}), moi ? {} : boiCanh.nguoi);
        const canh = {...boiCanh, nguoi, dangCo: ra.length ? '' : boiCanh.dangCo, da_co, thu: i + 1, tong: tep.length, khiChupLai: lai};
        const cat = await giuAnh(ngang);
        if (r.loai === 'to') {
          const kq = await docTo(chu, r.doc_them, canh, {cat, bao, bo, con});
          if (kq === 'MO') { hong(QUA_MO, lai); await bo; break; }
          if (kq === 'TRONG') { hong('Nhận ra tờ điều trị nhưng không đọc được dòng nào trong cột diễn biến và y lệnh. Chụp thẳng, gần hơn, lấy cả hàng tiêu đề của bảng.', lai); await bo; break; }
          if (!kq || kq === 'BO') break;
          if (kq.khac) ra.length = 0;
          ra.push(kq); continue;
        }
        // Từ 8 dòng chữ dài trở lên thì giống một trang bệnh án hơn là phiếu kết quả: hỏi lại, đừng bắt bác sĩ soát những con số nhặt lẫn trong câu.
        const coSo = r.so.some(s => s.khoa !== 'tuoi'), giongTo = r.giong_to ?? chu.dong.filter(d => (d.b || d.a)?.chu.length > 34).length > 7;
        if (!coSo || giongTo) {
          const cau = r.qua_mo ? QUA_MO
            : giongTo ? (mau().to ? 'Ảnh có nhiều chữ nhưng không thấy cột ngày giờ, diễn biến, y lệnh. Chụp lại sao cho thấy cả cột ngày giờ của tờ điều trị.' : 'Ảnh này giống cả trang tờ điều trị. Bản phần mềm đang có chưa đọc được tờ điều trị: nạp bản phần mềm mới rồi chụp lại.')
            : r.so_dong ? 'Không nhận ra chỉ số nào trong ảnh. Chụp thẳng, đủ sáng, lấy trọn phiếu; phiếu phải in máy, chưa đọc được chữ viết tay.' : 'Không thấy chữ trong ảnh.';
          const chon = await Promise.race([new Promise(ok => hong(cau, lai, coSo && (() => ok('PHIEU')))), bo]); if (chon !== 'PHIEU') break;
        }
        r.so = [...r.so.filter(s => s.co.length), ...r.so.filter(s => !s.co.length)];
        const m = await hoiLuong(cat, {viec: 'phieu', khung: r.so.map(s => [s.khung_ten, s.khung_so]), dong: r.khung_gio}); if (!con()) break;
        dongLuong(cat);
        const kq = await Promise.race([soat(r, m, canh), bo]);
        if (kq === 'BO') break;
        ra.push(kq);
      } catch (e) {
        if (!con()) break;
        hong(LOI[e.message] || `Đọc ảnh bị lỗi (${e.message}). Chụp lại hoặc gõ số bằng tay.`, lai); await bo; break;
      } finally { if (con()) dongHet(); }
    }
    if (con()) dong(null);
    return ra;
  };
}
