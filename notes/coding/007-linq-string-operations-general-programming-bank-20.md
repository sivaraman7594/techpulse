<!-- part: LINQ Guide & Query Banks -->
# LINQ String Operations & General Programming Bank — 200+ Scenarios (Claude)
> From your notes · Claude · updated 2 Aug 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> 200+ LINQ scenarios in seven categories, covering characters, words, string lists, math, collection algorithms and text processing.

```mermaid
flowchart LR
    A["LINQ string bank"] --> B["1 Character analysis"]
    A --> C["2 Word processing"]
    A --> D["3 String collections"]
    A --> E["4 Number and math"]
    A --> F["5 Collection algorithms"]
    A --> G["6 Text scenarios"]
    A --> H["7 Advanced techniques"]
```

### Key points
- **Characters** - GroupBy(c => c) for frequency, Where(char.IsLetter) to filter.
- **Words** - Split then GroupBy, OrderByDescending, Take.
- **Case-insensitive** - use StringComparer.OrdinalIgnoreCase in Distinct and GroupBy.
- **String collections** - OrderBy(s => s.Length), Contains, Any.
- **Math** - Sum, Max, Aggregate over digits.
- **Collections** - Zip, Chunk, Skip/Take paging.
- **Text processing** - Regex plus LINQ for logs and CSV.
- **Cheat sheet** - the LINQ string method table lists the common calls.

### Quick example
```csharp
string text = "the cat and the dog and the bird";
var top = text.Split(' ')
              .GroupBy(w => w)
              .OrderByDescending(g => g.Count())
              .First();
Console.WriteLine($"{top.Key}: {top.Count()}");  // the: 3
```

> [!TIP]
> Specify the string comparison explicitly; culture-sensitive defaults are a common source of subtle bugs.
<!-- visual:end -->

## LINQ String Operations & General Programming Bank — 200+ Scenarios

A dedicated LINQ practice set focused heavily on **string processing** using LINQ methods, plus general algorithmic problems solved the "LINQ way" — different from your SQL-style LINQ bank, this is about using LINQ as a functional programming toolkit for text and data processing.

---

# LINQ String Operations & General Programming Bank — 200+ Scenarios (Claude)

```csharp
// 1. Count vowels using LINQ
int vowelCount = "hello world".Count(c => "aeiou".Contains(c));

// 2. Count consonants
int consonantCount = "hello world".Count(c => char.IsLetter(c) && !"aeiouAEIOU".Contains(c));

// 3. Count uppercase letters
int upperCount = "Hello World".Count(char.IsUpper);

// 4. Extract only digits from a string
string digitsOnly = new string("abc123def456".Where(char.IsDigit).ToArray());

// 5. Extract only letters from a string
string lettersOnly = new string("abc123def456".Where(char.IsLetter).ToArray());

// 6. Check if all characters are unique
bool allUnique = "abcdef".Distinct().Count() == "abcdef".Length;

// 7. Find the most frequently occurring character
char mostFrequent = "programming".GroupBy(c => c).OrderByDescending(g => g.Count()).First().Key;

// 8. Find all characters that appear exactly once
var uniqueChars = "programming".GroupBy(c => c).Where(g => g.Count() == 1).Select(g => g.Key);

// 9. Character frequency dictionary
var freq = "mississippi".GroupBy(c => c).ToDictionary(g => g.Key, g => g.Count());

// 10. Check if a string has all unique characters (no repeats)
bool hasNoRepeats = "abcdefg".ToCharArray().Distinct().Count() == "abcdefg".Length;

// 11. Find the first repeating character
char? firstRepeat = "abcaabb".GroupBy(c => c).Where(g => g.Count() > 1)
    .OrderBy(g => "abcaabb".IndexOf(g.Key)).Select(g => (char?)g.Key).FirstOrDefault();

// 12. Sum of ASCII values of all characters
int asciiSum = "ABC".Sum(c => (int)c);

// 13. Convert each character to its ASCII code
var asciiCodes = "ABC".Select(c => (int)c).ToList();

// 14. Find characters common to two strings
var commonChars = "hello".Intersect("world");

// 15. Find characters in string A but not string B
var diffChars = "hello".Except("world");

// 16. Check if a string contains only whitespace characters
bool isAllWhitespace = "   ".All(char.IsWhiteSpace);

// 17. Remove all whitespace from a string
string noSpaces = new string("h e l l o".Where(c => !char.IsWhiteSpace(c)).ToArray());

// 18. Count how many times each vowel appears
var vowelFreq = "the quick brown fox".Where(c => "aeiou".Contains(c))
    .GroupBy(c => c).ToDictionary(g => g.Key, g => g.Count());

// 19. Find the alphabetically smallest and largest character
var (minChar, maxChar) = ("programming".Min(), "programming".Max());

// 20. Check if string is a palindrome using LINQ SequenceEqual
bool isPalindrome = "madam".SequenceEqual("madam".Reverse());

// 21. Reverse a string using LINQ
string reversed = new string("hello".Reverse().ToArray());

// 22. Find positions (indices) of a specific character
var positions = "mississippi".Select((c, i) => new { c, i }).Where(x => x.c == 's').Select(x => x.i);

// 23. Convert string to alternating case using LINQ with index
string alternating = new string("hello world".Select((c, i) => i % 2 == 0 ? char.ToUpper(c) : char.ToLower(c)).ToArray());

// 24. Count how many characters are digits vs letters vs other
var breakdown = "abc123!@#".GroupBy(c => char.IsDigit(c) ? "Digit" : char.IsLetter(c) ? "Letter" : "Other")
    .ToDictionary(g => g.Key, g => g.Count());

// 25. Check if two strings are anagrams using LINQ
bool isAnagram = "listen".OrderBy(c => c).SequenceEqual("silent".OrderBy(c => c));

// 26. Find the longest run of the same character
static (char, int) LongestRun(string s) =>
    s.Select((c, i) => (c, len: s.Skip(i).TakeWhile(x => x == c).Count()))
     .OrderByDescending(x => x.len).First();

// 27. Remove duplicate consecutive characters ("aaabbbcc" -> "abc")
static string RemoveConsecutiveDuplicates(string s) =>
    new string(s.Where((c, i) => i == 0 || c != s[i - 1]).ToArray());

// 28. Check if string is composed of only repeated substring pattern
static bool IsRepeatedPattern(string s) =>
    Enumerable.Range(1, s.Length / 2).Where(len => s.Length % len == 0)
        .Any(len => Enumerable.Range(0, s.Length / len).All(i => s.Substring(i * len, len) == s.Substring(0, len)));

// 29. Find the index of the first non-repeating character
int firstNonRepeatIndex = "leetcode".Select((c, i) => new { c, i })
    .First(x => "leetcode".Count(ch => ch == x.c) == 1).i;

// 30. Sum of numeric characters in a mixed string
int digitSum = "a1b2c3".Where(char.IsDigit).Sum(c => c - '0');
```

---

# LINQ String Operations & General Programming Bank — 200+ Scenarios (Claude)

