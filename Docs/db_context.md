# Tài liệu Cấu trúc Cơ sở Dữ liệu WanderVN (Database Schema Context)

Tài liệu này tổng hợp toàn bộ cấu trúc bảng, quan hệ, hàm (Functions) và Stored Procedures từ file `script_db.sql` nhằm tối ưu hóa ngữ cảnh và tiết kiệm token cho các phiên làm việc sau.

---

## 1. Danh sách các Bảng & Định dạng Cột (Tables & Schema)

### 1.1. Hệ thống Khách sạn & Phòng (Hotels & Rooms)

#### Bảng `PropertyTypes` (Loại hình lưu trú)
- `Id` (int, PK, IDENTITY)
- `Name` (nvarchar(100), NOT NULL)
- `Code` (varchar(50), UNIQUE, INDEX) - Ví dụ: `hotel`, `homestay`, `villa`, `resort`

#### Bảng `Hotels` (Khách sạn)
- `Id` (int, PK, IDENTITY)
- `Name` (nvarchar(200), NOT NULL)
- `Address` (nvarchar(500), NULL)
- `StarRating` (int, NULL) - Ràng buộc CHECK: `[StarRating] >= 1 AND [StarRating] <= 5`
- `Description` (nvarchar(max), NULL)
- `IsActive` (bit, Default: 1)
- `CreatedAt` (datetimeoffset(7), Default: sysdatetimeoffset())
- `OwnerId` (int, FK -> `Users.Id`, DeleteBehavior: Restrict)
- `PropertyTypeId` (int, FK -> `PropertyTypes.Id`, DeleteBehavior: Restrict)
- `LocationId` (int, FK -> `Locations.Id`)
- `Latitude` (decimal(9, 6), NULL)
- `Longitude` (decimal(9, 6), NULL)
- `Status` (int, Default: 0) - `0 = Pending` (Chờ duyệt), `1 = Approved` (Đã duyệt), `2 = Rejected` (Từ chối)
- `CancellationPolicy` (nvarchar(20), NULL) - CHECK: `flexible`, `moderate`, `strict`
- `RejectReason` (nvarchar(500), NULL)
- `SubmittedAt` (datetimeoffset(7), NULL)
- `ApprovedAt` (datetimeoffset(7), NULL)

#### Bảng `RoomTypes` (Loại phòng)
- `Id` (int, PK, IDENTITY)
- `HotelId` (int, FK -> `Hotels.Id`, DeleteBehavior: Restrict)
- `Name` (nvarchar(100), NOT NULL)
- `BasePrice` (decimal(18, 2), NOT NULL)
- `Capacity` (int, NOT NULL) - Sức chứa số người
- `TotalRooms` (int, NOT NULL) - Tổng số phòng thuộc loại này
- `Description` (nvarchar(500), NULL)

#### Bảng `Rooms` (Phòng chi tiết)
- `Id` (int, PK, IDENTITY)
- `HotelId` (int, NOT NULL, FK -> `Hotels.Id`, DeleteBehavior: Restrict)
- `RoomTypeId` (int, NULL, FK -> `RoomTypes.Id`, DeleteBehavior: Restrict) - Cho phép NULL cho Homestay/Villa không chia loại phòng
- `RoomNumber` (varchar(20), NOT NULL)
- `Status` (nvarchar(50), Default: 'Available')

#### Bảng `HotelImages` & `RoomTypeImages` (Hình ảnh)
- **`HotelImages`**: `Id` (PK), `HotelId` (FK), `ImageUrl` (nvarchar(500)), `IsPrimary` (bit), `CreatedAt` (datetimeoffset), `PublicId` (nvarchar(255))
- **`RoomTypeImages`**: `Id` (PK), `RoomTypeId` (FK), `ImageUrl` (nvarchar(500)), `IsPrimary` (bit)

#### Bảng `Amenities` & `HotelAmenities` (Tiện ích khách sạn)
- **`Amenities`**: `Id` (PK), `Name` (nvarchar(100)), `IconName` (varchar(50))
- **`HotelAmenities`**: Liên kết nhiều-nhiều (`HotelId` PK/FK, `AmenityId` PK/FK)

---

### 1.2. Hệ thống Chuyến bay (Flights)

#### Bảng `Airlines` (Hãng hàng không)
- `Id` (int, PK, IDENTITY)
- `Name` (nvarchar(100), NOT NULL)
- `LogoUrl` (nvarchar(500), NULL)

