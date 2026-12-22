<!-- part: Coding Interview Preparation -->
# Coding Interview Preparation — C#/.NET, Angular & React, Basics to Advanced (Claude)
> From your notes · Coding · Claude · updated 30 Jul 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> A coding-round guide in three stacks (C#/.NET, Angular, React) ordered from warm-ups to advanced, plus a process for live coding.

```mermaid
flowchart LR
    A["Coding interview prep"] --> B["C# and .NET"]
    A --> C["Angular"]
    A --> D["React"]
    A --> E["Live coding process"]
    B --> B1["Basics, arrays, strings"]
    B --> B2["Data structures, sorting"]
    B --> B3["LINQ, async, OOP design"]
    C --> C1["Debounced search, pipes, directives"]
    C --> C2["Reactive forms, data table"]
    D --> D1["Custom hooks"]
    D --> D2["Infinite scroll, modal, mini-Redux"]
```

### Key points
- **FizzBuzz** - check divisible by 15 first.
- **Data structures from scratch** - linked list, stack, queue, tree.
- **Sorting/searching** - know binary search and one O(n log n) sort.
- **Async problems** - Task.WhenAll, SemaphoreSlim, cancellation tokens.
- **Debounce** - Angular uses RxJS debounceTime; React uses a useDebounce hook.
- **Custom hooks** - useFetch must clean up or cancel on unmount.
- **Process** - clarify, plan aloud, code, test with examples, discuss complexity.

### Quick example
```csharp
for (int i = 1; i <= 15; i++)
{
    if (i % 15 == 0) Console.Write("FizzBuzz ");
    else if (i % 3 == 0) Console.Write("Fizz ");
    else if (i % 5 == 0) Console.Write("Buzz ");
    else Console.Write(i + " ");
}
// 1 2 Fizz 4 Buzz Fizz 7 8 Fizz Buzz 11 Fizz 13 14 FizzBuzz
```

> [!TIP]
> Think aloud and test your solution with a small example before saying you are done; process counts as much as code.
<!-- visual:end -->

## Complete Coding Interview Preparation — .NET, Angular & React (Low to High Level)

This is a hands-on CODING guide — real problems with full solutions, organized from fundamentals to advanced, across C#/.NET, Angular (TypeScript), and React (JavaScript/TypeScript).

---

# Coding Interview Preparation — C#/.NET, Angular & React, Basics to Advanced (Claude)

## 1.1 LEVEL 1 — Basics (Warm-up Questions)

### FizzBuzz
```csharp
for (int i = 1; i <= 100; i++)
{
    if (i % 15 == 0) Console.WriteLine("FizzBuzz");
    else if (i % 3 == 0) Console.WriteLine("Fizz");
    else if (i % 5 == 0) Console.WriteLine("Buzz");
    else Console.WriteLine(i);
}
```

### Reverse a String (without built-in Reverse)
```csharp
static string ReverseString(string input)
{
    char[] chars = input.ToCharArray();
    int left = 0, right = chars.Length - 1;
    while (left < right)
    {
        (chars[left], chars[right]) = (chars[right], chars[left]);   // tuple swap
        left++; right--;
    }
    return new string(chars);
}
```

### Check Palindrome
```csharp
static bool IsPalindrome(string input)
{
    input = input.ToLower().Replace(" ", "");
    int left = 0, right = input.Length - 1;
    while (left < right)
    {
        if (input[left] != input[right]) return false;
        left++; right--;
    }
    return true;
}
```

### Factorial (Recursive & Iterative)
```csharp
static long FactorialRecursive(int n) => n <= 1 ? 1 : n * FactorialRecursive(n - 1);

static long FactorialIterative(int n)
{
    long result = 1;
    for (int i = 2; i <= n; i++) result *= i;
    return result;
}
```

### Fibonacci (Recursive, Iterative, Memoized)
```csharp
// Naive recursive - O(2^n), bad for large n
static int FibRecursive(int n) => n <= 1 ? n : FibRecursive(n - 1) + FibRecursive(n - 2);

// Iterative - O(n)
static int FibIterative(int n)
{
    if (n <= 1) return n;
    int a = 0, b = 1;
    for (int i = 2; i <= n; i++) { int temp = a + b; a = b; b = temp; }
    return b;
}

// Memoized recursive - O(n)
static Dictionary<int, long> memo = new();
static long FibMemo(int n)
{
    if (n <= 1) return n;
    if (memo.ContainsKey(n)) return memo[n];
    return memo[n] = FibMemo(n - 1) + FibMemo(n - 2);
}
```

---

## 1.2 LEVEL 2 — Arrays & Strings

### Two Sum
```csharp
static int[] TwoSum(int[] nums, int target)
{
    var seen = new Dictionary<int, int>();   // value -> index
    for (int i = 0; i < nums.Length; i++)
    {
        int complement = target - nums[i];
        if (seen.ContainsKey(complement)) return new[] { seen[complement], i };
        seen[nums[i]] = i;
    }
    return Array.Empty<int>();
}
// Time: O(n), Space: O(n)
```

### Find Duplicate in Array
```csharp
static List<int> FindDuplicates(int[] nums)
{
    var seen = new HashSet<int>();
    var duplicates = new List<int>();
    foreach (var num in nums)
    {
        if (!seen.Add(num)) duplicates.Add(num);   // Add returns false if already present
    }
    return duplicates;
}
```

### Check Anagram
```csharp
static bool AreAnagrams(string s1, string s2)
{
    if (s1.Length != s2.Length) return false;
    var charCount = new Dictionary<char, int>();

    foreach (char c in s1) charCount[c] = charCount.GetValueOrDefault(c, 0) + 1;
    foreach (char c in s2)
    {
        if (!charCount.ContainsKey(c)) return false;
        charCount[c]--;
        if (charCount[c] == 0) charCount.Remove(c);
    }
    return charCount.Count == 0;
}
```

### Maximum Subarray Sum (Kadane's Algorithm)
```csharp
static int MaxSubArray(int[] nums)
{
    int maxSoFar = nums[0], maxEndingHere = nums[0];
    for (int i = 1; i < nums.Length; i++)
    {
        maxEndingHere = Math.Max(nums[i], maxEndingHere + nums[i]);
        maxSoFar = Math.Max(maxSoFar, maxEndingHere);
    }
    return maxSoFar;
}
// Time: O(n)
```

### First Non-Repeating Character
```csharp
static char? FirstNonRepeatingChar(string input)
{
    var counts = new Dictionary<char, int>();
    foreach (char c in input) counts[c] = counts.GetValueOrDefault(c, 0) + 1;
    foreach (char c in input)
        if (counts[c] == 1) return c;
    return null;
}
```

### Rotate an Array by K positions
```csharp
static void RotateArray(int[] nums, int k)
{
    k %= nums.Length;
    Reverse(nums, 0, nums.Length - 1);
    Reverse(nums, 0, k - 1);
    Reverse(nums, k, nums.Length - 1);
}
static void Reverse(int[] nums, int start, int end)
{
    while (start < end) { (nums[start], nums[end]) = (nums[end], nums[start]); start++; end--; }
}
```

---

## 1.3 LEVEL 3 — Data Structures From Scratch

### Singly Linked List (with reversal)
```csharp
public class ListNode
{
    public int Value;
    public ListNode Next;
    public ListNode(int value) => Value = value;
}

public class LinkedList
{
    public ListNode Head;

    public void Add(int value)
    {
        var node = new ListNode(value);
        if (Head == null) { Head = node; return; }
        var current = Head;
        while (current.Next != null) current = current.Next;
        current.Next = node;
    }

    // Reverse a linked list - classic interview question
    public ListNode Reverse()
    {
        ListNode prev = null, current = Head;
        while (current != null)
        {
            var next = current.Next;
            current.Next = prev;
            prev = current;
            current = next;
        }
        Head = prev;
        return Head;
    }

    // Detect a cycle - Floyd's Tortoise and Hare
    public bool HasCycle()
    {
        var slow = Head; var fast = Head;
        while (fast != null && fast.Next != null)
        {
            slow = slow.Next;
            fast = fast.Next.Next;
            if (slow == fast) return true;
        }
        return false;
    }
}
```

### Stack Implementation (using array/List)
```csharp
public class MyStack<T>
{
    private List<T> _items = new();
    public void Push(T item) => _items.Add(item);
    public T Pop()
    {
        if (_items.Count == 0) throw new InvalidOperationException("Stack is empty");
        var item = _items[^1];
        _items.RemoveAt(_items.Count - 1);
        return item;
    }
    public T Peek() => _items[^1];
    public bool IsEmpty => _items.Count == 0;
}
```

### Queue Implementation
```csharp
public class MyQueue<T>
{
    private List<T> _items = new();
    public void Enqueue(T item) => _items.Add(item);
    public T Dequeue()
    {
        if (_items.Count == 0) throw new InvalidOperationException("Queue is empty");
        var item = _items[0];
        _items.RemoveAt(0);
        return item;
    }
}
```

### Binary Tree — Traversals (In-order, Pre-order, Post-order, Level-order)
```csharp
public class TreeNode
{
    public int Value;
    public TreeNode Left, Right;
    public TreeNode(int value) => Value = value;
}

public class BinaryTree
{
    public void InOrder(TreeNode node, List<int> result)
    {
        if (node == null) return;
        InOrder(node.Left, result);
        result.Add(node.Value);
        InOrder(node.Right, result);
    }

    public void PreOrder(TreeNode node, List<int> result)
    {
        if (node == null) return;
        result.Add(node.Value);
        PreOrder(node.Left, result);
        PreOrder(node.Right, result);
    }

    // Level-order (BFS) using a queue
    public List<int> LevelOrder(TreeNode root)
    {
        var result = new List<int>();
        if (root == null) return result;
        var queue = new Queue<TreeNode>();
        queue.Enqueue(root);
        while (queue.Count > 0)
        {
            var node = queue.Dequeue();
            result.Add(node.Value);
            if (node.Left != null) queue.Enqueue(node.Left);
            if (node.Right != null) queue.Enqueue(node.Right);
        }
        return result;
    }

    // Check if Binary Search Tree is valid
    public bool IsValidBST(TreeNode node, long min = long.MinValue, long max = long.MaxValue)
    {
        if (node == null) return true;
        if (node.Value <= min || node.Value >= max) return false;
        return IsValidBST(node.Left, min, node.Value) && IsValidBST(node.Right, node.Value, max);
    }
}
```

---

## 1.4 LEVEL 4 — Sorting & Searching (Implement From Scratch)

### Binary Search
```csharp
static int BinarySearch(int[] sortedArray, int target)
{
    int left = 0, right = sortedArray.Length - 1;
    while (left <= right)
    {
        int mid = left + (right - left) / 2;
        if (sortedArray[mid] == target) return mid;
        if (sortedArray[mid] < target) left = mid + 1;
        else right = mid - 1;
    }
    return -1;
}
// Time: O(log n)
```

### Bubble Sort
```csharp
static void BubbleSort(int[] arr)
{
    for (int i = 0; i < arr.Length - 1; i++)
        for (int j = 0; j < arr.Length - i - 1; j++)
            if (arr[j] > arr[j + 1])
                (arr[j], arr[j + 1]) = (arr[j + 1], arr[j]);
}
```

### QuickSort
```csharp
static void QuickSort(int[] arr, int low, int high)
{
    if (low < high)
    {
        int pivotIndex = Partition(arr, low, high);
        QuickSort(arr, low, pivotIndex - 1);
        QuickSort(arr, pivotIndex + 1, high);
    }
}
static int Partition(int[] arr, int low, int high)
{
    int pivot = arr[high];
    int i = low - 1;
    for (int j = low; j < high; j++)
        if (arr[j] < pivot)
        {
            i++;
            (arr[i], arr[j]) = (arr[j], arr[i]);
        }
    (arr[i + 1], arr[high]) = (arr[high], arr[i + 1]);
    return i + 1;
}
// Average Time: O(n log n), Worst: O(n^2)
```

### MergeSort
```csharp
static int[] MergeSort(int[] arr)
{
    if (arr.Length <= 1) return arr;
    int mid = arr.Length / 2;
    int[] left = MergeSort(arr[..mid]);
    int[] right = MergeSort(arr[mid..]);
    return Merge(left, right);
}
static int[] Merge(int[] left, int[] right)
{
    var result = new List<int>();
    int i = 0, j = 0;
    while (i < left.Length && j < right.Length)
        result.Add(left[i] <= right[j] ? left[i++] : right[j++]);
    while (i < left.Length) result.Add(left[i++]);
    while (j < right.Length) result.Add(right[j++]);
    return result.ToArray();
}
// Time: O(n log n) guaranteed
```

---

## 1.5 LEVEL 5 — LINQ-Based Coding Challenges

```csharp
class Employee { public string Name; public string Department; public decimal Salary; }

var employees = new List<Employee>
{
    new() { Name = "Raj", Department = "IT", Salary = 60000 },
    new() { Name = "Priya", Department = "HR", Salary = 45000 },
    new() { Name = "Kumar", Department = "IT", Salary = 75000 },
};

// 1. Find the 2nd highest salary
var secondHighest = employees.OrderByDescending(e => e.Salary).Skip(1).First().Salary;

// 2. Group by department with total salary
var grouped = employees.GroupBy(e => e.Department)
    .Select(g => new { Department = g.Key, Total = g.Sum(e => e.Salary) });

// 3. Find duplicates in a list using LINQ
var duplicates = new[] { 1, 2, 2, 3, 3, 3, 4 }
    .GroupBy(x => x)
    .Where(g => g.Count() > 1)
    .Select(g => g.Key);

// 4. Word frequency counter
string text = "the quick brown fox the lazy dog the fox";
var wordFrequency = text.Split(' ')
    .GroupBy(w => w)
    .ToDictionary(g => g.Key, g => g.Count());
```

---

## 1.6 LEVEL 6 — Async / Multithreading Coding Problems

### Parallel API Calls with Task.WhenAll
```csharp
public async Task<List<Employee>> GetAllEmployeeDataAsync(List<int> ids)
{
    var tasks = ids.Select(id => GetEmployeeByIdAsync(id));
    var results = await Task.WhenAll(tasks);   // runs concurrently, waits for ALL
    return results.ToList();
}
```

### Producer-Consumer Pattern (using BlockingCollection / Channel)
```csharp
var channel = Channel.CreateUnbounded<int>();

// Producer
_ = Task.Run(async () =>
{
    for (int i = 0; i < 10; i++) await channel.Writer.WriteAsync(i);
    channel.Writer.Complete();
});

// Consumer
await foreach (var item in channel.Reader.ReadAllAsync())
{
    Console.WriteLine($"Consumed: {item}");
}
```

### Thread-Safe Counter (lock vs Interlocked)
```csharp
public class Counter
{
    private int _count = 0;
    private readonly object _lock = new();

    public void IncrementWithLock() { lock (_lock) { _count++; } }
    public void IncrementWithInterlocked() => Interlocked.Increment(ref _count);   // faster, lock-free for simple ops
}
```

---

## 1.7 LEVEL 7 — OOP Design / System Design Coding Questions

### Design a Parking Lot System (common interview design question)
```csharp
public enum VehicleType { Motorcycle, Car, Bus }

public class Vehicle
{
    public string LicensePlate;
    public VehicleType Type;
}

public class ParkingSpot
{
    public int SpotNumber;
    public VehicleType SpotType;
    public bool IsOccupied;
    public Vehicle ParkedVehicle;
}

public class ParkingLot
{
    private List<ParkingSpot> _spots;
    public ParkingLot(List<ParkingSpot> spots) => _spots = spots;

    public ParkingSpot ParkVehicle(Vehicle vehicle)
    {
        var spot = _spots.FirstOrDefault(s => !s.IsOccupied && s.SpotType == vehicle.Type);
        if (spot == null) throw new InvalidOperationException("No available spot");
        spot.IsOccupied = true;
        spot.ParkedVehicle = vehicle;
        return spot;
    }

    public void RemoveVehicle(string licensePlate)
    {
        var spot = _spots.FirstOrDefault(s => s.ParkedVehicle?.LicensePlate == licensePlate);
        if (spot != null) { spot.IsOccupied = false; spot.ParkedVehicle = null; }
    }

    public int AvailableSpotsCount(VehicleType type) =>
        _spots.Count(s => !s.IsOccupied && s.SpotType == type);
}
```

### Design a Rate Limiter (Token Bucket Algorithm)
```csharp
public class TokenBucketRateLimiter
{
    private readonly int _capacity;
    private double _tokens;
    private readonly double _refillRate;   // tokens per second
    private DateTime _lastRefill;
    private readonly object _lock = new();

    public TokenBucketRateLimiter(int capacity, double refillRate)
    {
        _capacity = capacity;
        _tokens = capacity;
        _refillRate = refillRate;
        _lastRefill = DateTime.UtcNow;
    }

    public bool TryConsume()
    {
        lock (_lock)
        {
            Refill();
            if (_tokens >= 1) { _tokens--; return true; }
            return false;
        }
    }

    private void Refill()
    {
        var now = DateTime.UtcNow;
        var elapsedSeconds = (now - _lastRefill).TotalSeconds;
        _tokens = Math.Min(_capacity, _tokens + elapsedSeconds * _refillRate);
        _lastRefill = now;
    }
}
```

---

# Coding Interview Preparation — C#/.NET, Angular & React, Basics to Advanced (Claude)

## 2.1 LEVEL 1 — Basic Component Tasks

### Counter Component
```typescript
@Component({
  selector: 'app-counter',
  standalone: true,
  template: `
    <button (click)="decrement()">-</button>
    <span>{{ count() }}</span>
    <button (click)="increment()">+</button>
  `
})
export class CounterComponent {
  count = signal(0);
  increment() { this.count.update(c => c + 1); }
  decrement() { this.count.update(c => c - 1); }
}
```

### Toggle Visibility
```typescript
@Component({
  selector: 'app-toggle',
  standalone: true,
  template: `
    <button (click)="isVisible = !isVisible">Toggle</button>
    @if (isVisible) { <p>Now you see me!</p> }
  `
})
export class ToggleComponent { isVisible = false; }
```

## 2.2 LEVEL 2 — Search with Debounce (RxJS)

```typescript
@Component({
  selector: 'app-search',
  standalone: true,
  imports: [ReactiveFormsModule, CommonModule],
  template: `
    <input [formControl]="searchControl" placeholder="Search...">
    <ul>@for (item of results(); track item) { <li>{{ item }}</li> }</ul>
  `
})
export class SearchComponent {
  searchControl = new FormControl('');
  results = signal<string[]>([]);
  private http = inject(HttpClient);

  constructor() {
    this.searchControl.valueChanges.pipe(
      debounceTime(300),
      distinctUntilChanged(),
      switchMap(term => this.http.get<string[]>(`/api/search?q=${term}`))
    ).subscribe(data => this.results.set(data));
  }
}
```

## 2.3 LEVEL 3 — Custom Pipe: Time Ago

```typescript
@Pipe({ name: 'timeAgo', standalone: true, pure: false })  // impure since "time ago" changes over time
export class TimeAgoPipe implements PipeTransform {
  transform(value: Date): string {
    const seconds = Math.floor((new Date().getTime() - new Date(value).getTime()) / 1000);
    if (seconds < 60) return `${seconds}s ago`;
    const minutes = Math.floor(seconds / 60);
    if (minutes < 60) return `${minutes}m ago`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours}h ago`;
    return `${Math.floor(hours / 24)}d ago`;
  }
}
```

## 2.4 LEVEL 4 — Custom Directive: Debounce Click (prevent double-submit)

```typescript
@Directive({ selector: '[appDebounceClick]', standalone: true })
export class DebounceClickDirective {
  @Input() debounceTime = 500;
  @Output() debounceClick = new EventEmitter();
  private clicks = new Subject<void>();

