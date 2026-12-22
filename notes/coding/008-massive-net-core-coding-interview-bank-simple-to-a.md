<!-- part: Coding Interview Preparation -->
# Massive .NET Core Coding Interview Bank — 200+ Items from Simple to Advanced (Claude)
> From your notes · Coding · Claude · updated 1 Aug 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> A reviewed bank of 200 runnable .NET Core coding items in 15 categories (items 1 to 200): C# fundamentals, strings, OOP, collections, exceptions, delegates, async, file I/O, design patterns, Web APIs, calling APIs, EF Core, DI, unit testing and senior-level mini scenarios such as an LRU cache and rate limiter. Each fenced block is its own scope, and a final checklist lists what to rehearse.

```mermaid
flowchart LR
    A["200-item coding bank"] --> B["Language 1-95"]
    A --> C["IO and patterns 96-140"]
    A --> D["Web and data 141-165"]
    A --> E["Quality 166-200"]
    B --> B1["Fundamentals, strings, OOP"]
    B --> B2["Collections, exceptions, delegates"]
    B --> B3["Async and multithreading"]
    C --> C1["File IO and JSON"]
    C --> C2["Design patterns"]
    C --> C3["Building Web APIs"]
    D --> D1["HttpClient and Polly"]
    D --> D2["EF Core"]
    E --> E1["DI patterns"]
    E --> E2["xUnit and Moq"]
    E --> E3["Mini scenarios"]
```

### Key points
- **Fundamentals and strings (1-30)**: tuple swap, primes, GCD, pattern matching, records, valid parentheses, string compression.
- **OOP (31-45)**: encapsulation, polymorphism, template method, indexers, IComparable, explicit interface members.
- **Collections (46-60)**: generics, ConcurrentDictionary, PriorityQueue, `yield return`, `Span<T>`.
- **Exceptions (61-70)**: catch specific types first, rethrow with `throw;`, filters, global middleware, retry with backoff.
- **Delegates and events (71-80)**: Func and Action, closures, and unsubscribing to avoid leaks.
- **Async (81-95)**: WhenAll, CancellationToken, SemaphoreSlim, Channel, the `.Result` deadlock and its fix, Interlocked.
- **Design patterns (106-120)**: singleton, factory, builder, strategy, decorator, repository and unit of work, mediator.
- **Web APIs (121-140)**: minimal API vs controllers, validation, PATCH, custom middleware, filters, versioning, rate limiting, health checks.
- **EF Core and HttpClient (141-165)**: typed clients, Polly retry, query filters for soft delete, RowVersion concurrency, compiled queries.
- **DI, testing and scenarios (166-200)**: lifetimes and the captive dependency, keyed services, Moq, WebApplicationFactory, LRU cache, circuit breaker, idempotency keys.

### Quick example
```csharp
static async Task<string[]> FetchAllAsync(string[] urls, CancellationToken ct)
{
    using var client = new HttpClient();
    var tasks = urls.Select(u => client.GetStringAsync(u, ct)); // start all calls
    return await Task.WhenAll(tasks);                           // await together
}
// using var cts = new CancellationTokenSource(TimeSpan.FromSeconds(5));
// var pages = await FetchAllAsync(new[] { "https://example.com" }, cts.Token);
// pages.Length -> 1
```

> [!TIP]
> Avoid `.Result` and `.Wait()` on tasks because they can deadlock; say "async all the way" and pass a CancellationToken. Be ready to write an LRU cache or rate limiter live.
<!-- visual:end -->

## MASSIVE .NET Core Coding Interview Bank — Simple to Advanced (200+ Items)
### (Manually reviewed and corrected — v2)

Every kind of .NET Core coding question you'll face: C# fundamentals, OOP, collections, async, design patterns, building Web APIs, calling APIs, EF Core, DI, and testing — all with runnable code.

> **Review notes (read once):**
> - This sandbox has no .NET SDK/compiler available, so verification below is a rigorous manual line-by-line review, not an automated `dotnet build`. Four snippets had genuine compile-breaking issues (referenced types that were never defined) and have been fixed: #107 Factory Method, #108 Builder, #113 Repository/Unit of Work, #115 Chain of Responsibility. Three more were completed because they only showed a partial pattern (interface with no working implementation): #116 Command, #117 State, #119 Mediator.
> - To keep 200 snippets readable, many entries reuse a small set of **assumed domain classes** across categories — `Employee` (Name, Salary, DeptId), `Department`, `Product`, `Order`, `Customer` — consistent with the companion SQL Server and LINQ query banks. Each category defines its own local version of these where the shape matters (e.g., Category 12's EF Core `Employee` has a `DeptId` navigation, Category 15's has an `IsDeleted` flag) — treat each fenced code block as its own scope, not one continuous program.
> - Snippets marked `// Usage: ...` are deliberately fragments showing how to call the code above, not additional standalone statements to compile separately.
> - In Category 12 (EF Core), a bare `builder` means `ModelBuilder` (from `OnModelCreating`); everywhere else it means `WebApplicationBuilder` (from `Program.cs`) — noted again at that category.

---

# Massive .NET Core Coding Interview Bank — 200+ Items from Simple to Advanced (Claude)

```csharp
// 1. Swap two numbers without a temp variable
int a = 5, b = 10;
(a, b) = (b, a);   // tuple deconstruction swap

// 2. Check if a number is prime
static bool IsPrime(int n)
{
    if (n < 2) return false;
    for (int i = 2; i <= Math.Sqrt(n); i++)
        if (n % i == 0) return false;
    return true;
}

// 3. GCD and LCM
static int Gcd(int a, int b) => b == 0 ? a : Gcd(b, a % b);
static int Lcm(int a, int b) => (a * b) / Gcd(a, b);

// 4. Check Armstrong number (153 = 1^3 + 5^3 + 3^3)
static bool IsArmstrong(int n)
{
    int sum = 0, temp = n, digits = n.ToString().Length;
    while (temp > 0) { sum += (int)Math.Pow(temp % 10, digits); temp /= 10; }
    return sum == n;
}

// 5. Ternary vs null-coalescing operator usage
int? x = null;
int result = x ?? 0;                 // null-coalescing
string label = (x > 5) ? "Big" : "Small";  // ternary

// 6. Nullable reference types (C# 8+)
string? name = null;   // explicitly nullable
string nonNull = name ?? "default";

// 7. Pattern matching (C# 9+) - switch expression
static string GetSeason(int month) => month switch
{
    12 or 1 or 2 => "Winter",
    >= 3 and <= 5 => "Spring",
    >= 6 and <= 8 => "Summer",
    _ => "Autumn"
};

// 8. Record types (C# 9+) - immutable data with value equality
public record Point(int X, int Y);
var p1 = new Point(1, 2);
var p2 = p1 with { X = 5 };   // non-destructive mutation

// 9. Tuple return values
static (int min, int max) FindMinMax(int[] arr) => (arr.Min(), arr.Max());
var (min, max) = FindMinMax(new[] { 3, 1, 4, 1, 5 });

// 10. Extension method
public static class IntExtensions
{
    public static bool IsEven(this int number) => number % 2 == 0;
}
// Usage: 4.IsEven()

// 11. Optional & named parameters
static void Greet(string name, string greeting = "Hello") => Console.WriteLine($"{greeting}, {name}");
Greet(name: "Raj", greeting: "Hi");

// 12. String interpolation with formatting
decimal price = 1234.5m;
Console.WriteLine($"Price: {price:C2}");   // Price: ₹1,234.50 (locale-dependent)

// 13. Init-only properties (C# 9+)
public class Config { public string Name { get; init; } }
var config = new Config { Name = "MyApp" };   // settable only at init

// 14. Local functions
int Factorial(int n)
{
    int Calc(int x) => x <= 1 ? 1 : x * Calc(x - 1);   // local function, scoped to Factorial
    return Calc(n);
}

// 15. Top-level statements (C# 9+, Program.cs without Main method boilerplate)
// Program.cs
Console.WriteLine("Hello World");   // no class/Main wrapper needed
```

---

# Massive .NET Core Coding Interview Bank — 200+ Items from Simple to Advanced (Claude)

