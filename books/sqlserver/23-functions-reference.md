<!-- part: Query reference & cookbook -->
# T-SQL Functions Reference

> A table-driven reference for string, date/time, math, conversion, logical, NULL-handling and system functions, each with a sample and its result.

Tags: **[2017]**, **[2022]** and **[2025]** mark the version that introduced the feature. Anything untagged works on SQL Server 2016 and later. **[Azure]** means available in Azure SQL Database and Managed Instance, often earlier than the boxed product. Results are shown in `-- comments` or small tables so you can check your own run.

```mermaid
flowchart LR
    A["Input value"] --> B{"Type?"}
    B -->|"text"| C["String functions"]
    B -->|"date or time"| D["Date functions"]
    B -->|"number"| E["Math functions"]
    B -->|"wrong type"| F["CAST / CONVERT / TRY_CAST"]
    B -->|"maybe NULL"| G["ISNULL / COALESCE / NULLIF"]
    C --> H["Result"]
    D --> H
    E --> H
    F --> H
    G --> H
```

## String functions

| Function | Purpose | Example | Result |
|---|---|---|---|
| `LEN(s)` | Characters, trailing spaces ignored | `LEN('abc  ')` | 3 |
| `DATALENGTH(s)` | Bytes, trailing spaces counted | `DATALENGTH(N'abc')` | 6 |
| `LEFT(s,n)` / `RIGHT(s,n)` | Leading / trailing characters | `LEFT('Reporting',6)` | Report |
| `SUBSTRING(s,start,len)` | Slice, 1-based | `SUBSTRING('Reporting',3,4)` | port |
| `CHARINDEX(find,s[,start])` | Position or 0 | `CHARINDEX('@','a@b.com')` | 2 |
| `PATINDEX('%pat%',s)` | Position by wildcard pattern | `PATINDEX('%[0-9]%','ab7c')` | 3 |
| `REPLACE(s,old,new)` | Replace all occurrences | `REPLACE('a-b-c','-','')` | abc |
| `TRANSLATE(s,from,to)` **[2017]** | Per-character mapping | `TRANSLATE('2*[3+4]','[]','()')` | 2*(3+4) |
| `STUFF(s,start,len,new)` | Delete and insert | `STUFF('abcdef',2,3,'X')` | aXef |
| `UPPER` / `LOWER` | Case | `UPPER('sql')` | SQL |
| `LTRIM` / `RTRIM` | Remove spaces | `LTRIM('  x')` | x |
| `TRIM([chars FROM] s)` **[2017]** | Both sides, optional characters | `TRIM('#' FROM '##x##')` | x |
| `REVERSE(s)` | Reverse | `REVERSE('abc')` | cba |
| `REPLICATE(s,n)` | Repeat | `REPLICATE('ab',3)` | ababab |
| `SPACE(n)` | n spaces | `'a'+SPACE(2)+'b'` | a  b |
| `CONCAT(a,b,...)` | NULL-safe concat | `CONCAT('a',NULL,'b')` | ab |
| `CONCAT_WS(sep,...)` **[2017]** | Separator, skips NULLs | `CONCAT_WS('-','a',NULL,'b')` | a-b |
| `FORMAT(v,fmt[,culture])` | .NET formatting (slow) | `FORMAT(1234.5,'N2','en-US')` | 1,234.50 |
| `STR(n,len,dec)` | Number to padded text | `STR(3.14159,8,2)` | `    3.14` |
| `ASCII` / `CHAR` | Code points (0-255) | `ASCII('A')`, `CHAR(66)` | 65, B |
| `UNICODE` / `NCHAR` | Unicode code points | `NCHAR(9731)` | snowman |
| `SOUNDEX` / `DIFFERENCE` | Phonetic match | `SOUNDEX('Smith')` | S530 |
| `QUOTENAME(s[,q])` | Delimit identifier | `QUOTENAME('Order Lines')` | [Order Lines] |
| `STRING_ESCAPE(s,'json')` | Escape text | `STRING_ESCAPE('a"b','json')` | a\\"b |
| `COMPRESS` / `DECOMPRESS` | GZIP to varbinary | `COMPRESS(N'text')` | binary |

### Common string recipes

```sql
-- Split an email
SELECT Email,
       LEFT(Email, CHARINDEX('@', Email) - 1)      AS UserName,
       SUBSTRING(Email, CHARINDEX('@', Email) + 1, 200) AS Domain
FROM   Sales.Customers WHERE Email IS NOT NULL;
```

