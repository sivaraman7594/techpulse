<!-- part: .NET Fundamentals, OOP & SOLID -->
# OOP Pillars Scenario — Smart Home Automation Hub Case Study
> From your notes · OOPS · updated 5 Mar 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> A scenario-based answer to four OOP distinctions (abstract class vs interface, overloading vs overriding) using a Smart Home Automation Hub with SmartLight and SecurityCamera devices and a DeviceManager. The key idea is to explain intent: abstract class for identity and shared state, interfaces for optional capabilities, overriding for runtime behavior, overloading for a friendly API.

```mermaid
classDiagram
    class SmartDevice {
        <<abstract>>
        +int Id
        +string Name
        +Connect()
        +TurnOn()
        +Alert()
    }
    class IVoiceControllable {
        <<interface>>
        +HandleVoiceCommand(command)
    }
    class ISchedulable {
        <<interface>>
        +SetSchedule(start, end)
    }
    class SmartLight
    class SecurityCamera
    class DeviceManager {
        +ConfigureDevice(device)
        +ConfigureDevice(device, name)
        +ConfigureDevice(device, settings)
    }
    SmartDevice <|-- SmartLight
    SmartDevice <|-- SecurityCamera
    ISchedulable <|.. SmartLight
    IVoiceControllable <|.. SecurityCamera
    DeviceManager ..> SmartDevice
```

### Key points
- **Abstract class (is-a)**: defines identity, holds state (Id, Name, IsOnline) and shared logic like Connect; a class can inherit only one.
- **Interface (can-do)**: a capability contract such as ISchedulable or IVoiceControllable; a class can implement many.
- **Abstract vs virtual**: TurnOn is abstract (children must override); Alert is virtual with a default beep that SmartLight extends via `base.Alert()`.
- **Overriding (runtime)**: the runtime picks the version from the object type; this acts like an implicit Strategy pattern.
- **Overloading (compile time)**: three `ConfigureDevice` overloads (device; device and name; device and settings) give a clean API.
- **Capability check**: `device is ISchedulable` lets the manager schedule only devices that support it.
- **Polymorphism**: a `List<SmartDevice>` calls TurnOn on every device and the right behavior runs.
- **Scenario answer**: a SmartSpeaker inherits SmartDevice and implements both IVoiceControllable and ISchedulable, which is multiple inheritance of behavior without the diamond problem.

### Quick example
```csharp
public abstract class SmartDevice
{
    public string Name { get; set; } = "";
    public abstract void TurnOn();
    public virtual void Alert() => Console.WriteLine("Beep!");
}
public interface ISchedulable { void SetSchedule(DateTime s, DateTime e); }

public class SmartLight : SmartDevice, ISchedulable
{
    public override void TurnOn() => Console.WriteLine($"{Name}: bright white");
    public override void Alert() { base.Alert(); Console.WriteLine($"{Name}: flashing red"); }
    public void SetSchedule(DateTime s, DateTime e) => Console.WriteLine("Scheduled");
}
// SmartDevice d = new SmartLight { Name = "Hall" };
// d.TurnOn(); // Hall: bright white
// d.Alert();  // Beep! then Hall: flashing red
```

> [!TIP]
> Do not just recite syntax differences; explain intent (identity vs capability, runtime vs compile-time choice) and justify it with a scenario like this one.
<!-- visual:end -->

As a Senior Architect, I often see developers confuse these concepts because they focus on syntax rather than *intent*. Let's break down these four pillars with a rigorous, scenario-based approach that you would encounter in a large-scale enterprise system.

---

### Part 1: The Concept Distinctions

#### 1. Abstract Class vs. Interface
The most common interview question, but the answer has evolved with modern C#.

*   **Abstract Class (The "Is-A" Relationship / Identity):**
    *   **Architectural Role:** Defines the core identity of a family of classes. It represents what the object *is*.
    *   **Capability:** Can hold state (fields/properties) and implementation logic (methods). It defines the "Base."
    *   **Constraint:** A class can only inherit from **one** Abstract Class.
    *   **When to use:** When you have shared logic, state, or fields that all children must inherit.