```csharp
// 16. Reverse words in a sentence
static string ReverseWords(string s) => string.Join(" ", s.Split(' ').Reverse());

// 17. Count vowels in a string
static int CountVowels(string s) => s.Count(c => "aeiouAEIOU".Contains(c));

// 18. Check if two strings are rotations of each other
static bool IsRotation(string s1, string s2) => s1.Length == s2.Length && (s1 + s1).Contains(s2);

// 19. Remove duplicate characters from a string
static string RemoveDuplicates(string s) => new string(s.Distinct().ToArray());

// 20. Find the longest word in a sentence
static string LongestWord(string s) => s.Split(' ').OrderByDescending(w => w.Length).First();

// 21. Count occurrences of each character
static Dictionary<char, int> CharFrequency(string s) =>
    s.GroupBy(c => c).ToDictionary(g => g.Key, g => g.Count());

// 22. Check valid parentheses using a stack
static bool IsValidParentheses(string s)
{
    var stack = new Stack<char>();
    var pairs = new Dictionary<char, char> { { ')', '(' }, { ']', '[' }, { '}', '{' } };
    foreach (char c in s)
    {
        if (pairs.ContainsValue(c)) stack.Push(c);
        else if (pairs.ContainsKey(c))
        {
            if (stack.Count == 0 || stack.Pop() != pairs[c]) return false;
        }
    }
    return stack.Count == 0;
}

// 23. Convert string to Title Case
static string ToTitleCase(string s) => System.Globalization.CultureInfo.CurrentCulture.TextInfo.ToTitleCase(s.ToLower());

// 24. Find all permutations of a string (recursive)
static void Permute(string prefix, string remaining, List<string> results)
{
    if (remaining.Length == 0) { results.Add(prefix); return; }
    for (int i = 0; i < remaining.Length; i++)
        Permute(prefix + remaining[i], remaining.Remove(i, 1), results);
}

// 25. Check if a string is a valid number
static bool IsValidNumber(string s) => decimal.TryParse(s, out _);

// 26. Compress a string (aabbbcc -> a2b3c2)
static string CompressString(string s)
{
    var sb = new StringBuilder();
    int count = 1;
    for (int i = 1; i <= s.Length; i++)
    {
        if (i < s.Length && s[i] == s[i - 1]) count++;
        else { sb.Append(s[i - 1]).Append(count); count = 1; }
    }
    return sb.Length < s.Length ? sb.ToString() : s;
}

// 27. Find the first repeated character
static char? FirstRepeatedChar(string s)
{
    var seen = new HashSet<char>();
    foreach (char c in s) { if (!seen.Add(c)) return c; }
    return null;
}

// 28. String builder performance demo
var sb = new StringBuilder();
for (int i = 0; i < 1000; i++) sb.Append(i);   // efficient vs string concatenation in a loop

// 29. Split a CSV line respecting quoted commas (simplified)
static string[] SplitCsvLine(string line) => System.Text.RegularExpressions.Regex.Split(line, ",(?=(?:[^\"]*\"[^\"]*\")*[^\"]*$)");

// 30. Check case-insensitive string equality properly
bool areEqual = string.Equals("Hello", "HELLO", StringComparison.OrdinalIgnoreCase);
```

---

# Massive .NET Core Coding Interview Bank — 200+ Items from Simple to Advanced (Claude)

```csharp
// 31. Encapsulation - bank account with validated deposit/withdraw
public class BankAccount
{
    private decimal _balance;
    public decimal Balance => _balance;
    public void Deposit(decimal amount) { if (amount > 0) _balance += amount; }
    public bool Withdraw(decimal amount)
    {
        if (amount > 0 && amount <= _balance) { _balance -= amount; return true; }
        return false;
    }
}

// 32. Inheritance + polymorphism - shape area calculation
public abstract class Shape { public abstract double Area(); }
public class Circle : Shape { public double Radius; public override double Area() => Math.PI * Radius * Radius; }
public class Rectangle : Shape { public double Width, Height; public override double Area() => Width * Height; }
// Usage: List<Shape> shapes = new() { new Circle{Radius=5}, new Rectangle{Width=4,Height=6} };
// double total = shapes.Sum(s => s.Area());

// 33. Interface-based multiple "inheritance"
public interface IFlyable { void Fly(); }
public interface ISwimmable { void Swim(); }
public class Duck : IFlyable, ISwimmable
{
    public void Fly() => Console.WriteLine("Duck flying");
    public void Swim() => Console.WriteLine("Duck swimming");
}

// 34. Abstract class with template method pattern
public abstract class DataProcessor
{
    public void Process() { LoadData(); Transform(); SaveData(); }
    protected abstract void LoadData();
    protected virtual void Transform() => Console.WriteLine("Default transform");
    protected abstract void SaveData();
}

// 35. Operator overloading
public class Vector2D
{
    public double X, Y;
    public static Vector2D operator +(Vector2D a, Vector2D b) => new() { X = a.X + b.X, Y = a.Y + b.Y };
    public override string ToString() => $"({X}, {Y})";
}

// 36. Static vs instance members demo
public class IdGenerator
{
    private static int _counter = 0;
    public int Id { get; }
    public IdGenerator() => Id = ++_counter;   // increments shared static counter per instance
}

// 37. Sealed class to prevent inheritance
public sealed class ImmutableConfig { public string ConnectionString { get; init; } }

// 38. Indexer implementation
public class Matrix
{
    private double[,] _data = new double[3, 3];
    public double this[int row, int col]
    {
        get => _data[row, col];
        set => _data[row, col] = value;
    }
}

// 39. Custom exception class
public class InsufficientFundsException : Exception
{
    public decimal ShortfallAmount { get; }
    public InsufficientFundsException(decimal shortfall) : base($"Insufficient funds, short by {shortfall}")
        => ShortfallAmount = shortfall;
}

// 40. IComparable implementation for custom sorting
public class Employee : IComparable<Employee>
{
    public string Name; public decimal Salary;
    public int CompareTo(Employee other) => Salary.CompareTo(other.Salary);
}
// Usage: employees.Sort();  // now uses Salary automatically

// 41. IEquatable implementation for value-based equality
public class Point : IEquatable<Point>
{
    public int X, Y;
    public bool Equals(Point other) => other != null && X == other.X && Y == other.Y;
    public override int GetHashCode() => HashCode.Combine(X, Y);
}

// 42. Deep clone using ICloneable
public class Address : ICloneable
{
    public string City;
    public object Clone() => new Address { City = this.City };
}

// 43. Builder pattern via fluent interface for object construction
public class QueryBuilder
{
    private List<string> _conditions = new();
    public QueryBuilder Where(string condition) { _conditions.Add(condition); return this; }
    public string Build() => "SELECT * WHERE " + string.Join(" AND ", _conditions);
}

// 44. Generic constraint usage
public class Repository<T> where T : class, IEntity, new()
{
    public T CreateNew() => new T();
}
public interface IEntity { int Id { get; set; } }

// 45. Multiple interface implementation with explicit interface members (resolve naming conflicts)
public interface IPrinter { void Print(); }
public interface IScanner { void Print(); }
public class AllInOne : IPrinter, IScanner
{
    void IPrinter.Print() => Console.WriteLine("Printer printing");
    void IScanner.Print() => Console.WriteLine("Scanner printing");
}
```

---

# Massive .NET Core Coding Interview Bank — 200+ Items from Simple to Advanced (Claude)

```csharp
// 46. Generic Stack implementation
public class GenericStack<T>
{
    private List<T> _items = new();
    public void Push(T item) => _items.Add(item);
    public T Pop() { var item = _items[^1]; _items.RemoveAt(_items.Count - 1); return item; }
}

// 47. Generic method with multiple type constraints
static T Max<T>(T a, T b) where T : IComparable<T> => a.CompareTo(b) > 0 ? a : b;

// 48. Dictionary usage - word count
var wordCount = new Dictionary<string, int>();
foreach (var word in "the cat sat on the mat".Split(' '))
    wordCount[word] = wordCount.GetValueOrDefault(word) + 1;

// 49. HashSet for fast membership testing
var visitedIds = new HashSet<int>();
bool isNew = visitedIds.Add(5);   // returns false if already present

// 50. SortedDictionary vs Dictionary (maintains key order)
var sorted = new SortedDictionary<int, string> { { 3, "c" }, { 1, "a" }, { 2, "b" } };
// Iterates in key order: 1, 2, 3

// 51. Custom generic LinkedList operations
public class Node<T> { public T Value; public Node<T> Next; }

// 52. Implementing IEnumerable<T> for a custom collection
public class Range : IEnumerable<int>
{
    private int _start, _end;
    public Range(int start, int end) { _start = start; _end = end; }
    public IEnumerator<int> GetEnumerator() { for (int i = _start; i <= _end; i++) yield return i; }
    IEnumerator IEnumerable.GetEnumerator() => GetEnumerator();
}

// 53. ConcurrentDictionary for thread-safe caching
var cache = new System.Collections.Concurrent.ConcurrentDictionary<string, object>();
cache.GetOrAdd("key1", k => ComputeExpensiveValue(k));

// 54. Priority Queue (built-in .NET 6+)
var pq = new PriorityQueue<string, int>();
pq.Enqueue("Low priority task", 3);
pq.Enqueue("High priority task", 1);
string next = pq.Dequeue();   // returns "High priority task" (lowest priority number first)

// 55. Immutable collections
var immutableList = System.Collections.Immutable.ImmutableList.Create(1, 2, 3);
var newList = immutableList.Add(4);   // returns NEW list, original unchanged

// 56. Array vs List performance-sensitive scenario
int[] fixedArray = new int[1000];        // fixed size, fastest for known-size numeric data
List<int> dynamicList = new(1000);       // dynamic, pre-sized capacity to avoid resize overhead

// 57. Custom IComparer for sorting
public class SalaryComparer : IComparer<Employee>
{
    public int Compare(Employee x, Employee y) => y.Salary.CompareTo(x.Salary);   // descending
}
// Usage: employees.Sort(new SalaryComparer());

// 58. Yield return for lazy evaluation / custom iterator
static IEnumerable<int> GetEvenNumbers(int max)
{
    for (int i = 0; i <= max; i += 2) yield return i;   // values generated lazily, on demand
}

// 59. Generic repository pattern base class
public class Repository<T> where T : class
{
    private readonly List<T> _items = new();
    public void Add(T item) => _items.Add(item);
    public IEnumerable<T> GetAll() => _items;
    public T Find(Func<T, bool> predicate) => _items.FirstOrDefault(predicate);
}

// 60. Span<T> for high-performance memory slicing (advanced)
Span<int> span = stackalloc int[5] { 1, 2, 3, 4, 5 };
Span<int> slice = span.Slice(1, 3);   // {2, 3, 4} - no heap allocation
```

