<!-- part: .NET Fundamentals, OOP & SOLID -->
# SOLID Principles In-Depth — SRP, OCP, LSP, ISP & DIP with Examples
> From your notes · OOPS · updated 11 Mar 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> SOLID is five design principles for maintainable object-oriented code. The common thread: depend on abstractions, keep classes focused, and extend behavior without editing tested code.

```mermaid
flowchart LR
    S["SOLID"] --> SRP["SRP: one reason to change"]
    S --> OCP["OCP: open to extend, closed to edit"]
    S --> LSP["LSP: subtypes are substitutable"]
    S --> ISP["ISP: small focused interfaces"]
    S --> DIP["DIP: depend on abstractions"]
```

### Key points
- **SRP** means a class does one job, such as separating Invoice, Calculator and Repository.
- **OCP** means add new behavior by adding classes, not by editing existing ones.
- **LSP** means a derived class must work wherever the base class is expected.
- **ISP** means many small interfaces beat one fat interface.
- **DIP** means high-level code depends on interfaces, not concrete classes.
- **Dependency injection** is the usual way to apply DIP in ASP.NET Core.
- **Benefit** is easier testing, change and reuse.

### Quick example
```csharp
public interface IDiscount { decimal Apply(decimal amount); }
public class NoDiscount : IDiscount { public decimal Apply(decimal a) => a; }
public class TenPercent : IDiscount { public decimal Apply(decimal a) => a * 0.9m; }

public class Checkout(IDiscount discount)   // DIP: depends on abstraction
{
    public decimal Total(decimal amount) => discount.Apply(amount);
}
Console.WriteLine(new Checkout(new TenPercent()).Total(100));
// 90.0
```

> [!TIP]
> Always pair each principle with a concrete violation and fix; interviewers want a story, not only the acronym.
<!-- visual:end -->

Here is a complete, detailed guide to the **SOLID Principles**. These principles are the foundation of writing maintainable, scalable, and robust software in Object-Oriented Programming (OOP).