```csharp
// 31. Count words in a sentence
int wordCount = "the quick brown fox".Split(' ', StringSplitOptions.RemoveEmptyEntries).Length;

// 32. Find the longest word
string longestWord = "the quick brown fox jumps".Split(' ').OrderByDescending(w => w.Length).First();

// 33. Find the shortest word
string shortestWord = "the quick brown fox jumps".Split(' ').OrderBy(w => w.Length).First();

// 34. Reverse the order of words in a sentence
string reversedWords = string.Join(" ", "the quick brown fox".Split(' ').Reverse());

// 35. Capitalize the first letter of every word
string titleCased = string.Join(" ", "the quick brown fox".Split(' ')
    .Select(w => char.ToUpper(w[0]) + w.Substring(1)));

// 36. Count occurrences of each word (word frequency)
var wordFreq = "the cat sat on the mat the cat ran".Split(' ')
    .GroupBy(w => w).ToDictionary(g => g.Key, g => g.Count());

// 37. Find words that appear more than once
var repeatedWords = "the cat sat on the mat the cat ran".Split(' ')
    .GroupBy(w => w).Where(g => g.Count() > 1).Select(g => g.Key);

// 38. Sort words alphabetically
var sortedWords = "banana apple cherry".Split(' ').OrderBy(w => w);

// 39. Find words longer than N characters
var longWords = "the quick brown fox jumps".Split(' ').Where(w => w.Length > 4);

// 40. Find all palindromic words in a sentence
var palindromeWords = "level noon hello world madam".Split(' ')
    .Where(w => w.SequenceEqual(w.Reverse()));

// 41. Count vowels per word
var vowelsPerWord = "the quick brown fox".Split(' ')
    .Select(w => new { Word = w, VowelCount = w.Count(c => "aeiou".Contains(c)) });

// 42. Find the average word length in a sentence
double avgWordLength = "the quick brown fox".Split(' ').Average(w => w.Length);

// 43. Remove duplicate words from a sentence (preserve order)
var uniqueWords = "the cat and the dog and the bird".Split(' ').Distinct();

// 44. Group words by their length
var wordsByLength = "cat dog bird fish ox".Split(' ').GroupBy(w => w.Length);

// 45. Group words by their first letter
var wordsByFirstLetter = "apple ant banana bear cherry".Split(' ').GroupBy(w => w[0]);

// 46. Find anagrammatic word groups within a sentence
var anagramGroups = "eat tea tan ate nat bat".Split(' ')
    .GroupBy(w => new string(w.OrderBy(c => c).ToArray()));

// 47. Count total characters across all words (excluding spaces)
int totalChars = "the quick brown fox".Split(' ').Sum(w => w.Length);

// 48. Find words that start and end with the same letter
var sameStartEnd = "civic apple radar hello stats".Split(' ')
    .Where(w => w[0] == w[^1]);

// 49. Extract the initials of every word
string initials = string.Concat("John Michael Smith".Split(' ').Select(w => w[0]));

// 50. Find the second most common word
var secondMostCommon = "cat dog cat bird cat dog fish".Split(' ')
    .GroupBy(w => w).OrderByDescending(g => g.Count()).Skip(1).First().Key;

// 51. Check if a sentence is a "pangram" (contains every letter of the alphabet)
bool isPangram = "the quick brown fox jumps over the lazy dog".Where(char.IsLetter)
    .Select(char.ToLower).Distinct().Count() == 26;

// 52. Split a sentence into chunks of N words
static IEnumerable<string> ChunkWords(string sentence, int n) =>
    sentence.Split(' ').Select((w, i) => new { w, i })
        .GroupBy(x => x.i / n)
        .Select(g => string.Join(" ", g.Select(x => x.w)));

// 53. Find words containing a specific substring
var wordsWithSubstring = "apple pineapple grape orange".Split(' ').Where(w => w.Contains("apple"));

// 54. Count sentences in a paragraph (naive split on '.', '!', '?')
int sentenceCount = "Hello there! How are you? I am fine."
    .Split(new[] { '.', '!', '?' }, StringSplitOptions.RemoveEmptyEntries).Length;

// 55. Find the word that appears in ALL given sentences (common word across sentences)
var sentences = new[] { "the cat sat", "the dog ran", "the bird flew" };
var commonWord = sentences.Select(s => s.Split(' ').AsEnumerable())
    .Aggregate((acc, words) => acc.Intersect(words));

// 56. Remove stop words from a sentence
var stopWords = new HashSet<string> { "the", "a", "is", "on", "at" };
var filtered = "the cat is on the mat".Split(' ').Where(w => !stopWords.Contains(w));

// 57. Find the longest common word length between two sentences
int maxCommonLength = "quick brown fox".Split(' ').Intersect("slow brown wolf".Split(' '))
    .Select(w => w.Length).DefaultIfEmpty(0).Max();

// 58. Build a simple word-count-based "word cloud" ranking (top 5 words by frequency)
var wordCloud = "data data science machine learning data science AI"
    .Split(' ').GroupBy(w => w).OrderByDescending(g => g.Count()).Take(5)
    .Select(g => new { Word = g.Key, Count = g.Count() });

// 59. Check if every word in a list starts with an uppercase letter
bool allCapitalized = "The Quick Brown Fox".Split(' ').All(w => char.IsUpper(w[0]));

// 60. Join words with a custom separator and conjunction ("apple, banana, and cherry")
static string JoinWithAnd(string[] words) =>
    words.Length == 1 ? words[0]
    : string.Join(", ", words.Take(words.Length - 1)) + ", and " + words[^1];
```

---

# LINQ String Operations & General Programming Bank — 200+ Scenarios (Claude)

