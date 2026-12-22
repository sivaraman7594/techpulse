<!-- part: Number & String Problems -->
# C# Number & String Operations Without LINQ — 300+ Examples (Deepseek)
> From your notes · Deepseek · updated 13 Aug 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> 300+ number and string examples written with plain loops, no LINQ. Shows the manual algorithm behind each operation.

```mermaid
flowchart LR
    A["Without LINQ"] --> B["Number operations"]
    A --> C["String operations"]
    A --> D["Interview problems"]
    B --> B1["Even odd prime"]
    B --> B2["Sum, min, max, sorting"]
    C --> C1["Reverse, count, replace"]
    C --> C2["Palindrome, anagram"]
    D --> D1["Real-world scenarios"]
```

### Key points
- **foreach + List<T>** - replaces Where: loop, test, Add.
- **Prime test** - check divisors up to the square root.
- **Running min/max** - one pass with a tracked variable.
- **Manual reverse** - loop backwards or swap with two indexes.
- **Char counts** - int[26] or Dictionary for frequency.
- **Trade-off** - more code than LINQ but no allocations from iterators and easier to debug.
- **Interviews** - often forbid LINQ, so know these loops.

### Quick example
```csharp
int[] numbers = { 1, 2, 3, 4, 5, 6, 7, 8, 9, 10 };
List<int> evens = new List<int>();
foreach (int n in numbers)
    if (n % 2 == 0) evens.Add(n);
Console.WriteLine(string.Join(",", evens));  // 2,4,6,8,10
```

> [!TIP]
> When told "no LINQ", say what the LINQ one-liner would be first, then write the loop. It shows you know both.
<!-- visual:end -->

Complete C# Number & String Operations Without LINQ (300+ Examples)

PART 1: NUMBER OPERATIONS (Without LINQ)

1. Basic Number Operations

```csharp
// 1.1 Find Even Numbers
int[] numbers = { 1, 2, 3, 4, 5, 6, 7, 8, 9, 10 };
List<int> evenNumbers = new List<int>();
foreach (int n in numbers) {
    if (n % 2 == 0) evenNumbers.Add(n);
}
// Output: 2,4,6,8,10

// 1.2 Find Odd Numbers
List<int> oddNumbers = new List<int>();
foreach (int n in numbers) {
    if (n % 2 != 0) oddNumbers.Add(n);
}
// Output: 1,3,5,7,9

// 1.3 Check Prime Number
bool IsPrime(int n) {
    if (n < 2) return false;
    for (int i = 2; i <= Math.Sqrt(n); i++) {
        if (n % i == 0) return false;
    }
    return true;
}

// 1.4 Find Prime Numbers in Range
List<int> GetPrimes(int start, int end) {
    List<int> primes = new List<int>();
    for (int i = start; i <= end; i++) {
        if (IsPrime(i)) primes.Add(i);
    }
    return primes;
}
// Output: [2,3,5,7,11,13,17,19]

// 1.5 Find Maximum Number
int FindMax(int[] arr) {
    int max = arr[0];
    for (int i = 1; i < arr.Length; i++) {
        if (arr[i] > max) max = arr[i];
    }
    return max;
}

// 1.6 Find Minimum Number
int FindMin(int[] arr) {
    int min = arr[0];
    for (int i = 1; i < arr.Length; i++) {
        if (arr[i] < min) min = arr[i];
    }
    return min;
}

// 1.7 Calculate Sum
int CalculateSum(int[] arr) {
    int sum = 0;
    for (int i = 0; i < arr.Length; i++) {
        sum += arr[i];
    }
    return sum;
}

// 1.8 Calculate Average
double CalculateAverage(int[] arr) {
    int sum = CalculateSum(arr);
    return (double)sum / arr.Length;
}

// 1.9 Count Elements
int CountElements(int[] arr) {
    return arr.Length;
}

// 1.10 Find Second Largest
int FindSecondLargest(int[] arr) {
    int max = int.MinValue, secondMax = int.MinValue;
    for (int i = 0; i < arr.Length; i++) {
        if (arr[i] > max) {
            secondMax = max;
            max = arr[i];
        } else if (arr[i] > secondMax && arr[i] != max) {
            secondMax = arr[i];
        }
    }
    return secondMax;
}
// Output: [1,2,3,4,5] -> 4
```

2. Mathematical Operations

```csharp
// 2.1 Factorial
long Factorial(int n) {
    long result = 1;
    for (int i = 2; i <= n; i++) {
        result *= i;
    }
    return result;
}
// Output: 5! = 120

// 2.2 Fibonacci Series
int[] Fibonacci(int n) {
    int[] fib = new int[n];
    if (n >= 1) fib[0] = 0;
    if (n >= 2) fib[1] = 1;
    for (int i = 2; i < n; i++) {
        fib[i] = fib[i - 1] + fib[i - 2];
    }
    return fib;
}
// Output: [0,1,1,2,3,5,8,13,21,34]

// 2.3 GCD (Greatest Common Divisor)
int GCD(int a, int b) {
    while (b != 0) {
        int temp = b;
        b = a % b;
        a = temp;
    }
    return a;
}
// Output: GCD(48,18) = 6

// 2.4 LCM (Least Common Multiple)
int LCM(int a, int b) {
    return (a / GCD(a, b)) * b;
}
// Output: LCM(12,18) = 36

// 2.5 Power Function
double Power(double baseNum, int exponent) {
    double result = 1;
    for (int i = 0; i < exponent; i++) {
        result *= baseNum;
    }
    return result;
}
// Output: 2^3 = 8

// 2.6 Square Root (Newton's Method)
double Sqrt(double n) {
    double x = n;
    double y = 1;
    double e = 0.000001;
    while (x - y > e) {
        x = (x + y) / 2;
        y = n / x;
    }
    return x;
}
// Output: Sqrt(16) = 4

// 2.7 Check Perfect Square
bool IsPerfectSquare(int n) {
    int sqrt = (int)Math.Sqrt(n);
    return sqrt * sqrt == n;
}

// 2.8 Check Armstrong Number
bool IsArmstrong(int n) {
    int sum = 0, temp = n;
    int digits = n.ToString().Length;
    while (temp > 0) {
        int digit = temp % 10;
        sum += (int)Math.Pow(digit, digits);
        temp /= 10;
    }
    return sum == n;
}
// Output: 153 -> true

// 2.9 Check Palindrome Number
bool IsPalindromeNumber(int n) {
    int original = n, reversed = 0;
    while (n > 0) {
        int digit = n % 10;
        reversed = reversed * 10 + digit;
        n /= 10;
    }
    return original == reversed;
}
// Output: 121 -> true

// 2.10 Reverse Number
int ReverseNumber(int n) {
    int reversed = 0;
    while (n > 0) {
        int digit = n % 10;
        reversed = reversed * 10 + digit;
        n /= 10;
    }
    return reversed;
}
// Output: 123 -> 321
```

3. Advanced Number Operations

```csharp
// 3.1 Check Perfect Number
bool IsPerfectNumber(int n) {
    int sum = 0;
    for (int i = 1; i < n; i++) {
        if (n % i == 0) sum += i;
    }
    return sum == n;
}
// Output: 28 -> true

// 3.2 Find Factors
List<int> FindFactors(int n) {
    List<int> factors = new List<int>();
    for (int i = 1; i <= n; i++) {
        if (n % i == 0) factors.Add(i);
    }
    return factors;
}
// Output: 12 -> [1,2,3,4,6,12]

// 3.3 Find Prime Factors
List<int> PrimeFactors(int n) {
    List<int> factors = new List<int>();
    for (int i = 2; i <= n; i++) {
        while (n % i == 0) {
            factors.Add(i);
            n /= i;
        }
    }
    return factors;
}
// Output: 12 -> [2,2,3]

// 3.4 Check Co-Prime Numbers
bool AreCoprime(int a, int b) {
    return GCD(a, b) == 1;
}
// Output: 8,9 -> true

// 3.5 Sum of Digits
int SumOfDigits(int n) {
    int sum = 0;
    while (n > 0) {
        sum += n % 10;
        n /= 10;
    }
    return sum;
}
// Output: 123 -> 6

// 3.6 Product of Digits
int ProductOfDigits(int n) {
    int product = 1;
    while (n > 0) {
        product *= n % 10;
        n /= 10;
    }
    return product;
}
// Output: 123 -> 6

// 3.7 Count Digits
int CountDigits(int n) {
    int count = 0;
    while (n > 0) {
        count++;
        n /= 10;
    }
    return count;
}
// Output: 12345 -> 5

// 3.8 Sum of First N Natural Numbers
int SumOfNaturalNumbers(int n) {
    return n * (n + 1) / 2;
}
// Output: 10 -> 55

// 3.9 Check Leap Year
bool IsLeapYear(int year) {
    return (year % 400 == 0) || (year % 4 == 0 && year % 100 != 0);
}
// Output: 2024 -> true

// 3.10 Calculate Compound Interest
double CompoundInterest(double principal, double rate, int time) {
    return principal * Math.Pow(1 + rate / 100, time) - principal;
}
```

4. Array Number Operations

