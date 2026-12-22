<!-- part: Fundamentals, Keywords & Functions -->
# Built-in Functions in SQL Server — String, Date, Aggregate & STUFF Examples
> From your notes · Sql server · updated 23 Jan 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> A catalog of SQL Server built-in functions by category, each with an example query. Pick the category first, then the function.

```mermaid
flowchart LR
    A["Built-in functions"] --> B["Analytic"]
    A --> C["Bit manipulation"]
    A --> D["Configuration"]
    A --> E["String and date"]
    A --> F["Aggregate"]
    A --> G["System"]
    B --> B1["LAG LEAD"]
    B --> B2["FIRST_VALUE LAST_VALUE"]
    B --> B3["PERCENTILE_CONT"]
```

### Key points
- **LAG / LEAD** - previous or next row value.
- **FIRST_VALUE / LAST_VALUE** - LAST_VALUE needs an explicit frame to see the whole partition.
- **PERCENTILE_CONT / DISC** - continuous (interpolated) vs discrete percentile.
- **CUME_DIST / PERCENT_RANK** - relative position of a row in the ordered set.
- **Bit functions (2022+)** - BIT_COUNT, GET_BIT, LEFT_SHIFT, RIGHT_SHIFT, SET_BIT.
- **Configuration @@ variables** - @@DATEFIRST, @@MAX_CONNECTIONS, @@LOCK_TIMEOUT.
- **IGNORE NULLS (2022+)** - skips NULLs in FIRST_VALUE and LAST_VALUE.

### Quick example
```sql
SELECT LEFT_SHIFT(1, 3) AS Shifted, BIT_COUNT(CAST(255 AS binary(1))) AS Ones;
-- Shifted  Ones
-- 8        8
```

> [!TIP]
> The default window frame ends at the current row, so LAST_VALUE often returns the current row. Use ROWS BETWEEN UNBOUNDED PRECEDING AND UNBOUNDED FOLLOWING.
<!-- visual:end -->

### Built-in Functions in SQL Server

SQL Server provides a wide range of built-in functions for data manipulation, calculations, and system information retrieval. These are categorized by Microsoft for ease of reference.
Below is a comprehensive list based on SQL Server 2022 (and compatible with earlier versions where applicable), compiled from official sources and references.
 I've included a brief description and a simple example query for each function. Note that some functions (e.g., deprecated text/image ones) are included for completeness but should be avoided in new code. Functions introduced or enhanced in SQL Server 2022 are marked with *(2022+)*.

#### 1. Aggregate Functions
These perform calculations on a set of values and return a single value.

| Function | Description | Example Query |
|----------|-------------|---------------|
| APPROX_COUNT_DISTINCT | Returns an approximate number of unique non-null values (efficient for large datasets). | `SELECT APPROX_COUNT_DISTINCT(ProductID) FROM Sales.SalesOrderDetail;` |
| AVG | Calculates the average of non-null values. | `SELECT AVG(Salary) FROM Employees WHERE Department = 'IT';` |
| CHECKSUM_AGG | Returns the checksum of values in a group. | `SELECT CHECKSUM_AGG(CAST(Salary AS int)) FROM Employees;` |
| COUNT | Counts non-null items or rows (use * for all rows). | `SELECT COUNT(*) FROM Orders WHERE Status = 'Shipped';` |
| COUNT_BIG | Like COUNT but returns bigint (for large result sets). | `SELECT COUNT_BIG(*) FROM LargeLogTable;` |
| GROUPING | Indicates if a column is aggregated (0/1) in GROUP BY with ROLLUP/CUBE. | `SELECT Department, GROUPING(Department), COUNT(*) FROM Employees GROUP BY Department WITH ROLLUP;` |
| GROUPING_ID | Returns an integer bitmap for grouping levels in ROLLUP/CUBE/GROUPING SETS. | `SELECT GROUPING_ID(Department, Region), COUNT(*) FROM Employees GROUP BY GROUPING SETS (Department, Region);` |
| MAX | Returns the maximum value. | `SELECT MAX(Salary) FROM Employees;` |
| MIN | Returns the minimum value. | `SELECT MIN(OrderDate) FROM Orders;` |
| STDEV | Returns the statistical standard deviation (sample). | `SELECT STDEV(Salary) FROM Employees;` |
| STDEVP | Returns the statistical standard deviation (population). | `SELECT STDEVP(Salary) FROM Employees;` |
| STRING_AGG | Concatenates values with a delimiter (2017+). | `SELECT STRING_AGG(Name, ', ') FROM Employees WHERE Department = 'Sales';` |
| SUM | Returns the sum of values. | `SELECT SUM(TotalAmount) FROM Sales;` |
| VAR | Returns the statistical variance (sample). | `SELECT VAR(Salary) FROM Employees;` |
| VARP | Returns the statistical variance (population). | `SELECT VARP(Salary) FROM Employees;` |

#### 2. Analytic Functions
These compute values over a group of rows and return multiple rows.



| Function | Description | Example Query |
|----------|-------------|---------------|
| CUME_DIST | Calculates the cumulative distribution of a value in a set. | `SELECT EmployeeID, Salary, CUME_DIST() OVER (ORDER BY Salary) FROM Employees;` |
| FIRST_VALUE | Returns the first value in an ordered set (supports IGNORE/RESPECT NULLS in 2022+). | `SELECT FIRST_VALUE(Name) OVER (PARTITION BY Department ORDER BY HireDate) FROM Employees;` |
| LAG | Accesses data from a previous row. | `SELECT OrderDate, Sales, LAG(Sales) OVER (ORDER BY OrderDate) FROM MonthlySales;` |
| LAST_VALUE | Returns the last value in an ordered set (supports IGNORE/RESPECT NULLS in 2022+). | `SELECT LAST_VALUE(Name) OVER (PARTITION BY Department ORDER BY HireDate ROWS BETWEEN UNBOUNDED PRECEDING AND UNBOUNDED FOLLOWING) FROM Employees;` |
| LEAD | Accesses data from a subsequent row. | `SELECT OrderDate, Sales, LEAD(Sales) OVER (ORDER BY OrderDate) FROM MonthlySales;` |
| PERCENT_RANK | Calculates the relative rank of a row. | `SELECT EmployeeID, Salary, PERCENT_RANK() OVER (ORDER BY Salary) FROM Employees;` |
| PERCENTILE_CONT | Computes a percentile value (continuous distribution). | `SELECT PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY Salary) OVER () FROM Employees;` |
| PERCENTILE_DISC | Computes a percentile value (discrete distribution). | `SELECT PERCENTILE_DISC(0.5) WITHIN GROUP (ORDER BY Salary) OVER () FROM Employees;` |

#### 3. Bit Manipulation Functions *(2022+)*
These operate on binary data types.