*   **Interface (The "Can-Do" Relationship / Contract):**
    *   **Architectural Role:** Defines a capability or a contract. It represents what the object *can do*.
    *   **Capability:** Cannot hold state (until recently, default implementations are niche). It is a pure API definition.
    *   **Constraint:** A class can implement **multiple** Interfaces.
    *   **When to use:** When you want to describe a behavior that cuts across different inheritance hierarchies, or when you need multiple inheritance of behavior.

#### 2. Overloading vs. Overriding

*   **Overloading (Compile-Time Polymorphism):**
    *   **Concept:** Same method name, different parameters.
    *   **Architectural Role:** API Ergonomics. It provides convenience to the consumer of your code. The compiler decides which method to call.
    *   **Analogy:** A Swiss Army Knife. You have a "Cut" tool, but one version uses a blade, another uses a saw. Different tools for the job, same name.

*   **Overriding (Run-Time Polymorphism):**
    *   **Concept:** Child class replaces or extends the implementation of a parent method (requires `virtual` or `abstract`).
    *   **Architectural Role:** Extensibility and Customization. The runtime decides which method to call based on the object type.
    *   **Analogy:** A custom paint job on a car. The car is still a "Car," but the specific implementation of "Color" is overridden by the custom shop.

---

### Part 2: The Complex Scenario – "Smart Home Automation Hub"

**Context:**
You are building a Smart Home Hub. The system controls various devices (Lights, Thermostats, Security Cameras).
*   **Requirement A:** All devices share core state (`Id`, `Name`, `IsOn`) and logic (logging connectivity). -> **Abstract Class**.
*   **Requirement B:** Some devices can be scheduled, and some can be controlled via voice commands, but not all. -> **Interface**.
*   **Requirement C:** Users need flexible ways to configure devices (Overloading).
*   **Requirement D:** The specific behavior of turning on a light is different from a thermostat (Overriding).

#### Step 1: The Architecture (Abstract Class & Interface)

We define the skeleton.

```csharp
// INTERFACE 1: Capability for devices that support voice control
public interface IVoiceControllable
{
    void HandleVoiceCommand(string command);
}

// INTERFACE 2: Capability for devices that can be scheduled
public interface ISchedulable
{
    void SetSchedule(DateTime startTime, DateTime endTime);
}

// ABSTRACT CLASS: The Base Identity
// It holds shared state (Id, Name) and shared logic (Connect).
public abstract class SmartDevice
{
    public int Id { get; set; }
    public string Name { get; set; }
    public bool IsOnline { get; private set; }

    // Shared Logic (Encapsulation)
    public void Connect()
    {
        IsOnline = true;
        Console.WriteLine($"{Name} connected to Hub.");
    }

    // Abstract Method: Children MUST override this.
    // We don't know HOW a generic device turns on, so we force the child to decide.
    public abstract void TurnOn();

    // Virtual Method: Children CAN override this.
    // We provide a default beep sound, but specific devices can change it.
    public virtual void Alert()
    {
        Console.WriteLine("Beep! Beep!");
    }
}
```

#### Step 2: The Concrete Implementations (Overriding)

Now we implement specific devices using **Overriding** to change behavior.

