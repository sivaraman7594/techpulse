<!-- part: Number & String Problems -->
# Number & String Operations with LINQ — 300+ Examples (Deepseek)
> From your notes · Deepseek · updated 13 Aug 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> 300+ number and string examples solved with LINQ one-liners, from basics to interview problems and real-world data processing.

```mermaid
flowchart LR
    A["LINQ number and string guide"] --> B["Number operations"]
    A --> C["String operations"]
    A --> D["Combined"]
    A --> E["Interview problems"]
    A --> F["Real-world scenarios"]
    B --> B1["Filter, math, aggregate"]
    C --> C1["Basic to complex"]
    D --> D1["Conversion and formatting"]
    E --> E1["Number, string, LINQ-specific"]
```

### Key points
- **Where / Select** - filter and transform sequences.
- **Aggregate** - Sum, Min, Max, Average; Aggregate for custom folds.
- **GroupBy + Count** - character or word frequency.
- **OrderBy / ThenBy** - multi-key sorting.
- **Distinct / Except** - uniqueness and set difference.
- **Deferred execution** - queries run when enumerated; call ToList to materialize.
- **string.Concat / Join** - rebuild strings from query results.

### Quick example
```csharp
int[] numbers = { 1, 2, 3, 4, 5, 6, 7, 8, 9, 10 };
var evens = numbers.Where(n => n % 2 == 0);
Console.WriteLine(string.Join(",", evens));            // 2,4,6,8,10
string word = "banana";
var freq = word.GroupBy(c => c).Select(g => $"{g.Key}:{g.Count()}");
Console.WriteLine(string.Join(" ", freq));             // b:1 a:3 n:2
```

> [!TIP]
> LINQ is short but can hide cost: avoid calling Count() or re-enumerating a deferred query inside loops.
<!-- visual:end -->

Complete Guide to Number & String Operations with LINQ (300+ Examples)

PART 1: NUMBER OPERATIONS

1. Basic Number Operations

```csharp
// 1.1 Find Even Numbers
int[] numbers = { 1, 2, 3, 4, 5, 6, 7, 8, 9, 10 };
var evenNumbers = numbers.Where(n => n % 2 == 0);
// Output: 2,4,6,8,10

// 1.2 Find Odd Numbers
var oddNumbers = numbers.Where(n => n % 2 != 0);
// Output: 1,3,5,7,9

// 1.3 Find Prime Numbers
bool IsPrime(int n) {
    if (n < 2) return false;
    for (int i = 2; i <= Math.Sqrt(n); i++)
        if (n % i == 0) return false;
    return true;
}
var primes = numbers.Where(n => IsPrime(n));
// Output: 2,3,5,7

// 1.4 Find Perfect Squares
var perfectSquares = numbers.Where(n => Math.Sqrt(n) % 1 == 0);
// Output: 1,4,9

// 1.5 Find Numbers Divisible by 3 and 5
var divisibleBy3And5 = numbers.Where(n => n % 3 == 0 && n % 5 == 0);
// Output: None (for 1-10)

// 1.6 Find Maximum Number
int max = numbers.Max();
// Output: 10

// 1.7 Find Minimum Number
int min = numbers.Min();
// Output: 1

// 1.8 Find Average
double avg = numbers.Average();
// Output: 5.5

// 1.9 Find Sum
int sum = numbers.Sum();
// Output: 55

// 1.10 Count Numbers
int count = numbers.Count();
// Output: 10
```

2. Advanced Number Operations

```csharp
// 2.1 Find Numbers with Even Sum of Digits
int[] numArray = { 12, 34, 56, 78, 90, 111, 222, 333, 444 };
var evenDigitSum = numArray.Where(n => n.ToString().Sum(c => c - '0') % 2 == 0);
// Output: 12,34,56,78,90,222,444

// 2.2 Find Armstrong Numbers
bool IsArmstrong(int n) {
    int sum = 0, temp = n, digits = n.ToString().Length;
    while (temp > 0) {
        int digit = temp % 10;
        sum += (int)Math.Pow(digit, digits);
        temp /= 10;
    }
    return sum == n;
}
var armstrong = Enumerable.Range(1, 500).Where(n => IsArmstrong(n));
// Output: 1,2,3,4,5,6,7,8,9,153,370,371,407

// 2.3 Find Palindrome Numbers
bool IsPalindromeNumber(int n) {
    string str = n.ToString();
    return str.SequenceEqual(str.Reverse());
}
var palindromes = Enumerable.Range(10, 100).Where(n => IsPalindromeNumber(n));
// Output: 11,22,33,44,55,66,77,88,99,101,111

// 2.4 Find Fibonacci Series
int[] FibonacciSeries(int n) {
    int[] fib = new int[n];
    fib[0] = 0; fib[1] = 1;
    for (int i = 2; i < n; i++)
        fib[i] = fib[i - 1] + fib[i - 2];
    return fib;
}
var fibonacci = FibonacciSeries(10);
// Output: 0,1,1,2,3,5,8,13,21,34

// 2.5 Find Factorial
int Factorial(int n) => n <= 1 ? 1 : n * Factorial(n - 1);
var factorialResult = Factorial(5);
// Output: 120

// 2.6 Find GCD
int GCD(int a, int b) => b == 0 ? a : GCD(b, a % b);
var gcdResult = GCD(48, 18);
// Output: 6

// 2.7 Find LCM
int LCM(int a, int b) => (a / GCD(a, b)) * b;
var lcmResult = LCM(12, 18);
// Output: 36

// 2.8 Find Numbers with LINQ GroupBy
var groupedNumbers = numbers.GroupBy(n => n % 2 == 0 ? "Even" : "Odd")
    .Select(g => new { Category = g.Key, Numbers = g.ToList() });
// Output: Even: [2,4,6,8,10], Odd: [1,3,5,7,9]

// 2.9 Find Duplicate Numbers
int[] dupArray = { 1, 2, 3, 2, 4, 5, 3, 6 };
var duplicates = dupArray.GroupBy(n => n)
    .Where(g => g.Count() > 1)
    .Select(g => g.Key);
// Output: 2,3

// 2.10 Remove Duplicates
var unique = dupArray.Distinct();
// Output: 1,2,3,4,5,6
```

3. Mathematical Operations with LINQ

