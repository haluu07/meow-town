# Meow Town · Quán nhỏ trong hẻm

Game quản lý quán cà phê mèo. Trên VPS, [trang chủ](https://mew-town.qtech.ai.vn/) và `/godot/` cùng mở bản chính Godot 4.7.2 trên mọi trình duyệt. [Bản nhẹ React](https://mew-town.qtech.ai.vn/choi) có tiến độ riêng. Nếu trước đây bạn chơi bản nhẹ ở trang chủ, mở `/choi` bằng trình duyệt cũ để tiếp tục.

## Một ngày ở quán

Hỏi khách, lấy nguyên liệu trong tủ rồi kéo, rót, lắc hoặc vẽ trực tiếp trên bàn pha. Quán mở dần 48 món nước và 9 món bánh. Khi quên định lượng, chọn **Xem đơn**. Từ **Sổ ca**, bạn có thể xem lại 30 hóa đơn gần nhất và tập lại đúng món khách đã gọi mà vẫn giữ nguyên kho và tiền của ca đang chơi.

Sau khi giao món, chạm vào ly hoặc biểu tượng máy ảnh trên hóa đơn để lưu ảnh kỷ niệm. Ảnh giữ lại cả nét latte bạn vừa vẽ. Bạn cũng có thể mở lại ảnh từ **Sổ ca**.

Từ ngày thứ ba, thử nhận hai đơn cùng lúc để lấy thêm tiền thưởng giờ cao điểm. Cuối ca, kiểm hàng trên máy tính trong kho, đóng cửa rồi đi bộ về nhà. Xem [cách thao tác, tính thưởng và kết thúc ngày](docs/PHAT-HANH-GODOT.md).

## Chơi trên nhiều thiết bị

1. Mở đúng bản game trên thiết bị đang có quán. Trên VPS bạn cần đăng nhập hoặc đăng ký trước khi chơi. Game kiểm tra phiên trực tuyến mỗi lần mở trang. Khi phiên còn hiệu lực bạn sẽ vào thẳng game.
2. Chọn **Đăng ký** và đặt tên đăng nhập cùng mật khẩu riêng. Nếu có quán cũ trên trình duyệt, giữ dấu chọn **Mang quán cũ vào tài khoản** để sao chép. Đăng nhập vào tài khoản đã có tiến độ sẽ ưu tiên bản lưu của tài khoản. Đăng xuất sẽ quay lại màn hình đăng nhập.
3. Trước khi chuyển thiết bị, vào **Tài khoản** và chờ **Đã đồng bộ**. Đăng nhập cùng tài khoản và mở cùng bản game trên máy mới. Nếu cả hai máy đã chơi tiếp, so sánh tiến độ trước khi chọn bản muốn giữ.

Quán cũ lưu trong trình duyệt theo giao thức, tên miền và cổng. Dữ liệu từ Vercel hoặc địa chỉ IP cũ không tự chuyển sang tên miền mới. Quán tài khoản đồng bộ với PostgreSQL từ lúc mở cửa, trước khi nhận đơn đầu tiên. Khi mất mạng trong ca, đợi kết nối trở lại và kiểm tra đồng bộ trước khi đóng tab hoặc xóa dữ liệu web. Để xem trạng thái lưu, đổi mật khẩu hoặc xóa tài khoản, chọn **Tạm dừng → Tài khoản** trong bản chính hoặc **Cài đặt → Tài khoản** trong bản nhẹ. Game chưa có khôi phục mật khẩu qua email.

## Chạy trên VPS

Dùng Git, Docker Engine và Docker Compose v2. Repo công khai cho phép tải qua HTTPS. Bản xuất web đã có trong repo nên VPS không cần cài Godot, Node hay npm.

```sh
git clone --depth 1 https://github.com/haluu07/meow-town.git
cd meow-town
# Nếu dùng tên miền khác, đặt MEOW_ORIGIN trong .env trước khi khởi động.
docker compose up -d --build --wait
docker compose ps
curl -fsS http://127.0.0.1:1007/healthz
curl -fsS http://127.0.0.1:1007/api/health
```

Compose công khai cổng TCP **1007** trên IPv4 và ánh xạ vào cổng 8080 của `web`. Dùng HTTPS để đăng nhập. `MEOW_ORIGIN` mặc định là `https://mew-town.qtech.ai.vn`. API cũng hỗ trợ HTTP trên loopback khi thử cục bộ. Proxy cần giữ nguyên Host, Origin, Cookie, Set-Cookie, X-Meow-Client và chuyển cả `/api/` về cổng 1007. Bỏ qua bộ nhớ đệm cho API, HTML và `/sw.js`.

Nếu chỉ muốn truy cập qua tên miền HTTPS, tạo `.env` cạnh `compose.yaml` với `MEOW_BIND=127.0.0.1` và `MEOW_PORT=1007`, sau đó chạy lại `docker compose up -d --wait`. Trỏ proxy của toàn bộ tên miền đến `http://127.0.0.1:1007` và giữ nguyên đường dẫn, `Content-Encoding`, `Vary`, `Cache-Control` và `Range`. Ví dụ với Caddy đang chạy trên máy chủ, thay tên miền mẫu bằng tên miền thật.

```caddyfile
game.example.com {
    reverse_proxy 127.0.0.1:1007
}
```

Có thể chọn cổng khác trong `.env`. Nếu proxy cũng ở trong Docker, kết nối hai dịch vụ vào cùng mạng Docker và dùng cổng nội bộ 8080 của dịch vụ `web`.

## Dữ liệu và sao lưu

Chỉ `web` mở cổng ra máy chủ. `api` chạy Node 22 trên mạng nội bộ và dùng Unix socket để kết nối `db` PostgreSQL 17. Volume `meow-town_pgdata` giữ tài khoản, phiên và hai phiên bản lưu gần nhất của từng bản game. Giữ nguyên tên dự án Compose. **Không dùng `docker compose down -v`** vì lệnh này xóa dữ liệu. Sao lưu trước khi thay đổi cơ sở dữ liệu.

```sh
umask 077
mkdir -p backups
file="backups/meow-$(date -u +%Y%m%dT%H%M%SZ).dump"
docker compose exec -T -u postgres db pg_dump -Fc --exclude-table-data=public.sessions meow > "$file" &&
  docker compose exec -T -u postgres db pg_restore --list < "$file" >/dev/null
```

Bản sao chứa thông tin riêng tư. Lưu bản đã mã hóa bên ngoài máy chủ và không đưa vào Git. Kiểm tra khôi phục vào cơ sở dữ liệu trống riêng trong môi trường thử đã có vai trò `meow_api` và PostgreSQL cùng phiên bản. Biến `file` trỏ tới bản sao cần kiểm tra.

```sh
docker compose exec -T -u postgres db createdb meow_restore
docker compose exec -T -u postgres db pg_restore --exit-on-error --single-transaction -d meow_restore < "$file"
docker compose exec -T -u postgres db psql -d meow_restore -c 'SELECT count(*) FROM saves'
```

Khi cần phục hồi dịch vụ, dừng `web` và `api`, sao lưu trạng thái hiện tại rồi khôi phục vào cơ sở dữ liệu trống tên `meow` có quyền CONNECT cho `meow_api`. Giữ nguyên cơ sở dữ liệu cũ dưới tên khác đến khi kiểm tra xong. Khởi động lại bằng `docker compose up -d --wait`. Phiên đăng nhập không được sao lưu nên người chơi đăng nhập lại.

## Cập nhật và quay lại bản trước

Giữ lại mã commit đang chạy trước khi cập nhật. Với clone nông, chạy `git fetch --tags` nếu muốn chọn bản cũ theo thẻ.

```sh
git rev-parse --short HEAD
git pull --ff-only
docker compose up -d --build --wait
docker compose logs --tail=40 web
```

Để quay lại mã cũ, dùng `git switch --detach <commit-trước>` rồi dựng lại bằng `docker compose up -d --build --wait`. Kiểm tra tính tương thích của cấu trúc dữ liệu trước. Bản `vps-1007` chỉ có web tĩnh, khi dùng bản đó người chơi tạm thời không truy cập được tài khoản. Giữ nguyên volume. Dùng `git switch main` trước lần cập nhật tiếp theo.

### Nhiều người chơi qua cùng proxy

Mặc định API nhận tối đa 30 lượt tạo tài khoản mỗi 10 phút trên một địa chỉ. Nếu Nginx trong game chỉ thấy địa chỉ của proxy phía trước, có thể đặt `MEOW_SHARED_PROXY=1` trong `.env` của game rồi cập nhật dịch vụ `api`. Chế độ này cho phép một đợt 36 lượt đăng ký, sau đó cấp lại một lượt mỗi 2 giây. Tổng lượt vào cổng đăng ký và đăng nhập có mức đầu 100 và cấp lại một lượt mỗi 400 ms. Giới hạn từng tên đăng nhập, hàng đợi băm mật khẩu và hạn mức lưu từng tài khoản vẫn hoạt động. Nginx luôn đặt lại `X-Meow-Peer` theo địa chỉ kết nối. Khi trả HTTP 429, API gửi thời gian chờ qua `Retry-After`.

Chỉ chạy thử tải trên Docker cục bộ. `node qa/account-capacity.mjs 20` tạo tài khoản tạm, lưu và đọc lại 10 vòng rồi dọn tài khoản. Khi đã bật chế độ proxy trên máy thử, có thể dùng 60 thay cho 20 để kiểm tra cả thời gian chờ. `node qa/account-recovery.mjs` kiểm tra mất mạng và đồng bộ giữa hai máy. `node qa/account-tabs.mjs` thử hai tab, chặn cookie và chặn lưu cục bộ.

## Phát triển và xuất bản

- `godot/` chứa dự án gốc, tài nguyên, kịch bản và bài thử Godot. Xem [hướng dẫn chơi và xuất web](docs/PHAT-HANH-GODOT.md).
- `src/`, `public/`, `tests/` và `tools/` chứa bản nhẹ cùng công cụ dựng. Dùng Node 22, chạy `npm ci`, `npm run build` và `npm test`.
- `deploy/build/` chứa phần đã biên dịch. `deploy/snapshot.json` ghi bản phát hành và SHA-256 của từng tệp. Docker kiểm tra trước khi ghép giao diện `deploy/cloud/` vào cả hai bản game. Các bản xuất tĩnh vẫn chơi được độc lập.
- Kiểm tra trên Docker thử cục bộ bằng `npm --prefix api test`, `node qa/account-api.mjs`, `node qa/account-web.mjs`. Bài thử trình duyệt dùng Chrome và Playwright WebKit. `node qa/account-upgrade.mjs` cần thêm bản web cũ trên loopback cổng 5303.
- Từ máy phát triển, sau khi dựng bản nhẹ và xuất Godot Web, chạy lần lượt các lệnh bên dưới. Đổi `ma-ban-moi` ở cả hai lệnh thành cùng mã mới. Commit thay đổi trong `deploy/` cùng mã nguồn. Chỉnh riêng mã nguồn chưa thay bản chạy trên VPS.

```sh
node tools/stage-vercel.mjs --godot
node qa/godot-assets.mjs
node tools/package-godot.mjs ma-ban-moi
node tools/snapshot-vps.mjs ma-ban-moi
docker compose up -d --build --wait
node qa/vps.mjs
```

Bài thử `qa/vps.mjs` dùng Node 22 trên máy đang chạy container, chỉ kết nối loopback. Nếu đổi cổng, đặt biến môi trường `MEOW_PORT` cho lệnh Node. Bài thử kiểm nội dung, kiểu tệp, các dạng nén WASM, tải đoạn MP3 và phản hồi khi yêu cầu tệp ngoài bản phát hành.