#### Bảng `Airports` (Sân bay)
- `Id` (int, PK, IDENTITY)
- `IataCode` (varchar(5), UNIQUE, NOT NULL) - Mã IATA sân bay (VD: HAN, SGN)
- `Name` (nvarchar(200), NULL)
- `City` (nvarchar(100), NULL)

#### Bảng `Flights` (Chuyến bay)
- `Id` (int, PK, IDENTITY)
- `AirlineId` (int, FK -> `Airlines.Id`)
- `FlightNumber` (varchar(20), NOT NULL)
- `DepAirportId` (int, FK -> `Airports.Id`) - Sân bay đi
- `ArrAirportId` (int, FK -> `Airports.Id`) - Sân bay đến
- `DepTime` (datetime, NOT NULL) - Giờ đi
- `ArrTime` (datetime, NOT NULL) - Giờ đến
- `Price` (decimal(18, 2), NOT NULL)
- `Status` (nvarchar(50), Default: 'OnTime')

---

### 1.3. Người dùng & Phân quyền (Users & Authentication)

#### Bảng `Roles` (Vai trò)
- `Id` (int, PK, IDENTITY)
- `Name` (nvarchar(50), UNIQUE, NOT NULL) - Các vai trò: `Admin`, `User`, `Partner`

#### Bảng `Users` (Tài khoản người dùng)
- `Id` (int, PK, IDENTITY)
- `RoleId` (int, FK -> `Roles.Id`)
- `Email` (nvarchar(255), UNIQUE, NOT NULL)
- `PasswordHash` (nvarchar(max), NOT NULL)
- `FullName` (nvarchar(100), NULL)
- `PhoneNumber` (varchar(20), NULL)
- `AvatarUrl` (nvarchar(500), NULL)
- `IsActive` (bit, Default: 1)
- `CreatedAt` (datetimeoffset(7), Default: sysdatetimeoffset())
- `UpdatedAt` (datetimeoffset(7), Default: sysdatetimeoffset())

---

### 1.4. Đặt dịch vụ & Thanh toán (Bookings & Payments)

#### Bảng `Bookings` (Đặt chỗ tổng quát)
- `Id` (int, PK, IDENTITY)
- `UserId` (int, FK -> `Users.Id`)
- `BookingCode` (varchar(20), UNIQUE, NOT NULL) - Mã đặt chỗ độc nhất
- `ServiceType` (nvarchar(20), NOT NULL) - Loại dịch vụ (VD: `Hotel`, `Flight`, `Combo`)
- `TotalPrice` (decimal(18, 2), NOT NULL)
- `Status` (nvarchar(50), Default: 'Pending')
- `PaymentStatus` (nvarchar(50), Default: 'Unpaid')
- `CreatedAt` (datetimeoffset(7), Default: sysdatetimeoffset())

#### Bảng `BookingHotels` (Chi tiết đặt phòng khách sạn)
- `Id` (int, PK, IDENTITY)
- `BookingId` (int, FK -> `Bookings.Id`)
- `RoomId` (int, FK -> `Rooms.Id`)
- `CheckInDate` (date, NOT NULL)
- `CheckOutDate` (date, NOT NULL)

#### Bảng `BookingFlights` (Chi tiết vé máy bay)
- `Id` (int, PK, IDENTITY)
- `BookingId` (int, FK -> `Bookings.Id`)
- `FlightId` (int, FK -> `Flights.Id`)
- `PassengerName` (nvarchar(100), NULL)
- `PassportNumber` (varchar(50), NULL)
- `SeatNumber` (varchar(10), NULL)
- `DuffelOrderId` (varchar(100), NULL)
- `DuffelOfferId` (varchar(100), NULL)

#### Bảng `Payments` (Thông tin thanh toán)
- `Id` (int, PK, IDENTITY)
- `BookingId` (int, FK -> `Bookings.Id`)
- `Amount` (decimal(18, 2), NOT NULL)
- `Method` (nvarchar(50), NULL) - VNPay, ZaloPay...
- `TransactionId` (varchar(100), NULL)
- `PaymentDate` (datetimeoffset(7), Default: sysdatetimeoffset())

---

### 1.5. Tiện ích bổ sung (Extras)

