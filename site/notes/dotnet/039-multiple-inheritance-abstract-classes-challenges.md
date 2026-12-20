<!-- part: Scenarios & challenges -->
# Multiple Inheritance, Abstract Classes, Challenges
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