| Function | Description | Example Query |
|----------|-------------|---------------|
| BIT_COUNT | Counts the number of bits set to 1 in a value. | `SELECT BIT_COUNT(CAST(255 AS binary(1)));` -- Returns 8 |
| GET_BIT | Returns the value (0/1) of a bit at a position. | `SELECT GET_BIT(CAST(5 AS binary(1)), 0);` -- Returns 1 (binary 101, position 0) |
| LEFT_SHIFT | Shifts bits left by a specified number. | `SELECT LEFT_SHIFT(1, 3);` -- Returns 8 (binary 1000) |
| RIGHT_SHIFT | Shifts bits right by a specified number. | `SELECT RIGHT_SHIFT(8, 3);` -- Returns 1 (binary 1) |
| SET_BIT | Sets a bit at a position to 0 or 1. | `SELECT SET_BIT(CAST(0 AS binary(1)), 2, 1);` -- Sets bit 2 to 1 |

#### 4. Configuration Functions
These return system configuration information (many are @@ variables).

| Function | Description | Example Query |
|----------|-------------|---------------|
| @@DATEFIRST | Returns the first day of the week setting. | `SELECT @@DATEFIRST;` -- Typically 7 (Sunday) |
| @@DBTS | Returns the current database timestamp value. | `SELECT @@DBTS;` |
| @@LOCK_TIMEOUT | Returns the lock timeout in milliseconds. | `SELECT @@LOCK_TIMEOUT;` |
| @@MAX_CONNECTIONS | Returns the maximum simultaneous connections. | `SELECT @@MAX_CONNECTIONS;` |
| @@MAX_PRECISION | Returns the precision level for decimal/numeric. | `SELECT @@MAX_PRECISION;` -- 38 |
| @@NESTLEVEL | Returns the current nesting level of procedures. | `SELECT @@NESTLEVEL;` |
| @@OPTIONS | Returns the current session options bitmap. | `SELECT @@OPTIONS;` |
| @@PROCID | Returns the ID of the current procedure. | `SELECT OBJECT_NAME(@@PROCID);` |
| @@SERVERNAME | Returns the server name. | `SELECT @@SERVERNAME;` |
| @@SERVICENAME | Returns the service name (e.g., MSSQLSERVER). | `SELECT @@SERVICENAME;` |
| @@SPID | Returns the session ID. | `SELECT @@SPID;` |
| @@TEXTSIZE | Returns the maximum text size. | `SELECT @@TEXTSIZE;` |
| @@VERSION | Returns the SQL Server version info. | `SELECT @@VERSION;` |

#### 5. Conversion Functions
These convert data types.

| Function | Description | Example Query |
|----------|-------------|---------------|
| CAST | Converts an expression to a specified type. | `SELECT CAST('2026-01-22' AS date);` |
| CONVERT | Converts an expression to a type with style. | `SELECT CONVERT(varchar, GETDATE(), 101);` -- MM/DD/YYYY |
| PARSE | Parses a string to a type (culture-aware). | `SELECT PARSE('Monday, 22 January 2026' AS datetime USING 'en-US');` |
| TRY_CAST | Like CAST but returns NULL on failure. | `SELECT TRY_CAST('abc' AS int);` -- NULL |
| TRY_CONVERT | Like CONVERT but returns NULL on failure. | `SELECT TRY_CONVERT(int, '123');` -- 123 |
| TRY_PARSE | Like PARSE but returns NULL on failure. | `SELECT TRY_PARSE('22 Jan 2026' AS date USING 'en-US');` |

#### 6. Cryptographic Functions
These handle encryption and hashing.

| Function | Description | Example Query |
|----------|-------------|---------------|
| ASYMKEY_ID | Returns asymmetric key ID. | `SELECT ASYMKEY_ID('MyAsymKey');` |
| ASYMKEYPROPERTY | Returns properties of an asymmetric key. | `SELECT ASYMKEYPROPERTY(ASYMKEY_ID('MyAsymKey'), 'algorithm_desc');` |
| CERT_ID | Returns certificate ID. | `SELECT CERT_ID('MyCert');` |
| CERTPROPERTY | Returns certificate properties. | `SELECT CERTPROPERTY(CERT_ID('MyCert'), 'Expiry_Date');` |
| CRYPT_GEN_RANDOM | Generates random cryptographic bytes. | `SELECT CRYPT_GEN_RANDOM(8);` |
| DECRYPTBYASYMKEY | Decrypts data with asymmetric key. | `SELECT DECRYPTBYASYMKEY(ASYMKEY_ID('MyAsymKey'), encrypted_data);` |
| DECRYPTBYCERT | Decrypts data with certificate. | `SELECT DECRYPTBYCERT(CERT_ID('MyCert'), encrypted_data, 'password');` |
| DECRYPTBYKEY | Decrypts data with symmetric key. | `SELECT DECRYPTBYKEY(encrypted_data);` |
| DECRYPTBYKEYAUTOASYMKEY | Decrypts with auto-opened key. | `SELECT DECRYPTBYKEYAUTOASYMKEY(ASYMKEY_ID('MyAsymKey'), NULL, encrypted_data);` |
| DECRYPTBYPASSPHRASE | Decrypts with passphrase. | `SELECT DECRYPTBYPASSPHRASE('pass', encrypted_data);` |
| ENCRYPTBYASYMKEY | Encrypts data with asymmetric key. | `SELECT ENCRYPTBYASYMKEY(ASYMKEY_ID('MyAsymKey'), 'data');` |
| ENCRYPTBYCERT | Encrypts data with certificate. | `SELECT ENCRYPTBYCERT(CERT_ID('MyCert'), 'data');` |
| ENCRYPTBYKEY | Encrypts data with symmetric key. | `SELECT ENCRYPTBYKEY(KEY_GUID('MySymKey'), 'data');` |
| ENCRYPTBYPASSPHRASE | Encrypts with passphrase. | `SELECT ENCRYPTBYPASSPHRASE('pass', 'data');` |
| HASHBYTES | Returns hash (MD5, SHA2, etc.) of input. | `SELECT HASHBYTES('SHA2_256', 'password');` |
| IS_OBJECTSIGNED | Checks if object is signed. | `SELECT IS_OBJECTSIGNED('PROCEDURE', OBJECT_ID('dbo.MyProc'));` |
| KEY_GUID | Returns GUID of a key. | `SELECT KEY_GUID('MySymKey');` |
| KEY_ID | Returns key ID. | `SELECT KEY_ID('MySymKey');` |
| KEY_NAME | Returns key name from GUID. | `SELECT KEY_NAME(KEY_GUID('MySymKey'));` |
| SIGNBYASYMKEY | Signs data with asymmetric key. | `SELECT SIGNBYASYMKEY(ASYMKEY_ID('MyAsymKey'), 'data');` |
| SIGNBYCERT | Signs data with certificate. | `SELECT SIGNBYCERT(CERT_ID('MyCert'), 'data');` |
| SYMKEYPROPERTY | Returns symmetric key properties. | `SELECT SYMKEYPROPERTY(KEY_ID('MySymKey'), 'algorithm_desc');` |
| VERIFYSIGNEDBYASYMKEY | Verifies signature with asymmetric key. | `SELECT VERIFYSIGNEDBYASYMKEY(ASYMKEY_ID('MyAsymKey'), 'data', signature);` |
| VERIFYSIGNEDBYCERT | Verifies signature with certificate. | `SELECT VERIFYSIGNEDBYCERT(CERT_ID('MyCert'), 'data', signature);` |

#### 7. Cursor Functions
These return cursor status info.

