<!-- part: Interview Q&A -->
# difference between” C# interview questions with answer (Qwen)
> From your notes · differences · Qwen · updated 7 Aug 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> 33 "difference between" C# interview questions with answers: ten LINQ pairs (First/Single, IEnumerable/IQueryable, deferred execution), ten language pairs (var/dynamic, ref/out, abstract/interface, override/new), collections, Task/Thread, Dispose/Finalizer and throw/throw ex. The key idea is knowing the exact behavior that separates each pair.

```mermaid
flowchart LR
    Q["C# differences"] --> L["LINQ"]
    Q --> C["Language"]
    Q --> K["Collections"]
    Q --> A["Async"]
    Q --> R["Resources and errors"]
    L --> L1["First vs Single"]
    L --> L2["IEnumerable vs IQueryable"]
    L --> L3["Deferred vs immediate"]
    C --> C1["const vs readonly"]
    C --> C2["abstract vs interface"]
    C --> C3["override vs new"]
    K --> K1["Array vs List"]
    K --> K2["HashSet vs List"]
    A --> A1["Task vs Thread"]
    A --> A2["async void vs Task"]
    R --> R1["Dispose vs Finalizer"]
    R --> R2["throw vs throw ex"]
```

### Key points
- **First vs Single**: First returns the first match; Single throws if there is not exactly one. OrDefault variants return default on empty.
- **Cast vs OfType**: Cast throws on a bad item; OfType skips items of other types.
- **Select vs SelectMany**: SelectMany flattens nested collections into one sequence.
- **IEnumerable vs IQueryable**: IEnumerable filters in memory; IQueryable lets the provider translate to SQL.
- **Deferred execution**: a query runs when enumerated; ToList, ToArray and Count run it immediately.
- **const vs readonly**: const is compile-time; readonly can be set in a constructor.
- **ref vs out**: ref must be initialized before the call; out must be assigned inside the method.
- **override vs new**: override is polymorphic; new hides the base member, so a Base reference calls Base.
- **Abstract class vs interface**: abstract class holds state and constructors; a class can implement many interfaces.
- **Dispose vs Finalizer**: Dispose is deterministic; the finalizer runs at GC time. Use `throw;` not `throw ex;` to keep the stack trace.

### Quick example
```csharp
var numbers = new List<int> { 1, 2, 3 };
var lazy = numbers.Where(x => x > 1);            // deferred
var snapshot = numbers.Where(x => x > 1).ToList(); // immediate
numbers.Add(4);
Console.WriteLine(string.Join(",", lazy));       // 2,3,4
Console.WriteLine(string.Join(",", snapshot));   // 2,3
Console.WriteLine(numbers.FirstOrDefault(x => x > 10)); // 0
// numbers.Single(x => x > 1) would throw InvalidOperationException
```

> [!TIP]
> Quote the exact behavior for empty and multiple results (First vs Single) and when a query actually executes; that detail separates strong LINQ answers.
<!-- visual:end -->

Sure — here are common **“difference between” C# interview questions with answers**, especially useful if you are preparing for C# / .NET interviews.

---

# 1. LINQ Differences in C#

## 1. `First` vs `FirstOrDefault` vs `Single` vs `SingleOrDefault`

### Answer

| Method | No elements | One element | More than one element |
|---|---|---|---|
| `First()` | Throws exception | Returns first | Returns first |
| `FirstOrDefault()` | Returns default | Returns first | Returns first |
| `Single()` | Throws exception | Returns only element | Throws exception |
| `SingleOrDefault()` | Returns default | Returns only element | Throws exception |

### Example

```csharp
List<int> numbers = new List<int> { 1, 2, 3 };

var a = numbers.First(x => x > 1);              // 2
var b = numbers.FirstOrDefault(x => x > 10);    // 0
var c = numbers.Single(x => x == 2);            // 2
var d = numbers.SingleOrDefault(x => x > 1);    // Exception
```

### When to use

```csharp
FirstOrDefault()   // when 0, 1, or many results are possible
SingleOrDefault()  // when you expect only 0 or 1 result
```

---

## 2. `Where` vs `OfType`

### Answer

`Where` filters elements using a condition.

`OfType` filters elements by type.

### Example

```csharp
List<object> items = new List<object> { 1, "hello", 2, true };

var numbers = items.OfType<int>();

foreach (var item in numbers)
{
    Console.WriteLine(item);
}
```

Output:

```text
1
2
```

Same thing using `Where`:

