# WanderVN - Backend Context & ZaloPay Integration Plan
using rtk rule .agents/rules
> [!NOTE]
> Tài liệu này mô tả chi tiết kiến trúc của WanderVN Backend (ASP.NET Core 8.0) và thiết lập tài liệu hướng dẫn kỹ thuật cho tính năng tích hợp cổng thanh toán **ZaloPay** dựa trên mã nguồn thực tế hiện tại.
> Agent mới vào conversation có thể đọc file này để nắm bắt lập tức cấu trúc dự án và quy trình thanh toán.

---

## 1. Tổng quan Kiến trúc Backend (ASP.NET Core Web API)

Hệ thống Backend được tổ chức theo mô hình **Clean Architecture** chia thành 4 layer chính trong Solution `WanderVN.sln`:

1. **`WanderVN.Domain`**:
   - Chứa các thực thể cốt lõi (`Bookings`, `Payments`, `Users`, v.v.).
   - Định nghĩa Interface Repository cơ bản: `IGenericRepository<T>` và `IUnitOfWork`.
   - Hoàn toàn độc lập với các thư viện bên ngoài.
2. **`WanderVN.Application`**:
   - Nơi chứa logic nghiệp vụ thuần túy, áp dụng pattern **CQRS** (Command Query Responsibility Segregation) thông qua **MediatR**.
   - Phân chia các thư mục nghiệp vụ rõ ràng: `Features/{Domain}/{Commands|Queries}`.
   - Định nghĩa các interface giao tiếp nghiệp vụ trong `Common/Interfaces` (như `IApplicationDbContext`, `IVNPayService`, `IDuffelService`, v.v.).
   - Áp dụng **FluentValidation** để xác thực dữ liệu đầu vào.
   - **Quy tắc quan trọng**: KHÔNG ĐƯỢC phép gọi trực tiếp `DbContext` ở tầng Application cho các Query Handler hoặc Command Handler. Tất cả tương tác ghi phải qua `IUnitOfWork`, và tương tác đọc qua các Interface Repository cụ thể.
3. **`WanderVN.Infrastructure`**:
   - Hiện thực hóa (implement) các interface từ tầng Application và Domain.
   - Cung cấp `WanderVNDbContext` thừa kế `IApplicationDbContext`.
   - Triển khai các dịch vụ tích hợp bên ngoài (VNPayService, DuffelService, NominatimGeocodingService, EmailService).
   - Đăng ký DI trong `DependencyInjection.cs`.
4. **`WanderVN.API`**:
   - Entry point của Web API, chứa các Controller (`api/v1/{resource}`).
   - Cấu hình Middleware xử lý ngoại lệ toàn cục (`ExceptionMiddleware`), JWT Authentication và Swagger.
   - Quản lý cấu hình tại `appsettings.json` và User Secrets ở appsettings.development.json.

---

## 2. Chiến lược Tương tác Dữ liệu & Quy đổi tiền tệ

- **EF Core (`WanderVNDbContext`)**: Chuyên xử lý các tác vụ **Ghi/Cập nhật (CUD)** để đảm bảo tính toàn vẹn dữ liệu thông qua Unit of Work và Repository Pattern.
- **Dapper & Stored Procedures**: Chuyên xử lý tác vụ **Đọc (Query)** hiệu năng cao (như tìm kiếm khách sạn, lọc giá phòng phức tạp).
- **Bộ chuyển đổi tiền tệ (`CurrencyConverter.cs`)**:
  - Chuyến bay được Duffel API tính bằng USD, tuy nhiên các cổng thanh toán Việt Nam (VNPay, ZaloPay) bắt buộc giao dịch bằng **VND**.
  - Hệ thống sử dụng tỷ giá quy đổi cố định: **1 USD = 26,500 VND** (`CurrencyConverter.UsdToVndRate = 26500m`).
  - Phương thức `ConvertUsdToVnd(decimal usdAmount)` thực hiện quy đổi và làm tròn số tiền trước khi truyền sang cổng thanh toán.