  constructor() {
    this.clicks.pipe(debounceTime(this.debounceTime)).subscribe(() => this.debounceClick.emit());
  }

  @HostListener('click')
  onClick() { this.clicks.next(); }
}
```

## 2.5 LEVEL 5 — Reactive Form With Cross-Field Custom Validation

```typescript
function passwordMatchValidator(group: AbstractControl): ValidationErrors | null {
  const password = group.get('password')?.value;
  const confirmPassword = group.get('confirmPassword')?.value;
  return password === confirmPassword ? null : { mismatch: true };
}

@Component({
  selector: 'app-signup',
  standalone: true,
  imports: [ReactiveFormsModule],
  template: `
    <form [formGroup]="signupForm" (ngSubmit)="onSubmit()">
      <input formControlName="password" type="password" placeholder="Password">
      <input formControlName="confirmPassword" type="password" placeholder="Confirm">
      @if (signupForm.errors?.['mismatch']) { <p>Passwords don't match</p> }
      <button [disabled]="signupForm.invalid">Sign Up</button>
    </form>
  `
})
export class SignupComponent {
  private fb = inject(FormBuilder);
  signupForm = this.fb.group({
    password: ['', [Validators.required, Validators.minLength(8)]],
    confirmPassword: ['', Validators.required]
  }, { validators: passwordMatchValidator });