```csharp
// 61. Filter a list of strings by length
var shortNames = new[] { "Al", "Bob", "Christopher", "Sam" }.Where(n => n.Length <= 3);

// 62. Sort a list of strings by length, then alphabetically
var sorted = new[] { "banana", "kiwi", "apple", "fig" }.OrderBy(s => s.Length).ThenBy(s => s);

// 63. Find strings that contain a digit
var withDigits = new[] { "abc123", "hello", "world456" }.Where(s => s.Any(char.IsDigit));

// 64. Concatenate a list of strings with a separator
string joined = string.Join(", ", new[] { "apple", "banana", "cherry" });

// 65. Find the longest string in a list
string longest = new[] { "cat", "elephant", "dog" }.OrderByDescending(s => s.Length).First();

// 66. Group a list of names by their first letter
var groupedNames = new[] { "Alice", "Bob", "Anna", "Charlie", "Ben" }.GroupBy(n => n[0]);

// 67. Find duplicate strings in a list (case-insensitive)
var duplicates = new[] { "Apple", "apple", "Banana", "APPLE" }
    .GroupBy(s => s.ToLower()).Where(g => g.Count() > 1).Select(g => g.Key);

// 68. Convert a list of strings to a comma-separated string with quotes
string quoted = string.Join(", ", new[] { "a", "b", "c" }.Select(s => $"\"{s}\""));

// 69. Filter strings matching a wildcard-like pattern (StartsWith/EndsWith combos)
var matching = new[] { "report_2024.pdf", "invoice_2024.docx", "report_2025.pdf" }
    .Where(f => f.StartsWith("report_") && f.EndsWith(".pdf"));

// 70. Find the total character count across a list of strings
int totalLength = new[] { "hello", "world" }.Sum(s => s.Length);

// 71. Find strings that are palindromes in a list
var palindromesInList = new[] { "level", "hello", "civic", "world" }
    .Where(s => s.SequenceEqual(s.Reverse()));

// 72. Merge two lists of strings, removing duplicates
var merged = new[] { "a", "b", "c" }.Union(new[] { "b", "c", "d" });

// 73. Find strings present in the first list but not the second
var onlyInFirst = new[] { "a", "b", "c" }.Except(new[] { "b", "c" });

// 74. Sort strings by their reversed value
var sortedByReverse = new[] { "cba", "aaa", "bca" }.OrderBy(s => new string(s.Reverse().ToArray()));

// 75. Find the average string length in a list
double avgLength = new[] { "cat", "elephant", "dog", "fish" }.Average(s => s.Length);

// 76. Convert a list of strings to Title Case
var titleCasedList = new[] { "hello world", "linq is great" }
    .Select(s => string.Join(" ", s.Split(' ').Select(w => char.ToUpper(w[0]) + w.Substring(1))));

// 77. Find strings that are substrings of at least one other string in the list
var substrings = new[] { "cat", "category", "dog", "catalog" }
    .Where(s1 => new[] { "cat", "category", "dog", "catalog" }.Any(s2 => s2 != s1 && s2.Contains(s1)));

// 78. Paginate a list of strings (skip/take pattern)
var page2 = new[] { "a", "b", "c", "d", "e", "f" }.Skip(2).Take(2);

// 79. Find the most common starting letter across a list of words
char mostCommonStart = new[] { "apple", "ant", "banana", "bear", "cherry" }
    .GroupBy(w => w[0]).OrderByDescending(g => g.Count()).First().Key;

// 80. Zip two lists of strings together (pairing names with roles)
var paired = new[] { "Raj", "Priya" }.Zip(new[] { "Manager", "Developer" }, (name, role) => $"{name}: {role}");

// 81. Find strings with the same character set (regardless of order/duplicates)
var sameCharSet = new[] { "abc", "cab", "bca", "abcd" }
    .GroupBy(s => new string(s.Distinct().OrderBy(c => c).ToArray()));

// 82. Convert CSV line into typed objects
string csvLine = "Raj,28,IT";
var parts = csvLine.Split(',');
var employee = new { Name = parts[0], Age = int.Parse(parts[1]), Dept = parts[2] };

// 83. Bulk validate a list of emails
var validEmails = new[] { "a@b.com", "invalid", "c@d.org" }
    .Where(e => System.Text.RegularExpressions.Regex.IsMatch(e, @"^[^@\s]+@[^@\s]+\.[^@\s]+$"));

// 84. Find the Levenshtein-closest match to a target string in a list (typo correction)
var closestMatch = new[] { "apple", "aple", "appl", "banana" }
    .OrderBy(s => EditDistance(s, "apple")).First();
static int EditDistance(string a, string b) { /* see earlier coding bank */ return 0; }

// 85. Flatten a list of comma-separated strings into individual distinct values
var tags = new[] { "red,blue", "blue,green", "red,yellow" };
var distinctTags = tags.SelectMany(t => t.Split(',')).Distinct();
```

---

# LINQ String Operations & General Programming Bank — 200+ Scenarios (Claude)

```csharp
// 86. Sum, average, min, max of a list in one pass conceptually
var numbers = new[] { 4, 8, 15, 16, 23, 42 };
var stats = new { Sum = numbers.Sum(), Avg = numbers.Average(), Min = numbers.Min(), Max = numbers.Max() };

// 87. Filter even and odd numbers separately
var evens = numbers.Where(n => n % 2 == 0);
var odds = numbers.Where(n => n % 2 != 0);

// 88. Find all prime numbers in a range using LINQ
var primes = Enumerable.Range(2, 100).Where(n => Enumerable.Range(2, (int)Math.Sqrt(n) - 1).All(i => n % i != 0));

// 89. Generate Fibonacci sequence using LINQ (via Aggregate trick)
var fibonacci = Enumerable.Range(0, 10)
    .Aggregate(new List<int> { 0, 1 }, (acc, _) => { acc.Add(acc[^1] + acc[^2]); return acc; })
    .Take(10);

// 90. Find all Armstrong numbers in a range
static bool IsArmstrong(int n) { var digits = n.ToString(); return digits.Sum(c => Math.Pow(c - '0', digits.Length)) == n; }
var armstrongNumbers = Enumerable.Range(1, 1000).Where(IsArmstrong);

// 91. Calculate factorial using Aggregate
long factorial5 = Enumerable.Range(1, 5).Aggregate(1L, (acc, n) => acc * n);

// 92. Find numbers divisible by both 3 and 5 (FizzBuzz-style filter)
var divisibleBy15 = Enumerable.Range(1, 100).Where(n => n % 3 == 0 && n % 5 == 0);

// 93. Generate FizzBuzz output using LINQ Select
var fizzBuzz = Enumerable.Range(1, 20)
    .Select(n => n % 15 == 0 ? "FizzBuzz" : n % 3 == 0 ? "Fizz" : n % 5 == 0 ? "Buzz" : n.ToString());

// 94. Find the GCD of a list of numbers using Aggregate
static int Gcd(int a, int b) => b == 0 ? a : Gcd(b, a % b);
int gcdOfList = new[] { 24, 36, 48 }.Aggregate(Gcd);

// 95. Find the LCM of a list of numbers
static int Lcm(int a, int b) => a / Gcd(a, b) * b;
int lcmOfList = new[] { 4, 6, 8 }.Aggregate(Lcm);

// 96. Partition numbers into buckets (histogram-style grouping)
var histogram = numbers.GroupBy(n => n / 10 * 10).OrderBy(g => g.Key)
    .Select(g => new { Bucket = $"{g.Key}-{g.Key + 9}", Count = g.Count() });

// 97. Find the running total (cumulative sum) of a list
var runningTotal = numbers.Select((n, i) => numbers.Take(i + 1).Sum());

// 98. Find numbers that are perfect squares in a range
var perfectSquares = Enumerable.Range(1, 100).Where(n => Math.Sqrt(n) % 1 == 0);

// 99. Calculate standard deviation using LINQ
double mean = numbers.Average();
double stdDev = Math.Sqrt(numbers.Sum(n => Math.Pow(n - mean, 2)) / numbers.Length);

// 100. Find pairs of numbers that multiply to a target value
var multiplyPairs = from a in numbers from b in numbers where a * b == 128 && a <= b select (a, b);

// 101. Convert a list of numbers to their binary string representation
var binaryReps = numbers.Select(n => Convert.ToString(n, 2));

// 102. Find the mode (most frequently occurring number) in a list
int mode = new[] { 1, 2, 2, 3, 3, 3, 4 }.GroupBy(n => n).OrderByDescending(g => g.Count()).First().Key;

// 103. Check if a sequence of numbers is strictly increasing
bool isIncreasing = numbers.Zip(numbers.Skip(1), (a, b) => a < b).All(x => x);

// 104. Find the difference between consecutive elements
var differences = numbers.Zip(numbers.Skip(1), (a, b) => b - a);

// 105. Round every number to the nearest 10
var roundedNumbers = numbers.Select(n => (int)(Math.Round(n / 10.0) * 10));

// 106. Find numbers whose digit sum is even
static int DigitSum(int n) => n.ToString().Sum(c => c - '0');
var evenDigitSumNumbers = numbers.Where(n => DigitSum(n) % 2 == 0);

// 107. Convert Celsius list to Fahrenheit
var fahrenheit = new[] { 0, 20, 37, 100 }.Select(c => c * 9.0 / 5 + 32);

// 108. Find the closest number to a target in a list
int closestToTarget = numbers.OrderBy(n => Math.Abs(n - 20)).First();

// 109. Calculate weighted average using Zip + Sum
var values = new[] { 90.0, 80.0, 70.0 };
var weights = new[] { 0.5, 0.3, 0.2 };
double weightedAvg = values.Zip(weights, (v, w) => v * w).Sum();

// 110. Check if a number list contains a "triplet" summing to zero (basic filter, small scale)
var zeroSumTriplet = from a in numbers from b in numbers from c in numbers
                      where a + b + c == 0 && a != b && b != c
                      select (a, b, c);
```

