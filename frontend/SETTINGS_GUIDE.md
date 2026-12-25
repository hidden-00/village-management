# Module Cài đặt – Quản lý người dùng và phân quyền

## Phạm vi
- Danh sách tài khoản: tìm kiếm theo tên đăng nhập/họ tên/email, lọc trạng thái.
- Tạo tài khoản: username duy nhất, mật khẩu khởi tạo tối thiểu 8 ký tự, chọn vai trò.
- Chỉnh sửa tài khoản: họ tên, email, số điện thoại, đặt lại mật khẩu, trạng thái.
- Khóa/mở khóa tài khoản: thu hồi refresh token khi khóa; tài khoản bị khóa không thể xác thực ở các request tiếp theo.
- Vai trò và phân quyền: xem quyền của từng vai trò; ADMIN cập nhật tập quyền. Vai trò ADMIN luôn có toàn quyền.
- Đổi mật khẩu cá nhân; tài khoản tạo mới/được đặt lại mật khẩu phải đổi mật khẩu ở lần đăng nhập kế tiếp.

## Quy tắc bảo mật
- `ADMIN` được miễn kiểm tra quyền ở middleware hiện có.
- Các quyền mới: `users.view`, `users.create`, `users.update`, `users.lock`, `roles.view`; giữ lại `users.manage` để tương thích dữ liệu cũ.
- Migration tự sao chép quyền cũ `users.manage` sang các quyền quản lý tài khoản mới và `roles.manage` sang `roles.view`.
- Người không phải ADMIN chỉ được gán những vai trò mà chính họ đang sở hữu; không thể gán vai trò ADMIN.
- Không cho người dùng tự khóa tài khoản hoặc tự thay đổi vai trò.
- Không cho khóa/gỡ vai trò ADMIN cuối cùng đang hoạt động.
- Chỉ ADMIN được sửa cấu hình quyền của vai trò để tránh tự nâng quyền thông qua vai trò đang được gán.
- Không xóa cứng tài khoản; dùng trạng thái `locked` hoặc `inactive` để giữ lịch sử.

## API
- `GET /api/v1/settings/users`
- `POST /api/v1/settings/users`
- `PATCH /api/v1/settings/users/:id`
- `PATCH /api/v1/settings/users/:id/status`
- `PATCH /api/v1/settings/users/:id/roles`
- `GET /api/v1/settings/roles`
- `GET /api/v1/settings/permissions`
- `PATCH /api/v1/settings/roles/:id/permissions`
- `PATCH /api/v1/auth/password`

Tất cả API Settings yêu cầu Bearer access token và quyền tương ứng.

## Cài đặt
1. Sao lưu PostgreSQL.
2. Thay thế thư mục `src` backend và frontend bằng nội dung ZIP tương ứng.
3. Backend: `npm ci`, `npm run build`, `npm run migration:show`, `npm run migration:run`, `npm run dev`.
4. Frontend: `npm ci`, `npm run build`, `npm run dev`.
5. Đăng nhập bằng ADMIN, mở Cài đặt, tạo tài khoản thử với vai trò Người xem và kiểm tra các API bị từ chối đúng quyền.

Migration mới: `1770000000002-ExpandUserManagementPermissions`.
Không chạy `migration:revert` trên database đang sử dụng.