```csharp
var numbers = items.Where(x => x is int)
                   .Cast<int>();
```

### Summary

```csharp
Where()     // filters by condition
OfType<T>() // filters by type
```

---

## 3. `Cast` vs `OfType`

### Answer

`Cast<T>` tries to cast every item to the given type.

If any item cannot be cast, it throws an exception.

`OfType<T>` only returns items that can be cast to that type.

### Example

```csharp
List<object> items = new List<object> { 1, "hello", 2 };

var castResult = items.Cast<int>();      // Exception because "hello" is not int
var ofTypeResult = items.OfType<int>();  // Returns 1 and 2
```

### Summary

```csharp
Cast<T>()    // throws if invalid cast exists
OfType<T>()  // ignores invalid types
```

---

## 4. `Select` vs `SelectMany`

### Answer

`Select` projects each item into one result.

`SelectMany` flattens multiple collections into one collection.

### Example

```csharp
List<string> sentences = new List<string>
{
    "Hello world",
    "C# is great"
};

var words = sentences.SelectMany(s => s.Split(' '));

foreach (var word in words)
{
    Console.WriteLine(word);
}
```

Output:

```text
Hello
world
C#
is
great
```

Using `Select`:

```csharp
var arrays = sentences.Select(s => s.Split(' '));
```

This gives you:

```text
IEnumerable<string[]>
```

Using `SelectMany`:

```csharp
var words = sentences.SelectMany(s => s.Split(' '));
```

This gives you:

```text
IEnumerable<string>
```

### Summary

```csharp
Select()     // one result per item
SelectMany() // flattens collections
```

---

## 5. `Any` vs `All` vs `Contains`

### Answer

| Method | Purpose |
|---|---|
| `Any()` | Checks if at least one element satisfies a condition |
| `All()` | Checks if all elements satisfy a condition |
| `Contains()` | Checks if a specific value exists |

### Example

```csharp
List<int> numbers = new List<int> { 1, 2, 3, 4 };

bool anyGreaterThan3 = numbers.Any(x => x > 3);   // true
bool allGreaterThan0 = numbers.All(x => x > 0);   // true
bool contains2 = numbers.Contains(2);             // true
```

### Summary

```csharp
Any()      // at least one matches
All()      // every item matches
Contains() // specific value exists
```

---

## 6. `Count` vs `LongCount`

### Answer

`Count` returns an `int`.

`LongCount` returns a `long`.

Use `LongCount` when the collection may contain more than `int.MaxValue` elements.

### Example

```csharp
List<int> numbers = new List<int> { 1, 2, 3 };

int count = numbers.Count;
int countWithCondition = numbers.Count(x => x > 1);

long longCount = numbers.LongCount();
```

### Summary

```csharp
Count()      // returns int
LongCount()  // returns long
```

---

## 7. `ToList` vs `ToArray` vs `ToDictionary`

### Answer

| Method | Result |
|---|---|
| `ToList()` | Converts query result to `List<T>` |
| `ToArray()` | Converts query result to array |
| `ToDictionary()` | Converts query result to dictionary |

### Example

```csharp
List<int> numbers = new List<int> { 1, 2, 3 };

List<int> list = numbers.ToList();

int[] array = numbers.ToArray();

Dictionary<int, string> dictionary = numbers
    .ToDictionary(x => x, x => $"Number {x}");
```

### Summary

```csharp
ToList()       // materializes as List<T>
ToArray()      // materializes as T[]
ToDictionary() // materializes as Dictionary<TKey, TValue>
```

---

## 8. `IEnumerable` vs `IQueryable`

### Answer

`IEnumerable` is used for in-memory collections.

`IQueryable` is used for query providers such as Entity Framework, LINQ to SQL, or databases.

### Example

```csharp
IEnumerable<User> users = dbContext.Users
    .Where(u => u.IsActive)
    .AsEnumerable();
```

```csharp
IQueryable<User> users = dbContext.Users
    .Where(u => u.IsActive);
```

### Main difference

With `IQueryable`, filtering can be translated to SQL.

```csharp
IQueryable<User> activeUsers = dbContext.Users
    .Where(u => u.IsActive);
```

This can become:

```sql
SELECT *
FROM Users
WHERE IsActive = 1
```

With `IEnumerable`, filtering happens in memory.

### Summary

```csharp
IEnumerable   // in-memory execution
IQueryable    // query provider execution, usually database
```

---

## 9. `AsEnumerable` vs `ToList`

### Answer

