<!-- part: Complete guides -->
# ajax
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
