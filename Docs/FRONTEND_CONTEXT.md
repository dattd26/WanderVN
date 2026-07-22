# WanderVN - Tài liệu Ngữ cảnh Frontend (Frontend Context) cho AI Agents

> [!NOTE]
> Tài liệu này cung cấp cái nhìn toàn diện về cấu trúc, thiết kế, luồng xử lý và các ràng buộc kỹ thuật của phần **Frontend** trong dự án **WanderVN**. Hãy cung cấp file này cho bất kỳ Agent mã hóa AI nào khi bắt đầu một phiên làm việc mới để đảm bảo hiểu ngay lập tức hệ sinh thái giao diện người dùng.

---

## 1. Tổng quan & Công nghệ sử dụng
Phần giao diện người dùng (Frontend) của **WanderVN** được xây dựng như một ứng dụng đơn trang (SPA) hiệu năng cao, hướng đến trải nghiệm cinematic sang trọng và trực quan:
* **Framework chính**: React 19 + TypeScript.
* **Công cụ xây dựng (Build Tool)**: Vite v8 (môi trường cực nhanh, hỗ trợ HMR tức thì).
* **Ngôn ngữ định dạng & Styling**: Tailwind CSS v3 (tinh chỉnh tỉ mỉ theo tokens thiết kế).
* **Quản lý Routing**: `react-router-dom` v7.
* **Bộ Icon**: `lucide-react` (icons dạng vector hiện đại, sắc nét).
* **Cơ chế giao tiếp API**: Fetch API thuần túy, gọn nhẹ, tối ưu hóa kích thước bundle.

---

## 2. Hệ thống Thiết kế (Design System) & Phong cách Thẩm mỹ
Hệ thống giao diện tuân thủ triết lý **"Atmospheric Heritage"** (Di sản Khí quyển) và **"Editorial Minimalism"** (Tối giản Biên tập) từ tài liệu `DESIGN.md`. Giao diện được thiết kế giống như một trang tạp chí du lịch cao cấp, tôn vinh di sản Việt cổ kính lồng ghép trong sự sang trọng đương đại.

### A. Bảng màu đặc trưng (Color Palette)
Được cấu trúc hóa chi tiết trong `tailwind.config.js`:
* **Primary (Deep Ink - `#000000` / `#1a1a1a`)**: Màu chủ đạo cho văn bản, tiêu đề chính, các nút hành động cốt lõi và các phân đoạn giao diện có độ tương phản cao.
* **Secondary (Lantern Gold - `#735c00` / `#d4af37`)**: Biểu trưng cho ánh đèn lồng cổ kính. Dành riêng cho trạng thái kích hoạt (Active), nút kêu gọi hành động quan trọng (CTA) và điểm nhấn chỉ hướng cho mắt.
* **Neutral Background (Warm Paper - `#fdf9f4` / `#f9f5f0`)**: Màu nền chủ đạo của toàn bộ hệ thống. Giảm mỏi mắt tuyệt đối và mang lại cảm giác hoài cổ, ấm áp như những trang giấy cũ.
* **Surface Layer (Lighter Warm Paper - `#ffffff`)**: Nền cho các thẻ nội dung nổi (cards), ô nhập liệu và khối cấu trúc.
* **Border / Outline (`#c4c7c7` / `#e6e2dd`)**: Đường viền và phân cách có độ tương phản thấp, nhẹ nhàng phân vùng giao diện mà không gây rối mắt.

### B. Typography nghệ thuật
* **EB Garamond (Serif)**: Dành riêng cho Tiêu đề lớn (`display-lg`, `headline-lg`, `headline-md`) mang đến nét cổ kính, sang trọng của kiến trúc Colonial Pháp và phố cổ Hội An.
* **Inter (Sans-serif)**: Dành cho nội dung thân máy (`body-lg`, `body-md`) và nhãn hiển thị dữ liệu lớn, đảm bảo độ legibility (dễ đọc) cao tuyệt đối ngay cả trên các biểu mẫu tìm kiếm dày đặc thông tin.
* **Inter Label (Uppercase, spacing: 0.05em, bold)**: Nhãn định danh dạng viết hoa giãn chữ dùng cho Buttons, Navigation, Metadata tags (`label-md`).