| Email | UserName | Domain |
|---|---|---|
| buy@contoso.com | buy | contoso.com |
| po@fabrikam.com | po | fabrikam.com |

```sql
-- Count occurrences of a substring
SELECT (LEN(s) - LEN(REPLACE(s, ',', ''))) AS Commas FROM (VALUES ('a,b,c,d')) v(s);   -- 3

-- Pad with zeros to width 6
SELECT RIGHT(REPLICATE('0', 6) + CAST(42 AS varchar(6)), 6);          -- 000042
SELECT FORMAT(42, '000000');                                          -- 000042 (slower)

-- Title-case-ish: first letter upper, rest lower
SELECT UPPER(LEFT(Name,1)) + LOWER(SUBSTRING(Name,2,100)) FROM Sales.Customers;

-- Remove non-digit characters from a phone number
SELECT TRANSLATE('(555) 010-1234', '() -', '    ') AS step1;          -- spaces, then REPLACE them
SELECT REPLACE(TRANSLATE('(555) 010-1234', '() -', '####'), '#', '') AS Digits;   -- 5550101234

-- Trailing-space gotcha
SELECT IIF('abc' = 'abc   ', 'equal', 'different');                   -- equal (ANSI padding)
SELECT IIF(LEN('abc') = LEN('abc   '), 'same LEN', 'diff');           -- same LEN
```

`LEN` ignores trailing spaces but counts leading ones. For `nvarchar` the byte count from `DATALENGTH` is twice `LEN`.

The `+` operator returns NULL if any operand is NULL. `CONCAT` treats NULL as empty and always returns a string, and `CONCAT_WS` skips NULLs entirely, so no stray separators appear.

### STRING_SPLIT with ordinal

```sql
SELECT value, ordinal
FROM   STRING_SPLIT('red,green,blue', ',', 1)       -- third argument enable_ordinal [2022] [Azure]
ORDER BY ordinal;
```

| value | ordinal |
|---|---|
| red | 1 |
| green | 2 |
| blue | 3 |

Before 2022 `STRING_SPLIT` gave no order guarantee at all. A portable fallback is `OPENJSON`:

```sql
SELECT [key] + 1 AS ordinal, value
FROM   OPENJSON('["' + REPLACE('red,green,blue', ',', '","') + '"]');
```

`STRING_SPLIT` is the right tool for passing a list parameter: `WHERE ProductId IN (SELECT CAST(value AS int) FROM STRING_SPLIT(@ids, ','))`. For anything with structure prefer a table-valued parameter or JSON.

### Regular expressions [2025] [Azure]

SQL Server 2025 (compatibility level 170) and Azure SQL add native regex based on RE2.

```sql
-- Is it a valid-looking email?
SELECT Name, Email
FROM   Sales.Customers
WHERE  REGEXP_LIKE(Email, '^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$');

SELECT REGEXP_REPLACE('Call 555-0101 or 555-0103', '\d{3}-\d{4}', '###-####');
-- Call ###-#### or ###-####

SELECT REGEXP_SUBSTR('order=A-1042;ship=B-77', '[A-Z]-\d+', 1, 2);    -- B-77 (second match)
SELECT REGEXP_INSTR('abc123', '\d');                                    -- 4
SELECT REGEXP_COUNT('a1b22c333', '\d+');                                -- 3

SELECT * FROM REGEXP_MATCHES('a1b22c333', '\d+');                       -- one row per match
SELECT * FROM REGEXP_SPLIT_TO_TABLE('a1b22c333', '\d+');                -- split by pattern
```

| Function | Returns |
|---|---|
| `REGEXP_LIKE(s, pattern [, flags])` | Boolean predicate for WHERE or CHECK |
| `REGEXP_REPLACE(s, pattern [, repl [, start [, occurrence [, flags]]]])` | Modified string |
| `REGEXP_SUBSTR(...)` | The nth match |
| `REGEXP_INSTR(...)` | Position of a match |
| `REGEXP_COUNT(...)` | Number of matches |
| `REGEXP_MATCHES(...)` / `REGEXP_SPLIT_TO_TABLE(...)` | Table-valued |

