<!-- part: Architecture Fundamentals & Patterns -->
# Design Patterns & Architecture Styles in .NET — GoF, Clean, CQRS & DDD (Claude)
> From your notes · Claude · updated 27 Jul 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> The 23 GoF design patterns (creational, structural, behavioral) plus the architecture styles built from them: layered, Clean Architecture, CQRS, event sourcing, DDD and microservices.

```mermaid
flowchart LR
    ROOT["Patterns and architecture"] --> CR["Creational"]
    ROOT --> ST["Structural"]
    ROOT --> BE["Behavioral"]
    ROOT --> AR["Architecture styles"]
    CR --> CR1["Singleton, Factory, Builder, Prototype"]
    ST --> ST1["Adapter, Decorator, Facade, Proxy"]
    BE --> BE1["Strategy, Observer, Command, Mediator"]
    AR --> AR1["Layered, Clean, CQRS, Event Sourcing, DDD"]
```

### Key points
- **Creational**: control how objects are created (Singleton, Factory Method, Abstract Factory, Builder, Prototype).
- **Structural**: compose objects (Adapter, Decorator, Facade, Proxy, Composite, Bridge, Flyweight).
- **Behavioral**: distribute responsibility (Strategy, Observer, Command, Mediator, State and others).
- **Singleton caution**: prefer DI-registered singletons over static instances for testability.
- **Factory**: hides which concrete class is built behind an interface.
- **Clean Architecture**: dependencies point inward toward the domain.
- **CQRS**: separate write models from read models.
- **Event sourcing**: store events as the source of truth and rebuild state by replay.

### Quick example
```csharp
public interface IShippingProvider { decimal CalculateCost(); }
public class DhlProvider : IShippingProvider { public decimal CalculateCost() => 450; }
public class FedExProvider : IShippingProvider { public decimal CalculateCost() => 500; }

// Strategy chosen at runtime, resolved via DI in real code
IShippingProvider p = new DhlProvider();
Console.WriteLine(p.CalculateCost()); // 450
```

> [!TIP]
> Name the problem a pattern solves before naming the pattern; avoid forcing patterns where a simple function works.
<!-- visual:end -->

## Complete Design Patterns & Architecture Guide — .NET (Deep Level)

Covers all 23 GoF Design Patterns (Creational, Structural, Behavioral) PLUS real-world .NET Architecture styles (Layered, Clean Architecture, CQRS, Event Sourcing, DDD, Microservices) — each with full working code.

---

# Design Patterns & Architecture Styles in .NET — GoF, Clean, CQRS & DDD (Claude)

Design patterns are proven, reusable solutions to recurring software design problems. They give developers a **shared vocabulary** ("just use a Factory here") and prevent reinventing (often poorly) solutions to well-understood problems.

Patterns are grouped into 3 categories:
| Category | Solves problems related to... |
|---|---|
| Creational | How objects are created |
| Structural | How objects/classes are composed into larger structures |
| Behavioral | How objects communicate and distribute responsibility |

---

# Design Patterns & Architecture Styles in .NET — GoF, Clean, CQRS & DDD (Claude)

## 2.1 Singleton
**Problem:** Ensure a class has only ONE instance, globally accessible.

```csharp
public sealed class Logger
{
    private static readonly Lazy<Logger> _instance = new(() => new Logger());
    public static Logger Instance => _instance.Value;

    private Logger() { }   // private constructor prevents external instantiation

    public void Log(string message) => Console.WriteLine($"[LOG] {message}");
}

// Usage
Logger.Instance.Log("Application started");
```
**Real .NET use:** `HttpClientFactory`, `IMemoryCache`, DI-registered singletons (`services.AddSingleton<T>()`).

**Caution:** Overusing Singleton creates hidden global state, making unit testing harder — prefer DI-managed singletons over the classic static pattern where possible.

---

## 2.2 Factory Method
**Problem:** Let subclasses decide which concrete class to instantiate.

```csharp
public interface IShippingProvider { decimal CalculateCost(); }
public class FedExProvider : IShippingProvider { public decimal CalculateCost() => 500; }
public class DhlProvider : IShippingProvider { public decimal CalculateCost() => 450; }

public abstract class ShippingFactory
{
    public abstract IShippingProvider CreateProvider();
}

public class FedExFactory : ShippingFactory
{
    public override IShippingProvider CreateProvider() => new FedExProvider();
}
```
**When to use:** When object creation logic is complex or needs to vary by subclass, without exposing that logic to client code.

---

## 2.3 Abstract Factory
**Problem:** Create FAMILIES of related objects without specifying their concrete classes.

```csharp
public interface IButton { void Render(); }
public interface ICheckbox { void Render(); }

public class WindowsButton : IButton { public void Render() => Console.WriteLine("Windows Button"); }
public class WindowsCheckbox : ICheckbox { public void Render() => Console.WriteLine("Windows Checkbox"); }
public class MacButton : IButton { public void Render() => Console.WriteLine("Mac Button"); }
public class MacCheckbox : ICheckbox { public void Render() => Console.WriteLine("Mac Checkbox"); }

public interface IUIFactory
{
    IButton CreateButton();
    ICheckbox CreateCheckbox();
}

public class WindowsUIFactory : IUIFactory
{
    public IButton CreateButton() => new WindowsButton();
    public ICheckbox CreateCheckbox() => new WindowsCheckbox();
}

public class MacUIFactory : IUIFactory
{
    public IButton CreateButton() => new MacButton();
    public ICheckbox CreateCheckbox() => new MacCheckbox();
}
```
**Factory Method vs Abstract Factory:**

| Aspect | Factory Method | Abstract Factory |
|---|---|---|
| Creates | ONE product via a method | FAMILY of related products via an interface |
| Structure | Single method, overridden by subclass | Interface with multiple creation methods |

---

## 2.4 Builder
**Problem:** Construct complex objects step-by-step, separating construction from representation.