  onSubmit() { if (this.signupForm.valid) console.log(this.signupForm.value); }
}
```

## 2.6 LEVEL 6 — Build a Generic Data Table Component (Reusable, Advanced)

```typescript
@Component({
  selector: 'app-data-table',
  standalone: true,
  imports: [CommonModule],
  template: `
    <table>
      <tr>@for (col of columns; track col) { <th (click)="sortBy(col)">{{ col }}</th> }</tr>
      @for (row of sortedData(); track row.id) {
        <tr>@for (col of columns; track col) { <td>{{ row[col] }}</td> }</tr>
      }
    </table>
  `
})
export class DataTableComponent<T extends { id: number }> {
  @Input() columns: string[] = [];
  @Input() set data(value: T[]) { this.rawData.set(value); }

  private rawData = signal<T[]>([]);
  private sortColumn = signal<string | null>(null);
  private sortAsc = signal(true);

  sortedData = computed(() => {
    const col = this.sortColumn();
    if (!col) return this.rawData();
    const sorted = [...this.rawData()].sort((a: any, b: any) =>
      a[col] > b[col] ? 1 : -1);
    return this.sortAsc() ? sorted : sorted.reverse();
  });

  sortBy(col: string) {
    if (this.sortColumn() === col) this.sortAsc.update(v => !v);
    else { this.sortColumn.set(col); this.sortAsc.set(true); }
  }
}
```

---

# Coding Interview Preparation — C#/.NET, Angular & React, Basics to Advanced (Claude)

## 3.1 LEVEL 1 — Basic Component Tasks

### Counter Component
```jsx
function Counter() {
  const [count, setCount] = useState(0);
  return (
    <div>
      <button onClick={() => setCount(c => c - 1)}>-</button>
      <span>{count}</span>
      <button onClick={() => setCount(c => c + 1)}>+</button>
    </div>
  );
}
```

### Todo List (CRUD in local state)
```jsx
function TodoApp() {
  const [todos, setTodos] = useState([]);
  const [input, setInput] = useState('');

  const addTodo = () => {
    if (!input.trim()) return;
    setTodos(prev => [...prev, { id: Date.now(), text: input, done: false }]);
    setInput('');
  };

  const toggleTodo = (id) =>
    setTodos(prev => prev.map(t => t.id === id ? { ...t, done: !t.done } : t));

  const deleteTodo = (id) =>
    setTodos(prev => prev.filter(t => t.id !== id));

  return (
    <div>
      <input value={input} onChange={e => setInput(e.target.value)} />
      <button onClick={addTodo}>Add</button>
      <ul>
        {todos.map(t => (
          <li key={t.id} style={{ textDecoration: t.done ? 'line-through' : 'none' }}>
            <span onClick={() => toggleTodo(t.id)}>{t.text}</span>
            <button onClick={() => deleteTodo(t.id)}>Delete</button>
          </li>
        ))}
      </ul>
    </div>
  );
}
```

## 3.2 LEVEL 2 — Custom Hook: useDebounce

```jsx
function useDebounce(value, delay) {
  const [debouncedValue, setDebouncedValue] = useState(value);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedValue(value), delay);
    return () => clearTimeout(timer);   // cancel previous timeout if value changes before delay
  }, [value, delay]);

  return debouncedValue;
}