---

# Massive .NET Core Coding Interview Bank — 200+ Items from Simple to Advanced (Claude)

```csharp
// 61. Basic try-catch-finally
try { int result = 10 / int.Parse("0"); }
catch (DivideByZeroException ex) { Console.WriteLine("Cannot divide by zero: " + ex.Message); }
finally { Console.WriteLine("Cleanup always runs"); }

// 62. Multiple catch blocks, most specific first
try { ProcessFile("data.txt"); }
catch (FileNotFoundException ex) { Console.WriteLine("File missing: " + ex.Message); }
catch (UnauthorizedAccessException ex) { Console.WriteLine("Access denied: " + ex.Message); }
catch (Exception ex) { Console.WriteLine("Unexpected error: " + ex.Message); }

// 63. Custom exception with additional context
public class OrderValidationException : Exception
{
    public List<string> Errors { get; }
    public OrderValidationException(List<string> errors) : base("Order validation failed")
        => Errors = errors;
}

// 64. Rethrowing correctly (preserves stack trace)
try { DoSomething(); }
catch (Exception ex) { LogError(ex); throw; }   // NOT "throw ex;" - that resets the stack trace

// 65. Exception filters (when clause, C# 6+)
try { CallApi(); }
catch (HttpRequestException ex) when (ex.Message.Contains("timeout"))
{
    Console.WriteLine("Handling timeout specifically");
}

// 66. Using statement / IDisposable pattern for guaranteed cleanup
using (var connection = new SqlConnection(connString))
{
    connection.Open();
}   // Dispose() called automatically, even if an exception occurs

// 67. Global exception handling middleware (ASP.NET Core)
app.UseExceptionHandler(errorApp =>
{
    errorApp.Run(async context =>
    {
        context.Response.StatusCode = 500;
        await context.Response.WriteAsync("An unexpected error occurred.");
    });
});

// 68. AggregateException handling (from Task.WhenAll with multiple failures)
try { await Task.WhenAll(task1, task2); }
catch (Exception)
{
    foreach (var ex in new[] { task1.Exception, task2.Exception }.Where(e => e != null))
        Console.WriteLine(ex.InnerException?.Message);
}

// 69. Validation with guard clauses (fail fast)
public void SetAge(int age)
{
    if (age < 0 || age > 150) throw new ArgumentOutOfRangeException(nameof(age), "Age must be between 0 and 150");
}

// 70. Retry logic with exponential backoff (manual implementation)
static async Task<T> RetryAsync<T>(Func<Task<T>> action, int maxRetries = 3)
{
    for (int i = 0; i < maxRetries; i++)
    {
        try { return await action(); }
        catch when (i < maxRetries - 1)
        {
            await Task.Delay(TimeSpan.FromSeconds(Math.Pow(2, i)));
        }
    }
    return await action();   // final attempt, let exception propagate
}
```

---

# Massive .NET Core Coding Interview Bank — 200+ Items from Simple to Advanced (Claude)

```csharp
// 71. Basic delegate declaration and use
public delegate int MathOperation(int a, int b);
MathOperation add = (a, b) => a + b;
int result = add(3, 4);

// 72. Multicast delegate
Action<string> log = Console.WriteLine;
log += msg => File.AppendAllText("log.txt", msg);   // both fire on invocation

// 73. Func and Action built-in delegates
Func<int, int, int> multiply = (a, b) => a * b;
Action<string> print = message => Console.WriteLine(message);
Predicate<int> isPositive = n => n > 0;

// 74. Event with custom EventArgs
public class OrderPlacedEventArgs : EventArgs { public int OrderId; }
public class OrderService
{
    public event EventHandler<OrderPlacedEventArgs> OrderPlaced;
    public void PlaceOrder(int id) => OrderPlaced?.Invoke(this, new OrderPlacedEventArgs { OrderId = id });
}
// Usage: service.OrderPlaced += (sender, e) => Console.WriteLine($"Order {e.OrderId} placed!");

// 75. Passing a method as a delegate parameter (higher-order function)
static List<int> FilterList(List<int> list, Func<int, bool> predicate) => list.Where(predicate).ToList();
var evens = FilterList(numbers, n => n % 2 == 0);

// 76. Anonymous methods (pre-lambda syntax, still valid)
Func<int, int> square = delegate (int x) { return x * x; };

// 77. Closures - lambda capturing outer variable
int factor = 10;
Func<int, int> multiplyByFactor = x => x * factor;   // captures 'factor' by reference

// 78. Chained delegate composition
Func<int, int> addOne = x => x + 1;
Func<int, int> doubleIt = x => x * 2;
Func<int, int> combined = x => doubleIt(addOne(x));   // manual composition

// 79. Event unsubscription to prevent memory leaks
EventHandler handler = (s, e) => Console.WriteLine("Handled");
someObject.SomeEvent += handler;
someObject.SomeEvent -= handler;   // MUST unsubscribe when done, especially in long-lived publishers

// 80. Using delegates for a simple plugin/strategy mechanism
Dictionary<string, Func<decimal, decimal>> discountStrategies = new()
{
    { "VIP", amount => amount * 0.8m },
    { "Regular", amount => amount * 0.95m }
};
decimal finalPrice = discountStrategies["VIP"](1000);
```

---

# Massive .NET Core Coding Interview Bank — 200+ Items from Simple to Advanced (Claude)