Flags: `i` case-insensitive, `c` case-sensitive, `m` multi-line, `s` dot matches newline. On earlier versions fall back to `LIKE`, `PATINDEX` character classes (`[0-9]`, `[^a-z]`), or a CLR function. Also new in 2025: the `||` string concatenation operator, `'a' || 'b'`.

## Date and time functions

### Current time

| Function | Type | Precision | Notes |
|---|---|---|---|
| `GETDATE()` | datetime | ~3 ms | Local server time |
| `SYSDATETIME()` | datetime2(7) | 100 ns | Local server time, preferred |
| `GETUTCDATE()` | datetime | ~3 ms | UTC |
| `SYSUTCDATETIME()` | datetime2(7) | 100 ns | UTC, preferred for storage |
| `SYSDATETIMEOFFSET()` | datetimeoffset(7) | 100 ns | Includes offset |
| `CURRENT_TIMESTAMP` | datetime | ~3 ms | ANSI alias for GETDATE |
| `CURRENT_DATE` **[2025]** | date | day | ANSI date, no time part |

Azure SQL Database runs on UTC, so `GETDATE()` equals `GETUTCDATE()` there. Convert explicitly with `AT TIME ZONE` instead of relying on the server clock.

### Parts and arithmetic

```sql
DECLARE @d datetime2 = '2026-03-15T14:30:45.1234567';

SELECT YEAR(@d) AS y, MONTH(@d) AS m, DAY(@d) AS d,                   -- 2026, 3, 15
       DATEPART(HOUR, @d) AS h, DATEPART(WEEKDAY, @d) AS wd,           -- 14, 1 (Sunday, default DATEFIRST 7)
       DATEPART(ISO_WEEK, @d) AS isowk, DATEPART(QUARTER, @d) AS q,    -- 11, 1
       DATENAME(MONTH, @d) AS monthName, DATENAME(WEEKDAY, @d) AS dayName;  -- March, Sunday

SELECT DATEADD(MONTH, 1, '2026-01-31');                                -- 2026-02-28 (clamped)
SELECT DATEADD(DAY, -30, CAST(GETDATE() AS date));
SELECT DATEDIFF(DAY, '2026-01-01', '2026-03-15');                      -- 73
SELECT DATEDIFF(YEAR, '2025-12-31', '2026-01-01');                     -- 1 (counts boundaries crossed!)
SELECT DATEDIFF_BIG(MILLISECOND, '2000-01-01', '2026-01-01');          -- bigint, no overflow
```

`DATEDIFF` counts **boundaries crossed**, not elapsed time: one day apart across New Year gives a year difference of 1. For an exact age, compare and adjust:

```sql
SELECT Name, HireDate,
       DATEDIFF(YEAR, HireDate, '2026-03-15')
       - CASE WHEN DATEADD(YEAR, DATEDIFF(YEAR, HireDate, '2026-03-15'), HireDate) > '2026-03-15' THEN 1 ELSE 0 END AS Years
FROM   Sales.Employees WHERE EmployeeId IN (4, 9);
```

| Name | HireDate | Years |
|---|---|---|
| Dan Okoye | 2018-02-20 | 8 |
| Ivy Chen | 2023-04-03 | 2 |

`DATEDIFF` returns `int`; asking for seconds across more than 68 years overflows and needs `DATEDIFF_BIG`.

### Truncating and bucketing

```sql
SELECT EOMONTH('2026-02-10');                    -- 2026-02-28
SELECT EOMONTH('2026-02-10', 1);                 -- 2026-03-31 (one month later)

-- First day of month: classic trick, any version
SELECT DATEADD(MONTH, DATEDIFF(MONTH, 0, '2026-03-15'), 0);        -- 2026-03-01
-- DATETRUNC [2022] [Azure]
SELECT DATETRUNC(MONTH, CAST('2026-03-15T14:30' AS datetime2));    -- 2026-03-01 00:00:00
SELECT DATETRUNC(WEEK,  CAST('2026-03-15' AS date));               -- 2026-03-15 (a Sunday; week start follows DATEFIRST, default 7 = Sunday)
SELECT DATETRUNC(QUARTER, SYSDATETIME());

-- DATE_BUCKET [2022] [Azure]: align to arbitrary-width buckets
SELECT DATE_BUCKET(DAY, 14, CAST('2026-03-15' AS date), CAST('2026-01-01' AS date));   -- 14-day sprints from Jan 1: 2026-03-12
SELECT DATE_BUCKET(MINUTE, 15, CAST('2026-03-15T14:37' AS datetime2));                -- 14:30
```

