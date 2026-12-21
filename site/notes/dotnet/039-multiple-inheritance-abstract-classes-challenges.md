<!-- part: .NET Fundamentals, OOP & SOLID -->
# Multiple Inheritance & Abstract Classes — Printer Scenario and Design Challenges
> From your notes · OOPS · updated 5 Mar 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> Why C# forbids multiple class inheritance (the Diamond Problem: ambiguity and duplicated state) and how a Multi-Function Printer is modeled with one abstract Device base plus IPrinter, IScanner and IFax interfaces. Advanced challenges are covered too: interface name collisions (explicit implementation) and code reuse (composition over inheritance).

```mermaid
classDiagram
    class Device {
        +string SerialNumber
        +PowerOn()
        +Initialize()
    }
    class IPrinter {
        <<interface>>
        +Print(content)
    }
    class IScanner {
        <<interface>>
        +Scan()
    }
    class IFax {
        <<interface>>
        +SendFax(number)
    }
    class MultiFunctionDevice
    Device <|-- MultiFunctionDevice
    IPrinter <|.. MultiFunctionDevice
    IScanner <|.. MultiFunctionDevice
    IFax <|.. MultiFunctionDevice
```

```mermaid
flowchart TD
    D["Device"] --> C["Camera"]
    D --> P["Phone"]
    C --> S["SmartPhone"]
    P --> S
    S -.-> Q["Which TurnOn? Two SerialNumbers?"]
```

### Key points
- **Diamond problem**: SmartPhone inheriting Camera and Phone (both from Device) is ambiguous for TurnOn and duplicates SerialNumber.
- **C# rule**: one base class, many interfaces, so there is no state ambiguity.
- **Abstract base**: Device holds shared state and logic (SerialNumber, PowerOn) with an abstract Initialize.
- **Interfaces**: IPrinter, IScanner and IFax describe capabilities; MultiFunctionDevice combines them and future combos just pick the ones they need.
- **Name collision**: if IPrinter and IScanner both declare `Process()`, use explicit interface implementation (`void IPrinter.Process()`) and call through the interface type.
- **Code reuse**: avoid copy-pasting Print into five machines; inject a LaserPrintEngine (composition over inheritance) and delegate to it.
- **Template Method**: put the algorithm skeleton in an abstract base and override only the varying steps.
- **Decoupling**: depend on interfaces like IDataRepository so you can swap in mocks for testing.

### Quick example
```csharp
public interface IPrinter { void Process(); }
public interface IScanner { void Process(); }

public class SmartDevice : IPrinter, IScanner
{
    public void Process() => Console.WriteLine("Default processing");
    void IPrinter.Process() => Console.WriteLine("Print job");
    void IScanner.Process() => Console.WriteLine("Scan job");
}
// var d = new SmartDevice();
// d.Process();             // Default processing
// ((IPrinter)d).Process(); // Print job
// ((IScanner)d).Process(); // Scan job
```

> [!TIP]
> When asked about multiple inheritance, name the diamond problem first, then explain interfaces for capabilities, explicit implementation for collisions and composition for reuse.
<!-- visual:end -->

As a Senior Architect, I frequently encounter systems where the incorrect use of inheritance leads to "spaghetti code" or rigid architectures that cannot scale.

To explain **Multiple Inheritance**, **Abstract Classes**, **Interfaces**, and the associated **Challenges**, let's look at the most famous architectural problem: **The Diamond Problem**.

---

### Part 1: The Core Concepts & The Challenge

#### 1. The "Diamond Problem" (Why C# Classes are Single Inheritance)
In languages like C++, a class can inherit from multiple classes. This creates a diamond shape.
*   Imagine a `Camera` class and a `Phone` class.
*   Both inherit from a base `Device` class.
*   Now, imagine a `SmartPhone` class that inherits from **both** `Camera` and `Phone`.

**The Challenge:**
1.  **Ambiguity:** If `Device` has a method `TurnOn()`, and both `Camera` and `Phone` override it differently... which version does `SmartPhone` inherit? The compiler doesn't know.
2.  **State Duplication:** If `Device` has a field `SerialNumber`, `SmartPhone` would effectively have two `SerialNumber` fields (one from `Camera`'s path, one from `Phone`'s path). This breaks data integrity.