| Function | Description | Example Query |
|----------|-------------|---------------|
| @@CURSOR_ROWS | Returns number of rows in last opened cursor. | `SELECT @@CURSOR_ROWS;` |
| @@FETCH_STATUS | Returns status of last cursor fetch. | `SELECT @@FETCH_STATUS;` -- 0 success, -1 failed |
| CURSOR_STATUS | Returns status of a cursor variable. | `SELECT CURSOR_STATUS('global', 'MyCursor');` |

#### 8. Date and Time Functions
These handle date/time operations.



| Function | Description | Example Query |
|----------|-------------|---------------|
| CURRENT_TIMESTAMP | Returns current date and time. | `SELECT CURRENT_TIMESTAMP;` |
| CURRENT_TIMEZONE *(2022+)* | Returns the name of the current time zone. | `SELECT CURRENT_TIMEZONE();` |
| CURRENT_TIMEZONE_ID *(2022+)* | Returns the ID of the current time zone. | `SELECT CURRENT_TIMEZONE_ID();` |
| DATE_BUCKET *(2022+)* | Returns the start of a date bucket. | `SELECT DATE_BUCKET(week, 1, '2026-01-22');` |
| DATEADD | Adds an interval to a date. | `SELECT DATEADD(day, 7, '2026-01-22');` |
| DATEDIFF | Returns difference between two dates. | `SELECT DATEDIFF(day, '2026-01-01', '2026-01-22');` -- 21 |
| DATEDIFF_BIG | Like DATEDIFF but for large differences (bigint). | `SELECT DATEDIFF_BIG(second, '1900-01-01', GETDATE());` |
| DATEFROMPARTS | Constructs a date from parts. | `SELECT DATEFROMPARTS(2026, 1, 22);` |
| DATENAME | Returns string name of date part. | `SELECT DATENAME(month, '2026-01-22');` -- January |
| DATEPART | Returns integer value of date part. | `SELECT DATEPART(year, '2026-01-22');` -- 2026 |
| DATETIME2FROMPARTS | Constructs datetime2 from parts. | `SELECT DATETIME2FROMPARTS(2026, 1, 22, 11, 13, 0, 0, 0);` |
| DATETIMEFROMPARTS | Constructs datetime from parts. | `SELECT DATETIMEFROMPARTS(2026, 1, 22, 11, 13, 0, 0);` |
| DATETIMEOFFSETFROMPARTS | Constructs datetimeoffset from parts. | `SELECT DATETIMEOFFSETFROMPARTS(2026, 1, 22, 11, 13, 0, 0, 5, 30, 0);` |
| DAY | Returns day of month. | `SELECT DAY('2026-01-22');` -- 22 |
| EOMONTH | Returns last day of month. | `SELECT EOMONTH('2026-01-22');` -- 2026-01-31 |
| GETDATE | Returns current local date and time. | `SELECT GETDATE();` |
| GETUTCDATE | Returns current UTC date and time. | `SELECT GETUTCDATE();` |
| ISDATE | Checks if value is valid date. | `SELECT ISDATE('2026-01-22');` -- 1 |
| MONTH | Returns month. | `SELECT MONTH('2026-01-22');` -- 1 |
| SMALLDATETIMEFROMPARTS | Constructs smalldatetime from parts. | `SELECT SMALLDATETIMEFROMPARTS(2026, 1, 22, 11, 13);` |
| SWITCHOFFSET | Changes timezone offset. | `SELECT SWITCHOFFSET(SYSDATETIMEOFFSET(), '+05:30');` |
| SYSDATETIME | Returns system date and time (higher precision). | `SELECT SYSDATETIME();` |
| SYSDATETIMEOFFSET | Returns system date and time with offset. | `SELECT SYSDATETIMEOFFSET();` |
| SYSUTCDATETIME | Returns system UTC date and time. | `SELECT SYSUTCDATETIME();` |
| TIMEFROMPARTS | Constructs time from parts. | `SELECT TIMEFROMPARTS(11, 13, 0, 0, 0);` |
| TODATETIMEOFFSET | Converts to datetimeoffset. | `SELECT TODATETIMEOFFSET(GETDATE(), '+05:30');` |
| YEAR | Returns year. | `SELECT YEAR('2026-01-22');` -- 2026 |

#### 9. JSON Functions
These work with JSON data.

| Function | Description | Example Query |
|----------|-------------|---------------|
| ISJSON | Checks if string is valid JSON. | `SELECT ISJSON('{"name":"Grok"}');` -- 1 |
| JSON_MODIFY | Modifies a JSON string. | `SELECT JSON_MODIFY('{"name":"Grok"}', '$.name', 'xAI');` |
| JSON_PATH_EXISTS *(2022+)* | Checks if a JSON path exists. | `SELECT JSON_PATH_EXISTS('{"a":1}', '$.a');` -- 1 |
| JSON_QUERY | Extracts an object/array from JSON. | `SELECT JSON_QUERY('{"info":{"type":"AI"}}', '$.info');` |
| JSON_VALUE | Extracts a scalar value from JSON. | `SELECT JSON_VALUE('{"name":"Grok"}', '$.name');` -- Grok |

#### 10. Logical Functions
These perform conditional operations.



| Function | Description | Example Query |
|----------|-------------|---------------|
| CHOOSE | Returns item at specified index from list. | `SELECT CHOOSE(2, 'Red', 'Green', 'Blue');` -- Green |
| GREATEST *(2022+)* | Returns the greatest value from a list. | `SELECT GREATEST(10, 20, 5);` -- 20 |
| IIF | Returns one of two values based on condition. | `SELECT IIF(Salary > 50000, 'High', 'Low') FROM Employees;` |
| LEAST *(2022+)* | Returns the least value from a list. | `SELECT LEAST(10, 20, 5);` -- 5 |

#### 11. Mathematical Functions
These perform numeric calculations.



| Function | Description | Example Query |
|----------|-------------|---------------|
| ABS | Returns absolute value. | `SELECT ABS(-42);` -- 42 |
| ACOS | Returns arccosine. | `SELECT ACOS(0.5);` |
| ASIN | Returns arcsine. | `SELECT ASIN(0.5);` |
| ATAN | Returns arctangent. | `SELECT ATAN(1);` |
| ATAN2 | Returns arctangent of two values. | `SELECT ATAN2(1, 1);` |
| CEILING | Rounds up to nearest integer. | `SELECT CEILING(3.14);` -- 4 |
| COS | Returns cosine. | `SELECT COS(0);` -- 1 |
| COT | Returns cotangent. | `SELECT COT(1);` |
| DEGREES | Converts radians to degrees. | `SELECT DEGREES(PI()/2);` -- 90 |
| EXP | Returns e raised to a power. | `SELECT EXP(1);` -- ~2.718 |
| FLOOR | Rounds down to nearest integer. | `SELECT FLOOR(3.14);` -- 3 |
| LOG | Returns natural logarithm. | `SELECT LOG(EXP(1));` -- 1 |
| LOG10 | Returns base-10 logarithm. | `SELECT LOG10(100);` -- 2 |
| PI | Returns pi constant. | `SELECT PI();` -- ~3.14159 |
| POWER | Raises a number to a power. | `SELECT POWER(2, 3);` -- 8 |
| RADIANS | Converts degrees to radians. | `SELECT RADIANS(180);` -- ~3.14159 |
| RAND | Returns random float (0-1). | `SELECT RAND();` |
| ROUND | Rounds to specified precision. | `SELECT ROUND(3.14159, 2);` -- 3.14 |
| SIGN | Returns sign (-1, 0, 1). | `SELECT SIGN(-5);` -- -1 |
| SIN | Returns sine. | `SELECT SIN(PI()/2);` -- 1 |
| SQRT | Returns square root. | `SELECT SQRT(16);` -- 4 |
| SQUARE | Returns square of a number. | `SELECT SQUARE(4);` -- 16 |
| TAN | Returns tangent. | `SELECT TAN(0);` -- 0 |