```csharp
// 3.1 Calculate Standard Deviation
double[] data = { 2, 4, 4, 4, 5, 5, 7, 9 };
double mean = data.Average();
double stdDev = Math.Sqrt(data.Average(v => Math.Pow(v - mean, 2)));
// Output: 2.0

// 3.2 Calculate Median
double Median(int[] arr) {
    var sorted = arr.OrderBy(n => n).ToList();
    int count = sorted.Count;
    if (count % 2 == 0)
        return (sorted[count / 2 - 1] + sorted[count / 2]) / 2.0;
    return sorted[count / 2];
}
var median = Median(new int[] { 1, 2, 3, 4, 5, 6 });
// Output: 3.5

// 3.3 Calculate Mode
var mode = new int[] { 1, 2, 2, 3, 3, 3, 4, 4, 4, 4 }
    .GroupBy(n => n)
    .OrderByDescending(g => g.Count())
    .First().Key;
// Output: 4

// 3.4 Calculate Range
var range = numbers.Max() - numbers.Min();
// Output: 9

// 3.5 Check for Perfect Number
bool IsPerfect(int n) {
    int sum = 0;
    for (int i = 1; i < n; i++)
        if (n % i == 0) sum += i;
    return sum == n;
}
var perfectNumbers = Enumerable.Range(1, 1000).Where(n => IsPerfect(n));
// Output: 6,28,496

// 3.6 Calculate Power
var powers = Enumerable.Range(1, 5).Select(n => Math.Pow(n, 2));
// Output: 1,4,9,16,25

// 3.7 Calculate Square Root
var squareRoots = numbers.Select(n => Math.Sqrt(n));
// Output: 1,1.414,1.732,2,2.236,2.449,2.646,2.828,3,3.162

// 3.8 Logarithmic Operations
var logs = numbers.Select(n => Math.Log(n));
// Output: 0,0.693,1.099,1.386,1.609,1.792,1.946,2.079,2.197,2.303

// 3.9 Trigonometric Operations
var trigValues = numbers.Select(n => new {
    Sin = Math.Sin(n),
    Cos = Math.Cos(n),
    Tan = Math.Tan(n)
});

// 3.10 Rounding Operations
var rounded = numbers.Select(n => Math.Round(n / 3.0, 2));
// Output: 0.33,0.67,1,1.33,1.67,2,2.33,2.67,3,3.33
```

PART 2: STRING OPERATIONS

4. Basic String Operations

```csharp
string[] names = { "Alice", "Bob", "Charlie", "David", "Eva", "Frank" };
string[] fruits = { "Apple", "Banana", "Cherry", "Date", "Elderberry" };

// 4.1 Find Strings Starting with 'A'
var startsWithA = names.Where(s => s.StartsWith("A"));
// Output: Alice

// 4.2 Find Strings Ending with 'e'
var endsWithE = names.Where(s => s.EndsWith("e"));
// Output: Alice, Charlie

// 4.3 Find Strings with Length > 4
var longNames = names.Where(s => s.Length > 4);
// Output: Alice, Charlie, David

// 4.4 Contains Substring
var containsLi = names.Where(s => s.Contains("li"));
// Output: Alice

// 4.5 Convert to Upper Case
var upperCase = names.Select(s => s.ToUpper());
// Output: ALICE, BOB, CHARLIE, DAVID, EVA, FRANK

// 4.6 Convert to Lower Case
var lowerCase = names.Select(s => s.ToLower());
// Output: alice, bob, charlie, david, eva, frank

// 4.7 Concatenate Strings
var concatenated = string.Join(", ", names);
// Output: Alice, Bob, Charlie, David, Eva, Frank

// 4.8 Reverse String
string ReverseString(string s) => new string(s.Reverse().ToArray());
var reversedNames = names.Select(s => ReverseString(s));
// Output: ecilA, boB, eilrahC, divaD, avE, knarF

// 4.9 Count Characters
var charCounts = names.Select(s => new { Word = s, Length = s.Length });
// Output: {Alice:5}, {Bob:3}, {Charlie:7}, {David:5}, {Eva:3}, {Frank:5}

// 4.10 Find Palindrome Strings
bool IsPalindromeString(string s) => s.Equals(ReverseString(s), StringComparison.OrdinalIgnoreCase);
var palindromes_ = new[] { "radar", "level", "hello", "world" }.Where(s => IsPalindromeString(s));
// Output: radar, level
```

5. Advanced String Operations

```csharp
// 5.1 Find Unique Characters
string text = "hello world";
var uniqueChars = text.Distinct().OrderBy(c => c);
// Output: d, e, h, l, o, r, w

// 5.2 Count Character Frequency
var charFrequency = text.GroupBy(c => c)
    .Select(g => new { Char = g.Key, Count = g.Count() });
// Output: {'h':1, 'e':1, 'l':3, 'o':2, ' ':1, 'w':1, 'r':1, 'd':1}

// 5.3 Find Strings with Vowels
bool HasVowels(string s) => s.Any(c => "aeiouAEIOU".Contains(c));
var wordsWithVowels = names.Where(s => HasVowels(s));
// Output: Alice, Bob, Charlie, David, Eva, Frank

// 5.4 Find Strings with Consonants
bool HasConsonants(string s) => s.Any(c => !"aeiouAEIOU ".Contains(c));
var wordsWithConsonants = names.Where(s => HasConsonants(s));
// Output: Alice, Bob, Charlie, David, Eva, Frank

// 5.5 Count Vowels
int CountVowels(string s) => s.Count(c => "aeiouAEIOU".Contains(c));
var vowelCounts = names.Select(s => new { Word = s, VowelCount = CountVowels(s) });
// Output: {Alice:3}, {Bob:1}, {Charlie:3}, {David:2}, {Eva:2}, {Frank:1}

// 5.6 Remove Spaces
var noSpaces = "Hello World".Replace(" ", "");
// Output: HelloWorld

// 5.7 Remove Duplicate Words
string sentence = "the quick brown fox jumps over the lazy dog";
var uniqueWords = sentence.Split(' ').Distinct();
// Output: the, quick, brown, fox, jumps, over, lazy, dog

// 5.8 Sort Words Alphabetically
var sortedWords = names.OrderBy(s => s);
// Output: Alice, Bob, Charlie, David, Eva, Frank

// 5.9 Sort Words by Length
var sortedByLength = names.OrderBy(s => s.Length);
// Output: Bob, Eva, Alice, David, Frank, Charlie

// 5.10 Find Longest Word
var longestWord = names.OrderByDescending(s => s.Length).First();
// Output: Charlie
```