```csharp
public class Pizza
{
    public string Size { get; set; }
    public List<string> Toppings { get; set; } = new();
    public override string ToString() => $"{Size} pizza with {string.Join(", ", Toppings)}";
}

public class PizzaBuilder
{
    private readonly Pizza _pizza = new();

    public PizzaBuilder SetSize(string size) { _pizza.Size = size; return this; }
    public PizzaBuilder AddTopping(string topping) { _pizza.Toppings.Add(topping); return this; }
    public Pizza Build() => _pizza;
}

// Usage - fluent chaining
var pizza = new PizzaBuilder()
    .SetSize("Large")
    .AddTopping("Cheese")
    .AddTopping("Mushroom")
    .Build();
```
**Real .NET use:** `IHostBuilder`, `WebApplicationBuilder`, EF Core's `DbContextOptionsBuilder`, `StringBuilder`.

---

## 2.5 Prototype
**Problem:** Create new objects by cloning an existing object instead of creating from scratch.

```csharp
public class Employee : ICloneable
{
    public string Name { get; set; }
    public List<string> Skills { get; set; } = new();

    public object Clone()
    {
        var clone = (Employee)MemberwiseClone();     // shallow copy
        clone.Skills = new List<string>(Skills);      // manual deep copy for the list
        return clone;
    }
}

var original = new Employee { Name = "Raj", Skills = { "C#", "SQL" } };
var copy = (Employee)original.Clone();
copy.Name = "Kumar";  // original unaffected
```
**When to use:** When object creation is expensive (e.g., involves DB calls or heavy computation) and cloning an existing instance is cheaper.

---

# Design Patterns & Architecture Styles in .NET — GoF, Clean, CQRS & DDD (Claude)

## 3.1 Adapter
**Problem:** Convert one interface into another that a client expects, without modifying existing code.

```csharp
// Existing legacy class with an incompatible interface
public class LegacyPaymentSystem
{
    public void MakePayment(string amountInRupees) => Console.WriteLine($"Paid Rs.{amountInRupees}");
}

// Target interface the client code expects
public interface IPaymentGateway { void Pay(decimal amount); }

public class LegacyPaymentAdapter : IPaymentGateway
{
    private readonly LegacyPaymentSystem _legacy = new();
    public void Pay(decimal amount) => _legacy.MakePayment(amount.ToString("F2"));
}
```
**Real .NET use:** `ILogger` adapters wrapping third-party logging libraries (Serilog, NLog) behind Microsoft's `ILogger` interface.

---

## 3.2 Bridge
**Problem:** Decouple an abstraction from its implementation so both can vary independently.

```csharp
public interface IRenderer { void RenderCircle(float radius); }
public class VectorRenderer : IRenderer { public void RenderCircle(float radius) => Console.WriteLine($"Vector circle r={radius}"); }
public class RasterRenderer : IRenderer { public void RenderCircle(float radius) => Console.WriteLine($"Raster circle r={radius}"); }

public abstract class Shape
{
    protected IRenderer Renderer;
    protected Shape(IRenderer renderer) => Renderer = renderer;
    public abstract void Draw();
}

public class Circle : Shape
{
    private float _radius;
    public Circle(IRenderer renderer, float radius) : base(renderer) => _radius = radius;
    public override void Draw() => Renderer.RenderCircle(_radius);
}

// Usage - Shape type and Renderer type vary INDEPENDENTLY
var circle1 = new Circle(new VectorRenderer(), 5);
var circle2 = new Circle(new RasterRenderer(), 10);
```

---

## 3.3 Composite
**Problem:** Treat individual objects and compositions of objects uniformly (tree structures).

```csharp
public interface IFileSystemItem { void Display(int depth = 0); }

public class File : IFileSystemItem
{
    private readonly string _name;
    public File(string name) => _name = name;
    public void Display(int depth = 0) => Console.WriteLine(new string('-', depth) + _name);
}

public class Folder : IFileSystemItem
{
    private readonly string _name;
    private readonly List<IFileSystemItem> _children = new();
    public Folder(string name) => _name = name;
    public void Add(IFileSystemItem item) => _children.Add(item);

    public void Display(int depth = 0)
    {
        Console.WriteLine(new string('-', depth) + _name);
        foreach (var child in _children) child.Display(depth + 2);
    }
}

// Usage
var root = new Folder("Root");
var docs = new Folder("Documents");
docs.Add(new File("Resume.docx"));
root.Add(docs);
root.Add(new File("ReadMe.txt"));
root.Display();
```

---

## 3.4 Decorator
**Problem:** Add behavior/responsibilities to an object dynamically, without altering its class.

```csharp
public interface INotifier { void Send(string message); }

public class BasicNotifier : INotifier
{
    public void Send(string message) => Console.WriteLine($"Basic: {message}");
}

public abstract class NotifierDecorator : INotifier
{
    protected readonly INotifier Wrapped;
    protected NotifierDecorator(INotifier wrapped) => Wrapped = wrapped;
    public virtual void Send(string message) => Wrapped.Send(message);
}

public class SmsDecorator : NotifierDecorator
{
    public SmsDecorator(INotifier wrapped) : base(wrapped) { }
    public override void Send(string message)
    {
        base.Send(message);
        Console.WriteLine($"SMS: {message}");
    }
}

public class EmailDecorator : NotifierDecorator
{
    public EmailDecorator(INotifier wrapped) : base(wrapped) { }
    public override void Send(string message)
    {
        base.Send(message);
        Console.WriteLine($"Email: {message}");
    }
}

// Usage - stack decorators dynamically
INotifier notifier = new EmailDecorator(new SmsDecorator(new BasicNotifier()));
notifier.Send("Order Shipped");   // Basic + SMS + Email all fire
```
**Real .NET use:** ASP.NET Core middleware pipeline is essentially a chain of decorators around the request delegate.

---

## 3.5 Facade
**Problem:** Provide a simple unified interface to a complex subsystem.

