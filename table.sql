CREATE TABLE dbo.Items (
        Id       INT IDENTITY PRIMARY KEY,
        Name     NVARCHAR(200) NOT NULL UNIQUE,
        IsLocked BIT NOT NULL DEFAULT 0   -- 1 = غیرقابل ویرایش و حذف
    );