`DATETRUNC` replaces the old `DATEADD/DATEDIFF` idiom and is sargable only as a predicate on the column side, not as a function applied to the column. `DATE_BUCKET` is excellent for time-series group-by: `GROUP BY DATE_BUCKET(HOUR, 6, ts)`.

### Building and validating

```sql
SELECT DATEFROMPARTS(2026, 3, 15);                         -- 2026-03-15
SELECT DATETIME2FROMPARTS(2026,3,15,14,30,0,0,0);
SELECT TIMEFROMPARTS(14, 30, 0, 0, 0);
SELECT ISDATE('2026-02-30');                               -- 0
SELECT TRY_CONVERT(date, '2026-02-30');                    -- NULL
SELECT DATEFROMPARTS(2026, 2, 30);                         -- error: not a valid date
```

### Time zones

```sql
-- Interpret a stored UTC value as Pacific time
SELECT CAST('2026-07-01T16:00:00' AS datetime2)
       AT TIME ZONE 'UTC'
       AT TIME ZONE 'Pacific Standard Time' AS PacificTime;    -- 2026-07-01 09:00:00 -07:00

SELECT SWITCHOFFSET(SYSDATETIMEOFFSET(), '+05:30');            -- same instant, new offset
SELECT TODATETIMEOFFSET('2026-07-01T09:00', '-07:00');         -- attach an offset
SELECT name, current_utc_offset, is_currently_dst FROM sys.time_zone_info WHERE name LIKE 'Central%';
```

The first `AT TIME ZONE` labels a value that has no offset; applied to a `datetimeoffset` it converts. Daylight saving rules come from the Windows registry, so use Windows zone names, not IANA ones. Queries that filter on `col AT TIME ZONE ...` cannot seek on an index of `col`.

### Date functions cheat sheet for reports

```sql
-- Last 7 full days, sargable
SELECT * FROM Sales.Orders
WHERE  OrderDate >= DATEADD(DAY, -7, CAST(SYSDATETIME() AS date))
  AND  OrderDate <  CAST(SYSDATETIME() AS date);

-- Whole month, regardless of data type (half-open interval)
SELECT * FROM Sales.Orders WHERE OrderDate >= '2026-03-01' AND OrderDate < '2026-04-01';

-- Not sargable: function on the column
SELECT * FROM Sales.Orders WHERE YEAR(OrderDate) = 2026 AND MONTH(OrderDate) = 3;
```

**How it flows — sargable versus non-sargable date filters**

```mermaid
flowchart TD
  A["Report needs March 2026 orders"]:::input --> B{"How is the filter written?"}:::logic
  B -->|YEAR and MONTH on column| C["Function applied to every row<br/>value computed before compare"]:::warn
  C --> D["Index scan<br/>reads all rows"]:::warn
  B -->|half-open range on column| E["OrderDate >= '2026-03-01'<br/>AND OrderDate < '2026-04-01'"]:::step
  E --> F["Seek to first key<br/>read range, stop at end"]:::data
  F --> G["Fast and correct<br/>for date, datetime, datetime2"]:::output
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
Keep the column bare and move the logic to the constants. The optimizer can then seek straight to the range instead of evaluating a function per row.

Use half-open ranges (`>= start AND < next`) rather than `BETWEEN`, which breaks on `datetime` values with times near midnight. Prefer ISO strings `'yyyyMMdd'` or `'yyyy-MM-ddTHH:mm:ss'` for literals; `'2026-03-04'` into a `datetime` column can be read as year-day-month under some language settings.

## Math functions

| Function | Example | Result |
|---|---|---|
| `ABS(n)` | `ABS(-4.2)` | 4.2 |
| `CEILING(n)` / `FLOOR(n)` | `CEILING(4.1)`, `FLOOR(-4.1)` | 5, -5 |
| `ROUND(n,len[,func])` | `ROUND(748.58,-2)` | 700.00 |
| `ROUND(n,len,1)` | `ROUND(7.98,1,1)` truncates | 7.9 |
| `POWER(n,p)` / `SQRT(n)` / `SQUARE(n)` | `POWER(2,10)` | 1024 |
| `EXP` / `LOG(n[,base])` / `LOG10` | `LOG(8,2)` | 3 |
| `SIGN(n)` | `SIGN(-9)` | -1 |
| `PI()` | `PI()` | 3.14159265358979 |
| `RAND([seed])` | `RAND(42)` | repeatable float |
| `n % m` | `17 % 5` | 2 |
| `SIN`, `COS`, `ATAN2`, `DEGREES`, `RADIANS` | trigonometry | |
| `CRYPT_GEN_RANDOM(n)` | n random bytes | cryptographic |

```sql
SELECT 7 / 2 AS IntDiv, 7 / 2.0 AS DecDiv, 7 % 2 AS Rem;       -- 3, 3.500000, 1
SELECT CAST(10 AS decimal(10,2)) / 3;                           -- 3.333333 (scale rules apply)
SELECT 1.0 * 7 / 2;                                              -- 3.5 : cheap way to force decimal math