```csharp
public class InventoryService { public bool CheckStock(int productId) => true; }
public class PaymentService { public bool ChargeCard(decimal amount) => true; }
public class ShippingService { public void ScheduleDelivery(int orderId) => Console.WriteLine("Delivery scheduled"); }

public class OrderFacade
{
    private readonly InventoryService _inventory = new();
    private readonly PaymentService _payment = new();
    private readonly ShippingService _shipping = new();

    public void PlaceOrder(int productId, decimal amount, int orderId)
    {
        if (_inventory.CheckStock(productId) && _payment.ChargeCard(amount))
            _shipping.ScheduleDelivery(orderId);
    }
}

// Client only interacts with the simple facade
new OrderFacade().PlaceOrder(101, 999.99m, 555);
```

---

## 3.6 Flyweight
**Problem:** Minimize memory usage by sharing common data across many similar objects.

```csharp
public class TreeType   // shared/intrinsic data
{
    public string Name; public string Color; public string Texture;
    public TreeType(string name, string color, string texture) { Name = name; Color = color; Texture = texture; }
    public void Draw(int x, int y) => Console.WriteLine($"Drawing {Name} tree at ({x},{y})");
}

public class TreeFactory
{
    private static readonly Dictionary<string, TreeType> _types = new();

    public static TreeType GetTreeType(string name, string color, string texture)
    {
        string key = $"{name}_{color}_{texture}";
        if (!_types.ContainsKey(key))
            _types[key] = new TreeType(name, color, texture);  // create once, reuse
        return _types[key];
    }
}

public class Tree   // extrinsic data (position) stored per-instance
{
    private int _x, _y;
    private TreeType _type;
    public Tree(int x, int y, TreeType type) { _x = x; _y = y; _type = type; }
    public void Draw() => _type.Draw(_x, _y);
}
```
**Real .NET use:** String interning (`string.Intern`), `Enum` values reused across the app.

---

## 3.7 Proxy
**Problem:** Provide a placeholder/surrogate that controls access to another object (lazy loading, access control, logging, caching).

```csharp
public interface IImage { void Display(); }

public class RealImage : IImage
{
    private readonly string _filename;
    public RealImage(string filename) { _filename = filename; LoadFromDisk(); }
    private void LoadFromDisk() => Console.WriteLine($"Loading {_filename} from disk (expensive)");
    public void Display() => Console.WriteLine($"Displaying {_filename}");
}

public class ImageProxy : IImage   // lazy-loading proxy
{
    private RealImage _realImage;
    private readonly string _filename;
    public ImageProxy(string filename) => _filename = filename;

    public void Display()
    {
        _realImage ??= new RealImage(_filename);   // only loads when actually needed
        _realImage.Display();
    }
}
```
**Real .NET use:** EF Core lazy-loading proxies, `Lazy<T>`, HttpClient logging handlers (`DelegatingHandler`).

---

# Design Patterns & Architecture Styles in .NET — GoF, Clean, CQRS & DDD (Claude)

## 4.1 Chain of Responsibility
**Problem:** Pass a request along a chain of handlers until one handles it.

```csharp
public abstract class ApprovalHandler
{
    protected ApprovalHandler Next;
    public void SetNext(ApprovalHandler next) => Next = next;
    public abstract void Approve(decimal amount);
}

public class Manager : ApprovalHandler
{
    public override void Approve(decimal amount)
    {
        if (amount <= 10000) Console.WriteLine("Approved by Manager");
        else Next?.Approve(amount);
    }
}

public class Director : ApprovalHandler
{
    public override void Approve(decimal amount)
    {
        if (amount <= 50000) Console.WriteLine("Approved by Director");
        else Next?.Approve(amount);
    }
}

// Usage
var manager = new Manager();
var director = new Director();
manager.SetNext(director);
manager.Approve(30000);   // handled by Director
```
**Real .NET use:** ASP.NET Core middleware pipeline (each middleware decides to handle or pass to `next()`).

---

## 4.2 Command
**Problem:** Encapsulate a request as an object, allowing queuing, logging, or undo.

```csharp
public interface ICommand { void Execute(); void Undo(); }

public class Light { public void On() => Console.WriteLine("Light ON"); public void Off() => Console.WriteLine("Light OFF"); }

public class LightOnCommand : ICommand
{
    private readonly Light _light;
    public LightOnCommand(Light light) => _light = light;
    public void Execute() => _light.On();
    public void Undo() => _light.Off();
}

public class RemoteControl
{
    private readonly List<ICommand> _history = new();
    public void Press(ICommand command) { command.Execute(); _history.Add(command); }
    public void UndoLast() { if (_history.Count > 0) { _history[^1].Undo(); _history.RemoveAt(_history.Count - 1); } }
}
```
**Real .NET use:** MediatR's `IRequest`/`IRequestHandler`, WPF's `ICommand` for button bindings.

---

## 4.3 Interpreter
**Problem:** Define a grammar and interpret sentences in that language (rarely used directly in business apps; used in rule engines/parsers).

```csharp
public interface IExpression { int Interpret(); }
public class NumberExpression : IExpression
{
    private int _number;
    public NumberExpression(int number) => _number = number;
    public int Interpret() => _number;
}
public class AddExpression : IExpression
{
    private IExpression _left, _right;
    public AddExpression(IExpression left, IExpression right) { _left = left; _right = right; }
    public int Interpret() => _left.Interpret() + _right.Interpret();
}
// Usage: (5 + 3)
IExpression expr = new AddExpression(new NumberExpression(5), new NumberExpression(3));
Console.WriteLine(expr.Interpret()); // 8
```

---

## 4.4 Iterator
**Problem:** Provide a way to access elements of a collection sequentially without exposing its internal structure.

```csharp
public class NumberCollection : IEnumerable<int>
{
    private readonly List<int> _numbers = new() { 1, 2, 3, 4, 5 };

    public IEnumerator<int> GetEnumerator()
    {
        foreach (var n in _numbers)
            yield return n;    // custom iteration logic possible here
    }
    IEnumerator IEnumerable.GetEnumerator() => GetEnumerator();
}

// Usage - works with foreach because IEnumerable is implemented
foreach (var num in new NumberCollection())
    Console.WriteLine(num);
```
**Real .NET use:** This IS how `foreach` works under the hood for every collection in .NET (`IEnumerable`/`IEnumerator`).