### C. Hiệu ứng & Điểm nhấn Cao cấp
* **Lớp phủ nhiễu đá vôi (`.texture-overlay`)**: Một lớp phủ SVG mờ nhòe nhẹ `0.035` cố định toàn màn hình, mang lại kết cấu giấy thô ráp như một quyển nhật ký hành trình thực thụ.
* **Đổ bóng đá vôi (`.limestone-shadow`)**: Hiệu ứng bóng đổ cực mềm và sâu (`box-shadow: 0 20px 40px rgba(28, 28, 25, 0.04)`), tạo độ sâu sang trọng.
* **Bo góc tối giản (`borderRadius`)**: Bo góc cực kỳ nhỏ (mặc định là `0.125rem` / 2px; lớn nhất `0.5rem` / 8px) tạo sự sắc nét, góc cạnh thanh lịch và hiện đại.

---

## 3. Cấu trúc Thư mục Frontend (`/Frontend/src`)

```bash
src/
├── assets/         # Chứa hình ảnh, logo và tài nguyên tĩnh
├── components/     # Các thành phần giao diện tái sử dụng (Re-usable Components)
│   ├── shared/     # Navbar, Footer dùng chung cho toàn bộ ứng dụng
│   └── client/     # SearchForm, FlightSearchForm, HotelCard, FiltersSidebar cho khách hàng
├── constants/      # Khai báo cấu hình và dữ liệu tĩnh dùng chung (hiện tại để trống)
├── pages/          # Các trang giao diện chính (Page views)
│   └── client/     # Home, SearchStays, HotelDetail, SearchFlights
├── services/       # Các helper API giao tiếp mạng (Fetch client & Endpoint Services)
│   ├── shared/     # apiClient.ts dùng chung
│   └── client/     # flightService.ts, searchService.ts, propertyTypeService.ts
├── types/          # Định nghĩa kiểu dữ liệu tĩnh (TypeScript Interfaces)
│   ├── shared/     # common.ts chứa ApiResponse, Autocomplete Dto
│   └── client/     # flight.ts, hotel.ts, location.ts, propertyType.ts
├── App.css         # Các phong cách bổ trợ và animations tùy biến
├── App.tsx         # Cấu trúc layout chính và đăng ký Routes
├── index.css       # File CSS gốc tích hợp Tailwind và hiệu ứng nền đá vôi
└── main.tsx        # Điểm khởi chạy ứng dụng React
```

### Chi tiết các file chính trong `/components`:
1. **`shared/Navbar.tsx`**: Thanh điều hướng nổi toàn cầu. Tự động chuyển đổi từ nền trong suốt (`bg-transparent`) sang nền kính mờ nhòe sang trọng (`bg-background/95 backdrop-blur-md border-b`) kèm đổ bóng nhẹ khi cuộn trang vượt quá 50px.
2. **`shared/Footer.tsx`**: Chân trang sang trọng, hiển thị các liên kết di sản, đăng ký nhận tin và thông tin bản quyền của WanderVN.
3. **`client/SearchForm.tsx`**: Trình tìm kiếm Khách sạn thông minh. Tích hợp thanh gợi ý tự động (Autocomplete dropdown) với cơ chế Debounce 300ms tự động kích hoạt tìm kiếm, bắt sự kiện click-outside để đóng dropdown và tự động lấy kết quả phù hợp nhất nếu bấm Submit trực tiếp.
4. **`client/FlightSearchForm.tsx`**: Bộ chọn chặng bay di sản (Điểm đi, Điểm đến, Ngày khởi hành).
5. **`client/HotelCard.tsx`**: Thẻ hiển thị tóm tắt khách sạn bao gồm ảnh đại diện sắc nét, xếp hạng sao, địa chỉ, loại hình và mức giá thấp nhất.
6. **`client/FiltersSidebar.tsx`**: Thanh lọc bên hông cho khách sạn (lọc theo khoảng giá, loại hình lưu trú như Resort/Villa/Homestay, xếp hạng sao).