```csharp
// 4.1 Find Duplicates
List<int> FindDuplicates(int[] arr) {
    List<int> duplicates = new List<int>();
    for (int i = 0; i < arr.Length; i++) {
        for (int j = i + 1; j < arr.Length; j++) {
            if (arr[i] == arr[j] && !duplicates.Contains(arr[i])) {
                duplicates.Add(arr[i]);
                break;
            }
        }
    }
    return duplicates;
}
// Output: [1,2,2,3,3,3] -> [2,3]

// 4.2 Remove Duplicates
int[] RemoveDuplicates(int[] arr) {
    List<int> unique = new List<int>();
    foreach (int num in arr) {
        if (!unique.Contains(num)) unique.Add(num);
    }
    return unique.ToArray();
}

// 4.3 Find Missing Number
int FindMissingNumber(int[] arr) {
    int n = arr.Length + 1;
    int totalSum = n * (n + 1) / 2;
    int arraySum = 0;
    foreach (int num in arr) arraySum += num;
    return totalSum - arraySum;
}
// Output: [1,2,4,5] -> 3

// 4.4 Find Pair Sum
int[] FindPairSum(int[] arr, int target) {
    for (int i = 0; i < arr.Length; i++) {
        for (int j = i + 1; j < arr.Length; j++) {
            if (arr[i] + arr[j] == target) {
                return new int[] { i, j };
            }
        }
    }
    return new int[0];
}
// Output: [2,7,11,15], target=9 -> [0,1]

// 4.5 Find Triplet Sum
int[] FindTripletSum(int[] arr, int target) {
    for (int i = 0; i < arr.Length - 2; i++) {
        for (int j = i + 1; j < arr.Length - 1; j++) {
            for (int k = j + 1; k < arr.Length; k++) {
                if (arr[i] + arr[j] + arr[k] == target) {
                    return new int[] { i, j, k };
                }
            }
        }
    }
    return new int[0];
}

// 4.6 Find Subarray Sum
int[] FindSubarraySum(int[] arr, int target) {
    int currentSum = 0, start = 0;
    for (int i = 0; i < arr.Length; i++) {
        currentSum += arr[i];
        while (currentSum > target && start < i) {
            currentSum -= arr[start];
            start++;
        }
        if (currentSum == target) {
            return new int[] { start, i };
        }
    }
    return new int[0];
}

// 4.7 Sort Array (Bubble Sort)
void BubbleSort(int[] arr) {
    for (int i = 0; i < arr.Length - 1; i++) {
        for (int j = 0; j < arr.Length - i - 1; j++) {
            if (arr[j] > arr[j + 1]) {
                int temp = arr[j];
                arr[j] = arr[j + 1];
                arr[j + 1] = temp;
            }
        }
    }
}

// 4.8 Sort Array (Selection Sort)
void SelectionSort(int[] arr) {
    for (int i = 0; i < arr.Length - 1; i++) {
        int minIndex = i;
        for (int j = i + 1; j < arr.Length; j++) {
            if (arr[j] < arr[minIndex]) minIndex = j;
        }
        int temp = arr[i];
        arr[i] = arr[minIndex];
        arr[minIndex] = temp;
    }
}

// 4.9 Sort Array (Insertion Sort)
void InsertionSort(int[] arr) {
    for (int i = 1; i < arr.Length; i++) {
        int key = arr[i];
        int j = i - 1;
        while (j >= 0 && arr[j] > key) {
            arr[j + 1] = arr[j];
            j--;
        }
        arr[j + 1] = key;
    }
}

// 4.10 Binary Search
int BinarySearch(int[] arr, int target) {
    int left = 0, right = arr.Length - 1;
    while (left <= right) {
        int mid = left + (right - left) / 2;
        if (arr[mid] == target) return mid;
        if (arr[mid] < target) left = mid + 1;
        else right = mid - 1;
    }
    return -1;
}
```

PART 2: STRING OPERATIONS (Without LINQ)

5. Basic String Operations

```csharp
// 5.1 Reverse String
string ReverseString(string str) {
    char[] charArray = str.ToCharArray();
    for (int i = 0, j = str.Length - 1; i < j; i++, j--) {
        char temp = charArray[i];
        charArray[i] = charArray[j];
        charArray[j] = temp;
    }
    return new string(charArray);
}
// Output: "Hello" -> "olleH"

// 5.2 Count Characters
int CountCharacters(string str) {
    return str.Length;
}

// 5.3 Count Words
int CountWords(string str) {
    if (string.IsNullOrEmpty(str)) return 0;
    int count = 1;
    for (int i = 0; i < str.Length - 1; i++) {
        if (str[i] == ' ' && str[i + 1] != ' ') count++;
    }
    return count;
}
// Output: "Hello World" -> 2

// 5.4 Count Vowels and Consonants
void CountVowelsAndConsonants(string str, out int vowels, out int consonants) {
    vowels = 0;
    consonants = 0;
    string lowerStr = str.ToLower();
    for (int i = 0; i < str.Length; i++) {
        char c = lowerStr[i];
        if (c >= 'a' && c <= 'z') {
            if (c == 'a' || c == 'e' || c == 'i' || c == 'o' || c == 'u')
                vowels++;
            else
                consonants++;
        }
    }
}
// Output: "Hello" -> vowels=2, consonants=3

// 5.5 Check Palindrome String
bool IsPalindromeString(string str) {
    str = str.ToLower();
    for (int i = 0, j = str.Length - 1; i < j; i++, j--) {
        if (str[i] != str[j]) return false;
    }
    return true;
}
// Output: "radar" -> true

// 5.6 Check Anagram
bool AreAnagrams(string str1, string str2) {
    if (str1.Length != str2.Length) return false;
    char[] arr1 = str1.ToLower().ToCharArray();
    char[] arr2 = str2.ToLower().ToCharArray();
    Array.Sort(arr1);
    Array.Sort(arr2);
    for (int i = 0; i < arr1.Length; i++) {
        if (arr1[i] != arr2[i]) return false;
    }
    return true;
}
// Output: "listen", "silent" -> true

// 5.7 Check Substring
bool ContainsSubstring(string str, string substring) {
    for (int i = 0; i <= str.Length - substring.Length; i++) {
        bool found = true;
        for (int j = 0; j < substring.Length; j++) {
            if (str[i + j] != substring[j]) {
                found = false;
                break;
            }
        }
        if (found) return true;
    }
    return false;
}

// 5.8 Find Substring Position
int FindSubstringPosition(string str, string substring) {
    for (int i = 0; i <= str.Length - substring.Length; i++) {
        bool found = true;
        for (int j = 0; j < substring.Length; j++) {
            if (str[i + j] != substring[j]) {
                found = false;
                break;
            }
        }
        if (found) return i;
    }
    return -1;
}
// Output: "Hello World", "World" -> 6

// 5.9 Replace Character
string ReplaceChar(string str, char oldChar, char newChar) {
    char[] charArray = str.ToCharArray();
    for (int i = 0; i < charArray.Length; i++) {
        if (charArray[i] == oldChar) charArray[i] = newChar;
    }
    return new string(charArray);
}

// 5.10 Remove Character
string RemoveChar(string str, char removeChar) {
    string result = "";
    foreach (char c in str) {
        if (c != removeChar) result += c;
    }
    return result;
}
```

6. Advanced String Operations

```csharp
// 6.1 Count Character Frequency
Dictionary<char, int> CharFrequency(string str) {
    Dictionary<char, int> freq = new Dictionary<char, int>();
    foreach (char c in str) {
        if (freq.ContainsKey(c)) freq[c]++;
        else freq[c] = 1;
    }
    return freq;
}
// Output: "hello" -> {'h':1, 'e':1, 'l':2, 'o':1}

// 6.2 Most Frequent Character
char MostFrequentChar(string str) {
    Dictionary<char, int> freq = CharFrequency(str);
    char mostFrequent = str[0];
    int maxCount = 0;
    foreach (var kvp in freq) {
        if (kvp.Value > maxCount) {
            maxCount = kvp.Value;
            mostFrequent = kvp.Key;
        }
    }
    return mostFrequent;
}
// Output: "hello" -> 'l'

// 6.3 First Non-Repeating Character
char FirstNonRepeatingChar(string str) {
    Dictionary<char, int> freq = CharFrequency(str);
    foreach (char c in str) {
        if (freq[c] == 1) return c;
    }
    return '\0';
}
// Output: "swiss" -> 'w'

// 6.4 Remove Duplicate Characters
string RemoveDuplicateChars(string str) {
    string result = "";
    for (int i = 0; i < str.Length; i++) {
        bool duplicate = false;
        for (int j = 0; j < result.Length; j++) {
            if (result[j] == str[i]) {
                duplicate = true;
                break;
            }
        }
        if (!duplicate) result += str[i];
    }
    return result;
}

// 6.5 Remove Spaces
string RemoveSpaces(string str) {
    string result = "";
    foreach (char c in str) {
        if (c != ' ') result += c;
    }
    return result;
}
// Output: "Hello World" -> "HelloWorld"

// 6.6 Count Spaces
int CountSpaces(string str) {
    int count = 0;
    foreach (char c in str) {
        if (c == ' ') count++;
    }
    return count;
}

// 6.7 Trim Spaces
string TrimSpaces(string str) {
    int start = 0, end = str.Length - 1;
    while (start < str.Length && str[start] == ' ') start++;
    while (end >= 0 && str[end] == ' ') end--;
    return str.Substring(start, end - start + 1);
}

// 6.8 Convert Case
string ToggleCase(string str) {
    char[] result = str.ToCharArray();
    for (int i = 0; i < result.Length; i++) {
        if (char.IsUpper(result[i])) result[i] = char.ToLower(result[i]);
        else if (char.IsLower(result[i])) result[i] = char.ToUpper(result[i]);
    }
    return new string(result);
}
// Output: "Hello" -> "hELLO"

// 6.9 Capitalize Words
string CapitalizeWords(string str) {
    string[] words = str.Split(' ');
    for (int i = 0; i < words.Length; i++) {
        if (words[i].Length > 0) {
            words[i] = char.ToUpper(words[i][0]) + words[i].Substring(1).ToLower();
        }
    }
    return string.Join(" ", words);
}
// Output: "hello world" -> "Hello World"

// 6.10 Reverse Words
string ReverseWords(string str) {
    string[] words = str.Split(' ');
    Array.Reverse(words);
    return string.Join(" ", words);
}
// Output: "Hello World" -> "World Hello"
```

7. String Manipulation Algorithms