---

## 4.5 Mediator
**Problem:** Reduce direct dependencies between objects by routing communication through a central mediator.

```csharp
public interface IChatMediator { void SendMessage(string message, string sender); void Register(User user); }

public class ChatRoom : IChatMediator
{
    private readonly List<User> _users = new();
    public void Register(User user) => _users.Add(user);
    public void SendMessage(string message, string sender)
    {
        foreach (var user in _users.Where(u => u.Name != sender))
            user.Receive(message, sender);
    }
}

public class User
{
    public string Name;
    private readonly IChatMediator _mediator;
    public User(string name, IChatMediator mediator) { Name = name; _mediator = mediator; mediator.Register(this); }
    public void Send(string message) => _mediator.SendMessage(message, Name);
    public void Receive(string message, string from) => Console.WriteLine($"{Name} received from {from}: {message}");
}
```
**Real .NET use:** The **MediatR** library implements this pattern extensively for CQRS-style request/handler decoupling in ASP.NET Core apps.

---

## 4.6 Memento
**Problem:** Capture and restore an object's internal state (undo/redo) without violating encapsulation.

```csharp
public class TextEditor
{
    public string Content { get; set; }
    public Memento Save() => new Memento(Content);
    public void Restore(Memento memento) => Content = memento.Content;
}

public class Memento
{
    public string Content { get; }
    public Memento(string content) => Content = content;
}

public class History
{
    private readonly Stack<Memento> _mementos = new();
    public void Push(Memento m) => _mementos.Push(m);
    public Memento Pop() => _mementos.Pop();
}

// Usage
var editor = new TextEditor { Content = "Version 1" };
var history = new History();
history.Push(editor.Save());
editor.Content = "Version 2";
editor.Restore(history.Pop());   // back to "Version 1"
```

---

## 4.7 Observer
**Problem:** Notify multiple dependent objects automatically when one object's state changes.

```csharp
public class StockTicker
{
    public event EventHandler<decimal> PriceChanged;
    private decimal _price;
    public decimal Price
    {
        get => _price;
        set { _price = value; PriceChanged?.Invoke(this, value); }
    }
}

// Usage
var ticker = new StockTicker();
ticker.PriceChanged += (sender, price) => Console.WriteLine($"Investor A notified: New price {price}");
ticker.PriceChanged += (sender, price) => Console.WriteLine($"Investor B notified: New price {price}");
ticker.Price = 150.5m;   // both subscribers fire
```
**Real .NET use:** C# events/delegates ARE the built-in implementation of Observer. Also `IObservable<T>`/`IObserver<T>` (Reactive Extensions).

---

## 4.8 State
**Problem:** Allow an object to change its behavior when its internal state changes (avoids giant if/switch chains).

```csharp
public interface IOrderState
{
    void Next(OrderContext context);
    string Name { get; }
}

public class PlacedState : IOrderState
{
    public string Name => "Placed";
    public void Next(OrderContext context) => context.State = new ShippedState();
}
public class ShippedState : IOrderState
{
    public string Name => "Shipped";
    public void Next(OrderContext context) => context.State = new DeliveredState();
}
public class DeliveredState : IOrderState
{
    public string Name => "Delivered";
    public void Next(OrderContext context) => Console.WriteLine("Already delivered, no further state");
}

public class OrderContext
{
    public IOrderState State { get; set; } = new PlacedState();
    public void Advance() => State.Next(this);
}

// Usage
var order = new OrderContext();
Console.WriteLine(order.State.Name); // Placed
order.Advance();
Console.WriteLine(order.State.Name); // Shipped
```

---

## 4.9 Strategy
**Problem:** Define a family of interchangeable algorithms, selectable at runtime.

```csharp
public interface ITaxStrategy { decimal Calculate(decimal amount); }
public class IndiaTax : ITaxStrategy { public decimal Calculate(decimal amount) => amount * 0.18m; }
public class USTax : ITaxStrategy { public decimal Calculate(decimal amount) => amount * 0.07m; }

public class InvoiceCalculator
{
    private readonly ITaxStrategy _taxStrategy;
    public InvoiceCalculator(ITaxStrategy taxStrategy) => _taxStrategy = taxStrategy;
    public decimal CalculateTotal(decimal amount) => amount + _taxStrategy.Calculate(amount);
}

// Usage - strategy chosen/injected at runtime
var calculator = new InvoiceCalculator(new IndiaTax());
Console.WriteLine(calculator.CalculateTotal(1000));  // 1180
```
**Real .NET use:** `IComparer<T>` implementations passed to `List.Sort()`, different `IAuthenticationHandler` strategies in ASP.NET Core.

---

## 4.10 Template Method
**Problem:** Define the skeleton of an algorithm in a base class, letting subclasses override specific steps.

```csharp
public abstract class ReportGenerator
{
    public void Generate()    // template method - fixed algorithm structure
    {
        FetchData();
        FormatData();
        Export();
    }
    protected abstract void FetchData();
    protected virtual void FormatData() => Console.WriteLine("Default formatting");
    protected abstract void Export();
}

public class PdfReport : ReportGenerator
{
    protected override void FetchData() => Console.WriteLine("Fetching data for PDF");
    protected override void Export() => Console.WriteLine("Exporting as PDF");
}
```

---

## 4.11 Visitor
**Problem:** Add new operations to a group of related classes without modifying them.

```csharp
public interface IVisitor { void Visit(Circle c); void Visit(Square s); }

public abstract class Shape { public abstract void Accept(IVisitor visitor); }
public class Circle : Shape { public double Radius; public override void Accept(IVisitor v) => v.Visit(this); }
public class Square : Shape { public double Side; public override void Accept(IVisitor v) => v.Visit(this); }

public class AreaVisitor : IVisitor
{
    public void Visit(Circle c) => Console.WriteLine($"Circle area: {Math.PI * c.Radius * c.Radius}");
    public void Visit(Square s) => Console.WriteLine($"Square area: {s.Side * s.Side}");
}

// Usage - add new "AreaVisitor" operation without touching Circle/Square classes
var shapes = new List<Shape> { new Circle { Radius = 5 }, new Square { Side = 4 } };
var visitor = new AreaVisitor();
foreach (var shape in shapes) shape.Accept(visitor);
```

