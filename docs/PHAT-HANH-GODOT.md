# Meow Town trên web

## Chơi và lưu tiến độ

Mở [Meow Town](https://meow-town-hem-nho.vercel.app/godot/) trong trình duyệt có WebGL 2. Có thể chơi trên màn hình dọc hoặc ngang và không cần bật toàn màn hình. [Bản nhẹ](https://meow-town-hem-nho.vercel.app/choi) vẫn hoạt động độc lập.

Mỗi bản lưu riêng trên trình duyệt, thiết bị và tên miền hiện tại. Để tiếp tục một ca, dùng lại đúng bản và hồ sơ trình duyệt. Xóa dữ liệu trang hoặc đóng phiên duyệt riêng tư có thể làm mất tiến độ. Khi có hai cửa sổ, tiếp tục chơi ở cửa sổ có tiến độ mới nhất.

## Chơi ngày đầu

- Hỏi khách, xác nhận món và chọn dùng tại quán hoặc mang về. Đọc lời dặn khi chốt đơn.
- Chạm nguyên liệu trên phiếu để đi tới tủ, tự chọn nguyên liệu trong ngăn rồi về bàn pha. Bàn pha hiện lượng đã đong. Nếu quên, chạm **Xem đơn** hoặc nhấn **N** để đến bảng cạnh lò bánh. Đọc xong chọn **Đã nhớ rồi** và quay lại làm tiếp.
- Với bước rót, giữ rồi thả trong vùng xanh. Với trà và lò bánh, bấm bắt đầu và bấm lần nữa để dừng. Khi đong riêng, dùng dấu trừ để bớt trước khi chốt. Hai lần chốt sai sẽ có gợi ý đến bảng.
- Chọn đúng bàn cho Mít bưng món hoặc giao đúng khách mang về. Khách dùng xong mới dọn được bàn.
- Cuối ca, vào kho, ngồi vào ghế và mở máy tính. So lượng tồn với dự báo, chọn số gói và xác nhận. Hàng về sáng hôm sau. Thiếu nguyên liệu, tư vấn đổi món sẽ giảm 8 xu và giới hạn đánh giá ở 1 sao.
- Đóng cửa, đi về cuối ngõ, vào nhà, đánh răng, súc miệng, rửa mặt và lau khô. Có thể mở **Nội thất** để xem thử trước khi mua. Lên giường, đắp chăn và đợi Mochi ngủ mới xem tổng kết.

## Gói phát hành

Để chạy trên VPS, xem [hướng dẫn Docker Compose](../README.md). Mã bản đóng gói đang dùng nằm ở trường `version` trong [deploy/snapshot.json](../deploy/snapshot.json).

Gói `release/Meow-Town-Web-20261227-rc1300.zip` là mốc Docker đầu tiên, chứa `site/` và `vercel.json`. Tệp `.sha256` bên cạnh dùng để kiểm tra toàn vẹn. Giải nén vào thư mục riêng, dùng thư mục chứa cả hai làm gốc dự án Vercel. Bản dựng tĩnh dùng `site` làm thư mục đầu ra. Giữ nguyên cấu trúc và các quy tắc HTTP trong cấu hình. Không cần đưa nguồn, test, tệp lưu, công cụ biên tập hay thông tin đăng nhập vào vùng phát hành.

Gói này phục vụ tại đường dẫn `/godot/`. Máy chủ cần gửi tệp WASM với `Content-Type: application/wasm` và `Content-Encoding: br`. Tệp đã được nén sẵn. Các tệp có tên theo nội dung được lưu đệm dài hạn. Kiểm tra lại HTML mỗi lần mở. Giữ hỗ trợ yêu cầu từng phần của tệp MP3 cho trình duyệt dùng bộ phát dự phòng.

## Dựng và thử tại máy

Chạy từ gốc dự án sau khi đã cài thư viện Node và bộ xuất tương ứng với phiên bản Godot của dự án. Dùng thư mục `dist` hiện có cho bản nhẹ.

```powershell
$godot = 'D:/Meow Town/tmp/godot/bin/Godot_v4.7.2-stable_win64_console.exe'
& $godot --headless --editor --import --path godot
& $godot --headless --path godot --export-release Web
node tools/stage-vercel.mjs --godot
$env:MEOW_PORT = '5296'
node tools/serve.mjs --staged
```

Mở [trang thử tại máy](http://127.0.0.1:5296/godot/) hoặc kiểm tra trong một cửa sổ PowerShell khác.

```powershell
$env:CAFE_URL = 'http://127.0.0.1:5296/godot/'
$env:QA_TAG = 'local-check'
node qa/godot-delivery.mjs --load
node qa/godot-cache.mjs
node qa/godot-coexist.mjs
```

Bài tải song song chỉ chạy trên máy cục bộ. Số người chơi thực tế còn phụ thuộc băng thông, bộ nhớ đệm, giới hạn dịch vụ và thiết bị người chơi. Mỗi trình duyệt thực hiện logic và lưu trạng thái của riêng mình.

Để đóng gói lại, dùng `node tools/package-godot.mjs ten-ban-moi` sau khi đã dựng và kiểm tra. Khi cập nhật, đưa đủ tệp lên cùng lúc, thử bản mới, giữ bản cũ để có thể chuyển lại nếu cần. Kiểm tra cả trang công khai và việc tiếp tục một đơn sau khi tải lại.
