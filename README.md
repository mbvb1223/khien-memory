# Cung điện ký ức

## Yêu cầu dành cho Claude

Hãy đọc `cung-dien-ky-uc.html` rồi tiếp tục chỉnh trực tiếp file đó. Giữ giao diện tiếng Việt và cách sử dụng hiện tại. Tôi muốn một công cụ đơn giản, mở offline bằng Chrome trên Mac, chỉ cần một file HTML chứa toàn bộ CSS và JavaScript. Không thêm framework, CDN, máy chủ hay bước build.

**Đã vẽ đủ 10 khu vực (điểm 01–50).** Khi tôi yêu cầu chỉnh một khu vực, chỉ sửa khu vực đó. Nếu cần vị trí đồ vật mới mà chưa có ảnh phác thảo, hãy hỏi tôi trước. Còn để ngỏ: điểm 44 (Đầu giường) và 45 (Chân giường) ở khu 09 dễ dính nhau, có thể sẽ đổi. Trả lại file HTML hoàn chỉnh sau khi sửa, kèm tóm tắt ngắn về thay đổi và phần chưa kiểm thử.

## Mục đích và tiến độ

Tôi luyện trí nhớ bằng cách đi qua căn nhà thật trong tưởng tượng. Mỗi khu vực có 5 điểm cố định. Tôi mã hóa 2 chữ số thành 1 hình ảnh, ghép 5 hình ảnh thành một cảnh tại mỗi điểm. Như vậy 50 điểm tương ứng 500 chữ số thập phân của π, bỏ phần nguyên 3. Tôi muốn dùng lại cung điện cho nội dung khác nên cần giữ dữ liệu π riêng với sơ đồ. Bảng mã 2 chữ số → hình ảnh nằm ở `ma-so-00-99.md`; khi tôi hỏi một số hay một điểm ứng với hình gì, hãy tra file đó. Trang `ma-so.html` hiển thị cùng bảng này, sửa mã thì cập nhật cả hai.

- **Cung điện ký ức** hiển thị sơ đồ và đường đi, không có danh sách bên phải. Nút khu vực nằm dưới sơ đồ, xếp chồng như ngôi nhà: tầng 3 (08–10) trên cùng, tầng 2 (05–07), tầng 1 (01–04) dưới cùng. Đã vẽ đủ 10 khu vực.
- **Luyện nhớ chữ số π** đã đủ 50 điểm. Hiện tên đồ vật và khoảng chữ số, ẩn sơ đồ, đáp án và ghi chú. Bấm “Xem đáp án” để xem 5 cặp số và ghi chú. Đổi điểm thì ẩn lại. Đổi tab giữ điểm đang chọn.
- Giữ đúng 2 tab. Không thêm lại ảnh phác thảo gốc, bài tập bấm tìm đồ vật, thống kê hay đồng hồ.

## Tuyến đường đã chốt

Giữ nguyên thứ tự ngay cả khi các phòng có đồ vật trùng tên. Nếu ảnh ghi 1–5 thì đó là số cục bộ trong phòng. Ví dụ ở bếp, 1 là điểm 16 và 5 là điểm 20. Cầu thang ở giữa nhà chỉ dùng để chuyển tầng.

| Tầng | Khu vực | Điểm | Thứ tự đồ vật |
|---|---|---|---|
| 1 | 01 · Sân nhà | 01–05 | Cổng → Ô tô đậu sân → Giá để dép → Camera sân → Vòi nước |
| 1 | 02 · Phòng khách | 06–10 | Cửa sắt → Tivi → Bàn uống nước → Bộ ghế gỗ → Quạt trần |
| 1 | 03 · Nhà vệ sinh tầng 1 | 11–15 | Đèn tuýp → Ống thoát sàn → Bệ rửa mặt → Bồn cầu → Hộp giấy |
| 1 | 04 · Nhà bếp | 16–20 | Ghế để đồ → Tủ lạnh → Lò vi sóng → Bếp → Bồn rửa bát |
| 2 | 05 · Phòng ngủ chính | 21–25 | Cục wifi → Bàn học của con → Tủ thấp → Tủ quần áo → Giường |
| 2 | 06 · Nhà vệ sinh tầng 2 | 26–30 | Giá để đồ → Vòi hoa sen → Vòi xịt → Quạt treo → Đèn sưởi |
| 2 | 07 · Phòng ngủ tầng 2 | 31–35 | Cửa sổ → Điều hòa → Giường → Aptomat → Ổ cắm |
| 3 | 08 · Phòng làm việc | 36–40 | Cây cảnh → Màn hình → Ghế làm việc → Rèm chắn → Kệ sách |
| 3 | 09 · Phòng ngủ tầng 3 | 41–45 | Piano → Cửa vào → Tủ vải → Đầu giường → Chân giường |
| 3 | 10 · Sân phơi | 46–50 | Lối lên mái → Khung trời → Dây phơi → Vòi nước → Máy giặt |

## Điểm con (đã chốt, chưa làm)

Mỗi điểm chứa 5 hình nên dễ nhớ sai thứ tự trong cảnh (14-15 thành 15-14). Cách làm đã chốt: mỗi đồ vật có **5 điểm con cố định**, mỗi điểm con giữ đúng 1 hình, thứ tự do vị trí quyết định. Tổng cộng 250 vị trí. Phải chốt điểm con trước khi nạp π, vì đổi về sau sẽ khó.