---

# Design Patterns & Architecture Styles in .NET — GoF, Clean, CQRS & DDD (Claude)

## 5.1 Layered / N-Tier Architecture

```
Presentation Layer (Controllers/Views)
        ↓
Business Logic Layer (Services)
        ↓
Data Access Layer (Repositories/EF Core)
        ↓
Database
```

```csharp
// Presentation
public class OrdersController : ControllerBase
{
    private readonly IOrderService _service;
    public OrdersController(IOrderService service) => _service = service;

    [HttpPost]
    public IActionResult Create(OrderDto dto) => Ok(_service.PlaceOrder(dto));
}

// Business Logic
public class OrderService : IOrderService
{
    private readonly IOrderRepository _repo;
    public OrderService(IOrderRepository repo) => _repo = repo;
    public Order PlaceOrder(OrderDto dto) { /* business rules */ return _repo.Add(new Order()); }
}

// Data Access
public class OrderRepository : IOrderRepository
{
    private readonly AppDbContext _context;
    public OrderRepository(AppDbContext context) => _context = context;
    public Order Add(Order order) { _context.Orders.Add(order); _context.SaveChanges(); return order; }
}
```
**Drawback:** Each layer depends on the layer below it — the Business layer knows about EF Core (via the repository), making it harder to swap the data layer or test in isolation.

---

## 5.2 Clean Architecture (a.k.a. Onion Architecture)

Dependencies point INWARD — the core domain knows nothing about infrastructure, UI, or databases.

```
        ┌─────────────────────────┐
        │   Infrastructure/UI     │  (depends on Application)
        │  ┌───────────────────┐  │
        │  │   Application     │  │  (depends on Domain)
        │  │  ┌─────────────┐  │  │
        │  │  │   Domain    │  │  │  (depends on NOTHING)
        │  │  └─────────────┘  │  │
        │  └───────────────────┘  │
        └─────────────────────────┘
```

```csharp
// Domain Layer (core business entities, no dependencies)
namespace Domain
{
    public class Order
    {
        public int Id { get; set; }
        public decimal Total { get; set; }
        public void ApplyDiscount(decimal percent) => Total -= Total * percent / 100;  // business rule lives HERE
    }
}

// Application Layer (use cases, depends only on Domain via interfaces)
namespace Application
{
    public interface IOrderRepository { Order GetById(int id); void Save(Order order); }

    public class ApplyDiscountUseCase
    {
        private readonly IOrderRepository _repo;
        public ApplyDiscountUseCase(IOrderRepository repo) => _repo = repo;

        public void Execute(int orderId, decimal percent)
        {
            var order = _repo.GetById(orderId);
            order.ApplyDiscount(percent);
            _repo.Save(order);
        }
    }
}

// Infrastructure Layer (implements interfaces defined in Application)
namespace Infrastructure
{
    public class EfOrderRepository : Application.IOrderRepository
    {
        private readonly AppDbContext _context;
        public EfOrderRepository(AppDbContext context) => _context = context;
        public Domain.Order GetById(int id) => _context.Orders.Find(id);
        public void Save(Domain.Order order) => _context.SaveChanges();
    }
}
```
**Key benefit:** You can swap `EfOrderRepository` for a `MongoOrderRepository` or a fake for tests, WITHOUT touching Domain or Application code — because Infrastructure depends on Application's interface, not the other way around (Dependency Inversion in action).

### Clean Architecture vs Layered Architecture

| Aspect | Layered (N-Tier) | Clean Architecture |
|---|---|---|
| Dependency direction | Top-down (UI → Business → Data) | Inward (everything depends on Domain, nothing depends outward) |
| Testability | Harder (business logic often coupled to EF/DB) | Easier (Domain/Application have zero infrastructure dependency) |
| Swapping DB/framework | Harder | Easy — just implement the interface |

---

## 5.3 CQRS (Command Query Responsibility Segregation)

Separates the model used to WRITE data (Commands) from the model used to READ data (Queries) — often paired with MediatR.

```csharp
// Command (write) - changes state, doesn't return data (or returns minimal info)
public class CreateOrderCommand : IRequest<int>
{
    public string CustomerName { get; set; }
    public decimal Total { get; set; }
}

public class CreateOrderHandler : IRequestHandler<CreateOrderCommand, int>
{
    private readonly AppDbContext _context;
    public CreateOrderHandler(AppDbContext context) => _context = context;

    public async Task<int> Handle(CreateOrderCommand request, CancellationToken ct)
    {
        var order = new Order { CustomerName = request.CustomerName, Total = request.Total };
        _context.Orders.Add(order);
        await _context.SaveChangesAsync(ct);
        return order.Id;
    }
}

// Query (read) - only reads data, never modifies state
public class GetOrderByIdQuery : IRequest<OrderDto>
{
    public int OrderId { get; set; }
}

public class GetOrderByIdHandler : IRequestHandler<GetOrderByIdQuery, OrderDto>
{
    private readonly AppDbContext _context;
    public GetOrderByIdHandler(AppDbContext context) => _context = context;

    public async Task<OrderDto> Handle(GetOrderByIdQuery request, CancellationToken ct)
        => await _context.Orders
            .Where(o => o.Id == request.OrderId)
            .Select(o => new OrderDto { Id = o.Id, CustomerName = o.CustomerName })
            .FirstOrDefaultAsync(ct);
}

// Controller stays thin - just dispatches to MediatR
[HttpPost]
public async Task<IActionResult> Create(CreateOrderCommand command)
    => Ok(await _mediator.Send(command));

[HttpGet("{id}")]
public async Task<IActionResult> Get(int id)
    => Ok(await _mediator.Send(new GetOrderByIdQuery { OrderId = id }));
```

**Why CQRS:** Read and write workloads often have very different needs (reads are frequent and can be denormalized/cached; writes need strict validation/consistency). Separating them lets you optimize each independently — you can even use a completely different database for reads vs writes in advanced setups.