```csharp
// Concrete Class: Smart Light
// Inherits from SmartDevice (Is-A) and implements ISchedulable (Can-Do)
public class SmartLight : SmartDevice, ISchedulable
{
    // OVERRIDING: Implementing the abstract method
    public override void TurnOn()
    {
        Console.WriteLine($"{Name}: Light is now Bright White.");
    }

    // OVERRIDING: Extending the virtual method
    public override void Alert()
    {
        // Calling base logic first
        base.Alert(); 
        Console.WriteLine($"{Name}: Flashing Red Light!");
    }

    // Interface Implementation
    public void SetSchedule(DateTime start, DateTime end)
    {
        Console.WriteLine($"Light scheduled from {start} to {end}");
    }
}

// Concrete Class: Security Camera
// Notice it does NOT implement ISchedulable (Cameras run 24/7 in this logic)
// But it DOES implement IVoiceControllable
public class SecurityCamera : SmartDevice, IVoiceControllable
{
    // OVERRIDING: Different logic for Camera
    public override void TurnOn()
    {
        Console.WriteLine($"{Name}: Camera lens extended and recording started.");
    }

    // Interface Implementation
    public void HandleVoiceCommand(string command)
    {
        if (command.Contains("record"))
            Console.WriteLine("Camera voice command: Recording...");
    }
}
```

#### Step 3: The Service Layer (Overloading)

Now we look at the **Overloading** concept. We need a `DeviceManager` to configure these devices. We want a flexible API for the developer using our library.

```csharp
public class DeviceManager
{
    // OVERLOAD 1: Simplest configuration
    public void ConfigureDevice(SmartDevice device)
    {
        device.Connect();
        Console.WriteLine($"Configured {device.Name} with default settings.");
    }

    // OVERLOAD 2: Configuration with a specific Name
    public void ConfigureDevice(SmartDevice device, string friendlyName)
    {
        device.Name = friendlyName; // Overwriting state
        device.Connect();
        Console.WriteLine($"Configured device with name: {friendlyName}");
    }

    // OVERLOAD 3: Configuration with complex settings object
    public void ConfigureDevice(SmartDevice device, DeviceSettings settings)
    {
        device.Name = settings.Name;
        device.Connect();
        
        // Polymorphic check: If the device supports scheduling, schedule it!
        if (device is ISchedulable schedulable && settings.ScheduleTime != null)
        {
            schedulable.SetSchedule(settings.ScheduleTime.Start, settings.ScheduleTime.End);
        }
        Console.WriteLine($"Configured {device.Name} with advanced settings.");
    }
}

// Helper class for overload example
public class DeviceSettings 
{ 
    public string Name { get; set; } 
    public ScheduleInfo ScheduleTime { get; set; } 
}
public class ScheduleInfo { public DateTime Start; public DateTime End; }
```

---

### Part 3: Execution and Analysis

Let's run this in a Main program to see how the concepts collide and cooperate.

```csharp
class Program
{
    static void Main(string[] args)
    {
        // 1. Create Instances
        SmartLight livingRoomLight = new SmartLight { Id = 1, Name = "Living Room" };
        SecurityCamera frontDoorCam = new SecurityCamera { Id = 2, Name = "Front Door" };

        // 2. Polymorphism in Action
        // We can treat both as SmartDevice
        List<SmartDevice> allDevices = new List<SmartDevice> { livingRoomLight, frontDoorCam };

        Console.WriteLine("--- OVERRIDING DEMONSTRATION ---");
        foreach (var device in allDevices)
        {
            // The correct TurnOn() is called at RUNTIME based on the object type
            device.TurnOn(); 
        }

        Console.WriteLine("\n--- OVERLOADING DEMONSTRATION ---");
        DeviceManager manager = new DeviceManager();
        
        // Call Overload 1
        manager.ConfigureDevice(livingRoomLight);
        
        // Call Overload 2
        manager.ConfigureDevice(frontDoorCam, "Main Entrance Cam");

        // Call Overload 3
        var settings = new DeviceSettings { Name = "Porch Light", ScheduleTime = new ScheduleInfo { Start = DateTime.Now, End = DateTime.Now.AddHours(8) } };
        manager.ConfigureDevice(livingRoomLight, settings); // Passed light, which IS schedulable

        Console.WriteLine("\n--- INTERFACE CASTING DEMONSTRATION ---");
        // We can check capabilities at runtime
        if (frontDoorCam is IVoiceControllable voiceCam)
        {
            voiceCam.HandleVoiceCommand("record video");
        }
        
        Console.ReadKey();
    }
}
```

