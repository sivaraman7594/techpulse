<!-- part: Web API, MVC & Calling APIs -->
# AJAX in ASP.NET Core MVC — jQuery, Fetch & Axios Compared
> From your notes · API Calling · updated 30 Jan 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> AJAX lets a page talk to the server without a full reload. In MVC you can use jQuery $.ajax, jQuery shortcuts, native Fetch or Axios; Fetch is the modern default.

```mermaid
sequenceDiagram
    participant B as Browser
    participant J as JS (ajax or fetch)
    participant C as MVC Controller
    B->>J: User clicks button
    J->>C: Async HTTP request
    C-->>J: JSON or partial view
    J-->>B: Update part of the DOM
```

### Key points
- **$.ajax** is the most flexible jQuery option and common in legacy projects.
- **$.get and $.post** are shorthand wrappers over $.ajax.
- **Fetch API** is built into browsers and needs no library.
- **Axios** is a Promise-based library with automatic JSON handling.
- **JSON body** needs [FromBody] on the action parameter.
- **Fetch quirk** does not reject on HTTP 404 or 500; check response.ok.
- **Anti-forgery token** must be sent with POST requests in MVC.

### Quick example
```javascript
const res = await fetch('/Home/GetProducts');
if (!res.ok) throw new Error('HTTP ' + res.status);
const products = await res.json();
console.log(products.length);
// logs the number of products returned
```

> [!TIP]
> Remember that fetch only rejects on network failure. Always check response.ok.
<!-- visual:end -->

Here are the **main modern ways to make AJAX calls** in **ASP.NET MVC / ASP.NET Core MVC** applications (2025–2026 style), with full details, pros/cons, and practical code examples.

We’ll cover four popular approaches used today:

1. **jQuery $.ajax()** — still very common in many legacy + enterprise MVC projects  
2. **jQuery shorthand methods** ($.get, $.post, $.getJSON, etc.)  
3. **Native Fetch API** — modern browser built-in (recommended when you can drop jQuery)  
4. **Axios** — cleanest Promise-based library (very popular in 2025+ projects)

### 1. jQuery $.ajax() — Most Flexible & Traditional Way

This is still the **#1 method** in many ASP.NET Core MVC projects that already include jQuery.

**Basic GET example** (load dropdown, list, partial view, etc.)

```html
<!-- in .cshtml -->
<script src="https://code.jquery.com/jquery-3.7.1.min.js"></script>

<button id="btnLoad">Load Products</button>
<div id="result"></div>

<script>
$(document).ready(function () {
    $("#btnLoad").click(function () {
        $.ajax({
            url: '@Url.Action("GetProducts", "Home")',   // or '/Home/GetProducts'
            type: 'GET',
            dataType: 'json',           // or 'html' for partial view
            contentType: 'application/json',
            success: function (data) {
                let html = '<ul>';
                $.each(data, function (i, item) {
                    html += '<li>' + item.name + ' - ₹' + item.price + '</li>';
                });
                html += '</ul>';
                $("#result").html(html);
            },
            error: function (xhr, status, error) {
                alert("Error: " + xhr.status + " " + error);
            }
        });
    });
});
</script>
```

**POST with JSON body** (save form data)

```csharp
// Controller (ASP.NET Core)
[HttpPost]
public IActionResult SavePerson([FromBody] Person person)
{
    // save to db...
    return Json(new { success = true, message = "Saved", id = 123 });
}
```

```javascript
var person = { name: "Sivaraman", city: "Chennai", age: 30 };

$.ajax({
    url: '@Url.Action("SavePerson", "Home")',
    type: 'POST',
    contentType: 'application/json; charset=utf-8',
    data: JSON.stringify(person),
    dataType: 'json',
    success: function (response) {
        if (response.success) {
            alert(response.message);
        }
    },
    error: function (jqXHR) {
        if (jqXHR.status === 400) {
            alert("Validation error: " + jqXHR.responseJSON?.message);
        }
    }
});
```

**Important flags**

- `traditional: true` — when sending arrays/objects in query string (rare now)  
- `beforeSend`: show loader  
- `complete`: hide loader  
- `headers`: add Bearer token, API key, etc.

### 2. jQuery Shorthand Methods (Cleaner for simple calls)