`AsEnumerable` converts the type to `IEnumerable<T>`, but does not immediately load all data into memory.

`ToList` executes the query and stores the result in memory.

### Example

```csharp
var query = dbContext.Users.AsEnumerable();
```

This does not immediately create a full list.

```csharp
var users = dbContext.Users.ToList();
```

This executes the query and loads users into memory.

### Summary

```csharp
AsEnumerable() // changes type, does not materialize
ToList()       // executes and stores result in memory
```

---

## 10. Deferred Execution vs Immediate Execution

### Answer

LINQ queries are often executed only when you iterate over them.

This is called deferred execution.

### Deferred execution example

```csharp
List<int> numbers = new List<int> { 1, 2, 3 };

var query = numbers.Where(x => x > 1);

numbers.Add(4);

foreach (var item in query)
{
    Console.WriteLine(item);
}
```

Output:

```text
2
3
4
```

### Immediate execution example

```csharp
List<int> numbers = new List<int> { 1, 2, 3 };

var query = numbers.Where(x => x > 1).ToList();

numbers.Add(4);

foreach (var item in query)
{
    Console.WriteLine(item);
}
```

Output:

```text
2
3
```

### Summary

```csharp
Deferred execution   // query runs when enumerated
Immediate execution  // query runs now, for example ToList(), ToArray(), Count()
```

---

# 2. C# Language Differences

---

## 11. `var` vs `dynamic`

### Answer

`var` is resolved at compile time.

`dynamic` is resolved at runtime.

### Example

```csharp
var x = 10;
// x = "hello"; // Compile-time error

dynamic y = 10;
y = "hello"; // OK, checked at runtime
```

### Summary

```csharp
var      // compile-time type
dynamic  // runtime type checking
```

---

## 12. `const` vs `readonly`

### Answer

`const` is evaluated at compile time.

`readonly` can be assigned at declaration or inside a constructor.

### Example

```csharp
class Example
{
    public const int MaxValue = 100;

    public readonly string CreatedAt;

    public Example()
    {
        CreatedAt = DateTime.Now.ToString();
    }
}
```

### Summary

```csharp
const     // compile-time constant
readonly  // can be assigned in constructor
```

---

## 13. `ref` vs `out`

### Answer

`ref` requires the variable to be initialized before passing it.

`out` does not require initialization, but the method must assign it before returning.

### Example

```csharp
void Increase(ref int value)
{
    value++;
}

void GetValue(out int value)
{
    value = 10;
}
```

Usage:

```csharp
int a = 5;
Increase(ref a);
Console.WriteLine(a); // 6

int b;
GetValue(out b);
Console.WriteLine(b); // 10
```

### Summary

```csharp
ref  // must be initialized before passing
out  // must be assigned inside method
```

---

## 14. `==` vs `Equals`

### Answer

`==` is an operator.

`Equals` is a method.

Their behavior can differ depending on type and whether they are overridden.

### Example

```csharp
string a = "hello";
string b = "hello";

Console.WriteLine(a == b);       // true
Console.WriteLine(a.Equals(b));  // true
```

For reference types, by default `==` usually checks reference equality unless overloaded.

For strings, `==` compares values.

### Summary

```csharp
==       // operator, can be overloaded
Equals() // virtual method, can be overridden
```

---

## 15. Value Type vs Reference Type

### Answer

Value types store data directly.

Reference types store a reference to an object.

### Example

```csharp
int a = 10;
int b = a;

b = 20;

Console.WriteLine(a); // 10
Console.WriteLine(b); // 20
```

Reference type example:

```csharp
StringBuilder sb1 = new StringBuilder("Hello");
StringBuilder sb2 = sb1;

sb2.Append(" World");

Console.WriteLine(sb1); // Hello World
Console.WriteLine(sb2); // Hello World
```

### Summary

```text
Value types:
int, bool, decimal, struct, enum

Reference types:
class, interface, delegate, array, string
```

---

## 16. `string` vs `StringBuilder`

### Answer

`string` is immutable.

`StringBuilder` is mutable and better for many repeated modifications.

### Example

```csharp
string text = "";

for (int i = 0; i < 1000; i++)
{
    text += i.ToString(); // creates many string objects
}
```

Better:

```csharp
StringBuilder sb = new StringBuilder();

for (int i = 0; i < 1000; i++)
{
    sb.Append(i);
}

string result = sb.ToString();
```

### Summary

```csharp
string        // immutable
StringBuilder // mutable, better for heavy concatenation
```

