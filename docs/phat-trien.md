# Phát triển `cung-dien-ky-uc.html`

## Quy ước vẽ

- Mặt bằng 2D nhìn từ trên xuống. Bám vị trí tương đối và hướng đặt trong ảnh. Đồ vật cần lớn, rõ, dễ nhận diện, có thể điều chỉnh tỷ lệ.
- Số và tên đặt bên ngoài vật thể. Nét liền ngắn chỉ vào đồ vật, nét đứt có mũi tên nối các điểm theo thứ tự. Tránh để đường đi đè lên vật thể hoặc nhãn. Điểm thường màu xanh, điểm đang chọn màu cam.
- Đồ vật cùng vị trí nhưng khác độ cao phải thể hiện rõ quan hệ trên dưới. Hướng nhìn có thể khác nhau giữa các phòng.
- Vật đã bị thay khỏi danh sách thì xóa khỏi hình. Chỗ cửa để trống làm lối vào.

### Chi tiết đã chỉnh, giữ nguyên

- **Sân:**
  - cổng lớn bên trái;
  - ô tô trắng, đầu xe quay sang phải;
  - giá dép inox sát góc trên bên phải, camera ngay phía trên giá dép;
  - vòi nước phía trên bên trái.
- **Phòng khách:**
  - cửa inox bạc, quạt trần ở giữa phòng, tivi phía dưới;
  - bàn đen đặt dọc sát tường phải, phía dưới bên phải để trống làm lối ra cầu thang;
  - bộ ghế gỗ nâu (một dài, một ngắn) kê sát tường trên, từ mép trái kéo đến gần bàn uống nước.
- **WC tầng 1:**
  - lối vào để trống ở tường dưới, hở từ ngang bệ rửa mặt sang tận góc phải;
  - đèn tuýp dài khoảng 50 cm ở tường phải, ống thoát sàn ở góc trên bên phải;
  - bồn cầu giữa phòng quay về bệ rửa mặt, hộp giấy gắn ở tường dưới, ngang với bồn cầu.
- **Phòng 09:** tủ sấy nhỏ màu xanh, đặt giữa cửa và tủ vải.

## Cấu trúc mã

1. **Mảng `plans`:** mỗi khu vực là một phần tử `[loc, draw, zoom?]`.
   - `loc` gồm 5 phần tử `{x, y, hint, label?}` theo thứ tự.
   - `label` là `"up"`, `"left"` hoặc `"right"`; mặc định nhãn nằm dưới nút.
   - `x, y` là tâm nút số, không phải vị trí vật.
   - Tên đồ vật lấy từ `rooms`; riêng sân lấy từ `points`.
2. **Hệ tọa độ:**
   - Mọi phòng dùng khung 1000 × `ROOM_H` (448), canvas 2000 × 896.
   - Hàm vẽ gọi `g.setTransform(c.width/1000, 0, 0, c.height/ROOM_H, 0, 0)`, phủ nền rồi `g.scale(zoom, zoom)` quanh tâm.
   - Dùng lại các hàm `rr`, `line`, `ellipse`, `shadow`. Nút số là phần tử HTML, dùng lại qua `pins`.
3. **Hàm `select(i)`:**
   - `selected` chạy từ 0 đến 49, `r = Math.floor(selected/5)`, `j = selected % 5`.
   - Tầng lấy từ mảng `floors`.
4. **Dữ liệu và lưu trữ:**
   - `piDigits` là chuỗi; mỗi điểm lấy 10 ký tự từ `selected*10`.
   - localStorage dùng 3 khóa: `pi-house-yard-notes` (ghi chú), `pi-house-selected` (điểm đang chọn), `pi-house-mode` (tab).
   - Ghi chú gắn theo số điểm, không theo tên đồ vật. Đổi đường dẫn file có thể làm mất ghi chú cũ.

## Kiểm tra trước khi bàn giao

- Mở file offline, kiểm tra cả màn hình rộng và hẹp. Trên màn hình hẹp chỉ hiện tên của điểm đang chọn.
- Bấm nút khu vực 01–10, bấm số trên bản đồ, dùng phím mũi tên. Kiểm tra lúc đổi tầng: 15 → 16, 20 → 21, 35 → 36.
- Tab luyện nhớ, điểm 16:
  - phải thấy "Ghế để đồ", khoảng 151–160;
  - số chỉ hiện khi bấm vào vật;
  - điểm 50 ứng với 491–500.
- Các phòng không được yêu cầu phải giữ nguyên. Nêu rõ nếu chỉ kiểm tra bằng mã, chưa chạy trên trình duyệt.