```csharp
// 81. Basic async method
public async Task<string> FetchDataAsync()
{
    await Task.Delay(1000);   // simulates async work
    return "Data";
}

// 82. Task.WhenAll for parallel independent operations
var results = await Task.WhenAll(FetchDataAsync(), FetchDataAsync(), FetchDataAsync());

// 83. Task.WhenAny - proceed with whichever completes first
var firstCompleted = await Task.WhenAny(task1, task2);

// 84. CancellationToken usage
public async Task ProcessAsync(CancellationToken token)
{
    for (int i = 0; i < 100; i++)
    {
        token.ThrowIfCancellationRequested();
        await Task.Delay(100, token);
    }
}

// 85. ConfigureAwait(false) - avoid deadlocks in library code
public async Task<string> GetDataAsync() => await httpClient.GetStringAsync(url).ConfigureAwait(false);

// 86. Parallel.ForEach for CPU-bound parallel work
Parallel.ForEach(largeList, item => ProcessItem(item));

// 87. SemaphoreSlim to limit concurrent operations
var semaphore = new SemaphoreSlim(3);   // max 3 concurrent
async Task LimitedOperation()
{
    await semaphore.WaitAsync();
    try { await DoWorkAsync(); }
    finally { semaphore.Release(); }
}

// 88. Producer-consumer with Channel<T> (.NET Core 3+)
var channel = Channel.CreateBounded<int>(10);
_ = Task.Run(async () => { for (int i = 0; i < 20; i++) await channel.Writer.WriteAsync(i); channel.Writer.Complete(); });
await foreach (var item in channel.Reader.ReadAllAsync()) Console.WriteLine(item);

// 89. Async lazy initialization
private readonly Lazy<Task<Config>> _config = new(() => LoadConfigAsync());

// 90. Deadlock example and fix (classic interview gotcha)
// BAD - .Result on an async method in a sync context can deadlock in UI/ASP.NET (older) apps
// var data = FetchDataAsync().Result;
// GOOD
var data = await FetchDataAsync();

// 91. Thread-safe singleton with double-check locking
public class Singleton
{
    private static volatile Singleton _instance;
    private static readonly object _lock = new();
    public static Singleton Instance
    {
        get
        {
            if (_instance == null)
                lock (_lock)
                    if (_instance == null)
                        _instance = new Singleton();
            return _instance;
        }
    }
}

// 92. Background service (IHostedService / BackgroundService) in ASP.NET Core
public class TimedBackgroundService : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        while (!stoppingToken.IsCancellationRequested)
        {
            Console.WriteLine("Running background work...");
            await Task.Delay(TimeSpan.FromMinutes(5), stoppingToken);
        }
    }
}

// 93. Task.Run vs direct async call (CPU-bound vs I/O-bound distinction)
await Task.Run(() => CpuIntensiveCalculation());   // GOOD for CPU-bound work, offloads to thread pool
await FetchFromDatabaseAsync();                     // I/O-bound - already async, no need to wrap in Task.Run

// 94. IAsyncEnumerable for streaming async results (C# 8+)
async IAsyncEnumerable<int> GenerateNumbersAsync()
{
    for (int i = 0; i < 10; i++) { await Task.Delay(100); yield return i; }
}
// Usage: await foreach (var num in GenerateNumbersAsync()) Console.WriteLine(num);

// 95. Interlocked for atomic operations without full locks
private int _counter = 0;
public void Increment() => Interlocked.Increment(ref _counter);
```

---

# Massive .NET Core Coding Interview Bank — 200+ Items from Simple to Advanced (Claude)

```csharp
// 96. Read/write text file
await File.WriteAllTextAsync("data.txt", "Hello World");
string content = await File.ReadAllTextAsync("data.txt");

// 97. Read file line by line (memory efficient for large files)
foreach (var line in File.ReadLines("large.txt")) { ProcessLine(line); }

// 98. JSON serialization (System.Text.Json)
var employee = new Employee { Name = "Raj", Salary = 50000 };
string json = JsonSerializer.Serialize(employee);
var deserialized = JsonSerializer.Deserialize<Employee>(json);

// 99. JSON with custom options (camelCase, ignore nulls)
var options = new JsonSerializerOptions { PropertyNamingPolicy = JsonNamingPolicy.CamelCase, DefaultIgnoreCondition = JsonIgnoreCondition.WhenWritingNull };
string jsonPretty = JsonSerializer.Serialize(employee, options);

// 100. Read/write CSV manually
var lines = new[] { "Name,Salary", "Raj,50000", "Priya,60000" };
await File.WriteAllLinesAsync("employees.csv", lines);

// 101. Streaming large file processing (avoid loading entire file into memory)
using var reader = new StreamReader("huge_file.txt");
string line;
while ((line = await reader.ReadLineAsync()) != null) { ProcessLine(line); }

// 102. Binary file read/write
await using var fs = new FileStream("data.bin", FileMode.Create);
await fs.WriteAsync(BitConverter.GetBytes(12345));

// 103. Copy/move/delete files safely
if (File.Exists("source.txt")) File.Copy("source.txt", "dest.txt", overwrite: true);

// 104. Directory traversal - find all .cs files recursively
var csFiles = Directory.EnumerateFiles(@"C:\Project", "*.cs", SearchOption.AllDirectories);

// 105. File watcher for monitoring changes
var watcher = new FileSystemWatcher(@"C:\Watched") { EnableRaisingEvents = true };
watcher.Changed += (s, e) => Console.WriteLine($"File changed: {e.Name}");
```

---

# Massive .NET Core Coding Interview Bank — 200+ Items from Simple to Advanced (Claude)

```csharp
// 106. Singleton
public sealed class Logger
{
    private static readonly Lazy<Logger> _instance = new(() => new Logger());
    public static Logger Instance => _instance.Value;
    private Logger() { }
}

// 107. Factory Method
public interface IShape { double Area(); }
public class Circle : IShape { public double Radius = 5; public double Area() => Math.PI * Radius * Radius; }
public class Square : IShape { public double Side = 4; public double Area() => Side * Side; }

public class ShapeFactory
{
    public IShape Create(string type) => type switch
    {
        "Circle" => new Circle(),
        "Square" => new Square(),
        _ => throw new ArgumentException($"Unknown shape type: {type}")
    };
}
// Usage: IShape shape = new ShapeFactory().Create("Circle"); double area = shape.Area();

// 108. Builder
public class Person { public string Name; public int Age; }
public class PersonBuilder
{
    private readonly Person _person = new();
    public PersonBuilder WithName(string name) { _person.Name = name; return this; }
    public PersonBuilder WithAge(int age) { _person.Age = age; return this; }
    public Person Build() => _person;
}
// Usage: var p = new PersonBuilder().WithName("Raj").WithAge(28).Build();

// 109. Strategy
public interface IDiscountStrategy { decimal Apply(decimal amount); }
public class VipDiscount : IDiscountStrategy { public decimal Apply(decimal amount) => amount * 0.8m; }

// 110. Observer (built-in via events, shown earlier); classic form:
public interface IObserver { void Update(string message); }
public class Publisher
{
    private List<IObserver> _observers = new();
    public void Subscribe(IObserver o) => _observers.Add(o);
    public void Notify(string msg) => _observers.ForEach(o => o.Update(msg));
}

// 111. Decorator
public interface ICoffee { decimal Cost(); }
public class SimpleCoffee : ICoffee { public decimal Cost() => 50; }
public class MilkDecorator : ICoffee
{
    private ICoffee _inner;
    public MilkDecorator(ICoffee inner) => _inner = inner;
    public decimal Cost() => _inner.Cost() + 10;
}

// 112. Adapter
public class LegacyLogger { public void WriteLog(string msg) { } }
public interface ILogger { void Log(string msg); }
public class LoggerAdapter : ILogger
{
    private LegacyLogger _legacy = new();
    public void Log(string msg) => _legacy.WriteLog(msg);
}

// 113. Repository + Unit of Work
public interface IRepository<T> where T : class
{
    void Add(T entity);
    IEnumerable<T> GetAll();
}

public class Repository<T> : IRepository<T> where T : class
{
    private readonly DbContext _context;
    private readonly DbSet<T> _dbSet;
    public Repository(DbContext context) { _context = context; _dbSet = context.Set<T>(); }
    public void Add(T entity) => _dbSet.Add(entity);
    public IEnumerable<T> GetAll() => _dbSet.ToList();
}

public class UnitOfWork : IDisposable
{
    private readonly DbContext _context;
    public IRepository<Employee> Employees { get; }

    public UnitOfWork(DbContext context)
    {
        _context = context;
        Employees = new Repository<Employee>(context);
    }

    public int Commit() => _context.SaveChanges();   // returns rows affected, commits ALL tracked changes across repositories
    public void Dispose() => _context.Dispose();
}
// Usage: unitOfWork.Employees.Add(newEmp); unitOfWork.Commit();

// 114. Facade
public class OrderFacade
{
    public void PlaceOrder() { CheckInventory(); ProcessPayment(); ShipOrder(); }
    private void CheckInventory() { } private void ProcessPayment() { } private void ShipOrder() { }
}

// 115. Chain of Responsibility
public abstract class ApprovalHandler
{
    protected ApprovalHandler Next;
    public void SetNext(ApprovalHandler next) => Next = next;
    public abstract void Handle(decimal amount);
}
public class ManagerApproval : ApprovalHandler
{
    public override void Handle(decimal amount)
    {
        if (amount <= 10000) Console.WriteLine("Approved by Manager");
        else Next?.Handle(amount);
    }
}
public class DirectorApproval : ApprovalHandler
{
    public override void Handle(decimal amount)
    {
        if (amount <= 50000) Console.WriteLine("Approved by Director");
        else Console.WriteLine("Escalated beyond approval chain");
    }
}
// Usage: var mgr = new ManagerApproval(); var dir = new DirectorApproval();
// mgr.SetNext(dir); mgr.Handle(30000);   // handled by Director

// 116. Command
public interface ICommand { void Execute(); }
public class SaveCommand : ICommand
{
    private readonly string _data;
    public SaveCommand(string data) => _data = data;
    public void Execute() => Console.WriteLine($"Saved: {_data}");
}
public class CommandInvoker
{
    private readonly List<ICommand> _history = new();
    public void ExecuteCommand(ICommand command) { command.Execute(); _history.Add(command); }
}
// Usage: var invoker = new CommandInvoker(); invoker.ExecuteCommand(new SaveCommand("report.docx"));

// 117. State
public interface IOrderState { void Next(OrderContext ctx); string Name { get; } }
public class PlacedState : IOrderState
{
    public string Name => "Placed";
    public void Next(OrderContext ctx) => ctx.State = new ShippedState();
}
public class ShippedState : IOrderState
{
    public string Name => "Shipped";
    public void Next(OrderContext ctx) => ctx.State = new DeliveredState();
}
public class DeliveredState : IOrderState
{
    public string Name => "Delivered";
    public void Next(OrderContext ctx) { /* terminal state, no further transition */ }
}
public class OrderContext { public IOrderState State { get; set; } = new PlacedState(); }
// Usage: var order = new OrderContext(); order.State.Next(order); // Placed -> Shipped

// 118. Template Method
public abstract class ReportBase
{
    public void Generate() { Fetch(); Format(); Export(); }
    protected abstract void Fetch();
    protected virtual void Format() { }
    protected abstract void Export();
}

// 119. Mediator (simplified, MediatR-style)
public class GetEmployeeQuery { public int EmpId; }
public interface IRequestHandler<TRequest, TResponse> { Task<TResponse> Handle(TRequest request); }
public class GetEmployeeHandler : IRequestHandler<GetEmployeeQuery, Employee>
{
    public Task<Employee> Handle(GetEmployeeQuery request) => Task.FromResult(new Employee { Name = "Raj" });
}
// In real MediatR usage: var employee = await _mediator.Send(new GetEmployeeQuery { EmpId = 1 });

// 120. Dependency Injection itself as a pattern (constructor injection)
public class OrderService
{
    private readonly ILogger _logger;
    public OrderService(ILogger logger) => _logger = logger;   // DIP in action
}
```