---

## 17. `struct` vs `class`

### Answer

`struct` is a value type.

`class` is a reference type.

### Example

```csharp
struct Point
{
    public int X;
    public int Y;
}

class Person
{
    public string Name;
}
```

### Main differences

| Feature | `struct` | `class` |
|---|---|---|
| Type | Value type | Reference type |
| Inheritance | No class inheritance | Supports inheritance |
| Default creation | Cannot inherit | Can inherit |
| Usage | Small data structures | Larger objects |

### Summary

```csharp
struct  // small value type
class   // reference type with inheritance support
```

---

## 18. Abstract Class vs Interface

### Answer

An abstract class can contain implementation and state.

An interface mainly defines a contract.

### Example

```csharp
abstract class Animal
{
    public abstract void Speak();

    public void Sleep()
    {
        Console.WriteLine("Sleeping");
    }
}

interface IRunnable
{
    void Run();
}
```

### Main differences

| Feature | Abstract Class | Interface |
|---|---|---|
| Inheritance | Single inheritance only | Multiple interfaces allowed |
| Fields | Can have fields | Cannot have instance fields |
| Constructors | Can have constructors | Cannot have constructors |
| Access modifiers | Members can have different access levels | Members are public by default |
| Implementation | Can have full implementation | Can have default implementation in modern C#, but no instance state |

### Summary

```csharp
abstract class  // when classes share common behavior/state
interface       // when unrelated classes need common contract
```

---

## 19. `virtual` vs `abstract`

### Answer

`virtual` members have implementation and can be overridden.

`abstract` members have no implementation and must be overridden in non-abstract derived classes.

### Example

```csharp
abstract class Base
{
    public virtual void VirtualMethod()
    {
        Console.WriteLine("Base virtual");
    }

    public abstract void AbstractMethod();
}

class Derived : Base
{
    public override void VirtualMethod()
    {
        Console.WriteLine("Derived virtual");
    }

    public override void AbstractMethod()
    {
        Console.WriteLine("Derived abstract");
    }
}
```

### Summary

```csharp
virtual   // optional override
abstract  // must override
```

---

## 20. `override` vs `new`

### Answer

`override` replaces the implementation of a virtual method.

`new` hides the base class member.

### Example

```csharp
class Base
{
    public virtual void Print()
    {
        Console.WriteLine("Base");
    }
}

class DerivedOverride : Base
{
    public override void Print()
    {
        Console.WriteLine("DerivedOverride");
    }
}

class DerivedNew : Base
{
    public new void Print()
    {
        Console.WriteLine("DerivedNew");
    }
}
```

Usage:

```csharp
Base obj1 = new DerivedOverride();
obj1.Print(); // DerivedOverride

Base obj2 = new DerivedNew();
obj2.Print(); // Base
```

### Summary

```csharp
override  // polymorphic replacement
new       // hides base member
```

---

# 3. Collection Differences

---

## 21. Array vs List

### Answer

Arrays have fixed size.

Lists can grow dynamically.

### Example

```csharp
int[] array = new int[3];

array[0] = 1;
array[1] = 2;
array[2] = 3;

// array.Add(4); // Not available
```

```csharp
List<int> list = new List<int>();

list.Add(1);
list.Add(2);
list.Add(3);
list.Add(4);
```

### Summary

```csharp
Array     // fixed size
List<T>   // dynamic size
```

---

## 22. `List<T>` vs `IEnumerable<T>`

### Answer

`List<T>` is a concrete collection.

`IEnumerable<T>` only allows reading elements.

### Example

```csharp
List<int> numbers = new List<int> { 1, 2, 3 };

IEnumerable<int> sequence = numbers;

// sequence.Add(4); // Not available
```

### Summary

```csharp
List<T>        // supports Add, Remove, indexing
IEnumerable<T> // only supports iteration
```

---

## 23. `Dictionary<TKey, TValue>` vs `Hashtable`

### Answer

`Dictionary<TKey, TValue>` is generic and type-safe.

`Hashtable` is non-generic and stores values as `object`.

### Example

```csharp
Dictionary<string, int> ages = new Dictionary<string, int>();
ages.Add("Ali", 25);

Hashtable table = new Hashtable();
table.Add("Ali", 25);
```

### Summary

```csharp
Dictionary<TKey, TValue> // preferred, type-safe
Hashtable                // older, non-generic
```

---

## 24. `HashSet<T>` vs `List<T>`

### Answer

`HashSet<T>` stores unique values.

