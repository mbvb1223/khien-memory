# Plan: game "Mưa Mã Số" (`mua-ma-so.html`)

## Mục tiêu
- Luyện phản xạ bảng mã 00–99 hai chiều (số↔hình) bằng game thiên thạch rơi, ưu tiên số hay sai.

## Gameplay
- Thiên thạch rơi từ trên; trả lời đúng → nổ (particle). Chạm đất → mất 1 mạng (3 mạng), reset combo.
- Chế độ **số→hình**: thiên thạch mang số `"07"`; 4 nút hình bên dưới (1 đúng + 3 nhiễu cùng dải). Phím 1–4 trên desktop.
- Chế độ **hình→số**: thiên thạch mang tên hình `"Khúc gỗ"`; đủ 2 chữ số tự chấm.
- Chạm đất → hiện đáp án (`07 · Khúc gỗ`).
- Số→hình nhắm thiên thạch thấp nhất; hình→số gõ trúng thiên thạch nào cũng nổ (bàn phím số trên màn hình, không bật bàn phím điện thoại). Sai → rung màn hình, combo về 0, ghi lỗi cho số đó.
- Điểm = `10 × combo` (combo tối đa ×5, +1 mỗi 3 câu đúng liên tiếp).
- Số luôn random 00–99. Level chỉ đổi tốc độ: mỗi 20 câu đúng lên 1 level, rơi nhanh hơn, nhiều thiên thạch hơn (1 → tối đa 4), không giới hạn level.
- Hết mạng → màn kết thúc: điểm, level, 5 số sai nhiều nhất, nút chơi lại.

## Dữ liệu & lưu trữ
- Dùng `MA_SO`, `store.js`, `game.css` từ [Bước 0](00-nen-tang-chung.md).
- localStorage (tiền tố theo kiểu `pi-house-*`, `pi-table-focus`):
  - `ma-so-rain-stats`: `{ "07": { ok, miss } }` cho cả 2 chế độ.
  - `ma-so-rain-best`: điểm cao theo chế độ.
  - `ma-so-rain-mode`: chế độ chọn gần nhất.
- Thích nghi: trọng số chọn số = `1 + 2 × miss / (ok + miss + 1)`.
- Firebase sync: để giai đoạn sau (cùng app với `index.html`).

## Cấu trúc file/code
- `mua-ma-so.html` + `assets/css/mua-ma-so.css` + `assets/js/mua-ma-so.js`; header từ `game.css`.
- Vẽ bằng `<canvas>` + `requestAnimationFrame` (thiên thạch, particle); nút/ô nhập là HTML dưới canvas.
- Hàm chính: `pickCode()`, `spawn()`, `update(dt)`, `draw()`, `answer(value)`, `explode(m)`, `shake()`, `loseLife()`, `saveStats()`.
- Tôn trọng `prefers-reduced-motion`: tắt rung, giảm particle.
- `game.html`: thẻ `.rose`.

## Các bước triển khai
0. Xong [Bước 0](00-nen-tang-chung.md).
1. Khung `mua-ma-so.html`: header, canvas responsive, chọn chế độ, nút Bắt đầu.
2. Vòng lặp game: sinh + rơi thiên thạch theo level 1, chạm đất trừ mạng, game over.
3. Chế độ số→hình: 4 lựa chọn + phím 1–4; đúng thì nổ.
4. Chế độ hình→số: ô nhập 2 số, focus giữ khi chơi trên mobile.
5. Combo, điểm, rung, particle.
6. Level + tăng tốc; kiểm: level 1 chỉ 1 thiên thạch, số rải khắp 00–99.
7. Lưu `ma-so-rain-*` + chọn có trọng số; kiểm: sai cố ý 1 số nhiều lần → số đó xuất hiện dày hơn sau khi tải lại.
8. Màn kết thúc + điểm cao.
9. Bật thẻ trong `game.html`; README mục Trang.

## Câu hỏi mở
- Chế độ số→hình có cần thêm ô gõ tên hình không (so khớp bỏ dấu)?
