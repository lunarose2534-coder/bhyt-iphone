import * as kho from './kho.js';
import {$, hien, tao, nut, chonMot} from './ve.js';
import {moTinh} from './tinh.js';
import {moChup} from './chup.js';
import {suaMuc} from './soat_to.js';

const NGAY = 86400000, GIU = 7 * NGAY;
let may = null, san = false, mau = null, daLuu = null, dangRa = null, manHinh = null, dongHo = null, maHoi = 0;
const choDap = new Map();

const loi = chu => { $('bao').textContent = chu || ''; hien('bao', !!chu); };
const trangThai = chu => { $('trang_thai').textContent = chu; };
// Chỉ nói «Không cần mạng» khi cả vỏ ứng dụng đã nằm trong máy (daLuu: null là đang lưu, false là lưu hỏng).
const baoSan = () => trangThai('Sẵn sàng. ' + (daLuu ? 'Không cần mạng.' : daLuu === null ? 'Đang lưu ứng dụng vào máy, giữ mạng thêm một lát.' : 'Chưa dùng được khi không có mạng: đóng hẳn rồi mở lại khi có mạng.'));
const KHONG_DOC = 'Không đọc được tệp đã chọn. Nếu tệp còn trên iCloud, mở ứng dụng Tệp, tải về máy rồi chọn lại.';
const GOI_HONG = {BadZipFile: 'Tệp này không phải gói phần mềm cho iPhone.', GOI_SAI_DINH_DANG: 'Tệp này không phải gói phần mềm cho iPhone.', GOI_SAI_MA_BAM: 'Gói bị hỏng khi chuyển sang máy. Chuyển lại từ máy Mac rồi nạp lại.',
  GOI_THIEU_HOAC_THUA_TEP: 'Gói bị thiếu tệp. Chuyển lại từ máy Mac rồi nạp lại.'};
const khongCat = (gi, e) => e?.name === 'QuotaExceededError' ? `Máy không còn chỗ để giữ ${gi}.` : `Chưa giữ được ${gi} trong máy (${e?.name || e}).`;
const chuLoi = l => Object.entries(GOI_HONG).find(([ma]) => l.includes(ma))?.[1] || 'Không mở được phần mềm (' + l + ').';

// Hỏi phần mềm một câu (tính một mục, hiểu một phiếu chụp, ghép bệnh án từ ảnh) và chờ câu trả lời. Đang rà hồ sơ thì câu hỏi xếp hàng sau.
const hoi = (ten, du) => new Promise((ok, hong) => {
  if (!san) return hong(new Error('phần mềm chưa sẵn sàng'));
  choDap.set(++maHoi, {ok, hong}); may.postMessage({viec: 'hoi', ma: maHoi, ten, du});
});
function boMay(lyDo) {
  san = false; mau = null; tinh.nap(null, lyDo);
  for (const {hong} of choDap.values()) hong(new Error('phần mềm vừa dừng'));
  choDap.clear();
}