-- Money rounding: banker's rounding does NOT apply; ROUND is half away from zero
SELECT ROUND(2.5, 0), ROUND(3.5, 0), ROUND(-2.5, 0);            -- 3, 4, -3

-- Random row and random integer in a range
SELECT TOP (1) * FROM Sales.Products ORDER BY NEWID();
SELECT ABS(CHECKSUM(NEWID())) % 100 + 1 AS Random1to100;
```

Integer division truncates. Dividing by zero raises error 8134; `x / NULLIF(y, 0)` returns NULL instead. `RAND()` without a seed in a `SELECT` is evaluated once per statement, so use `CHECKSUM(NEWID())` for a value per row.

## Conversion functions

```sql
SELECT CAST('123' AS int);                                  -- 123
SELECT CAST(GETDATE() AS date);
SELECT CONVERT(varchar(10), GETDATE(), 120);                -- 2026-03-15 (style 120 is ODBC canonical)
SELECT CONVERT(decimal(10,2), '1234.567');                  -- 1234.57
```

### CONVERT date styles

| Style | Format | Sample |
|---|---|---|
| 1 / 101 | mm/dd/yy(yy) | 03/15/2026 |
| 3 / 103 | dd/mm/yy(yy) | 15/03/2026 |
| 4 / 104 | dd.mm.yy(yy) | 15.03.2026 |
| 12 / 112 | yyMMdd / yyyyMMdd | 20260315 |
| 23 | yyyy-mm-dd | 2026-03-15 |
| 108 | hh:mi:ss | 14:30:45 |
| 120 | yyyy-mm-dd hh:mi:ss | 2026-03-15 14:30:45 |
| 121 | yyyy-mm-dd hh:mi:ss.mmm | 2026-03-15 14:30:45.123 |
| 126 / 127 | ISO 8601 (127 with Z) | 2026-03-15T14:30:45.123 |
| 130 | Hijri | |

Use style 112 or 126 for strings you parse back; they are language-independent. Binary styles: `CONVERT(varchar(20), 0xCAFE, 1)` gives `0xCAFE`, style 2 omits the `0x`.

### TRY_ variants

```sql
SELECT TRY_CAST('abc' AS int);                    -- NULL, no error
SELECT TRY_CAST('2026-02-30' AS date);            -- NULL
SELECT TRY_CONVERT(decimal(9,2), '1,234.50');     -- NULL (comma not accepted by CAST)
SELECT TRY_PARSE('1,234.50' AS decimal(9,2) USING 'en-US');   -- 1234.50
SELECT TRY_PARSE('15 mars 2026' AS date USING 'fr-FR');        -- 2026-03-15
SELECT PARSE('€1.234,50' AS money USING 'de-DE');              -- 1234.50
```

| Function | Culture aware | Speed | Use |
|---|---|---|---|
| `CAST` / `CONVERT` | No (style only) | Fast | Default choice |
| `TRY_CAST` / `TRY_CONVERT` | No | Fast | Dirty data, staging validation |
| `PARSE` / `TRY_PARSE` | Yes (CLR, .NET) | 10x or more slower | Rare locale-specific input |

**How it flows — validating dirty staging data**

```mermaid
flowchart LR
  A["Staging column<br/>Amount varchar, raw text"]:::input --> B["TRY_CAST AS decimal 10,2<br/>no error on bad text"]:::step
  B --> C{"Result NULL<br/>and source not NULL?"}:::logic
  C -->|yes| D["Bad row<br/>route to reject table"]:::warn
  C -->|no| E["Clean value<br/>typed decimal"]:::data
  E --> F["INSERT into final table"]:::output
  D --> G["Fix or report<br/>then reload"]:::step
  G --> A
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
TRY_CAST turns a conversion failure into NULL, so a NULL result from a non-NULL input marks a bad row. Good rows continue and bad rows are set aside instead of aborting the load.