6. String Manipulation Operations

```csharp
// 6.1 Substring Extraction
string sample = "Hello World";
var first5 = sample.Substring(0, 5);
// Output: Hello
var last5 = sample.Substring(sample.Length - 5);
// Output: World

// 6.2 Split String
var words = sample.Split(' ');
// Output: ["Hello", "World"]

// 6.3 Join with Separator
var joined = string.Join("-", names);
// Output: Alice-Bob-Charlie-David-Eva-Frank

// 6.4 Replace Characters
var replaced = sample.Replace('o', '0');
// Output: Hell0 W0rld

// 6.5 Replace Substring
var replacedText = sample.Replace("World", "C#");
// Output: Hello C#

// 6.6 Trim Whitespace
string withSpaces = "   Hello World   ";
var trimmed = withSpaces.Trim();
// Output: Hello World

// 6.7 Remove Characters
var withoutVowels = new string(sample.Where(c => !"aeiouAEIOU".Contains(c)).ToArray());
// Output: Hll Wrld

// 6.8 Extract Digits
string mixed = "a1b2c3d4";
var digits = new string(mixed.Where(char.IsDigit).ToArray());
// Output: 1234

// 6.9 Extract Letters
var letters = new string(mixed.Where(char.IsLetter).ToArray());
// Output: abcd

// 6.10 Extract Alphanumeric
var alphanumeric = new string(mixed.Where(char.IsLetterOrDigit).ToArray());
// Output: a1b2c3d4
```

7. Complex String Operations with LINQ

```csharp
// 7.1 Anagram Check
bool AreAnagrams(string s1, string s2) {
    if (s1.Length != s2.Length) return false;
    return s1.OrderBy(c => c).SequenceEqual(s2.OrderBy(c => c));
}
var anagramResult = AreAnagrams("listen", "silent");
// Output: true

// 7.2 Find Common Characters
string s1 = "hello", s2 = "world";
var commonChars = s1.Intersect(s2);
// Output: l, o

// 7.3 Find Characters in First but Not Second
var inFirstNotSecond = s1.Except(s2);
// Output: h, e

// 7.4 Find Characters in Both
var union = s1.Union(s2);
// Output: h, e, l, o, w, r, d

// 7.5 Group Anagrams
string[] wordsArray = { "cat", "dog", "tac", "god", "act" };
var anagramGroups = wordsArray.GroupBy(w => new string(w.OrderBy(c => c).ToArray()))
    .Select(g => new { Key = g.Key, Words = g.ToList() });
// Output: {act: [cat, tac, act]}, {dgo: [dog, god]}

// 7.6 Find First Non-Repeating Character
char FirstNonRepeating(string s) {
    return s.GroupBy(c => c).First(g => g.Count() == 1).Key;
}
var firstNonRepeat = FirstNonRepeating("swiss");
// Output: w

// 7.7 Find Most Frequent Character
char MostFrequent(string s) {
    return s.GroupBy(c => c).OrderByDescending(g => g.Count()).First().Key;
}
var mostFrequent = MostFrequent("hello world");
// Output: l

// 7.8 Check if String is Palindrome
bool IsPalindrome(string s) => s.SequenceEqual(s.Reverse());
var isPal = IsPalindrome("radar");
// Output: true

// 7.9 Check if String is Isogram
bool IsIsogram(string s) => s.Distinct().Count() == s.Length;
var isIsogram = IsIsogram("isogram");
// Output: true

// 7.10 Count Occurrences of Substring
int CountOccurrences(string text, string pattern) {
    return text.Split(new[] { pattern }, StringSplitOptions.None).Length - 1;
}
var occurrences = CountOccurrences("hello hello hello", "hello");
// Output: 3
```

PART 3: COMBINED NUMBER & STRING OPERATIONS

8. Converting Between Types

```csharp
// 8.1 String to Integer
string numStr = "123";
int parsedInt = int.Parse(numStr);
// Output: 123

// 8.2 Integer to String
int num = 456;
string strNum = num.ToString();
// Output: "456"

// 8.3 String to Double
string doubleStr = "123.45";
double parsedDouble = double.Parse(doubleStr);
// Output: 123.45

// 8.4 String Array to Integer Array
string[] strNumbers = { "1", "2", "3", "4", "5" };
int[] intNumbers = strNumbers.Select(int.Parse).ToArray();
// Output: [1,2,3,4,5]

// 8.5 Integer Array to String Array
int[] intArray = { 1, 2, 3, 4, 5 };
string[] strArray = intArray.Select(i => i.ToString()).ToArray();
// Output: ["1","2","3","4","5"]

// 8.6 Char to Integer
char c = '5';
int charToInt = c - '0';
// Output: 5

// 8.7 String to Boolean
string boolStr = "true";
bool parsedBool = bool.Parse(boolStr);
// Output: true

// 8.8 Convert using Convert Class
var converted = Convert.ToInt32("123");
// Output: 123

// 8.9 Try Parse
int result;
bool success = int.TryParse("456", out result);
// Output: success=true, result=456

// 8.10 Convert Hexadecimal
int hex = Convert.ToInt32("FF", 16);
// Output: 255
```

9. Formatting Operations

```csharp
// 9.1 Number Formatting
double number = 1234.5678;
var formatted = number.ToString("F2");
// Output: 1234.57

// 9.2 Currency Formatting
var currency = number.ToString("C");
// Output: $1,234.57 (US)

// 9.3 Percentage Formatting
double percentage = 0.85;
var percent = percentage.ToString("P2");
// Output: 85.00%

// 9.4 Scientific Notation
var scientific = number.ToString("E2");
// Output: 1.23E+003

// 9.5 Custom Number Format
var customFormat = number.ToString("#,##0.00");
// Output: 1,234.57

// 9.6 String Formatting
string formattedString = string.Format("Hello {0}, you are {1} years old", "John", 30);
// Output: Hello John, you are 30 years old

// 9.7 Interpolated String
int age = 25;
string name = "Alice";
var interpolated = $"Name: {name}, Age: {age}";
// Output: Name: Alice, Age: 25

// 9.8 Pad Left
string paddedLeft = "Hello".PadLeft(10);
// Output: "     Hello"

// 9.9 Pad Right
string paddedRight = "Hello".PadRight(10);
// Output: "Hello     "

// 9.10 Format Date
DateTime now = DateTime.Now;
var dateFormat = now.ToString("yyyy-MM-dd HH:mm:ss");
// Output: 2024-01-15 14:30:00
```