```javascript
// GET + JSON
$.getJSON('@Url.Action("GetProducts")', function (data) {
    // loop data
});

// POST simple form data (application/x-www-form-urlencoded)
$.post('@Url.Action("Update")', { id: 5, name: "New Name" }, function (res) {
    console.log(res);
});

// POST JSON
$.ajax({
    url: '@Url.Action("Create")',
    type: 'POST',
    data: JSON.stringify({ ... }),
    contentType: 'application/json'
});
```

### 3. Native Fetch API (No jQuery – Modern & Recommended)

Used in most new/greenfield projects or when you want to remove jQuery.

**GET example**

```javascript
async function loadProducts() {
    try {
        const response = await fetch('@Url.Action("GetProducts", "Home")', {
            method: 'GET',
            headers: {
                'Accept': 'application/json'
            }
        });

        if (!response.ok) throw new Error(`HTTP ${response.status}`);

        const data = await response.json();
        // render data...
        document.getElementById('result').innerHTML = /* build HTML */;
    } catch (err) {
        console.error(err);
        alert("Failed to load");
    }
}
```

**POST JSON example**

```javascript
async function savePerson() {
    const person = { name: "Sivaraman", city: "Chennai" };

    const response = await fetch('@Url.Action("SavePerson")', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            // 'Authorization': 'Bearer ' + token   (if needed)
        },
        body: JSON.stringify(person)
    });

    if (response.ok) {
        const result = await response.json();
        alert(result.message);
    } else {
        const error = await response.json();
        alert(error.title || "Error occurred");
    }
}
```

### 4. Axios (Cleanest syntax – very popular in 2025+)

First add via CDN or npm:

```html
<script src="https://cdn.jsdelivr.net/npm/axios/dist/axios.min.js"></script>
```

**GET**

```javascript
axios.get('@Url.Action("GetProducts")')
    .then(res => {
        // res.data → your JSON
        renderProducts(res.data);
    })
    .catch(err => {
        console.log(err.response?.data);   // very good error detail
    });
```

**POST**

```javascript
axios.post('@Url.Action("SavePerson")', {
    name: "Sivaraman",
    city: "Chennai"
}, {
    headers: { 'Content-Type': 'application/json' }
})
.then(res => alert(res.data.message))
.catch(err => {
    if (err.response?.status === 400) {
        alert(err.response.data.errors?.Name?.[0]);
    }
});
```

**Global config example** (useful for token, base URL)

```javascript
axios.defaults.baseURL = '/api/';
axios.defaults.headers.common['Authorization'] = 'Bearer ' + token;
```

### Quick Comparison Table (2025–2026 reality)

| Method       | Bundle Size | Promise-based | Auto JSON | Error Handling | Still Used In | Recommendation |
|--------------|-------------|---------------|-----------|----------------|---------------|----------------|
| jQuery $.ajax| ~90 KB      | No (callbacks)| Manual    | Good           | Very many     | Use if jQuery already in project |
| jQuery shorthand | same     | No            | Some      | Medium         | Many          | Quick scripts |
| **Fetch**    | 0 KB        | Yes           | Yes       | Manual-ish     | New projects  | **Best native choice** |
| **Axios**    | ~13 KB      | Yes           | Yes       | Excellent      | SPA + modern MVC | **Best overall experience** |

### Bonus Tips for ASP.NET Core MVC

- Use `@Url.Action()` or `@Url.RouteUrl()` → never hardcode URLs  
- Return `JsonResult` / `IActionResult` with `return Ok(data);` or `return BadRequest(ModelState);`  
- For anti-forgery → include `__RequestVerificationToken` in POST (jQuery: `data: { ... , __RequestVerificationToken: $('input[name="__RequestVerificationToken"]').val() }`)  
- For large apps → consider **typed clients** or libraries like **Refit** on backend + fetch/axios on front

Which style are you most comfortable with (jQuery, fetch, axios)? Or do you have a specific use-case (form submit, auto-complete, infinite scroll, file upload, etc.)? I can give more targeted code.

<!-- examples:start -->
## More examples & practice

The note lists the four AJAX styles and mentions anti-forgery tokens and `[FromBody]` in one line each. These examples show the missing pieces in a real ASP.NET Core MVC app: CSRF protection, partial views, validation errors, file upload and a search box.