---

# LINQ String Operations & General Programming Bank — 200+ Scenarios (Claude)

```csharp
// 111. Flatten a nested list (list of lists) into one list
var nested = new List<List<int>> { new() { 1, 2 }, new() { 3, 4 }, new() { 5 } };
var flattened = nested.SelectMany(x => x);

// 112. Find the intersection of three lists
var list1 = new[] { 1, 2, 3, 4 }; var list2 = new[] { 2, 3, 4, 5 }; var list3 = new[] { 3, 4, 5, 6 };
var commonToAll = list1.Intersect(list2).Intersect(list3);

// 113. Chunk a list into groups of N (native .NET 6+ Chunk, or manual)
var chunks = Enumerable.Range(1, 10).Chunk(3);

// 114. Remove null or default values from a list
var cleaned = new int?[] { 1, null, 3, null, 5 }.Where(x => x.HasValue).Select(x => x.Value);

// 115. Find duplicate objects in a list based on a property
class Person { public string Name; public int Age; }
var people = new List<Person> { new() { Name = "Raj", Age = 28 }, new() { Name = "Raj", Age = 30 } };
var duplicateNames = people.GroupBy(p => p.Name).Where(g => g.Count() > 1).Select(g => g.Key);

// 116. Deep equality check between two lists of objects
bool areEqual = people.Select(p => p.Name).SequenceEqual(new[] { "Raj", "Raj" });

// 117. Custom sort using multiple criteria with a comparer delegate
var multiSorted = people.OrderBy(p => p.Age).ThenBy(p => p.Name);

// 118. Partition a list into two based on a predicate (matches/non-matches)
var (matches, nonMatches) = (numbers.Where(n => n > 10).ToList(), numbers.Where(n => n <= 10).ToList());

// 119. Find the Kth smallest/largest element without full sort (OrderBy + ElementAt)
int thirdSmallest = numbers.OrderBy(n => n).ElementAt(2);

// 120. Shuffle a list using OrderBy with a random key (not cryptographically secure, just for demos)
var rnd = new Random();
var shuffled = numbers.OrderBy(x => rnd.Next()).ToList();

// 121. Find all combinations of pairs from a list
var pairs = from a in numbers from b in numbers where a < b select (a, b);

// 122. Compute a running maximum (max so far at each point)
var runningMax = numbers.Select((n, i) => numbers.Take(i + 1).Max());

// 123. Convert a list to a dictionary keyed by index
var indexedDict = numbers.Select((n, i) => new { i, n }).ToDictionary(x => x.i, x => x.n);

// 124. Find elements that appear in exactly one of two lists (symmetric difference)
var symmetricDiff = list1.Except(list2).Union(list2.Except(list1));

// 125. Batch process a large list with progress tracking
var batches = Enumerable.Range(1, 1000).Chunk(100).Select((batch, index) => new { BatchNumber = index + 1, Items = batch });

// 126. Find the longest increasing run in a sequence
static int LongestIncreasingRun(int[] arr) =>
    arr.Zip(arr.Skip(1), (a, b) => b > a)
       .Aggregate((current: 0, best: 0), (acc, isIncreasing) =>
            isIncreasing ? (acc.current + 1, Math.Max(acc.best, acc.current + 1)) : (0, acc.best)).best + 1;

// 127. Convert a flat list into a tree structure using GroupBy + recursion
class Category { public int Id; public int? ParentId; public string Name; }
var categories = new List<Category> { new() { Id = 1, ParentId = null, Name = "Root" }, new() { Id = 2, ParentId = 1, Name = "Child" } };
var rootCategories = categories.Where(c => c.ParentId == null);

// 128. Find all unique pairs summing to an even number
var evenSumPairs = from a in numbers from b in numbers where a < b && (a + b) % 2 == 0 select (a, b);

// 129. Convert list of key-value tuples into a Dictionary safely (handling duplicate keys)
var tuples = new[] { (1, "a"), (2, "b"), (1, "c") };
var safeDict = tuples.GroupBy(t => t.Item1).ToDictionary(g => g.Key, g => g.First().Item2);

// 130. Find the mode of a list of custom objects by a property
var mostCommonAge = people.GroupBy(p => p.Age).OrderByDescending(g => g.Count()).First().Key;

// 131. Sliding window sum over a list
static IEnumerable<int> SlidingWindowSum(int[] arr, int windowSize) =>
    Enumerable.Range(0, arr.Length - windowSize + 1).Select(i => arr.Skip(i).Take(windowSize).Sum());

// 132. Find elements at odd/even indices separately
var evenIndexed = numbers.Where((n, i) => i % 2 == 0);
var oddIndexed = numbers.Where((n, i) => i % 2 != 0);

// 133. Rotate a list left by K positions using Skip/Take/Concat
static IEnumerable<T> RotateLeft<T>(IEnumerable<T> source, int k)
{
    var list = source.ToList();
    return list.Skip(k % list.Count).Concat(list.Take(k % list.Count));
}

// 134. Find all subsets of size K from a list (combinations)
static IEnumerable<IEnumerable<T>> Combinations<T>(IEnumerable<T> list, int k) =>
    k == 0 ? new[] { Enumerable.Empty<T>() } :
    list.SelectMany((item, index) => Combinations(list.Skip(index + 1), k - 1).Select(rest => new[] { item }.Concat(rest)));

// 135. Deduplicate a list while preserving the LAST occurrence (instead of first)
var lastOccurrences = people.AsEnumerable().Reverse().GroupBy(p => p.Name).Select(g => g.First()).Reverse();

// 136. Find pairs of adjacent elements that are equal (detect consecutive duplicates)
var adjacentDuplicates = numbers.Zip(numbers.Skip(1), (a, b) => new { a, b })
    .Where(x => x.a == x.b);

// 137. Calculate percentile ranking for each element in a sorted list
var sortedNums = numbers.OrderBy(n => n).ToList();
var percentiles = sortedNums.Select((n, i) => new { Value = n, Percentile = (i + 1) * 100.0 / sortedNums.Count });

// 138. Merge two dictionaries, combining values for duplicate keys
var dict1 = new Dictionary<string, int> { { "a", 1 }, { "b", 2 } };
var dict2 = new Dictionary<string, int> { { "b", 3 }, { "c", 4 } };
var mergedDict = dict1.Concat(dict2).GroupBy(kv => kv.Key).ToDictionary(g => g.Key, g => g.Sum(kv => kv.Value));

// 139. Find the top N items per category (grouped top-N pattern)
var topPerCategory = people.GroupBy(p => p.Age > 25 ? "Senior" : "Junior")
    .Select(g => new { Category = g.Key, Top = g.OrderByDescending(p => p.Age).Take(2) });

// 140. Validate that a list has no gaps in a numeric sequence
bool hasNoGaps = numbers.OrderBy(n => n).Zip(numbers.OrderBy(n => n).Skip(1), (a, b) => b - a == 1).All(x => x);
```