I will provide a detailed explanation, a real-world scenario, and sample code (in C#, but concepts apply to Java, Python, etc.) for each principle.

---

### Overview: What is SOLID?

**SOLID** is an acronym for five design principles intended to make software designs more understandable, flexible, and maintainable.

1.  **S**RP: Single Responsibility Principle
2.  **O**CP: Open/Closed Principle
3.  **L**SP: Liskov Substitution Principle
4.  **I**SP: Interface Segregation Principle
5.  **D**IP: Dependency Inversion Principle

---

### 1. Single Responsibility Principle (SRP)

**Definition:**
A class should have one and only one reason to change, meaning that a class should have only one job.

**Detailed Explanation:**
If a class handles multiple responsibilities (e.g., saving data to a database *and* generating a report), it becomes coupled. A change in the database logic might break the report generation. SRP dictates that you separate these concerns.

**Real-Time Scenario:**
Consider an **Invoice** class.
*   **Bad Design:** The `Invoice` class calculates the total, prints the invoice to a printer, and saves it to a database.
*   **Problem:** If you change the database schema, you have to modify the `Invoice` class, risking breaking the calculation or printing logic.
*   **Good Design:** Separate classes: `Invoice` (data), `InvoiceCalculator` (logic), `InvoicePrinter` (presentation), `InvoiceRepository` (database).

**Sample Code:**

```csharp
// ---------- VIOLATION ----------
public class Invoice
{
    public void CalculateTotal() { /* logic */ }
    public void PrintInvoice() { /* logic */ }
    public void SaveToDatabase() { /* logic */ }
}

// ---------- CORRECT IMPLEMENTATION ----------
// Responsibility 1: Data Model
public class Invoice
{
    public List<InvoiceLine> Lines { get; set; }
    // Only holds data
}

// Responsibility 2: Calculation Logic
public class InvoiceCalculator
{
    public decimal CalculateTotal(Invoice invoice)
    {
        return invoice.Lines.Sum(l => l.Price * l.Quantity);
    }
}

// Responsibility 3: Database Logic
public class InvoiceRepository
{
    public void Save(Invoice invoice)
    {
        // Code to save to SQL Server
    }
}
```

---

### 2. Open/Closed Principle (OCP)

**Definition:**
Software entities (classes, modules, functions) should be **open for extension** but **closed for modification**.

**Detailed Explanation:**
You should be able to add new features to a class without changing its existing source code. This prevents introducing new bugs into existing, tested functionality. This is typically achieved using Interfaces or Abstract classes.

**Real-Time Scenario:**
A **Discount Calculator**.
*   **Bad Design:** You have a class with `if-else` statements checking for customer types (Gold, Silver, Platinum). If a new "Diamond" customer is introduced, you must open the class and add another `else if`.
*   **Good Design:** Use an interface `IDiscountStrategy`. Create separate classes for each discount type. The main calculator logic never changes; you just pass in a new strategy class.

**Sample Code:**

```csharp
// ---------- VIOLATION ----------
public class DiscountCalculator
{
    public decimal Calculate(string customerType, decimal amount)
    {
        if (customerType == "Gold") return amount * 0.8m;
        else if (customerType == "Silver") return amount * 0.9m;
        // To add Diamond, we must edit this file!
        return amount;
    }
}

// ---------- CORRECT IMPLEMENTATION ----------
public interface IDiscountStrategy
{
    decimal Apply(decimal amount);
}

// Extension 1
public class GoldDiscount : IDiscountStrategy
{
    public decimal Apply(decimal amount) => amount * 0.8m;
}

// Extension 2
public class SilverDiscount : IDiscountStrategy
{
    public decimal Apply(decimal amount) => amount * 0.9m;
}

// The core class is CLOSED for modification
public class DiscountCalculator
{
    public decimal Calculate(IDiscountStrategy strategy, decimal amount)
    {
        return strategy.Apply(amount);
    }
}
```

---

### 3. Liskov Substitution Principle (LSP)

**Definition:**
Objects of a superclass should be replaceable with objects of its subclasses without breaking the application. Derived classes must be substitutable for their base classes.

**Detailed Explanation:**
If a child class inherits from a parent class, it should be able to do everything the parent can do, without changing the behavior expected by the client. If a child class throws an exception or does nothing when a parent method is called, it violates LSP.

**Real-Time Scenario:**
The classic **Square and Rectangle** problem.
*   **Bad Design:** A `Square` inherits from `Rectangle`. A `Rectangle` has `SetWidth` and `SetHeight`. A `Square` overrides these to set both width and height (to keep sides equal). If you pass a `Square` into a function expecting a `Rectangle`, setting width might unexpectedly change height, breaking the logic.
*   **Good Design:** Create a base `Shape` interface with `GetArea`.

**Sample Code:**

```csharp
// ---------- VIOLATION ----------
public class Rectangle
{
    public virtual int Width { get; set; }
    public virtual int Height { get; set; }
    public int GetArea() => Width * Height;
}

public class Square : Rectangle
{
    public override int Width 
    { 
        set { base.Width = value; base.Height = value; } // Forces height to match
    }
    // If a client sets Width=5, Height becomes 5 too.
    // If the client expects Rectangle behavior (independent sides), this breaks.
}

// ---------- CORRECT IMPLEMENTATION ----------
public abstract class Shape
{
    public abstract int GetArea();
}

public class Rectangle : Shape
{
    public int Width { get; set; }
    public int Height { get; set; }
    public override int GetArea() => Width * Height;
}

public class Square : Shape
{
    public int Side { get; set; }
    public override int GetArea() => Side * Side;
}
// Now, both can be treated as Shape, and neither breaks the other's logic.
```

---

### 4. Interface Segregation Principle (ISP)

**Definition:**
A client should never be forced to implement an interface that it doesn’t use, or clients shouldn’t be forced to depend on methods they do not use.

**Detailed Explanation:**
It is better to have many small, specific interfaces than one large, general-purpose interface. "Fat" interfaces lead to classes having to implement methods they don't need (often by throwing "Not Implemented" exceptions).

**Real-Time Scenario:**
An **ATM Machine**.
*   **Bad Design:** An interface `IATM` with methods `Deposit()`, `Withdraw()`, and `PrintMiniStatement()`. A basic ATM implementation that can only Deposit and Withdraw is forced to implement `PrintMiniStatement()` (perhaps doing nothing).
*   **Good Design:** Split into `IDeposit`, `IWithdraw`, `IPrint`. An ATM only implements the interfaces it supports.

**Sample Code:**

```csharp
// ---------- VIOLATION ----------
public interface IWorker
{
    void Work();
    void Eat(); // Robots don't eat!
}

public class HumanWorker : IWorker
{
    public void Work() { /* working */ }
    public void Eat() { /* eating */ }
}

public class RobotWorker : IWorker
{
    public void Work() { /* working */ }
    public void Eat() 
    { 
        // Violates ISP: Robot forced to implement Eat
        throw new NotImplementedException(); 
    }
}

// ---------- CORRECT IMPLEMENTATION ----------
public interface IWorkable
{
    void Work();
}

public interface IFeedable
{
    void Eat();
}

public class HumanWorker : IWorkable, IFeedable
{
    public void Work() { /* working */ }
    public void Eat() { /* eating */ }
}

public class RobotWorker : IWorkable
{
    public void Work() { /* working */ }
    // Robot is not forced to implement Eat.
}
```

---

### 5. Dependency Inversion Principle (DIP)

**Definition:**
High-level modules should not depend on low-level modules. Both should depend on abstractions.
Abstractions should not depend on details. Details should depend on abstractions.

**Detailed Explanation:**
This is the core of "Dependency Injection" (DI). If a high-level class (like a `ReportGenerator`) directly creates an instance of a low-level class (like `PDFWriter`), they are tightly coupled. If you want to switch to an `ExcelWriter`, you must rewrite the `ReportGenerator`. Instead, depend on an interface `IFileWriter`.

**Real-Time Scenario:**
A **Notification Service**.
*   **Bad Design:** `NotificationService` creates a new `EmailClient` object inside it. If you want to switch to SMS notifications, you have to rewrite the `NotificationService` class.
*   **Good Design:** `NotificationService` accepts an interface `IMessageSender`. You can pass an `EmailSender` or `SMSSender` at runtime.

**Sample Code:**

```csharp
// ---------- VIOLATION ----------
public class EmailClient
{
    public void SendEmail(string message) { /* logic */ }
}

public class NotificationService
{
    private EmailClient _client = new EmailClient(); // Tight Coupling!
    
    public void Notify(string msg)
    {
        _client.SendEmail(msg);
    }
}

// ---------- CORRECT IMPLEMENTATION ----------
// Abstraction
public interface IMessageSender
{
    void Send(string message);
}

// Low-level Module 1
public class EmailSender : IMessageSender
{
    public void Send(string message) 
    { 
        Console.WriteLine($"Sending Email: {message}"); 
    }
}

// Low-level Module 2
public class SMSSender : IMessageSender
{
    public void Send(string message) 
    { 
        Console.WriteLine($"Sending SMS: {message}"); 
    }
}

// High-level Module
public class NotificationService
{
    private readonly IMessageSender _sender;

    // Dependency Injection via Constructor
    public NotificationService(IMessageSender sender)
    {
        _sender = sender;
    }

    public void Notify(string msg)
    {
        _sender.Send(msg);
    }
}

// Usage
var emailService = new NotificationService(new EmailSender());
var smsService = new NotificationService(new SMSSender());
```

---

### Summary Checklist

1.  **SRP:** Does my class do only one thing? (Separate Data, Logic, and UI).
2.  **OCP:** Can I add new features without editing existing code? (Use Interfaces/Strategies).
3.  **LSP:** Can I swap a child class for a parent without breaking logic? (Don't override behavior unexpectedly).
4.  **ISP:** Are my interfaces small and specific? (Don't force classes to implement unused methods).
5.  **DIP:** Am I depending on Interfaces rather than concrete classes? (Use Dependency Injection).