Find every bad row in a staging table: `SELECT * FROM stg WHERE TRY_CAST(Amount AS decimal(10,2)) IS NULL AND Amount IS NOT NULL`.

### Implicit conversion warnings

```sql
-- varchar column compared with nvarchar parameter: the COLUMN gets converted, index seek lost
DECLARE @e nvarchar(200) = N'buy@contoso.com';
SELECT * FROM Sales.Customers WHERE Email = @e;      -- Email is nvarchar here, so fine
-- Same query against a varchar column forces CONVERT_IMPLICIT(nvarchar, col) and a scan
```

**How it flows — implicit conversion by data type precedence**

```mermaid
flowchart LR
  A["Predicate<br/>col varchar = @p nvarchar"]:::input --> B{"Compare type precedence<br/>nvarchar over varchar"}:::logic
  B --> C["Lower type converts<br/>CONVERT_IMPLICIT on column"]:::step
  C --> D["Function wraps the column<br/>index key not searchable"]:::warn
  D --> E["Index scan<br/>plan warning shown"]:::warn
  B -.->|match parameter to column type| F["No conversion<br/>index seek"]:::output
  classDef input fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef step fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
  classDef logic fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef output fill:#fce7f3,stroke:#db2777,color:#831843
  classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```
The engine always converts the lower-precedence side. When that side is the indexed column, the seek is lost, so declare parameters with the column's exact type.

Data type precedence decides which side converts: the lower-precedence type is converted to the higher one (`nvarchar` outranks `varchar`, `int` outranks `varchar`). Check execution plans for the "CONVERT_IMPLICIT" warning.

## Logical functions and CASE

```sql
SELECT IIF(ListPrice > 100, 'Premium', 'Standard') AS Tier FROM Sales.Products;    -- shorthand CASE
SELECT CHOOSE(3, 'Mon', 'Tue', 'Wed', 'Thu');                                      -- Wed (1-based index)

SELECT Name, ListPrice,
       CASE WHEN ListPrice >= 1000 THEN 'Premium'
            WHEN ListPrice >= 50   THEN 'Mid'
            ELSE 'Budget' END AS Band                -- searched CASE, first match wins
FROM Sales.Products;

SELECT CASE Status WHEN 'Open' THEN 1 WHEN 'Shipped' THEN 2 ELSE 0 END FROM Sales.Orders;   -- simple CASE
```

| Name | ListPrice | Band |
|---|---|---|
| Road Bike | 1200.00 | Premium |
| Helmet | 45.00 | Budget |
| Jersey | 70.00 | Mid |

`CASE` is an expression, not a statement: all branches must return compatible types, and the result type is the highest precedence among them. It can be used in `ORDER BY`, `GROUP BY` and aggregate arguments (conditional aggregation):

```sql
SELECT CustomerId,
       SUM(CASE WHEN Status = 'Open'   THEN TotalAmount ELSE 0 END) AS OpenAmount,
       SUM(CASE WHEN Status = 'Closed' THEN TotalAmount ELSE 0 END) AS ClosedAmount
FROM Sales.Orders GROUP BY CustomerId;
```

Also: `IS [NOT] DISTINCT FROM` **[2022]** is a NULL-safe comparison: `a IS NOT DISTINCT FROM b` is true when both are NULL.

## NULL-handling functions

```sql
SELECT ISNULL(NULL, 'fallback');                 -- fallback
SELECT COALESCE(NULL, NULL, 'third');            -- third (first non-NULL)
SELECT NULLIF(0, 0);                             -- NULL (equal arguments)
SELECT 10 / NULLIF(0, 0);                        -- NULL instead of divide-by-zero error
```

| | `ISNULL(a,b)` | `COALESCE(a,b,...)` |
|---|---|---|
| Standard | T-SQL only | ANSI |
| Arguments | Exactly 2 | 2 or more |
| Result type | Type of the **first** argument | Highest-precedence argument |
| Nullability metadata | NOT NULL if second is non-null | Nullable unless proven otherwise |
| Evaluation | Both evaluated | Short-circuits (CASE rewrite) |

