// Nguồn duy nhất của bảng mã. Sửa mã số thì sửa cả docs/ma-so-00-99.md.
const MA_SO = [
    "King Kong", "Kem", "Kèn hơi", "Kim bắp", "Kính đen", "Khăn", "Kiếm sắt", "Khúc gỗ", "Kim tiêm", "Kim chi",
    "Mickey", "Meo meo", "Muối hạt", "Máy bay", "Mứt dừa", "Mận", "Máy sấy", "Móng", "Mít", "Míc",
    "Hộp kẹo", "Hương muỗi", "Hoa hậu", "Hộp bút", "Hướng dương", "Hến", "Hoa sen", "Hộp gỗ", "Hộp thuốc", "Hộ chiếu",
    "Bình khí", "Bánh mì", "Bác hồ", "Bóng bay", "Bộ đội", "Bún", "Bình sữa", "Bếp ga", "Bát", "Bồn cầu",
    "Đàn kiến", "Diêm", "Đồng hồ", "Đại bàng", "Đu đủ", "Đậu nành", "Đinh sắt", "Dầu gội", "Điện thoại", "Dây chuyền",
    "Nik kun", "Nấm", "Nho", "Nỏ bắn", "Nồi đồng", "Ngọc ngà", "Ngôi sao", "Ngựa", "Nịt", "Nước",
    "Sương khói", "Sâm", "SH", "Sừng bò", "Sinh đôi", "Son", "Song sắt", "Súng", "Sư tử", "Sấm chớp",
    "Giếng khoan", "Gym", "Ghẹ", "Gấu bông", "Giầy dép", "Gián", "Gốm sứ", "Gương", "Ghi-ta", "Gừng củ",
    "Táo khô", "Tôm", "Thỏ", "Thịt băm", "Từ điển", "Than", "Thùng sơn", "Tiền giấy", "Trấn thành", "Tóc",
    "Cá khô", "Cơm", "Chó", "Con bướm", "Con dao", "Chăn", "Cá sấu", "Cuộn giấy", "Cát", "Con cóc",
];

const PI_DIGITS =
    "14159265358979323846264338327950288419716939937510" +
    "58209749445923078164062862089986280348253421170679" +
    "82148086513282306647093844609550582231725359408128" +
    "48111745028410270193852110555964462294895493038196" +
    "44288109756659334461284756482337867831652712019091" +
    "45648566923460348610454326648213393607260249141273" +
    "72458700660631558817488152092096282925409171536436" +
    "78925903600113305305488204665213841469519415116094" +
    "33057270365759591953092186117381932611793105118548" +
    "07446237996274956735188575272489122793818301194912";

// Cung điện ký ức: 10 khu vực × 5 điểm, mỗi điểm giữ 10 chữ số π (5 hình).
// Đổi tên điểm thì sửa cả docs/tuyen-duong.md và `rooms` trong cung-dien-ky-uc.html.
const KHU_VUC = ["Sân nhà", "Phòng khách", "Nhà vệ sinh tầng 1", "Nhà bếp", "Phòng ngủ chính", "Nhà vệ sinh tầng 2", "Phòng ngủ tầng 2", "Phòng làm việc", "Phòng ngủ tầng 3", "Sân phơi"];

const DIEM = [
    "Cổng", "Ô tô đậu sân", "Giá để dép", "Camera sân", "Vòi nước",
    "Cửa sắt", "Tivi", "Bàn uống nước", "Bộ ghế gỗ", "Quạt trần",
    "Đèn tuýp", "Ống thoát sàn", "Bệ rửa mặt", "Bồn cầu", "Hộp giấy",
    "Ghế để đồ", "Tủ lạnh", "Lò vi sóng", "Bếp", "Bồn rửa bát",
    "Cục wifi", "Bàn học của con", "Tủ thấp", "Tủ gỗ quần áo", "Giường",
    "Giá để đồ", "Vòi hoa sen", "Vòi xịt", "Quạt treo", "Đèn sưởi",
    "Cửa sổ", "Điều hòa", "Giường", "Aptomat", "Ổ cắm",
    "Cây cảnh", "Màn hình cong", "Ghế làm việc", "Rèm chắn", "Kệ sách",
    "Piano", "Cửa vào gỗ", "Tủ sấy", "Tủ vải", "Giường",
    "Lối lên mái", "Khung sắt nhìn ra ngoài trời", "Dây phơi", "Vòi nước", "Máy giặt",
];