10. LINQ Query Expressions Examples

```csharp
// 10.1 Basic Query Expression
var evenNumbersQuery = from n in numbers
                       where n % 2 == 0
                       select n;
// Output: 2,4,6,8,10

// 10.2 Complex Query Expression
var complexQuery = from n in numbers
                   where n > 3
                   orderby n descending
                   select new { Number = n, Square = n * n };
// Output: {10,100}, {9,81}, {8,64}, {7,49}, {6,36}, {5,25}, {4,16}

// 10.3 Join Query
string[] fruits1 = { "apple", "banana", "cherry" };
string[] fruits2 = { "Apple", "Banana", "Cherry" };
var joinQuery = from f1 in fruits1
                join f2 in fruits2 on f1.ToLower() equals f2.ToLower()
                select new { Fruit1 = f1, Fruit2 = f2 };
// Output: {apple,Apple}, {banana,Banana}, {cherry,Cherry}

// 10.4 Group Query
var groupQuery = from n in numbers
                 group n by n % 2 == 0 ? "Even" : "Odd" into g
                 select new { Type = g.Key, Numbers = g };
// Output: Even: [2,4,6,8,10], Odd: [1,3,5,7,9]

// 10.5 Let Query
var letQuery = from n in numbers
               let squared = n * n
               where squared > 20
               select new { Number = n, Squared = squared };
// Output: {5,25}, {6,36}, {7,49}, {8,64}, {9,81}, {10,100}

// 10.6 Multiple Conditions Query
var multiCond = from n in numbers
                where n > 3 && n < 8
                select n;
// Output: 4,5,6,7

// 10.7 Select Many Query
string[] sentences = { "Hello World", "C# Programming", "LINQ Queries" };
var wordsQuery = from s in sentences
                 from word in s.Split(' ')
                 select word;
// Output: Hello, World, C#, Programming, LINQ, Queries

// 10.8 Nested Query
var nestedQuery = from n in numbers
                  where (from m in numbers where m > 5 select m).Contains(n)
                  select n;
// Output: 6,7,8,9,10

// 10.9 Aggregate Query
var aggregate = (from n in numbers
                 where n % 2 == 0
                 select n).Average();
// Output: 6

// 10.10 Distinct Query
var distinct = (from n in new[] { 1, 2, 2, 3, 3, 3 }
                select n).Distinct();
// Output: 1,2,3
```

PART 4: INTERVIEW PROGRAMMING PROBLEMS

11. Number Interview Problems

```csharp
// 11.1 FizzBuzz
string[] FizzBuzz(int n) {
    return Enumerable.Range(1, n)
        .Select(i => i % 15 == 0 ? "FizzBuzz" :
                     i % 3 == 0 ? "Fizz" :
                     i % 5 == 0 ? "Buzz" :
                     i.ToString())
        .ToArray();
}
// Output for n=15: 1,2,Fizz,4,Buzz,Fizz,7,8,Fizz,Buzz,11,Fizz,13,14,FizzBuzz

// 11.2 Binary Search
int BinarySearch(int[] arr, int target) {
    int left = 0, right = arr.Length - 1;
    while (left <= right) {
        int mid = (left + right) / 2;
        if (arr[mid] == target) return mid;
        if (arr[mid] < target) left = mid + 1;
        else right = mid - 1;
    }
    return -1;
}
// Output: returns index of target or -1

// 11.3 Reverse Integer
int ReverseInteger(int n) {
    bool isNegative = n < 0;
    string str = Math.Abs(n).ToString();
    string reversed = new string(str.Reverse().ToArray());
    int result = int.Parse(reversed);
    return isNegative ? -result : result;
}
// Output: 123 -> 321, -123 -> -321

// 11.4 Roman to Integer
int RomanToInt(string s) {
    var map = new Dictionary<char, int> {
        {'I', 1}, {'V', 5}, {'X', 10}, {'L', 50},
        {'C', 100}, {'D', 500}, {'M', 1000}
    };
    int result = 0;
    for (int i = 0; i < s.Length; i++) {
        if (i + 1 < s.Length && map[s[i]] < map[s[i + 1]])
            result -= map[s[i]];
        else
            result += map[s[i]];
    }
    return result;
}
// Output: "MCMXCIV" -> 1994

// 11.5 Two Sum Problem
int[] TwoSum(int[] nums, int target) {
    var dict = new Dictionary<int, int>();
    for (int i = 0; i < nums.Length; i++) {
        int complement = target - nums[i];
        if (dict.ContainsKey(complement))
            return new[] { dict[complement], i };
        dict[nums[i]] = i;
    }
    return new int[0];
}
// Output: [2,7,11,15], target=9 -> [0,1]

// 11.6 Find Missing Number
int FindMissingNumber(int[] nums) {
    int n = nums.Length;
    int total = n * (n + 1) / 2;
    return total - nums.Sum();
}
// Output: [0,1,3] -> 2

// 11.7 Move Zeroes
void MoveZeroes(int[] nums) {
    int index = 0;
    foreach (int num in nums)
        if (num != 0) nums[index++] = num;
    while (index < nums.Length) nums[index++] = 0;
}
// Output: [0,1,0,3,12] -> [1,3,12,0,0]

// 11.8 Contains Duplicate
bool ContainsDuplicate(int[] nums) {
    return nums.Distinct().Count() < nums.Length;
}
// Output: [1,2,3,1] -> true

// 11.9 Maximum Subarray
int MaxSubarray(int[] nums) {
    int maxSoFar = nums[0], maxEndingHere = nums[0];
    for (int i = 1; i < nums.Length; i++) {
        maxEndingHere = Math.Max(nums[i], maxEndingHere + nums[i]);
        maxSoFar = Math.Max(maxSoFar, maxEndingHere);
    }
    return maxSoFar;
}
// Output: [-2,1,-3,4,-1,2,1,-5,4] -> 6

// 11.10 Product Except Self
int[] ProductExceptSelf(int[] nums) {
    int n = nums.Length;
    int[] result = new int[n];
    int left = 1, right = 1;
    for (int i = 0; i < n; i++) {
        result[i] = left;
        left *= nums[i];
    }
    for (int i = n - 1; i >= 0; i--) {
        result[i] *= right;
        right *= nums[i];
    }
    return result;
}
// Output: [1,2,3,4] -> [24,12,8,6]
```

