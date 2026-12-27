# Meow Town · Quán nhỏ trong hẻm

Game quản lý quán cà phê mèo. Bản chính dùng Godot 4.7.2 và có đường dẫn `/godot/`. Bản nhẹ chạy trên React tại `/choi` và `/`. Mỗi bản có vùng lưu riêng trong trình duyệt.

## Chạy trên VPS

Dùng Git, Docker Engine và Docker Compose v2. Repo công khai cho phép tải qua HTTPS. Bản xuất web đã có trong repo nên VPS không cần cài Godot, Node hay npm.

```sh
git clone --depth 1 https://github.com/haluu07/meow-town.git
cd meow-town
docker compose up -d --build --wait
docker compose ps
curl -fsS http://127.0.0.1:1007/healthz
```

Mở **`http://IP-VPS:1007/godot/`** để chơi bản chính, hoặc `http://IP-VPS:1007/choi` để chơi bản nhẹ. Thay `IP-VPS` bằng IP của máy. Compose mặc định công khai cổng TCP **1007** trên mọi địa chỉ IPv4 của VPS và ánh xạ vào 8080 bên trong container. Kiểm tra quy tắc của nhà cung cấp VPS nếu không truy cập được từ bên ngoài. Nếu có tệp `.env` cũ, kiểm tra biến `MEOW_PORT` trong đó.

Nếu chỉ muốn truy cập qua tên miền HTTPS, tạo `.env` cạnh `compose.yaml` với `MEOW_BIND=127.0.0.1` và `MEOW_PORT=1007`, sau đó chạy lại `docker compose up -d --wait`. Trỏ proxy của toàn bộ tên miền đến `http://127.0.0.1:1007` và giữ nguyên đường dẫn, `Content-Encoding`, `Vary`, `Cache-Control` và `Range`. Ví dụ với Caddy đang chạy trên máy chủ, thay tên miền mẫu bằng tên miền thật.

```caddyfile
game.example.com {
    reverse_proxy 127.0.0.1:1007
}
```

Có thể chọn cổng khác trong `.env`. Nếu proxy cũng ở trong Docker, kết nối hai dịch vụ vào cùng mạng Docker và dùng cổng nội bộ 8080 của dịch vụ `web`.

**Tiến độ của người chơi** nằm trong trình duyệt theo giao thức, tên miền và cổng. Chuyển từ Vercel sang VPS hoặc từ HTTP sang HTTPS sẽ dùng vùng lưu khác. Cập nhật container trên cùng địa chỉ vẫn giữ tiến độ. Máy chủ chỉ phục vụ tệp tĩnh, không cần gắn ổ lưu dữ liệu người chơi.

## Cập nhật và quay lại bản trước

Giữ lại mã commit đang chạy trước khi cập nhật. Với clone nông, chạy `git fetch --tags` nếu muốn chọn bản cũ theo thẻ.

```sh
git rev-parse --short HEAD
git pull --ff-only
docker compose up -d --build --wait
docker compose logs --tail=40 web
```

Để quay lại bản đã biết, dùng `git switch --detach vps-rc1300` rồi dựng lại bằng `docker compose up -d --build --wait`. Dùng `git switch main` trước lần cập nhật tiếp theo. Dừng bằng `docker compose down`.

## Phát triển và xuất bản

- `godot/` chứa dự án gốc, tài nguyên, kịch bản và bài thử Godot. Xem [hướng dẫn chơi và xuất web](docs/PHAT-HANH-GODOT.md).
- `src/`, `public/`, `tests/` và `tools/` chứa bản nhẹ cùng công cụ dựng. Dùng Node 22, chạy `npm ci`, `npm run build` và `npm test`.
- `deploy/build/` chứa phần đã biên dịch. `deploy/snapshot.json` ghi bản phát hành và SHA-256 của từng tệp. Docker kiểm tra trước khi dựng. Ảnh cuối chỉ có Nginx và tệp web, chạy với UID 101 và hệ thống tệp chỉ đọc khi dùng Compose.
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