---

## 5.4 Event Sourcing
Instead of storing just the CURRENT state, store every STATE-CHANGING EVENT — current state is derived by replaying events.

```csharp
public abstract class Event { public DateTime OccurredOn { get; } = DateTime.UtcNow; }
public class OrderCreatedEvent : Event { public decimal Total; }
public class DiscountAppliedEvent : Event { public decimal Percent; }

public class Order
{
    public decimal Total { get; private set; }
    private readonly List<Event> _events = new();

    public void Create(decimal total)
    {
        Total = total;
        _events.Add(new OrderCreatedEvent { Total = total });
    }

    public void ApplyDiscount(decimal percent)
    {
        Total -= Total * percent / 100;
        _events.Add(new DiscountAppliedEvent { Percent = percent });
    }

    public IEnumerable<Event> GetUncommittedEvents() => _events;

    // Rebuild state by replaying events (used when loading from an event store)
    public static Order Rebuild(IEnumerable<Event> history)
    {
        var order = new Order();
        foreach (var e in history)
        {
            if (e is OrderCreatedEvent created) order.Total = created.Total;
            if (e is DiscountAppliedEvent discount) order.Total -= order.Total * discount.Percent / 100;
        }
        return order;
    }
}
```
**Benefit:** Full audit trail of everything that ever happened; can replay history to debug or rebuild alternate projections. **Cost:** More complex than simple CRUD, needs an event store (e.g., EventStoreDB, or Cosmos DB used as one).

---

## 5.5 Domain-Driven Design (DDD) — Core Building Blocks

| Concept | Meaning |
|---|---|
| Entity | Object with a distinct identity that persists over time (e.g., `Order` with an Id) |
| Value Object | Immutable object defined only by its values, no identity (e.g., `Money`, `Address`) |
| Aggregate | A cluster of entities/value objects treated as a single unit, with one Aggregate Root controlling access |
| Aggregate Root | The entry-point entity of an aggregate; external code only interacts with the aggregate through it |
| Repository | Provides collection-like access to aggregates, hiding persistence details |
| Domain Event | Something significant that happened in the domain (e.g., `OrderPlacedEvent`) |
| Bounded Context | A boundary within which a specific domain model is valid/consistent (helps break up large domains, aligns with microservices boundaries) |

```csharp
// Value Object - immutable, equality based on values not identity
public record Money(decimal Amount, string Currency)
{
    public static Money operator +(Money a, Money b)
    {
        if (a.Currency != b.Currency) throw new InvalidOperationException("Currency mismatch");
        return new Money(a.Amount + b.Amount, a.Currency);
    }
}

// Aggregate Root - only entry point to modify OrderLines
public class Order
{
    private readonly List<OrderLine> _lines = new();
    public IReadOnlyList<OrderLine> Lines => _lines.AsReadOnly();

    public void AddLine(string product, int quantity, Money price)
    {
        if (quantity <= 0) throw new ArgumentException("Quantity must be positive");
        _lines.Add(new OrderLine(product, quantity, price));   // internal consistency enforced HERE
    }
}

public class OrderLine
{
    public string Product { get; }
    public int Quantity { get; }
    public Money Price { get; }
    public OrderLine(string product, int quantity, Money price) { Product = product; Quantity = quantity; Price = price; }
}
```

---

## 5.6 Vertical Slice Architecture
Instead of organizing code by TECHNICAL LAYER (Controllers/, Services/, Repositories/), organize by FEATURE — each feature is a self-contained "slice" with everything it needs.

```
/Features
   /Orders
       /CreateOrder
           CreateOrderCommand.cs
           CreateOrderHandler.cs
           CreateOrderValidator.cs
           CreateOrderEndpoint.cs
       /GetOrder
           GetOrderQuery.cs
           GetOrderHandler.cs
```
**Benefit:** Related code lives together — easier to understand/modify one feature without hunting across Controllers/Services/Repositories folders. Often combined with CQRS/MediatR.

---

## 5.7 Repository + Unit of Work (recap in architectural context)

```csharp
public interface IUnitOfWork : IDisposable
{
    IOrderRepository Orders { get; }
    ICustomerRepository Customers { get; }
    Task<int> SaveChangesAsync();
}

public class UnitOfWork : IUnitOfWork
{
    private readonly AppDbContext _context;
    public IOrderRepository Orders { get; }
    public ICustomerRepository Customers { get; }

    public UnitOfWork(AppDbContext context)
    {
        _context = context;
        Orders = new OrderRepository(context);
        Customers = new CustomerRepository(context);
    }

    public Task<int> SaveChangesAsync() => _context.SaveChangesAsync();
    public void Dispose() => _context.Dispose();
}

// Usage - multiple repository operations committed as ONE transaction
await _unitOfWork.Orders.AddAsync(order);
await _unitOfWork.Customers.UpdateAsync(customer);
await _unitOfWork.SaveChangesAsync();   // single commit for both changes
```

---

# Design Patterns & Architecture Styles in .NET — GoF, Clean, CQRS & DDD (Claude)

| Scenario | Recommended Pattern/Architecture |
|---|---|
| Need only one instance of a config/logger | Singleton |
| Object creation logic varies by type | Factory Method / Abstract Factory |
| Complex object built in steps | Builder |
| Need to add behavior without subclassing | Decorator |
| Simplify a complex subsystem's API | Facade |
| Swap algorithms at runtime (tax, sorting, discount) | Strategy |
| Notify multiple parts of the system on an event | Observer |
| Object behavior changes based on internal state | State |
| Undo/redo functionality | Memento / Command |
| Large enterprise app needing testability & long-term maintainability | Clean Architecture |
| Read-heavy app with very different read/write needs | CQRS |
| Need full audit trail / time-travel debugging | Event Sourcing |
| Complex business rules, rich domain logic | Domain-Driven Design |
| Team organized by feature, not by layer | Vertical Slice Architecture |

---

## Final Interview Tips for Design Patterns & Architecture