12. String Interview Problems

```csharp
// 12.1 Valid Anagram
bool IsAnagram(string s, string t) {
    if (s.Length != t.Length) return false;
    return s.OrderBy(c => c).SequenceEqual(t.OrderBy(c => c));
}
// Output: "anagram", "nagaram" -> true

// 12.2 First Unique Character
int FirstUniqChar(string s) {
    var freq = s.GroupBy(c => c)
        .ToDictionary(g => g.Key, g => g.Count());
    for (int i = 0; i < s.Length; i++)
        if (freq[s[i]] == 1) return i;
    return -1;
}
// Output: "leetcode" -> 0

// 12.3 Longest Palindrome
int LongestPalindrome(string s) {
    int length = 0;
    bool hasOdd = false;
    var freq = s.GroupBy(c => c)
        .Select(g => g.Count());
    foreach (int count in freq) {
        if (count % 2 == 0) length += count;
        else { length += count - 1; hasOdd = true; }
    }
    return hasOdd ? length + 1 : length;
}
// Output: "abccccdd" -> 7

// 12.4 String Compression
string CompressString(string chars) {
    StringBuilder result = new StringBuilder();
    int count = 1;
    for (int i = 0; i < chars.Length; i++) {
        if (i + 1 < chars.Length && chars[i] == chars[i + 1])
            count++;
        else {
            result.Append(chars[i]);
            if (count > 1) result.Append(count);
            count = 1;
        }
    }
    return result.ToString();
}
// Output: "aabcccccaaa" -> "a2bc5a3"

// 12.5 String Reversal
string ReverseWords(string s) {
    return string.Join(" ", s.Split(' ')
        .Where(word => !string.IsNullOrWhiteSpace(word))
        .Reverse());
}
// Output: "the sky is blue" -> "blue is sky the"

// 12.6 Longest Common Prefix
string LongestCommonPrefix(string[] strs) {
    if (strs.Length == 0) return "";
    string prefix = strs[0];
    for (int i = 1; i < strs.Length; i++) {
        while (strs[i].IndexOf(prefix) != 0) {
            prefix = prefix.Substring(0, prefix.Length - 1);
            if (string.IsNullOrEmpty(prefix)) return "";
        }
    }
    return prefix;
}
// Output: ["flower","flow","flight"] -> "fl"

// 12.7 Count and Say
string CountAndSay(int n) {
    if (n == 1) return "1";
    string prev = CountAndSay(n - 1);
    StringBuilder result = new StringBuilder();
    int count = 1;
    for (int i = 0; i < prev.Length; i++) {
        if (i + 1 < prev.Length && prev[i] == prev[i + 1])
            count++;
        else {
            result.Append(count).Append(prev[i]);
            count = 1;
        }
    }
    return result.ToString();
}
// Output: n=4 -> "1211"

// 12.8 Valid Parentheses
bool IsValid(string s) {
    var stack = new Stack<char>();
    var pairs = new Dictionary<char, char> {
        {')', '('}, {'}', '{'}, {']', '['}
    };
    foreach (char c in s) {
        if (pairs.ContainsKey(c)) {
            if (stack.Count == 0 || stack.Pop() != pairs[c])
                return false;
        } else {
            stack.Push(c);
        }
    }
    return stack.Count == 0;
}
// Output: "()[]{}" -> true

// 12.9 Implement strStr()
int StrStr(string haystack, string needle) {
    if (string.IsNullOrEmpty(needle)) return 0;
    for (int i = 0; i <= haystack.Length - needle.Length; i++) {
        if (haystack.Substring(i, needle.Length) == needle)
            return i;
    }
    return -1;
}
// Output: "hello", "ll" -> 2

// 12.10 Longest Substring Without Repeating
int LengthOfLongestSubstring(string s) {
    int maxLength = 0, start = 0;
    var set = new HashSet<char>();
    for (int i = 0; i < s.Length; i++) {
        while (set.Contains(s[i])) {
            set.Remove(s[start]);
            start++;
        }
        set.Add(s[i]);
        maxLength = Math.Max(maxLength, i - start + 1);
    }
    return maxLength;
}
// Output: "abcabcbb" -> 3
```

13. Advanced Interview Problems

```csharp
// 13.1 Merge Sorted Arrays
void Merge(int[] nums1, int m, int[] nums2, int n) {
    int i = m - 1, j = n - 1, k = m + n - 1;
    while (i >= 0 && j >= 0) {
        if (nums1[i] > nums2[j])
            nums1[k--] = nums1[i--];
        else
            nums1[k--] = nums2[j--];
    }
    while (j >= 0)
        nums1[k--] = nums2[j--];
}
// Output: nums1=[1,2,3,0,0,0], m=3, nums2=[2,5,6], n=3 -> [1,2,2,3,5,6]

// 13.2 Intersection of Two Arrays
int[] Intersection(int[] nums1, int[] nums2) {
    return nums1.Intersect(nums2).ToArray();
}
// Output: [1,2,2,1], [2,2] -> [2]

// 13.3 Plus One
int[] PlusOne(int[] digits) {
    for (int i = digits.Length - 1; i >= 0; i--) {
        if (digits[i] < 9) {
            digits[i]++;
            return digits;
        }
        digits[i] = 0;
    }
    int[] result = new int[digits.Length + 1];
    result[0] = 1;
    return result;
}
// Output: [1,2,3] -> [1,2,4]

// 13.4 Single Number
int SingleNumber(int[] nums) {
    int result = 0;
    foreach (int num in nums)
        result ^= num;
    return result;
}
// Output: [2,2,1] -> 1

// 13.5 Majority Element
int MajorityElement(int[] nums) {
    return nums.GroupBy(n => n)
        .OrderByDescending(g => g.Count())
        .First().Key;
}
// Output: [3,2,3] -> 3

// 13.6 Rotate Array
void Rotate(int[] nums, int k) {
    k = k % nums.Length;
    Array.Reverse(nums);
    Array.Reverse(nums, 0, k);
    Array.Reverse(nums, k, nums.Length - k);
}
// Output: [1,2,3,4,5,6,7], k=3 -> [5,6,7,1,2,3,4]

// 13.7 Word Pattern
bool WordPattern(string pattern, string str) {
    var words = str.Split(' ');
    if (pattern.Length != words.Length) return false;
    var map = new Dictionary<char, string>();
    var set = new HashSet<string>();
    for (int i = 0; i < pattern.Length; i++) {
        if (map.ContainsKey(pattern[i])) {
            if (map[pattern[i]] != words[i]) return false;
        } else {
            if (set.Contains(words[i])) return false;
            map[pattern[i]] = words[i];
            set.Add(words[i]);
        }
    }
    return true;
}
// Output: pattern="abba", str="dog cat cat dog" -> true

// 13.8 Repeated Substring Pattern
bool RepeatedSubstringPattern(string s) {
    string doubled = s + s;
    return doubled.Substring(1, doubled.Length - 2).Contains(s);
}
// Output: "abab" -> true

// 13.9 Buddy Strings
bool BuddyStrings(string A, string B) {
    if (A.Length != B.Length) return false;
    if (A == B) return A.Distinct().Count() < A.Length;
    var diff = new List<int>();
    for (int i = 0; i < A.Length; i++) {
        if (A[i] != B[i]) diff.Add(i);
    }
    return diff.Count == 2 && A[diff[0]] == B[diff[1]] && A[diff[1]] == B[diff[0]];
}
// Output: "ab", "ba" -> true

// 13.10 Detect Capital
bool DetectCapitalUse(string word) {
    return word.All(char.IsUpper) ||
           word.All(char.IsLower) ||
           (char.IsUpper(word[0]) && word.Substring(1).All(char.IsLower));
}
// Output: "USA" -> true, "FlaG" -> false
```