```csharp
// 7.1 String Rotation Check
bool AreRotations(string str1, string str2) {
    if (str1.Length != str2.Length) return false;
    string concatenated = str1 + str1;
    return ContainsSubstring(concatenated, str2);
}
// Output: "ABCD", "CDAB" -> true

// 7.2 Longest Common Prefix
string LongestCommonPrefix(string[] strs) {
    if (strs.Length == 0) return "";
    string prefix = strs[0];
    for (int i = 1; i < strs.Length; i++) {
        while (!StartsWith(strs[i], prefix)) {
            prefix = prefix.Substring(0, prefix.Length - 1);
            if (string.IsNullOrEmpty(prefix)) return "";
        }
    }
    return prefix;
}
// Output: ["flower","flow","flight"] -> "fl"

bool StartsWith(string str, string prefix) {
    if (prefix.Length > str.Length) return false;
    for (int i = 0; i < prefix.Length; i++) {
        if (str[i] != prefix[i]) return false;
    }
    return true;
}

// 7.3 Longest Palindromic Substring
string LongestPalindromicSubstring(string str) {
    if (string.IsNullOrEmpty(str)) return "";
    int start = 0, maxLength = 1;
    for (int i = 0; i < str.Length; i++) {
        // Odd length palindrome
        int len1 = ExpandAroundCenter(str, i, i);
        // Even length palindrome
        int len2 = ExpandAroundCenter(str, i, i + 1);
        int len = Math.Max(len1, len2);
        if (len > maxLength) {
            maxLength = len;
            start = i - (len - 1) / 2;
        }
    }
    return str.Substring(start, maxLength);
}

int ExpandAroundCenter(string str, int left, int right) {
    while (left >= 0 && right < str.Length && str[left] == str[right]) {
        left--;
        right++;
    }
    return right - left - 1;
}
// Output: "babad" -> "bab" or "aba"

// 7.4 Count Palindromic Substrings
int CountPalindromicSubstrings(string str) {
    int count = 0;
    for (int i = 0; i < str.Length; i++) {
        count += ExpandAroundCenter(str, i, i) / 2 + 1;
        count += ExpandAroundCenter(str, i, i + 1) / 2;
    }
    return count;
}

// 7.5 Run Length Encoding
string RunLengthEncoding(string str) {
    string result = "";
    int count = 1;
    for (int i = 0; i < str.Length; i++) {
        if (i + 1 < str.Length && str[i] == str[i + 1]) {
            count++;
        } else {
            result += str[i] + count.ToString();
            count = 1;
        }
    }
    return result;
}
// Output: "aaabbc" -> "a3b2c1"

// 7.6 Run Length Decoding
string RunLengthDecoding(string str) {
    string result = "";
    for (int i = 0; i < str.Length - 1; i += 2) {
        char ch = str[i];
        int count = int.Parse(str[i + 1].ToString());
        for (int j = 0; j < count; j++) {
            result += ch;
        }
    }
    return result;
}
// Output: "a3b2c1" -> "aaabbc"

// 7.7 String Compression
string StringCompression(string str) {
    string result = "";
    int count = 1;
    for (int i = 0; i < str.Length; i++) {
        if (i + 1 < str.Length && str[i] == str[i + 1]) {
            count++;
        } else {
            result += str[i];
            if (count > 1) result += count;
            count = 1;
        }
    }
    return result.Length < str.Length ? result : str;
}
// Output: "aaabbc" -> "a3b2c"

// 7.8 String Decompression
string StringDecompression(string str) {
    string result = "";
    for (int i = 0; i < str.Length; i++) {
        char ch = str[i];
        int count = 1;
        if (i + 1 < str.Length && char.IsDigit(str[i + 1])) {
            count = int.Parse(str[i + 1].ToString());
            i++;
        }
        for (int j = 0; j < count; j++) {
            result += ch;
        }
    }
    return result;
}
// Output: "a3b2c" -> "aaabbc"

// 7.9 Word Break Problem
bool WordBreak(string str, string[] dictionary) {
    if (string.IsNullOrEmpty(str)) return true;
    for (int i = 1; i <= str.Length; i++) {
        string prefix = str.Substring(0, i);
        if (ContainsWord(prefix, dictionary)) {
            if (WordBreak(str.Substring(i), dictionary)) return true;
        }
    }
    return false;
}

bool ContainsWord(string word, string[] dictionary) {
    foreach (string dictWord in dictionary) {
        if (dictWord == word) return true;
    }
    return false;
}
// Output: "leetcode", ["leet","code"] -> true

// 7.10 String to Integer (atoi)
int StringToInteger(string str) {
    if (string.IsNullOrEmpty(str)) return 0;
    str = str.Trim();
    int sign = 1, index = 0;
    if (str[0] == '-' || str[0] == '+') {
        if (str[0] == '-') sign = -1;
        index++;
    }
    long result = 0;
    while (index < str.Length && char.IsDigit(str[index])) {
        result = result * 10 + (str[index] - '0');
        if (result > int.MaxValue) {
            return sign == 1 ? int.MaxValue : int.MinValue;
        }
        index++;
    }
    return (int)(result * sign);
}
// Output: "42" -> 42, "-42" -> -42
```

8. Pattern Matching & Searching

```csharp
// 8.1 Naive Pattern Search
int[] NaiveSearch(string text, string pattern) {
    List<int> positions = new List<int>();
    for (int i = 0; i <= text.Length - pattern.Length; i++) {
        int j;
        for (j = 0; j < pattern.Length; j++) {
            if (text[i + j] != pattern[j]) break;
        }
        if (j == pattern.Length) positions.Add(i);
    }
    return positions.ToArray();
}
// Output: text="ABABC", pattern="AB" -> [0,2]

// 8.2 KMP Pattern Search
int[] KMPSearch(string text, string pattern) {
    int[] lps = ComputeLPS(pattern);
    List<int> positions = new List<int>();
    int i = 0, j = 0;
    while (i < text.Length) {
        if (pattern[j] == text[i]) {
            i++; j++;
        }
        if (j == pattern.Length) {
            positions.Add(i - j);
            j = lps[j - 1];
        } else if (i < text.Length && pattern[j] != text[i]) {
            if (j != 0) j = lps[j - 1];
            else i++;
        }
    }
    return positions.ToArray();
}

int[] ComputeLPS(string pattern) {
    int[] lps = new int[pattern.Length];
    int len = 0, i = 1;
    while (i < pattern.Length) {
        if (pattern[i] == pattern[len]) {
            len++;
            lps[i] = len;
            i++;
        } else {
            if (len != 0) len = lps[len - 1];
            else {
                lps[i] = 0;
                i++;
            }
        }
    }
    return lps;
}

// 8.3 Boyer-Moore Pattern Search
int BoyerMooreSearch(string text, string pattern) {
    int[] badChar = new int[256];
    for (int i = 0; i < 256; i++) badChar[i] = -1;
    for (int i = 0; i < pattern.Length; i++) {
        badChar[(int)pattern[i]] = i;
    }
    int shift = 0;
    while (shift <= text.Length - pattern.Length) {
        int j = pattern.Length - 1;
        while (j >= 0 && pattern[j] == text[shift + j]) j--;
        if (j < 0) return shift;
        else shift += Math.Max(1, j - badChar[(int)text[shift + j]]);
    }
    return -1;
}

// 8.4 Count Occurrences
int CountOccurrences(string text, string pattern) {
    int count = 0;
    for (int i = 0; i <= text.Length - pattern.Length; i++) {
        bool found = true;
        for (int j = 0; j < pattern.Length; j++) {
            if (text[i + j] != pattern[j]) {
                found = false;
                break;
            }
        }
        if (found) count++;
    }
    return count;
}
// Output: "ababab", "ab" -> 3

// 8.5 Wildcard Pattern Matching
bool WildcardMatch(string text, string pattern) {
    int textIndex = 0, patternIndex = 0;
    int starIndex = -1, matchIndex = 0;
    while (textIndex < text.Length) {
        if (patternIndex < pattern.Length &&
            (pattern[patternIndex] == '?' || pattern[patternIndex] == text[textIndex])) {
            textIndex++;
            patternIndex++;
        } else if (patternIndex < pattern.Length && pattern[patternIndex] == '*') {
            starIndex = patternIndex;
            matchIndex = textIndex;
            patternIndex++;
        } else if (starIndex != -1) {
            patternIndex = starIndex + 1;
            matchIndex++;
            textIndex = matchIndex;
        } else {
            return false;
        }
    }
    while (patternIndex < pattern.Length && pattern[patternIndex] == '*') {
        patternIndex++;
    }
    return patternIndex == pattern.Length;
}
// Output: "aa", "a*" -> true

// 8.6 Regular Expression Matching
bool RegexMatch(string text, string pattern) {
    if (string.IsNullOrEmpty(pattern)) return string.IsNullOrEmpty(text);
    bool firstMatch = !string.IsNullOrEmpty(text) &&
                      (pattern[0] == text[0] || pattern[0] == '.');
    if (pattern.Length >= 2 && pattern[1] == '*') {
        return RegexMatch(text, pattern.Substring(2)) ||
               (firstMatch && RegexMatch(text.Substring(1), pattern));
    } else {
        return firstMatch && RegexMatch(text.Substring(1), pattern.Substring(1));
    }
}
// Output: "aa", "a*" -> true

// 8.7 String Permutations
List<string> GetPermutations(string str) {
    List<string> result = new List<string>();
    Permute(str.ToCharArray(), 0, result);
    return result;
}

void Permute(char[] arr, int start, List<string> result) {
    if (start == arr.Length - 1) {
        result.Add(new string(arr));
        return;
    }
    for (int i = start; i < arr.Length; i++) {
        Swap(arr, start, i);
        Permute(arr, start + 1, result);
        Swap(arr, start, i);
    }
}

void Swap(char[] arr, int i, int j) {
    char temp = arr[i];
    arr[i] = arr[j];
    arr[j] = temp;
}
// Output: "abc" -> ["abc","acb","bac","bca","cab","cba"]

// 8.8 String Combinations
List<string> GetCombinations(string str) {
    List<string> result = new List<string>();
    for (int i = 0; i < str.Length; i++) {
        string current = "";
        for (int j = i; j < str.Length; j++) {
            current += str[j];
            result.Add(current);
        }
    }
    return result;
}

// 8.9 Longest Common Subsequence
string LongestCommonSubsequence(string str1, string str2) {
    int m = str1.Length, n = str2.Length;
    int[,] dp = new int[m + 1, n + 1];
    for (int i = 1; i <= m; i++) {
        for (int j = 1; j <= n; j++) {
            if (str1[i - 1] == str2[j - 1])
                dp[i, j] = dp[i - 1, j - 1] + 1;
            else
                dp[i, j] = Math.Max(dp[i - 1, j], dp[i, j - 1]);
        }
    }
    // Build LCS
    string lcs = "";
    int i1 = m, j1 = n;
    while (i1 > 0 && j1 > 0) {
        if (str1[i1 - 1] == str2[j1 - 1]) {
            lcs = str1[i1 - 1] + lcs;
            i1--; j1--;
        } else if (dp[i1 - 1, j1] > dp[i1, j1 - 1]) {
            i1--;
        } else {
            j1--;
        }
    }
    return lcs;
}
// Output: "ABC", "AC" -> "AC"

// 8.10 Longest Common Substring
string LongestCommonSubstring(string str1, string str2) {
    int m = str1.Length, n = str2.Length;
    int maxLength = 0, endIndex = 0;
    int[,] dp = new int[m + 1, n + 1];
    for (int i = 1; i <= m; i++) {
        for (int j = 1; j <= n; j++) {
            if (str1[i - 1] == str2[j - 1]) {
                dp[i, j] = dp[i - 1, j - 1] + 1;
                if (dp[i, j] > maxLength) {
                    maxLength = dp[i, j];
                    endIndex = i;
                }
            }
        }
    }
    return str1.Substring(endIndex - maxLength, maxLength);
}
// Output: "ABCD", "BC" -> "BC"
```

