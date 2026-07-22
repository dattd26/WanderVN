# WanderVN - Project Context for AI Agents

> [!NOTE]
> This document provides the complete structural, architectural, and technical context of the **WanderVN** project. Feed this file to any AI coding agent at the start of a new session to ensure immediate understanding of the codebase and system constraints.

---

## 1. Project Overview & Business Domain
* **System Name**: WanderVN (All-in-one Travel Platform).
* **Objective**: B2C travel search, booking, and payment engine for:
  1. **Hotels**: Location-based search, room availability checks, reservation.
  2. **Flights**: Realtime airline search, airport tracking, passenger seat bookings powered by **Duffel API**.
* **Payment Engine**: VNPay / Zalopay integrations.
* **AI Support Bot**: FAQ answering, order tracking, policies.
* **User Roles**: 
  - `Guest` (Read-only search & reviews)
  - `Customer` (Bookings, profiles, reviews, payments)
  - `Admin` (Management of users, hotels, flights, reporting)

---

## 2. Technical Stack
* **Frontend**: ReactJS 19 + TypeScript (Vite template) + Tailwind CSS v3.
  - Location: `/Frontend`
* **Backend**: ASP.NET Core Web API (.NET 8.0).
  - Location: `/Backend`
* **Database & Caching**: Microsoft SQL Server (EF Core Database-First) & Redis (Flight search caching via `IDistributedCache`, with safe fallback).
* **External flight provider**: Duffel API (v2) for realtime flights, airline schedules, and ticketing.
* **Auth**: Stateless JWT-based authentication & Role-Based Access Control (RBAC).

---

## 3. Architecture & Patterns

### A. Clean Architecture Structure (Backend)
The backend is split into a solution (`WanderVN.sln`) containing four distinct layers:

1. **`WanderVN.Domain`**: Core domain models, custom enums, and basic interfaces. Has zero external framework dependencies.
2. **`WanderVN.Application`**: Pure business logic using the **CQRS (Command Query Responsibility Segregation)** pattern.
   - Contains features organized by domain: `Features/{Domain}/{Commands|Queries|DTOs|Validators}`.
   - Core libraries: **MediatR** (for command/query dispatching) and **FluentValidation** (for request validators).
3. **`WanderVN.Infrastructure`**: Concrete implementation of data persistence, external APIs, and integrations.
   - Contains the EF Core `WanderVNDbContext`.
   - Setup for Dapper query execution.
4. **`WanderVN.API`**: REST Web API entry point. Manages controllers, HTTP middleware, DI registrations, JWT auth configurations, and Swagger/OpenAPI docs.

### B. Hybrid Data Access Strategy
We leverage a hybrid approach to balance developer velocity, data integrity, and raw performance:
* **EF Core (`WanderVNDbContext`)**: 
  - Primary driver for **WRITE (CUD)** operations.
  - Handles state tracking, nested object graphs insertion, validation, concurrency checks, and multi-aggregate transactions.
  - Context implements `IApplicationDbContext` interface for loose coupling.
* **Dapper & Stored Procedures**:
  - Primary driver for **READ (Query)** operations (such as high-performance search, filtering, and reporting).
  - Keeps C# codebase extremely clean and lightweight by calling Stored Procedures directly using `CommandType.StoredProcedure`.
  - Banhs down heavy calculations (like checking real-time available rooms, price boundaries, and offset pagination) entirely to SQL Server.

### C. Hierarchical Locations & Traveloka-like Search
* **Hierarchical Location Tree**: The `Locations` table contains a hierarchical self-referential structure (`Province/City` -> `District/City` -> `Area/Attraction`) using a foreign-keyed `ParentId` column.
* **Recursive CTE Searching**: Hotel searches use the `sp_SearchHotels` Stored Procedure inside SQL Server, powered by a **Recursive Common Table Expression (CTE)**.
* **Dynamic Expansion**: When a user queries a parent location (e.g. `Kiên Giang`), the recursive CTE dynamically matches and returns hotels located in any of its children (e.g. `Phú Quốc`) or grandchildren (e.g. `Bãi Trường`), identical to how Traveloka operates.