14. LINQ-Specific Interview Problems

```csharp
// 14.1 LINQ to Objects
var result = Enumerable.Range(1, 100)
    .Where(n => n % 2 == 0)
    .Select(n => n * n)
    .Take(5)
    .ToList();
// Output: [4,16,36,64,100]

// 14.2 LINQ to Strings
string str = "Hello World";
var query = str.GroupBy(c => char.ToLower(c))
    .Select(g => new { Char = g.Key, Count = g.Count() });
// Output: {'h':1, 'e':1, 'l':3, 'o':2, ' ':1, 'w':1, 'r':1, 'd':1}

// 14.3 Custom LINQ Extensions
public static class Extensions {
    public static IEnumerable<T> WhereGreater<T>(this IEnumerable<T> source, T threshold) where T : IComparable<T> {
        return source.Where(item => item.CompareTo(threshold) > 0);
    }
}
var greaterThanFive = new int[] { 1, 2, 3, 4, 5, 6, 7 }.WhereGreater(5);
// Output: [6,7]

// 14.4 LINQ with Multiple Conditions
var filtered = Enumerable.Range(1, 20)
    .Where(n => n % 2 == 0 && n % 3 == 0)
    .Select(n => new { Number = n, IsMultipleOfSix = true });
// Output: [6,12,18]

// 14.5 Aggregate with LINQ
var maxNumber = Enumerable.Range(1, 10)
    .Aggregate((max, next) => next > max ? next : max);
// Output: 10

// 14.6 LINQ to XML
// var xmlDoc = XDocument.Load("data.xml");
// var result = from e in xmlDoc.Descendants("Employee")
//              where (int)e.Element("Salary") > 50000
//              select new { Name = e.Element("Name").Value, Salary = e.Element("Salary").Value };

// 14.7 Parallel LINQ
var parallelQuery = Enumerable.Range(1, 1000)
    .AsParallel()
    .Where(n => n % 2 == 0)
    .Select(n => n * n)
    .ToList();

// 14.8 LINQ to DataTable
// DataTable dt = new DataTable();
// var query = from row in dt.AsEnumerable()
//             where row.Field<int>("Age") > 30
//             select row;

// 14.9 Custom Comparer with LINQ
class StringLengthComparer : IComparer<string> {
    public int Compare(string x, string y) => x.Length.CompareTo(y.Length);
}
var sorted = new[] { "abc", "a", "ab", "abcd" }
    .OrderBy(s => s, new StringLengthComparer());
// Output: ["a", "ab", "abc", "abcd"]

// 14.10 LINQ with Tuples
var tupleQuery = Enumerable.Range(1, 5)
    .Select(n => Tuple.Create(n, n * n, n * n * n));
// Output: (1,1,1), (2,4,8), (3,9,27), (4,16,64), (5,25,125)
```

PART 5: REAL-WORLD SCENARIOS

15. Data Processing Scenarios

```csharp
// 15.1 Employee Data Processing
class Employee {
    public int Id { get; set; }
    public string Name { get; set; }
    public decimal Salary { get; set; }
    public string Department { get; set; }
}

var employees = new List<Employee> {
    new Employee { Id = 1, Name = "John", Salary = 50000, Department = "IT" },
    new Employee { Id = 2, Name = "Jane", Salary = 60000, Department = "HR" },
    new Employee { Id = 3, Name = "Bob", Salary = 55000, Department = "IT" }
};

// Get Average Salary by Department
var avgSalaryByDept = employees
    .GroupBy(e => e.Department)
    .Select(g => new { Department = g.Key, AverageSalary = g.Average(e => e.Salary) });
// Output: IT: 52500, HR: 60000

// Get Top Earners
var topEarners = employees
    .OrderByDescending(e => e.Salary)
    .Take(2);
// Output: Jane(60000), Bob(55000)

// 15.2 Shopping Cart Processing
var orders = new List<Order> {
    new Order { Id = 1, Items = new List<Item> { new Item { Name = "Laptop", Price = 1000, Quantity = 1 } } },
    new Order { Id = 2, Items = new List<Item> { new Item { Name = "Mouse", Price = 25, Quantity = 2 } } }
};

var totalRevenue = orders
    .SelectMany(o => o.Items)
    .Sum(i => i.Price * i.Quantity);

var popularItems = orders
    .SelectMany(o => o.Items)
    .GroupBy(i => i.Name)
    .Select(g => new { Item = g.Key, TotalQuantity = g.Sum(i => i.Quantity) })
    .OrderByDescending(x => x.TotalQuantity);

// 15.3 Log File Processing
string[] logEntries = {
    "ERROR: Database connection failed",
    "INFO: User logged in",
    "WARNING: Disk space low",
    "ERROR: Timeout occurred",
    "INFO: User logged out"
};

var errorCount = logEntries.Count(line => line.StartsWith("ERROR"));
var warningCount = logEntries.Count(line => line.StartsWith("WARNING"));
var infoCount = logEntries.Count(line => line.StartsWith("INFO"));

// 15.4 Password Validation
bool IsValidPassword(string password) {
    return password.Length >= 8 &&
           password.Any(char.IsUpper) &&
           password.Any(char.IsLower) &&
           password.Any(char.IsDigit) &&
           password.Any(c => !char.IsLetterOrDigit(c));
}

// 15.5 Email Validation
bool IsValidEmail(string email) {
    return email.Contains("@") &&
           email.Contains(".") &&
           email.IndexOf("@") < email.LastIndexOf(".");
}

// 15.6 Phone Number Formatting
string FormatPhoneNumber(string phone) {
    string digits = new string(phone.Where(char.IsDigit).ToArray());
    if (digits.Length == 10)
        return $"({digits.Substring(0, 3)}) {digits.Substring(3, 3)}-{digits.Substring(6)}";
    return phone;
}

// 15.7 CSV Parsing
string csvData = "Name,Age,City\nJohn,30,NYC\nJane,25,LA";
var records = csvData.Split('\n')
    .Skip(1)
    .Select(line => line.Split(','))
    .Select(parts => new { Name = parts[0], Age = int.Parse(parts[1]), City = parts[2] });

// 15.8 JSON Processing (using Newtonsoft.Json)
/* 
string json = "[{\"name\":\"John\",\"age\":30},{\"name\":\"Jane\",\"age\":25}]";
var people = JsonConvert.DeserializeObject<List<Person>>(json);
var averageAge = people.Average(p => p.Age);
*/

// 15.9 File Processing
string[] fileLines = File.ReadAllLines("data.txt");
var processedData = fileLines
    .Where(line => !string.IsNullOrWhiteSpace(line))
    .Select(line => line.Split('|'))
    .Select(parts => new { Id = int.Parse(parts[0]), Value = parts[1] });

// 15.10 Batch Processing
var batchSize = 100;
var data = Enumerable.Range(1, 1000);
var batches = data.Select((item, index) => new { item, index })
    .GroupBy(x => x.index / batchSize)
    .Select(g => g.Select(x => x.item).ToList());
```