// Usage - Search-as-you-type
function SearchBox() {
  const [term, setTerm] = useState('');
  const debouncedTerm = useDebounce(term, 300);

  useEffect(() => {
    if (debouncedTerm) {
      fetch(`/api/search?q=${debouncedTerm}`).then(res => res.json()).then(console.log);
    }
  }, [debouncedTerm]);

  return <input value={term} onChange={e => setTerm(e.target.value)} />;
}
```

## 3.3 LEVEL 3 — Custom Hook: useFetch (with cleanup/cancellation)

```jsx
function useFetch(url) {
  const [state, setState] = useState({ data: null, loading: true, error: null });

  useEffect(() => {
    const controller = new AbortController();
    setState({ data: null, loading: true, error: null });

    fetch(url, { signal: controller.signal })
      .then(res => { if (!res.ok) throw new Error('Fetch failed'); return res.json(); })
      .then(data => setState({ data, loading: false, error: null }))
      .catch(err => { if (err.name !== 'AbortError') setState({ data: null, loading: false, error: err }); });

    return () => controller.abort();   // cancel request if component unmounts or url changes
  }, [url]);

  return state;
}
```

## 3.4 LEVEL 4 — Custom Hook: usePrevious

```jsx
function usePrevious(value) {
  const ref = useRef();
  useEffect(() => { ref.current = value; });   // runs AFTER render, so ref holds PREVIOUS value during render
  return ref.current;
}

