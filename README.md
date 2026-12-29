# Cung điện ký ức

Nhớ 500 chữ số thập phân của π bằng cách đi qua căn nhà thật trong tưởng tượng. Có 10 khu vực × 5 điểm, mỗi điểm giữ 5 hình ảnh (10 chữ số).

## Tài liệu

| File | Nội dung |
|---|---|
| `docs/muc-tieu.md` | Mục tiêu, nguyên tắc dựng câu chuyện, cách ôn tập |
| `docs/tuyen-duong.md` | Tuyến đường đã chốt: 50 điểm theo thứ tự |
| `docs/ma-so-00-99.md` | Bảng mã 2 chữ số → hình ảnh |
| `docs/phat-trien.md` | Quy ước vẽ, cấu trúc mã, kiểm tra trước khi bàn giao |

## Trang

- `cung-dien-ky-uc.html` có 2 tab:
  - **Hành trình:** sơ đồ từng khu vực và đường đi.
  - **Luyện nhớ chữ số π:** sơ đồ bên trái. Bấm vào vật thì hiện 10 chữ số của vật đó, bên dưới là ô ghi chú.
- `ma-so.html`: bảng mã. `pi.html`: bảng 500 chữ số.
- `game.html`: danh sách game luyện bảng mã. `mua-ma-so.html`: Mưa Mã Số. `lat-the.html`: Lật thẻ. `luyen-ma-so.html`: Nhớ π. `thi-pi.html`: Thi π (tự gõ, không gợi ý, chấm khi nhấn Hoàn thành; xuôi hoặc ngược theo cặp). `on-diem.html`: Ôn điểm (hỏi lại điểm hay sai, lấy kết quả từ cả Thi π và Nhớ π). `so-ngau-nhien.html`: Số ngẫu nhiên.

## Yêu cầu dành cho Claude

- Chỉ dùng HTML/CSS/JS thuần, mở offline bằng Chrome. Không thêm framework, CDN, máy chủ hay bước build. Giữ giao diện tiếng Việt.
- CSS/JS dùng chung hoặc của trang mới đặt trong `assets/css/` và `assets/js/`, nạp bằng `<link>` / `<script src>` thường (không `type="module"`) để chạy được qua `file://`.
- `cung-dien-ky-uc.html`: giữ đúng 2 tab. Không thêm lại ảnh phác thảo gốc, bài tập bấm tìm đồ vật, thống kê hay đồng hồ.
- Chỉnh khu vực nào thì chỉ sửa khu vực đó. Nếu cần vị trí đồ vật mới thì hỏi tôi trước.
- Đổi tên điểm thì sửa cả `rooms` trong HTML, `docs/tuyen-duong.md` và `DIEM` trong `assets/js/ma-so-data.js`. Sửa mã số thì sửa cả `assets/js/ma-so-data.js` và `docs/ma-so-00-99.md`.
- Khi tôi hỏi một số hay một điểm ứng với hình gì, tra `docs/ma-so-00-99.md`. Khi tạo câu chuyện cho một điểm, theo `docs/muc-tieu.md`.