---

## 3. Kiến trúc Cảm hứng Du lịch (Travel Moods) & Bộ sưu tập

Tính năng Bộ sưu tập cảm hứng (Travel Mood Collections) được tổ chức theo cấu trúc Many-to-Many:
- **Entity**:
  - `HomeTravelMoods`: Quản lý các nhóm cảm hứng (Healing, Beach, Mountain...).
  - `Hotels`: Quản lý khách sạn.
  - `HotelTravelMoods`: Join table liên kết nhiều khách sạn vào một cảm hứng (hoặc một khách sạn có nhiều cảm hứng).
- **API Endpoint (`HomeController.cs`)**:
  - `GET api/v1/home/moods`: Lấy danh sách cảm hứng cho trang chủ.
  - `GET api/v1/home/moods/{id}`: Trả về chi tiết Cảm hứng cùng với các khách sạn tương ứng.
- **Tối ưu hóa Kiến trúc & Hiệu năng**:
  - Để tránh lỗi EF Core tự động sinh tên bảng liên kết sai (`AmenitiesHotels`) và tối ưu hóa số lượng truy vấn, API lấy chi tiết Mood (`GetTravelMoodByIdQuery`) đã được chuyển đổi hoàn toàn sang sử dụng **Stored Procedure (`sp_GetTravelMoodById`)** và **Dapper** (gọi qua `IHomeRepository` từ tầng Application).
  - Tầng Application chỉ giao tiếp với `IHomeRepository` thông qua Dependency Injection để đảm bảo tính đóng gói (Clean Architecture).
  - `HomeRepository` ở tầng Infrastructure thực thi Stored Procedure và sử dụng `QueryMultipleAsync` của Dapper để nạp 3 tập kết quả đồng thời (Mood, Hotels, Amenities) chỉ với một lần kết nối mạng, sau đó tự động ánh xạ (map) các tiện ích vào từng khách sạn tương ứng trước khi trả về.
- **Frontend Flow**: Khi nhấn vào thẻ Mood trên trang chủ, chuyển hướng tới `/collections/mood/{id}` để xem danh sách khách sạn.

---

## 4. Kiến trúc Cổng thanh toán VNPay hiện tại

Hệ thống thanh toán VNPay đã được xây dựng hoàn chỉnh và chạy thực tế, làm chuẩn mẫu để tích hợp ZaloPay:

- **API Endpoint (`PaymentsController.cs`)**:
  - `POST api/v1/payments/create-vnpay-url`: Nhận `BookingId`, sinh địa chỉ IP của Client và gọi `CreateVNPayUrlCommand` để tạo link thanh toán VNPay Sandbox.
  - `GET api/v1/payments/vnpay-ipn`: Nhận phản hồi IPN trực tiếp từ server VNPay, trích xuất query và gọi `ProcessVNPayIpnCommand`. Trả về dữ liệu thô dạng JSON `{"RspCode": "...", "Message": "..."}` để phản hồi chính xác cho VNPay.
- **Tầng Application (`Application/Features/Payments`)**:
  - **CreateVNPayUrl**: Kiểm tra trạng thái Booking, chuyển đổi giá trị USD sang VND thông qua `CurrencyConverter` và tạo chữ ký SHA512 với `vnp_HashSecret`.
  - **ProcessVNPayIpn**: Xác thực chữ ký phản hồi qua `IVNPayService`, kiểm tra số tiền khớp với hóa đơn quy đổi (tránh lỗi khai khống), kiểm tra trạng thái Paid trước đó (tránh Double Confirm), cập nhật trạng thái `Paid` (Booking) và lưu lịch sử giao dịch vào bảng `Payments`.
- **Tầng Infrastructure (`Infrastructure/Services/VNPayService.cs`)**:
  - Triển khai thuật toán băm HMAC-SHA512 để tạo secure hash của VNPay từ chuỗi tham số sắp xếp theo bảng chữ cái Alphabet.