---

# Massive .NET Core Coding Interview Bank — 200+ Items from Simple to Advanced (Claude)

```csharp
// 121. Minimal API endpoint (modern, .NET 6+)
var app = WebApplication.Create();
app.MapGet("/employees/{id}", (int id) => Results.Ok(new Employee { Id = id }));
app.Run();

// 122. Traditional controller-based API
[ApiController]
[Route("api/[controller]")]
public class EmployeesController : ControllerBase
{
    [HttpGet]
    public IActionResult GetAll() => Ok(employees);

    [HttpGet("{id}")]
    public IActionResult GetById(int id)
    {
        var emp = employees.FirstOrDefault(e => e.Id == id);
        return emp == null ? NotFound() : Ok(emp);
    }
}

// 123. POST with model validation
public class CreateEmployeeDto
{
    [Required] public string Name { get; set; }
    [Range(18, 65)] public int Age { get; set; }
}

[HttpPost]
public IActionResult Create(CreateEmployeeDto dto)
{
    if (!ModelState.IsValid) return BadRequest(ModelState);
    return CreatedAtAction(nameof(GetById), new { id = 1 }, dto);
}

// 124. PUT for full update
[HttpPut("{id}")]
public IActionResult Update(int id, UpdateEmployeeDto dto)
{
    var emp = employees.FirstOrDefault(e => e.Id == id);
    if (emp == null) return NotFound();
    emp.Name = dto.Name;
    return NoContent();
}

// 125. PATCH for partial update using JsonPatchDocument
[HttpPatch("{id}")]
public IActionResult Patch(int id, JsonPatchDocument<Employee> patchDoc)
{
    var emp = employees.FirstOrDefault(e => e.Id == id);
    if (emp == null) return NotFound();
    patchDoc.ApplyTo(emp, ModelState);
    return NoContent();
}

// 126. DELETE endpoint
[HttpDelete("{id}")]
public IActionResult Delete(int id)
{
    var emp = employees.FirstOrDefault(e => e.Id == id);
    if (emp == null) return NotFound();
    employees.Remove(emp);
    return NoContent();
}

// 127. Custom middleware
public class RequestLoggingMiddleware
{
    private readonly RequestDelegate _next;
    public RequestLoggingMiddleware(RequestDelegate next) => _next = next;
    public async Task InvokeAsync(HttpContext context)
    {
        Console.WriteLine($"Request: {context.Request.Path}");
        await _next(context);
    }
}

// 128. Global exception handling filter
public class GlobalExceptionFilter : IExceptionFilter
{
    public void OnException(ExceptionContext context)
    {
        context.Result = new ObjectResult(new { error = context.Exception.Message }) { StatusCode = 500 };
        context.ExceptionHandled = true;
    }
}

// 129. Custom action filter for logging
public class LogActionFilter : ActionFilterAttribute
{
    public override void OnActionExecuting(ActionExecutingContext context) => Console.WriteLine("Action starting");
}

// 130. Dependency injection registration (all lifetimes)
builder.Services.AddTransient<IEmailService, EmailService>();
builder.Services.AddScoped<IOrderService, OrderService>();
builder.Services.AddSingleton<ICacheService, CacheService>();

// 131. Swagger/OpenAPI setup
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen();
app.UseSwagger();
app.UseSwaggerUI();

// 132. API versioning
[ApiVersion("1.0")]
[Route("api/v{version:apiVersion}/employees")]
public class EmployeesV1Controller : ControllerBase { }

// 133. Model binding from multiple sources
[HttpGet]
public IActionResult Search([FromQuery] string name, [FromHeader] string apiKey) => Ok();

// 134. File upload endpoint
[HttpPost("upload")]
public async Task<IActionResult> Upload(IFormFile file)
{
    using var stream = new FileStream(Path.Combine("uploads", file.FileName), FileMode.Create);
    await file.CopyToAsync(stream);
    return Ok();
}

// 135. Response caching
[HttpGet]
[ResponseCache(Duration = 60)]
public IActionResult GetProducts() => Ok(products);

// 136. Rate limiting (built-in .NET 7+)
builder.Services.AddRateLimiter(options =>
    options.AddFixedWindowLimiter("fixed", opt => { opt.PermitLimit = 10; opt.Window = TimeSpan.FromMinutes(1); }));

// 137. Health checks endpoint
builder.Services.AddHealthChecks().AddSqlServer(connectionString);
app.MapHealthChecks("/health");

// 138. Custom model binder
public class CommaSeparatedListBinder : IModelBinder
{
    public Task BindModelAsync(ModelBindingContext bindingContext)
    {
        var value = bindingContext.ValueProvider.GetValue(bindingContext.ModelName).FirstValue;
        bindingContext.Result = ModelBindingResult.Success(value?.Split(','));
        return Task.CompletedTask;
    }
}

// 139. Global route prefix + API conventions
builder.Services.AddControllers(options => options.Conventions.Add(new RouteTokenTransformerConvention(new SlugifyParameterTransformer())));

// 140. Returning different status codes based on outcome (result pattern)
[HttpPost]
public IActionResult Process(RequestDto dto)
{
    var result = _service.Process(dto);
    return result.IsSuccess ? Ok(result.Value) : Problem(detail: result.Error, statusCode: 400);
}
```

---

# Massive .NET Core Coding Interview Bank — 200+ Items from Simple to Advanced (Claude)

```csharp
// 141. Typed HttpClient
builder.Services.AddHttpClient<IWeatherApiClient, WeatherApiClient>(c => c.BaseAddress = new Uri("https://api.weather.com/"));

// 142. GET with query parameters
var response = await httpClient.GetAsync($"employees?department={dept}&active=true");

// 143. POST with JSON body
var response = await httpClient.PostAsJsonAsync("employees", newEmployee);

// 144. Handling non-success status codes gracefully
var response = await httpClient.GetAsync("employees/999");
if (!response.IsSuccessStatusCode)
{
    var error = await response.Content.ReadAsStringAsync();
    throw new ApplicationException($"API call failed: {response.StatusCode} - {error}");
}

// 145. Setting custom headers per-request
var request = new HttpRequestMessage(HttpMethod.Get, "employees");
request.Headers.Add("X-Custom-Header", "value");
var response = await httpClient.SendAsync(request);

// 146. Downloading a file/stream
using var stream = await httpClient.GetStreamAsync("files/report.pdf");
using var fileStream = File.Create("report.pdf");
await stream.CopyToAsync(fileStream);

// 147. Timeout configuration
httpClient.Timeout = TimeSpan.FromSeconds(30);

// 148. Retry with Polly
var retryPolicy = Policy.Handle<HttpRequestException>().WaitAndRetryAsync(3, i => TimeSpan.FromSeconds(i));
await retryPolicy.ExecuteAsync(() => httpClient.GetAsync("employees"));

// 149. Parallel API calls with result aggregation
var tasks = deptIds.Select(id => httpClient.GetFromJsonAsync<Department>($"departments/{id}"));
var departments = await Task.WhenAll(tasks);

// 150. Attaching a Bearer token to every request via a delegating handler
public class AuthHeaderHandler : DelegatingHandler
{
    protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken ct)
    {
        request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", GetToken());
        return base.SendAsync(request, ct);
    }
}
```