CONCLUSION

This comprehensive guide covers over 300 programming examples covering number operations, string operations, LINQ queries, and interview problems. Each example includes:

1. Clear functionality description
2. Implementation code
3. Expected output

Key Topics Covered:

· Number Operations: Basic arithmetic, mathematical functions, prime numbers, Fibonacci, factorial, etc.
· String Operations: Manipulation, searching, formatting, validation, etc.
· LINQ Operations: Query expressions, aggregations, joins, groupings, etc.
· Interview Problems: Common coding challenges with solutions
· Real-world Scenarios: Practical applications of these concepts

Best Practices:

1. Always handle edge cases
2. Use appropriate data types
3. Consider performance implications
4. Write readable and maintainable code
5. Use LINQ for cleaner, more expressive code
6. Validate inputs
7. Handle exceptions appropriately

This resource is perfect for:

· Interview Preparation: Practice common coding problems
· Learning: Understand core programming concepts
· Reference: Quick lookup for common operations
· Code Review: Improve code quality and readability
· Teaching: Use as teaching material for students

<!-- examples:start -->
## More examples & practice

The note shows many one-line LINQ answers. These examples show the parts that are hard to see from a one-liner: when a query really runs, a wrong `Range` call, `Aggregate` with a seed, joins that keep empty groups, hidden cost, and ordering in parallel queries.

### Example 1 — Deferred execution: a query runs every time you enumerate it
The key points say "queries run when enumerated". This program prints a line each time the filter runs, so you can see when the work happens.
```csharp
var numbers = new List<int> { 1, 2, 3 };
var query = numbers.Where(n => { Console.WriteLine($"  checking {n}"); return n > 1; });
Console.WriteLine("Query defined");                       // nothing has been checked yet

numbers.Add(4);                                           // the query will see this item
Console.WriteLine("First run: " + string.Join(",", query));

numbers.Add(5);
int c = query.Count();                                    // runs the whole query again
Console.WriteLine("Count = " + c);

var snapshot = query.ToList();                            // runs once and stores the result
numbers.Add(6);
Console.WriteLine("snapshot = " + snapshot.Count);        // does not change and does not run the filter
Console.WriteLine("live query = " + query.Count());       // runs again and sees item 6
```
```text
Query defined
  checking 1
  checking 2
  checking 3
  checking 4
First run: 2,3,4
  checking 1
  checking 2
  checking 3
  checking 4
  checking 5
Count = 4
  checking 1
  checking 2
  checking 3
  checking 4
  checking 5
snapshot = 4
  checking 1
  checking 2
  checking 3
  checking 4
  checking 5
  checking 6
live query = 5
```
**Why it matters:** `ToList()` freezes the result. Keep a deferred query only when you want it to reflect later changes, and materialize it when you will use the result more than once.

### Example 2 — `Enumerable.Range(start, count)` and `Chunk` for batches (2.3, 15.10)
Section 2.3 calls `Enumerable.Range(10, 100)` and lists `111` in its output. The second argument of `Range` is the **count**, not the end value, so that call returns 10 to 109 and `111` is never reached. Batch processing (15.10) can also be shorter with `Chunk` (.NET 6+).
```csharp
static bool IsPalindromeNumber(int n)
{
    string s = n.ToString();
    return s.SequenceEqual(s.Reverse());
}

var wrong = Enumerable.Range(10, 100).Where(IsPalindromeNumber);   // 10..109
var right = Enumerable.Range(10, 102).Where(IsPalindromeNumber);   // 10..111
Console.WriteLine("Range(10,100): " + string.Join(",", wrong));
Console.WriteLine("Range(10,102): " + string.Join(",", right));

// Batches of 4: replaces Select((item, index)) + GroupBy(index / size)
foreach (int[] batch in Enumerable.Range(1, 10).Chunk(4))
    Console.WriteLine("[" + string.Join(",", batch) + "]");
```
```text
Range(10,100): 11,22,33,44,55,66,77,88,99,101
Range(10,102): 11,22,33,44,55,66,77,88,99,101,111
[1,2,3,4]
[5,6,7,8]
[9,10]
```
**Why it matters:** to get numbers from `a` to `b` write `Enumerable.Range(a, b - a + 1)`. `Chunk` returns arrays, and the last batch can be shorter.