---

## 4. Thiết kế Tích hợp Cổng thanh toán ZaloPay

Dựa trên tài liệu ZaloPay Sandbox và thông tin được cung cấp từ `local_data/zalopay_email_info.md`:

### A. Thông tin tài khoản Sandbox ZaloPay
- **AppID**: `2554`
- **Key1**: `sdngKKJmqEMzvh5QQcdD2A9XBSKUNaYn` (dùng để tạo chữ ký yêu cầu gửi đi)
- **Key2**: `trMrHtvjo6myautxDUiAcYsVtaeQ8nhf` (dùng để xác thực chữ ký phản hồi từ ZaloPay qua Callback)
- **Tài liệu tham khảo**: [ZaloPay Integration Guides](https://docs.zalopay.vn/docs/guides/intro/)

### B. Các bước triển khai Backend cụ thể

1. **Cấu hình appsettings.json**:
   ```json
   "ZaloPay": {
     "AppId": "2554",
     "Key1": "sdngKKJmqEMzvh5QQcdD2A9XBSKUNaYn",
     "Key2": "trMrHtvjo6myautxDUiAcYsVtaeQ8nhf",
     "BaseUrl": "https://sb-openapi.zalopay.vn/v2/create",
     "CallbackUrl": "https://your-public-domain.ngrok-free.app/api/v1/payments/zalopay-callback",
     "RedirectUrl": "http://localhost:5173/payment/zalopay-return"
   }
   ```
   *(Lưu ý: CallbackUrl cần là một địa chỉ IP/Domain công khai hỗ trợ HTTPS như ngrok để ZaloPay Server có thể gửi Webhook).*

2. **Tạo Interface `IZaloPayService`** (`WanderVN.Application/Common/Interfaces`):
   ```csharp
   public interface IZaloPayService
   {
       Task<string> CreatePaymentUrlAsync(int bookingId, decimal amount, string embedData, string item);
       bool ValidateCallback(string data, string requestMac);
   }
   ```

3. **Cài đặt `ZaloPayService`** (`WanderVN.Infrastructure/Services`):
   - Sử dụng thuật toán băm **HMAC-SHA256** với `Key1` và `Key2`.
   - Sinh `app_trans_id` theo định dạng bắt buộc của ZaloPay: `yyMMdd_xxxxxx` (ví dụ `260523_bookingid_ticks`).
   - Xây dựng dữ liệu JSON cho `embed_data` (chứa URL chuyển hướng `redirecturl` sau khi thanh toán xong) và `item`.
   - Chuỗi dữ liệu ký (data) để tạo `mac` khi tạo đơn hàng:
     `app_id + "|" + app_trans_id + "|" + app_user + "|" + amount + "|" + app_time + "|" + embed_data + "|" + item`

4. **Tạo CQRS Commands** (`WanderVN.Application/Features/Payments`):
   - **`CreateZaloPayUrl`**: Lấy thông tin đơn hàng, kiểm tra tính hợp lệ, quy đổi USD sang VND, tạo yêu cầu và trả về link thanh toán `order_url` của ZaloPay.
   - **`ProcessZaloPayCallback`**: Nhận Webhook từ ZaloPay, giải mã và xác thực chữ ký (mac) bằng `Key2` trên chuỗi dữ liệu nhận được. Cập nhật trạng thái `Paid` cho đơn hàng và ghi nhận lịch sử vào bảng `Payments`. Trả về JSON xác nhận thành công cho ZaloPay: `{"return_code": 1, "return_message": "success"}`.

5. **Mở rộng API Endpoint (`PaymentsController.cs`)**:
   - Thêm `POST api/v1/payments/create-zalopay-url`
   - Thêm `POST api/v1/payments/zalopay-callback` (ZaloPay gửi callback qua HTTP POST)

---

## 5. Thiết kế Thay đổi phía Frontend

Để tích hợp phương thức thanh toán mới trên giao diện:

1. **`Frontend/src/services/client/paymentService.ts`**:
   - Bổ sung hàm API giao tiếp với endpoint của ZaloPay:
     ```typescript
     async createZaloPayUrl(req: { bookingId: number }): Promise<string> {
       return request<string>('/payments/create-zalopay-url', {
         method: 'POST',
         body: JSON.stringify(req),
       });
     }
     ```

2. **`Frontend/src/pages/client/FlightCheckout.tsx`**:
   - Thêm tùy chọn ZaloPay vào danh sách phương thức thanh toán (`paymentMethod` state nâng cấp kiểu dữ liệu thành `'vnpay' | 'zalopay' | 'momo' | 'credit'`).
   - Giao diện HTML của phương thức ZaloPay (tại dòng 264-321):
     ```tsx
     {/* ZaloPay Option */}
     <label
       onClick={() => setPaymentMethod('zalopay')}
       className={`group flex items-center justify-between p-5 border transition-all cursor-pointer rounded-lg ${paymentMethod === 'zalopay'
         ? 'border-primary bg-surface shadow-md'
         : 'border-outline-variant/30 hover:border-primary bg-transparent'
         }`}
     >
       <div className="flex items-center gap-4">
         <input
           type="radio"
           name="payment"
           checked={paymentMethod === 'zalopay'}
           onChange={() => setPaymentMethod('zalopay')}
           className="text-primary focus:ring-primary w-4.5 h-4.5 cursor-pointer animate-none"
         />
         <div className="flex flex-col">
           <span className="font-label-md text-label-md">Ví điện tử ZaloPay</span>
           <span className="text-[11px] text-on-surface-variant opacity-75">Thanh toán nhanh gọn bằng ví điện tử ZaloPay</span>
         </div>
       </div>
       <div className="flex gap-2 opacity-50 group-hover:opacity-80 transition-all text-on-surface">
         <Wallet className="h-6 w-6" />
       </div>
     </label>
     ```
   - Cập nhật xử lý submit (`handleBookingSubmit`):
     ```typescript
     if (paymentMethod === 'zalopay') {
       const paymentUrl = await paymentService.createZaloPayUrl({ bookingId: result.bookingId });
       if (paymentUrl) {
         window.location.href = paymentUrl;
         return;
       }
     }
     ```


---

## 6. Hướng dẫn Deploy Backend lên Somee & Cấu hình CORS

### A. Cấu hình CORS Động cho Production
Để hỗ trợ việc deploy frontend và backend trên các domain khác nhau mà không bị lỗi CORS chặn request:
* **Program.cs**: Đã cập nhật để tự động đọc danh sách domain Frontend được phép truy cập từ cấu hình `Cors:AllowedOrigins`. Nếu không khai báo, hệ thống sẽ mặc định dùng `http://localhost:5173` và `http://localhost:5174`.
* **appsettings.json**: Đã thêm cấu hình CORS mẫu:
  ```json
  "Cors": {
    "AllowedOrigins": [
      "http://localhost:5173",
      "http://localhost:5174",
      "https://ten-app-frontend-cua-ban.vercel.app"
    ]
  }
  ```

### B. Quy trình Deploy Backend lên Somee.com
1. **Chuẩn bị Database**:
   - Truy cập trang quản trị Somee, tạo một cơ sở dữ liệu MS SQL Server miễn phí.
   - Nhận Connection String mà Somee cấp (thường có dạng `Workstation ID=...;packet size=4096;user id=...;pwd=...;data source=...;initial catalog=...`).
   - Vào trình chạy SQL của Somee (hoặc dùng SSMS kết nối tới Somee DB) và thực thi toàn bộ nội dung file SQL khởi tạo `script_db.sql` nằm ở thư mục gốc của WanderVN để tạo bảng, quan hệ và các Stored Procedure.

2. **Publish Backend**:
   - Sử dụng CLI để publish API:
     ```bash
     dotnet publish Backend/WanderVN.API/WanderVN.API.csproj -c Release -o ./publish
     ```
   - Nén thư mục `./publish` thành file `.zip`.

3. **Cấu hình appsettings.json**:
   - Trước khi nén hoặc cấu hình trực tiếp trên Somee, hãy đảm bảo:
     - `ConnectionStrings:DefaultConnection` được trỏ về Connection String của Somee.
     - `Cors:AllowedOrigins` chứa URL Production của Frontend (ví dụ: `https://wandervn.vercel.app`).
     - Cập nhật các URL Callback của cổng thanh toán về địa chỉ Production:
       - **VNPay `ReturnUrl`**: Cần trỏ về URL của Frontend nhận kết quả (ví dụ: `https://wandervn.vercel.app/payment/vnpay-return`).
       - **ZaloPay `RedirectUrl`**: Trỏ về URL Frontend nhận kết quả (ví dụ: `https://wandervn.vercel.app/payment/zalopay-return`).
       - **ZaloPay `CallbackUrl`**: Trỏ về Endpoint Webhook API của Backend trên Somee (ví dụ: `https://wandervn-backend.somee.com/api/v1/payments/zalopay-callback`).
     - Điền đầy đủ các API Keys (Jwt:Secret, Duffel:AccessToken, VNPay:HashSecret, ZaloPay:Key1, v.v.).

4. **Upload lên Somee**:
   - Sử dụng File Manager của Somee hoặc qua FTP để upload file `.zip` đã nén và giải nén trực tiếp vào thư mục gốc của trang web trên Somee.
   - Đảm bảo phiên bản ASP.NET Core trong IIS của Somee được cấu hình tương ứng với .NET 8.0.

### C. Tự động hóa CD qua GitHub Actions (deploy.yml)
Để loại bỏ thao tác publish và upload thủ công lên Somee, hệ thống đã tích hợp sẵn luồng CD tự động trong file `.github/workflows/deploy.yml`:
1. **Cơ chế hoạt động**: Mỗi khi bạn `push` hoặc merge PR vào nhánh `main`, GitHub Actions sẽ tự động chạy tiến trình tải mã nguồn, cài đặt SDK .NET 8.0, và chạy lệnh `dotnet publish` để xuất bản mã nguồn Release.
2. **Đồng bộ hóa FTP**: Bản build hoàn thiện sẽ được tự động đẩy trực tiếp lên Somee thông qua FTP Action cực kỳ nhanh chóng.
3. **Cấu hình Github Secrets bắt buộc**:
   Để quy trình tự động hóa hoạt động chính xác và an toàn bảo mật, bạn cần truy cập vào cài đặt repo GitHub của bạn (`Settings` -> `Secrets and variables` -> `Actions` -> `New repository secret`) và cấu hình các khoá bảo mật sau:
   - **`SOMEE_FTP_SERVER`**: Địa chỉ host FTP Somee cấp (ví dụ: `ftp.somee.com` hoặc `ftp.wandervn.somee.com`).
   - **`SOMEE_FTP_USERNAME`**: Tên đăng nhập tài khoản FTP Somee cấp.
   - **`SOMEE_FTP_PASSWORD`**: Mật khẩu tài khoản FTP của bạn.
   - **`APPSETTINGS_PRODUCTION_JSON`**: Copy toàn bộ nội dung của tệp `appsettings.Production.json` ở máy bạn và dán vào giá trị của Secret này. Workflow sẽ tự động tạo tệp `appsettings.Production.json` thật từ nội dung này trước khi biên dịch và đồng bộ lên Somee!

---

## 7. Đối soát & Hoa hồng (Partner Payouts)
- Mức hoa hồng hiện tại được cấu hình ngầm định là **15%** đối với đơn đặt phòng khách sạn.
- Khi người dùng thanh toán thành công (thông qua IPN VNPay hoặc Callback ZaloPay):
  - Tầng Application sẽ tự động trích xuất thông tin khách sạn từ đơn đặt phòng.
  - Tính toán `CommissionAmount = TotalPrice * 0.15` và `NetAmount = TotalPrice - CommissionAmount`.
  - Một bản ghi `PartnerPayouts` mới với trạng thái `Pending` sẽ được lưu đồng thời cùng transaction cập nhật Booking và thêm Payment. Việc này được thực hiện thông qua `IUnitOfWork.PartnerPayouts`.
- Các API thống kê như `GetPayoutStatsAsync` từ phía Partner sẽ query trực tiếp từ bảng `PartnerPayouts` để báo cáo doanh thu và hoa hồng dựa trên các giao dịch thanh toán thành công.

### Tích hợp VietQR cho Payouts
- **Cấu trúc lưu trữ**: Bảng `Users` lưu thêm cột `BankBin` (VARCHAR(10)) chứa mã BIN của ngân hàng để xác định chính xác ngân hàng nhận tiền khi sinh QR.
- **VietQR Service**: Lớp `VietQRService` gọi API `v2/generate` của VietQR (`https://api.vietqr.io`) thông qua HttpClient đã cấu hình sẵn Client ID và API Key tại `appsettings.json`. Nó chuẩn hóa các tham số (ví dụ: chuyển tên tài khoản và nội dung thành viết hoa không dấu trước khi gửi) và trả về Base64 Data URL của ảnh QR Code.
- **CQRS Queries**:
  - `GeneratePayoutQRQuery`: Lấy thông tin một khoản chi trả, sinh mã QR dựa vào thông tin ngân hàng của đối tác và số tiền Net nhận được, tạo nội dung chuyển khoản: `WANDERVN PAYOUT {Id} BK {BookingCode}`.
  - `GenerateBatchPayoutQRQuery`: Tương tự cho thanh toán đợt (Batch Payout), nội dung: `WANDERVN BATCH {BatchCode}`.
- **Endpoints**: `GET /api/v1/payouts/{id}/vietqr` và `GET /api/v1/payouts/batches/{id}/vietqr` bảo vệ chỉ cho phép `Admin` truy cập.

## 5. Development Rules & CLI Constraints

> [!IMPORTANT]
> **Token Optimization & Command Execution Rules**
> - Always prefix workspace shell commands with `rtk` to minimize token consumption and compress logs (e.g. `rtk dotnet build`, `rtk git status`, `rtk npm run build`).
> - Keep `WanderVNDbContext` in the Infrastructure layer and query it abstractly via `IApplicationDbContext` inside features.
> - Follow RESTful API routing naming conventions: `/api/v1/{resource}`.
>
> **Strict Backend Architecture & Code Organization Rules**
> - **KHÔNG ĐƯỢC phép gọi trực tiếp DbContext** (`IApplicationDbContext` / `WanderVNDbContext`) ở tầng Application cho các Query Handler hoặc Command Handler. Tất cả mọi tương tác dữ liệu phải được cô lập qua Interface.
> - **Đối với Commands**: Luôn sử dụng `IUnitOfWork` và Generic/Custom Repositories để đảm bảo tính đóng gói giao dịch (transaction) và an toàn dữ liệu.
> - **Đối với Queries**: Luôn khai báo Interface Repository trong `Application/Common/Interfaces` (hoặc `Domain/Repositories`) và hiện thực hóa (implement) chúng ở tầng `Infrastructure/Repositories` bằng **Dapper (Raw SQL hoặc Stored Procedure)** để đạt hiệu năng đọc cao nhất. Các Query Handler tuyệt đối phải siêu gọn (chỉ chứa constructor inject repository và gọi xử lý).
> - **Quy định Cấu trúc Thư mục Chuyên nghiệp**:
>   - Giao diện Repository/Service: `WanderVN.Application/Common/Interfaces/`
>   - Thực thi Repository: `WanderVN.Infrastructure/Repositories/`
>   - CQRS Handler: `WanderVN.Application/Features/{Domain}/{Commands|Queries}/{FeatureName}/{FeatureName}Handler.cs`

---