---

# LINQ String Operations & General Programming Bank — 200+ Scenarios (Claude)

```csharp
// 141. Parse a log file and count entries by severity level
var logLines = new[] { "[INFO] Started", "[ERROR] Failed", "[INFO] Processing", "[ERROR] Timeout" };
var severityCounts = logLines
    .Select(line => System.Text.RegularExpressions.Regex.Match(line, @"\[(\w+)\]").Groups[1].Value)
    .GroupBy(level => level)
    .ToDictionary(g => g.Key, g => g.Count());

// 142. Extract all URLs from a block of text
var text = "Visit https://example.com or http://test.org for more info";
var urls = System.Text.RegularExpressions.Regex.Matches(text, @"https?://[^\s]+").Select(m => m.Value);

// 143. Parse a CSV string into a list of dictionaries (header row as keys)
string csv = "Name,Age,City\nRaj,28,Chennai\nPriya,30,Mumbai";
var lines = csv.Split('\n');
var headers = lines[0].Split(',');
var records = lines.Skip(1).Select(line =>
{
    var values = line.Split(',');
    return headers.Zip(values, (h, v) => new { h, v }).ToDictionary(x => x.h, x => x.v);
});

// 144. Count word frequency across multiple documents combined
var documents = new[] { "the cat sat", "the dog ran", "the cat ran" };
var combinedFreq = documents.SelectMany(d => d.Split(' ')).GroupBy(w => w).ToDictionary(g => g.Key, g => g.Count());

// 145. Find the most common word ACROSS all documents (but appearing in every document at least once)
var wordsPerDoc = documents.Select(d => d.Split(' ').Distinct());
var wordsInAllDocs = wordsPerDoc.Aggregate((acc, words) => acc.Intersect(words));

// 146. Redact sensitive words from a text
var sensitiveWords = new HashSet<string> { "password", "secret" };
string redacted = string.Join(" ", "the password is secret123".Split(' ')
    .Select(w => sensitiveWords.Any(sw => w.ToLower().Contains(sw)) ? "****" : w));

// 147. Tokenize and count unique words in a document, case-insensitive
var uniqueWordCount = "The Cat sat. The cat RAN.".Split(new[] { ' ', '.' }, StringSplitOptions.RemoveEmptyEntries)
    .Select(w => w.ToLower()).Distinct().Count();

// 148. Build a simple search/filter across a list of log messages by keyword
var errorLogs = logLines.Where(l => l.Contains("ERROR", StringComparison.OrdinalIgnoreCase));

// 149. Extract hashtags from a social media post
string post = "Loving the #sunset at the #beach today! #vacation";
var hashtags = System.Text.RegularExpressions.Regex.Matches(post, @"#\w+").Select(m => m.Value);

// 150. Count the frequency of each hashtag across multiple posts
var posts = new[] { "#coding #fun", "#coding #life", "#fun #weekend" };
var hashtagFreq = posts.SelectMany(p => System.Text.RegularExpressions.Regex.Matches(p, @"#\w+").Select(m => m.Value))
    .GroupBy(h => h).ToDictionary(g => g.Key, g => g.Count());

// 151. Validate a batch of usernames against rules (length, allowed characters)
var usernames = new[] { "raj_123", "a", "valid_user", "invalid user!" };
var validUsernames = usernames.Where(u => u.Length >= 3 && u.Length <= 20 && u.All(c => char.IsLetterOrDigit(c) || c == '_'));

// 152. Group log entries by hour (time-bucketing text with timestamps)
var timedLogs = new[] { "10:15 Started", "10:45 Processing", "11:05 Completed" };
var byHour = timedLogs.GroupBy(l => l.Split(':')[0]);

// 153. Find the longest common substring between two strings (not subsequence)
static string LongestCommonSubstring(string a, string b)
{
    return Enumerable.Range(0, a.Length)
        .SelectMany(i => Enumerable.Range(i + 1, a.Length - i).Select(len => a.Substring(i, len)))
        .Where(sub => b.Contains(sub))
        .OrderByDescending(sub => sub.Length)
        .FirstOrDefault() ?? "";
}

// 154. Normalize whitespace in a block of text (collapse multiple spaces/newlines to single space)
string normalized = string.Join(" ", "hello    world\n\nfoo   bar".Split(new[] { ' ', '\n', '\t' }, StringSplitOptions.RemoveEmptyEntries));

// 155. Check password strength using multiple LINQ-based rule checks
static (bool valid, List<string> errors) ValidatePassword(string pwd)
{
    var errors = new List<(bool fail, string msg)>
    {
        (pwd.Length < 8, "Must be at least 8 characters"),
        (!pwd.Any(char.IsUpper), "Must contain an uppercase letter"),
        (!pwd.Any(char.IsDigit), "Must contain a digit"),
        (!pwd.Any(c => "!@#$%^&*".Contains(c)), "Must contain a special character")
    }.Where(x => x.fail).Select(x => x.msg).ToList();
    return (errors.Count == 0, errors);
}

// 156. Build an inverted index (word -> which documents contain it) for simple search
var invertedIndex = documents.SelectMany((doc, docIndex) => doc.Split(' ').Distinct().Select(word => (word, docIndex)))
    .GroupBy(x => x.word)
    .ToDictionary(g => g.Key, g => g.Select(x => x.docIndex).ToList());

// 157. Compute Jaccard similarity between two texts (word-set overlap ratio)
static double JaccardSimilarity(string a, string b)
{
    var setA = a.Split(' ').ToHashSet();
    var setB = b.Split(' ').ToHashSet();
    return (double)setA.Intersect(setB).Count() / setA.Union(setB).Count();
}

// 158. Extract key-value pairs from a semi-structured text ("name: Raj, age: 28")
var kvText = "name: Raj, age: 28, city: Chennai";
var kvPairs = kvText.Split(',').Select(p => p.Split(':'))
    .ToDictionary(p => p[0].Trim(), p => p[1].Trim());

// 159. Find the most "readable" sentence (shortest average word length) among options
var sentencesToCompare = new[] { "The comprehensive documentation elucidates methodology", "The cat sat on the mat" };
var mostReadable = sentencesToCompare.OrderBy(s => s.Split(' ').Average(w => w.Length)).First();

// 160. Detect duplicate lines in a document (potential copy-paste errors)
var documentLines = new[] { "Line one", "Line two", "Line one", "Line three" };
var duplicateLines = documentLines.GroupBy(l => l).Where(g => g.Count() > 1).Select(g => g.Key);

// 161. Simple text-based "diff" - find lines present in one version but not another
var oldVersion = new[] { "line1", "line2", "line3" };
var newVersion = new[] { "line1", "line3", "line4" };
var removedLines = oldVersion.Except(newVersion);
var addedLines = newVersion.Except(oldVersion);

// 162. Calculate the reading time estimate for an article (words / average reading speed)
int wordsInArticle = "This is a sample article with several words to estimate reading time".Split(' ').Length;
double readingTimeMinutes = wordsInArticle / 200.0;   // assuming 200 words per minute

// 163. Extract all quoted strings from a piece of text
string quotedText = "He said \"hello\" and she replied \"hi there\"";
var quotes = System.Text.RegularExpressions.Regex.Matches(quotedText, "\"([^\"]*)\"").Select(m => m.Groups[1].Value);

// 164. Count how many lines in a file exceed a maximum length (code style/lint check simulation)
var codeLines = new[] { "short line", "this is a very long line that exceeds the typical maximum character limit for code style" };
int longLineCount = codeLines.Count(l => l.Length > 80);

// 165. Simple template placeholder replacement using LINQ + Dictionary
string template = "Hello {name}, your order {orderId} has shipped.";
var placeholders = new Dictionary<string, string> { { "name", "Raj" }, { "orderId", "12345" } };
string result = placeholders.Aggregate(template, (current, kv) => current.Replace($"{{{kv.Key}}}", kv.Value));

// 166. Group support tickets by keyword category (simple text classification)
var tickets = new[] { "cannot login to account", "payment failed for order", "login page not loading" };
var categories2 = new Dictionary<string, string[]> { { "Auth", new[] { "login", "account" } }, { "Billing", new[] { "payment", "order" } } };
var classified = tickets.Select(t => new
{
    Ticket = t,
    Category = categories2.FirstOrDefault(c => c.Value.Any(kw => t.Contains(kw))).Key ?? "Uncategorized"
});

// 167. Find the average sentence length (in words) across a paragraph
var paragraph = "This is one. Here is another sentence. And a third one here.";
double avgSentenceLength = paragraph.Split(new[] { '.' }, StringSplitOptions.RemoveEmptyEntries)
    .Select(s => s.Trim().Split(' ').Length).Average();

// 168. Build a simple autocomplete suggestion list from a dictionary of words based on prefix
var dictionary = new[] { "apple", "application", "apply", "banana", "band" };
var suggestions = dictionary.Where(w => w.StartsWith("app")).OrderBy(w => w.Length);

// 169. Count occurrences of a specific phrase (multi-word) in a text
string bigText = "the quick brown fox the quick brown dog the slow brown fox";
int phraseCount = System.Text.RegularExpressions.Regex.Matches(bigText, "quick brown").Count;

// 170. Sanitize user input by removing HTML tags using LINQ + Regex combination
string htmlInput = "<p>Hello <b>World</b></p>";
string sanitized = System.Text.RegularExpressions.Regex.Replace(htmlInput, "<.*?>", "");
```