---

# Massive .NET Core Coding Interview Bank — 200+ Items from Simple to Advanced (Claude)

> Note: in items below, `builder` refers to the `ModelBuilder` parameter inside `OnModelCreating(ModelBuilder builder)` (i.e., `builder.Entity<T>()...`), which is a different `builder` than the `WebApplicationBuilder` used in `Program.cs` (`builder.Services.Add...`) in other categories.

```csharp
// 151. DbContext definition
public class AppDbContext : DbContext
{
    public DbSet<Employee> Employees { get; set; }
    public DbSet<Department> Departments { get; set; }
    protected override void OnModelCreating(ModelBuilder builder)
    {
        builder.Entity<Employee>().HasOne<Department>().WithMany().HasForeignKey(e => e.DeptId);
    }
}

// 152. Fluent API configuration
builder.Entity<Employee>(entity =>
{
    entity.Property(e => e.Name).IsRequired().HasMaxLength(100);
    entity.HasIndex(e => e.Email).IsUnique();
});

// 153. Migrations (CLI commands, not C# but essential)
// dotnet ef migrations add InitialCreate
// dotnet ef database update

// 154. Seed data via HasData
builder.Entity<Department>().HasData(new Department { DeptId = 1, DeptName = "IT" });

// 155. One-to-many relationship configuration
public class Department { public int DeptId; public List<Employee> Employees { get; set; } = new(); }
public class Employee { public int EmpId; public int DeptId; public Department Department { get; set; } }

// 156. Many-to-many relationship (EF Core 5+, implicit join table)
public class Student { public List<Course> Courses { get; set; } = new(); }
public class Course { public List<Student> Students { get; set; } = new(); }

// 157. Optimistic concurrency with a RowVersion column
public class Product { public byte[] RowVersion { get; set; } }
// EF Core throws DbUpdateConcurrencyException if RowVersion doesn't match on SaveChanges

// 158. Global query filter for soft delete
builder.Entity<Employee>().HasQueryFilter(e => !e.IsDeleted);

// 159. Value converters (store enum as string instead of int)
builder.Entity<Order>().Property(o => o.Status).HasConversion<string>();

// 160. Owned types (value objects mapped to same table)
builder.Entity<Employee>().OwnsOne(e => e.Address, a => { a.Property(x => x.City).HasColumnName("City"); });

// 161. Raw SQL for complex reporting query
var result = await context.Database.SqlQuery<EmployeeReport>($"SELECT EmpId, Name FROM Employees WHERE Salary > {minSalary}").ToListAsync();

// 162. Interceptors for logging/auditing all SaveChanges calls
public class AuditInterceptor : SaveChangesInterceptor
{
    public override InterceptionResult<int> SavingChanges(DbContextEventData eventData, InterceptionResult<int> result)
    {
        Console.WriteLine("SaveChanges called");
        return result;
    }
}

// 163. Compiled queries for high-performance repeated queries
private static readonly Func<AppDbContext, int, Task<Employee>> _getById =
    EF.CompileAsyncQuery((AppDbContext ctx, int id) => ctx.Employees.FirstOrDefault(e => e.EmpId == id));

// 164. DbContext pooling for high-throughput scenarios
builder.Services.AddDbContextPool<AppDbContext>(options => options.UseSqlServer(connectionString));

// 165. Testing with in-memory database provider
var options = new DbContextOptionsBuilder<AppDbContext>().UseInMemoryDatabase("TestDb").Options;
using var context = new AppDbContext(options);
```

---

# Massive .NET Core Coding Interview Bank — 200+ Items from Simple to Advanced (Claude)

```csharp
// 166. Constructor injection (standard pattern)
public class OrderController : ControllerBase
{
    private readonly IOrderService _orderService;
    public OrderController(IOrderService orderService) => _orderService = orderService;
}

// 167. Registering multiple implementations, resolving all
builder.Services.AddScoped<INotifier, EmailNotifier>();
builder.Services.AddScoped<INotifier, SmsNotifier>();
// Inject IEnumerable<INotifier> to get both

// 168. Factory pattern via DI (resolving a service at runtime based on a key)
public class NotifierFactory
{
    private readonly IServiceProvider _provider;
    public NotifierFactory(IServiceProvider provider) => _provider = provider;
    public INotifier GetNotifier(string type) => type switch
    {
        "Email" => _provider.GetRequiredService<EmailNotifier>(),
        "SMS" => _provider.GetRequiredService<SmsNotifier>(),
        _ => throw new ArgumentException()
    };
}

// 169. Options pattern for strongly-typed configuration
public class SmtpSettings { public string Host { get; set; } public int Port { get; set; } }
builder.Services.Configure<SmtpSettings>(builder.Configuration.GetSection("Smtp"));
// Injected as IOptions<SmtpSettings>

// 170. Scoped service lifetime demonstration/gotcha
public class ScopedService { public Guid Id = Guid.NewGuid(); }
// Two requests to the same controller within the SAME HTTP request get the SAME instance;
// a NEW HTTP request gets a NEW instance

// 171. Avoiding captive dependency (singleton depending on scoped service - BAD)
// builder.Services.AddSingleton<MySingleton>();       // BAD if MySingleton takes a scoped DbContext
// Fix: inject IServiceScopeFactory and create a scope manually when needed

// 172. Manual service resolution (service locator - use sparingly)
var service = app.Services.GetRequiredService<IEmployeeService>();

// 173. Decorating a service using DI (wrap existing registration)
builder.Services.AddScoped<IOrderService, OrderService>();
builder.Services.Decorate<IOrderService, CachedOrderServiceDecorator>();   // requires Scrutor package

// 174. Named/keyed services (.NET 8+)
builder.Services.AddKeyedScoped<INotifier, EmailNotifier>("email");
builder.Services.AddKeyedScoped<INotifier, SmsNotifier>("sms");
// Injected via [FromKeyedServices("email")]

// 175. Testing with DI - swapping real service for a mock in a test host
var factory = new WebApplicationFactory<Program>().WithWebHostBuilder(builder =>
    builder.ConfigureServices(services => services.AddScoped<IEmailService, FakeEmailService>()));
```

---

# Massive .NET Core Coding Interview Bank — 200+ Items from Simple to Advanced (Claude)

```csharp
// 176. Basic xUnit test
public class CalculatorTests
{
    [Fact]
    public void Add_TwoNumbers_ReturnsSum()
    {
        var calculator = new Calculator();
        int result = calculator.Add(2, 3);
        Assert.Equal(5, result);
    }
}

// 177. Theory with multiple test cases
[Theory]
[InlineData(2, 3, 5)]
[InlineData(-1, 1, 0)]
[InlineData(0, 0, 0)]
public void Add_VariousInputs_ReturnsExpectedSum(int a, int b, int expected)
{
    Assert.Equal(expected, new Calculator().Add(a, b));
}

// 178. Mocking a dependency with Moq
[Fact]
public async Task GetEmployee_ValidId_ReturnsEmployee()
{
    var mockRepo = new Mock<IEmployeeRepository>();
    mockRepo.Setup(r => r.GetByIdAsync(1)).ReturnsAsync(new Employee { Name = "Raj" });

    var service = new EmployeeService(mockRepo.Object);
    var result = await service.GetEmployeeAsync(1);

    Assert.Equal("Raj", result.Name);
}

// 179. Verifying a method was called (behavior verification)
mockRepo.Verify(r => r.SaveAsync(It.IsAny<Employee>()), Times.Once);

// 180. Testing exception is thrown
[Fact]
public void Withdraw_InsufficientFunds_ThrowsException()
{
    var account = new BankAccount();
    Assert.Throws<InsufficientFundsException>(() => account.Withdraw(1000));
}

// 181. Testing async exceptions
[Fact]
public async Task GetEmployee_InvalidId_ThrowsNotFoundException()
{
    await Assert.ThrowsAsync<NotFoundException>(() => service.GetEmployeeAsync(-1));
}

// 182. Test setup/teardown with constructor + IDisposable
public class DatabaseTests : IDisposable
{
    private readonly AppDbContext _context;
    public DatabaseTests() { _context = CreateInMemoryContext(); SeedData(); }
    public void Dispose() => _context.Dispose();
}

// 183. Integration test using WebApplicationFactory
public class EmployeeApiTests : IClassFixture<WebApplicationFactory<Program>>
{
    private readonly HttpClient _client;
    public EmployeeApiTests(WebApplicationFactory<Program> factory) => _client = factory.CreateClient();

    [Fact]
    public async Task GetEmployees_ReturnsSuccessStatusCode()
    {
        var response = await _client.GetAsync("/api/employees");
        response.EnsureSuccessStatusCode();
    }
}

// 184. FluentAssertions for more readable assertions (popular alternative to Assert.*)
result.Should().NotBeNull();
result.Name.Should().Be("Raj");
list.Should().HaveCount(3).And.Contain(x => x.Name == "Raj");

// 185. Testing with AutoFixture for generating test data automatically
var fixture = new Fixture();
var employee = fixture.Create<Employee>();   // auto-populates all properties with random valid values
```