### Example 3 — `Aggregate` with a seed: sums, text and running totals
The note uses `Aggregate` once, to find the maximum. Its real strength is that you choose the starting value (seed) and the type of the result.
```csharp
int[] nums = { 1, 2, 3, 4, 5 };

int sumOfSquares = nums.Aggregate(0, (acc, n) => acc + n * n);
int factorial    = nums.Aggregate(1, (acc, n) => acc * n);
string text      = nums.Aggregate("", (acc, n) => acc.Length == 0 ? n.ToString() : acc + "-" + n);

// running totals: the accumulator is a list
List<int> running = nums.Aggregate(new List<int>(), (list, n) =>
{
    list.Add((list.Count == 0 ? 0 : list[^1]) + n);
    return list;
});

Console.WriteLine(sumOfSquares);
Console.WriteLine(factorial);
Console.WriteLine(text);
Console.WriteLine(string.Join(",", running));

int[] empty = Array.Empty<int>();
Console.WriteLine(empty.Aggregate(0, (a, n) => a + n));          // with a seed: fine
Console.WriteLine(empty.DefaultIfEmpty(0).Max());                // Max() alone would throw
```
```text
55
120
1-2-3-4-5
1,3,6,10,15
0
0
```
**Why it matters:** `Aggregate` without a seed, `Max()`, `Min()` and `First()` throw `InvalidOperationException` on an empty sequence. Say how you handle empty input.

> [!TIP]
> For text, `string.Join("-", nums)` is simpler and faster than `Aggregate`. Use `Aggregate` when the result is a different type than the items.

### Example 4 — Joins that keep empty groups (10.3, 15.1)
The note's join example uses `join ... select`, which is an inner join: items without a partner disappear. Adding `into` turns it into a group join, which keeps every parent, like a SQL left join.
```csharp
var depts = new[] { new { Id = 1, Name = "IT" }, new { Id = 2, Name = "HR" }, new { Id = 3, Name = "Finance" } };
var staff = new[]
{
    new { Name = "Ann",  DeptId = 1 },
    new { Name = "Bob",  DeptId = 1 },
    new { Name = "Cara", DeptId = 2 },
};

// Inner join: Finance is missing
var inner = from d in depts
            join e in staff on d.Id equals e.DeptId
            select new { Dept = d.Name, Employee = e.Name };
Console.WriteLine("Inner rows: " + inner.Count());

// Group join: every department appears, even with 0 people
var report = from d in depts
             join e in staff on d.Id equals e.DeptId into members
             select new { d.Name, Count = members.Count(), Names = string.Join("/", members.Select(m => m.Name)) };
foreach (var r in report)
    Console.WriteLine($"{r.Name}: {r.Count} ({r.Names})");

// ToLookup: build the index once, then look up many times
var byDept = staff.ToLookup(s => s.DeptId);
Console.WriteLine("Dept 1 has " + byDept[1].Count() + ", dept 9 has " + byDept[9].Count());
```
```text
Inner rows: 3
IT: 2 (Ann/Bob)
HR: 1 (Cara)
Finance: 0 ()
Dept 1 has 2, dept 9 has 0
```
**Why it matters:** `ToLookup` returns an empty group for a missing key, while a `Dictionary` throws `KeyNotFoundException`.

### Example 5 — The hidden cost of "short" LINQ (the tip in the note)
The tip says to avoid `Count()` and repeated enumeration. This code counts how many source items are read.
```csharp
int reads = 0;
IEnumerable<int> Source()
{
    for (int i = 1; i <= 1000; i++) { reads++; yield return i; }
}

var evens = Source().Where(n => n % 2 == 0);

reads = 0; bool a = evens.Count() > 0;      // counts all of them just to ask "is there any?"
Console.WriteLine("Count() > 0 read " + reads);

reads = 0; bool b = evens.Any();            // stops at the first match (2)
Console.WriteLine("Any() read " + reads);

reads = 0;
int total = evens.Sum();                    // enumeration 1
int items = evens.Count();                  // enumeration 2
Console.WriteLine("Sum + Count read " + reads);

reads = 0;
var list = evens.ToList();                  // enumerate once, then reuse
int total2 = list.Sum();
int items2 = list.Count;
Console.WriteLine("ToList once read " + reads);

var people = new[] { ("Ann", 31), ("Bob", 25), ("Cara", 40) };
Console.WriteLine(people.MinBy(p => p.Item2));                           // one pass, .NET 6+
Console.WriteLine(people.OrderBy(p => p.Item2).First());                 // sorts everything first
```
```text
Count() > 0 read 1000
Any() read 2
Sum + Count read 2000
ToList once read 1000
(Bob, 25)
(Bob, 25)
```
**Why it matters:** use `Any()` for "is there at least one", `MinBy`/`MaxBy` for the smallest or largest item, and `ToList()` before using a result twice. When the source is a database query, every extra enumeration is an extra round trip.

### Example 6 — Parallel LINQ (14.7) and element order
The note's `AsParallel()` example does not say that the output order is not guaranteed. `AsOrdered()` keeps the source order, at a small cost.
```csharp
var unordered = Enumerable.Range(1, 10).AsParallel().Select(n => n * n).ToList();   // order may differ
var ordered   = Enumerable.Range(1, 10).AsParallel().AsOrdered().Select(n => n * n).ToList();

Console.WriteLine("Same items: " + unordered.OrderBy(x => x).SequenceEqual(ordered));
Console.WriteLine("Ordered:    " + string.Join(",", ordered));
```
```text
Same items: True
Ordered:    1,4,9,16,25,36,49,64,81,100
```
> [!WARNING]
> Squaring a number is far too cheap for PLINQ: the cost of splitting the work is bigger than the work. Use `AsParallel` for CPU-heavy items (image processing, hashing) and measure first.

### Practice
1. Use `Chunk` to split `Enumerable.Range(1, 7)` into batches of 3 and print the batch sizes.
   **Answer:**
   ```csharp
   Console.WriteLine(string.Join(",", Enumerable.Range(1, 7).Chunk(3).Select(b => b.Length)));   // 3,3,1
   ```
2. What does `Enumerable.Range(5, 3)` return?
   **Answer:** `5,6,7`: start at 5 and produce 3 numbers.
3. Write a LINQ query that returns each department name with its highest-paid person, using `MaxBy`.
   **Answer:**
   ```csharp
   var top = employees.GroupBy(e => e.Department)
                      .Select(g => new { Dept = g.Key, Top = g.MaxBy(e => e.Salary)!.Name });
   ```
<!-- examples:end -->