function moMay(goi, khiXong) {
  may?.terminate();
  boMay('dang_mo');
  hien('moi', false); hien('chon', false);
  trangThai('Đang chuẩn bị, khoảng nửa phút…');
  const nay = may = new Worker('./may.js', {type: 'module'});
  nay.onerror = () => { if (may !== nay) return; may = null; boMay('chua_co'); ketThuc(); trangThai('Phần mềm bị dừng.'); loi('Phần mềm dừng giữa chừng, thường do máy thiếu bộ nhớ. Đóng hẳn ứng dụng rồi mở lại, và rà ít hồ sơ hơn một lần.'); };
  // Tin còn sót của luồng đã dừng thì bỏ.
  nay.onmessage = ({data}) => may === nay && ({
    dap() { const c = choDap.get(data.ma); choDap.delete(data.ma); data.loi ? c?.hong(new Error(data.loi)) : c?.ok(data.kq); },
    san_sang() { san = true; mau = data.mau || null; tinh.nap(mau, 'cu'); veNhap(); baoSan(); $('ban').textContent = 'Phần mềm ' + data.ban + (data.ngay ? ', gói tạo lúc ' + data.ngay : '') + (data.thieu ? '. Gói này thiếu: ' + data.thieu + '. Phần nào dựa vào các tệp ấy sẽ không chạy.' : ''); hien('chon', true); hien('doi_goi', true); khiXong?.(true); },
    khong_mo() { boMay('chua_co'); trangThai('Chưa có phần mềm trong máy.'); loi(chuLoi(data.loi)); hien('moi', true); khiXong?.(false); },
    tien_do() { const {thu, tong} = data.tin; $('chay_thanh').max = tong; $('chay_thanh').value = thu - 1; dangRa.chu = `Hồ sơ ${thu} trên ${tong}`; veGio(); },
    khong_chay() { const nen = dangRa?.nen; ketThuc(); nen ? nen(null, data.loi) : loi(data.loi); },
    async xong() {
      const nen = dangRa?.nen, b = {id: dangRa?.id || data.luot + '-' + crypto.randomUUID().slice(0, 8), luc: Date.now(), ban: data.ban, ho_so: data.ho_so, html: data.html, kem: data.kem, tu_anh: !!nen};
      ketThuc();
      try { await kho.catBaoCao(b); } catch (e) { loi(khongCat('báo cáo này', e) + ' Xem và gửi đi trước khi đóng ứng dụng.'); }
      await veDanhSach(); nen ? nen(b) : mo(b);
    },
  })[data.loai]?.();
  nay.postMessage({viec: 'mo', goi}, [goi]);
}

// Mở phần mềm đang cất trong máy; chưa có thì mời nạp.
async function moLai() {
  const goi = await kho.layGoi();
  if (goi) return moMay(goi);
  boMay('chua_co'); trangThai('Chưa có phần mềm trong máy.'); hien('moi', true);
}

function veGio() {
  if (!dangRa) return;
  const s = Math.round((Date.now() - dangRa.tu) / 1000);
  $('chay_chu').textContent = `${dangRa.chu}, đã chạy ${s < 60 ? s + ' giây' : Math.floor(s / 60) + ' phút ' + s % 60 + ' giây'}`;
}

function batDau(them) {
  loi(''); hien('chon', false); hien('chay', true); $('chay_thanh').value = 0; $('doi_goi').disabled = true;
  dangRa = {tu: Date.now(), ...them}; veGio(); dongHo = setInterval(veGio, 1000); giuManHinh(); veNhap();
  return dangRa;
}
function ketThuc() {
  dangRa = null; clearInterval(dongHo); manHinh?.release?.(); manHinh = null;
  hien('chay', false); hien('chon', san); $('doi_goi').disabled = false; veNhap();
}

const giuManHinh = async () => { try { const k = await navigator.wakeLock?.request('screen'); if (dangRa) manHinh = k; else k?.release(); } catch { /* máy không cho thì thôi */ } };
document.addEventListener('visibilitychange', () => { if (dangRa && !document.hidden) giuManHinh(); });

// Tên trùng: tệp Word vào thư mục riêng để giữ nguyên tên (tên là mã hồ sơ); PDF thêm số để vẫn nằm chung chỗ với phiếu khác của người bệnh.
export function datDuong(tep) {
  const da = new Set();
  return tep.map(f => {
    let d = (f.webkitRelativePath || f.name).normalize('NFC').split('/').filter(p => p && p !== '..' && p !== '.').join('/');
    for (let n = 2, goc = d; da.has(d); n++) d = /\.docx$/i.test(goc) ? `trung ${n}/${goc}` : goc.replace(/(\.[^.]*)?$/, ` (${n})$1`);
    da.add(d);
    return d;
  });
}

async function ra(tep) {
  tep = tep.filter(f => !/(^|\/)\./.test(f.webkitRelativePath || f.name));
  if (!tep.length || !san) return;
  const luot = batDau({chu: `Đang đọc ${tep.length} tệp`});
  try {
    const duong = datDuong(tep), gui = [];
    for (const [i, f] of tep.entries()) gui.push({duong: duong[i], noi_dung: await f.arrayBuffer()});
    if (dangRa === luot) may.postMessage({viec: 'ra', tep: gui}, gui.map(g => g.noi_dung));  // khác nghĩa là đã bấm Dừng trong lúc đọc tệp
  } catch { if (dangRa === luot) { ketThuc(); loi(KHONG_DOC); } }
}