#### 12. Metadata Functions
These return database object info.

| Function | Description | Example Query |
|----------|-------------|---------------|
| ASSEMBLYPROPERTY | Returns assembly property. | `SELECT ASSEMBLYPROPERTY('MyAssembly', 'VersionMajor');` |
| COL_LENGTH | Returns column length in bytes. | `SELECT COL_LENGTH('Employees', 'Name');` |
| COL_NAME | Returns column name from ID. | `SELECT COL_NAME(OBJECT_ID('Employees'), 1);` |
| COLUMNPROPERTY | Returns column property. | `SELECT COLUMNPROPERTY(OBJECT_ID('Employees'), 'Salary', 'Precision');` |
| DATABASE_PRINCIPAL_ID | Returns principal ID. | `SELECT DATABASE_PRINCIPAL_ID('dbo');` |
| DATABASEPROPERTYEX | Returns database property. | `SELECT DATABASEPROPERTYEX('AdventureWorks', 'Version');` |
| DB_ID | Returns database ID. | `SELECT DB_ID('master');` |
| DB_NAME | Returns database name from ID. | `SELECT DB_NAME(1);` -- master |
| FILE_ID | Returns file ID (deprecated). | `SELECT FILE_ID('1');` |
| FILE_IDEX | Returns file ID. | `SELECT FILE_IDEX('AdventureWorks_Data');` |
| FILE_NAME | Returns file name from ID. | `SELECT FILE_NAME(1);` |
| FILEGROUP_ID | Returns filegroup ID. | `SELECT FILEGROUP_ID('PRIMARY');` |
| FILEGROUP_NAME | Returns filegroup name from ID. | `SELECT FILEGROUP_NAME(1);` |
| FILEGROUPPROPERTY | Returns filegroup property. | `SELECT FILEGROUPPROPERTY('PRIMARY', 'IsDefault');` |
| FILEPROPERTY | Returns file property. | `SELECT FILEPROPERTY('AdventureWorks_Data', 'IsPrimaryFile');` |
| FILEPROPERTYEX | Returns extended file property. | `SELECT FILEPROPERTYEX('AdventureWorks_Data', 'Compression');` |
| FULLTEXTCATALOGPROPERTY | Returns full-text catalog property. | `SELECT FULLTEXTCATALOGPROPERTY('MyCatalog', 'ItemCount');` |
| FULLTEXTSERVICEPROPERTY | Returns full-text service property. | `SELECT FULLTEXTSERVICEPROPERTY('IsFulltextInstalled');` |
| INDEX_COL | Returns indexed column name (deprecated). | `SELECT INDEX_COL('Employees', 1, 1);` |
| INDEXKEY_PROPERTY | Returns index key property. | `SELECT INDEXKEY_PROPERTY(OBJECT_ID('Employees'), 1, 1, 'IsDescending');` |
| INDEXPROPERTY | Returns index property. | `SELECT INDEXPROPERTY(OBJECT_ID('Employees'), 'PK_Employees', 'IsUnique');` |
| OBJECT_DEFINITION | Returns object definition text. | `SELECT OBJECT_DEFINITION(OBJECT_ID('dbo.MyProc'));` |
| OBJECT_ID | Returns object ID. | `SELECT OBJECT_ID('dbo.Employees');` |
| OBJECT_NAME | Returns object name from ID. | `SELECT OBJECT_NAME(123456789);` |
| OBJECT_SCHEMA_NAME | Returns schema name of object. | `SELECT OBJECT_SCHEMA_NAME(OBJECT_ID('Employees'));` -- dbo |
| OBJECTPROPERTY | Returns object property. | `SELECT OBJECTPROPERTY(OBJECT_ID('dbo.MyProc'), 'IsProcedure');` |
| OBJECTPROPERTYEX | Returns extended object property. | `SELECT OBJECTPROPERTYEX(OBJECT_ID('dbo.MyView'), 'BaseType');` |
| ORIGINAL_DB_NAME | Returns original database name from connection. | `SELECT ORIGINAL_DB_NAME();` |
| PARSENAME | Parses object name parts. | `SELECT PARSENAME('dbo.Employees.ID', 2);` -- Employees |
| SCHEMA_ID | Returns schema ID. | `SELECT SCHEMA_ID('dbo');` |
| SCHEMA_NAME | Returns schema name from ID. | `SELECT SCHEMA_NAME(1);` |
| SCOPE_IDENTITY | Returns last identity value in scope. | `SELECT SCOPE_IDENTITY();` -- After INSERT |
| SERVERPROPERTY | Returns server property. | `SELECT SERVERPROPERTY('Edition');` |
| STATS_DATE | Returns statistics update date. | `SELECT STATS_DATE(OBJECT_ID('Employees'), 1);` |
| TYPE_ID | Returns data type ID. | `SELECT TYPE_ID('varchar');` |
| TYPE_NAME | Returns data type name from ID. | `SELECT TYPE_NAME(167);` -- varchar |
| TYPE_PROPERTY | Returns data type property. | `SELECT TYPE_PROPERTY('varchar', 'MaxLength');` |

#### 13. Ranking Functions
These assign ranks to rows.

| Function | Description | Example Query |
|----------|-------------|---------------|
| DENSE_RANK | Returns rank without gaps. | `SELECT DENSE_RANK() OVER (ORDER BY Salary DESC) FROM Employees;` |
| NTILE | Divides rows into groups. | `SELECT NTILE(4) OVER (ORDER BY Salary) FROM Employees;` |
| RANK | Returns rank with gaps for ties. | `SELECT RANK() OVER (ORDER BY Salary DESC) FROM Employees;` |
| ROW_NUMBER | Returns sequential row number. | `SELECT ROW_NUMBER() OVER (ORDER BY Name) FROM Employees;` |

#### 14. Rowset Functions
These return rowsets (table-valued).