### D. Flight Service Integration (Duffel API)
* **Realtime Search**: Searches are routed directly to the `/air/offer_requests` Duffel API endpoint to fetch dynamic real-time offers and prices. No local flight searching is performed.
* **Hybrid Storage Pattern**: Once a booking is successfully made, a copy of the flight details (Airline, flight number, times, Airports) is parsed from the Duffel Order JSON response and persisted under `Flights` (as a historical cache) and linked to `BookingFlights` along with resolved seat assignments. The actual `DuffelOrderId` is saved as the `BookingCode` in the `Bookings` table to allow order tracking, status synchronization, and webhooks.

### E. Security & Secrets Isolation
* **.NET User Secrets**: All sensitive credentials (like `Duffel:AccessToken`) are isolated locally using **.NET User Secrets** (`<UserSecretsId>` in `WanderVN.API.csproj`).
* **Environment Separation**: Placed placeholders `"YOUR_DUFFEL_ACCESS_TOKEN_HERE"` in public `appsettings.json` to prevent key leakage on GitHub while keeping the local development credentials secure outside the project workspace folder.

### F. Guest Booking & Lookup Engine
* **Guest Reservation Model**: The system allows 100% of unauthenticated users (Guests) to book hotels and flights, requiring only contact information (`Email`, `CustomerName`, `CustomerPhone`). The `Bookings` table saves these contact fields directly, leaving `UserId` as `NULL`.
* **Universal Booking Lookup**: A secure lookup query matches `BookingCode` and `Email` to expose trip details (Hotel images, room types, passenger lists, payment statuses) to both members and guest users without requiring an active JWT token. Uses `sp_LookupBooking` via `IBookingRepository` for optimal performance.
* **On-Demand Payment & Checkout**: The Lookup UI provides direct VNPay and ZaloPay payment re-initiations for pending guest reservations, as well as Cancellation and Checkout capabilities on-demand.

### G. Partner Payouts & Settlement Engine
* **Tightened Settlement Flow**: Prevents payout generation at immediate payment callbacks. Follows the sequence: `Booking Confirmed` (Paid) $\rightarrow$ Guest stays $\rightarrow$ `CheckOut` (Completed) $\rightarrow$ `Grace Period` (configured dynamically in `SystemSettings` key: `PayoutGracePeriodHours`, default 24 hours) $\rightarrow$ Automated `Payout` Creation (Pending) $\rightarrow$ Admin Review $\rightarrow$ Gom nhóm thành đợt chi trả `PayoutBatches` $\rightarrow$ `Paid` / `Cancelled`.
* **Automated Processing**: `BookingSettlementBackgroundService` runs periodically in the background to automatically identify completed hotel bookings that have passed their grace period. It dynamically reads the global `CommissionFee` (default 10%), generates a `PartnerPayouts` record in `Pending` status, và liên kết vào một đợt thanh toán (`PayoutBatches`) khi Admin tiến hành phê duyệt.
* **Admin Actions**: Authorized administrators can view details, confirm a payment (which moves `PayoutStatus` to `Paid`, records payment metadata, and sets booking status to `Settled`), or reject it (which sets status to `Cancelled`, saves the rejection reason, and reverts the booking to `Completed` for manual audit). Admin có thể quản lý các Batch chi trả để chuyển khoản theo nhóm thay vì từng booking riêng lẻ. Thanh toán được hỗ trợ đắc lực bởi **VietQR**, tự động tạo mã QR chứa thông tin STK, Tên tài khoản, số tiền và nội dung chuyển khoản chuẩn hóa giúp Admin quét thanh toán chính xác, hạn chế sai sót.
* **Partner Isolation**: Partner Portal connects via specific endpoints `[Authorize(Roles = "Partner")]` to securely access their own financial stats (Gross, Commission, Net, Batches) without interacting with Admin endpoints. Đối tác cấu hình thông tin ngân hàng qua danh sách ngân hàng được load trực tiếp từ API của VietQR.

---

### H. Booking Enums Refactoring
- To ensure maximum data integrity and prevent spelling errors, the core booking-related fields on `Bookings` entity were refactored from loose strings to strongly typed enums:
  - **`BookingServiceType`**: `Flight` (0), `Hotel` (1).
  - **`BookingStatus`**: `Pending` (0), `Confirmed` (1), `Completed` (2), `Cancelled` (3), `SettlementPending` (4), `Settled` (5).
  - **`BookingPaymentStatus`**: `Unpaid` (0), `Paid` (1), `Failed` (2).