### Example 1 — Sending the anti-forgery token with fetch
In MVC, a POST made with JavaScript is rejected with 400 unless it carries the anti-forgery token. Configure a header name once, then send the token that the form already contains.
```csharp
// Program.cs
builder.Services.AddControllersWithViews(o =>
    o.Filters.Add(new AutoValidateAntiforgeryTokenAttribute()));   // all POST/PUT/DELETE
builder.Services.AddAntiforgery(o => o.HeaderName = "RequestVerificationToken");

// HomeController.cs
[HttpPost]
public IActionResult SavePerson([FromBody] Person person)
{
    return Json(new { success = true, message = $"Saved {person.Name}" });
}
```
```html
<!-- Index.cshtml -->
@Html.AntiForgeryToken()   <!-- renders <input name="__RequestVerificationToken" ...> -->
<button id="save">Save</button>

<script>
document.getElementById('save').addEventListener('click', async () => {
    const token = document.querySelector('input[name="__RequestVerificationToken"]').value;

    const res = await fetch('@Url.Action("SavePerson", "Home")', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'RequestVerificationToken': token      // matches AddAntiforgery HeaderName
        },
        body: JSON.stringify({ name: 'Asha', city: 'Chennai' })
    });

    console.log(res.status, await res.json());
});
</script>
```
```text
200 { success: true, message: "Saved Asha" }
```
Without the header the response is `400 Bad Request` and the action never runs.

**Why it matters:** the token proves the request came from your own page, which blocks cross-site request forgery. This applies to cookie-authenticated MVC apps; a pure bearer-token API does not need it.

