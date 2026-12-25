import * as kho from './kho.js';

const $ = id => document.getElementById(id), hien = (id, co) => { $(id).hidden = !co; };
const NGAY = 86400000, GIU = 7 * NGAY;
let may = null, san = false, daLuu = null, dangRa = null, manHinh = null, dongHo = null;

const loi = chu => { $('bao').textContent = chu || ''; hien('bao', !!chu); };
const trangThai = chu => { $('trang_thai').textContent = chu; };
// Chỉ nói «Không cần mạng» khi cả vỏ ứng dụng đã nằm trong máy (daLuu: null là đang lưu, false là lưu hỏng).
const baoSan = () => trangThai('Sẵn sàng. ' + (daLuu ? 'Không cần mạng.' : daLuu === null ? 'Đang lưu ứng dụng vào máy, giữ mạng thêm một lát.' : 'Chưa dùng được khi không có mạng: đóng hẳn rồi mở lại khi có mạng.'));
const KHONG_DOC = 'Không đọc được tệp đã chọn. Nếu tệp còn trên iCloud, mở ứng dụng Tệp, tải về máy rồi chọn lại.';
const GOI_HONG = {BadZipFile: 'Tệp này không phải gói phần mềm cho iPhone.', GOI_SAI_DINH_DANG: 'Tệp này không phải gói phần mềm cho iPhone.', GOI_SAI_MA_BAM: 'Gói bị hỏng khi chuyển sang máy. Chuyển lại từ máy Mac rồi nạp lại.',
  GOI_THIEU_HOAC_THUA_TEP: 'Gói bị thiếu tệp. Chuyển lại từ máy Mac rồi nạp lại.'};
const khongCat = (gi, e) => e?.name === 'QuotaExceededError' ? `Máy không còn chỗ để giữ ${gi}.` : `Chưa giữ được ${gi} trong máy (${e?.name || e}).`;
const chuLoi = l => Object.entries(GOI_HONG).find(([ma]) => l.includes(ma))?.[1] || 'Không mở được phần mềm (' + l + ').';

function moMay(goi, khiXong) {
  may?.terminate();
  san = false;
  hien('moi', false); hien('chon', false);
  trangThai('Đang chuẩn bị, khoảng nửa phút…');
  const nay = may = new Worker('./may.js', {type: 'module'});
  nay.onerror = () => { if (may !== nay) return; may = null; ketThuc(); trangThai('Phần mềm bị dừng.'); loi('Phần mềm dừng giữa chừng, thường do máy thiếu bộ nhớ. Đóng hẳn ứng dụng rồi mở lại, và rà ít hồ sơ hơn một lần.'); };
  // Tin còn sót của luồng đã dừng thì bỏ.
  nay.onmessage = ({data}) => may === nay && ({
    san_sang() { san = true; baoSan(); $('ban').textContent = 'Phần mềm ' + data.ban + (data.thieu ? '. Gói này thiếu: ' + data.thieu + '. Phần nào dựa vào các tệp ấy sẽ không chạy.' : ''); hien('chon', true); hien('doi_goi', true); khiXong?.(true); },
    khong_mo() { trangThai('Chưa có phần mềm trong máy.'); loi(chuLoi(data.loi)); hien('moi', true); khiXong?.(false); },
    tien_do() { const {thu, tong} = data.tin; $('chay_thanh').max = tong; $('chay_thanh').value = thu - 1; dangRa.chu = `Hồ sơ ${thu} trên ${tong}`; veGio(); },
    khong_chay() { ketThuc(); loi(data.loi); },
    async xong() {
      const b = {id: data.luot + '-' + crypto.randomUUID().slice(0, 8), luc: Date.now(), ban: data.ban, ho_so: data.ho_so, html: data.html, kem: data.kem};
      ketThuc();
      try { await kho.catBaoCao(b); } catch (e) { loi(khongCat('báo cáo này', e) + ' Xem và gửi đi trước khi đóng ứng dụng.'); }
      await veDanhSach(); mo(b);
    },
  })[data.loai]?.();
  nay.postMessage({viec: 'mo', goi}, [goi]);
}

// Mở phần mềm đang cất trong máy; chưa có thì mời nạp.
async function moLai() {
  const goi = await kho.layGoi();
  if (goi) return moMay(goi);
  trangThai('Chưa có phần mềm trong máy.'); hien('moi', true);
}

function veGio() {
  if (!dangRa) return;
  const s = Math.round((Date.now() - dangRa.tu) / 1000);
  $('chay_chu').textContent = `${dangRa.chu}, đã chạy ${s < 60 ? s + ' giây' : Math.floor(s / 60) + ' phút ' + s % 60 + ' giây'}`;
}

function ketThuc() {
  dangRa = null; clearInterval(dongHo); manHinh?.release?.(); manHinh = null;
  hien('chay', false); hien('chon', san); $('doi_goi').disabled = false;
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
  loi(''); hien('chon', false); hien('chay', true); $('chay_thanh').value = 0; $('doi_goi').disabled = true;
  const luot = dangRa = {tu: Date.now(), chu: `Đang đọc ${tep.length} tệp`}; veGio(); dongHo = setInterval(veGio, 1000); giuManHinh();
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
    phu.textContent = `${b.ho_so.length} hồ sơ, ${viec} việc cần xem` + (hong ? `, ${hong} hồ sơ có phần chưa chạy được` : '');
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
$('dung').onclick = () => { may?.terminate(); san = false; ketThuc(); trangThai('Đang dừng…'); moLai(); };
$('xoa_het').onclick = async () => { if (confirm('Xóa mọi báo cáo trên máy này?')) { await kho.xoaHet(); veDanhSach(); } };

async function luuVo() {
  try {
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
    await moLai();
  } catch { trangThai('Không mở được kho trong máy.'); loi('Safari đang ở chế độ duyệt riêng tư hoặc máy hết chỗ. Mở ứng dụng từ biểu tượng trên màn hình chính.'); }
})();