1. Never just recite a pattern's definition — always explain the **problem it solves** first, then show the code.
2. For architecture questions, be ready to explain **why Clean Architecture's dependency rule matters** (testability + swappability) — this is a very common senior-level question.
3. Know how **MediatR ties together Command pattern + CQRS** in real ASP.NET Core codebases — it's extremely common in modern .NET projects.
4. Be ready to point out **which pattern you'd REMOVE** if it was over-engineered for a simple CRUD app — interviewers value pragmatism over pattern-for-pattern's-sake.

<!-- examples:start -->
## More examples & practice

The note shows each pattern with small console demos. These examples show how the same ideas look in a real ASP.NET Core app: dependency injection, MediatR, EF Core and minimal APIs.

### Example 1 — Decorator wired through dependency injection
The note's notifier decorator is built by hand with `new`. In a real app you wrap a repository with a caching decorator and let DI build the chain. Callers still only see `IProductRepository`.
```csharp
public interface IProductRepository { Task<Product?> GetAsync(int id, CancellationToken ct); }

public class SqlProductRepository(AppDbContext db) : IProductRepository
{
    public Task<Product?> GetAsync(int id, CancellationToken ct) =>
        db.Products.AsNoTracking().FirstOrDefaultAsync(p => p.Id == id, ct);
}

// The decorator: same interface, adds caching, delegates the real work
public class CachedProductRepository(IProductRepository inner, IMemoryCache cache) : IProductRepository
{
    public Task<Product?> GetAsync(int id, CancellationToken ct) =>
        cache.GetOrCreateAsync($"product:{id}", entry =>
        {
            entry.AbsoluteExpirationRelativeToNow = TimeSpan.FromMinutes(5);
            return inner.GetAsync(id, ct);
        });
}

// Program.cs
builder.Services.AddMemoryCache();
builder.Services.AddScoped<SqlProductRepository>();
builder.Services.AddScoped<IProductRepository>(sp => new CachedProductRepository(
    sp.GetRequiredService<SqlProductRepository>(),
    sp.GetRequiredService<IMemoryCache>()));
```
```text
GET /products/5  -> SQL query runs, result cached
GET /products/5  -> served from memory (no SQL)
```
**Why it matters:** Caching was added without editing the repository or any caller. Remove the one registration line and the behaviour is gone.

### Example 2 — Strategy selected at runtime with .NET 8 keyed services
The note's tax strategies are injected once. Often the strategy depends on the request, for example the country. Keyed services let DI act as the factory.
```csharp
public interface ITaxStrategy { decimal Calculate(decimal amount); }
public class IndiaTax : ITaxStrategy { public decimal Calculate(decimal amount) => amount * 0.18m; }
public class USTax    : ITaxStrategy { public decimal Calculate(decimal amount) => amount * 0.07m; }

// Program.cs
builder.Services.AddKeyedSingleton<ITaxStrategy, IndiaTax>("IN");
builder.Services.AddKeyedSingleton<ITaxStrategy, USTax>("US");

app.MapGet("/invoice/{country}", (string country, decimal amount, IServiceProvider sp) =>
{
    var tax = sp.GetKeyedService<ITaxStrategy>(country.ToUpperInvariant());
    return tax is null
        ? Results.BadRequest($"No tax rules for '{country}'")
        : Results.Ok(new { country, total = amount + tax.Calculate(amount) });
});

// When a class always needs one specific strategy, inject it by key:
public class UsInvoicePrinter([FromKeyedServices("US")] ITaxStrategy tax) { /* ... */ }
```
```text
GET /invoice/in?amount=1000   -> {"country":"in","total":1180.00}
GET /invoice/us?amount=1000   -> {"country":"us","total":1070.00}
GET /invoice/fr?amount=1000   -> 400 No tax rules for 'fr'
```
**Why it matters:** A new country is one new class and one registration line. No `switch` statement needs editing.

### Example 3 — A MediatR pipeline behavior (Chain of Responsibility plus Decorator)
The note says MediatR ties Command and CQRS together. Its pipeline behaviors wrap every handler like middleware. This one validates every command before the handler runs.
```csharp
public class CreateOrderValidator : AbstractValidator<CreateOrderCommand>
{
    public CreateOrderValidator()
    {
        RuleFor(x => x.CustomerName).NotEmpty().MaximumLength(100);
        RuleFor(x => x.Total).GreaterThan(0);
    }
}

public class ValidationBehavior<TRequest, TResponse>(IEnumerable<IValidator<TRequest>> validators)
    : IPipelineBehavior<TRequest, TResponse> where TRequest : notnull
{
    public async Task<TResponse> Handle(
        TRequest request, RequestHandlerDelegate<TResponse> next, CancellationToken ct)
    {
        var results = await Task.WhenAll(validators.Select(v => v.ValidateAsync(request, ct)));
        var failures = results.SelectMany(r => r.Errors).ToList();

        if (failures.Count > 0)
            throw new ValidationException(failures);   // handler is never reached

        return await next();                            // pass to the next link in the chain
    }
}

// Program.cs
builder.Services.AddValidatorsFromAssemblyContaining<Program>();
builder.Services.AddMediatR(cfg =>
{
    cfg.RegisterServicesFromAssemblyContaining<Program>();
    cfg.AddOpenBehavior(typeof(ValidationBehavior<,>));
});
```
```text
Send(new CreateOrderCommand { CustomerName = "", Total = 0 })
-> FluentValidation.ValidationException: Validation failed:
   -- CustomerName: 'Customer Name' must not be empty.
   -- Total: 'Total' must be greater than '0'.
```
**Why it matters:** Validation, logging and transactions live once in the pipeline instead of being copied into every handler.

