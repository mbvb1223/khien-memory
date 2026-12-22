> **Đã thay (22/12/2026):** trang `luyen-ma-so.html` giờ là game **Nhớ π** — mỗi lượt là 1 điểm cung điện (5 hình = 10 chữ số π, tên điểm lấy từ `DIEM` trong `assets/js/ma-so-data.js`), gõ đủ 5 cặp trước khi hết giờ của điểm; hết giờ mất 1 mạng (3 mạng). Plan bên dưới chỉ còn để tham khảo.

# Plan: Game "Chuỗi Pi" + "Speed run 100"

## Mục tiêu
- Luyện phản xạ số → hình (bảng mã 00–99) có tính giờ, trong ngữ cảnh Pi và trên cả 100 mã; lưu lịch sử để thấy tiến bộ.

## Gameplay
- Lõi chung: hiện 1 cặp số → chọn hình đúng trong 4 nút → sang cặp kế; đồng hồ chạy từ lần hiện đầu tiên.
  - Sai: nút đỏ, đếm lỗi, phải chọn lại đến khi đúng (không bỏ qua).
  - Mặc định: **chọn 1 trong 4** (mobile, phím 1–4 trên desktop). 3 nhiễu: 1 mã cùng hàng chục (cùng phụ âm, vd 03/07 cho 05) + 2 mã ngẫu nhiên. Không làm chế độ gõ ở v1.
- **Chuỗi Pi:** chọn điểm bắt đầu (bội của 10 chữ số, khớp hàng `pi.html` / 1 điểm nhớ cung điện) và độ dài 10 / 50 / 100 chữ số.
  - Hiện cả chuỗi tách cặp (`14 15 92 …`), cặp hiện tại được tô; cặp đã trả lời hiện hình nhỏ bên dưới.
  - Kết thúc: thời gian, số lỗi, s/cặp, kỷ lục của (bắt đầu, độ dài).
- **Speed run 100:** thứ tự tuần tự 00→99 hoặc ngẫu nhiên (xáo 100 mã, mỗi mã 1 lần).
  - Thanh tiến độ `n/100`. Kết thúc: thời gian, lỗi, top 5 mã chậm nhất.
  - Bảng lịch sử: mỗi ngày 1 dòng (tốt nhất, số lượt), theo từng thứ tự.

## Dữ liệu & lưu trữ
- Dùng `MA_SO`, `PI_DIGITS`, `store.js`, `game.css` từ [Bước 0](00-nen-tang-chung.md).
- localStorage (JSON):
  - `ma-so-speedrun-history`: `[{ at: ISO, order: "seq"|"rand", ms, errors }]`.
  - `pi-chuoi-history`: `[{ at: ISO, start, len, ms, errors }]`.
  - Ngày nhóm theo giờ máy (`toLocaleDateString("sv")` → `YYYY-MM-DD`).

## Cấu trúc file/code
- `luyen-ma-so.html` + `assets/css/luyen-ma-so.css` + `assets/js/luyen-ma-so.js`; 2 tab "Chuỗi Pi" / "Speed run 100"; header từ `game.css`.
  - Hàm lõi dùng chung 2 chế độ: `makeChoices(n)`, `runQuiz(numbers, onDone)` (trả `{ ms, errors, perItem }`).
  - Lịch sử đọc/ghi qua `loadJSON` / `saveJSON` của `store.js`.
- `game.html`: bật thẻ `.orange` (đang "Sắp có").

## Các bước triển khai
0. Xong [Bước 0](00-nen-tang-chung.md).
1. Tạo `luyen-ma-so.html` khung: header, 2 tab; kiểm: mở qua `file://` không lỗi console.
2. Viết `makeChoices` + `runQuiz` + đồng hồ; kiểm: chạy tay 5 mã, sai thì đỏ + đếm lỗi, phím 1–4 hoạt động, 4 lựa chọn không trùng.
3. Chế độ Speed run (tuần tự/ngẫu nhiên) + màn kết quả; kiểm: ngẫu nhiên đủ 100 mã không lặp, top 5 chậm đúng.
4. Lưu + bảng lịch sử theo ngày; kiểm: chơi 2 lượt, reload, bảng còn và gộp đúng 1 dòng/ngày.
5. Chế độ Chuỗi Pi (chọn bắt đầu/độ dài, chuỗi tô cặp hiện tại, kỷ lục); kiểm: bắt đầu 0, độ dài 10 → `14 15 92 65 35`.
6. Mobile ≤ 480px: 4 nút 2×2, dễ bấm; kiểm bằng DevTools responsive.
7. Bật thẻ trong `game.html`; README mục Trang.

## Câu hỏi mở cho người review
- Có cần chế độ gõ (bỏ dấu khi so khớp) ở v2 không?
- Tên file `luyen-ma-so.html` ổn, hay theo tên chung với 2 game kia?