| Function | Description | Example Query |
|----------|-------------|---------------|
| CONTAINSTABLE | Returns full-text query results with rank. | `SELECT * FROM CONTAINSTABLE(Products, Description, 'laptop');` |
| FREETEXTTABLE | Returns full-text natural language results with rank. | `SELECT * FROM FREETEXTTABLE(Products, Description, 'fast computer');` |
| OPENDATASOURCE | Provides ad-hoc connection to data source. | `SELECT * FROM OPENDATASOURCE('SQLNCLI', 'Data Source=RemoteServer;Integrated Security=SSPI').AdventureWorks.dbo.Products;` |
| OPENJSON | Parses JSON to rowset. | `SELECT * FROM OPENJSON('[{"name":"Grok"}]') WITH (name varchar(50));` |
| OPENQUERY | Executes pass-through query on linked server. | `SELECT * FROM OPENQUERY(RemoteServer, 'SELECT * FROM Products');` |
| OPENROWSET | Provides ad-hoc access to remote data. | `SELECT * FROM OPENROWSET('SQLNCLI', 'Server=Remote;Trusted_Connection=yes;', 'SELECT * FROM Products');` |
| OPENXML | Parses XML to rowset. | `DECLARE @xml xml = '<root><item id="1"/></root>'; SELECT * FROM OPENXML(@hdoc, '/root/item') WITH (id int);` |
| SEMANTICKEYPHRASETABLE | Returns key phrases from semantic search. | `SELECT * FROM SEMANTICKEYPHRASETABLE(Documents, Content);` |
| SEMANTICSIMILARITYDETAILSTABLE | Returns similarity details between documents. | `SELECT * FROM SEMANTICSIMILARITYDETAILSTABLE(Documents, Content, 1, Content, 2);` |
| SEMANTICSIMILARITYTABLE | Returns similar documents from semantic search. | `SELECT * FROM SEMANTICSIMILARITYTABLE(Documents, Content, 1);` |

#### 15. Security Functions
These return security-related info.

| Function | Description | Example Query |
|----------|-------------|---------------|
| CERTENCODED | Returns encoded certificate. | `SELECT CERTENCODED(CERT_ID('MyCert'));` |
| CERTPRIVATEKEY | Returns private key of certificate. | `SELECT CERTPRIVATEKEY(CERT_ID('MyCert'), 'password');` |
| CURRENT_USER | Returns current user name. | `SELECT CURRENT_USER;` |
| HAS_DBACCESS | Checks database access. | `SELECT HAS_DBACCESS('AdventureWorks');` -- 1/0 |
| HAS_PERMS_BY_NAME | Checks permission. | `SELECT HAS_PERMS_BY_NAME('dbo.Employees', 'OBJECT', 'SELECT');` |
| IS_MEMBER | Checks group membership. | `SELECT IS_MEMBER('db_owner');` |
| IS_ROLEMEMBER | Checks database role membership. | `SELECT IS_ROLEMEMBER('db_owner', 'user');` |
| IS_SRVROLEMEMBER | Checks server role membership. | `SELECT IS_SRVROLEMEMBER('sysadmin');` |
| LOGINPROPERTY | Returns login property. | `SELECT LOGINPROPERTY('sa', 'IsLocked');` |
| ORIGINAL_LOGIN | Returns original login name. | `SELECT ORIGINAL_LOGIN();` |
| PERMISSIONS | Returns permissions bitmap (deprecated). | `SELECT PERMISSIONS(OBJECT_ID('dbo.Employees'));` |
| PWDCOMPARE | Compares password hash. | `SELECT PWDCOMPARE('password', hash);` |
| PWDENCRYPT | Encrypts password (deprecated). | `SELECT PWDENCRYPT('password');` |
| SUSER_ID | Returns login ID. | `SELECT SUSER_ID('sa');` |
| SUSER_NAME | Returns login name from ID. | `SELECT SUSER_NAME(1);` |
| SUSER_SID | Returns login SID. | `SELECT SUSER_SID('sa');` |
| SUSER_SNAME | Returns login name from SID. | `SELECT SUSER_SNAME(0x01);` |
| SYSTEM_USER | Returns current system user. | `SELECT SYSTEM_USER;` |
| USER | Returns database user. | `SELECT USER;` |
| USER_ID | Returns user ID. | `SELECT USER_ID('dbo');` |
| USER_NAME | Returns user name from ID. | `SELECT USER_NAME(1);` |

#### 16. String Functions
These manipulate strings.