PART 3: CONVERSION OPERATIONS

9. Number Conversions

```csharp
// 9.1 Binary to Decimal
int BinaryToDecimal(string binary) {
    int decimalValue = 0;
    int power = 1;
    for (int i = binary.Length - 1; i >= 0; i--) {
        if (binary[i] == '1')
            decimalValue += power;
        power *= 2;
    }
    return decimalValue;
}
// Output: "1010" -> 10

// 9.2 Decimal to Binary
string DecimalToBinary(int n) {
    if (n == 0) return "0";
    string binary = "";
    while (n > 0) {
        binary = (n % 2) + binary;
        n /= 2;
    }
    return binary;
}
// Output: 10 -> "1010"

// 9.3 Octal to Decimal
int OctalToDecimal(string octal) {
    int decimalValue = 0;
    int power = 1;
    for (int i = octal.Length - 1; i >= 0; i--) {
        decimalValue += (octal[i] - '0') * power;
        power *= 8;
    }
    return decimalValue;
}
// Output: "10" -> 8

// 9.4 Decimal to Octal
string DecimalToOctal(int n) {
    if (n == 0) return "0";
    string octal = "";
    while (n > 0) {
        octal = (n % 8) + octal;
        n /= 8;
    }
    return octal;
}

// 9.5 Hexadecimal to Decimal
int HexToDecimal(string hex) {
    hex = hex.ToUpper();
    int decimalValue = 0;
    int power = 1;
    for (int i = hex.Length - 1; i >= 0; i--) {
        char c = hex[i];
        int digit = 0;
        if (c >= '0' && c <= '9') digit = c - '0';
        else if (c >= 'A' && c <= 'F') digit = c - 'A' + 10;
        decimalValue += digit * power;
        power *= 16;
    }
    return decimalValue;
}
// Output: "FF" -> 255

// 9.6 Decimal to Hexadecimal
string DecimalToHex(int n) {
    if (n == 0) return "0";
    string hex = "";
    while (n > 0) {
        int remainder = n % 16;
        char digit = remainder < 10 ? (char)('0' + remainder) : (char)('A' + remainder - 10);
        hex = digit + hex;
        n /= 16;
    }
    return hex;
}
// Output: 255 -> "FF"

// 9.7 Roman to Integer
int RomanToInt(string roman) {
    int result = 0;
    for (int i = 0; i < roman.Length; i++) {
        int current = RomanCharValue(roman[i]);
        if (i + 1 < roman.Length && current < RomanCharValue(roman[i + 1]))
            result -= current;
        else
            result += current;
    }
    return result;
}

int RomanCharValue(char c) {
    switch (c) {
        case 'I': return 1;
        case 'V': return 5;
        case 'X': return 10;
        case 'L': return 50;
        case 'C': return 100;
        case 'D': return 500;
        case 'M': return 1000;
        default: return 0;
    }
}
// Output: "MCMXCIV" -> 1994

// 9.8 Integer to Roman
string IntToRoman(int n) {
    string[] thousands = { "", "M", "MM", "MMM" };
    string[] hundreds = { "", "C", "CC", "CCC", "CD", "D", "DC", "DCC", "DCCC", "CM" };
    string[] tens = { "", "X", "XX", "XXX", "XL", "L", "LX", "LXX", "LXXX", "XC" };
    string[] ones = { "", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX" };
    return thousands[n / 1000] +
           hundreds[(n % 1000) / 100] +
           tens[(n % 100) / 10] +
           ones[n % 10];
}
// Output: 1994 -> "MCMXCIV"

// 9.9 String to Integer without Parse
int StringToInt(string str) {
    int result = 0;
    int sign = 1;
    int i = 0;
    if (str[0] == '-') { sign = -1; i = 1; }
    for (; i < str.Length; i++) {
        result = result * 10 + (str[i] - '0');
    }
    return result * sign;
}
// Output: "123" -> 123

// 9.10 Integer to String without ToString
string IntToString(int n) {
    if (n == 0) return "0";
    string result = "";
    int sign = n < 0 ? -1 : 1;
    n = Math.Abs(n);
    while (n > 0) {
        result = (char)('0' + n % 10) + result;
        n /= 10;
    }
    return sign < 0 ? "-" + result : result;
}
// Output: 123 -> "123"
```

PART 4: INTERVIEW PROBLEMS (Without LINQ)

10. Array & Number Interview Problems

```csharp
// 10.1 Find Maximum Subarray Sum (Kadane's Algorithm)
int MaxSubarraySum(int[] nums) {
    int maxSoFar = nums[0];
    int maxEndingHere = nums[0];
    for (int i = 1; i < nums.Length; i++) {
        maxEndingHere = Math.Max(nums[i], maxEndingHere + nums[i]);
        maxSoFar = Math.Max(maxSoFar, maxEndingHere);
    }
    return maxSoFar;
}
// Output: [-2,1,-3,4,-1,2,1,-5,4] -> 6

// 10.2 Find Product Except Self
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

// 10.3 Rotate Array
void RotateArray(int[] nums, int k) {
    k = k % nums.Length;
    Reverse(nums, 0, nums.Length - 1);
    Reverse(nums, 0, k - 1);
    Reverse(nums, k, nums.Length - 1);
}

void Reverse(int[] nums, int start, int end) {
    while (start < end) {
        int temp = nums[start];
        nums[start] = nums[end];
        nums[end] = temp;
        start++;
        end--;
    }
}
// Output: [1,2,3,4,5,6,7], k=3 -> [5,6,7,1,2,3,4]

// 10.4 Find Majority Element (Boyer-Moore)
int MajorityElement(int[] nums) {
    int candidate = 0, count = 0;
    foreach (int num in nums) {
        if (count == 0) candidate = num;
        count += (num == candidate) ? 1 : -1;
    }
    return candidate;
}
// Output: [3,2,3] -> 3

// 10.5 Move Zeroes
void MoveZeroes(int[] nums) {
    int index = 0;
    for (int i = 0; i < nums.Length; i++) {
        if (nums[i] != 0) {
            nums[index++] = nums[i];
        }
    }
    while (index < nums.Length) {
        nums[index++] = 0;
    }
}
// Output: [0,1,0,3,12] -> [1,3,12,0,0]

// 10.6 Merge Sorted Arrays
void MergeSortedArrays(int[] nums1, int m, int[] nums2, int n) {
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

// 10.7 Find First and Last Position
int[] SearchRange(int[] nums, int target) {
    int left = FindBoundary(nums, target, true);
    int right = FindBoundary(nums, target, false);
    return new int[] { left, right };
}

int FindBoundary(int[] nums, int target, bool isLeft) {
    int left = 0, right = nums.Length - 1;
    int result = -1;
    while (left <= right) {
        int mid = left + (right - left) / 2;
        if (nums[mid] == target) {
            result = mid;
            if (isLeft) right = mid - 1;
            else left = mid + 1;
        } else if (nums[mid] < target) {
            left = mid + 1;
        } else {
            right = mid - 1;
        }
    }
    return result;
}
// Output: [5,7,7,8,8,10], target=8 -> [3,4]

// 10.8 Search Insert Position
int SearchInsert(int[] nums, int target) {
    int left = 0, right = nums.Length - 1;
    while (left <= right) {
        int mid = left + (right - left) / 2;
        if (nums[mid] == target) return mid;
        if (nums[mid] < target) left = mid + 1;
        else right = mid - 1;
    }
    return left;
}
// Output: [1,3,5,6], target=5 -> 2

// 10.9 Plus One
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

// 10.10 Single Number (XOR)
int SingleNumber(int[] nums) {
    int result = 0;
    foreach (int num in nums) {
        result ^= num;
    }
    return result;
}
// Output: [2,2,1] -> 1
```

11. String Interview Problems

