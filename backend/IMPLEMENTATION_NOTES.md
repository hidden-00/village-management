# Ghi chú bàn giao – Quản lý dân cư

## 1. Các thay đổi chính

### Backend
- Ghi lịch sử biến động tự động trong cùng transaction với nghiệp vụ.
- Thêm bộ ghi lịch sử dùng chung tại `src/modules/household-changes/change-recorder.ts`.
- Tự ghi nhận các nghiệp vụ:
  - Tạo/cập nhật/lưu trữ hộ gia đình.
  - Tiếp nhận nhân khẩu vào hộ (`move_in`).
  - Đăng ký khai sinh: tạo hồ sơ nhân khẩu + tạo quan hệ thành viên + ghi lịch sử trong một transaction.
  - Kết thúc thành viên do chuyển đi (`move_out`) hoặc khai tử (`death`).
  - Thay đổi chủ hộ và quan hệ thành viên.
  - Tách hộ và nhập hộ.
  - Tạo/cập nhật/lưu trữ hồ sơ nhân khẩu.
- Tách hộ/nhập hộ kiểm tra thành viên hiện tại, chủ hộ và ngày hiệu lực; các thao tác chuyển thành viên nằm trong transaction.
- Trạng thái nhân khẩu được đồng bộ:
  - Chuyển đi: `moved_out`.
  - Khai tử: `deceased`.
  - Tiếp nhận lại nhân khẩu đã chuyển đi: `active`.
- Không cho lưu trữ hồ sơ nhân khẩu khi vẫn còn quan hệ thành viên đang hoạt động.
- Không cho thay đổi trạng thái cư trú trực tiếp trong form hồ sơ; phải thực hiện qua nghiệp vụ chuyển đi/khai tử.
- Bổ sung `created_by` để lưu người thực hiện biến động.
- API `POST /changes` đã được bỏ. Module biến động chỉ dùng để tra cứu, lọc và xem chi tiết.

### Frontend
- Trang Biến động dân cư là trang tra cứu chỉ đọc; không còn form nhập biến động thủ công hoặc các ô JSON.
- Hiển thị cả biến động cấp hộ và lịch sử hồ sơ nhân khẩu không gắn với hộ.
- Hiển thị người thực hiện, ngày phát sinh, ngày ghi nhận, giấy tờ và nội dung trước/sau.
- Trong hộ gia đình:
  - Có luồng đăng ký khai sinh.
  - Có luồng kết thúc thành viên với ngày chuyển đi/ngày mất và thông tin giấy tờ.
  - Có luồng tách hộ và nhập hộ.
  - Có thể tiếp nhận lại nhân khẩu đã chuyển đi.
  - Nếu thêm thành viên đầu tiên, hệ thống yêu cầu xác định chủ hộ.
- Trạng thái, loại biến động và các trường dữ liệu hiển thị bằng tiếng Việt.
- Giữ nguyên cấu trúc giao diện hiện có; chỉ bổ sung phần giao diện cần cho các nghiệp vụ mới.

## 2. Các quy tắc nghiệp vụ quan trọng

- Khai sinh không chọn một nhân khẩu đã tồn tại. Hệ thống tạo hồ sơ mới và thêm vào hộ được chọn.
- Chuyển đi/khai tử chỉ áp dụng cho thành viên đang thuộc hộ.
- Không cho kết thúc tư cách thành viên của chủ hộ trước khi chuyển quyền chủ hộ.
- Khi đổi chủ hộ, hệ thống đồng thời cập nhật cờ chủ hộ và quan hệ với chủ hộ.
- Tách hộ phải chọn chủ hộ mới cho hộ mới; nếu chủ hộ hiện tại chuyển đi và hộ cũ còn người, phải chọn chủ hộ thay thế cho hộ cũ.
- Nhập hộ sẽ chuyển toàn bộ thành viên của hộ nguồn sang hộ nhận và lưu trữ hộ nguồn. Quan hệ của các thành viên hộ nguồn cần được rà soát lại sau khi nhập.
- Ngày hiệu lực của các nghiệp vụ chuyển thành viên/tách/nhập không được ở tương lai.
- Biến động được ghi tự động; không nhập lại ở trang Biến động dân cư.

## 3. Migration database

Bổ sung hai migration an toàn, không xóa dữ liệu:

1. `1770000000000-EnsureHouseholdChangeResidentId.ts`
   - Đảm bảo `household_changes.resident_id` tồn tại.
   - Đảm bảo khóa ngoại và index tương ứng tồn tại.
2. `1770000000001-AddChangeHistoryActor.ts`
   - Thêm `created_by` nullable cho `household_changes` và `resident_changes`.
   - Tạo khóa ngoại tới `users(id)` và index.

Các migration dùng `IF NOT EXISTS`/kiểm tra constraint để tương thích trường hợp một phần cấu trúc đã tồn tại.

## 4. Cách cập nhật

Trước khi chạy, hãy sao lưu database và giữ nguyên file `.env` hiện tại.

### Backend

```bash
cd backend
npm ci
npm run build
npm run migration:show
npm run migration:run
npm run dev
```

### Frontend

```bash
cd frontend
npm ci
npm run build
npm run dev
```

Không chạy `migration:revert` cho các migration này.

## 5. Lưu ý khi kiểm thử

1. Tạo hộ mới, thêm thành viên đầu tiên và đánh dấu là chủ hộ.
2. Đăng ký khai sinh: kiểm tra hồ sơ nhân khẩu, thành viên hộ, lịch sử biến động và dashboard.
3. Thêm một nhân khẩu đã có hồ sơ vào hộ: kiểm tra lịch sử `Chuyển đến`.
4. Kết thúc thành viên: kiểm tra ngày kết thúc, trạng thái `moved_out` và lịch sử `Chuyển đi`.
5. Tiếp nhận lại người đã chuyển đi: kiểm tra trạng thái trở về `active`.
6. Ghi nhận khai tử: kiểm tra trạng thái `deceased` và lịch sử `Khai tử`.
7. Đổi chủ hộ: kiểm tra cả `isHead` và quan hệ `Chủ hộ`.
8. Tách hộ: kiểm tra hộ mới, các thành viên chuyển sang, chủ hộ hai bên và lịch sử.
9. Nhập hộ: kiểm tra thành viên được chuyển, hộ nguồn được lưu trữ và quan hệ cần rà soát.
10. Cập nhật hồ sơ nhân khẩu: kiểm tra giá trị trước/sau và người thực hiện.
11. Xác nhận trang Biến động dân cư không còn thao tác tạo bản ghi thủ công.

## 6. Giới hạn hiện tại

- Khi tạo hồ sơ nhân khẩu mới không phải khai sinh, người dùng tạo hồ sơ tại trang Nhân khẩu rồi thêm hồ sơ đó vào hộ. Việc thêm vào hộ sẽ tự ghi nhận `Chuyển đến`.
- Form khai sinh hiện lưu các trường họ tên, ngày sinh, giới tính, quan hệ, số/ngày giấy khai sinh và ghi chú; chưa có trường định danh riêng cho cha/mẹ.
- Full `npm run build` cần được chạy trong môi trường dự án có đầy đủ dependency. Trong môi trường xử lý file này, cài dependency bằng `npm ci` bị timeout; các file đã được kiểm tra cú pháp và kiểm tra kiểu với bộ khai báo dependency tương thích, nhưng chưa xác nhận build bằng dependency thật.