- The underlying database columns are mapped directly as `INT` columns.
- The high-performance lookup query `sp_LookupBooking` automatically translates these integer enums to their corresponding string names dynamically during projection to maintain 100% backward compatibility with `BookingLookupDetailDto` and the frontend application.

### I. Unified Booking History & Details DTOs
- To support multiple booking service types (Hotels and Flights) cleanly without violating Single Responsibility, the booking system uses a unified `BookingHistoryDto` class.
- Booking metadata (BookingId, BookingCode, TotalPrice, Status, CreatedAt, ServiceType) is placed at the top-level of the DTO, while flight-specific details (airlines, airport cities/codes, flight schedules, and passenger seat assignments) are encapsulated within `FlightDetails` (which maps to `FlightBookingHistoryDetailDto`) and hotel-specific details are nested within `HotelDetails` (which maps to `HotelBookingHistoryDetailDto`).
- The queries `GetBookingHistoryQuery` and `GetBookingDetailQuery` automatically retrieve the corresponding bookings and map them dynamically to this nested structure.

### J. Unpaid Booking Expiration (Background Service)
* **Automated Expiration**: `UnpaidBookingExpirationBackgroundService` runs in the background to periodically scan bookings in `Pending` status that remain unpaid.
* **Hold Window & Room Release**: Bookings that exceed the configured hold time (key `UnpaidBookingExpirationMinutes` in `SystemSettings`, default 30 minutes) are automatically marked as `Cancelled`. Rooms linked to expired hotel reservations are instantly released back to available inventory.
* **Safety Guards**: Both payment URL generation (VNPay/ZaloPay) and callback IPN handlers validate expiration times to prevent paying or resurrecting expired bookings.

### K. Flight Search Cache (Redis & Fallback)
* **Distributed Caching**: Integrates `IFlightSearchCacheService` inside `SearchFlightsQueryHandler` to cache flight search results, optimizing performance and reducing external Duffel API rate limit consumption.
* **Redis Implementation**: `FlightSearchCacheService` implements caching using ASP.NET Core `IDistributedCache` backed by Redis.
* **Session-Scoped Partitioning**: To avoid cross-user Offer ID conflicts and prevent cache stampedes (since booking a flight invalidates the cached results of that offer's search query), search caches are isolated per user session using a custom `X-Session-ID` HTTP header generated by the frontend.
* **Resilient Fallback**: If no Redis connection string is configured, the system falls back to `NoOpFlightSearchCacheService` seamlessly without throwing exceptions.
* **Bypassed Actions**: Realtime booking creation and offer selection always bypass the cache to ensure pricing accuracy.

### L. Flight Pricing & Markup Settings
* **Pricing Breakdown**: Added specific columns (`DuffelAmountVnd`, `MarkupAmountVnd`, `PaymentFeeVnd`) to the `Bookings` table.
* **Global Configurations**: The system dynamically calculates flight pricing based on key-value pairs stored in `SystemSettings`:
  - `FlightMarkupPercent`: Markup percent added to the base Duffel flight cost.
  - `VNPayFeeVnd` & `ZaloPayFeeVnd`: Flat transaction fees applied based on the chosen payment gateway.

### M. Checkout UX Components
* **CheckoutTimer**: A specialized React component (`CheckoutTimer.tsx`) handles the 15-minute price hold countdown for flights. It warns the user at 5 minutes (yellow alert) and 2 minutes (red critical alert), automatically disabling checkout when the session expires.
* **PaymentSelector**: A unified payment method selector (`PaymentSelector.tsx`) wraps VNPay, ZaloPay, Credit Card (inline simulation), and MoMo (disabled) into a single component, eliminating duplicate layout logic between Hotel and Flight checkout pages.
* **Checkout Forms**: Separated, reusable components for checkout page sections:
  - `ContactForm`: Customer contact information (Step 1).
  - `GuestForm`: Passenger or hotel guest detail inputs with self-check option (Step 2).
  - `SpecialRequestsForm`: Special requests checklists and notes (Step 3).
  - `HotelBookingSummary`: Visual details breakdown and price calculations (sidebar).
  - `BookingSuccessModal`: Success confirmation modal showing booking codes and summary details.

---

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