```csharp
// 11.1 Valid Parentheses
bool IsValidParentheses(string s) {
    Stack<char> stack = new Stack<char>();
    foreach (char c in s) {
        if (c == '(' || c == '{' || c == '[') {
            stack.Push(c);
        } else {
            if (stack.Count == 0) return false;
            char top = stack.Pop();
            if ((c == ')' && top != '(') ||
                (c == '}' && top != '{') ||
                (c == ']' && top != '[')) {
                return false;
            }
        }
    }
    return stack.Count == 0;
}
// Output: "()[]{}" -> true

// 11.2 Longest Valid Parentheses
int LongestValidParentheses(string s) {
    Stack<int> stack = new Stack<int>();
    stack.Push(-1);
    int maxLen = 0;
    for (int i = 0; i < s.Length; i++) {
        if (s[i] == '(') {
            stack.Push(i);
        } else {
            stack.Pop();
            if (stack.Count == 0) {
                stack.Push(i);
            } else {
                maxLen = Math.Max(maxLen, i - stack.Peek());
            }
        }
    }
    return maxLen;
}
// Output: "(()" -> 2

// 11.3 Generate Parentheses
List<string> GenerateParentheses(int n) {
    List<string> result = new List<string>();
    GenerateParenthesesHelper(result, "", 0, 0, n);
    return result;
}

void GenerateParenthesesHelper(List<string> result, string current, int open, int close, int max) {
    if (current.Length == max * 2) {
        result.Add(current);
        return;
    }
    if (open < max) {
        GenerateParenthesesHelper(result, current + "(", open + 1, close, max);
    }
    if (close < open) {
        GenerateParenthesesHelper(result, current + ")", open, close + 1, max);
    }
}
// Output: n=2 -> ["()()", "(())"]

// 11.4 Valid Palindrome with Special Characters
bool IsValidPalindrome(string s) {
    int left = 0, right = s.Length - 1;
    while (left < right) {
        while (left < right && !char.IsLetterOrDigit(s[left])) left++;
        while (left < right && !char.IsLetterOrDigit(s[right])) right--;
        if (char.ToLower(s[left]) != char.ToLower(s[right])) return false;
        left++;
        right--;
    }
    return true;
}
// Output: "A man, a plan, a canal: Panama" -> true

// 11.5 Palindromic Substrings Count
int CountPalindromicSubstrings(string s) {
    int count = 0;
    for (int i = 0; i < s.Length; i++) {
        count += CountPalindromes(s, i, i);  // odd length
        count += CountPalindromes(s, i, i + 1); // even length
    }
    return count;
}

int CountPalindromes(string s, int left, int right) {
    int count = 0;
    while (left >= 0 && right < s.Length && s[left] == s[right]) {
        count++;
        left--;
        right++;
    }
    return count;
}
// Output: "aaa" -> 6

// 11.6 Group Anagrams
List<List<string>> GroupAnagrams(string[] strs) {
    Dictionary<string, List<string>> groups = new Dictionary<string, List<string>>();
    foreach (string str in strs) {
        char[] chars = str.ToCharArray();
        Array.Sort(chars);
        string key = new string(chars);
        if (!groups.ContainsKey(key)) {
            groups[key] = new List<string>();
        }
        groups[key].Add(str);
    }
    return new List<List<string>>(groups.Values);
}
// Output: ["eat","tea","tan","ate","nat","bat"] -> [["eat","tea","ate"],["tan","nat"],["bat"]]

// 11.7 Find All Anagrams in String
List<int> FindAnagrams(string s, string p) {
    List<int> result = new List<int>();
    if (s.Length < p.Length) return result;
    
    int[] pCount = new int[26];
    int[] sCount = new int[26];
    
    foreach (char c in p) pCount[c - 'a']++;
    for (int i = 0; i < p.Length; i++) sCount[s[i] - 'a']++;
    
    if (AreArraysEqual(pCount, sCount)) result.Add(0);
    
    for (int i = p.Length; i < s.Length; i++) {
        sCount[s[i] - 'a']++;
        sCount[s[i - p.Length] - 'a']--;
        if (AreArraysEqual(pCount, sCount)) result.Add(i - p.Length + 1);
    }
    return result;
}

bool AreArraysEqual(int[] arr1, int[] arr2) {
    for (int i = 0; i < arr1.Length; i++) {
        if (arr1[i] != arr2[i]) return false;
    }
    return true;
}
// Output: "cbaebabacd", "abc" -> [0,6]

// 11.8 Longest Substring Without Repeating
int LengthOfLongestSubstring(string s) {
    int[] lastSeen = new int[256];
    for (int i = 0; i < 256; i++) lastSeen[i] = -1;
    int maxLength = 0, start = 0;
    for (int i = 0; i < s.Length; i++) {
        if (lastSeen[s[i]] >= start) {
            start = lastSeen[s[i]] + 1;
        }
        lastSeen[s[i]] = i;
        maxLength = Math.Max(maxLength, i - start + 1);
    }
    return maxLength;
}
// Output: "abcabcbb" -> 3

// 11.9 Minimum Window Substring
string MinWindowSubstring(string s, string t) {
    if (string.IsNullOrEmpty(s) || string.IsNullOrEmpty(t)) return "";
    
    int[] tCount = new int[256];
    foreach (char c in t) tCount[c]++;
    
    int[] sCount = new int[256];
    int left = 0, right = 0, minLen = int.MaxValue, minStart = 0;
    int required = t.Length, formed = 0;
    
    while (right < s.Length) {
        char c = s[right];
        sCount[c]++;
        if (tCount[c] > 0 && sCount[c] <= tCount[c]) formed++;
        
        while (formed == required) {
            if (right - left + 1 < minLen) {
                minLen = right - left + 1;
                minStart = left;
            }
            char leftChar = s[left];
            sCount[leftChar]--;
            if (tCount[leftChar] > 0 && sCount[leftChar] < tCount[leftChar]) formed--;
            left++;
        }
        right++;
    }
    return minLen == int.MaxValue ? "" : s.Substring(minStart, minLen);
}
// Output: "ADOBECODEBANC", "ABC" -> "BANC"

// 11.10 Decode String
string DecodeString(string s) {
    Stack<int> countStack = new Stack<int>();
    Stack<string> stringStack = new Stack<string>();
    string current = "";
    int index = 0;
    while (index < s.Length) {
        if (char.IsDigit(s[index])) {
            int count = 0;
            while (char.IsDigit(s[index])) {
                count = count * 10 + (s[index] - '0');
                index++;
            }
            countStack.Push(count);
        } else if (s[index] == '[') {
            stringStack.Push(current);
            current = "";
            index++;
        } else if (s[index] == ']') {
            int repeat = countStack.Pop();
            string temp = stringStack.Pop();
            for (int i = 0; i < repeat; i++) {
                temp += current;
            }
            current = temp;
            index++;
        } else {
            current += s[index];
            index++;
        }
    }
    return current;
}
// Output: "3[a]2[bc]" -> "aaabcbc"
```

12. Dynamic Programming Problems

```csharp
// 12.1 Climbing Stairs
int ClimbStairs(int n) {
    if (n <= 2) return n;
    int first = 1, second = 2;
    for (int i = 3; i <= n; i++) {
        int third = first + second;
        first = second;
        second = third;
    }
    return second;
}
// Output: 4 -> 5

// 12.2 Unique Paths
int UniquePaths(int m, int n) {
    int[,] dp = new int[m, n];
    for (int i = 0; i < m; i++) dp[i, 0] = 1;
    for (int j = 0; j < n; j++) dp[0, j] = 1;
    for (int i = 1; i < m; i++) {
        for (int j = 1; j < n; j++) {
            dp[i, j] = dp[i - 1, j] + dp[i, j - 1];
        }
    }
    return dp[m - 1, n - 1];
}
// Output: 3,7 -> 28

// 12.3 Coin Change
int CoinChange(int[] coins, int amount) {
    int[] dp = new int[amount + 1];
    for (int i = 1; i <= amount; i++) dp[i] = amount + 1;
    dp[0] = 0;
    for (int i = 1; i <= amount; i++) {
        foreach (int coin in coins) {
            if (i >= coin) {
                dp[i] = Math.Min(dp[i], dp[i - coin] + 1);
            }
        }
    }
    return dp[amount] > amount ? -1 : dp[amount];
}
// Output: [1,2,5], amount=11 -> 3 (5+5+1)

// 12.4 Longest Increasing Subsequence
int LongestIncreasingSubsequence(int[] nums) {
    int[] dp = new int[nums.Length];
    int maxLen = 0;
    for (int i = 0; i < nums.Length; i++) {
        dp[i] = 1;
        for (int j = 0; j < i; j++) {
            if (nums[i] > nums[j]) {
                dp[i] = Math.Max(dp[i], dp[j] + 1);
            }
        }
        maxLen = Math.Max(maxLen, dp[i]);
    }
    return maxLen;
}
// Output: [10,9,2,5,3,7,101,18] -> 4

// 12.5 Edit Distance
int EditDistance(string word1, string word2) {
    int m = word1.Length, n = word2.Length;
    int[,] dp = new int[m + 1, n + 1];
    for (int i = 0; i <= m; i++) dp[i, 0] = i;
    for (int j = 0; j <= n; j++) dp[0, j] = j;
    for (int i = 1; i <= m; i++) {
        for (int j = 1; j <= n; j++) {
            if (word1[i - 1] == word2[j - 1])
                dp[i, j] = dp[i - 1, j - 1];
            else
                dp[i, j] = 1 + Math.Min(dp[i - 1, j - 1], Math.Min(dp[i - 1, j], dp[i, j - 1]));
        }
    }
    return dp[m, n];
}
// Output: "horse", "ros" -> 3
```

PART 5: REAL-WORLD APPLICATIONS

13. Data Processing Examples