const ngayGio = t => new Date(t).toLocaleString('vi-VN', {day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit'});

async function veDanhSach() {
  let cac = await kho.cacBaoCao();
  for (const b of cac.filter(b => Date.now() - b.luc > GIU)) await kho.xoaBaoCao(b.id);
  cac = cac.filter(b => Date.now() - b.luc <= GIU).sort((a, b) => b.luc - a.luc);
  $('ds').replaceChildren(...cac.map(b => {
    const li = document.createElement('li'), nut = document.createElement('button'), xoa = document.createElement('button');
    const ten = document.createElement('b'), phu = document.createElement('span');
    const viec = b.ho_so.reduce((s, h) => s + h.viec, 0), hong = b.ho_so.filter(h => h.loi.length).length;
    ten.textContent = ngayGio(b.luc); phu.className = 'nhe';
    phu.textContent = (b.tu_anh ? 'Bệnh án từ ảnh chụp, ' : `${b.ho_so.length} hồ sơ, `) + `${viec} việc cần xem` + (hong ? `, ${hong} hồ sơ có phần chưa chạy được` : '');
    nut.type = xoa.type = 'button'; nut.className = 'mo'; nut.append(ten, phu); nut.onclick = () => mo(b);
    xoa.className = 'xoa'; xoa.textContent = 'Xóa'; xoa.setAttribute('aria-label', 'Xóa báo cáo ' + ten.textContent);
    xoa.onclick = async () => { await kho.xoaBaoCao(b.id); veDanhSach(); };
    li.append(nut, xoa); return li;
  }));
  hien('da_ra', cac.length > 0);
}

let dangXem = null;
// Khung báo cáo nằm ở gốc riêng, cách ly với kho trong máy. Khung như vậy không đi qua phần ngoại tuyến nên phải đưa trang vào bằng srcdoc.
const trangXem = fetch('./xem.html').then(r => r.text());
async function mo(b) {
  dangXem = b; $('xem_ten').textContent = ngayGio(b.luc); $('gui').hidden = !b.kem.length;
  hien('nha', false); hien('xem', true); $('khung').srcdoc = await trangXem;
}
addEventListener('message', e => { if (dangXem && e.source === $('khung').contentWindow && e.data === 'san_sang') e.source.postMessage(dangXem.html, '*'); });
$('ve').onclick = () => { dangXem = null; $('khung').removeAttribute('srcdoc'); hien('xem', false); hien('nha', true); };

// ---------------------------------------------------------------- bệnh án ghép từ các phiếu và tờ điều trị đã chụp

// Mỗi thứ trong ``trang`` là một phiếu (có ``so``) hay một lần ghi trên tờ điều trị (có ``dien_bien``, ``y_lenh``). Chỉ có số và chữ bác sĩ đã soát, không có ảnh. Cất trong máy để chụp dở vẫn còn khi iPhone đóng ứng dụng; tự xóa sau 7 ngày như báo cáo.
// ``lan`` tăng mỗi khi có thay đổi, để biết báo cáo đang có đã cũ so với số hiện tại chưa.
const nhapMoi = () => ({id: crypto.randomUUID(), luc: Date.now(), tuoi: '', gioi: '', chan_doan: '', trang: [], lan: 0, ra: null});
const cu = () => nhap.ra && nhap.ra.lan !== nhap.lan;
// Số ở các mục tính có thuộc bệnh án từ ảnh đang có không. Vừa mở lại ứng dụng, hoặc bác sĩ tự gõ số của người khác, thì không: hai bên phải đứng riêng.
const noi = () => nhap.trang.some(t => tinh.coAnh(t.id));
let nhap = nhapMoi(), henCat = 0;
const catNhap = () => { clearTimeout(henCat); henCat = setTimeout(() => (nhap.trang.length ? kho.catNhap(nhap) : kho.xoaNhap()).catch(() => {}), 200); };
const cauRa = () => dangRa?.nen ? 'Đang rà bệnh án từ ảnh…' : nhap.loi ? 'Chưa rà được: ' + nhap.loi : nhap.ra ? `Đã rà bệnh án từ ảnh: ${nhap.ra.viec ? nhap.ra.viec + ' việc cần xem' : 'không có việc cần xem'}${nhap.ra.nhan_dinh ? `, ${nhap.ra.nhan_dinh} nhận định` : ''}.` : '';
const xemRa = async () => { const b = (await kho.cacBaoCao()).find(x => x.id === nhap.ra?.id); b ? mo(b) : raNhap(); };

// Dòng cho biết việc rà tự chạy tới đâu: ở mục Hồ sơ và ở cuối các mục tính
function veRa(o) {
  const chu = o === $('nhap_ra') ? nhap.trang.length && cauRa() : noi() && cauRa();
  o.replaceChildren(...(chu ? [tao('p', {textContent: chu, role: 'status'}), nhap.ra && !dangRa?.nen && nut('Xem báo cáo rà soát', '', xemRa), cu() && !dangRa && nut('Số đã sửa, rà lại', '', raNhap)].filter(Boolean) : []));
}
function veNhap() {
  hien('tu_anh', san && !!mau); veRa($('nhap_ra')); tinh.veRa();
  const co = nhap.trang.length > 0;
  for (const id of ['nhap_co', 'nguoi_moi']) hien(id, co);
  $('ds_anh').replaceChildren(...nhap.trang.map(t => tao('li', {}, tao('button', {type: 'button', className: 'mo', onclick: () => t.so ? xemSo(t) : suaLanGhi(t)}, tao('b', {textContent: `${tenTrang(t)} ${t.ngay} ${t.gio}`}), tao('span', {className: 'nhe tom_tat', textContent: tomTat(t)})),
    nut('Xóa', 'xoa', () => { nhap.trang = nhap.trang.filter(x => x !== t); daSua(); veNhap(); }, {'aria-label': `Xóa ${tenTrang(t).toLowerCase()} ${t.ngay} ${t.gio}`, disabled: !!dangRa}))));
  $('nhap_nhac').textContent = (nhap.nhac || []).join(' '); hien('nhap_nhac', co && !!nhap.nhac?.length);
  $('nhap_ra_lai').disabled = !!dangRa; $('nhap_ra_lai').textContent = nhap.ra ? 'Rà lại bệnh án này' : 'Rà bệnh án này';
}
const tenTrang = t => !t.so ? (t.tiep ? 'Tờ điều trị, phần tiếp' : 'Tờ điều trị') : t.loai_mau ? 'Khí máu' : 'Phiếu';
const tomTat = t => t.so ? t.so.filter(s => s.so).map(s => `${s.ten} ${s.so}`).join(', ') : [t.dien_bien, t.y_lenh].filter(Boolean).join(' ').replace(/\n/g, ' ');
// Xem, sửa lại chữ của một lần ghi trên tờ điều trị
function suaLanGhi(t) {
  if (dangRa) return;
  hien('nha', false); hien('soat', true);
  const dong = () => { hien('soat', false); hien('nha', true); $('soat_than').replaceChildren(); $('soat_bo').textContent = '‹ Bỏ ảnh'; $('soat_bo').onclick = cuBo; }, cuBo = $('soat_bo').onclick;
  $('soat_bo').textContent = '‹ Quay lại'; $('soat_bo').onclick = dong;
  suaMuc(t, moi => { const sua = Object.keys(moi).some(k => moi[k] !== (t[k] || '')); Object.assign(t, moi); dong(); if (sua) { nhap.trang.sort(theoGio); daSua(); veNhap(); raNhap(); } });
}
function veNguoi() {
  $('nhap_tuoi').value = nhap.tuoi; $('nhap_cd').value = nhap.chan_doan;
  $('nhap_gioi').replaceChildren(chonMot([{gt: 'Nam', ten: 'Nam'}, {gt: 'Nữ', ten: 'Nữ'}], nhap.gioi, v => { nhap.gioi = v; daSua(); }, {ten: 'Giới'}));
}
function daSua() { nhap.lan++; catNhap(); veRa($('nhap_ra')); tinh.veRa(); }
$('nhap_tuoi').oninput = e => { nhap.tuoi = e.target.value.trim(); if (noi()) tinh.datTuoi(nhap.tuoi); daSua(); };
$('nhap_cd').oninput = e => { nhap.chan_doan = e.target.value; daSua(); };

async function raNhap() {
  if (!san || !nhap.trang.length) return;
  if (dangRa) { dangRa.lai = true; return; }          // chụp thêm trong lúc đang rà: rà lại ngay sau lượt này
  const nay = nhap, lan = nay.lan, luot = batDau({chu: 'Đang ghép bệnh án từ ảnh', id: 'anh-' + nhap.id, nen(b, l) {
    if (nhap === nay) {
      nay.loi = l || ''; if (b) { const h = b.ho_so[0]; nay.ra = {id: b.id, viec: h.viec, nhan_dinh: h.nhan_dinh || 0, lan}; }
      catNhap(); veNhap();
    }
    if (luot.lai) raNhap();
  }});
  try {
    const {tuoi, gioi, chan_doan, trang} = nay, tep = await hoi('ho_so', {tuoi, gioi, chan_doan, trang});
    if (dangRa === luot) may.postMessage({viec: 'ra', tep: [{duong: 'Bệnh án từ ảnh.docx', noi_dung: tep}]}, [tep]);
  } catch (e) { if (dangRa === luot) { ketThuc(); luot.nen(null, e.message); } }
}
function nguoiMoi() { nhap = nhapMoi(); catNhap(); veNguoi(); veNhap(); }

const thuTu = p => p.ngay.split('/').reverse().join('') + p.gio + +!!p.tiep, theoGio = (a, b) => thuTu(a) < thuTu(b) ? -1 : 1;
const dien = t => tinh.dien([...t.so.filter(s => s.so), ...(t.loai_mau ? [{khoa: 'loai_mau', chon: t.loai_mau}] : [])], t.id, `${t.gio} ngày ${t.ngay.slice(0, 5)}`);
// Bấm vào một phiếu trong bệnh án: đưa số sang các mục tính, phiếu vừa bấm điền sau cùng
async function xemSo(t) {
  if (!san) return;
  tinh.xoa(); for (const x of nhap.trang.filter(x => x !== t && x.so)) dien(x);
  dien(t); if (nhap.tuoi) tinh.datTuoi(nhap.tuoi);
  moThe(t.so.some(s => s.khoa === 'ph') ? 'khi_mau' : 'thang_diem'); await tinh.xong(); tinh.denKetQua();
}

// Chụp hoặc chọn ảnh ở mục nào cũng qua đây: soát số, điền vào các mục tính, chép vào bệnh án từ ảnh rồi tự rà.
const doc = moChup({hoi, mau: () => mau});
async function nhanAnh(tep, tuMay) {
  if (!tep.length) return;
  if (!san || !mau) return loi(san ? 'Cần nạp bản phần mềm mới để đọc ảnh.' : 'Phần mềm chưa sẵn sàng, đợi thêm một lát rồi chụp lại.');
  if (dangRa && !dangRa.nen) return loi('Đang rà hồ sơ. Đợi xong hoặc bấm Dừng ở mục Hồ sơ rồi chụp lại.');
  loi('');
  // «Cùng người bệnh» là cùng với ai: với số vừa gõ tay ở mục tính, hoặc với bệnh án từ ảnh đang có.
  const oHoSo = theMo === 'ho_so', goTay = tinh.coSo() && !noi(), theoTay = goTay && !(oHoSo && nhap.trang.length), moi = nhap.trang.at(-1);
  const dangCo = theoTay ? tinh.tomTat() : moi && !oHoSo ? [nhap.tuoi && nhap.tuoi + ' tuổi', nhap.gioi.toLowerCase(), `${nhap.trang.length} mục, mới nhất lúc ${moi.gio} ngày ${moi.ngay.slice(0, 5)}`].filter(Boolean).join(', ') : '';
  const phieu = await doc(tep, {nguoi: theoTay ? {tuoi: tinh.lay('tuoi')?.so || '', gioi: ''} : nhap, dangCo, da_co: theoTay ? [] : nhap.trang.filter(t => !t.so)}, tuMay ? () => $('may_anh').click() : null);
  if (!phieu.length) return;
  const khac = phieu.some(p => p.khac);
  if (khac || theoTay) nhap = nhapMoi();
  if (khac || goTay && !theoTay) tinh.xoa();
  for (const p of phieu) for (const k of ['tuoi', 'gioi', 'chan_doan']) if (p[k]) nhap[k] = p[k];
  const them = phieu.flatMap(p => p.muc || [{id: p.id, ngay: p.ngay, gio: p.gio, loai_mau: p.loai_mau, so: p.so}]), so = them.filter(t => t.so).sort(theoGio);
  if (mau.to) ({trang: nhap.trang, nhac: nhap.nhac} = await hoi('gop', {trang: nhap.trang, moi: them})); else nhap.trang.push(...them);
  nhap.trang.sort(theoGio); so.forEach(dien); if (nhap.tuoi && (so.length || noi())) tinh.datTuoi(nhap.tuoi);          // phiếu lấy sau cùng điền sau, nên mục tính giữ số mới nhất
  daSua(); veNguoi(); veNhap();
  if (!oHoSo && !so.length) { moThe('ho_so'); $('tu_anh').scrollIntoView({behavior: 'smooth', block: 'start'}); }          // tờ điều trị không có số nào cho mục tính
  else if (!oHoSo) {
    tinh.mo(theMo); await tinh.xong();
    if (theMo === 'khi_mau' && !so.some(t => t.so.some(s => s.khoa === 'ph' || s.khoa === 'pco2'))) loi(`Phiếu này không có số khí máu. ${so.reduce((n, t) => n + t.so.length, 0)} số đọc được đã vào bệnh án từ ảnh ở mục Hồ sơ.`);
    if (!$('tinh').hidden) tinh.denKetQua();
  }
  raNhap();
}
$('may_anh').onchange = e => { const t = [...e.target.files]; e.target.value = ''; nhanAnh(t, true); };
$('thu_vien').onchange = e => { const t = [...e.target.files]; e.target.value = ''; nhanAnh(t, false); };
$('nhap_chup').onclick = () => $('may_anh').click(); $('nhap_chon').onclick = () => $('thu_vien').click();
$('nhap_ra_lai').onclick = raNhap;
const hoiNguoiMoi = () => { if (confirm('Sang người bệnh khác? Số ở các mục tính và bệnh án đang ghép từ ảnh sẽ được xóa. Báo cáo đã rà vẫn còn.')) { tinh.xoa(); nguoiMoi(); } };
$('nguoi_moi').onclick = hoiNguoiMoi;

const tinh = moTinh({
  hoi, trang: $('tinh'), tom: $('tom'), khiChup: o => $(o).click(), khiNap: () => $('goi').click(), veRa, khiXoa: () => noi() ? hoiNguoiMoi() : confirm('Xóa hết số đang có ở các mục tính?') && tinh.xoa(),
  khiSua(khoa, g) {           // sửa ở mục tính một số lấy từ ảnh, tuổi hay loại mẫu thì bệnh án từ ảnh cũng sửa theo
    if (!noi()) return;
    const t = nhap.trang.find(t => t.id === g.anh), s = t?.so?.find(x => x.khoa === khoa);
    if (khoa === 'tuoi') { nhap.tuoi = g.so; $('nhap_tuoi').value = g.so; }
    else if (khoa === 'loai_mau' && t) t.loai_mau = g.chon;
    else if (s) Object.assign(s, {so: g.so, don_vi: g.don_vi});
    else return;
    daSua(); veNhap();
  },
});

// ---------------------------------------------------------------- các mục ở đáy màn hình

const cuon = {}; let theMo = 'ho_so';
function moThe(ten) {
  cuon[theMo] = scrollY; theMo = ten;
  for (const n of document.querySelectorAll('#the button')) n.dataset.the === ten ? n.setAttribute('aria-current', 'page') : n.removeAttribute('aria-current');
  hien('ho_so', ten === 'ho_so'); hien('tinh', ten !== 'ho_so');
  if (ten !== 'ho_so') tinh.mo(ten); else hien('tom', false);
  scrollTo(0, cuon[ten] || 0);
}
for (const n of document.querySelectorAll('#the button')) n.onclick = () => moThe(n.dataset.the);

const TEN_KEM = {'BAO_CAO.docx': 'Báo cáo Word', 'TONG_HOP.xlsx': 'Bảng tổng hợp Excel', 'HO_HAP_KHI_MAU_THAN.docx': 'Hô hấp, khí máu, thận (Word)'};
$('gui').onclick = () => {
  $('hop_ten').textContent = 'Mở hoặc gửi tệp';
  $('hop_ds').replaceChildren(...dangXem.kem.map(k => {
    const [, so, ten] = k.ten.split('/'), nut = document.createElement('button');
    nut.type = 'button'; nut.textContent = `${so}: ${TEN_KEM[ten] || ten}`;
    nut.onclick = async () => {
      const f = new File([k.noi_dung], `${so}_${ten}`, {type: ten.endsWith('.xlsx') ? 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' : 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'});
      if (navigator.canShare?.({files: [f]})) { try { await navigator.share({files: [f]}); } catch { /* người dùng đóng bảng chia sẻ */ } return; }
      const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
    };
    return nut;
  }));
  $('hop').showModal();
};
$('hop_dong').onclick = () => $('hop').close();

for (const [nut, o] of [['chon_tep', 'tep'], ['chon_tm', 'thu_muc'], ['nap_goi', 'goi'], ['doi_goi', 'goi']]) $(nut).onclick = () => $(o).click();
for (const o of ['tep', 'thu_muc']) $(o).onchange = e => { const t = [...e.target.files]; e.target.value = ''; ra(t); };
$('goi').onchange = async e => {
  const f = e.target.files[0]; if (!f) return;
  loi('');
  let goi;
  try { goi = await f.arrayBuffer(); } catch { return loi(KHONG_DOC); } finally { e.target.value = ''; }
  // Chỉ thay bản đang có khi gói mới đã mở được. Cất nguyên dãy byte: Safari có lúc không cất hoặc không mở lại được Blob.
  moMay(goi.slice(0), async ok => {
    if (ok) { try { await kho.catGoi(goi); navigator.storage?.persist?.(); } catch (l) { loi(khongCat('phần mềm', l) + ' Mở ứng dụng từ biểu tượng trên màn hình chính, không dùng thẻ riêng tư, rồi nạp lại.'); } return; }
    moLai();
  });
};
$('mo_lai').onclick = () => location.reload();
$('dung').onclick = () => { may?.terminate(); boMay('dang_mo'); ketThuc(); trangThai('Đang dừng…'); moLai(); };
$('xoa_het').onclick = async () => { if (confirm('Xóa mọi báo cáo trên máy này?')) { await kho.xoaHet(); veDanhSach(); } };

async function luuVo() {
  try {
    if (navigator.serviceWorker.controller) navigator.serviceWorker.addEventListener('controllerchange', () => hien('co_moi', true), {once: true});
    const dk = await navigator.serviceWorker.register('./ngoai_tuyen.js'), moi = dk.installing || dk.waiting;
    if (!dk.active) await new Promise((ok, hong) => { moi.onstatechange = () => moi.state === 'activated' ? ok() : moi.state === 'redundant' && hong(); });
    daLuu = true;
  } catch { daLuu = false; }
  if (san) baoSan();
}

(async () => {
  try {
    luuVo();
    await veDanhSach();
    const cu = await kho.layNhap(); if (cu && Date.now() - cu.luc <= GIU) nhap = cu; else if (cu) kho.xoaNhap();
    veNguoi();
    await moLai();
  } catch { trangThai('Không mở được kho trong máy.'); loi('Safari đang ở chế độ duyệt riêng tư hoặc máy hết chỗ. Mở ứng dụng từ biểu tượng trên màn hình chính.'); }
})();