### Chi tiết các màn hình trong `/pages`:
1. **`client/Home.tsx`**: Trang chủ chính của hệ thống. Hiển thị một khung cảnh anh hùng (Cinematic Hero Section) với hình ảnh thiên nhiên Việt Nam hùng vĩ, tích hợp biểu mẫu tìm kiếm lưu trú nổi (`SearchForm`) và giới thiệu các địa danh di sản tiêu biểu.
2. **`client/SearchStays.tsx`**: Trang kết quả tìm kiếm khách sạn. Kết nối trực tiếp với Stored Procedure `/search/hotels` ở C# Backend qua `searchService`, hỗ trợ phân trang và hiển thị linh hoạt danh sách khách sạn kèm bộ lọc bên trái.
3. **`client/HotelDetail.tsx`**: Trang thông tin chi tiết một khách sạn cụ thể (Hiển thị ảnh toàn cảnh, danh sách các loại phòng khả dụng, dịch vụ tiện ích đi kèm).
4. **`client/SearchFlights.tsx`**: Trang tìm kiếm và đặt vé máy bay tích hợp Duffel API. Đây là màn hình toàn diện cho phép người dùng tìm kiếm vé trực tiếp, chọn chuyến bay hạng Thương gia sang trọng, hiển thị tiện ích chuyến bay (Fine Dining, Giường phẳng), mở modal nhập thông tin hành khách chi tiết theo chuẩn hộ chiếu và thực hiện giao dịch lưu trữ thành công 100% qua hệ thống sandbox.

---

## 4. Luồng xử lý Dữ liệu & Giao tiếp API

### A. API Client cơ sở (`src/services/shared/apiClient.ts`)
Frontend sử dụng fetch API bọc trong hàm helper `request` để kết nối đến C# Backend. Địa chỉ base URL được cấu hình linh hoạt thông qua biến môi trường `VITE_API_URL` (với fallback mặc định là `http://localhost:5096/api/v1`):
* Tự động thêm header `'Content-Type': 'application/json'`.
* Kiểm tra thuộc tính `success` bên trong gói dữ liệu chuẩn `ApiResponse<T>` phản hồi từ ASP.NET Core:

```typescript
// Định nghĩa cấu trúc phản hồi chuẩn từ ASP.NET Core Backend
export interface ApiResponse<T> {
  success: boolean;       // Trạng thái xử lý nghiệp vụ thành công
  message: string;       // Thông điệp phản hồi chi tiết từ hệ thống
  statusCode: number;    // Mã trạng thái HTTP tương ứng
  data: T;               // Dữ liệu payload thực tế trả về
}
```

* Nếu `!response.ok` hoặc `success === false`, helper sẽ lập tức quăng lỗi nghiệp vụ chi tiết được trả ra từ C# Backend.

### B. Các Dịch vụ Endpoint (`/services`)
* **`client/searchService.ts`**:
  * `searchHotels(query: SearchHotelsQuery)`: Thực hiện truy vấn danh sách khách sạn theo bộ lọc địa điểm, thời gian, số lượng khách và giá tiền.
  * `getAutocomplete(keyword: string)`: Truy vấn danh mục gợi ý tự động (địa danh/tên khách sạn) khi người dùng nhập liệu trên thanh tìm kiếm.
* **`client/flightService.ts`**:
  * `searchFlights(query: FlightSearchQuery)`: Gửi yêu cầu tìm kiếm vé máy bay thời gian thực tới Duffel API qua backend.
  * `createBooking(bookingRequest: CreateFlightBookingRequest)`: Gửi yêu cầu đặt vé máy bay và lưu trữ thông tin hành khách vào SQL Server của hệ thống.
* **`client/propertyTypeService.ts`**:
  * `getPropertyTypes()`: Tải danh mục các loại hình lưu trú phục vụ cho bộ lọc tìm kiếm.

---

## 5. Đặc tả Kiểu Dữ liệu TypeScript (`/types`)
Toàn bộ kiểu dữ liệu được khai báo tường minh trong các file tương ứng nhằm tận dụng tối đa sức mạnh kiểm tra tĩnh của TypeScript:

* **`shared/common.ts`**: Chứa định dạng `ApiResponse<T>` toàn cục và `SearchAutocompleteDto` phục vụ Autocomplete.
* **`client/location.ts`**: Khai báo `LocationDto` với thuộc tính phân cấp tự tham chiếu `parentId` và phân loại địa lý (`Province` | `District` | `Area` | `Attraction` | `City`).
* **`client/propertyType.ts`**: Khai báo loại hình lưu trú (`PropertyType` chứa ID, tên, mã code).
* **`client/hotel.ts`**: Khai báo `SearchHotelsDto` (dữ liệu khách sạn hiển thị ở danh sách) và `SearchHotelsQuery` (tham số lọc).
* **`client/flight.ts`**:
  * `FlightSearchQuery`: Dữ liệu đầu vào tìm kiếm chuyến bay.
  * `FlightOfferDto`: Chứa thông tin ưu đãi vé máy bay trả về từ Duffel API đã được quy đổi (giá tiền, thời gian bay, hãng hàng không, thông tin tàu bay, logo và ID sandbox đặc thù).
  * `PassengerDto`: Thông tin chi tiết hành khách chuẩn hàng không (danh xưng, họ, tên đệm, ngày sinh, giới tính, email, số điện thoại, số hộ chiếu).
  * `CreateFlightBookingRequest` & `FlightBookingResponse`: Gói dữ liệu gửi đi và nhận lại khi đặt vé thành công.