---

# Massive .NET Core Coding Interview Bank — 200+ Items from Simple to Advanced (Claude)

```csharp
// 186. Implement a simple in-memory rate limiter
public class RateLimiter
{
    private readonly Dictionary<string, Queue<DateTime>> _requests = new();
    private readonly int _limit; private readonly TimeSpan _window;
    public RateLimiter(int limit, TimeSpan window) { _limit = limit; _window = window; }

    public bool IsAllowed(string clientId)
    {
        if (!_requests.ContainsKey(clientId)) _requests[clientId] = new Queue<DateTime>();
        var queue = _requests[clientId];
        while (queue.Count > 0 && DateTime.UtcNow - queue.Peek() > _window) queue.Dequeue();
        if (queue.Count >= _limit) return false;
        queue.Enqueue(DateTime.UtcNow);
        return true;
    }
}

// 187. Implement a simple LRU Cache
public class LRUCache<TKey, TValue>
{
    private readonly int _capacity;
    private readonly Dictionary<TKey, LinkedListNode<(TKey, TValue)>> _map = new();
    private readonly LinkedList<(TKey, TValue)> _list = new();
    public LRUCache(int capacity) => _capacity = capacity;

    public TValue Get(TKey key)
    {
        if (!_map.TryGetValue(key, out var node)) return default;
        _list.Remove(node); _list.AddFirst(node);
        return node.Value.Item2;
    }

    public void Put(TKey key, TValue value)
    {
        if (_map.ContainsKey(key)) _list.Remove(_map[key]);
        else if (_map.Count >= _capacity) { _map.Remove(_list.Last.Value.Item1); _list.RemoveLast(); }
        var newNode = new LinkedListNode<(TKey, TValue)>((key, value));
        _list.AddFirst(newNode);
        _map[key] = newNode;
    }
}

// 188. Simple event-driven order processing pipeline
public class OrderPipeline
{
    private List<Func<Order, Task>> _steps = new();
    public OrderPipeline AddStep(Func<Order, Task> step) { _steps.Add(step); return this; }
    public async Task RunAsync(Order order) { foreach (var step in _steps) await step(order); }
}

// 189. Implement a basic circuit breaker manually
public class SimpleCircuitBreaker
{
    private int _failureCount = 0;
    private DateTime _openedAt;
    private bool _isOpen = false;
    private readonly int _threshold = 3;
    private readonly TimeSpan _resetAfter = TimeSpan.FromSeconds(30);

    public async Task<T> ExecuteAsync<T>(Func<Task<T>> action)
    {
        if (_isOpen && DateTime.UtcNow - _openedAt < _resetAfter) throw new Exception("Circuit is open");
        try
        {
            var result = await action();
            _failureCount = 0; _isOpen = false;
            return result;
        }
        catch
        {
            _failureCount++;
            if (_failureCount >= _threshold) { _isOpen = true; _openedAt = DateTime.UtcNow; }
            throw;
        }
    }
}

// 190. Implement pagination helper with metadata
public class PagedResult<T>
{
    public List<T> Items { get; set; }
    public int TotalCount { get; set; }
    public int PageNumber { get; set; }
    public int PageSize { get; set; }
    public int TotalPages => (int)Math.Ceiling(TotalCount / (double)PageSize);
}
static PagedResult<T> Paginate<T>(IQueryable<T> query, int page, int pageSize) => new()
{
    Items = query.Skip((page - 1) * pageSize).Take(pageSize).ToList(),
    TotalCount = query.Count(),
    PageNumber = page,
    PageSize = pageSize
};

// 191. Implement simple in-memory job queue with background processing
public class InMemoryJobQueue : BackgroundService
{
    private readonly Channel<Func<Task>> _queue = Channel.CreateUnbounded<Func<Task>>();
    public void Enqueue(Func<Task> job) => _queue.Writer.TryWrite(job);
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        await foreach (var job in _queue.Reader.ReadAllAsync(stoppingToken)) await job();
    }
}

// 192. Result<T> pattern for avoiding exceptions as control flow
public class Result<T>
{
    public bool IsSuccess { get; }
    public T Value { get; }
    public string Error { get; }
    private Result(bool success, T value, string error) { IsSuccess = success; Value = value; Error = error; }
    public static Result<T> Success(T value) => new(true, value, null);
    public static Result<T> Failure(string error) => new(false, default, error);
}

// 193. Implementing a simple validation pipeline (chain of validators)
public interface IValidator<T> { List<string> Validate(T entity); }
public class EmployeeValidator : IValidator<Employee>
{
    public List<string> Validate(Employee e)
    {
        var errors = new List<string>();
        if (string.IsNullOrEmpty(e.Name)) errors.Add("Name is required");
        if (e.Salary <= 0) errors.Add("Salary must be positive");
        return errors;
    }
}

// 194. Implement a simple in-memory feature flag checker
public class FeatureFlags
{
    private readonly HashSet<string> _enabled = new() { "NewCheckout", "DarkMode" };
    public bool IsEnabled(string feature) => _enabled.Contains(feature);
}

// 195. Idempotency key pattern for safe API retries
public class IdempotencyService
{
    private readonly ConcurrentDictionary<string, object> _processedKeys = new();
    public bool TryProcess(string idempotencyKey, out object cachedResult)
        => _processedKeys.TryGetValue(idempotencyKey, out cachedResult);
    public void StoreResult(string key, object result) => _processedKeys[key] = result;
}

// 196. Implement a simple health check aggregator
public class CompositeHealthCheck
{
    private List<Func<Task<bool>>> _checks = new();
    public void AddCheck(Func<Task<bool>> check) => _checks.Add(check);
    public async Task<bool> IsHealthyAsync()
    {
        var results = await Task.WhenAll(_checks.Select(c => c()));
        return results.All(r => r);
    }
}

// 197. Implement soft delete with a base entity pattern
public abstract class SoftDeletableEntity { public bool IsDeleted { get; set; } public DateTime? DeletedAt { get; set; } }
public class Employee : SoftDeletableEntity { public string Name; }
public void SoftDelete(Employee e) { e.IsDeleted = true; e.DeletedAt = DateTime.UtcNow; }

// 198. Simple audit trail interceptor pattern
public class AuditableEntity { public DateTime CreatedAt; public string CreatedBy; public DateTime? UpdatedAt; public string UpdatedBy; }

// 199. Implement basic string-based query filter parser (mini query language)
public static IQueryable<T> ApplyFilter<T>(IQueryable<T> query, string field, string op, object value)
{
    var param = Expression.Parameter(typeof(T), "x");
    var property = Expression.Property(param, field);
    var constant = Expression.Constant(value);
    Expression comparison = op switch
    {
        "eq" => Expression.Equal(property, constant),
        "gt" => Expression.GreaterThan(property, constant),
        "lt" => Expression.LessThan(property, constant),
        _ => throw new NotSupportedException()
    };
    var lambda = Expression.Lambda<Func<T, bool>>(comparison, param);
    return query.Where(lambda);
}

// 200. Implement a simple in-memory pub/sub event bus
public class EventBus
{
    private readonly Dictionary<Type, List<Delegate>> _handlers = new();
    public void Subscribe<TEvent>(Action<TEvent> handler)
    {
        if (!_handlers.ContainsKey(typeof(TEvent))) _handlers[typeof(TEvent)] = new();
        _handlers[typeof(TEvent)].Add(handler);
    }
    public void Publish<TEvent>(TEvent evt)
    {
        if (_handlers.TryGetValue(typeof(TEvent), out var handlers))
            foreach (Action<TEvent> handler in handlers) handler(evt);
    }
}
```

---

## Final Prep Checklist