```csharp
// 13.1 CSV Parser
List<Dictionary<string, string>> ParseCSV(string csvContent) {
    var result = new List<Dictionary<string, string>>();
    string[] lines = csvContent.Split('\n');
    if (lines.Length == 0) return result;
    
    string[] headers = lines[0].Split(',');
    for (int i = 1; i < lines.Length; i++) {
        string[] values = lines[i].Split(',');
        var row = new Dictionary<string, string>();
        for (int j = 0; j < headers.Length && j < values.Length; j++) {
            row[headers[j]] = values[j];
        }
        result.Add(row);
    }
    return result;
}

// 13.2 Log Parser
class LogEntry {
    public string Level { get; set; }
    public string Message { get; set; }
    public DateTime Timestamp { get; set; }
}

List<LogEntry> ParseLogs(string[] logLines) {
    List<LogEntry> entries = new List<LogEntry>();
    foreach (string line in logLines) {
        string[] parts = line.Split(':');
        if (parts.Length >= 2) {
            entries.Add(new LogEntry {
                Level = parts[0].Trim(),
                Message = parts[1].Trim()
            });
        }
    }
    return entries;
}

// 13.3 Password Generator
string GeneratePassword(int length, bool includeSpecial = true) {
    string chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
    string special = "!@#$%^&*()_+-=";
    if (includeSpecial) chars += special;
    
    Random random = new Random();
    char[] password = new char[length];
    for (int i = 0; i < length; i++) {
        password[i] = chars[random.Next(chars.Length)];
    }
    return new string(password);
}

// 13.4 Password Validator
string ValidatePassword(string password) {
    if (password.Length < 8) return "Password must be at least 8 characters";
    
    bool hasUpper = false, hasLower = false, hasDigit = false, hasSpecial = false;
    foreach (char c in password) {
        if (char.IsUpper(c)) hasUpper = true;
        else if (char.IsLower(c)) hasLower = true;
        else if (char.IsDigit(c)) hasDigit = true;
        else if (!char.IsLetterOrDigit(c)) hasSpecial = true;
    }
    
    if (!hasUpper) return "Password must contain at least one uppercase letter";
    if (!hasLower) return "Password must contain at least one lowercase letter";
    if (!hasDigit) return "Password must contain at least one digit";
    if (!hasSpecial) return "Password must contain at least one special character";
    
    return "Valid password";
}

// 13.5 Email Validator
bool IsValidEmail(string email) {
    if (string.IsNullOrEmpty(email)) return false;
    if (email.Length < 3) return false;
    
    int atIndex = -1, dotIndex = -1;
    for (int i = 0; i < email.Length; i++) {
        if (email[i] == '@') {
            atIndex = i;
            break;
        }
    }
    
    if (atIndex == -1 || atIndex == 0 || atIndex == email.Length - 1) return false;
    
    for (int i = atIndex + 1; i < email.Length; i++) {
        if (email[i] == '.') {
            dotIndex = i;
            break;
        }
    }
    
    return dotIndex != -1 && dotIndex != email.Length - 1;
}

// 13.6 Phone Number Formatter
string FormatPhoneNumber(string phone) {
    string digits = "";
    foreach (char c in phone) {
        if (char.IsDigit(c)) digits += c;
    }
    
    if (digits.Length == 10) {
        return $"({digits.Substring(0, 3)}) {digits.Substring(3, 3)}-{digits.Substring(6)}";
    } else if (digits.Length == 11 && digits[0] == '1') {
        return $"+1 ({digits.Substring(1, 3)}) {digits.Substring(4, 3)}-{digits.Substring(7)}";
    }
    return phone;
}

// 13.7 URL Encoder/Decoder
string UrlEncode(string str) {
    string result = "";
    foreach (char c in str) {
        if (char.IsLetterOrDigit(c) || c == '-' || c == '_' || c == '.' || c == '~')
            result += c;
        else
            result += "%" + ((int)c).ToString("X2");
    }
    return result;
}

string UrlDecode(string str) {
    string result = "";
    for (int i = 0; i < str.Length; i++) {
        if (str[i] == '%' && i + 2 < str.Length) {
            string hex = str.Substring(i + 1, 2);
            result += (char)Convert.ToInt32(hex, 16);
            i += 2;
        } else if (str[i] == '+') {
            result += ' ';
        } else {
            result += str[i];
        }
    }
    return result;
}

// 13.8 Text File Operations
class TextFileProcessor {
    public List<string> ReadLines(string filePath) {
        List<string> lines = new List<string>();
        using (StreamReader reader = new StreamReader(filePath)) {
            string line;
            while ((line = reader.ReadLine()) != null) {
                lines.Add(line);
            }
        }
        return lines;
    }
    
    public void WriteLines(string filePath, List<string> lines) {
        using (StreamWriter writer = new StreamWriter(filePath)) {
            foreach (string line in lines) {
                writer.WriteLine(line);
            }
        }
    }
    
    public Dictionary<string, int> WordFrequency(string filePath) {
        var lines = ReadLines(filePath);
        Dictionary<string, int> freq = new Dictionary<string, int>();
        
        foreach (string line in lines) {
            string[] words = line.Split(new[] { ' ', '\t', '.', ',', '!', '?' }, StringSplitOptions.RemoveEmptyEntries);
            foreach (string word in words) {
                string lowerWord = word.ToLower();
                if (freq.ContainsKey(lowerWord))
                    freq[lowerWord]++;
                else
                    freq[lowerWord] = 1;
            }
        }
        return freq;
    }
}

// 13.9 Data Encryption (Simple Caesar Cipher)
string CaesarCipher(string text, int shift) {
    string result = "";
    foreach (char c in text) {
        if (char.IsLetter(c)) {
            char baseChar = char.IsUpper(c) ? 'A' : 'a';
            result += (char)((c - baseChar + shift) % 26 + baseChar);
        } else {
            result += c;
        }
    }
    return result;
}
// Output: "Hello", shift=3 -> "Khoor"

// 13.10 Base64 Encoding/Decoding
string Base64Encode(string text) {
    byte[] bytes = System.Text.Encoding.UTF8.GetBytes(text);
    return Convert.ToBase64String(bytes);
}

string Base64Decode(string base64) {
    byte[] bytes = Convert.FromBase64String(base64);
    return System.Text.Encoding.UTF8.GetString(bytes);
}
```

PART 6: ADVANCED INTERVIEW PROBLEMS

14. Complex Number Problems

```csharp
// 14.1 N-Queens Problem
List<List<string>> SolveNQueens(int n) {
    List<List<string>> result = new List<List<string>>();
    char[,] board = new char[n, n];
    for (int i = 0; i < n; i++) {
        for (int j = 0; j < n; j++) {
            board[i, j] = '.';
        }
    }
    SolveNQueensUtil(board, 0, result);
    return result;
}

void SolveNQueensUtil(char[,] board, int col, List<List<string>> result) {
    if (col == board.GetLength(0)) {
        result.Add(BoardToString(board));
        return;
    }
    for (int row = 0; row < board.GetLength(0); row++) {
        if (IsSafe(board, row, col)) {
            board[row, col] = 'Q';
            SolveNQueensUtil(board, col + 1, result);
            board[row, col] = '.';
        }
    }
}

bool IsSafe(char[,] board, int row, int col) {
    for (int i = 0; i < col; i++) {
        if (board[row, i] == 'Q') return false;
    }
    for (int i = row, j = col; i >= 0 && j >= 0; i--, j--) {
        if (board[i, j] == 'Q') return false;
    }
    for (int i = row, j = col; i < board.GetLength(0) && j >= 0; i++, j--) {
        if (board[i, j] == 'Q') return false;
    }
    return true;
}

List<string> BoardToString(char[,] board) {
    List<string> result = new List<string>();
    for (int i = 0; i < board.GetLength(0); i++) {
        string row = "";
        for (int j = 0; j < board.GetLength(1); j++) {
            row += board[i, j];
        }
        result.Add(row);
    }
    return result;
}

// 14.2 Sudoku Solver
bool SolveSudoku(char[,] board) {
    for (int row = 0; row < 9; row++) {
        for (int col = 0; col < 9; col++) {
            if (board[row, col] == '.') {
                for (char num = '1'; num <= '9'; num++) {
                    if (IsValidSudoku(board, row, col, num)) {
                        board[row, col] = num;
                        if (SolveSudoku(board)) return true;
                        board[row, col] = '.';
                    }
                }
                return false;
            }
        }
    }
    return true;
}

bool IsValidSudoku(char[,] board, int row, int col, char num) {
    for (int i = 0; i < 9; i++) {
        if (board[row, i] == num) return false;
        if (board[i, col] == num) return false;
        int boxRow = 3 * (row / 3) + i / 3;
        int boxCol = 3 * (col / 3) + i % 3;
        if (board[boxRow, boxCol] == num) return false;
    }
    return true;
}

// 14.3 Largest Rectangle in Histogram
int LargestRectangleArea(int[] heights) {
    Stack<int> stack = new Stack<int>();
    int maxArea = 0;
    for (int i = 0; i <= heights.Length; i++) {
        int currentHeight = i == heights.Length ? 0 : heights[i];
        while (stack.Count > 0 && currentHeight < heights[stack.Peek()]) {
            int height = heights[stack.Pop()];
            int width = stack.Count == 0 ? i : i - stack.Peek() - 1;
            maxArea = Math.Max(maxArea, height * width);
        }
        stack.Push(i);
    }
    return maxArea;
}
// Output: [2,1,5,6,2,3] -> 10

// 14.4 Trapping Rain Water
int TrapRainWater(int[] height) {
    int left = 0, right = height.Length - 1;
    int leftMax = 0, rightMax = 0;
    int water = 0;
    while (left < right) {
        if (height[left] < height[right]) {
            if (height[left] >= leftMax) {
                leftMax = height[left];
            } else {
                water += leftMax - height[left];
            }
            left++;
        } else {
            if (height[right] >= rightMax) {
                rightMax = height[right];
            } else {
                water += rightMax - height[right];
            }
            right--;
        }
    }
    return water;
}
// Output: [0,1,0,2,1,0,1,3,2,1,2,1] -> 6

// 14.5 Container With Most Water
int MaxArea(int[] height) {
    int left = 0, right = height.Length - 1;
    int maxArea = 0;
    while (left < right) {
        int area = Math.Min(height[left], height[right]) * (right - left);
        maxArea = Math.Max(maxArea, area);
        if (height[left] < height[right]) left++;
        else right--;
    }
    return maxArea;
}
// Output: [1,8,6,2,5,4,8,3,7] -> 49

// 14.6 Meeting Rooms
bool CanAttendAllMeetings(int[,] intervals) {
    int n = intervals.GetLength(0);
    int[] starts = new int[n];
    int[] ends = new int[n];
    for (int i = 0; i < n; i++) {
        starts[i] = intervals[i, 0];
        ends[i] = intervals[i, 1];
    }
    Array.Sort(starts);
    Array.Sort(ends);
    for (int i = 1; i < n; i++) {
        if (starts[i] < ends[i - 1]) return false;
    }
    return true;
}

// 14.7 Meeting Rooms II (Minimum Meeting Rooms)
int MinMeetingRooms(int[,] intervals) {
    int n = intervals.GetLength(0);
    int[] starts = new int[n];
    int[] ends = new int[n];
    for (int i = 0; i < n; i++) {
        starts[i] = intervals[i, 0];
        ends[i] = intervals[i, 1];
    }
    Array.Sort(starts);
    Array.Sort(ends);
    int rooms = 0, maxRooms = 0;
    int i = 0, j = 0;
    while (i < n && j < n) {
        if (starts[i] < ends[j]) {
            rooms++;
            i++;
            maxRooms = Math.Max(maxRooms, rooms);
        } else {
            rooms--;
            j++;
        }
    }
    return maxRooms;
}

// 14.8 Island Perimeter
int IslandPerimeter(int[,] grid) {
    int perimeter = 0;
    int rows = grid.GetLength(0);
    int cols = grid.GetLength(1);
    for (int i = 0; i < rows; i++) {
        for (int j = 0; j < cols; j++) {
            if (grid[i, j] == 1) {
                perimeter += 4;
                if (i > 0 && grid[i - 1, j] == 1) perimeter -= 2;
                if (j > 0 && grid[i, j - 1] == 1) perimeter -= 2;
            }
        }
    }
    return perimeter;
}
// Output: [[0,1,0,0],[1,1,1,0],[0,1,0,0],[1,1,0,0]] -> 16

// 14.9 Number of Islands
int NumIslands(char[,] grid) {
    int count = 0;
    for (int i = 0; i < grid.GetLength(0); i++) {
        for (int j = 0; j < grid.GetLength(1); j++) {
            if (grid[i, j] == '1') {
                count++;
                DFSIsland(grid, i, j);
            }
        }
    }
    return count;
}

void DFSIsland(char[,] grid, int i, int j) {
    if (i < 0 || i >= grid.GetLength(0) || j < 0 || j >= grid.GetLength(1) || grid[i, j] == '0')
        return;
    grid[i, j] = '0';
    DFSIsland(grid, i + 1, j);
    DFSIsland(grid, i - 1, j);
    DFSIsland(grid, i, j + 1);
    DFSIsland(grid, i, j - 1);
}

// 14.10 Spiral Matrix
List<int> SpiralOrder(int[,] matrix) {
    List<int> result = new List<int>();
    if (matrix.GetLength(0) == 0) return result;
    int top = 0, bottom = matrix.GetLength(0) - 1;
    int left = 0, right = matrix.GetLength(1) - 1;
    while (top <= bottom && left <= right) {
        for (int i = left; i <= right; i++) result.Add(matrix[top, i]);
        top++;
        for (int i = top; i <= bottom; i++) result.Add(matrix[i, right]);
        right--;
        if (top <= bottom) {
            for (int i = right; i >= left; i--) result.Add(matrix[bottom, i]);
            bottom--;
        }
        if (left <= right) {
            for (int i = bottom; i >= top; i--) result.Add(matrix[i, left]);
            left++;
        }
    }
    return result;
}
```