---

### Part 4: Senior Architect "Deep Dive" Summary

Here is the mental model you should retain for system design:

#### 1. The "Why" of Abstract Classes
Use an Abstract Class when you want to enforce a strict hierarchy and share **State**.
*   *In the example:* `SmartDevice` held the `Id` and `IsOnline` flags. If we used an Interface for this, every single device class would have to re-implement the property backing fields. That is code duplication.

#### 2. The "Why" of Interfaces
Use an Interface when the behavior is a **Capability** that is orthogonal to the hierarchy.
*   *In the example:* A `SecurityCamera` and a `SmartCoffeeMaker` are totally different devices (maybe different inheritance trees). But both might need `IVoiceControllable`. An Interface lets us share that behavior without forcing them into the same family tree.

#### 3. The "Why" of Overloading
Use Overloading for **Developer Experience (DX)**.
*   It allows the consumer of your library to call `Configure(device)` without caring about irrelevant details, or `Configure(device, name)` if they need specific control. It keeps the API clean.

#### 4. The "Why" of Overriding
Use Overriding to implement **The Strategy Pattern** implicitly.
*   It allows the system to treat all devices generically (`SmartDevice`), but execute specific logic at runtime. This decouples the *Controller* (the loop) from the *Implementation* (the specific device).

#### Scenario Question for You:
*If I added a `SmartSpeaker` class that inherits from `SmartDevice`, but I wanted it to behave like a `SecurityCamera` (voice controlled) AND like a `SmartLight` (schedulable), which concepts would I use?*

**Answer:**
1.  Inherit from `SmartDevice` (Abstract Class) for the core device identity.
2.  Implement `IVoiceControllable` (Interface) for the camera-like behavior.
3.  Implement `ISchedulable` (Interface) for the light-like behavior.

This demonstrates **Multiple Inheritance of behavior** (via Interfaces) which C# allows, solving the Diamond Problem.

<!-- examples:start -->
## More examples & practice

The note shows the Smart Home Hub and explains overloading and overriding in words. These examples add the traps that interviewers like: overload resolution by static type, `override` versus `new`, the SmartSpeaker answer in code, and discovering capabilities at runtime.

### Example 1 — Overloading is chosen at compile time, overriding at run time
The note says "the compiler decides which overload". This example shows what that means when the variable type differs from the object type.
```csharp
public class Logger
{
    public void Describe(SmartDevice device) => Console.WriteLine("overload: SmartDevice");
    public void Describe(SmartLight light)   => Console.WriteLine("overload: SmartLight");
}

SmartDevice device = new SmartLight { Name = "Hall" };
var logger = new Logger();

logger.Describe(device);            // chosen by the declared type SmartDevice
logger.Describe((SmartLight)device);// chosen by the declared type SmartLight
logger.Describe((dynamic)device);   // dynamic: chosen at run time by the real type

device.TurnOn();                    // override: always the real type
```
```text
overload: SmartDevice
overload: SmartLight
overload: SmartLight
Hall: Light is now Bright White.
```
**Why it matters:** overloads look at the variable's type, overrides look at the object's type. Mixing the two up is the most common wrong answer.

### Example 2 — `override` versus `new` (method hiding)
If a child uses `new` instead of `override`, polymorphism silently stops working through the base type.
```csharp
public class SmartDevice
{
    public virtual void Alert() => Console.WriteLine("Beep!");
    public void Status() => Console.WriteLine("Device status");
}

public class SmartLight : SmartDevice
{
    public override void Alert() => Console.WriteLine("Flashing red");  // real override
    public new void Status() => Console.WriteLine("Light status");       // hides, not overrides
}

SmartDevice d = new SmartLight();
d.Alert();     // virtual, runtime type decides
d.Status();    // not virtual, declared type decides

SmartLight l = new SmartLight();
l.Status();
```
```text
Flashing red
Device status
Light status
```
> [!WARNING]
> Without the `new` keyword the compiler gives warning CS0108. Do not ignore it, it usually means you forgot `virtual` on the base method.

