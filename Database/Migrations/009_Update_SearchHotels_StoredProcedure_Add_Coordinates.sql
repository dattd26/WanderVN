-- Migration 009: Cập nhật Stored Procedure sp_SearchHotels để lấy thêm vĩ độ (Latitude) và kinh độ (Longitude) của khách sạn
-- Điều này khắc phục lỗi không hiển thị được các marker khách sạn trên bản đồ do thiếu tọa độ GPS trong kết quả tìm kiếm.

IF OBJECT_ID('dbo.sp_SearchHotels', 'P') IS NOT NULL
BEGIN
    EXEC('
    ALTER PROCEDURE [dbo].[sp_SearchHotels]
        @LocationId INT,
        @CheckIn DATE,
        @CheckOut DATE,
        @Capacity INT,
        @MinPrice DECIMAL(18,2) = NULL,
        @MaxPrice DECIMAL(18,2) = NULL,
        @PageNumber INT = 1,
        @PageSize INT = 10
    AS
    BEGIN
        SET NOCOUNT ON;

        DECLARE @Offset INT = (@PageNumber - 1) * @PageSize;

        -- Sử dụng CTE đệ quy để lấy toàn bộ các địa điểm con thuộc địa điểm được tìm kiếm (ví dụ: các Quận thuộc Hà Nội)
        WITH LocationHierarchy AS (
            SELECT Id FROM Locations WHERE Id = @LocationId
            UNION ALL
            SELECT l.Id FROM Locations l
            INNER JOIN LocationHierarchy lh ON l.ParentId = lh.Id
        )
        SELECT DISTINCT h.Id, h.Name, h.Address, h.StarRating, h.Description, l.Name AS LocationName,
               img.ImageUrl AS PrimaryImage,
               rt_min.MinPrice,
               pt.Name AS PropertyTypeName,
               pt.Code AS PropertyTypeCode,
               h.Latitude,
               h.Longitude
        FROM Hotels h
        JOIN Locations l ON h.LocationId = l.Id
        LEFT JOIN PropertyTypes pt ON h.PropertyTypeId = pt.Id
        JOIN RoomTypes rt ON rt.HotelId = h.Id
        LEFT JOIN HotelImages img ON h.Id = img.HotelId AND img.IsPrimary = 1
        CROSS APPLY (
            SELECT MIN(BasePrice) AS MinPrice
            FROM RoomTypes
            WHERE HotelId = h.Id
        ) rt_min
        WHERE h.LocationId IN (SELECT Id FROM LocationHierarchy)
          AND h.IsActive = 1
          AND h.[Status] = 1  -- chỉ trả hotel đã được Admin duyệt
          AND rt.Capacity >= @Capacity
          AND dbo.fn_GetAvailableRoomCount(rt.Id, @CheckIn, @CheckOut) > 0
          AND (@MinPrice IS NULL OR rt_min.MinPrice >= @MinPrice)
          AND (@MaxPrice IS NULL OR rt_min.MinPrice <= @MaxPrice)
        ORDER BY rt_min.MinPrice ASC
        OFFSET @Offset ROWS FETCH NEXT @PageSize ROWS ONLY;
    END;
    ');
END
GO