### Example 2 — Loading a partial view into the page
The note says `dataType: 'html'` can return a partial view but does not show it. This updates part of the page without building HTML strings in JavaScript.
```csharp
// ProductsController.cs
public IActionResult List(string? category)
{
    var items = _service.GetProducts(category);
    return PartialView("_ProductList", items);    // returns HTML only, no layout
}
```
```html
<!-- Views/Products/_ProductList.cshtml -->
@model IEnumerable<ProductVm>
<ul>
@foreach (var p in Model)
{
    <li>@p.Name - @p.Price.ToString("C")</li>
}
</ul>
```
```html
<!-- Index.cshtml -->
<select id="category">
    <option value="">All</option>
    <option value="books">Books</option>
</select>
<div id="products"></div>

<script>
document.getElementById('category').addEventListener('change', async e => {
    const url = '@Url.Action("List", "Products")?category=' + encodeURIComponent(e.target.value);
    const res = await fetch(url);
    if (!res.ok) return;
    document.getElementById('products').innerHTML = await res.text();   // server-rendered HTML
});
</script>
```
After choosing "Books", the `div` contains for example:
```text
<ul><li>Clean Code - $35.00</li><li>CLR via C# - $45.00</li></ul>
```
**Why it matters:** Razor encodes the output for you. Building HTML with string concatenation in JavaScript (as in the note's `$.ajax` example) is open to XSS if `item.name` contains script.

### Example 3 — Showing server validation errors from fetch
The note shows `err.response.data.errors?.Name?.[0]` with Axios. Here is the full path with fetch: a model with rules, the 400 response the framework creates, and the JavaScript that shows each message.
```csharp
public class PersonDto
{
    [Required] public string Name { get; set; } = "";
    [Range(18, 100)] public int Age { get; set; }
}

[ApiController]
[Route("api/[controller]")]
public class PeopleController : ControllerBase
{
    [HttpPost]
    public IActionResult Create(PersonDto dto) => Ok(new { id = 1 });
    // [ApiController] returns 400 automatically when the model is invalid
}
```
Request body `{ "name": "", "age": 5 }` gives:
```json
{
  "type": "https://tools.ietf.org/html/rfc9110#section-15.5.1",
  "title": "One or more validation errors occurred.",
  "status": 400,
  "errors": {
    "Name": ["The Name field is required."],
    "Age": ["The field Age must be between 18 and 100."]
  }
}
```
```javascript
async function createPerson(person) {
    const res = await fetch('/api/people', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(person)
    });

    if (res.status === 400) {
        const problem = await res.json();
        for (const [field, messages] of Object.entries(problem.errors)) {
            const el = document.getElementById(`${field}-error`);
            if (el) el.textContent = messages.join(' ');
        }
        return;
    }
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res.json();
}
```
**Why it matters:** `fetch` does not reject on 400, so you must check `res.status` yourself. Field names in `errors` match the C# property names (PascalCase), so use them as element ids.

### Example 4 — File upload with FormData
The note's "use-cases" list ends with file upload but has no code. For files, do not set `Content-Type` yourself: the browser adds the multipart boundary.
```csharp
[HttpPost("upload")]
[RequestSizeLimit(5 * 1024 * 1024)]    // 5 MB
public async Task<IActionResult> Upload(IFormFile file, [FromForm] string description)
{
    if (file is null || file.Length == 0) return BadRequest("No file");

    var allowed = new[] { ".png", ".jpg", ".pdf" };
    var ext = Path.GetExtension(file.FileName).ToLowerInvariant();
    if (!allowed.Contains(ext)) return BadRequest("File type not allowed");

    var safeName = $"{Guid.NewGuid()}{ext}";           // never trust the client file name
    var path = Path.Combine(_env.ContentRootPath, "uploads", safeName);
    await using var stream = System.IO.File.Create(path);
    await file.CopyToAsync(stream);

    return Ok(new { name = safeName, size = file.Length, description });
}
```
```javascript
const input = document.getElementById('fileInput');
const form = new FormData();
form.append('file', input.files[0]);
form.append('description', 'Profile photo');

const res = await fetch('/Files/upload', { method: 'POST', body: form });   // no Content-Type header
console.log(await res.json());
```
```text
{ name: "3f2a...c1.png", size: 48213, description: "Profile photo" }
```
**Why it matters:** with `FormData` the browser sends `multipart/form-data` and `IFormFile` binds automatically. Always validate the extension and generate your own file name.

### Example 5 — Search-as-you-type with debounce and request cancellation
Auto-complete fires many requests while the user types. Debounce waits for a pause, and `AbortController` cancels the previous request so an old, slow answer cannot overwrite a newer one.
```csharp
[HttpGet]
public IActionResult Search(string term) =>
    Json(_service.Search(term).Take(5).Select(p => new { p.Id, p.Name }));
```
```javascript
const box = document.getElementById('search');
const list = document.getElementById('suggestions');
let timer;
let controller;

box.addEventListener('input', () => {
    clearTimeout(timer);
    timer = setTimeout(async () => {
        const term = box.value.trim();
        if (term.length < 2) { list.innerHTML = ''; return; }

        controller?.abort();                     // cancel the previous request
        controller = new AbortController();

        try {
            const res = await fetch(
                `/Products/Search?term=${encodeURIComponent(term)}`,
                { signal: controller.signal });
            const items = await res.json();
            list.replaceChildren(...items.map(i => {
                const li = document.createElement('li');
                li.textContent = i.name;          // textContent is safe from XSS
                return li;
            }));
        } catch (e) {
            if (e.name !== 'AbortError') console.error(e);
        }
    }, 300);                                      // wait 300 ms after the last key
});
```
Typing "lapt" quickly sends one request instead of four:
```text
GET /Products/Search?term=lapt  ->  [{"id":7,"name":"Laptop Pro"},{"id":9,"name":"Laptop Stand"}]
```
**Why it matters:** fewer server calls and no flicker from out-of-order responses.

### Practice
1. Convert this jQuery call to fetch: `$.post('/Home/Update', { id: 5, name: 'New' }, cb);`
   **Answer:**
   ```javascript
   const res = await fetch('/Home/Update', {
       method: 'POST',
       headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
       body: new URLSearchParams({ id: 5, name: 'New' })
   });
   ```
   The action then needs no `[FromBody]`; form values bind by name.
2. Your fetch to `/Home/SavePerson` returns 400 although the JSON is correct. The app uses cookie login and `AutoValidateAntiforgeryToken`. What is the likely cause?
   **Answer:** the anti-forgery token header is missing. Send the token in the configured header, as in Example 1.
3. Why use `textContent` instead of `innerHTML` when showing user-provided names?
   **Answer:** `textContent` treats the value as plain text, so a name like `<script>...` is shown, not executed.
<!-- examples:end -->