### Example 3 — The SmartSpeaker answer in code
The note's final question (voice controlled and schedulable) is answered in words only. Here is the class, plus the hub using both capabilities.
```csharp
public class SmartSpeaker : SmartDevice, IVoiceControllable, ISchedulable
{
    public override void TurnOn() => Console.WriteLine($"{Name}: speaker ready");

    public void HandleVoiceCommand(string command) =>
        Console.WriteLine($"{Name} heard: {command}");

    public void SetSchedule(DateTime startTime, DateTime endTime) =>
        Console.WriteLine($"{Name} quiet hours {startTime:HH:mm}-{endTime:HH:mm}");
}

var speaker = new SmartSpeaker { Id = 3, Name = "Kitchen Speaker" };
speaker.TurnOn();

IVoiceControllable voice = speaker;           // same object, seen as a capability
voice.HandleVoiceCommand("play jazz");

ISchedulable schedule = speaker;              // another capability
schedule.SetSchedule(new DateTime(2026, 1, 1, 22, 0, 0), new DateTime(2026, 1, 2, 7, 0, 0));
```
```text
Kitchen Speaker: speaker ready
Kitchen Speaker heard: play jazz
Kitchen Speaker quiet hours 22:00-07:00
```
**Why it matters:** one base class gives identity, each interface adds a capability, and no diamond appears.

### Example 4 — Finding capabilities across a list with OfType
Instead of `if (device is ISchedulable)` inside every method, the hub can ask the list for only the devices that support a capability.
```csharp
List<SmartDevice> devices =
[
    new SmartLight { Id = 1, Name = "Living Room" },
    new SecurityCamera { Id = 2, Name = "Front Door" },
    new SmartSpeaker { Id = 3, Name = "Kitchen Speaker" }
];

var night = (Start: new DateTime(2026, 1, 1, 22, 0, 0), End: new DateTime(2026, 1, 2, 6, 0, 0));

// Only SmartLight and SmartSpeaker implement ISchedulable
foreach (var item in devices.OfType<ISchedulable>())
    item.SetSchedule(night.Start, night.End);

// Voice broadcast: only SecurityCamera and SmartSpeaker
foreach (var item in devices.OfType<IVoiceControllable>())
    item.HandleVoiceCommand("good night");
```
**Why it matters:** adding a new device type to the list needs no change in the hub, because it only depends on the capability interfaces.

### Example 5 — Overloads that look alike
The summary table warns about overloads that are "too similar". This shows which one the compiler picks.
```csharp
static void Show(int value)    => Console.WriteLine("int");
static void Show(double value) => Console.WriteLine("double");
static void Show(object value) => Console.WriteLine("object");

Show(5);        // exact match
Show(5.0f);     // float converts implicitly to double, no conversion to int
Show('a');      // char converts implicitly to int and to double, int is the better conversion
Show("text");   // only object fits
Show(5m);       // decimal does not convert implicitly to double, so object (boxing)
```
```text
int
double
int
object
object
```
**Why it matters:** the last line surprises many people. Keep overloads clearly different, or give them different names.

### Practice
1. You add a method `public virtual void Alert()` to `SmartDevice`, and `SecurityCamera` declares `public void Alert()` without any keyword. What happens?
   **Answer:** it compiles with warning CS0108 and the camera method hides the base one (same as `new`). Calls through a `SmartDevice` variable will run the base `Alert`. Fix it with `override`.
2. Can an abstract class have a constructor?
   **Answer:** yes. It runs when a child is created, so `SmartDevice(int id, string name)` can set shared state, and children call it with `: base(id, name)`.
3. How do you stop other developers from inheriting from `SmartLight`?
   **Answer:** declare it `public sealed class SmartLight : SmartDevice, ISchedulable`.
<!-- examples:end -->