---

# LINQ String Operations & General Programming Bank — 200+ Scenarios (Claude)

```csharp
// 171. Custom string comparer for case-insensitive Distinct
var distinctCaseInsensitive = new[] { "Apple", "apple", "Banana" }.Distinct(StringComparer.OrdinalIgnoreCase);

// 172. Sort strings using a custom natural sort (so "item2" comes before "item10")
static IEnumerable<string> NaturalSort(IEnumerable<string> items) =>
    items.OrderBy(s => System.Text.RegularExpressions.Regex.Replace(s, @"\d+", m => m.Value.PadLeft(10, '0')));

// 173. GroupBy with a custom IEqualityComparer (group strings ignoring case and whitespace)
class LooseStringComparer : IEqualityComparer<string>
{
    public bool Equals(string x, string y) => x.Trim().Equals(y.Trim(), StringComparison.OrdinalIgnoreCase);
    public int GetHashCode(string s) => s.Trim().ToLower().GetHashCode();
}
var looselyGrouped = new[] { "Hello", " hello ", "WORLD" }.GroupBy(s => s, new LooseStringComparer());

// 174. Use Aggregate to build a custom string-joining function with conditional formatting
string customJoin = new[] { "a", "b", "c" }.Aggregate("", (acc, s) => acc == "" ? s : $"{acc} -> {s}");

// 175. Deferred vs immediate execution demonstration with string filtering
var query = new List<string> { "a", "b" }.Where(s => s.Length > 0);   // NOT executed yet
// (list mutation here would affect the query result when finally enumerated)

// 176. Lazy string generation using yield + LINQ consumption
static IEnumerable<string> GenerateLabels(int count)
{
    for (int i = 1; i <= count; i++) yield return $"Label_{i}";
}
var firstFiveLabels = GenerateLabels(1000).Take(5);   // only generates 5, not all 1000

// 177. Compose multiple string transformations into a reusable pipeline (functional composition)
Func<string, string> trim = s => s.Trim();
Func<string, string> lower = s => s.ToLower();
Func<string, string> pipeline = s => lower(trim(s));
string processed = new[] { "  Hello  ", " WORLD " }.Select(pipeline).Aggregate((a, b) => a + " " + b);

// 178. Use SelectMany to build all possible string concatenations from two lists (Cartesian product of strings)
var prefixes = new[] { "Mr.", "Ms.", "Dr." };
var names = new[] { "Smith", "Jones" };
var fullTitles = prefixes.SelectMany(p => names.Select(n => $"{p} {n}"));

// 179. Custom OrderBy using IComparer<string> for domain-specific sort rules (e.g., sort by string length then reverse alphabetically)
class LengthThenReverseAlphaComparer : IComparer<string>
{
    public int Compare(string x, string y) => x.Length != y.Length ? x.Length.CompareTo(y.Length) : string.CompareOrdinal(y, x);
}
var customSorted = new[] { "bb", "aa", "c", "ddd" }.OrderBy(s => s, new LengthThenReverseAlphaComparer());

// 180. Efficiently check membership across a large string set using HashSet + LINQ Any/All
var validCodes = new HashSet<string>(new[] { "A1", "B2", "C3" });
bool allValid = new[] { "A1", "B2" }.All(validCodes.Contains);

// 181. Use ToLookup for grouping strings with immediate execution and indexed access
var lookup = new[] { "apple", "avocado", "banana", "blueberry" }.ToLookup(s => s[0]);
var aWords = lookup['a'];   // immediate, indexed access unlike GroupBy

// 182. Use string interpolation combined with LINQ Select for report generation
var reportLines = people.Select(p => $"{p.Name} is {p.Age} years old");

// 183. Recursive string processing combined with LINQ - flatten a nested comment thread's text
class Comment { public string Text; public List<Comment> Replies = new(); }
static IEnumerable<string> FlattenComments(Comment c) =>
    new[] { c.Text }.Concat(c.Replies.SelectMany(FlattenComments));

// 184. Use Zip3-like pattern (manual, since .NET's Zip only supports 2 or 3 sequences depending on version) to combine three string lists
var firstNames = new[] { "Raj", "Priya" };
var lastNames = new[] { "Kumar", "Sharma" };
var ages = new[] { "28", "26" };
var combined = firstNames.Zip(lastNames, (f, l) => $"{f} {l}").Zip(ages, (name, age) => $"{name} ({age})");

// 185. Use AggregateBy (.NET 9+) or GroupBy+Sum for keyed aggregation over string keys
var salesByRegion = new[] { ("North", 100), ("South", 200), ("North", 150) }
    .GroupBy(x => x.Item1).ToDictionary(g => g.Key, g => g.Sum(x => x.Item2));

// 186. Convert a delimited string into a strongly-typed record collection in one LINQ chain
string data = "1,Raj,28;2,Priya,26;3,Kumar,30";
var recordsParsed = data.Split(';').Select(row => row.Split(','))
    .Select(f => new { Id = int.Parse(f[0]), Name = f[1], Age = int.Parse(f[2]) });

// 187. Use OfType<T> to filter a mixed-type collection down to only strings
var mixedList = new object[] { "hello", 42, "world", 3.14, "linq" };
var onlyStrings = mixedList.OfType<string>();

// 188. Use Cast<T> to convert a non-generic string collection to a typed IEnumerable<string>
System.Collections.ArrayList oldStyleList = new() { "a", "b", "c" };
var typedStrings = oldStyleList.Cast<string>();

// 189. Multi-level GroupBy for hierarchical string categorization (category -> subcategory -> items)
var products2 = new[] { ("Electronics", "Phones", "iPhone"), ("Electronics", "Laptops", "MacBook"), ("Furniture", "Chairs", "Office Chair") };
var hierarchical = products2.GroupBy(p => p.Item1)
    .Select(g => new { Category = g.Key, SubCategories = g.GroupBy(x => x.Item2).Select(sg => new { SubCategory = sg.Key, Items = sg.Select(x => x.Item3) }) });

// 190. Use DefaultIfEmpty with a fallback string for safe first-match retrieval
string firstMatchOrDefault = new[] { "a", "b", "c" }.Where(s => s == "z").DefaultIfEmpty("NOT_FOUND").First();

// 191. Efficient bulk string replacement using a translation dictionary and Aggregate
var replacements = new Dictionary<string, string> { { "cat", "dog" }, { "red", "blue" } };
string bulkReplaced = replacements.Aggregate("the cat is red", (text, kv) => text.Replace(kv.Key, kv.Value));

// 192. Use string.Concat with LINQ Select for efficient large string building (alternative to StringBuilder for simple cases)
string concatenated = string.Concat(Enumerable.Range(1, 5).Select(i => $"[{i}]"));

// 193. Parallel LINQ (PLINQ) for CPU-intensive string processing on a large dataset
var largeTextList = Enumerable.Range(1, 10000).Select(i => $"text number {i}");
var processedInParallel = largeTextList.AsParallel().Where(s => s.Contains("999")).ToList();

// 194. Use Except with a custom comparer to find strings different only by case
var uniqueCaseSensitiveDiff = new[] { "Apple", "Banana" }.Except(new[] { "apple" }, StringComparer.OrdinalIgnoreCase);

// 195. Convert an enum to a filtered list of its string names matching a pattern
enum Status { Active, Inactive, PendingApproval, PendingReview }
var pendingStatuses = Enum.GetNames(typeof(Status)).Where(n => n.StartsWith("Pending"));

// 196. Use SkipWhile/TakeWhile on a character sequence for custom parsing (extract leading digits from a string)
string mixedInput = "123abc456";
string leadingDigits = new string(mixedInput.TakeWhile(char.IsDigit).ToArray());

// 197. Build a simple Levenshtein-based "did you mean" suggestion system using OrderBy
static IEnumerable<string> DidYouMean(string input, IEnumerable<string> dictionary, int maxSuggestions = 3) =>
    dictionary.OrderBy(word => EditDistanceCalc(input, word)).Take(maxSuggestions);
static int EditDistanceCalc(string a, string b) => 0; // placeholder - see EditDistance in earlier coding bank

// 198. Use GroupBy + Select(g => g.Key) as a quick "SELECT DISTINCT equivalent" alternative to .Distinct()
var distinctViaGroupBy = new[] { "a", "b", "a", "c" }.GroupBy(s => s).Select(g => g.Key);

// 199. Compose a validation pipeline for a string using multiple chained Where-like predicate checks
Func<string, bool>[] validators = {
    s => !string.IsNullOrWhiteSpace(s),
    s => s.Length >= 3,
    s => s.All(char.IsLetterOrDigit)
};
bool isValidInput = validators.All(validate => validate("user123"));

// 200. Full pipeline example: parse, clean, group, and summarize raw text data in one chain
string rawFeedback = "Great product! great service. GREAT experience!! good value";
var feedbackSummary = System.Text.RegularExpressions.Regex.Matches(rawFeedback.ToLower(), @"[a-z]+")
    .Select(m => m.Value)
    .Where(w => w.Length > 3)
    .GroupBy(w => w)
    .OrderByDescending(g => g.Count())
    .Select(g => new { Word = g.Key, Count = g.Count() })
    .Take(5)
    .ToList();
```