```sql
-- The truncation trap
DECLARE @s varchar(3) = NULL;
SELECT ISNULL(@s, 'Unknown');        -- 'Unk'   (first argument's type wins)
SELECT COALESCE(@s, 'Unknown');      -- 'Unknown'
```

`ISNULL` is useful for computed columns that must be `NOT NULL` for a primary key. A common pitfall is `COALESCE(subquery, ...)`, which can evaluate the subquery twice.

NULL logic reminders: `NULL = NULL` is UNKNOWN; `WHERE x <> 5` excludes rows where x is NULL; aggregates ignore NULLs except `COUNT(*)`; `AVG` divides by the non-NULL count.

## GREATEST and LEAST [2022] [Azure]

```sql
SELECT GREATEST(10, 25, 7);                      -- 25
SELECT LEAST('b', 'a', 'c');                     -- a
SELECT GREATEST(1, NULL, 3);                     -- 3 on 2022 (NULLs ignored)

SELECT ProductId, GREATEST(ListPrice, 20) AS PriceFloor,
       LEAST(ListPrice, 100) AS PriceCap
FROM   Sales.Products;
```

They replace the nested `CASE` or `VALUES`-aggregate trick `(SELECT MAX(v) FROM (VALUES (a),(b),(c)) t(v))`. Arguments are implicitly converted to the highest-precedence type. Note that NULL behavior: they return NULL only if all arguments are NULL.

## System and metadata functions

| Function | Returns | Example |
|---|---|---|
| `@@VERSION` | Product string | `SELECT @@VERSION` |
| `SERVERPROPERTY('ProductVersion')` | Build number | `16.0.4165.4` |
| `SERVERPROPERTY('Edition')` | Edition | `Enterprise Edition (64-bit)` |
| `DB_NAME()` / `DB_ID()` | Current database | `SalesDemo` |
| `SCHEMA_NAME()` | Default schema id name | `dbo` |
| `OBJECT_ID('Sales.Orders')` | Object id | `581577110` |
| `OBJECT_NAME(id[,dbid])` | Name from id | |
| `COL_LENGTH('Sales.Orders','Status')` | Column bytes or NULL | 12 |
| `SUSER_SNAME()` / `ORIGINAL_LOGIN()` | Login | `CONTOSO\\ana` |
| `USER_NAME()` / `CURRENT_USER` | Database user | `dbo` |
| `IS_MEMBER('db_owner')` / `IS_SRVROLEMEMBER('sysadmin')` | 1 or 0 | |
| `HAS_PERMS_BY_NAME(...)` | Permission test | |
| `@@ROWCOUNT` | Rows affected by last statement | |
| `@@TRANCOUNT` | Open transaction depth | |
| `@@SPID` | Session id | |
| `@@ERROR` | Last error number | |
| `NEWID()` / `NEWSEQUENTIALID()` | GUID | |
| `HASHBYTES('SHA2_256', x)` | Hash | |
| `CHECKSUM(...)` / `BINARY_CHECKSUM` | Weak hash | |
| `SESSION_CONTEXT(N'key')` | Per-session key/value | |
| `CONTEXT_INFO()` | Per-connection bytes | |
| `APP_NAME()` / `HOST_NAME()` | Client info | |
| `COLUMNPROPERTY` / `OBJECTPROPERTY` | Metadata flags | |

```sql
SELECT SERVERPROPERTY('ProductVersion') AS Version, SERVERPROPERTY('EngineEdition') AS EngineEdition,
       SERVERPROPERTY('IsHadrEnabled') AS HadrEnabled, DB_NAME() AS CurrentDb;

SELECT OBJECT_NAME(object_id) AS TableName, SUM(row_count) AS Rows
FROM   sys.dm_db_partition_stats
WHERE  index_id IN (0, 1) AND OBJECT_SCHEMA_NAME(object_id) = 'Sales'
GROUP BY object_id;
```

| TableName | Rows |
|---|---|
| Customers | 6 |
| Orders | 12 |
| OrderLines | 17 |

`@@ROWCOUNT` and `@@ERROR` are reset by **every** statement, including `IF` and `SET`, so capture them immediately into a variable. `EngineEdition` 5 means Azure SQL Database, 8 means Managed Instance.