`List<T>` can store duplicate values.

### Example

```csharp
HashSet<int> set = new HashSet<int> { 1, 2, 2, 3 };

foreach (var item in set)
{
    Console.WriteLine(item);
}
```

Output:

```text
1
2
3
```

```csharp
List<int> list = new List<int> { 1, 2, 2, 3 };

foreach (var item in list)
{
    Console.WriteLine(item);
}
```

Output:

```text
1
2
2
3
```

### Summary

```csharp
HashSet<T> // unique values, fast Contains
List<T>    // ordered list, allows duplicates
```

---

# 4. Async and Threading Differences

---

## 25. `Thread` vs `Task`

### Answer

`Thread` represents an actual OS thread.

`Task` is a higher-level abstraction for asynchronous operations.

### Example

```csharp
Thread thread = new Thread(() =>
{
    Console.WriteLine("Thread running");
});

thread.Start();
```

```csharp
Task task = Task.Run(() =>
{
    Console.WriteLine("Task running");
});

await task;
```

### Summary

```csharp
Thread  // lower-level OS thread
Task    // higher-level asynchronous operation
```

---

## 26. `async void` vs `async Task`

### Answer

`async void` cannot be awaited.

`async Task` can be awaited.

### Example

```csharp
async Task DoWorkAsync()
{
    await Task.Delay(1000);
}
```

```csharp
async void Button_Click(object sender, EventArgs e)
{
    await DoWorkAsync();
}
```

### Summary

```csharp
async Task  // use for normal async methods
async void  // use only for event handlers
```

---

## 27. `Task` vs `ValueTask`

### Answer

`Task` is a reference type.

`ValueTask` is a value type and can reduce allocations in some high-performance scenarios.

### Example

```csharp
Task<int> GetNumberAsync()
{
    return Task.FromResult(10);
}
```

```csharp
ValueTask<int> GetNumberValueTaskAsync()
{
    return new ValueTask<int>(10);
}
```

### Summary

```csharp
Task       // general purpose
ValueTask  // performance optimization, advanced scenarios
```

---

# 5. Resource Management Differences

---

## 28. `Dispose` vs Finalizer

### Answer

`Dispose` is used for deterministic cleanup.

Finalizer is called by the garbage collector and is not deterministic.

### Example

```csharp
class Resource : IDisposable
{
    public void Dispose()
    {
        Console.WriteLine("Disposed");
    }

    ~Resource()
    {
        Console.WriteLine("Finalizer called");
    }
}
```

Usage:

```csharp
using (var resource = new Resource())
{
    // use resource
}
```

### Summary

```csharp
Dispose()    // deterministic cleanup
Finalizer    // non-deterministic cleanup
```

---

# 6. Common Short Interview Answers

---

## 29. Difference between `String` and `StringBuilder`

```text
String is immutable.
StringBuilder is mutable.
Use StringBuilder when modifying a string many times.
```

---

## 30. Difference between `StringBuilder` and `StringBuffer`?

In C#, there is no `StringBuffer` like Java.

C# has:

```csharp
string
StringBuilder
```

---

## 31. Difference between `public`, `private`, `protected`, and `internal`

| Modifier | Access |
|---|---|
| `public` | Accessible everywhere |
| `private` | Accessible only inside the class |
| `protected` | Accessible inside class and derived classes |
| `internal` | Accessible inside the same assembly |
| `protected internal` | Accessible in same assembly or derived classes |
| `private protected` | Accessible in derived classes within same assembly |

---

## 32. Difference between `finally` and `finalize`

```text
finally     // block used with try/catch, always runs
Finalizer   // destructor-like method called by GC
```

Example:

```csharp
try
{
    // code
}
finally
{
    // always runs
}
```

---

## 33. Difference between `throw` and `throw ex`

### Answer

```csharp
throw;
```

Preserves the original stack trace.

```csharp
throw ex;
```

Resets the stack trace.

### Example

```csharp
try
{
    // code
}
catch (Exception ex)
{
    throw;     // better
}
```

Avoid:

```csharp
throw ex; // loses original stack trace
```

---

# Most Important C# Difference Questions

If you want the most commonly asked ones, focus on these:

```text
1. FirstOrDefault vs SingleOrDefault
2. IEnumerable vs IQueryable
3. string vs StringBuilder
4. const vs readonly
5. ref vs out
6. abstract class vs interface
7. struct vs class
8. Task vs Thread
9. async void vs async Task
10. Dispose vs Finalizer
```