15. Advanced String Problems

```csharp
// 15.1 Implement Trie (Prefix Tree)
class TrieNode {
    public Dictionary<char, TrieNode> Children = new Dictionary<char, TrieNode>();
    public bool IsEndOfWord = false;
}

class Trie {
    private TrieNode root = new TrieNode();
    
    public void Insert(string word) {
        TrieNode current = root;
        foreach (char c in word) {
            if (!current.Children.ContainsKey(c)) {
                current.Children[c] = new TrieNode();
            }
            current = current.Children[c];
        }
        current.IsEndOfWord = true;
    }
    
    public bool Search(string word) {
        TrieNode current = root;
        foreach (char c in word) {
            if (!current.Children.ContainsKey(c)) return false;
            current = current.Children[c];
        }
        return current.IsEndOfWord;
    }
    
    public bool StartsWith(string prefix) {
        TrieNode current = root;
        foreach (char c in prefix) {
            if (!current.Children.ContainsKey(c)) return false;
            current = current.Children[c];
        }
        return true;
    }
}

// 15.2 Word Search (2D Grid)
bool Exist(char[,] board, string word) {
    for (int i = 0; i < board.GetLength(0); i++) {
        for (int j = 0; j < board.GetLength(1); j++) {
            if (DFSWordSearch(board, word, i, j, 0)) return true;
        }
    }
    return false;
}

bool DFSWordSearch(char[,] board, string word, int i, int j, int index) {
    if (index == word.Length) return true;
    if (i < 0 || i >= board.GetLength(0) || j < 0 || j >= board.GetLength(1) ||
        board[i, j] != word[index]) return false;
    char temp = board[i, j];
    board[i, j] = '#';
    bool found = DFSWordSearch(board, word, i + 1, j, index + 1) ||
                 DFSWordSearch(board, word, i - 1, j, index + 1) ||
                 DFSWordSearch(board, word, i, j + 1, index + 1) ||
                 DFSWordSearch(board, word, i, j - 1, index + 1);
    board[i, j] = temp;
    return found;
}

// 15.3 Word Ladder
int LadderLength(string beginWord, string endWord, string[] wordList) {
    HashSet<string> dict = new HashSet<string>(wordList);
    if (!dict.Contains(endWord)) return 0;
    Queue<string> queue = new Queue<string>();
    queue.Enqueue(beginWord);
    int level = 1;
    while (queue.Count > 0) {
        int size = queue.Count;
        for (int i = 0; i < size; i++) {
            string word = queue.Dequeue();
            for (int j = 0; j < word.Length; j++) {
                char[] chars = word.ToCharArray();
                for (char c = 'a'; c <= 'z'; c++) {
                    chars[j] = c;
                    string newWord = new string(chars);
                    if (newWord == endWord) return level + 1;
                    if (dict.Contains(newWord)) {
                        queue.Enqueue(newWord);
                        dict.Remove(newWord);
                    }
                }
            }
        }
        level++;
    }
    return 0;
}

// 15.4 Remove Invalid Parentheses
List<string> RemoveInvalidParentheses(string s) {
    List<string> result = new List<string>();
    HashSet<string> visited = new HashSet<string>();
    Queue<string> queue = new Queue<string>();
    queue.Enqueue(s);
    visited.Add(s);
    bool found = false;
    while (queue.Count > 0) {
        string current = queue.Dequeue();
        if (IsValidParentheses(current)) {
            result.Add(current);
            found = true;
        }
        if (found) continue;
        for (int i = 0; i < current.Length; i++) {
            if (current[i] != '(' && current[i] != ')') continue;
            string next = current.Remove(i, 1);
            if (!visited.Contains(next)) {
                visited.Add(next);
                queue.Enqueue(next);
            }
        }
    }
    return result;
}

// 15.5 Longest Valid Parentheses (O(n) space)
int LongestValidParentheses2(string s) {
    int left = 0, right = 0, maxLength = 0;
    // Left to right
    for (int i = 0; i < s.Length; i++) {
        if (s[i] == '(') left++;
        else right++;
        if (left == right) maxLength = Math.Max(maxLength, left * 2);
        else if (right > left) left = right = 0;
    }
    left = right = 0;
    // Right to left
    for (int i = s.Length - 1; i >= 0; i--) {
        if (s[i] == '(') left++;
        else right++;
        if (left == right) maxLength = Math.Max(maxLength, left * 2);
        else if (left > right) left = right = 0;
    }
    return maxLength;
}

// 15.6 Regular Expression with '*' and '.'
bool IsMatch(string text, string pattern) {
    bool[,] dp = new bool[text.Length + 1, pattern.Length + 1];
    dp[0, 0] = true;
    for (int j = 1; j <= pattern.Length; j++) {
        if (pattern[j - 1] == '*') {
            dp[0, j] = dp[0, j - 2];
        }
    }
    for (int i = 1; i <= text.Length; i++) {
        for (int j = 1; j <= pattern.Length; j++) {
            if (pattern[j - 1] == '*' && j >= 2) {
                dp[i, j] = dp[i, j - 2];
                if (pattern[j - 2] == '.' || pattern[j - 2] == text[i - 1]) {
                    dp[i, j] = dp[i, j] || dp[i - 1, j];
                }
            } else if (pattern[j - 1] == '.' || pattern[j - 1] == text[i - 1]) {
                dp[i, j] = dp[i - 1, j - 1];
            }
        }
    }
    return dp[text.Length, pattern.Length];
}

// 15.7 Shortest Palindrome
string ShortestPalindrome(string s) {
    string rev = ReverseString(s);
    for (int i = 0; i < s.Length; i++) {
        if (s.Substring(0, s.Length - i).Equals(rev.Substring(i))) {
            return rev.Substring(0, i) + s;
        }
    }
    return "";
}
// Output: "aacecaaa" -> "aaacecaaa"

// 15.8 Palindrome Partitioning
List<List<string>> PartitionPalindromes(string s) {
    List<List<string>> result = new List<List<string>>();
    List<string> current = new List<string>();
    PartitionPalindromesHelper(s, 0, current, result);
    return result;
}

void PartitionPalindromesHelper(string s, int start, List<string> current, List<List<string>> result) {
    if (start == s.Length) {
        result.Add(new List<string>(current));
        return;
    }
    for (int i = start; i < s.Length; i++) {
        string substr = s.Substring(start, i - start + 1);
        if (IsPalindromeString(substr)) {
            current.Add(substr);
            PartitionPalindromesHelper(s, i + 1, current, result);
            current.RemoveAt(current.Count - 1);
        }
    }
}

// 15.9 Count and Say (Iterative)
string CountAndSay(int n) {
    string result = "1";
    for (int i = 2; i <= n; i++) {
        string current = "";
        int count = 1;
        for (int j = 0; j < result.Length; j++) {
            if (j + 1 < result.Length && result[j] == result[j + 1]) {
                count++;
            } else {
                current += count.ToString() + result[j];
                count = 1;
            }
        }
        result = current;
    }
    return result;
}
// Output: n=5 -> "111221"

// 15.10 String to Integer (Improved)
int MyAtoi(string str) {
    str = str.Trim();
    if (string.IsNullOrEmpty(str)) return 0;
    int i = 0, sign = 1;
    if (str[0] == '-' || str[0] == '+') {
        sign = str[0] == '-' ? -1 : 1;
        i++;
    }
    long result = 0;
    while (i < str.Length && char.IsDigit(str[i])) {
        result = result * 10 + (str[i] - '0');
        if (result > int.MaxValue) {
            return sign == 1 ? int.MaxValue : int.MinValue;
        }
        i++;
    }
    return (int)(result * sign);
}
```

SUMMARY

This comprehensive guide covers over 300 programming examples for number and string operations in C# without using LINQ. Each example includes:

✅ Number Operations

· Basic arithmetic operations
· Mathematical functions (factorial, Fibonacci, GCD, LCM)
· Prime numbers, Armstrong numbers, Perfect numbers
· Array operations (sorting, searching, finding duplicates)
· Conversion between number systems

✅ String Operations

· Basic string manipulation (reverse, count, search)
· Pattern matching algorithms (KMP, Boyer-Moore)
· Anagram and palindrome checking
· String compression and decompression
· Regular expression matching

✅ Interview Problems

· Array and number problems
· String manipulation problems
· Dynamic programming problems
· Data structure problems (Trie, Stack, Queue)
· Advanced algorithms (N-Queens, Sudoku)

✅ Real-world Applications

· CSV parsing
· Log file processing
· Password validation
· Email validation
· URL encoding/decoding
· Data encryption

🎯 Key Features

1. No LINQ: All operations implemented with traditional loops and conditionals
2. Complete examples: Each with input and expected output
3. Memory efficient: Using efficient algorithms and data structures
4. Interview focused: Problems commonly asked in technical interviews
5. Practical: Real-world scenarios and applications

📚 How to Use

· Practice: Write and test each example
· Modify: Change inputs to test different cases
· Understand: Study the algorithms and logic
· Optimize: Try to improve or find alternative solutions

🔑 Common Patterns Used

· Two-pointer technique
· Sliding window
· Dynamic programming
· Backtracking
· Divide and conquer
· Greedy algorithms

This resource is ideal for:

· Interview preparation: Practice commonly asked problems
· Learning C#: Understand core concepts without LINQ
· Algorithm practice: Master fundamental algorithms
· Code review: Learn efficient coding practices
· Teaching: Use as reference material

<!-- examples:start -->
## More examples & practice

The note shows the plain loop for each operation. These examples show what happens at the edges that interviewers like to test: overflow, negative numbers, empty input and slow string concatenation. Each one takes a loop from the note and makes it safe.