- [ ] Can write FizzBuzz, palindrome check, and prime check without hesitation
- [ ] Can explain and implement the Singleton, Strategy, and Repository patterns from memory
- [ ] Can build a full CRUD Web API controller with validation and proper status codes
- [ ] Can explain async/await deadlock scenarios and how ConfigureAwait/proper await avoids them
- [ ] Can implement a basic LRU cache or rate limiter live — common senior-level "mini system design" coding tasks
- [ ] Comfortable registering and reasoning about DI lifetimes (Transient/Scoped/Singleton) including the captive dependency gotcha
- [ ] Can write and explain a unit test using Moq for a service with a repository dependency

<!-- examples:start -->
## More examples & practice

The bank gives short snippets and one-line comments. These examples turn six of those comments into complete, realistic code with the result you should expect: captive dependencies, cancellation, validation, concurrency, thread safety and soft delete.

### Example 1 — Captive dependency: a hosted service that needs a scoped DbContext
Items 92 and 171 say "inject `IServiceScopeFactory`". Here is the full pattern. `BackgroundService` is a singleton, but `AppDbContext` is scoped, so the service creates a scope for each run.
```csharp
public class StaleProductCleaner(IServiceScopeFactory scopeFactory,
                                 ILogger<StaleProductCleaner> logger) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        using var timer = new PeriodicTimer(TimeSpan.FromMinutes(5));
        while (await timer.WaitForNextTickAsync(stoppingToken))
        {
            using var scope = scopeFactory.CreateScope();            // new scope per run
            var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();

            var cutoff = DateTime.UtcNow.AddDays(-30);
            int removed = await db.Products
                .Where(p => p.LastSoldOn < cutoff)
                .ExecuteDeleteAsync(stoppingToken);                  // EF Core 7+

            logger.LogInformation("Removed {Count} stale products", removed);
        }
    }
}

// Program.cs
builder.Services.AddDbContext<AppDbContext>(o => o.UseSqlServer(connectionString));
builder.Services.AddHostedService<StaleProductCleaner>();
```
```text
info: StaleProductCleaner[0]
      Removed 12 stale products
```
**Why it matters:** If the constructor took `AppDbContext` directly, the app would fail at startup in Development with "Cannot consume scoped service 'AppDbContext' from singleton ...", because scope validation is on. In production the context would live for the whole app and never be disposed.

### Example 2 — Cancel work after a timeout
Item 84 shows `ThrowIfCancellationRequested`. This version cancels automatically after one second and handles the exception.
```csharp
static async Task<int> SlowWorkAsync(CancellationToken ct)
{
    for (int i = 1; i <= 10; i++)
    {
        await Task.Delay(300, ct);          // throws when the token is cancelled
        Console.WriteLine($"step {i}");
    }
    return 10;
}

using var cts = new CancellationTokenSource();
cts.CancelAfter(TimeSpan.FromSeconds(1));

try
{
    int steps = await SlowWorkAsync(cts.Token);
    Console.WriteLine($"finished {steps}");
}
catch (OperationCanceledException)
{
    Console.WriteLine("cancelled");
}
```
```text
step 1
step 2
step 3
cancelled
```
> [!TIP]
> In ASP.NET Core, add a `CancellationToken ct` parameter to an endpoint and pass it down. It is cancelled when the client disconnects, so the database call stops too.

### Example 3 — What the client sees when validation fails (item 123)
The bank shows the DTO and `ModelState.IsValid`. With `[ApiController]`, the check runs automatically and returns a standard problem response.
```csharp
public class CreateEmployeeDto
{
    [Required] public string Name { get; set; } = "";
    [Range(18, 65)] public int Age { get; set; }
}

[ApiController]
[Route("api/[controller]")]
public class EmployeesController : ControllerBase
{
    [HttpPost]
    public IActionResult Create(CreateEmployeeDto dto)   // no ModelState check needed
        => CreatedAtAction(nameof(Create), new { id = 1 }, dto);
}
```
Request: `POST /api/employees` with body `{ "name": "", "age": 12 }`
```json
{
  "type": "https://tools.ietf.org/html/rfc9110#section-15.5.1",
  "title": "One or more validation errors occurred.",
  "status": 400,
  "errors": {
    "Name": [ "The Name field is required." ],
    "Age": [ "The field Age must be between 18 and 65." ]
  },
  "traceId": "00-8f1c...-01"
}
```
**Why it matters:** The action body never runs for bad input. In a minimal API on .NET 8 you must validate yourself (for example with `Results.ValidationProblem(errors)`).

### Example 4 — Optimistic concurrency end to end (item 157)
Two users edit the same product. The second save must fail instead of silently overwriting the first.
```csharp
public class Product
{
    public int Id { get; set; }
    public string Name { get; set; } = "";
    public decimal Price { get; set; }
    [Timestamp] public byte[] RowVersion { get; set; } = [];   // SQL Server rowversion
}
public record UpdatePriceDto(decimal Price, byte[] RowVersion);

app.MapPut("/products/{id:int}", async (int id, UpdatePriceDto dto, AppDbContext db) =>
{
    var product = await db.Products.FindAsync(id);
    if (product is null) return Results.NotFound();

    // tell EF which version the client originally read
    db.Entry(product).Property(p => p.RowVersion).OriginalValue = dto.RowVersion;
    product.Price = dto.Price;

    try
    {
        await db.SaveChangesAsync();
        return Results.Ok(product);
    }
    catch (DbUpdateConcurrencyException)
    {
        return Results.Conflict(new { message = "The product was changed by someone else. Reload and retry." });
    }
});
```
```sql
-- SQL EF Core sends (0 rows affected means a conflict)
UPDATE [Products] SET [Price] = @p0
OUTPUT INSERTED.[RowVersion]
WHERE [Id] = @p1 AND [RowVersion] = @p2;
```
```json
{ "message": "The product was changed by someone else. Reload and retry." }
```
**Why it matters:** The status code is `409 Conflict`. The client re-reads the row to get the new `RowVersion` and decides what to do.

### Example 5 — Interlocked vs a plain increment (item 95)
`counter++` is read, add, write: three steps. Two threads can read the same value and lose an update.
```csharp
int unsafeCount = 0;
int safeCount = 0;

Parallel.For(0, 100_000, _ =>
{
    unsafeCount++;                          // race condition
    Interlocked.Increment(ref safeCount);   // atomic
});

Console.WriteLine($"unsafe: {unsafeCount}");
Console.WriteLine($"safe:   {safeCount}");
```
```text
unsafe: 97814      (different on every run, usually below 100000)
safe:   100000
```
**Why it matters:** `Interlocked` is a single atomic CPU operation, cheaper than a `lock` for one counter. For several fields that must change together, use `lock`.

### Example 6 — Soft delete with a global query filter (item 158)
Deleted rows should vanish from normal queries but remain reachable for admin screens.
```csharp
public class Employee
{
    public int EmpId { get; set; }
    public string Name { get; set; } = "";
    public bool IsDeleted { get; set; }
}

// In OnModelCreating(ModelBuilder builder)
builder.Entity<Employee>().HasQueryFilter(e => !e.IsDeleted);

var active  = await db.Employees.ToListAsync();                         // filter applied
var deleted = await db.Employees.IgnoreQueryFilters()
                                .Where(e => e.IsDeleted)
                                .ToListAsync();                         // admin view
Console.WriteLine($"{active.Count} active, {deleted.Count} deleted");
```
```sql
-- first query
SELECT [e].[EmpId], [e].[IsDeleted], [e].[Name]
FROM [Employees] AS [e]
WHERE [e].[IsDeleted] = CAST(0 AS bit)
```
```text
2 active, 1 deleted
```
> [!WARNING]
> Raw SQL and `ExecuteDelete` do not hide anything on their own. Also, deleting should set `IsDeleted = true` (for example in a `SaveChangesInterceptor`), not remove the row.

### Practice
1. Why does `FetchDataAsync().Result` usually not deadlock in ASP.NET Core, but still should be avoided?
   **Answer:** ASP.NET Core has no `SynchronizationContext`, so the classic deadlock does not occur. It still blocks a thread-pool thread, which hurts scalability, and wraps errors in `AggregateException`. Use `await`.
2. Register two `INotifier` implementations with keys and inject the email one into a minimal API endpoint.
   **Answer:** `builder.Services.AddKeyedScoped<INotifier, EmailNotifier>("email");` then `app.MapPost("/send", ([FromKeyedServices("email")] INotifier n) => n.Send("hi"));`
3. Change Example 2 so the work also stops when the HTTP client disconnects.
   **Answer:** link the tokens: `using var linked = CancellationTokenSource.CreateLinkedTokenSource(requestAborted, cts.Token);` and pass `linked.Token` (where `requestAborted` is the endpoint's `CancellationToken` parameter).
<!-- examples:end -->
