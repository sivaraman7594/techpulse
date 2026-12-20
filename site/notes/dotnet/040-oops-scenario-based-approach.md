<!-- part: Scenarios & challenges -->
# OOPS scenario-based approach
> From your notes · OOPS · updated 5 Mar 2026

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
