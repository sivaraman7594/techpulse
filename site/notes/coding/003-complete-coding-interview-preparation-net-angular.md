<!-- part: Query & coding banks -->
# Complete Coding Interview Preparation — .NET, Angular & React (Low to High Level (Claude)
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

# PART 1: C# / .NET — CODING PROBLEMS (Low to High Level)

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

# PART 2: ANGULAR — CODING EXERCISES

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

# PART 3: REACT — CODING EXERCISES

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

# PART 4: COMMON "LIVE CODING" INTERVIEW SCENARIOS ACROSS ALL THREE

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

# PART 5: HOW TO APPROACH A LIVE CODING INTERVIEW (Process Matters As Much As Code)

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
