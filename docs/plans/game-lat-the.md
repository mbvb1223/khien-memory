# Plan: Game "Lật thẻ ghép cặp"

## Mục tiêu
- Trang `lat-the.html`: lật thẻ úp, ghép thẻ số (`00`) với thẻ hình ("King Kong") theo bảng mã 00–99. Chơi thư giãn, ưu tiên mobile.

## Gameplay
- Cài đặt: dải số (`0x`…`9x` hoặc 00–99) + số cặp 6 / 8 / 10. Rút ngẫu nhiên N số trong dải → 2N thẻ, xáo trộn.
- Chạm lật thẻ 1, thẻ 2: khớp → giữ ngửa + hiệu ứng "match"; sai → rung nhẹ, úp lại sau ~800ms. Khóa input khi đang chờ úp.
- Đếm lượt (mỗi cặp lật = 1 lượt) và thời gian (bắt đầu từ lần lật đầu). Hết cặp → màn thắng: lượt, thời gian, kỷ lục, nút "Chơi lại".
- Lưới: 4 cột trên mobile (12/16/20 thẻ = 3/4/5 hàng), rộng hơn thì 5–6 cột. Thẻ vuông, chữ to, vùng chạm ≥ 64px.
- Lật 3D: `perspective` + `transform: rotateY(180deg)` + `backface-visibility: hidden`; tôn trọng `prefers-reduced-motion` như `ma-so.html`.

## Dữ liệu & lưu trữ
- Dùng `MA_SO`, `store.js`, `game.css` từ [Bước 0](00-nen-tang-chung.md).
- localStorage, tiền tố theo kiểu `pi-table-focus` / `pi-house-*`:
  - `lat-the-best`: `{ "<dải>-<số cặp>": { moves, ms } }` — kỷ lục theo từng cấu hình, ưu tiên ít lượt, hòa thì thời gian ngắn hơn.
  - `lat-the-settings`: dải + số cặp lần chơi trước.

## Cấu trúc file/code
- `lat-the.html` + `assets/css/lat-the.css` + `assets/js/lat-the.js`; header từ `game.css`.
- JS: `deal(range, pairs)`, `flip(card)`, `checkPair()`, `tick()`, `win()`, `loadBest()/saveBest()`.
- `game.html`: bật thẻ `.lime` (đang "Sắp có").

## Các bước triển khai
0. Xong [Bước 0](00-nen-tang-chung.md).
1. `lat-the.html` khung: header, bộ chọn dải/số cặp, thanh lượt + giờ, lưới rỗng.
2. `deal()` + render thẻ úp; kiểm: đủ 2N thẻ, mỗi số có đúng 1 thẻ số + 1 thẻ hình.
3. Lật + so khớp + khóa input; kiểm: chạm nhanh 3 thẻ không lật được thẻ thứ 3.
4. Đếm lượt, timer, màn thắng.
5. Kỷ lục + nhớ cài đặt trong localStorage; kiểm: reload vẫn giữ.
6. CSS lật 3D, hiệu ứng match/sai, layout mobile 360px; reduced-motion.
7. Bật thẻ trong `game.html`; README mục Trang.

## Câu hỏi mở
- Thẻ hình chỉ có chữ hay thêm emoji? Hiện bảng mã không có icon — mặc định chỉ chữ.
