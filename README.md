# Khung ứng dụng «Rà hồ sơ»

Khung chạy ngoại tuyến cho iPhone. Khung này không có luật, tài liệu nguồn hay dữ liệu người bệnh; mở ra chỉ thấy nút nạp tệp phần mềm. Mạng chỉ cần khi cài hoặc cập nhật khung.

**Không đưa hồ sơ, ảnh phiếu, báo cáo hay tệp phần mềm (`.zip` đóng gói từ máy Mac) vào kho này.**

Thư mục `py/` là các gói phần mềm nguồn mở giữ nguyên bản: Pyodide 314.0.8 (MPL-2.0, https://github.com/pyodide/pyodide), thư viện chuẩn Python (PSF), lxml (BSD), openpyxl, et_xmlfile, python-docx (MIT), pypdf (BSD), typing_extensions (PSF).

Thư mục `doc/` là các bộ đọc chữ nguồn mở, chạy ngay trong máy:

- onnxruntime-web 1.31.1 (MIT, Microsoft), giữ nguyên bản.
- Ba mô hình PP-OCRv6 của PaddleOCR (Apache-2.0, Baidu và các tác giả PaddleOCR, https://github.com/PaddlePaddle/PaddleOCR; bản ONNX lấy từ RapidOCR và PaddleOCR): `tim.onnx`, `doc_nho.onnx`, `doc_lon.onnx`. Đã sửa so với bản gốc: trọng số cất ở dạng số 16 bit để tải nhẹ hơn, cách tính không đổi; `doc_nho` và `doc_lon` chỉ trả chữ chắc nhất kèm độ chắc ở mỗi bước, không trả cả bảng chữ.
- AsterNet (MIT, asterxlabs, https://huggingface.co/asterxlabs/asternet-vietnamese-ocr, gói npm @asterxlabs/asterocr 1.0.2): `doc_viet.onnx`. Đã sửa: trọng số cất ở dạng số 8 và 16 bit.
- Tesseract (Apache-2.0, https://github.com/tesseract-ocr/tesseract) dịch sang WebAssembly trong gói tesseract.js-core 6.1.2 (Apache-2.0, https://github.com/naptha/tesseract.js-core), cùng dữ liệu tiếng Việt `vie.traineddata` của dự án Tesseract (Apache-2.0, bản số nguyên trong gói npm @tesseract.js-data/vie 1.0.0). Giữ nguyên bản.

Giấy phép ở `giay_phep/`.