### Example 4 — DDD aggregate that raises domain events
The note lists Domain Event in the DDD table but shows no code. The aggregate records what happened, and the `DbContext` publishes those events after a successful save.
```csharp
public interface IDomainEvent : INotification { }
public record OrderPlaced(Guid OrderId) : IDomainEvent;

public abstract class Entity
{
    private readonly List<IDomainEvent> _events = [];
    public IReadOnlyList<IDomainEvent> DomainEvents => _events;
    protected void Raise(IDomainEvent e) => _events.Add(e);
    public void ClearDomainEvents() => _events.Clear();
}

public class Order : Entity
{
    public Guid Id { get; private set; } = Guid.NewGuid();   // id exists before the save
    public string Status { get; private set; } = "Draft";

    public void Place()
    {
        if (Status != "Draft") throw new InvalidOperationException("Already placed");
        Status = "Placed";
        Raise(new OrderPlaced(Id));
    }
}

public class AppDbContext(DbContextOptions<AppDbContext> options, IMediator mediator) : DbContext(options)
{
    public DbSet<Order> Orders => Set<Order>();

    public override async Task<int> SaveChangesAsync(CancellationToken ct = default)
    {
        var entities = ChangeTracker.Entries<Entity>()
            .Select(e => e.Entity).Where(e => e.DomainEvents.Count > 0).ToList();
        var events = entities.SelectMany(e => e.DomainEvents).ToList();
        entities.ForEach(e => e.ClearDomainEvents());

        var rows = await base.SaveChangesAsync(ct);          // 1. persist first
        foreach (var e in events) await mediator.Publish(e, ct);   // 2. then notify
        return rows;
    }
}

public class SendConfirmationEmail(ILogger<SendConfirmationEmail> log) : INotificationHandler<OrderPlaced>
{
    public Task Handle(OrderPlaced n, CancellationToken ct)
    {
        log.LogInformation("Sending confirmation for order {OrderId}", n.OrderId);
        return Task.CompletedTask;
    }
}
```
```text
info: SendConfirmationEmail[0] Sending confirmation for order 3f2b9c1e-...
```
> [!WARNING]
> If the app crashes between the save and the publish, the event is lost. For events that must not be lost, write them to an outbox table in the same transaction.

**Why it matters:** `Order` knows nothing about email. Side effects are added by new handlers, which is the Observer pattern with the domain model as the subject.

### Example 5 — A value object stored by EF Core
`Money` in the note is a record with value equality. This shows how it is used and how EF Core stores it as columns in the owner's table.
```csharp
public record Money(decimal Amount, string Currency)
{
    public static Money operator +(Money a, Money b) =>
        a.Currency == b.Currency
            ? new Money(a.Amount + b.Amount, a.Currency)
            : throw new InvalidOperationException("Currency mismatch");
}

public class Invoice
{
    private Invoice() { }                       // for EF Core
    public Invoice(int id, Money total) { Id = id; Total = total; }
    public int Id { get; private set; }
    public Money Total { get; private set; } = null!;
}

// In AppDbContext.OnModelCreating
modelBuilder.Entity<Invoice>().OwnsOne(i => i.Total, m =>
{
    m.Property(p => p.Amount).HasColumnName("TotalAmount").HasPrecision(18, 2);
    m.Property(p => p.Currency).HasColumnName("TotalCurrency").HasMaxLength(3);
});

// Usage
var a = new Money(10m, "USD");
Console.WriteLine(a + new Money(5m, "USD"));
Console.WriteLine(a == new Money(10m, "USD"));    // equal by value, not by reference
```
```text
Money { Amount = 15, Currency = USD }
True
```
```text
Invoices table
Id  TotalAmount  TotalCurrency
--  -----------  -------------
1   15.00        USD
```
**Why it matters:** Currency rules live in one small type. The database still gets plain columns, with no extra table.

### Example 6 — A vertical slice with a minimal API
The note shows the folder layout of Vertical Slice Architecture. Here is what one feature file contains: request, response, validation and endpoint together.
```csharp
// Features/Orders/CreateOrder.cs
public static class CreateOrder
{
    public record Request(string CustomerName, decimal Total);
    public record Response(int Id);

    public static IEndpointRouteBuilder MapCreateOrder(this IEndpointRouteBuilder app)
    {
        app.MapPost("/api/orders", Handle);
        return app;
    }

    private static async Task<IResult> Handle(Request req, AppDbContext db, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(req.CustomerName) || req.Total <= 0)
            return Results.ValidationProblem(new Dictionary<string, string[]>
            {
                ["request"] = ["CustomerName is required and Total must be positive"]
            });

        var order = new Order { CustomerName = req.CustomerName, Total = req.Total };
        db.Orders.Add(order);
        await db.SaveChangesAsync(ct);

        return Results.Created($"/api/orders/{order.Id}", new Response(order.Id));
    }
}

// Program.cs
app.MapCreateOrder();
```
```text
POST /api/orders  {"customerName":"Asha","total":250}
-> 201 Created
   Location: /api/orders/12
   {"id":12}
```
**Why it matters:** To change "create order", you open one file. There is no hunt across Controllers, Services and Repositories folders.

### Practice
1. Add a logging decorator on top of `CachedProductRepository` from Example 1.
   **Answer:**
   ```csharp
   public class LoggingProductRepository(IProductRepository inner, ILogger<LoggingProductRepository> log) : IProductRepository
   {
       public async Task<Product?> GetAsync(int id, CancellationToken ct)
       {
           log.LogInformation("Loading product {Id}", id);
           return await inner.GetAsync(id, ct);
       }
   }
   // new LoggingProductRepository(new CachedProductRepository(sql, cache), logger)
   ```
2. Which handler from the note's CQRS section is safe to cache, `CreateOrderHandler` or `GetOrderByIdHandler`, and why?
   **Answer:** `GetOrderByIdHandler`. Queries only read. A command changes state, so caching it makes no sense.
3. Write an ASP.NET Core middleware that logs how long each request took. Which two patterns does it match?
   **Answer:**
   ```csharp
   app.Use(async (ctx, next) =>
   {
       var sw = Stopwatch.StartNew();
       await next();                                   // pass to the next handler
       Console.WriteLine($"{ctx.Request.Path} took {sw.ElapsedMilliseconds} ms");
   });
   ```
   It is Chain of Responsibility (each link calls `next`) and Decorator (it adds behaviour around the rest of the pipeline).
<!-- examples:end -->