### Example 1 — Number loops that overflow without warning (1.3, 2.1, 2.10)
C# integer math wraps around silently by default. `Factorial` (2.1), `ReverseNumber` (2.10) and the square-root loop of `IsPrime` (1.3) all have a version that is wrong for large inputs.
```csharp
// 1) Factorial: long holds 20! but not 21!
static long Factorial(int n)
{
    long result = 1;
    for (int i = 2; i <= n; i++) result = checked(result * i);   // throws instead of wrapping
    return result;
}
Console.WriteLine("20! = " + Factorial(20));
try { Factorial(21); }
catch (OverflowException) { Console.WriteLine("21! -> OverflowException"); }

long unchecked21 = 1;
for (int i = 2; i <= 21; i++) unchecked21 *= i;                  // the note's loop
Console.WriteLine("21! without checked = " + unchecked21);

// 2) ReverseNumber: the reversed value can be bigger than int.MaxValue
static bool TryReverse(int n, out int reversed)
{
    long r = 0;
    while (n > 0) { r = r * 10 + n % 10; n /= 10; }
    reversed = (int)r;
    return r <= int.MaxValue;
}
Console.WriteLine(TryReverse(123, out int a) + " " + a);
Console.WriteLine(TryReverse(1534236469, out int b) + " " + b);

// 3) IsPrime: i * i can overflow int, so widen to long and avoid Math.Sqrt in the loop
static bool IsPrime(int n)
{
    if (n < 2) return false;
    if (n % 2 == 0) return n == 2;
    for (int i = 3; (long)i * i <= n; i += 2)
        if (n % i == 0) return false;
    return true;
}
Console.WriteLine("IsPrime(2147483647) = " + IsPrime(int.MaxValue));
```
```text
20! = 2432902008176640000
21! -> OverflowException
21! without checked = -4249290049419214848
True 321
False 1056389759
IsPrime(2147483647) = True
```
**Why it matters:** the unchecked results look like valid numbers. When an interviewer says "what about large input?", the answer is: widen the type, or use `checked`, and say which one you chose.

### Example 2 — Newton's square root (2.6): the loop condition is wrong for n below 1
The note's loop stops when `x - y <= e`. For `n < 1` it stops immediately, because the first guess `x = n` is already smaller than `y = 1`. The safe form of Newton's method repeats `x = (x + n / x) / 2` until `x * x` is close to `n`.
```csharp
static double SqrtNote(double n)            // the version in the note
{
    double x = n, y = 1, e = 0.000001;
    while (x - y > e) { x = (x + y) / 2; y = n / x; }
    return x;
}

static double SqrtNewton(double n)
{
    if (n < 0) throw new ArgumentOutOfRangeException(nameof(n), "Negative input");
    if (n == 0) return 0;
    double x = n >= 1 ? n : 1;              // start at or above the real root
    while (Math.Abs(x * x - n) > 1e-9 * Math.Max(1, n))
        x = (x + n / x) / 2;                // average of the guess and n / guess
    return x;
}

foreach (double n in new[] { 16, 2, 0.25 })
    Console.WriteLine($"n={n}: note={SqrtNote(n):F6}  fixed={SqrtNewton(n):F6}");
```
```text
n=16: note=4.000000  fixed=4.000000
n=2: note=1.414214  fixed=1.414214
n=0.25: note=0.250000  fixed=0.500000
```
**Why it matters:** a test with a small fraction finds this in seconds. In an interview, run your own function on `0`, `0.25`, `1` and a large value before you say it is done.

### Example 3 — Power (2.5): from n multiplications to about log n
The note's `Power` multiplies `exponent` times and returns `1` for a negative exponent. Exponentiation by squaring uses one multiplication per bit of the exponent and also supports negative exponents.
```csharp
static double Power(double b, int exp)
{
    long e = exp;                          // long: -int.MinValue would overflow an int
    if (e < 0) { b = 1 / b; e = -e; }

    double result = 1;
    while (e > 0)
    {
        if ((e & 1) == 1) result *= b;     // this bit of the exponent is set
        b *= b;                            // b, b^2, b^4, b^8 ...
        e >>= 1;
    }
    return result;
}

Console.WriteLine(Power(2, 10));    // 10 = 1010 in binary: 4 loop passes instead of 10
Console.WriteLine(Power(2, -2));
Console.WriteLine(Power(3, 0));
Console.WriteLine(Power(2, 30));
```
```text
1024
0.25
1
1073741824
```
**Why it matters:** for exponent 1 000 000 the note's loop runs 1 000 000 times, this one runs 20 times. It is the same idea as problem 84 in a no-recursion form.

### Example 4 — Parse and format numbers by hand (9.9, 9.10) without crashing
`StringToInt` in the note crashes on `""` (`str[0]` is out of range) and returns nonsense for `"12a"`. `IntToString` crashes for `int.MinValue` because `Math.Abs(int.MinValue)` throws. Both are classic follow-up questions.
```csharp
static bool TryParseInt(string? str, out int value)
{
    value = 0;
    if (string.IsNullOrEmpty(str)) return false;

    int i = 0;
    bool negative = false;
    if (str[0] == '-' || str[0] == '+') { negative = str[0] == '-'; i = 1; }
    if (i == str.Length) return false;                       // only a sign

    long result = 0;
    for (; i < str.Length; i++)
    {
        char c = str[i];
        if (c < '0' || c > '9') return false;                // not a digit
        result = result * 10 + (c - '0');
        if (result > (long)int.MaxValue + 1) return false;   // too big, stop before long overflows
    }
    if (negative) result = -result;
    if (result > int.MaxValue) return false;                 // only 2147483648 without a minus sign
    value = (int)result;
    return true;
}

static string IntToString(int n)
{
    if (n == 0) return "0";
    long v = n;                                              // long makes -int.MinValue safe
    bool negative = v < 0;
    if (negative) v = -v;

    Span<char> buffer = stackalloc char[11];                 // "-2147483648" is 11 characters
    int pos = buffer.Length;
    while (v > 0) { buffer[--pos] = (char)('0' + v % 10); v /= 10; }
    if (negative) buffer[--pos] = '-';
    return new string(buffer[pos..]);
}

foreach (var s in new[] { "123", "+7", "-2147483648", "2147483648", "12a", "", "-" })
    Console.WriteLine($"\"{s}\" -> {TryParseInt(s, out int v)}, {v}");
Console.WriteLine(IntToString(int.MinValue));
Console.WriteLine(IntToString(-905));
```
```text
"123" -> True, 123
"+7" -> True, 7
"-2147483648" -> True, -2147483648
"2147483648" -> False, 0
"12a" -> False, 0
"" -> False, 0
"-" -> False, 0
-2147483648
-905
```
**Why it matters:** the `Try...` shape (return `bool`, give the value in `out`) is the same contract as the built-in `int.TryParse`, so you can say so in the interview.

### Example 5 — Base conversion (9.2, 9.4, 9.6) for zero and negative numbers
The three `DecimalTo...` functions in the note use `binary = (n % 2) + binary`, which creates a new string on every digit, and their `while (n > 0)` loop returns an empty string for a negative `n`. One generic function fixes both.
```csharp
using System.Text;

static string ToBase(int n, int radix)
{
    if (radix < 2 || radix > 16) throw new ArgumentOutOfRangeException(nameof(radix));
    if (n == 0) return "0";

    const string Digits = "0123456789ABCDEF";
    long v = n;
    bool negative = v < 0;
    if (negative) v = -v;

    var sb = new StringBuilder();
    while (v > 0) { sb.Append(Digits[(int)(v % radix)]); v /= radix; }   // digits come out last-first
    if (negative) sb.Append('-');

    char[] chars = sb.ToString().ToCharArray();
    Array.Reverse(chars);
    return new string(chars);
}

Console.WriteLine(ToBase(10, 2));
Console.WriteLine(ToBase(255, 16));
Console.WriteLine(ToBase(8, 8));
Console.WriteLine(ToBase(0, 2));
Console.WriteLine(ToBase(-10, 2));
Console.WriteLine(Convert.ToInt32("FF", 16));      // the built-in way back
```
```text
1010
FF
10
0
-1010
255
```
> [!NOTE]
> `Convert.ToString(-10, 2)` gives the 32-bit two's complement form (`11111111111111111111111111110110`), not `-1010`. Ask the interviewer which one they mean.

### Example 6 — Count letters with `int[26]`, then use it for "first unique character"
The key points say "char counts: `int[26]` or Dictionary". Here is the whole pattern, with the LINQ one-liner in a comment, as the tip in the note suggests.
```csharp
string word = "banana";

// LINQ version: word.GroupBy(c => c).Select(g => $"{g.Key}:{g.Count()}")
int[] counts = new int[26];
foreach (char c in word)
    if (c >= 'a' && c <= 'z') counts[c - 'a']++;

for (int i = 0; i < 26; i++)
    if (counts[i] > 0) Console.Write($"{(char)('a' + i)}:{counts[i]} ");
Console.WriteLine();

// Reuse the same idea: index of the first character that appears exactly once
static int FirstUniqueIndex(string s)
{
    int[] freq = new int[26];
    foreach (char c in s) freq[c - 'a']++;               // assumes lowercase a-z
    for (int i = 0; i < s.Length; i++)
        if (freq[s[i] - 'a'] == 1) return i;
    return -1;
}

Console.WriteLine(FirstUniqueIndex("loveleetcode"));
Console.WriteLine(FirstUniqueIndex("aabb"));
```
```text
a:3 b:1 n:2 
2
-1
```
**Why it matters:** two passes and a fixed 26-slot array give O(n) time and O(1) space, and no iterator or dictionary allocations. Note that the output is in alphabet order, while the LINQ `GroupBy` version prints in first-seen order (`b:1 a:3 n:2`).

### Practice
1. What does `Factorial(25)` do with the `checked` version from Example 1?
   **Answer:** it throws `OverflowException`, because 21! is already larger than `long.MaxValue`.
2. Use `SqrtNewton` to get the square root of `0.01` rounded to 6 decimals.
   **Answer:** `Console.WriteLine($"{SqrtNewton(0.01):F6}");` prints `0.100000`.
3. Write `IsPowerOfTwoLoop(int n)` without bit operations (loop only).
   **Answer:**
   ```csharp
   static bool IsPowerOfTwoLoop(int n)
   {
       if (n < 1) return false;
       while (n % 2 == 0) n /= 2;
       return n == 1;
   }
   ```
<!-- examples:end -->
