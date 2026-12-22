<!-- part: Number & String Problems -->
# .NET String Problems & More — 100+ Practice Problems with Arrays & Recursion (Claude)
> From your notes · Coding · Claude · updated 2 Aug 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> 100+ extra C# problems led by strings (the most asked topic), then arrays and numbers, recursion and backtracking, bit manipulation and practical tasks.

```mermaid
flowchart LR
    A["Coding practice"] --> B["1 Strings"]
    A --> C["2 Arrays and numbers"]
    A --> D["3 Recursion and backtracking"]
    A --> E["4 Bit manipulation"]
    A --> F["5 Practical tasks"]
    B --> B1["Checks"]
    B --> B2["Reverse and palindrome"]
    B --> B3["Substring and pattern"]
    B --> B4["Transform and encode"]
    B --> B5["Advanced algorithms"]
```

### Key points
- **Palindrome** - two pointers from both ends, O(n).
- **Frequency map** - Dictionary<char,int> solves anagram and duplicate problems.
- **Sliding window** - longest substring without repeats in O(n).
- **StringBuilder** - use it for repeated concatenation.
- **Backtracking** - choose, recurse, undo; permutations and subsets.
- **Bit tricks** - n & (n - 1) clears the lowest set bit; x ^ x = 0.
- **Power of two** - n > 0 && (n & (n - 1)) == 0.
- **Complexity** - state time and space after every solution.

### Quick example
```csharp
static bool IsPalindrome(string s)
{
    int i = 0, j = s.Length - 1;
    while (i < j)
        if (s[i++] != s[j--]) return false;
    return true;
}
Console.WriteLine(IsPalindrome("level"));  // True
Console.WriteLine(IsPalindrome("hello"));  // False
```

> [!TIP]
> Clarify case sensitivity, spaces and empty input before coding a string problem; those edge cases are where candidates lose points.
<!-- visual:end -->

## .NET Coding Interview Practice — String Problems & Beyond (100+ More Problems)