---

## Quick Reference: LINQ String Method Cheat Sheet

| Goal | LINQ Approach |
|---|---|
| Count matching characters | `.Count(predicate)` |
| Filter characters/words | `.Where(predicate)` |
| Transform each element | `.Select(transform)` |
| Group and count frequency | `.GroupBy(x => x).Select(g => new { g.Key, Count = g.Count() })` |
| Find most/least common | `.GroupBy().OrderByDescending(g => g.Count()).First()` |
| Check all/any condition | `.All(predicate)` / `.Any(predicate)` |
| Remove duplicates | `.Distinct()` or `.Distinct(customComparer)` |
| Case-insensitive comparison | `StringComparer.OrdinalIgnoreCase` as the comparer argument |
| Flatten nested string collections | `.SelectMany(x => x)` |
| Combine two sequences pairwise | `.Zip(other, resultSelector)` |

---

## Final Practice Tips

1. **Category 1 & 2 (character/word-level)** are the most commonly asked in interviews — vowel counting, anagram checks, word frequency are classic warm-up questions specifically testing whether you reach for LINQ instead of manual loops.
2. Practice explaining **why you chose `GroupBy` vs `Distinct` vs `ToLookup`** for a given problem — interviewers often ask "could you solve this differently?" as a follow-up.
3. **Category 6 (real-world text processing)** questions are what separate junior from mid-level candidates — they combine multiple LINQ operators in a single pipeline, which is exactly what production code looks like.
4. Always mention **deferred execution** if asked to explain any LINQ query you write — it's the single most-tested LINQ theory concept alongside these practical exercises.

<!-- examples:start -->
## More examples & practice