| Function | Description | Example Query |
|----------|-------------|---------------|
| ASCII | Returns ASCII code of first character. | `SELECT ASCII('A');` -- 65 |
| CHAR | Returns character from ASCII code. | `SELECT CHAR(65);` -- A |
| CHARINDEX | Returns position of substring. | `SELECT CHARINDEX('ro', 'Grok');` -- 2 |
| CONCAT | Concatenates strings (handles NULL). | `SELECT CONCAT('Gro', 'k');` -- Grok |
| CONCAT_WS | Concatenates with separator (skips NULL). | `SELECT CONCAT_WS(', ', 'Grok', NULL, 'xAI');` -- Grok, xAI |
| DATALENGTH | Returns length in bytes. | `SELECT DATALENGTH(N'Hello');` -- 10 (Unicode) |
| DIFFERENCE | Returns SOUNDEX difference (0-4). | `SELECT DIFFERENCE('Smith', 'Smyth');` -- 4 |
| FORMAT | Formats value with culture. | `SELECT FORMAT(123456.78, 'C', 'en-US');` -- $123,456.78 |
| LEFT | Returns left part of string. | `SELECT LEFT('Grok xAI', 4);` -- Grok |
| LEN | Returns length (excluding trailing spaces). | `SELECT LEN('Grok   ');` -- 4 |
| LOWER | Converts to lowercase. | `SELECT LOWER('GROK');` -- grok |
| LTRIM | Removes leading spaces. | `SELECT LTRIM('   Grok');` -- Grok |
| NCHAR | Returns Unicode character. | `SELECT NCHAR(65);` -- A |
| PATINDEX | Returns position of pattern. | `SELECT PATINDEX('%[0-9]%', 'Grok42');` -- 5 |
| QUOTENAME | Adds delimiters (e.g., []). | `SELECT QUOTENAME('table name', '[');` -- [table name] |
| REPLACE | Replaces substring. | `SELECT REPLACE('Grok AI', 'AI', 'xAI');` -- Grok xAI |
| REPLICATE | Repeats string n times. | `SELECT REPLICATE('0', 5);` -- 00000 |
| REVERSE | Reverses string. | `SELECT REVERSE('Grok');` -- korG |
| RIGHT | Returns right part of string. | `SELECT RIGHT('Grok xAI', 3);` -- xAI |
| RTRIM | Removes trailing spaces. | `SELECT RTRIM('Grok   ');` -- Grok |
| SOUNDEX | Returns phonetic code. | `SELECT SOUNDEX('Smith');` -- S530 |
| SPACE | Returns string of spaces. | `SELECT SPACE(5);` -- '     ' |
| STR | Converts number to string. | `SELECT STR(123.45, 6, 2);` -- '123.45' |
| STUFF | Inserts string into another. | `SELECT STUFF('Grok', 5, 0, ' xAI');` -- Grok xAI |
| SUBSTRING | Returns part of string. | `SELECT SUBSTRING('Grok xAI', 6, 3);` -- xAI |
| TRANSLATE | Replaces characters based on mapping. | `SELECT TRANSLATE('Grok[', '[]', '()');` -- Grok( |
| TRIM | Removes leading/trailing characters (2017+). | `SELECT TRIM('   Grok   ');` -- Grok |
| UNICODE | Returns Unicode code of first character. | `SELECT UNICODE(N'€');` -- 8364 |
| UPPER | Converts to uppercase. | `SELECT UPPER('grok');` -- GROK |

#### 17. System Functions
These return system-level info or perform operations.

| Function | Description | Example Query |
|----------|-------------|---------------|
| @@CONNECTIONS | Returns connections attempted since start. | `SELECT @@CONNECTIONS;` |
| @@CPU_BUSY | Returns CPU busy time in ticks. | `SELECT @@CPU_BUSY;` |
| @@ERROR | Returns error number of last statement. | `SELECT @@ERROR;` |
| @@IDENTITY | Returns last identity value inserted. | `SELECT @@IDENTITY;` |
| @@IDLE | Returns idle time in ticks. | `SELECT @@IDLE;` |
| @@IO_BUSY | Returns I/O busy time in ticks. | `SELECT @@IO_BUSY;` |
| @@LANGID | Returns language ID. | `SELECT @@LANGID;` |
| @@LANGUAGE | Returns language name. | `SELECT @@LANGUAGE;` |
| @@PACK_RECEIVED | Returns network packets received. | `SELECT @@PACK_RECEIVED;` |
| @@PACK_SENT | Returns network packets sent. | `SELECT @@PACK_SENT;` |
| @@PACKET_ERRORS | Returns network packet errors. | `SELECT @@PACKET_ERRORS;` |
| @@REMSERVER | Returns remote server name. | `SELECT @@REMSERVER;` |
| @@ROWCOUNT | Returns rows affected by last statement. | `SELECT @@ROWCOUNT;` |
| @@TIMETICKS | Returns microseconds per tick. | `SELECT @@TIMETICKS;` |
| @@TOTAL_ERRORS | Returns disk I/O errors. | `SELECT @@TOTAL_ERRORS;` |
| @@TOTAL_READ | Returns disk reads. | `SELECT @@TOTAL_READ;` |
| @@TOTAL_WRITE | Returns disk writes. | `SELECT @@TOTAL_WRITE;` |
| @@TRANCOUNT | Returns open transaction count. | `SELECT @@TRANCOUNT;` |
| APP_NAME | Returns application name. | `SELECT APP_NAME();` |
| APPLOCK_MODE | Returns lock mode on resource. | `SELECT APPLOCK_MODE('public', 'MyResource', 'Session');` |
| APPLOCK_TEST | Tests if lock can be granted. | `SELECT APPLOCK_TEST('public', 'MyResource', 'Exclusive', 'Session');` |
| BINARY_CHECKSUM | Returns binary checksum. | `SELECT BINARY_CHECKSUM('Grok');` |
| CHECKSUM | Returns checksum value. | `SELECT CHECKSUM(1, 2, 3);` |
| CHECKSUM_ARG | Returns checksum over arguments. | `SELECT CHECKSUM_ARG(1, 2, 3);` |
| COMPRESS | Compresses data using GZIP. | `SELECT COMPRESS('data');` |
| CONNECTIONPROPERTY | Returns connection property. | `SELECT CONNECTIONPROPERTY('net_transport');` |
| CONTEXT_INFO | Returns context info. | `SELECT CONTEXT_INFO();` |
| CURRENT_REQUEST_ID | Returns current request ID. | `SELECT CURRENT_REQUEST_ID();` |
| CURRENT_TRANSACTION_ID | Returns current transaction ID. | `SELECT CURRENT_TRANSACTION_ID();` |
| DATABASE_PRINCIPAL_ID | (See Metadata) | - |
| DECOMPRESS | Decompresses GZIP data. | `SELECT DECOMPRESS(compressed_data);` |
| ERROR_LINE | Returns error line number. | `SELECT ERROR_LINE();` |
| ERROR_MESSAGE | Returns error message. | `SELECT ERROR_MESSAGE();` |
| ERROR_NUMBER | Returns error number. | `SELECT ERROR_NUMBER();` |
| ERROR_PROCEDURE | Returns error procedure name. | `SELECT ERROR_PROCEDURE();` |
| ERROR_SEVERITY | Returns error severity. | `SELECT ERROR_SEVERITY();` |
| ERROR_STATE | Returns error state. | `SELECT ERROR_STATE();` |
| EVENTDATA | Returns event data (triggers). | `SELECT EVENTDATA();` |
| FORMATMESSAGE | Formats message like printf. | `SELECT FORMATMESSAGE('Hello %s', 'Grok');` |
| GENERATE_SERIES *(2022+)* | Generates a series of numbers. | `SELECT value FROM GENERATE_SERIES(1, 10);` |
| GET_FILESTREAM_TRANSACTION_CONTEXT | Returns FILESTREAM context. | `SELECT GET_FILESTREAM_TRANSACTION_CONTEXT();` |
| GETANSINULL | Returns ANSI NULL setting. | `SELECT GETANSINULL('database');` |
| HOST_ID | Returns workstation ID. | `SELECT HOST_ID();` |
| HOST_NAME | Returns workstation name. | `SELECT HOST_NAME();` |
| ISNULL | Replaces NULL with value. | `SELECT ISNULL(ManagerID, 0) FROM Employees;` |
| ISNUMERIC | Checks if value is numeric. | `SELECT ISNUMERIC('123');` -- 1 |
| MIN_ACTIVE_ROWVERSION | Returns minimum active rowversion. | `SELECT MIN_ACTIVE_ROWVERSION();` |
| NEWID | Generates new GUID. | `SELECT NEWID();` |
| NEWSEQUENTIALID | Generates sequential GUID. | `SELECT NEWSEQUENTIALID();` |
| NULLIF | Returns NULL if values equal. | `SELECT NULLIF(Price, 0);` |
| ROWCOUNT_BIG | Returns @@ROWCOUNT as bigint. | `SELECT ROWCOUNT_BIG();` |
| SESSION_CONTEXT | Returns session context value. | `SELECT SESSION_CONTEXT(N'key');` |
| SESSION_ID | Returns session ID. | `SELECT SESSION_ID();` |
| XACT_STATE | Returns transaction state. | `SELECT XACT_STATE();` |

#### 18. System Statistical Functions
These return server statistics.

| Function | Description | Example Query |
|----------|-------------|---------------|
| @@CONNECTIONS | (See System) | - |
| @@CPU_BUSY | (See System) | - |
| @@IDLE | (See System) | - |
| @@IO_BUSY | (See System) | - |
| @@PACK_RECEIVED | (See System) | - |
| @@PACK_SENT | (See System) | - |
| @@PACKET_ERRORS | (See System) | - |
| @@TIMETICKS | (See System) | - |
| @@TOTAL_ERRORS | (See System) | - |
| @@TOTAL_READ | (See System) | - |
| @@TOTAL_WRITE | (See System) | - |

#### 19. Text and Image Functions (Deprecated)
Avoid these; use varchar(max)/varbinary(max) instead.

| Function | Description | Example Query |
|----------|-------------|---------------|
| PATINDEX | (See String) | - |
| TEXTPTR | Returns text pointer. | `SELECT TEXTPTR(text_column) FROM OldTable;` |
| TEXTVALID | Checks if text pointer is valid. | `SELECT TEXTVALID('OldTable.text_column', textptr);` |

This covers all major built-in functions. For user-defined functions, use CREATE FUNCTION. If you need more details on a specific category or function, or examples in a real database context, let me know!


**STUFF** is **not** a reserved keyword in SQL Server T-SQL.

It is a **built-in string function** (like `SUBSTRING`, `REPLACE`, `CONCAT`, `LEFT`, `LEN`, etc.). Functions are **not** reserved keywords — you can use them freely without brackets, and they don't conflict with identifiers unless you deliberately name something the same (which is allowed but confusing).

### STUFF Function Details + Examples

**Purpose**  
Inserts one string into another string. It can also **delete/replace** a portion of the original string at a specified position.

**Syntax**  
```sql
STUFF ( character_expression , start , length , replace_with_expression )
```

- `character_expression`: The original string (can be varchar, nvarchar, text, etc.)
- `start`: 1-based position to begin the operation (1 = first character)
- `length`: Number of characters to delete from the original string (0 = just insert, no delete)
- `replace_with_expression`: The string to insert (can be empty `''` to just delete)

**Common Use Cases**

1. **Simple replace/insert**  
   ```sql
   SELECT STUFF('SQL Server', 5, 6, 'Azure');  
   -- Result: SQL Azure
   -- Deleted "Server" (positions 5-10), inserted "Azure"
   ```

2. **Delete characters only** (length > 0, replace = '')  
   ```sql
   SELECT STUFF('Hello World', 7, 6, '');  
   -- Result: Hello 
   -- Removed "World" starting at position 7
   ```

3. **Classic trick: Comma-separated list without leading comma** (pre-STRING_AGG era or when you need custom control)  
   ```sql
   SELECT 
       Department,
       Employees = STUFF((
           SELECT ', ' + Name
           FROM Employees e2
           WHERE e2.Department = e1.Department
           FOR XML PATH(''), TYPE).value('.', 'nvarchar(max)'), 
       1, 2, '')   -- Remove first ', '
   FROM Employees e1
   GROUP BY Department;
   ```
   → Output like:  
   IT: Priya, Raj, Mohan  
   Sales: Anita, Kumar

4. **Mask sensitive data** (e.g., phone numbers)  
   ```sql
   SELECT STUFF('9876543210', 1, 6, 'XXXXXX');  
   -- Result: XXXXXX3210
   ```

5. **Insert without deleting** (length = 0)  
   ```sql
   SELECT STUFF('20260122', 5, 0, '-');  
   -- Result: 2026-0122
   ```

### Comparison with Similar Functions (often confused as "keywords")

| Function       | Introduced | Purpose                              | Ordered? | Example Output (from list 'A','B','C') |
|----------------|------------|--------------------------------------|----------|----------------------------------------|
| **STUFF + FOR XML PATH** | SQL 2005+ | Manual concat + remove delimiter    | Yes (via ORDER BY in subquery) | A, B, C |
| **STRING_AGG** | SQL 2017+ | Built-in grouped concatenation      | Yes (WITHIN GROUP) | A,B,C (separator customizable) |
| **CONCAT**     | SQL 2012+ | Concat 2+ strings (handles NULL)    | N/A      | ABC (no separator) |
| **CONCAT_WS**  | SQL 2017+ | Concat with separator, skips NULL   | N/A      | A,B,C |

**STRING_AGG** (SQL 2017+) largely replaced the old `STUFF + FOR XML PATH` pattern because it's cleaner, performs better in many cases, and supports `WITHIN GROUP (ORDER BY ...)`.

Example with STRING_AGG:
```sql
SELECT 
    Department,
    Employees = STRING_AGG(Name, ', ') 
                WITHIN GROUP (ORDER BY Name)
FROM Employees
GROUP BY Department;
```

**Bottom line**  
- Reserved keywords = words like SELECT, FROM, WHERE, MERGE, OVER, etc. — syntactic elements.
- Functions like STUFF, STRING_AGG, CONCAT = built-in callable items — **not** reserved.
- You can name a column `[STUFF]` or a variable `@stuff` without issues (though bad practice for readability).

If you're asking about "stuff" because of some specific error, code snippet, or another function (like "stuff" in another language/tool), share more context and I can help further! 😊

<!-- examples:start -->
## More examples & practice

The note is a catalog with one-line examples. These examples combine functions the way real queries do, with sample data and results: window frames, date helpers, string cleaning, safe conversion, ROLLUP with GROUPING, JSON editing and hashing.

### Example 1 — FIRST_VALUE and the LAST_VALUE frame trap
The note's tip says LAST_VALUE needs an explicit frame. Here is the difference on real rows. Sample schema used in this note: `Departments(DeptId, DeptName)` and `Employees(EmpId, Name, DeptId, Salary, HireDate)`.
```sql
CREATE TABLE Departments (DeptId int PRIMARY KEY, DeptName varchar(50));
CREATE TABLE Employees (EmpId int PRIMARY KEY, Name varchar(50), DeptId int, Salary decimal(10,2), HireDate date);
INSERT INTO Departments VALUES (1,'IT'), (2,'HR'), (3,'Finance');
INSERT INTO Employees VALUES
(1,'Raj',1,90000,'2018-03-01'), (2,'Kumar',1,65000,'2020-06-15'),
(3,'Anita',2,55000,'2019-01-10'), (4,'Priya',3,70000,'2021-09-23'),
(5,'Vikram',1,60000,'2022-02-14');

SELECT Name, Salary,
       FIRST_VALUE(Name) OVER (ORDER BY Salary DESC)                      AS TopPaid,
       LAST_VALUE(Name)  OVER (ORDER BY Salary DESC)                      AS LastDefaultFrame,
       LAST_VALUE(Name)  OVER (ORDER BY Salary DESC
            ROWS BETWEEN UNBOUNDED PRECEDING AND UNBOUNDED FOLLOWING)    AS LowestPaid
FROM Employees
WHERE DeptId = 1;
```
| Name | Salary | TopPaid | LastDefaultFrame | LowestPaid |
|---|---|---|---|---|
| Raj | 90000.00 | Raj | Raj | Vikram |
| Kumar | 65000.00 | Raj | Kumar | Vikram |
| Vikram | 60000.00 | Raj | Vikram | Vikram |

**Why it matters:** the default frame stops at the current row, so `LAST_VALUE` just echoes the current row. Spell out the frame to see the real last row.

### Example 2 — Date functions for a monthly report header
Typical report needs: first and last day of the month, week start, ISO week number, days left. A fixed date makes the output predictable (2026-03-15 is a Sunday).
```sql
DECLARE @d date = '2026-03-15';

SELECT EOMONTH(@d)                                  AS MonthEnd,
       DATEADD(DAY, 1, EOMONTH(@d, -1))             AS MonthStart,
       DATEFROMPARTS(YEAR(@d), 1, 1)                AS YearStart,
       DATEDIFF(DAY, @d, EOMONTH(@d))               AS DaysLeftInMonth,
       DATENAME(WEEKDAY, @d)                        AS DayName,
       DATEPART(ISO_WEEK, @d)                       AS IsoWeek,
       DATE_BUCKET(WEEK, 1, @d)                     AS WeekStartMonday;   -- SQL Server 2022+
```
| MonthEnd | MonthStart | YearStart | DaysLeftInMonth | DayName | IsoWeek | WeekStartMonday |
|---|---|---|---|---|---|---|
| 2026-03-31 | 2026-03-01 | 2026-01-01 | 16 | Sunday | 11 | 2026-03-09 |

> [!TIP]
> `EOMONTH(date, -1)` plus one day is the safest "first day of month" for older versions. `DATENAME` follows the session language, so it may return another language.

**Why it matters:** these functions replace error-prone string tricks and handle leap years and month lengths for you.

### Example 3 — String functions to clean and mask data
Clean messy phone numbers, mask emails for a support screen and split a tag list.
```sql
-- 1. Normalise phone numbers: TRANSLATE swaps characters one-to-one (same length lists)
SELECT raw,
       REPLACE(TRANSLATE(TRIM(raw), '()-.', '    '), ' ', '') AS Digits
FROM (VALUES ('(987) 654-3210'), ('987.654.3210'), (' 987-654-3210 ')) AS t(raw);

-- 2. Mask the local part of an email with STUFF + REPLICATE
SELECT Email,
       STUFF(Email, 2, CHARINDEX('@', Email) - 2, REPLICATE('*', CHARINDEX('@', Email) - 2)) AS Masked
FROM (VALUES ('raj@co.com'), ('kumar@co.com')) AS t(Email);

-- 3. Split a list (ordinal needs SQL Server 2022 and compatibility level 160)
SELECT value AS Tag, ordinal
FROM STRING_SPLIT('sql,azure,dotnet', ',', 1);
```
| raw | Digits |
|---|---|
| (987) 654-3210 | 9876543210 |
| 987.654.3210 | 9876543210 |
|  987-654-3210  | 9876543210 |

| Email | Masked |
|---|---|
| raj@co.com | r**@co.com |
| kumar@co.com | k****@co.com |

| Tag | ordinal |
|---|---|
| sql | 1 |
| azure | 2 |
| dotnet | 3 |

**Why it matters:** TRANSLATE removes several different characters in one call, where nested REPLACE calls get long. Without `enable_ordinal`, STRING_SPLIT does not guarantee order.

### Example 4 — TRY_CAST and TRY_CONVERT to find dirty rows
Importing text into numbers and dates fails the whole statement with CAST. The TRY versions return NULL, so you can list the bad rows.
```sql
CREATE TABLE Staging (Id int, AmountText varchar(20), DateText varchar(20));
INSERT INTO Staging VALUES
(1,'120.50','2026-03-15'), (2,'abc','2026-03-16'), (3,'1,200','2026-02-30'),
(4,NULL,'2026-03-17'),     (5,'99','2026-03-18');

SELECT Id, AmountText, DateText,
       TRY_CAST(AmountText AS decimal(10,2)) AS Amount,
       TRY_CONVERT(date, DateText, 23)       AS IsoDate      -- style 23 = yyyy-mm-dd
FROM Staging
ORDER BY Id;

-- Rows with an amount text that failed to convert
SELECT Id, AmountText FROM Staging
WHERE AmountText IS NOT NULL AND TRY_CAST(AmountText AS decimal(10,2)) IS NULL;

-- Non-ISO text needs a style number (103 = dd/mm/yyyy)
SELECT TRY_CONVERT(date, '15/03/2026', 103) AS WithStyle;   -- 2026-03-15
```
| Id | AmountText | DateText | Amount | IsoDate |
|---|---|---|---|---|
| 1 | 120.50 | 2026-03-15 | 120.50 | 2026-03-15 |
| 2 | abc | 2026-03-16 | NULL | 2026-03-16 |
| 3 | 1,200 | 2026-02-30 | NULL | NULL |
| 4 | NULL | 2026-03-17 | NULL | 2026-03-17 |
| 5 | 99 | 2026-03-18 | 99.00 | 2026-03-18 |

The second query returns Ids 2 and 3.
**Why it matters:** `2026-02-30` and `1,200` are rejected without an error, so one bad row does not kill a 1 million row load. Always give a style number when parsing non-ISO dates.

### Example 5 — ROLLUP, GROUPING and IIF for subtotals
GROUPING tells a real NULL from a subtotal NULL, so the total row can have a proper label.
```sql
SELECT IIF(GROUPING(d.DeptName) = 1, 'All departments', d.DeptName) AS Department,
       COUNT(*)      AS Headcount,
       SUM(e.Salary) AS Payroll
FROM Employees e
JOIN Departments d ON d.DeptId = e.DeptId
GROUP BY ROLLUP (d.DeptName)
ORDER BY GROUPING(d.DeptName), d.DeptName;
```
| Department | Headcount | Payroll |
|---|---|---|
| Finance | 1 | 70000.00 |
| HR | 1 | 55000.00 |
| IT | 3 | 215000.00 |
| All departments | 5 | 340000.00 |

**Why it matters:** one query returns the detail rows and the grand total, and the ORDER BY on GROUPING keeps the total at the bottom.

### Example 6 — Edit JSON with JSON_MODIFY and read it back
The note lists the JSON functions. This chains them on one document.
```sql
DECLARE @j nvarchar(max) = N'{"name":"Asha","address":{"city":"Pune"},"tags":["sql","azure"]}';

SET @j = JSON_MODIFY(@j, '$.address.city', 'Mumbai');     -- change a value
SET @j = JSON_MODIFY(@j, 'append $.tags', 'dotnet');      -- add to an array
SET @j = JSON_MODIFY(@j, '$.active', CAST(1 AS bit));     -- add a new property

SELECT JSON_VALUE(@j, '$.address.city')  AS City,         -- scalar
       JSON_VALUE(@j, '$.tags')          AS TagsViaValue, -- NULL: it is an array
       JSON_QUERY(@j, '$.tags')          AS Tags,         -- object or array
       JSON_PATH_EXISTS(@j, '$.active')  AS HasActive,    -- SQL Server 2022+
       ISJSON(@j)                        AS IsValid;
```
| City | TagsViaValue | Tags | HasActive | IsValid |
|---|---|---|---|---|
| Mumbai | NULL | ["sql","azure","dotnet"] | 1 | 1 |

**Why it matters:** `JSON_VALUE` returns scalars only. Use `JSON_QUERY` for arrays and objects, or you get NULL and no error.

### Practice
1. Return the last day of the previous month, and the first day of the current month.
   **Answer:** `SELECT EOMONTH(GETDATE(), -1), DATEFROMPARTS(YEAR(GETDATE()), MONTH(GETDATE()), 1);`
2. Show EmpId as a 6-digit code with leading zeros (1 becomes 000001).
   **Answer:** `SELECT RIGHT(REPLICATE('0', 6) + CAST(EmpId AS varchar(6)), 6) FROM Employees;` or `FORMAT(EmpId, '000000')` (FORMAT is slower on big tables).
3. Join first name, middle name and last name with a space, skipping a NULL middle name.
   **Answer:** `SELECT CONCAT_WS(' ', FirstName, MiddleName, LastName) FROM People;` CONCAT_WS skips NULL values, so there are no double spaces.
<!-- examples:end -->
