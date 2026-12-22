# Plan: Bước 0 — nền tảng chung cho 3 game

Làm trước cả 3 game. Các game chỉ dùng lại, không tự tạo dữ liệu hay CSS chung.

## Cấu trúc
```
assets/
  css/game.css        # chung: nền, font, header, .logo, nút, màn kết quả, reduced-motion
  css/<game>.css      # riêng từng game
  js/ma-so-data.js    # MA_SO, PI_DIGITS
  js/store.js         # loadJSON(key, fallback) / saveJSON(key, value), bọc try/catch
  js/<game>.js        # riêng từng game
```
- Nạp bằng `<link>` / `<script src>` thường, không `type="module"` → chạy qua `file://`.
- `pi.html`, `cung-dien-ky-uc.html` giữ nguyên; `ma-so.html` đổi ở bước 3, `index.html` ở bước 4.

## Dữ liệu
- `const MA_SO = ["King Kong", "Kem", …]` — 100 phần tử, index = số; nhãn `String(i).padStart(2, "0")`.
- `const PI_DIGITS = "1415…"` — 500 chữ số sau dấu phẩy, copy từ `DIGITS` của `pi.html`.

## Trang game
- `index.html` chỉ thêm 1 thẻ **🎮 Game** (`.rose`) → `game.html`: danh sách game, game chưa làm hiện "Sắp có".

| Game | Trang | Class trong `game.html` |
|---|---|---|
| Mưa Mã Số | `mua-ma-so.html` | `.rose` |
| Lật thẻ | `lat-the.html` | `.lime` |
| Chuỗi Pi & Speed run | `luyen-ma-so.html` | `.orange` |

## Các bước
1. Tạo `assets/js/ma-so-data.js` từ 100 `<li>` trong `ma-so.html`; kiểm: `MA_SO.length === 100`, `MA_SO[0] === "King Kong"`, `MA_SO[7] === "Khúc gỗ"`, `MA_SO[99] === "Con cóc"`, `PI_DIGITS.length === 500`, `PI_DIGITS.startsWith("1415926535")`.
2. Tạo `assets/js/store.js`, `assets/css/game.css` (header lấy từ `ma-so.html`).
3. `ma-so.html` render 10 `section.row` từ `MA_SO`, giữ class/CSS để màu `nth-child` không đổi; kiểm: giao diện y như cũ.
4. `game.html` + thẻ Game ở `index.html`.
5. README: quy tắc "Sửa mã số thì sửa cả `assets/js/ma-so-data.js` và `docs/ma-so-00-99.md`".