**C# Solution:**
C# prohibits multiple inheritance of **classes** (implementation) to avoid this chaos. Instead, it allows multiple inheritance of **Interfaces** (contracts), which have no state ambiguity.

---

### Part 2: The Real-World Scenario – "The Multi-Function Printer"

**Context:**
We are building driver software for an office device that is a Printer, Scanner, and Fax machine all in one.

**Architectural Requirements:**
1.  **Base Identity:** It is a `Device` (has ID, Power Status).
2.  **Capabilities:** It can Print, Scan, and Fax.
3.  **Constraint:** We cannot predict future combinations. Tomorrow we might need a "Scanner-Only" or a "Printer-Fax" combo.

#### The Architecture Diagram (Mental Model)
*   **Abstract Class (`Device`):** The root. Holds shared state.
*   **Interfaces (`IPrinter`, `IScanner`, `IFax`):** The capabilities.
*   **Concrete Class (`MultiFunctionDevice`):** Combines them all.

---

### Part 3: The Implementation Code

#### Step 1: The Abstract Base (Single Inheritance Root)
This solves the issue of shared state. We only inherit this *once*.

```csharp
public abstract class Device
{
    public string SerialNumber { get; set; }
    public bool IsPoweredOn { get; private set; }

    // Shared Logic
    public void PowerOn()
    {
        IsPoweredOn = true;
        Console.WriteLine("Device Powered On.");
    }

    // Abstract Logic: Every device boots differently
    public abstract void Initialize();
}
```

#### Step 2: The Interfaces (Multiple Inheritance of Contract)
These define capabilities. We can implement as many as we want.

```csharp
public interface IPrinter
{
    void Print(string content);
}

public interface IScanner
{
    string Scan();
}

public interface IFax
{
    void SendFax(string number, string content);
}
```

#### Step 3: The Concrete Implementation (Resolving the Complexity)
Here we combine the abstract root with multiple interfaces.

```csharp
// This class inherits from Device (Abstract) AND implements 3 Interfaces
public class MultiFunctionDevice : Device, IPrinter, IScanner, IFax
{
    // 1. Implementation of Abstract method
    public override void Initialize()
    {
        Console.WriteLine("Initializing Multi-Function Printer heads and lasers...");
    }

    // 2. Implementation of IPrinter
    public void Print(string content)
    {
        Console.WriteLine($"Printing: {content}");
    }

    // 3. Implementation of IScanner
    public string Scan()
    {
        return "Scanned Document Content: [Image Data]";
    }

    // 4. Implementation of IFax
    public void SendFax(string number, string content)
    {
        Console.WriteLine($"Sending Fax to {number}...");
    }
}
```

---

### Part 4: Advanced Challenges & Solutions

Even with interfaces, architectural challenges arise. Here is how a Senior Architect solves them.

#### Challenge 1: Interface Name Collision
What if `IPrinter` has a method `Process()` and `IScanner` also has a method `Process()`? The class implements both, but the compiler gets confused.

**Solution: Explicit Interface Implementation**

```csharp
public interface IPrinter
{
    void Process();
}

public interface IScanner
{
    void Process();
}

public class SmartDevice : IPrinter, IScanner
{
    // Default Process (if called directly on class)
    public void Process()
    {
        Console.WriteLine("Default processing...");
    }

    // Explicit implementation for IPrinter
    void IPrinter.Process()
    {
        Console.WriteLine("Processing Print Job...");
    }

    // Explicit implementation for IScanner
    void IScanner.Process()
    {
        Console.WriteLine("Processing Scan Job...");
    }
}

// Usage
public void Run()
{
    SmartDevice device = new SmartDevice();
    device.Process(); // Calls default

    IPrinter printer = device;
    printer.Process(); // Calls Printer specific logic

    IScanner scanner = device;
    scanner.Process(); // Calls Scanner specific logic
}
```

#### Challenge 2: Code Reuse in Multiple Inheritance
If we have `IPrinter`, and we implement it in 5 different machines, do we have to copy-paste the `Print` logic 5 times?

**Solution: Composition over Inheritance**
Instead of inheriting logic, we *inject* it. This is the hallmark of modern architecture.