### Hashing, GUIDs and session context

```sql
SELECT HASHBYTES('SHA2_256', N'secret');                       -- 32 bytes
SELECT CONVERT(char(64), HASHBYTES('SHA2_256', N'abc'), 2);    -- hex without 0x
SELECT NEWID();                                                 -- random GUID, fragmenting as a clustered key

EXEC sys.sp_set_session_context @key = N'TenantId', @value = 42, @read_only = 1;
SELECT SESSION_CONTEXT(N'TenantId');                            -- 42 (sql_variant), used by row-level security
```

Do not use `HASHBYTES` for passwords; hash and salt in the application with a proper KDF.

## Aggregate and ranking functions at a glance

| Function | Meaning |
|---|---|
| `COUNT(*)` / `COUNT(col)` / `COUNT(DISTINCT col)` | Rows / non-NULL / distinct non-NULL |
| `COUNT_BIG` | bigint version |
| `SUM`, `AVG`, `MIN`, `MAX` | Standard; ignore NULL |
| `STDEV`, `STDEVP`, `VAR`, `VARP` | Statistics |
| `STRING_AGG(expr, sep)` **[2017]** | Concatenate |
| `APPROX_COUNT_DISTINCT` **[2019]** | HyperLogLog estimate |
| `CHECKSUM_AGG`, `GROUPING`, `GROUPING_ID` | Utility |

Chapter 24 shows each with a complete example.

## Key points
- `LEN` ignores trailing spaces, `DATALENGTH` counts bytes, and `+` concatenation yields NULL when any operand is NULL; `CONCAT` and `CONCAT_WS` do not.
- `STRING_SPLIT` gained an ordinal argument in 2022; REGEXP_* functions arrive in 2025 and need compatibility level 170.
- `DATEDIFF` counts boundaries crossed; use `DATEDIFF_BIG` for large spans and compute exact age with an adjustment.
- Prefer `DATETRUNC` and `DATE_BUCKET` [2022] over the `DATEADD/DATEDIFF` idiom, and half-open date ranges over functions on the column.
- Store UTC in `datetime2`/`datetimeoffset` and convert with `AT TIME ZONE` using Windows zone names.
- `CAST` is fast and standard; `TRY_CAST` returns NULL on failure; `PARSE` is culture aware but slow.
- `ISNULL` takes the type of its first argument and can truncate; `COALESCE` is ANSI and takes the highest-precedence type.
- `GREATEST`/`LEAST` [2022] replace nested CASE expressions; `NULLIF(x, 0)` guards divisions.
- Capture `@@ROWCOUNT` and `@@ERROR` immediately, because the next statement resets them.

## Quiz
Q: What does `SELECT LEN('abc   ')` return?
- [x] 3
- [ ] 6
- [ ] 0
Why: LEN excludes trailing spaces, whereas DATALENGTH would count them.

Q: Which function is available only from SQL Server 2022 onward?
- [ ] `CONCAT_WS`
- [ ] `TRANSLATE`
- [x] `DATETRUNC`
Why: CONCAT_WS and TRANSLATE arrived in 2017; DATETRUNC, DATE_BUCKET, GREATEST and LEAST arrived in 2022.

Q: `DATEDIFF(YEAR, '2025-12-31', '2026-01-01')` returns what?
- [ ] 0
- [x] 1
- [ ] NULL
Why: DATEDIFF counts how many year boundaries are crossed, not the elapsed time.

Q: `DECLARE @s varchar(3) = NULL; SELECT ISNULL(@s, 'Unknown');` returns?
- [ ] Unknown
- [x] Unk
- [ ] NULL
Why: ISNULL returns the data type of its first argument, so the replacement is truncated to varchar(3).

Q: Which expression safely avoids a divide-by-zero error?
- [ ] `a / ISNULL(b, 1)`
- [x] `a / NULLIF(b, 0)`
- [ ] `a / COALESCE(b, 0)`
Why: NULLIF turns a zero divisor into NULL so the division yields NULL instead of error 8134.

Q: What is the main drawback of `TRY_PARSE` compared with `TRY_CAST`?
- [ ] It cannot return NULL
- [ ] It ignores culture
- [x] It depends on the .NET runtime and is much slower
Why: PARSE-family functions run through CLR for culture-aware formatting and are costly on large sets.