---

## 6. Hướng dẫn Vận hành & Phát triển dành cho AI Agents

### A. Đăng ký định tuyến màn hình `SearchFlights.tsx` (ĐÃ HOÀN THÀNH)
> [!NOTE]
> Trang tìm kiếm và đặt vé máy bay `SearchFlights.tsx` đã được đăng ký định tuyến thành công vào file `src/App.tsx` với đường dẫn `/flights` và được liên kết trực tiếp trên thanh điều hướng `Navbar`. 
>
> Khi cần sửa đổi hay gỡ lỗi luồng vé máy bay, Agent chỉ cần làm việc trực tiếp với `src/pages/client/SearchFlights.tsx` và gọi API thông qua `src/services/client/flightService.ts`.

### B. Các câu lệnh CLI thông dụng tại thư mục `/Frontend`
* Chạy dự án ở môi trường phát triển (Local Dev Server):
  ```bash
  npm run dev
  ```
  *(Môi trường phát triển sẽ chạy cục bộ tại cổng mặc định `http://localhost:5173`)*
* Kiểm tra lỗi Typescript và xây dựng sản phẩm tối ưu (Build Production Bundle):
  ```bash
  npm run build
  ```
* Chạy chương trình kiểm tra lints định dạng mã nguồn:
  ```bash
  npm run lint
  ```

### C. Cấu hình Vercel Routing (vercel.json)
Để chạy mượt mà ứng dụng Single Page Application (SPA) và tránh lỗi 404 khi tải lại trang hoặc truy cập link trực tiếp (tương đương cấu hình `try_files` trên Nginx):
* **Quy tắc SPA Routing**: Tự động chuyển hướng toàn bộ các client-side routes không tìm thấy file vật lý về `index.html` để React Router tiếp quản xử lý.

---

## 7. Các định hướng Nâng cấp Tiếp theo (Roadmap)
Khi phát triển hoặc mở rộng phần giao diện này, hãy luôn chú ý:
1. **Hoàn thiện Route và Menu điều hướng**: Đồng bộ hóa đường dẫn `/flights` trên `Navbar` và `App.tsx` như ghi chú ở phần 6.A.
2. **Quản lý đăng nhập người dùng (User Auth)**: Tích hợp cơ chế lấy token JWT từ localStorage/cookie để gán tự động vào header `Authorization: Bearer <token>` trong file `apiClient.ts` khi người dùng đăng nhập hệ thống.
3. **Thanh toán trực tuyến (VNPay / Zalopay)**: Thiết kế giao diện thanh toán sang trọng sau khi người dùng xác nhận đặt phòng khách sạn hoặc đặt vé máy bay thành công.
4. **Đối soát & VietQR Payout**:
   - **Cấu hình ngân hàng Partner**: Sử dụng component `UpdateBankInfoModal.tsx` gọi API của VietQR (`https://api.vietqr.io/v2/banks`) để hiển thị danh sách ngân hàng dạng combobox tìm kiếm thông minh, lấy mã BIN (`bankBin`) lưu xuống DB.
   - **Xác nhận Payout Admin**: Sử dụng `VietQRModal.tsx` để lấy mã QR động từ backend, hỗ trợ Admin quét mã qua ứng dụng ngân hàng và điền mã tham chiếu giao dịch. Tích hợp cho cả thanh toán đơn lẻ (`FinanceTable.tsx`) và thanh toán đợt (`AdminBatchesPanel.tsx`).
5. **Hộp thoại Chatbot thông minh**: Thêm một widget chatbot nhỏ nổi ở góc dưới bên phải màn hình để hỗ trợ tư vấn hành trình thời gian thực.