```csharp
// A shared component that does the actual work
public class LaserPrintEngine
{
    public void Print(string content) => Console.WriteLine("Laser Printing: " + content);
}

public class ModernPrinter : Device, IPrinter
{
    // Composition: We HAVE a print engine, rather than trying to inherit logic from multiple sources.
    private readonly LaserPrintEngine _engine = new LaserPrintEngine();

    public void Print(string content)
    {
        // Delegate work
        _engine.Print(content);
    }

    public override void Initialize() { /* ... */ }
}
```

---

### Part 5: Summary Table for Architects

| Concept | Role | Limitation | Real-World Usage |
| :--- | :--- | :--- | :--- |
| **Abstract Class** | Establishes "Is-A" relationship. Holds **State** (fields) and **Identity**. | Cannot inherit multiple Abstract Classes. | `BaseController`, `Entity`, `Device` (Things that are fundamentally the same). |
| **Interface** | Establishes "Can-Do" relationship. Holds **Contract** only. | (Pre-C# 8) Cannot hold implementation logic. | `IRepository`, `ILogger`, `IPrintable` (Behaviors that cross boundaries). |
| **Multiple Inheritance** | Combining multiple behaviors. | **Diamond Problem** (Ambiguity) if done with classes. | Achieved in C# by implementing multiple Interfaces. |
| **Overriding** | Changing behavior of a base method. | Can break encapsulation if not careful (calling base methods). | Customizing generic algorithms for specific needs. |
| **Overloading** | Convenience methods (Same name, different args). | Can be confusing if signatures are too similar (e.g., `int` vs `double`). | Providing flexible API entry points. |

### Final Architectural Advice

1.  **Favor Composition over Inheritance:** Do not try to build a giant hierarchy of classes to share code (`Vehicle` -> `Car` -> `SportsCar` -> `RaceCar`). It becomes brittle. Use Interfaces for capabilities and inject shared logic via services.
2.  **Use Abstract Classes for "Template Method" Pattern:** Define the skeleton of an algorithm in the abstract base class (e.g., `ProcessOrder()` -> `Validate()` -> `Save()` -> `Notify()`), and force the child classes to override only specific steps (`Validate` and `Save`).
3.  **Use Interfaces for Decoupling:** If your class depends on `SqlDatabase`, you are stuck. If it depends on `IDataRepository`, you can swap it for `MockDatabase` or `OracleDatabase` easily. This is the core of Test-Driven Development (TDD).

<!-- examples:start -->
## More examples & practice

The note explains the diamond problem, composition and the Template Method pattern in words. These examples add runnable code for each: a diamond with interfaces, the Template Method, and swapping a print engine through DI.

### Example 1 — The diamond problem can come back with default interface methods
Since C# 8 an interface can have a default method body. If two interfaces override the same default method, a class that implements both must pick a winner, or the code does not compile.
```csharp
public interface IWriter
{
    void Write(string message) => Console.WriteLine($"[base] {message}");
}
public interface IFileWriter : IWriter
{
    void IWriter.Write(string message) => Console.WriteLine($"[file] {message}");
}
public interface IConsoleWriter : IWriter
{
    void IWriter.Write(string message) => Console.WriteLine($"[console] {message}");
}

// Without the explicit member below this is error CS8705:
// "Interface member 'IWriter.Write(string)' does not have a most specific implementation"
public class AppWriter : IFileWriter, IConsoleWriter
{
    void IWriter.Write(string message)
    {
        Console.WriteLine($"[file] {message}");
        Console.WriteLine($"[console] {message}");
    }
}

IWriter writer = new AppWriter();
writer.Write("started");
```
```text
[file] started
[console] started
```
**Why it matters:** interfaces have no state, so the ambiguity is only about behavior, and the compiler forces you to resolve it. The two-copies-of-a-field problem from C++ cannot happen.

### Example 2 — Template Method in an abstract base class
The advice says to put the skeleton of `ProcessOrder()` in an abstract class and let children override only some steps. Here it is in code.
```csharp
public record Order(int Id, decimal Amount);

public abstract class OrderProcessor
{
    // The skeleton. Not virtual, so children cannot change the order of the steps.
    public void ProcessOrder(Order order)
    {
        Validate(order);
        Save(order);
        Notify(order);
    }

    protected abstract void Validate(Order order);   // children MUST provide
    protected abstract void Save(Order order);       // children MUST provide
    protected virtual void Notify(Order order)       // children MAY change
        => Console.WriteLine($"Email sent for order {order.Id}");
}

public class OnlineOrderProcessor : OrderProcessor
{
    protected override void Validate(Order order)
    {
        if (order.Amount <= 0) throw new ArgumentException("Amount must be positive");
    }
    protected override void Save(Order order) => Console.WriteLine($"Saved order {order.Id} to SQL");
}

public class StoreOrderProcessor : OrderProcessor
{
    protected override void Validate(Order order) { /* cashier already checked */ }
    protected override void Save(Order order) => Console.WriteLine($"Saved order {order.Id} to local file");
    protected override void Notify(Order order) => Console.WriteLine("Printed paper receipt");
}

new OnlineOrderProcessor().ProcessOrder(new Order(1, 99m));
new StoreOrderProcessor().ProcessOrder(new Order(2, 15m));
```
```text
Saved order 1 to SQL
Email sent for order 1
Saved order 2 to local file
Printed paper receipt
```
**Why it matters:** the workflow lives in one place, and each child only fills in the steps that differ.

### Example 3 — Composition with an interface: swap the print engine
The note's `ModernPrinter` creates `new LaserPrintEngine()` inside itself. That is composition, but it is still hard to replace or test. Depend on an interface and inject it.
```csharp
public interface IPrintEngine
{
    void Print(string content);
}

public class LaserPrintEngine : IPrintEngine
{
    public void Print(string content) => Console.WriteLine("Laser Printing: " + content);
}

public class ModernPrinter(IPrintEngine engine) : IPrinter
{
    public void Print(string content) => engine.Print(content);   // delegate
}

// Registration (any host / ASP.NET Core)
services.AddSingleton<IPrintEngine, LaserPrintEngine>();
services.AddTransient<IPrinter, ModernPrinter>();

// Unit test with a hand-written fake, no real printer needed
public class FakePrintEngine : IPrintEngine
{
    public List<string> Printed { get; } = new();
    public void Print(string content) => Printed.Add(content);
}

[Fact]
public void Printer_delegates_to_engine()
{
    var fake = new FakePrintEngine();
    IPrinter printer = new ModernPrinter(fake);

    printer.Print("Invoice 42");

    Assert.Equal(new[] { "Invoice 42" }, fake.Printed);
}
```
**Why it matters:** five different machines can share one engine, and a future InkjetEngine is a one-line change in the registration.

### Example 4 — Two abstract classes cannot be combined
This is the compiler error behind the diamond problem for classes.
```csharp
public abstract class Camera : Device { }
public abstract class Phone : Device { }

// error CS1721: Class 'SmartPhone' cannot have multiple base classes: 'Camera' and 'Phone'
public class SmartPhone : Camera, Phone { }

// The C# way: one base class, capabilities as interfaces, shared work by composition
public interface ICamera { byte[] TakePhoto(); }
public interface IPhone  { void Call(string number); }

public class SmartPhone : Device, ICamera, IPhone
{
    public override void Initialize() => Console.WriteLine("Booting phone");
    public byte[] TakePhoto() => new byte[] { 0xFF, 0xD8 };
    public void Call(string number) => Console.WriteLine($"Calling {number}");
}
```
> [!TIP]
> In an interview, show both: the line that does not compile, and the version with one base class plus interfaces.

### Practice
1. In Example 1, how do you call the `IFileWriter` version only, from outside the class?
   **Answer:** you cannot choose it, because `AppWriter` replaced it. If a class does not implement `IWriter.Write` itself and only one interface overrides it, that override is used. With two competing overrides the class must supply its own.
2. Make `OrderProcessor.ProcessOrder` impossible to override, even if someone later makes it `virtual` in a derived class chain.
   **Answer:** it is already non-virtual, so it cannot be overridden. If a child overrides `Notify` and you want to stop further overrides, write `protected sealed override void Notify(Order order)`.
3. A class implements `IPrinter.Print` explicitly: `void IPrinter.Print(string c) { }`. Can you add `public` to it?
   **Answer:** no. Explicit interface members have no access modifier, and they can only be called through a variable of the interface type.
<!-- examples:end -->