- Vật lớn: chia theo bộ phận, đi theo một chiều cố định. Ví dụ ô tô: đầu xe → kính lái → nóc → cốp → bánh. Kệ sách: 5 tầng từ trên xuống. Piano: nắp → phím trái → phím phải → bàn đạp → ghế đàn. Máy giặt: nóc → bảng điều khiển → cửa tròn → ống xả → chân.
- Vật nhỏ (camera, wifi, aptomat, ổ cắm, vòi…): dùng khung khoảng 1 m quanh vật theo thứ tự trên → trái → giữa (chính vật) → phải → dưới.
- Việc còn lại: chốt 5 điểm con cho từng điểm 01–50, ghi vào bảng tuyến đường hoặc một bảng riêng. Nếu cần, thể hiện trong tab luyện bằng cách mở đáp án từng cặp số tương ứng từng điểm con.

## Quy ước vẽ

- Mặt bằng 2D nhìn từ trên xuống. Bám vị trí tương đối và hướng đặt trong ảnh. Đồ vật cần lớn, rõ, dễ nhận diện. Có thể điều chỉnh tỷ lệ để dễ nhìn.
- Đặt số và tên bên ngoài vật thể. Dùng nét liền ngắn chỉ vào đồ vật, nét đứt có mũi tên nối các điểm theo thứ tự. Tránh để đường đi đè lên vật thể hoặc nhãn. Giữ màu xanh cho điểm thường và cam cho điểm đang chọn.
- Đồ vật ở cùng vị trí nhưng khác độ cao cần thể hiện rõ quan hệ trên dưới. Hướng nhìn có thể khác nhau giữa các phòng.
- Giữ các chi tiết đã chỉnh ở sân. Cổng lớn bên trái, ô tô trắng, giá dép inox sát góc trên bên phải, camera ngay phía trên giá dép, vòi nước phía trên bên trái.
- Phòng khách có cửa inox bạc, quạt trần ở giữa phòng, tivi phía dưới, bàn đen đặt dọc sát tường bên phải, phía dưới bên phải để trống làm lối ra cầu thang, bộ ghế gỗ nâu (một dài, một ngắn) kê sát tường trên, từ mép trái kéo đến gần bàn uống nước.
- Chọn điểm nhớ: vật cố định (không lấy đồ hay dời chỗ), tránh trùng món giữa các phòng, hai vật nhỏ sát nhau thì gộp làm một điểm. Trong mỗi phòng đi ngược chiều kim đồng hồ. Vật đã bị thay khỏi danh sách (cửa, cửa sổ…) thì xóa khỏi hình, chỗ cửa để trống làm lối vào.
- WC tầng 1 có lối vào để trống ở tường dưới, hở từ ngang bệ rửa mặt sang tận góc phải, đèn tuýp dài khoảng 50 cm ở tường phải, ống thoát sàn ở góc trên bên phải, bồn cầu giữa phòng hướng về bệ rửa mặt, hộp đựng cuộn giấy gắn ở tường dưới, ngang với bồn cầu.

## Cách thêm sơ đồ vào mã hiện tại

1. Mỗi khu vực là một phần tử trong mảng `plans`: `[loc, draw, zoom?, height?]`, ví dụ `[drying, drawDrying, dryingZoom, dryingHeight]`. `loc` gồm 5 phần tử `{x, y, hint, label?}` theo thứ tự; `label` là `"up"`, `"left"` hoặc `"right"` để đặt nhãn trên/trái/phải nút (mặc định ở dưới). Tên đồ vật lấy từ `rooms`. Tọa độ x, y là tâm nút số, khác với vị trí vật thể.
2. Hệ tọa độ vẽ mặc định 1000 × 520 (canvas 2000 × 1040). Phòng cao hơn khai báo `xxxHeight` (vd. 640, 710) và `xxxZoom`; `select()` tự đặt `c.height = height*2` và `aspect-ratio` của khung. Trong hàm vẽ dùng `g.setTransform(c.width/1000,0,0,c.height/height,0,0)`, phủ nền, rồi `g.scale(zoom, zoom)` quanh tâm. Tận dụng `rr`, `line`, `ellipse`, `shadow`. Các nút số là phần tử HTML dùng lại qua `pins`.
3. Trong `select(i)`, `selected` chạy từ 0 đến 49, `r = Math.floor(selected/5)`, `j = selected % 5`. Không có ngưỡng cứng: khu vực có sơ đồ khi `plans[r]` tồn tại. Tầng hiển thị tính theo `r < 4 ? 1 : r < 7 ? 2 : 3`.
4. Giữ nguyên `piDigits` dưới dạng chuỗi và lấy 10 ký tự từ `selected*10`. Giữ khóa localStorage `pi-house-yard-notes` và chỉ số ghi chú hiện tại. Ghi chú nằm trong trình duyệt, không nằm trong file HTML. Đổi đường dẫn file có thể làm trình duyệt không tìm thấy ghi chú cũ. Điểm đang chọn lưu ở `pi-house-selected`. Ghi chú gắn theo số điểm, không theo tên đồ vật: đổi đồ vật của một điểm thì ghi chú cũ vẫn nằm ở số đó.

## Kiểm tra trước khi bàn giao

- Mở file offline, kiểm tra cả màn hình rộng và hẹp. Trên màn hình hẹp chỉ hiện tên của điểm đang chọn trên bản đồ.
- Thử bấm nút khu vực 01–10, bấm số trên bản đồ, dùng Trước/Tiếp theo và phím mũi tên. Kiểm tra chuyển 15 → 16, 20 → 21, 35 → 36 (đổi tầng) và khung bản đồ đổi tỷ lệ đúng khi qua các khu có `height` khác nhau.
- Thử đổi tab ở điểm 16. Phải thấy “Ghế để đồ”, khoảng 151–160. Chỉ hiện đáp án sau khi bấm. Kiểm tra điểm 50 ứng với 491–500.
- Đối chiếu hình với phác thảo và bảo đảm các phòng không được yêu cầu vẫn giữ nguyên. Nêu rõ nếu chỉ kiểm tra bằng mã, chưa chạy trên trình duyệt.
