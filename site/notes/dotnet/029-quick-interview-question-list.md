<!-- part: Interview Q&A -->
# Quick interview question list
> From your notes · Welcome! · updated 22 Mar 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> A short checklist of nine interview topics: ASP.NET flavors, DI, SQL salary queries, indexing, React data fetching and memo, and middleware. Practice each by explaining it aloud and writing the code.

```mermaid
flowchart LR
    A["Quick list"] --> B["ASP.NET"]
    A --> C["SQL"]
    A --> D["React"]
    B --> B1["ASP.NET vs Core vs MVC"]
    B --> B2["DI in Core"]
    B --> B3["Middleware"]
    C --> C1["Second highest salary"]
    C --> C2["Top 3 salaries"]
    C --> C3["Indexing"]
    D --> D1["Fetch and table"]
    D --> D2["React.memo and useCallback"]
```

### Key points
- **ASP.NET vs Core vs MVC**: classic System.Web on Windows vs cross-platform modular framework vs the MVC pattern on top of either.
- **DI**: register services with a lifetime, then receive them through constructors.
- **Middleware**: ordered request pipeline where each component calls next.
- **Second highest salary**: DISTINCT with OFFSET, or a subquery on MAX.
- **Top 3 salaries**: TOP 3 with ORDER BY DESC, or DENSE_RANK for ties.
- **Indexing**: clustered defines row order; nonclustered is a separate lookup structure.
- **React fetch**: useEffect plus state, render rows with map.
- **React.memo**: skips re-render when props are shallow-equal; add useCallback for function props.

### Quick example
```sql
-- Second highest salary
SELECT DISTINCT Salary
FROM Emp
ORDER BY Salary DESC
OFFSET 1 ROW FETCH NEXT 1 ROW ONLY;
-- Returns the second highest distinct salary

-- Top 3 distinct salaries
SELECT DISTINCT TOP 3 Salary FROM Emp ORDER BY Salary DESC;
```

> [!TIP]
> Ask whether ties count; DENSE_RANK handles duplicates correctly and shows you thought about it.
<!-- visual:end -->

diff between  asp.net asp.net core asp.net mvc
how DI works in asp.net core
write a sql query to find the second highest salary from emp table 
write sql query to retrieve the top 3 highest salary from emp table
explain the concepts of indexing in sql server
write react component that fetches data from api display it in a table
explain how react.memo works and provide a basic example
use call back and react.memo
describe how middlewate works in asp.nt core