// Usage
function Counter() {
  const [count, setCount] = useState(0);
  const prevCount = usePrevious(count);
  return <p>Now: {count}, Before: {prevCount}</p>;
}
```

## 3.5 LEVEL 5 — Infinite Scroll (Intersection Observer + custom hook)

```jsx
function useInfiniteScroll(callback) {
  const observerRef = useRef();

  const lastElementRef = useCallback(node => {
    if (observerRef.current) observerRef.current.disconnect();
    observerRef.current = new IntersectionObserver(entries => {
      if (entries[0].isIntersecting) callback();
    });
    if (node) observerRef.current.observe(node);
  }, [callback]);

  return lastElementRef;
}

// Usage
function ProductList() {
  const [products, setProducts] = useState([]);
  const [page, setPage] = useState(1);

  const loadMore = useCallback(() => setPage(p => p + 1), []);
  const lastItemRef = useInfiniteScroll(loadMore);

  useEffect(() => {
    fetch(`/api/products?page=${page}`).then(res => res.json())
      .then(data => setProducts(prev => [...prev, ...data]));
  }, [page]);

  return (
    <ul>
      {products.map((p, i) => (
        <li key={p.id} ref={i === products.length - 1 ? lastItemRef : null}>{p.name}</li>
      ))}
    </ul>
  );
}
```

## 3.6 LEVEL 6 — Build a Reusable Modal Using Portals + Context

```jsx
const ModalContext = createContext();