#### Bảng `Locations` (Vùng địa lý / Điểm đến)
- `Id` (int, PK, IDENTITY)
- `Name` (nvarchar(100), NOT NULL) - Tên thành phố/quận/huyện (VD: Hà Nội, Quận Hoàn Kiếm)
- `Type` (nvarchar(50), NOT NULL) - Loại địa điểm (VD: `City`, `District`)
- `ParentId` (int, FK -> `Locations.Id`, hỗ trợ phân cấp cha-con đệ quy)
- `Description` (nvarchar(max), NULL)
- `ImageUrl` (nvarchar(500), NULL)
- `Latitude` (decimal(9, 6), NULL)
- `Longitude` (decimal(9, 6), NULL)

#### Bảng `Wishlists` (Danh sách yêu thích)
- `Id` (int, PK, IDENTITY)
- `UserId` (int, FK -> `Users.Id`)
- `ServiceId` (int, NOT NULL) - Id của Khách sạn hoặc Chuyến bay
- `ServiceType` (nvarchar(20), NOT NULL) - `Hotel` hoặc `Flight`

#### Bảng `ChatLogs` (Lịch sử hội thoại AI Chatbot)
- `Id` (int, PK, IDENTITY)
- `UserId` (int, FK -> `Users.Id`)
- `MessageText` (nvarchar(max), NULL)
- `IsFromBot` (bit, Default: 0)
- `SentAt` (datetimeoffset(7), Default: sysdatetimeoffset())

---

## 2. Hàm và Thủ tục Lưu trữ (Functions & Stored Procedures)

### 2.1. Hàm `fn_GetAvailableRoomCount`
- **Chức năng**: Tính toán số lượng phòng trống của một `RoomTypeId` cụ thể trong khoảng thời gian từ `@CheckIn` đến `@CheckOut`.
- **Logic**: Lấy tổng số lượng phòng (`TotalRooms`) trừ đi số phòng đã được đặt (`BookedRooms`) có trạng thái khác `Cancelled` và bị trùng lịch check-in/check-out.

### 2.2. Các Stored Procedures cốt lõi của Partner (Đối tác)
- **`sp_RegisterPartner`**: Đăng ký đồng thời tài khoản đối tác (`Users` có Role là `Partner`) và tạo sẵn thực thể khách sạn đi kèm (`Hotels`) trong cùng một Transaction để đảm bảo toàn vẹn dữ liệu.
- **`sp_Partner_SubmitHotel`**: Thêm mới khách sạn yêu cầu xét duyệt bởi tài khoản `Partner`, đồng thời chèn danh sách tiện ích (`AmenityIdsCsv`) thông qua phân tách chuỗi (`STRING_SPLIT`).
- **`sp_Partner_ListMyHotels`**: Trả về danh sách tất cả các khách sạn thuộc sở hữu của `@PartnerId`, kèm theo đếm số loại phòng, tổng lượt đặt phòng (`TotalBookings`) và hình ảnh đại diện.
- **`sp_Partner_UpdateRoomType`**: Chỉnh sửa loại phòng cho đối tác (Kiểm tra quyền sở hữu đối với khách sạn trước khi cập nhật).
- **`sp_Partner_AddHotelImage`**: Thêm hình ảnh khách sạn, tự động cập nhật lại các ảnh cũ thành không phải ảnh chính (`IsPrimary = 0`) nếu ảnh mới được chỉ định là ảnh chính (`IsPrimary = 1`).
- **`sp_Partner_GetDashboardStats`**: Thống kê số lượng đặt phòng đang chờ (`Pending`), đã duyệt (`Confirmed`) và tổng doanh thu thực tế (`TotalRevenue` từ các thanh toán thành công `Paid`) của một khách sạn cụ thể.
- **`sp_Partner_ToggleRoomBlock`**: Chặn hoặc gỡ chặn phòng theo ngày cụ thể.

### 2.3. Các Stored Procedures tìm kiếm
- **`sp_SearchHotels`**:
  - Hỗ trợ tìm kiếm khách sạn theo địa điểm đệ quy (sử dụng Common Table Expression - CTE đệ quy để tự động tìm kiếm trong các địa điểm con trực thuộc).
  - Lọc theo khoảng ngày check-in/check-out (chỉ hiển thị khách sạn còn phòng bằng cách gọi `fn_GetAvailableRoomCount > 0`).
  - Lọc theo giá tối thiểu/tối đa, sức chứa người dùng.
  - Hỗ trợ phân trang hiệu năng cao với `OFFSET` và `FETCH NEXT`.