The bank lists many one-line LINQ answers without output. These examples run a few of them end to end with results, and fix real problems: comparer hash codes, quoted CSV, lazy evaluation and keyed aggregation.

### Example 1 — Parse a log with a compiled regex and count by level
Scenario 141 counts log levels with `Regex.Match` inside a `Select`. Here is a version with a named group, a source-generated regex (.NET 7+) and lines that do not match.
```csharp
using System.Text.RegularExpressions;

public static partial class LogParser
{
    [GeneratedRegex(@"^\[(?<level>\w+)\]\s+(?<msg>.*)$")]
    private static partial Regex LogLine();

    public static Dictionary<string, int> CountByLevel(IEnumerable<string> lines) =>
        lines.Select(l => LogLine().Match(l))
             .Where(m => m.Success)                       // skip malformed lines
             .GroupBy(m => m.Groups["level"].Value)
             .ToDictionary(g => g.Key, g => g.Count());
}

var lines = new[] { "[INFO] Started", "[ERROR] Failed", "garbage line",
                    "[INFO] Processing", "[ERROR] Timeout" };
foreach (var (level, n) in LogParser.CountByLevel(lines))
    Console.WriteLine($"{level}: {n}");
```
```text
INFO: 2
ERROR: 2
```
**Why it matters:** The version in the bank would throw or return an empty key for the malformed line. Filtering on `Success` makes the pipeline safe.

### Example 2 — Custom IEqualityComparer: get the hash code right
Scenario 173 groups strings loosely, but `ToLower().GetHashCode()` is culture-dependent. Equal strings must give equal hash codes, so use an ordinal, invariant rule.
```csharp
class LooseStringComparer : IEqualityComparer<string>
{
    public bool Equals(string? x, string? y) =>
        string.Equals(x?.Trim(), y?.Trim(), StringComparison.OrdinalIgnoreCase);

    public int GetHashCode(string s) =>
        StringComparer.OrdinalIgnoreCase.GetHashCode(s.Trim());   // matches Equals
}

var groups = new[] { "Hello", " hello ", "WORLD", "world" }
    .GroupBy(s => s, new LooseStringComparer());

foreach (var g in groups)
    Console.WriteLine($"{g.Key.Trim()}: [{string.Join("|", g)}]");
```
```text
Hello: [Hello| hello ]
WORLD: [WORLD|world]
```
> [!IMPORTANT]
> The rule is: if `Equals(a, b)` is true, then `GetHashCode(a)` must equal `GetHashCode(b)`. Break it and `GroupBy`, `Distinct` and dictionaries give wrong results with no error.

### Example 3 — Quoted CSV fields break `Split(',')`
Scenario 143 parses CSV with `Split(',')`. A comma inside quotes produces too many fields.
```csharp
using System.Text.RegularExpressions;

string line = "1,\"Kumar, Raj\",28";

Console.WriteLine(line.Split(',').Length);            // naive

string[] fields = Regex.Split(line, ",(?=(?:[^\"]*\"[^\"]*\")*[^\"]*$)")
                       .Select(f => f.Trim('"'))
                       .ToArray();
Console.WriteLine(fields.Length);
Console.WriteLine(string.Join(" | ", fields));
```
```text
4
3
1 | Kumar, Raj | 28
```
**Why it matters:** The regex splits only on commas followed by an even number of quotes. It does not handle escaped quotes (`""`), so for real files use a CSV library or `Microsoft.VisualBasic.FileIO.TextFieldParser`.

### Example 4 — Inverted index: search for documents containing all words
Scenario 156 builds the index. Here is the query side, with output.
```csharp
var docs = new[] { "the cat sat", "the dog ran", "the cat ran" };

Dictionary<string, List<int>> index = docs
    .SelectMany((doc, i) => doc.Split(' ').Distinct().Select(w => (w, i)))
    .GroupBy(x => x.w)
    .ToDictionary(g => g.Key, g => g.Select(x => x.i).ToList());

static List<int> Search(Dictionary<string, List<int>> index, string query) =>
    query.Split(' ')
         .Select(w => index.TryGetValue(w, out var ids) ? ids : new List<int>())
         .Aggregate((a, b) => a.Intersect(b).ToList());     // AND search

foreach (var id in Search(index, "cat ran"))
    Console.WriteLine($"Doc {id}: {docs[id]}");
Console.WriteLine(Search(index, "cat bird").Count);
```
```text
Doc 2: the cat ran
0
```
**Why it matters:** One dictionary lookup per word replaces scanning every document, and `Intersect` gives "all words must match" behavior.

### Example 5 — Lazy generation with yield and Take (see the order of work)
Scenario 176 says only five labels are generated. Printing inside the iterator proves it, and shows the work is interleaved with the consumer.
```csharp
static IEnumerable<string> GenerateLabels(int count)
{
    for (int i = 1; i <= count; i++)
    {
        Console.WriteLine($"  generating {i}");
        yield return $"Label_{i}";
    }
}

foreach (var label in GenerateLabels(1000).Take(3))
    Console.WriteLine($"got {label}");
```
```text
  generating 1
got Label_1
  generating 2
got Label_2
  generating 3
got Label_3
```
**Why it matters:** `Take(3)` stops the loop after the third item, so items 4 to 1000 are never produced. Calling `.ToList()` first would generate all 1000.

### Example 6 — Keyed aggregation: GroupBy vs CountBy and AggregateBy
Scenario 185 mentions `AggregateBy`. Both new methods arrived in .NET 9 and avoid building the groups.
```csharp
var sales = new[] { ("North", 100m), ("South", 200m), ("North", 150m) };

// Works on any .NET version
var viaGroupBy = sales.GroupBy(s => s.Item1)
                      .ToDictionary(g => g.Key, g => g.Sum(s => s.Item2));

// .NET 9+
foreach (var (region, total) in sales.AggregateBy(s => s.Item1, 0m, (acc, s) => acc + s.Item2))
    Console.WriteLine($"{region}: {total}");

foreach (var (word, n) in "a b a c a b".Split(' ').CountBy(w => w))
    Console.WriteLine($"{word}={n}");
```
```text
North: 250
South: 200
a=3
b=2
c=1
```
> [!TIP]
> On .NET 8, use the `GroupBy` version. The results are identical.

### Practice
1. Sort `{"file10", "file2", "File1"}` in natural order, ignoring case.
   **Answer:** `items.OrderBy(s => Regex.Replace(s, @"\d+", m => m.Value.PadLeft(10, '0')), StringComparer.OrdinalIgnoreCase)` gives File1, file2, file10.
2. Find the lines that exist in both versions of a file but in a different position (keep it simple: report lines whose index differs).
   **Answer:** `oldV.Zip(newV).Select((p, i) => (p, i)).Where(x => x.p.First != x.p.Second).Select(x => x.i)` returns the indexes where the lines differ. (Zip stops at the shorter list.)
3. Return the first word that starts with "z", or "NOT_FOUND" if none, without exceptions.
   **Answer:** `words.FirstOrDefault(w => w.StartsWith("z", StringComparison.OrdinalIgnoreCase)) ?? "NOT_FOUND"`
<!-- examples:end -->