function ModalProvider({ children }) {
  const [modalContent, setModalContent] = useState(null);
  const openModal = (content) => setModalContent(content);
  const closeModal = () => setModalContent(null);

  return (
    <ModalContext.Provider value={{ openModal, closeModal }}>
      {children}
      {modalContent && createPortal(
        <div className="modal-overlay" onClick={closeModal}>
          <div className="modal-content" onClick={e => e.stopPropagation()}>
            {modalContent}
          </div>
        </div>,
        document.body
      )}
    </ModalContext.Provider>
  );
}

const useModal = () => useContext(ModalContext);

// Usage
function App() {
  const { openModal } = useModal();
  return <button onClick={() => openModal(<p>Hello from modal!</p>)}>Open</button>;
}
```

## 3.7 LEVEL 7 — Build a Simple State Management Hook (Mini-Redux from Scratch)

```jsx
function createStore(reducer, initialState) {
  let state = initialState;
  let listeners = [];

  return {
    getState: () => state,
    dispatch: (action) => {
      state = reducer(state, action);
      listeners.forEach(listener => listener());
    },
    subscribe: (listener) => {
      listeners.push(listener);
      return () => { listeners = listeners.filter(l => l !== listener); };
    }
  };
}

function useStore(store) {
  const [, forceRender] = useReducer(s => s + 1, 0);
  useEffect(() => store.subscribe(() => forceRender()), [store]);
  return store.getState();
}

// Usage
function reducer(state, action) {
  switch (action.type) {
    case 'increment': return { count: state.count + 1 };
    default: return state;
  }
}
const store = createStore(reducer, { count: 0 });

function Counter() {
  const state = useStore(store);
  return <button onClick={() => store.dispatch({ type: 'increment' })}>{state.count}</button>;
}
```

---

# Coding Interview Preparation — C#/.NET, Angular & React, Basics to Advanced (Claude)

## 4.1 Debounced Search — Same Problem, All Three Stacks

**.NET (server-side rate-limited search endpoint conceptually similar, but debounce is a FRONTEND concept)** — instead here's a .NET equivalent: throttling repeated calls.
```csharp
private DateTime _lastCall = DateTime.MinValue;
public bool ShouldProcess()
{
    if ((DateTime.UtcNow - _lastCall).TotalMilliseconds < 300) return false;
    _lastCall = DateTime.UtcNow;
    return true;
}
```

**Angular:** See Section 2.2 above.
**React:** See Section 3.2 above.

## 4.2 Build a "Load More" / Pagination Component

```jsx
// React
function PaginatedList() {
  const [page, setPage] = useState(1);
  const { data, loading } = useFetch(`/api/items?page=${page}`);
  return (
    <div>
      <ul>{data?.map(item => <li key={item.id}>{item.name}</li>)}</ul>
      <button disabled={loading} onClick={() => setPage(p => p + 1)}>Load More</button>
    </div>
  );
}
```

```typescript
// Angular
@Component({
  selector: 'app-paginated-list',
  standalone: true,
  template: `
    <ul>@for (item of items(); track item.id) { <li>{{ item.name }}</li> }</ul>
    <button (click)="loadMore()">Load More</button>
  `
})
export class PaginatedListComponent {
  private http = inject(HttpClient);
  items = signal<Item[]>([]);
  page = signal(1);

  loadMore() {
    this.http.get<Item[]>(`/api/items?page=${this.page()}`).subscribe(newItems => {
      this.items.update(current => [...current, ...newItems]);
      this.page.update(p => p + 1);
    });
  }
}
```

---

# Coding Interview Preparation — C#/.NET, Angular & React, Basics to Advanced (Claude)

1. **Clarify requirements first** — ask about edge cases (empty input, null, duplicates) before writing code.
2. **Think out loud** — explain your approach before typing; interviewers assess reasoning, not just the final answer.
3. **Start with a brute-force solution**, then optimize — don't jump straight to the "clever" solution if it costs you clarity.
4. **State time/space complexity** of your solution unprompted — shows awareness.
5. **Test your own code** with at least one example, including an edge case (empty array, single element, negative numbers).
6. **Refactor if time permits** — extract magic numbers, rename unclear variables, add null checks.

---

## Final Coding Round Checklist

- [ ] Can solve Two Sum, Reverse Linked List, Binary Search from memory
- [ ] Can implement QuickSort or MergeSort without looking it up
- [ ] Can write a custom React hook (useDebounce/useFetch) unaided
- [ ] Can build an Angular Reactive Form with custom cross-field validation
- [ ] Can explain time/space complexity of any solution you write
- [ ] Can design a simple system (parking lot, rate limiter) using OOP principles
- [ ] Comfortable writing LINQ queries for grouping/aggregation on the fly

<!-- examples:start -->
## More examples & practice

The note gives the main solution for each task. These examples cover the follow-up questions that usually come next: testing the rate limiter, an O(1) queue, limiting parallel calls, a bounded producer-consumer, and safer Angular and React search and fetch code.

### Example 1 — Test the token bucket without waiting (Level 7)
The note's `TokenBucketRateLimiter` reads `DateTime.UtcNow`, so a test would need `Thread.Sleep`. In .NET 8 inject a `TimeProvider`, and the test can move time forward by itself.
```csharp
public class TokenBucketRateLimiter(int capacity, double refillPerSecond, TimeProvider clock)
{
    private double _tokens = capacity;
    private long _last = clock.GetTimestamp();
    private readonly object _lock = new();