A dedicated extra practice set focused heavily on **strings** (the #1 most-asked coding topic in interviews), plus arrays, recursion/backtracking, and bit manipulation — all new problems, not duplicating your earlier massive coding bank.

---

# .NET String Problems & More — 100+ Practice Problems with Arrays & Recursion (Claude)

## 1.1 Basic String Checks

```csharp
// 1. Check if a string is empty or whitespace only
bool isBlank = string.IsNullOrWhiteSpace(input);

// 2. Check if a string contains only digits
static bool IsAllDigits(string s) => s.All(char.IsDigit);

// 3. Check if a string contains only letters
static bool IsAllLetters(string s) => s.All(char.IsLetter);

// 4. Check if a string is a valid alphanumeric identifier (starts with letter, rest alphanumeric)
static bool IsValidIdentifier(string s) =>
    s.Length > 0 && char.IsLetter(s[0]) && s.Skip(1).All(c => char.IsLetterOrDigit(c));

// 5. Count uppercase and lowercase letters separately
static (int upper, int lower) CountCase(string s) =>
    (s.Count(char.IsUpper), s.Count(char.IsLower));
```

## 1.2 Reversal & Palindrome Variations

```csharp
// 6. Reverse a string using recursion (no loops)
static string ReverseRecursive(string s) =>
    s.Length <= 1 ? s : ReverseRecursive(s.Substring(1)) + s[0];

// 7. Reverse only the vowels in a string, keep other characters in place
static string ReverseVowelsOnly(string s)
{
    var chars = s.ToCharArray();
    var vowels = "aeiouAEIOU";
    int left = 0, right = chars.Length - 1;
    while (left < right)
    {
        if (!vowels.Contains(chars[left])) { left++; continue; }
        if (!vowels.Contains(chars[right])) { right--; continue; }
        (chars[left], chars[right]) = (chars[right], chars[left]);
        left++; right--;
    }
    return new string(chars);
}

// 8. Check palindrome ignoring non-alphanumeric characters and case
static bool IsPalindromeIgnoreSpecialChars(string s)
{
    var cleaned = new string(s.Where(char.IsLetterOrDigit).ToArray()).ToLower();
    return cleaned.SequenceEqual(cleaned.Reverse());
}

// 9. Find the longest palindromic substring (expand-around-center approach)
static string LongestPalindrome(string s)
{
    if (string.IsNullOrEmpty(s)) return "";
    int start = 0, maxLen = 1;
    for (int i = 0; i < s.Length; i++)
    {
        int len1 = ExpandAroundCenter(s, i, i);       // odd length
        int len2 = ExpandAroundCenter(s, i, i + 1);   // even length
        int len = Math.Max(len1, len2);
        if (len > maxLen) { maxLen = len; start = i - (len - 1) / 2; }
    }
    return s.Substring(start, maxLen);
}
static int ExpandAroundCenter(string s, int left, int right)
{
    while (left >= 0 && right < s.Length && s[left] == s[right]) { left--; right++; }
    return right - left - 1;
}

// 10. Check if a string can be rearranged into a palindrome (at most 1 odd-count character)
static bool CanFormPalindrome(string s) =>
    s.GroupBy(c => c).Count(g => g.Count() % 2 != 0) <= 1;

// 11. Minimum insertions to make a string a palindrome (via longest palindromic subsequence)
static int MinInsertionsForPalindrome(string s)
{
    int n = s.Length;
    var dp = new int[n, n];
    for (int len = 2; len <= n; len++)
        for (int i = 0; i <= n - len; i++)
        {
            int j = i + len - 1;
            dp[i, j] = s[i] == s[j] ? dp[i + 1, j - 1] : 1 + Math.Min(dp[i + 1, j], dp[i, j - 1]);
        }
    return dp[0, n - 1];
}
```

## 1.3 Substring & Pattern Problems

```csharp
// 12. Longest substring without repeating characters (sliding window)
static int LongestUniqueSubstring(string s)
{
    var seen = new Dictionary<char, int>();
    int maxLen = 0, start = 0;
    for (int i = 0; i < s.Length; i++)
    {
        if (seen.ContainsKey(s[i]) && seen[s[i]] >= start) start = seen[s[i]] + 1;
        seen[s[i]] = i;
        maxLen = Math.Max(maxLen, i - start + 1);
    }
    return maxLen;
}

// 13. Longest common prefix among an array of strings
static string LongestCommonPrefix(string[] strs)
{
    if (strs.Length == 0) return "";
    string prefix = strs[0];
    foreach (var s in strs.Skip(1))
    {
        while (!s.StartsWith(prefix)) prefix = prefix.Substring(0, prefix.Length - 1);
        if (prefix == "") return "";
    }
    return prefix;
}

// 14. Longest common subsequence between two strings (classic DP)
static int LongestCommonSubsequence(string a, string b)
{
    int[,] dp = new int[a.Length + 1, b.Length + 1];
    for (int i = 1; i <= a.Length; i++)
        for (int j = 1; j <= b.Length; j++)
            dp[i, j] = a[i - 1] == b[j - 1] ? dp[i - 1, j - 1] + 1 : Math.Max(dp[i - 1, j], dp[i, j - 1]);
    return dp[a.Length, b.Length];
}

// 15. Check if one string is a subsequence of another (not necessarily contiguous)
static bool IsSubsequence(string sub, string full)
{
    int i = 0;
    foreach (char c in full)
    {
        if (i < sub.Length && sub[i] == c) i++;
    }
    return i == sub.Length;
}

// 16. Find all indices where a substring occurs (including overlaps)
static List<int> FindAllOccurrences(string text, string pattern)
{
    var indices = new List<int>();
    int index = 0;
    while ((index = text.IndexOf(pattern, index)) != -1)
    {
        indices.Add(index);
        index++;   // move by 1 to catch overlapping matches
    }
    return indices;
}

// 17. Naive pattern matching implementation (understand what IndexOf does internally)
static int NaiveSearch(string text, string pattern)
{
    for (int i = 0; i <= text.Length - pattern.Length; i++)
    {
        int j = 0;
        while (j < pattern.Length && text[i + j] == pattern[j]) j++;
        if (j == pattern.Length) return i;
    }
    return -1;
}

// 18. Minimum window substring containing all characters of another string
static string MinWindowSubstring(string s, string t)
{
    if (string.IsNullOrEmpty(s) || string.IsNullOrEmpty(t)) return "";
    var need = t.GroupBy(c => c).ToDictionary(g => g.Key, g => g.Count());
    var window = new Dictionary<char, int>();
    int have = 0, needCount = need.Count;
    int left = 0, resLen = int.MaxValue, resStart = 0;

    for (int right = 0; right < s.Length; right++)
    {
        char c = s[right];
        window[c] = window.GetValueOrDefault(c) + 1;
        if (need.ContainsKey(c) && window[c] == need[c]) have++;

        while (have == needCount)
        {
            if (right - left + 1 < resLen) { resLen = right - left + 1; resStart = left; }
            char leftChar = s[left];
            window[leftChar]--;
            if (need.ContainsKey(leftChar) && window[leftChar] < need[leftChar]) have--;
            left++;
        }
    }
    return resLen == int.MaxValue ? "" : s.Substring(resStart, resLen);
}

// 19. Group anagrams together from a list of words
static List<List<string>> GroupAnagrams(string[] words) =>
    words.GroupBy(w => new string(w.OrderBy(c => c).ToArray()))
         .Select(g => g.ToList())
         .ToList();

// 20. Find the first unique substring of length K
static string FirstUniqueSubstring(string s, int k)
{
    var seen = new HashSet<string>();
    var duplicates = new HashSet<string>();
    for (int i = 0; i <= s.Length - k; i++)
    {
        var sub = s.Substring(i, k);
        if (!seen.Add(sub)) duplicates.Add(sub);
    }
    for (int i = 0; i <= s.Length - k; i++)
    {
        var sub = s.Substring(i, k);
        if (!duplicates.Contains(sub)) return sub;
    }
    return "";
}
```

## 1.4 String Transformation & Encoding

```csharp
// 21. Run-length encode a string (aaabbc -> a3b2c1)
static string RunLengthEncode(string s)
{
    var sb = new StringBuilder();
    int i = 0;
    while (i < s.Length)
    {
        char current = s[i];
        int count = 0;
        while (i < s.Length && s[i] == current) { count++; i++; }
        sb.Append(current).Append(count);
    }
    return sb.ToString();
}

// 22. Decode a run-length encoded string (a3b2c1 -> aaabbc)
static string RunLengthDecode(string s)
{
    var sb = new StringBuilder();
    int i = 0;
    while (i < s.Length)
    {
        char c = s[i++];
        int start = i;
        while (i < s.Length && char.IsDigit(s[i])) i++;
        int count = int.Parse(s.Substring(start, i - start));
        sb.Append(c, count);
    }
    return sb.ToString();
}

// 23. Convert a string to Caesar cipher encoding
static string CaesarEncode(string s, int shift) =>
    new string(s.Select(c => char.IsLetter(c)
        ? (char)((c - (char.IsUpper(c) ? 'A' : 'a') + shift) % 26 + (char.IsUpper(c) ? 'A' : 'a'))
        : c).ToArray());

// 24. Convert Roman numeral to integer
static int RomanToInt(string s)
{
    var values = new Dictionary<char, int> { {'I',1}, {'V',5}, {'X',10}, {'L',50}, {'C',100}, {'D',500}, {'M',1000} };
    int total = 0;
    for (int i = 0; i < s.Length; i++)
    {
        int current = values[s[i]];
        int next = i + 1 < s.Length ? values[s[i + 1]] : 0;
        total += current < next ? -current : current;
    }
    return total;
}

// 25. Convert integer to Roman numeral
static string IntToRoman(int num)
{
    var values = new (int val, string sym)[] { (1000,"M"), (900,"CM"), (500,"D"), (400,"CD"), (100,"C"),
        (90,"XC"), (50,"L"), (40,"XL"), (10,"X"), (9,"IX"), (5,"V"), (4,"IV"), (1,"I") };
    var sb = new StringBuilder();
    foreach (var (val, sym) in values)
        while (num >= val) { sb.Append(sym); num -= val; }
    return sb.ToString();
}

// 26. URL-friendly slug generator ("Hello World! 2026" -> "hello-world-2026")
static string ToSlug(string input)
{
    var lower = input.ToLower();
    var cleaned = System.Text.RegularExpressions.Regex.Replace(lower, @"[^a-z0-9\s-]", "");
    var slug = System.Text.RegularExpressions.Regex.Replace(cleaned, @"\s+", "-").Trim('-');
    return slug;
}

// 27. Convert snake_case to camelCase
static string SnakeToCamel(string s) =>
    string.Concat(s.Split('_').Select((word, i) => i == 0 ? word : char.ToUpper(word[0]) + word.Substring(1)));

// 28. Convert camelCase to snake_case
static string CamelToSnake(string s) =>
    string.Concat(s.Select((c, i) => char.IsUpper(c) && i > 0 ? "_" + char.ToLower(c) : char.ToLower(c).ToString()));

// 29. Base64 encode/decode
string base64Encoded = Convert.ToBase64String(Encoding.UTF8.GetBytes("Hello World"));
string base64Decoded = Encoding.UTF8.GetString(Convert.FromBase64String(base64Encoded));

// 30. Word wrap text to a maximum line width
static List<string> WordWrap(string text, int maxWidth)
{
    var words = text.Split(' ');
    var lines = new List<string>();
    var currentLine = new StringBuilder();
    foreach (var word in words)
    {
        if (currentLine.Length + word.Length + 1 > maxWidth)
        {
            lines.Add(currentLine.ToString().Trim());
            currentLine.Clear();
        }
        currentLine.Append(word).Append(' ');
    }
    if (currentLine.Length > 0) lines.Add(currentLine.ToString().Trim());
    return lines;
}
```

## 1.5 Advanced String Algorithms

```csharp
// 31. Check if two strings are one edit distance apart (insert/delete/replace)
static bool IsOneEditDistance(string s, string t)
{
    if (Math.Abs(s.Length - t.Length) > 1) return false;
    if (s.Length > t.Length) (s, t) = (t, s);   // ensure s is shorter or equal
    for (int i = 0; i < s.Length; i++)
    {
        if (s[i] != t[i])
        {
            return s.Length == t.Length ? s.Substring(i + 1) == t.Substring(i + 1)   // replace
                                          : s.Substring(i) == t.Substring(i + 1);      // insert/delete
        }
    }
    return t.Length - s.Length == 1;   // all matched, only length differs by exactly 1 (append at end)
}

// 32. Full Levenshtein (edit) distance between two strings
static int EditDistance(string a, string b)
{
    var dp = new int[a.Length + 1, b.Length + 1];
    for (int i = 0; i <= a.Length; i++) dp[i, 0] = i;
    for (int j = 0; j <= b.Length; j++) dp[0, j] = j;
    for (int i = 1; i <= a.Length; i++)
        for (int j = 1; j <= b.Length; j++)
            dp[i, j] = a[i - 1] == b[j - 1]
                ? dp[i - 1, j - 1]
                : 1 + Math.Min(dp[i - 1, j - 1], Math.Min(dp[i - 1, j], dp[i, j - 1]));
    return dp[a.Length, b.Length];
}

// 33. Check if a string matches a wildcard pattern (? and *)
static bool IsWildcardMatch(string s, string p)
{
    int m = s.Length, n = p.Length;
    var dp = new bool[m + 1, n + 1];
    dp[0, 0] = true;
    for (int j = 1; j <= n; j++) if (p[j - 1] == '*') dp[0, j] = dp[0, j - 1];
    for (int i = 1; i <= m; i++)
        for (int j = 1; j <= n; j++)
            dp[i, j] = p[j - 1] == '*' ? dp[i - 1, j] || dp[i, j - 1]
                     : (p[j - 1] == '?' || p[j - 1] == s[i - 1]) && dp[i - 1, j - 1];
    return dp[m, n];
}

// 34. Implement strStr (find needle in haystack) without built-in IndexOf
static int StrStr(string haystack, string needle)
{
    if (needle.Length == 0) return 0;
    for (int i = 0; i <= haystack.Length - needle.Length; i++)
        if (haystack.Substring(i, needle.Length) == needle) return i;
    return -1;
}

// 35. Multiply two large numbers represented as strings (no overflow, no BigInteger)
static string MultiplyStrings(string num1, string num2)
{
    int[] result = new int[num1.Length + num2.Length];
    for (int i = num1.Length - 1; i >= 0; i--)
        for (int j = num2.Length - 1; j >= 0; j--)
        {
            int mul = (num1[i] - '0') * (num2[j] - '0');
            int sum = mul + result[i + j + 1];
            result[i + j + 1] = sum % 10;
            result[i + j] += sum / 10;
        }
    var sb = new StringBuilder();
    foreach (var n in result) if (!(sb.Length == 0 && n == 0)) sb.Append(n);
    return sb.Length == 0 ? "0" : sb.ToString();
}

// 36. Add two numbers represented as strings (big number addition)
static string AddStrings(string num1, string num2)
{
    var sb = new StringBuilder();
    int i = num1.Length - 1, j = num2.Length - 1, carry = 0;
    while (i >= 0 || j >= 0 || carry > 0)
    {
        int sum = carry;
        if (i >= 0) sum += num1[i--] - '0';
        if (j >= 0) sum += num2[j--] - '0';
        sb.Insert(0, sum % 10);
        carry = sum / 10;
    }
    return sb.ToString();
}
```

## 1.6 Practical / Business-Relevant String Tasks

```csharp
// 37. Validate an email address format
static bool IsValidEmail(string email) =>
    System.Text.RegularExpressions.Regex.IsMatch(email, @"^[^@\s]+@[^@\s]+\.[^@\s]+$");

// 38. Validate a phone number format (simple 10-digit check)
static bool IsValidPhoneNumber(string phone) =>
    System.Text.RegularExpressions.Regex.IsMatch(phone, @"^\d{10}$");

// 39. Extract all email addresses from a block of text
static List<string> ExtractEmails(string text) =>
    System.Text.RegularExpressions.Regex.Matches(text, @"[^@\s]+@[^@\s]+\.[^@\s]+")
        .Select(m => m.Value).ToList();

// 40. Mask a credit card number (show only last 4 digits)
static string MaskCreditCard(string cardNumber) =>
    new string('*', cardNumber.Length - 4) + cardNumber.Substring(cardNumber.Length - 4);

// 41. Truncate text with ellipsis at word boundary
static string TruncateAtWord(string text, int maxLength)
{
    if (text.Length <= maxLength) return text;
    var truncated = text.Substring(0, maxLength);
    int lastSpace = truncated.LastIndexOf(' ');
    return (lastSpace > 0 ? truncated.Substring(0, lastSpace) : truncated) + "...";
}

// 42. Parse a query string into a dictionary
static Dictionary<string, string> ParseQueryString(string query) =>
    query.TrimStart('?').Split('&')
        .Select(p => p.Split('='))
        .Where(p => p.Length == 2)
        .ToDictionary(p => Uri.UnescapeDataString(p[0]), p => Uri.UnescapeDataString(p[1]));

// 43. Check balanced HTML/XML tags (simplified, no attributes)
static bool AreTagsBalanced(string html)
{
    var stack = new Stack<string>();
    var matches = System.Text.RegularExpressions.Regex.Matches(html, @"<(/?)(\w+)>");
    foreach (System.Text.RegularExpressions.Match m in matches)
    {
        bool isClosing = m.Groups[1].Value == "/";
        string tag = m.Groups[2].Value;
        if (!isClosing) stack.Push(tag);
        else { if (stack.Count == 0 || stack.Pop() != tag) return false; }
    }
    return stack.Count == 0;
}

// 44. Generate initials from a full name ("John Michael Smith" -> "JMS")
static string GetInitials(string fullName) =>
    string.Concat(fullName.Split(' ', StringSplitOptions.RemoveEmptyEntries).Select(w => char.ToUpper(w[0])));

// 45. Word frequency ranking - top N most common words in a paragraph
static List<(string word, int count)> TopNWords(string text, int n) =>
    System.Text.RegularExpressions.Regex.Matches(text.ToLower(), @"[a-z]+")
        .Select(m => m.Value)
        .GroupBy(w => w)
        .OrderByDescending(g => g.Count())
        .Take(n)
        .Select(g => (g.Key, g.Count()))
        .ToList();
```

---

# .NET String Problems & More — 100+ Practice Problems with Arrays & Recursion (Claude)

```csharp
// 46. Find the missing number in a sequence 1..N
static int FindMissingNumber(int[] nums, int n) => (n * (n + 1) / 2) - nums.Sum();

// 47. Move all zeros to the end while preserving order of non-zero elements
static void MoveZeroesToEnd(int[] nums)
{
    int insertPos = 0;
    foreach (var n in nums) if (n != 0) nums[insertPos++] = n;
    while (insertPos < nums.Length) nums[insertPos++] = 0;
}

// 48. Find all pairs in an array that sum to a target (return all pairs, not just one)
static List<(int, int)> FindAllPairs(int[] nums, int target)
{
    var seen = new HashSet<int>();
    var result = new List<(int, int)>();
    foreach (var n in nums)
    {
        if (seen.Contains(target - n)) result.Add((target - n, n));
        seen.Add(n);
    }
    return result;
}

// 49. Find the majority element (appears more than n/2 times) - Boyer-Moore Voting
static int MajorityElement(int[] nums)
{
    int count = 0, candidate = 0;
    foreach (var n in nums)
    {
        if (count == 0) candidate = n;
        count += (n == candidate) ? 1 : -1;
    }
    return candidate;
}

// 50. Find the intersection of two arrays (common elements, unique)
static int[] Intersection(int[] a, int[] b) => a.Intersect(b).ToArray();

// 51. Merge two sorted arrays into one sorted array
static int[] MergeSortedArrays(int[] a, int[] b)
{
    var result = new int[a.Length + b.Length];
    int i = 0, j = 0, k = 0;
    while (i < a.Length && j < b.Length) result[k++] = a[i] <= b[j] ? a[i++] : b[j++];
    while (i < a.Length) result[k++] = a[i++];
    while (j < b.Length) result[k++] = b[j++];
    return result;
}

// 52. Find the equilibrium index (sum of left elements == sum of right elements)
static int FindEquilibriumIndex(int[] nums)
{
    int totalSum = nums.Sum(), leftSum = 0;
    for (int i = 0; i < nums.Length; i++)
    {
        totalSum -= nums[i];
        if (leftSum == totalSum) return i;
        leftSum += nums[i];
    }
    return -1;
}

// 53. Product of array except self (no division allowed)
static int[] ProductExceptSelf(int[] nums)
{
    int n = nums.Length;
    var result = new int[n];
    result[0] = 1;
    for (int i = 1; i < n; i++) result[i] = result[i - 1] * nums[i - 1];
    int rightProduct = 1;
    for (int i = n - 1; i >= 0; i--) { result[i] *= rightProduct; rightProduct *= nums[i]; }
    return result;
}

// 54. Find all triplets that sum to zero (3Sum problem)
static List<List<int>> ThreeSum(int[] nums)
{
    Array.Sort(nums);
    var result = new List<List<int>>();
    for (int i = 0; i < nums.Length - 2; i++)
    {
        if (i > 0 && nums[i] == nums[i - 1]) continue;   // skip duplicates
        int left = i + 1, right = nums.Length - 1;
        while (left < right)
        {
            int sum = nums[i] + nums[left] + nums[right];
            if (sum == 0)
            {
                result.Add(new List<int> { nums[i], nums[left], nums[right] });
                while (left < right && nums[left] == nums[left + 1]) left++;
                while (left < right && nums[right] == nums[right - 1]) right--;
                left++; right--;
            }
            else if (sum < 0) left++;
            else right--;
        }
    }
    return result;
}

// 55. Trapping rain water problem (classic two-pointer)
static int TrapRainWater(int[] height)
{
    int left = 0, right = height.Length - 1, leftMax = 0, rightMax = 0, total = 0;
    while (left < right)
    {
        if (height[left] < height[right])
        {
            leftMax = Math.Max(leftMax, height[left]);
            total += leftMax - height[left];
            left++;
        }
        else
        {
            rightMax = Math.Max(rightMax, height[right]);
            total += rightMax - height[right];
            right--;
        }
    }
    return total;
}

// 56. Rotate a matrix 90 degrees clockwise in place
static void RotateMatrix(int[,] matrix)
{
    int n = matrix.GetLength(0);
    for (int i = 0; i < n; i++)
        for (int j = i + 1; j < n; j++)
            (matrix[i, j], matrix[j, i]) = (matrix[j, i], matrix[i, j]);   // transpose
    for (int i = 0; i < n; i++)
        for (int j = 0; j < n / 2; j++)
            (matrix[i, j], matrix[i, n - 1 - j]) = (matrix[i, n - 1 - j], matrix[i, j]);   // reverse each row
}

// 57. Spiral order traversal of a matrix
static List<int> SpiralOrder(int[,] matrix)
{
    var result = new List<int>();
    int top = 0, bottom = matrix.GetLength(0) - 1, left = 0, right = matrix.GetLength(1) - 1;
    while (top <= bottom && left <= right)
    {
        for (int j = left; j <= right; j++) result.Add(matrix[top, j]);
        top++;
        for (int i = top; i <= bottom; i++) result.Add(matrix[i, right]);
        right--;
        if (top <= bottom) { for (int j = right; j >= left; j--) result.Add(matrix[bottom, j]); bottom--; }
        if (left <= right) { for (int i = bottom; i >= top; i--) result.Add(matrix[i, left]); left++; }
    }
    return result;
}

// 58. Find the smallest positive integer missing from an unsorted array
static int FirstMissingPositive(int[] nums)
{
    var set = new HashSet<int>(nums);
    int i = 1;
    while (set.Contains(i)) i++;
    return i;
}

// 59. Kth largest element in an array (without full sort, using a min-heap via PriorityQueue)
static int FindKthLargest(int[] nums, int k)
{
    var pq = new PriorityQueue<int, int>();
    foreach (var n in nums)
    {
        pq.Enqueue(n, n);
        if (pq.Count > k) pq.Dequeue();
    }
    return pq.Peek();
}

// 60. Check if an array can be partitioned into two subsets with equal sum
static bool CanPartitionEqualSubsets(int[] nums)
{
    int sum = nums.Sum();
    if (sum % 2 != 0) return false;
    int target = sum / 2;
    var dp = new bool[target + 1];
    dp[0] = true;
    foreach (var n in nums)
        for (int j = target; j >= n; j--)
            dp[j] = dp[j] || dp[j - n];
    return dp[target];
}

// 61. Maximum profit from stock prices (buy once, sell once)
static int MaxProfit(int[] prices)
{
    int minPrice = int.MaxValue, maxProfit = 0;
    foreach (var price in prices)
    {
        minPrice = Math.Min(minPrice, price);
        maxProfit = Math.Max(maxProfit, price - minPrice);
    }
    return maxProfit;
}

// 62. Maximum profit allowing multiple buy/sell transactions
static int MaxProfitMultipleTransactions(int[] prices)
{
    int profit = 0;
    for (int i = 1; i < prices.Length; i++)
        if (prices[i] > prices[i - 1]) profit += prices[i] - prices[i - 1];
    return profit;
}

// 63. Find duplicate number in an array containing n+1 integers from 1 to n (Floyd's cycle detection)
static int FindDuplicate(int[] nums)
{
    int slow = nums[0], fast = nums[0];
    do { slow = nums[slow]; fast = nums[nums[fast]]; } while (slow != fast);
    slow = nums[0];
    while (slow != fast) { slow = nums[slow]; fast = nums[fast]; }
    return slow;
}

// 64. Merge overlapping intervals
static List<int[]> MergeIntervals(int[][] intervals)
{
    var sorted = intervals.OrderBy(i => i[0]).ToArray();
    var result = new List<int[]>();
    foreach (var interval in sorted)
    {
        if (result.Count == 0 || result[^1][1] < interval[0]) result.Add(interval);
        else result[^1][1] = Math.Max(result[^1][1], interval[1]);
    }
    return result;
}

// 65. Find the longest consecutive sequence in an unsorted array
static int LongestConsecutiveSequence(int[] nums)
{
    var set = new HashSet<int>(nums);
    int longest = 0;
    foreach (var n in set)
    {
        if (!set.Contains(n - 1))   // only start counting from sequence beginnings
        {
            int length = 1;
            while (set.Contains(n + length)) length++;
            longest = Math.Max(longest, length);
        }
    }
    return longest;
}

// 66. Two Sum II - input array is sorted (optimized two-pointer, O(n) not O(n log n))
static int[] TwoSumSorted(int[] nums, int target)
{
    int left = 0, right = nums.Length - 1;
    while (left < right)
    {
        int sum = nums[left] + nums[right];
        if (sum == target) return new[] { left + 1, right + 1 };   // 1-indexed, common convention
        else if (sum < target) left++;
        else right--;
    }
    return Array.Empty<int>();
}

// 67. Find the peak element in an array (binary search approach, O(log n))
static int FindPeakElement(int[] nums)
{
    int left = 0, right = nums.Length - 1;
    while (left < right)
    {
        int mid = left + (right - left) / 2;
        if (nums[mid] > nums[mid + 1]) right = mid;
        else left = mid + 1;
    }
    return left;
}

// 68. Search in a rotated sorted array
static int SearchRotated(int[] nums, int target)
{
    int left = 0, right = nums.Length - 1;
    while (left <= right)
    {
        int mid = left + (right - left) / 2;
        if (nums[mid] == target) return mid;
        if (nums[left] <= nums[mid])   // left half is sorted
        {
            if (target >= nums[left] && target < nums[mid]) right = mid - 1;
            else left = mid + 1;
        }
        else   // right half is sorted
        {
            if (target > nums[mid] && target <= nums[right]) left = mid + 1;
            else right = mid - 1;
        }
    }
    return -1;
}

// 69. Sliding window maximum (max in every window of size K)
static int[] SlidingWindowMax(int[] nums, int k)
{
    var deque = new LinkedList<int>();   // stores indices
    var result = new List<int>();
    for (int i = 0; i < nums.Length; i++)
    {
        while (deque.Count > 0 && deque.First.Value <= i - k) deque.RemoveFirst();
        while (deque.Count > 0 && nums[deque.Last.Value] < nums[i]) deque.RemoveLast();
        deque.AddLast(i);
        if (i >= k - 1) result.Add(nums[deque.First.Value]);
    }
    return result.ToArray();
}

// 70. Matrix multiplication
static int[,] MultiplyMatrices(int[,] a, int[,] b)
{
    int rowsA = a.GetLength(0), colsA = a.GetLength(1), colsB = b.GetLength(1);
    var result = new int[rowsA, colsB];
    for (int i = 0; i < rowsA; i++)
        for (int j = 0; j < colsB; j++)
            for (int k = 0; k < colsA; k++)
                result[i, j] += a[i, k] * b[k, j];
    return result;
}
```

---

# .NET String Problems & More — 100+ Practice Problems with Arrays & Recursion (Claude)

```csharp
// 71. Generate all subsets of a set (power set)
static List<List<int>> GenerateSubsets(int[] nums)
{
    var result = new List<List<int>> { new List<int>() };
    foreach (var n in nums)
    {
        int count = result.Count;
        for (int i = 0; i < count; i++)
        {
            var newSubset = new List<int>(result[i]) { n };
            result.Add(newSubset);
        }
    }
    return result;
}

// 72. Generate all valid combinations of balanced parentheses for n pairs
static List<string> GenerateParentheses(int n)
{
    var result = new List<string>();
    Backtrack("", 0, 0, n, result);
    return result;
}
static void Backtrack(string current, int open, int close, int max, List<string> result)
{
    if (current.Length == max * 2) { result.Add(current); return; }
    if (open < max) Backtrack(current + "(", open + 1, close, max, result);
    if (close < open) Backtrack(current + ")", open, close + 1, max, result);
}

// 73. N-Queens problem - count solutions for n x n board
static int CountNQueensSolutions(int n)
{
    return Solve(new int[n], 0, n);
}
static int Solve(int[] positions, int row, int n)
{
    if (row == n) return 1;
    int count = 0;
    for (int col = 0; col < n; col++)
    {
        if (IsSafe(positions, row, col)) { positions[row] = col; count += Solve(positions, row + 1, n); }
    }
    return count;
}
static bool IsSafe(int[] positions, int row, int col)
{
    for (int i = 0; i < row; i++)
        if (positions[i] == col || Math.Abs(positions[i] - col) == row - i) return false;
    return true;
}

// 74. Solve a Sudoku board (backtracking)
static bool SolveSudoku(int[,] board)
{
    for (int row = 0; row < 9; row++)
        for (int col = 0; col < 9; col++)
            if (board[row, col] == 0)
            {
                for (int num = 1; num <= 9; num++)
                {
                    if (IsValidSudokuMove(board, row, col, num))
                    {
                        board[row, col] = num;
                        if (SolveSudoku(board)) return true;
                        board[row, col] = 0;   // backtrack
                    }
                }
                return false;
            }
    return true;
}
static bool IsValidSudokuMove(int[,] board, int row, int col, int num)
{
    for (int i = 0; i < 9; i++)
        if (board[row, i] == num || board[i, col] == num) return false;
    int boxRow = row - row % 3, boxCol = col - col % 3;
    for (int i = 0; i < 3; i++)
        for (int j = 0; j < 3; j++)
            if (board[boxRow + i, boxCol + j] == num) return false;
    return true;
}

// 75. Word search in a 2D grid (backtracking with visited tracking)
static bool WordExists(char[,] board, string word)
{
    int rows = board.GetLength(0), cols = board.GetLength(1);
    for (int i = 0; i < rows; i++)
        for (int j = 0; j < cols; j++)
            if (Dfs(board, word, i, j, 0)) return true;
    return false;
}
static bool Dfs(char[,] board, string word, int row, int col, int index)
{
    if (index == word.Length) return true;
    if (row < 0 || col < 0 || row >= board.GetLength(0) || col >= board.GetLength(1) || board[row, col] != word[index]) return false;
    char temp = board[row, col];
    board[row, col] = '#';   // mark visited
    bool found = Dfs(board, word, row + 1, col, index + 1) || Dfs(board, word, row - 1, col, index + 1)
              || Dfs(board, word, row, col + 1, index + 1) || Dfs(board, word, row, col - 1, index + 1);
    board[row, col] = temp;   // backtrack
    return found;
}

// 76. Recursive binary search
static int BinarySearchRecursive(int[] arr, int target, int left, int right)
{
    if (left > right) return -1;
    int mid = left + (right - left) / 2;
    if (arr[mid] == target) return mid;
    return arr[mid] < target
        ? BinarySearchRecursive(arr, target, mid + 1, right)
        : BinarySearchRecursive(arr, target, left, mid - 1);
}

// 77. Recursive Tower of Hanoi (print moves)
static void TowerOfHanoi(int n, char from, char to, char aux)
{
    if (n == 0) return;
    TowerOfHanoi(n - 1, from, aux, to);
    Console.WriteLine($"Move disk {n} from {from} to {to}");
    TowerOfHanoi(n - 1, aux, to, from);
}

// 78. Generate all permutations of an array
static List<List<int>> Permutations(int[] nums)
{
    var result = new List<List<int>>();
    PermuteHelper(nums.ToList(), 0, result);
    return result;
}
static void PermuteHelper(List<int> nums, int start, List<List<int>> result)
{
    if (start == nums.Count) { result.Add(new List<int>(nums)); return; }
    for (int i = start; i < nums.Count; i++)
    {
        (nums[start], nums[i]) = (nums[i], nums[start]);
        PermuteHelper(nums, start + 1, result);
        (nums[start], nums[i]) = (nums[i], nums[start]);   // backtrack
    }
}

// 79. Combination Sum - find all combinations that sum to target (numbers reusable)
static List<List<int>> CombinationSum(int[] candidates, int target)
{
    var result = new List<List<int>>();
    CombSumHelper(candidates, target, 0, new List<int>(), result);
    return result;
}
static void CombSumHelper(int[] candidates, int remaining, int start, List<int> current, List<List<int>> result)
{
    if (remaining == 0) { result.Add(new List<int>(current)); return; }
    if (remaining < 0) return;
    for (int i = start; i < candidates.Length; i++)
    {
        current.Add(candidates[i]);
        CombSumHelper(candidates, remaining - candidates[i], i, current, result);   // 'i' not 'i+1' - reuse allowed
        current.RemoveAt(current.Count - 1);
    }
}

// 80. Recursive flatten of a nested list structure
static List<int> FlattenNested(List<object> nested)
{
    var result = new List<int>();
    foreach (var item in nested)
    {
        if (item is int i) result.Add(i);
        else if (item is List<object> list) result.AddRange(FlattenNested(list));
    }
    return result;
}

// 81. Recursive deep clone of a tree structure
public class TreeNode { public int Value; public List<TreeNode> Children = new(); }
static TreeNode DeepCloneTree(TreeNode node)
{
    if (node == null) return null;
    var clone = new TreeNode { Value = node.Value };
    foreach (var child in node.Children) clone.Children.Add(DeepCloneTree(child));
    return clone;
}

// 82. Count all paths in a grid from top-left to bottom-right (recursive with memoization)
static int CountPaths(int rows, int cols)
{
    var memo = new Dictionary<(int, int), int>();
    return Helper(rows - 1, cols - 1, memo);
}
static int Helper(int row, int col, Dictionary<(int, int), int> memo)
{
    if (row == 0 || col == 0) return 1;
    if (memo.TryGetValue((row, col), out var cached)) return cached;
    int result = Helper(row - 1, col, memo) + Helper(row, col - 1, memo);
    memo[(row, col)] = result;
    return result;
}

// 83. Recursive quicksort with a lambda-based comparator
static void QuickSortGeneric<T>(T[] arr, int low, int high, Comparison<T> comparer)
{
    if (low < high)
    {
        var pivot = arr[high];
        int i = low - 1;
        for (int j = low; j < high; j++)
            if (comparer(arr[j], pivot) < 0) { i++; (arr[i], arr[j]) = (arr[j], arr[i]); }
        (arr[i + 1], arr[high]) = (arr[high], arr[i + 1]);
        QuickSortGeneric(arr, low, i, comparer);
        QuickSortGeneric(arr, i + 2, high, comparer);
    }
}

// 84. Recursive power function (fast exponentiation, O(log n))
static double Power(double x, int n)
{
    if (n == 0) return 1;
    if (n < 0) return 1 / Power(x, -n);
    double half = Power(x, n / 2);
    return n % 2 == 0 ? half * half : half * half * x;
}

// 85. Recursive JSON-like nested dictionary depth calculator
static int MaxDepth(Dictionary<string, object> obj)
{
    if (obj == null || obj.Count == 0) return 1;
    return 1 + obj.Values.OfType<Dictionary<string, object>>().Select(MaxDepth).DefaultIfEmpty(0).Max();
}
```

---

# .NET String Problems & More — 100+ Practice Problems with Arrays & Recursion (Claude)

```csharp
// 86. Check if a number is a power of two
static bool IsPowerOfTwo(int n) => n > 0 && (n & (n - 1)) == 0;

// 87. Count the number of set bits (1s) in an integer
static int CountSetBits(int n)
{
    int count = 0;
    while (n != 0) { count += n & 1; n >>= 1; }
    return count;
}
// Alternative using built-in (.NET Core 3+): System.Numerics.BitOperations.PopCount((uint)n)

// 88. Find the single non-repeating number in an array where every other number appears twice
static int SingleNumber(int[] nums) => nums.Aggregate(0, (acc, n) => acc ^ n);   // XOR cancels out pairs

// 89. Swap two numbers using XOR (no temp variable)
static void SwapUsingXor(ref int a, ref int b)
{
    if (a == b) return;   // guard against same-variable aliasing bug
    a ^= b; b ^= a; a ^= b;
}

// 90. Check if the Nth bit is set
static bool IsBitSet(int num, int n) => (num & (1 << n)) != 0;

// 91. Set, clear, and toggle a specific bit
static int SetBit(int num, int n) => num | (1 << n);
static int ClearBit(int num, int n) => num & ~(1 << n);
static int ToggleBit(int num, int n) => num ^ (1 << n);

// 92. Count bits to flip to convert one number to another (Hamming distance)
static int HammingDistance(int x, int y) => CountSetBits(x ^ y);

// 93. Find the two numbers that appear once when every other number appears twice
static (int, int) TwoSingleNumbers(int[] nums)
{
    int xorAll = nums.Aggregate(0, (acc, n) => acc ^ n);
    int diffBit = xorAll & (-xorAll);   // rightmost set bit
    int num1 = 0, num2 = 0;
    foreach (var n in nums)
    {
        if ((n & diffBit) != 0) num1 ^= n;
        else num2 ^= n;
    }
    return (num1, num2);
}

// 94. Reverse the bits of a 32-bit integer
static uint ReverseBits(uint n)
{
    uint result = 0;
    for (int i = 0; i < 32; i++)
    {
        result = (result << 1) | (n & 1);
        n >>= 1;
    }
    return result;
}

// 95. Add two numbers without using the + operator (bit manipulation)
static int AddWithoutPlus(int a, int b)
{
    while (b != 0)
    {
        int carry = a & b;
        a = a ^ b;
        b = carry << 1;
    }
    return a;
}
```

---

# .NET String Problems & More — 100+ Practice Problems with Arrays & Recursion (Claude)

```csharp
// 96. Validate a Sudoku board (not solve, just check current state is valid)
static bool IsValidSudoku(char[,] board)
{
    var rows = new HashSet<char>[9];
    var cols = new HashSet<char>[9];
    var boxes = new HashSet<char>[9];
    for (int i = 0; i < 9; i++) { rows[i] = new(); cols[i] = new(); boxes[i] = new(); }

    for (int r = 0; r < 9; r++)
        for (int c = 0; c < 9; c++)
        {
            char val = board[r, c];
            if (val == '.') continue;
            int boxIndex = (r / 3) * 3 + (c / 3);
            if (!rows[r].Add(val) || !cols[c].Add(val) || !boxes[boxIndex].Add(val)) return false;
        }
    return true;
}

// 97. Implement a simple calculator that evaluates a basic expression string (+, -, *, /)
static int EvaluateExpression(string expression)
{
    var tokens = System.Text.RegularExpressions.Regex.Matches(expression, @"\d+|[+\-*/]")
        .Select(m => m.Value).ToList();
    var stack = new Stack<int>();
    string op = "+";
    for (int i = 0; i < tokens.Count; i++)
    {
        if (int.TryParse(tokens[i], out int num))
        {
            if (op == "+") stack.Push(num);
            else if (op == "-") stack.Push(-num);
            else if (op == "*") stack.Push(stack.Pop() * num);
            else if (op == "/") stack.Push(stack.Pop() / num);
        }
        else op = tokens[i];
    }
    return stack.Sum();
}

// 98. Implement your own simple Queue using two Stacks
public class QueueUsingStacks<T>
{
    private Stack<T> _inStack = new();
    private Stack<T> _outStack = new();
    public void Enqueue(T item) => _inStack.Push(item);
    public T Dequeue()
    {
        if (_outStack.Count == 0)
            while (_inStack.Count > 0) _outStack.Push(_inStack.Pop());
        return _outStack.Pop();
    }
}

// 99. Detect if a linked list has a cycle and find where it begins
public class ListNode { public int Val; public ListNode Next; }
static ListNode DetectCycleStart(ListNode head)
{
    var slow = head; var fast = head;
    while (fast != null && fast.Next != null)
    {
        slow = slow.Next; fast = fast.Next.Next;
        if (slow == fast)
        {
            var ptr = head;
            while (ptr != slow) { ptr = ptr.Next; slow = slow.Next; }
            return ptr;   // this is the node where the cycle begins
        }
    }
    return null;
}

// 100. Implement a basic LRU-style text autocomplete suggester (Trie-based prefix search)
public class TrieNode { public Dictionary<char, TrieNode> Children = new(); public bool IsEndOfWord; }
public class Trie
{
    private TrieNode _root = new();
    public void Insert(string word)
    {
        var node = _root;
        foreach (char c in word)
        {
            if (!node.Children.ContainsKey(c)) node.Children[c] = new TrieNode();
            node = node.Children[c];
        }
        node.IsEndOfWord = true;
    }
    public bool StartsWith(string prefix)
    {
        var node = _root;
        foreach (char c in prefix)
        {
            if (!node.Children.ContainsKey(c)) return false;
            node = node.Children[c];
        }
        return true;
    }
}
```

---

## Quick Index — Which Problem Type Gets Asked Most

| Frequency in real interviews | Problem type |
|---|---|
| Very High | Palindrome variants, anagrams, Two Sum family, sliding window substring |
| Very High | Reverse linked list, detect cycle, valid parentheses |
| High | Longest common subsequence/prefix, string-to-number conversions |
| High | Merge intervals, product except self, majority element |
| Medium | N-Queens, Sudoku solver, word search (backtracking) |
| Medium | Bit manipulation (single number, power of two, XOR swap) |
| Asked at senior level | Trapping rain water, sliding window maximum, trie-based autocomplete |

---

## Final Tips

1. **String and array problems dominate** entry-to-mid-level interviews — know Parts 1 and 2 cold before anything else here.
2. For any sliding-window problem, **narrate the window's left/right pointer movement out loud** — interviewers are checking your mental model, not just the final code.
3. Backtracking problems (Part 3) all follow the same skeleton: **choose → explore → un-choose**. Once you see that pattern, N-Queens, Sudoku, and Combination Sum all look like the same problem with different constraints.
4. Bit manipulation tricks (Part 4) are asked less often but are a strong differentiator — knowing XOR-cancels-pairs (#88) or power-of-two-check (#86) cold signals stronger CS fundamentals than most candidates show.

<!-- examples:start -->
## More examples & practice

The note gives solutions but no runs, no traces and no tests. These examples show how to trace a tricky solution, how to remove allocations, how the choose-explore-un-choose skeleton handles duplicates, how the bit tricks look in binary, and how to test string code properly.

### Example 1 — Trace the sliding window (#12) and see why `>= start` matters
Problem 12 contains the check `seen[s[i]] >= start`. Many people leave it out. A trace on `"abba"` shows the difference. This version prints the window at each step.
```csharp
static int LongestUniqueTrace(string s, bool withStartCheck)
{
    var seen = new Dictionary<char, int>();
    int maxLen = 0, start = 0;
    for (int i = 0; i < s.Length; i++)
    {
        if (seen.TryGetValue(s[i], out int last) && (!withStartCheck || last >= start))
            start = last + 1;
        seen[s[i]] = i;
        int len = i - start + 1;
        maxLen = Math.Max(maxLen, len);
        Console.WriteLine($"i={i} char={s[i]} start={start} window=\"{s.Substring(start, len)}\" max={maxLen}");
    }
    return maxLen;
}

Console.WriteLine("With the check:");
Console.WriteLine("Result: " + LongestUniqueTrace("abba", withStartCheck: true));
Console.WriteLine("Without the check:");
Console.WriteLine("Result: " + LongestUniqueTrace("abba", withStartCheck: false));
```
```text
With the check:
i=0 char=a start=0 window="a" max=1
i=1 char=b start=0 window="ab" max=2
i=2 char=b start=2 window="b" max=2
i=3 char=a start=2 window="ba" max=2
Result: 2
Without the check:
i=0 char=a start=0 window="a" max=1
i=1 char=b start=0 window="ab" max=2
i=2 char=b start=2 window="b" max=2
i=3 char=a start=1 window="bba" max=3
Result: 3
```
**Why it matters:** the last `a` was seen at index 0, which is already outside the window. Without the check, `start` moves backwards and the window contains `bb`. Say this out loud in the interview: "the left pointer never moves backwards".

### Example 2 — Palindrome (#8) without allocating any strings
Problem 8 creates a new string with `Where/ToArray`, another with `ToLower`, and an enumerator for `Reverse`. A two-pointer version skips non-alphanumeric characters in place: O(n) time and O(1) extra space.
```csharp
static bool IsPalindromeClean(string s)
{
    int i = 0, j = s.Length - 1;
    while (i < j)
    {
        while (i < j && !char.IsLetterOrDigit(s[i])) i++;
        while (i < j && !char.IsLetterOrDigit(s[j])) j--;
        if (char.ToLowerInvariant(s[i]) != char.ToLowerInvariant(s[j])) return false;
        i++; j--;
    }
    return true;
}

foreach (var text in new[] { "A man, a plan, a canal: Panama", "race a car", "", ".,", "0P" })
    Console.WriteLine($"\"{text}\" -> {IsPalindromeClean(text)}");
```
```text
"A man, a plan, a canal: Panama" -> True
"race a car" -> False
"" -> True
".," -> True
"0P" -> False
```
**Why it matters:** the edge cases (empty string, only punctuation, a digit and a letter that look similar) are what interviewers check. The inner `i < j` guards stop the pointers crossing on an input such as `".,"`.

### Example 3 — Backtracking skeleton with duplicates (Subsets II)
Final tip 3 says all backtracking is "choose, explore, un-choose". Problem 71 (power set) assumes distinct items. When the input has duplicates (`[1,2,2]`), the same skeleton works with two additions: sort first, and skip a value if it equals the previous one at the same level.
```csharp
static List<List<int>> SubsetsWithDup(int[] nums)
{
    Array.Sort(nums);
    var result = new List<List<int>>();
    var path = new List<int>();

    void Backtrack(int start)
    {
        result.Add(new List<int>(path));                      // save a COPY of the current subset
        for (int i = start; i < nums.Length; i++)
        {
            if (i > start && nums[i] == nums[i - 1]) continue; // same value at the same level: skip
            path.Add(nums[i]);                                // choose
            Backtrack(i + 1);                                 // explore
            path.RemoveAt(path.Count - 1);                    // un-choose
        }
    }

    Backtrack(0);
    return result;
}

foreach (var subset in SubsetsWithDup(new[] { 1, 2, 2 }))
    Console.WriteLine("[" + string.Join(",", subset) + "]");
```
```text
[]
[1]
[1,2]
[1,2,2]
[2]
[2,2]
```
**Why it matters:** `[2]` appears once, not twice. The condition is `i > start`, not `i > 0`, otherwise `[1,2,2]` would be wrongly skipped. Always save a copy of `path`, not the list itself.

### Example 4 — Bit tricks (#86, #87, #88) printed in binary
The tricks are easier to remember when you see the bits. This program prints `n`, `n - 1` and the results.
```csharp
using System.Numerics;

static string Bin(int x) => Convert.ToString(x, 2).PadLeft(8, '0');

int n = 40;
Console.WriteLine($"n          = {Bin(n)}  ({n})");
Console.WriteLine($"n - 1      = {Bin(n - 1)}  ({n - 1})");
Console.WriteLine($"n & (n-1)  = {Bin(n & (n - 1))}  ({n & (n - 1)})   <- lowest set bit cleared");
Console.WriteLine($"n & -n     = {Bin(n & -n)}  ({n & -n})    <- only the lowest set bit kept");
Console.WriteLine($"PopCount   = {BitOperations.PopCount((uint)n)}");

static bool IsPowerOfTwo(int x) => x > 0 && (x & (x - 1)) == 0;
foreach (var x in new[] { 64, 12, 0, int.MinValue })
    Console.WriteLine($"IsPowerOfTwo({x}) = {IsPowerOfTwo(x)}");

// Kernighan's loop: one iteration per set bit
static int CountBits(int x) { int c = 0; while (x != 0) { x &= x - 1; c++; } return c; }
Console.WriteLine("CountBits(255) = " + CountBits(255));
```
```text
n          = 00101000  (40)
n - 1      = 00100111  (39)
n & (n-1)  = 00100000  (32)   <- lowest set bit cleared
n & -n     = 00001000  (8)    <- only the lowest set bit kept
PopCount   = 2
IsPowerOfTwo(64) = True
IsPowerOfTwo(12) = False
IsPowerOfTwo(0) = False
IsPowerOfTwo(int.MinValue) = False
CountBits(255) = 8
```
**Why it matters:** subtracting 1 flips the lowest set bit and every bit below it, so `n & (n-1)` removes exactly one bit. The `x > 0` guard is needed: `0 & -1` is 0 and `int.MinValue & int.MaxValue` is 0, which would wrongly look like powers of two.

> [!TIP]
> In real code prefer `BitOperations.PopCount` and `BitOperations.IsPow2`. They use CPU instructions. In an interview, show the loop first, then mention the built-in.

### Example 5 — Group anagrams (#19) without sorting each word
Problem 19 sorts the letters of every word: O(k log k) per word. For lowercase words a count of 26 letters is a faster key: O(k) per word.
```csharp
static List<List<string>> GroupAnagramsByCount(string[] words)
{
    string Key(string w)
    {
        var counts = new int[26];
        foreach (char c in w) counts[c - 'a']++;     // assumes lowercase a-z
        return string.Join(',', counts);
    }

    return words.GroupBy(Key).Select(g => g.ToList()).ToList();
}

var groups = GroupAnagramsByCount(new[] { "eat", "tea", "tan", "ate", "nat", "bat" });
foreach (var g in groups) Console.WriteLine(string.Join(", ", g));
```
```text
eat, tea, ate
tan, nat
bat
```
**Why it matters:** this is the same "frequency map" idea as the anagram check, used as a dictionary key. Say the assumption (lowercase only) before you use `c - 'a'`; for any Unicode text use a `Dictionary<char,int>` or sort instead.

### Example 6 — Test your solutions with xUnit theories
Interviewers like it when you test with a small table of cases. The same habit works in a real project.
```csharp
using Xunit;

public static class Strings
{
    public static int LongestUnique(string s)
    {
        ArgumentNullException.ThrowIfNull(s);
        var seen = new Dictionary<char, int>();
        int maxLen = 0, start = 0;
        for (int i = 0; i < s.Length; i++)
        {
            if (seen.TryGetValue(s[i], out int last) && last >= start) start = last + 1;
            seen[s[i]] = i;
            maxLen = Math.Max(maxLen, i - start + 1);
        }
        return maxLen;
    }
}

public class StringsTests
{
    [Theory]
    [InlineData("", 0)]
    [InlineData("bbbbb", 1)]
    [InlineData("pwwkew", 3)]
    [InlineData("abba", 2)]
    [InlineData("dvdf", 3)]
    [InlineData("tmmzuxt", 5)]
    public void LongestUnique_ReturnsExpected(string input, int expected) =>
        Assert.Equal(expected, Strings.LongestUnique(input));

    [Fact]
    public void LongestUnique_Null_Throws() =>
        Assert.Throws<ArgumentNullException>(() => Strings.LongestUnique(null!));
}
```
```text
$ dotnet test
Passed!  - Failed: 0, Passed: 7, Skipped: 0, Total: 7
```
**Why it matters:** `"dvdf"` and `"abba"` are the classic inputs that break a wrong window update.

### Practice
1. What does `LongestUnique("tmmzuxt")` return, and which part of the code makes the result correct?
   **Answer:** 5 (`"mzuxt"`). When the last `t` is read, its old index 0 is smaller than `start` (2), so `last >= start` is false and the window is not moved back.
2. Does `IsPowerOfTwo(12)` return true? Show the bits.
   **Answer:** false. `12 = 1100`, `11 = 1011`, `12 & 11 = 1000` (8), which is not 0.
3. Can `"carerac"` be rearranged into a palindrome (#10)?
   **Answer:** yes. Counts are c:2, a:2, r:2, e:1, so only one letter has an odd count, and `CanFormPalindrome` returns true.
<!-- examples:end -->