    public bool TryConsume()
    {
        lock (_lock)
        {
            long now = clock.GetTimestamp();
            double elapsed = clock.GetElapsedTime(_last, now).TotalSeconds;
            _tokens = Math.Min(capacity, _tokens + elapsed * refillPerSecond);
            _last = now;

            if (_tokens < 1) return false;
            _tokens--;
            return true;
        }
    }
}

// Test project references Microsoft.Extensions.TimeProvider.Testing
public class RateLimiterTests
{
    [Fact]
    public void Refills_over_time()
    {
        var clock = new FakeTimeProvider();
        var limiter = new TokenBucketRateLimiter(capacity: 3, refillPerSecond: 1, clock);

        Assert.True(limiter.TryConsume());
        Assert.True(limiter.TryConsume());
        Assert.True(limiter.TryConsume());
        Assert.False(limiter.TryConsume());          // bucket empty

        clock.Advance(TimeSpan.FromSeconds(2));      // no real waiting
        Assert.True(limiter.TryConsume());
        Assert.True(limiter.TryConsume());
        Assert.False(limiter.TryConsume());          // only 2 tokens were refilled
    }
}
```
```text
Passed!  - Failed: 0, Passed: 1, Skipped: 0, Total: 1
```
**Why it matters:** time is a dependency like a database. Injecting it makes the test instant and not flaky.

### Example 2 — Queue (Level 3) with O(1) Dequeue
The note's `MyQueue` uses `List.RemoveAt(0)`, which shifts every remaining item: O(n) per dequeue. A circular buffer keeps a head index and wraps around.
```csharp
public class RingQueue<T>
{
    private T[] _items = new T[4];
    private int _head, _count;
    public int Count => _count;

    public void Enqueue(T item)
    {
        if (_count == _items.Length) Grow();
        _items[(_head + _count) % _items.Length] = item;
        _count++;
    }

    public T Dequeue()
    {
        if (_count == 0) throw new InvalidOperationException("Queue is empty");
        T item = _items[_head];
        _items[_head] = default!;                    // do not keep a reference alive
        _head = (_head + 1) % _items.Length;
        _count--;
        return item;
    }

    private void Grow()
    {
        var bigger = new T[_items.Length * 2];
        for (int i = 0; i < _count; i++) bigger[i] = _items[(_head + i) % _items.Length];
        _items = bigger;
        _head = 0;
    }
}

var q = new RingQueue<int>();
for (int i = 1; i <= 5; i++) q.Enqueue(i);          // the 5th item triggers Grow()
Console.WriteLine(q.Dequeue());
Console.WriteLine(q.Dequeue());
q.Enqueue(6); q.Enqueue(7);                          // these wrap around the array
var rest = new List<int>();
while (q.Count > 0) rest.Add(q.Dequeue());
Console.WriteLine(string.Join(",", rest));
```
```text
1
2
3,4,5,6,7
```
**Why it matters:** the follow-up "what is the complexity of your Dequeue?" is almost certain. Enqueue is amortized O(1) because the array doubles only now and then.

### Example 3 — Parallel API calls (Level 6) with a limit and per-item failures
`Task.WhenAll` on 10 000 ids would open 10 000 requests at once, and one exception hides the others. This version allows 2 at a time and reports each failure separately.
```csharp
var ids = Enumerable.Range(1, 6);
var gate = new SemaphoreSlim(2);                     // at most 2 calls in flight
var sync = new object();
int running = 0, maxSeen = 0;

async Task<string> FetchEmployeeAsync(int id)
{
    await gate.WaitAsync();
    try
    {
        int now = Interlocked.Increment(ref running);
        lock (sync) maxSeen = Math.Max(maxSeen, now);

        await Task.Delay(50);                         // stands in for an HTTP call
        if (id == 3) throw new HttpRequestException("server returned 500");
        return $"employee-{id}";
    }
    finally
    {
        Interlocked.Decrement(ref running);
        gate.Release();                               // always release, even after an exception
    }
}

var tasks = ids.Select(async id =>
{
    try { return $"{id}: {await FetchEmployeeAsync(id)}"; }
    catch (Exception ex) { return $"{id}: FAILED ({ex.Message})"; }
});

string[] results = await Task.WhenAll(tasks);        // results keep the input order
foreach (var line in results) Console.WriteLine(line);
Console.WriteLine($"max concurrent calls = {maxSeen}");
```
```text
1: employee-1
2: employee-2
3: FAILED (server returned 500)
4: employee-4
5: employee-5
6: employee-6
max concurrent calls = 2
```
> [!TIP]
> On .NET 6+ `Parallel.ForEachAsync(ids, new ParallelOptions { MaxDegreeOfParallelism = 2 }, async (id, ct) => { ... })` does the throttling for you. Show the semaphore version to prove you understand what it does.

### Example 4 — Producer-consumer with back-pressure and several consumers
The note uses `Channel.CreateUnbounded`. If the producer is faster than the consumers, an unbounded channel grows until memory runs out. A bounded channel makes `WriteAsync` wait when it is full.
```csharp
using System.Threading.Channels;

var channel = Channel.CreateBounded<int>(new BoundedChannelOptions(5)
{
    FullMode = BoundedChannelFullMode.Wait,           // producer waits instead of dropping items
    SingleWriter = true
});

var producer = Task.Run(async () =>
{
    for (int i = 1; i <= 20; i++)
        await channel.Writer.WriteAsync(i);           // waits when 5 items are already queued
    channel.Writer.Complete();                        // tells the consumers "no more items"
});

int count = 0, sum = 0;
var consumers = Enumerable.Range(1, 3).Select(_ => Task.Run(async () =>
{
    await foreach (int item in channel.Reader.ReadAllAsync())
    {
        await Task.Delay(10);                         // slow work
        Interlocked.Add(ref sum, item);
        Interlocked.Increment(ref count);
    }
})).ToArray();

await producer;
await Task.WhenAll(consumers);
Console.WriteLine($"consumed {count} items, sum {sum}");
```
```text
consumed 20 items, sum 210
```
**Why it matters:** each item is read by exactly one of the 3 consumers, so the work is shared, and memory use stays flat because at most 5 items wait in the channel.

### Example 5 — Angular search (Level 2): errors, short terms and signals
The note's search has three problems. A failed request would end the `valueChanges` stream so the box stops working, the term is placed in the URL without encoding, and an empty box still calls the API. Putting `catchError` inside `switchMap` and using `HttpParams` fixes all three.
```ts
import { Component, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { toSignal } from '@angular/core/rxjs-interop';
import { catchError, debounceTime, distinctUntilChanged, map, of, switchMap } from 'rxjs';

@Component({
  selector: 'app-search',
  standalone: true,
  imports: [ReactiveFormsModule],
  template: `
    <input [formControl]="term" placeholder="Search..." />
    <ul>
      @for (item of results(); track item) { <li>{{ item }}</li> } @empty { <li>No results</li> }
    </ul>
  `
})
export class SearchComponent {
  private http = inject(HttpClient);
  term = new FormControl('', { nonNullable: true });

  results = toSignal(
    this.term.valueChanges.pipe(
      debounceTime(300),
      map(t => t.trim()),
      distinctUntilChanged(),
      switchMap(t =>
        t.length < 2
          ? of<string[]>([])                                         // no request for 0 or 1 characters
          : this.http.get<string[]>('/api/search', { params: { q: t } }).pipe(   // encodes q for you
              catchError(() => of<string[]>([]))                     // an error ends only THIS request
            )
      )
    ),
    { initialValue: [] as string[] }                                 // unsubscribes automatically
  );
}
```
```text
typing "a"      -> no request
typing "ang"    -> GET /api/search?q=ang      (after 300 ms of silence)
server returns 500 -> list becomes empty, the next keystroke still searches
```
**Why it matters:** `switchMap` cancels the previous request, so an old slow response can never overwrite a newer one. `toSignal` removes the manual `subscribe`.

### Example 6 — React `useFetch` (Level 3) in TypeScript with a generic result
The note's hook is JavaScript. In TypeScript it should be generic, so the caller gets a typed `data`.
```tsx
import { useEffect, useState } from 'react';

type FetchState<T> = { data: T | null; loading: boolean; error: Error | null };

export function useFetch<T>(url: string): FetchState<T> {
  const [state, setState] = useState<FetchState<T>>({ data: null, loading: true, error: null });

  useEffect(() => {
    const controller = new AbortController();
    setState({ data: null, loading: true, error: null });

    (async () => {
      try {
        const res = await fetch(url, { signal: controller.signal });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = (await res.json()) as T;
        setState({ data, loading: false, error: null });
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return; // we cancelled it ourselves
        setState({ data: null, loading: false, error: err as Error });
      }
    })();

    return () => controller.abort();   // url changed or component unmounted
  }, [url]);

  return state;
}

type User = { id: number; name: string };

export function UserList() {
  const { data, loading, error } = useFetch<User[]>('/api/users');

  if (loading) return <p>Loading...</p>;
  if (error) return <p role="alert">Failed: {error.message}</p>;
  return (
    <ul>
      {data!.map(u => <li key={u.id}>{u.name}</li>)}
    </ul>
  );
}
```
```text
Server returns 200 -> <ul> with names
Server returns 404 -> Failed: HTTP 404
In React 18 StrictMode (development) the effect runs twice: the first request is aborted, the second one completes
```
**Why it matters:** `fetch` does not reject on HTTP 404 or 500, so the `res.ok` check is required. The abort check keeps cancelled requests from showing as errors.

### Practice
1. In Example 1, what happens if you call `clock.Advance(TimeSpan.FromSeconds(100))` on a bucket with capacity 3?
   **Answer:** the tokens are capped at the capacity by `Math.Min`, so only 3 calls succeed in a row.
2. Change Example 3 so that three calls may run at once.
   **Answer:** `new SemaphoreSlim(3)`; `maxSeen` will then print 3.
3. Why does the Angular example use `distinctUntilChanged()` after `map(t => t.trim())` and not before?
   **Answer:** after trimming, "abc" and "abc " are the same term. If the operator came first, both would pass and the same search would be sent twice.
<!-- examples:end -->
