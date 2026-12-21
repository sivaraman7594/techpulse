<!-- part: Web API, MVC & Calling APIs -->
# Calling REST APIs from ASP.NET Core, Angular and React — Modern Examples
> From your notes · API Calling · updated 30 Jan 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> This note shows how to call a REST API from ASP.NET Core MVC, Angular and React. In .NET, always use IHttpClientFactory rather than creating HttpClient yourself.

```mermaid
flowchart LR
    U["Browser or app"] --> A["Angular HttpClient"]
    U --> R["React fetch or axios"]
    U --> M["ASP.NET Core MVC"]
    M --> F["IHttpClientFactory"]
    F --> S["Typed service"]
    A --> API["REST API"]
    R --> API
    S --> API
```

### Key points
- **IHttpClientFactory** manages handler lifetime and avoids socket exhaustion and stale DNS.
- **Named or typed clients** set BaseAddress and default headers once in Program.cs.
- **GetFromJsonAsync** fetches and deserializes JSON in one call.
- **Service layer** keeps API calling code out of controllers.
- **Angular** uses HttpClient, which returns Observables.
- **React** uses fetch or axios, usually inside useEffect or a data library.
- **Errors** should be handled explicitly, for example with EnsureSuccessStatusCode or catch blocks.

### Quick example
```csharp
builder.Services.AddHttpClient("Posts", c =>
    c.BaseAddress = new Uri("https://jsonplaceholder.typicode.com/"));

public class PostService(IHttpClientFactory factory)
{
    public async Task<List<PostDto>> GetAsync()
    {
        var client = factory.CreateClient("Posts");
        return await client.GetFromJsonAsync<List<PostDto>>("posts") ?? new();
    }
}
// Returns the list of posts as PostDto objects
```

> [!TIP]
> Never write `new HttpClient()` per request. Interviewers expect you to mention IHttpClientFactory.
<!-- visual:end -->

Here are modern, practical examples of **calling a REST API** in the technologies you mentioned (as of .NET 8/9/10 era and recent Angular/React versions).

I'll use a fictional **JSONPlaceholder** API for examples:  
`https://jsonplaceholder.typicode.com/posts`

### 1. ASP.NET Core MVC → Calling external API (from controller/service)

Best practice in 2025–2026: Use **IHttpClientFactory** (typed or named clients).

**Startup/Program.cs** (minimal hosting model – .NET 6+)

```csharp
builder.Services.AddHttpClient("JsonPlaceholder", client =>
{
    client.BaseAddress = new Uri("https://jsonplaceholder.typicode.com/");
    client.DefaultRequestHeaders.Add("Accept", "application/json");
    // client.DefaultRequestHeaders.Authorization = ... (if needed)
});
```

**Service** (recommended – separation of concerns)

```csharp
// Services/PostService.cs
public interface IPostService
{
    Task<List<PostDto>> GetPostsAsync();
    Task<PostDto?> GetPostAsync(int id);
}

public class PostService : IPostService
{
    private readonly HttpClient _httpClient;

    public PostService(IHttpClientFactory httpClientFactory)
    {
        _httpClient = httpClientFactory.CreateClient("JsonPlaceholder");
    }

    public async Task<List<PostDto>> GetPostsAsync()
    {
        var response = await _httpClient.GetFromJsonAsync<List<PostDto>>("posts");
        return response ?? new List<PostDto>();
    }

    public async Task<PostDto?> GetPostAsync(int id)
    {
        return await _httpClient.GetFromJsonAsync<PostDto>($"posts/{id}");
    }
}

public class PostDto
{
    public int Id { get; set; }
    public int UserId { get; set; }
    public string? Title { get; set; }
    public string? Body { get; set; }
}
```

**Controller** usage

```csharp
[Route("api/[controller]")]
[ApiController]
public class DemoController : ControllerBase
{
    private readonly IPostService _postService;

    public DemoController(IPostService postService)
    {
        _postService = postService;
    }

    [HttpGet("posts")]
    public async Task<IActionResult> GetPosts()
    {
        var posts = await _postService.GetPostsAsync();
        return Ok(posts);
    }
}
```

Alternative (quick & dirty – direct in controller):

```csharp
private readonly IHttpClientFactory _clientFactory;

[HttpGet("posts-direct")]
public async Task<IActionResult> GetPostsDirect()
{
    var client = _clientFactory.CreateClient("JsonPlaceholder");
    var posts = await client.GetFromJsonAsync<List<PostDto>>("posts");
    return Ok(posts);
}
```

### 2. .NET Core → Console / Worker / Minimal API (same approach)

Just inject `IHttpClientFactory` the same way.

### 3. Angular (v18 / v19 – 2025/2026 style)

**app.config.ts** (standalone app – provide HttpClient)

```ts
import { provideHttpClient, withFetch } from '@angular/common/http';
// or withInterceptors([...]) for auth, logging, etc.

export const appConfig: ApplicationConfig = {
  providers: [
    provideHttpClient(withFetch()),   // ← recommended in newer Angular
    // provideHttpClient()            // classic version
  ]
};
```

**service**

```ts
import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';

export interface Post {
  id: number;
  userId: number;
  title: string;
  body: string;
}

@Injectable({ providedIn: 'root' })
export class PostService {
  private apiUrl = 'https://jsonplaceholder.typicode.com/posts';

  constructor(private http: HttpClient) {}

  getPosts(): Observable<Post[]> {
    return this.http.get<Post[]>(this.apiUrl);
  }

  getPost(id: number): Observable<Post> {
    return this.http.get<Post>(`${this.apiUrl}/${id}`);
  }

  createPost(post: Partial<Post>): Observable<Post> {
    return this.http.post<Post>(this.apiUrl, post);
  }
}
```

**component usage** (with async pipe – modern & clean)

```ts
@Component({
  selector: 'app-posts',
  template: `
    @if (posts$ | async; as posts) {
      <ul>
        @for (post of posts; track post.id) {
          <li>{{ post.title }}</li>
        }
      </ul>
    } @else {
      <p>Loading...</p>
    }
  `,
  standalone: true,
  imports: [AsyncPipe, NgFor]
})
export class PostsComponent {
  posts$ = this.postService.getPosts();

  constructor(private postService: PostService) {}
}
```

### 4. React (using fetch – most common in 2025/2026)

**Simple version (function component + useEffect)**

```tsx
import { useEffect, useState } from 'react';

interface Post {
  id: number;
  title: string;
  body: string;
  userId: number;
}

export default function Posts() {
  const [posts, setPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch('https://jsonplaceholder.typicode.com/posts')
      .then(res => {
        if (!res.ok) throw new Error('Network response was not ok');
        return res.json();
      })
      .then(data => {
        setPosts(data);
        setLoading(false);
      })
      .catch(err => {
        console.error(err);
        setLoading(false);
      });
  }, []);

  if (loading) return <p>Loading...</p>;

  return (
    <ul>
      {posts.slice(0, 10).map(post => (
        <li key={post.id}>
          <strong>{post.title}</strong>
          <p>{post.body}</p>
        </li>
      ))}
    </ul>
  );
}
```

**With axios (very popular)**

```tsx
import axios from 'axios';
import { useEffect, useState } from 'react';

export default function PostsAxios() {
  const [posts, setPosts] = useState<Post[]>([]);

  useEffect(() => {
    axios.get<Post[]>('https://jsonplaceholder.typicode.com/posts')
      .then(res => setPosts(res.data.slice(0, 8)))
      .catch(err => console.error(err));
  }, []);

  // render same as above...
}
```

Many teams now also use **TanStack Query (React Query)** for better caching/re-fetching/error handling.

Quick TanStack Query version:

```tsx
import { useQuery } from '@tanstack/react-query';

const fetchPosts = async () => {
  const { data } = await axios.get<Post[]>('https://jsonplaceholder.typicode.com/posts');
  return data;
};

function PostsQuery() {
  const { data, isLoading, error } = useQuery({
    queryKey: ['posts'],
    queryFn: fetchPosts,
  });

  if (isLoading) return <div>Loading...</div>;
  if (error) return <div>Error: {(error as Error).message}</div>;

  return (
    <ul>
      {data?.slice(0, 6).map(post => (
        <li key={post.id}>{post.title}</li>
      ))}
    </ul>
  );
}
```

Pick the pattern that matches your project architecture.

Let me know if you want:

- Authentication examples (JWT/Bearer)
- Error handling / interceptors
- File upload
- Minimal APIs instead of controllers
- POST/PUT/DELETE examples

Happy coding! 🚀

<!-- examples:start -->
## More examples & practice

The note shows how to GET data in .NET, Angular and React. These examples add what real apps need next: POST with error handling, a typed client, an Angular interceptor and a React mutation.

### Example 1 — A typed HttpClient with POST and proper error handling
The note's service only does GET and ignores failures. Here a typed client registers itself in DI, sends a POST and turns bad status codes into clear exceptions.
```csharp
// Program.cs
builder.Services.AddHttpClient<IPostClient, PostClient>(c =>
{
    c.BaseAddress = new Uri("https://jsonplaceholder.typicode.com/");
    c.Timeout = TimeSpan.FromSeconds(10);
});

public record PostDto(int Id, int UserId, string? Title, string? Body);
public record NewPostDto(int UserId, string Title, string Body);

public interface IPostClient
{
    Task<PostDto> CreateAsync(NewPostDto post, CancellationToken ct = default);
}

public class PostClient(HttpClient http) : IPostClient
{
    public async Task<PostDto> CreateAsync(NewPostDto post, CancellationToken ct = default)
    {
        using var response = await http.PostAsJsonAsync("posts", post, ct);

        if (!response.IsSuccessStatusCode)
        {
            var body = await response.Content.ReadAsStringAsync(ct);
            throw new HttpRequestException(
                $"POST posts failed: {(int)response.StatusCode} {body}",
                inner: null, statusCode: response.StatusCode);
        }

        return (await response.Content.ReadFromJsonAsync<PostDto>(ct))!;
    }
}

// Minimal API endpoint using it
app.MapPost("/posts", async (NewPostDto dto, IPostClient client, CancellationToken ct) =>
{
    try
    {
        var created = await client.CreateAsync(dto, ct);
        return Results.Created($"/posts/{created.Id}", created);
    }
    catch (HttpRequestException ex) when (ex.StatusCode is { } code)
    {
        return Results.Problem(ex.Message, statusCode: (int)code);
    }
});
```
Response for a valid request:
```json
{ "id": 101, "userId": 1, "title": "Hello", "body": "First post" }
```
**Why it matters:** a typed client has one place for URL, headers and error rules, and `CancellationToken` stops the outgoing call when the browser disconnects.

> [!TIP]
> `GetFromJsonAsync` already throws `HttpRequestException` on non-success codes. With `PostAsJsonAsync` you get the response back, so you must check it yourself or call `EnsureSuccessStatusCode()`.

### Example 2 — Angular functional interceptor for auth header and errors
The note mentions `withInterceptors([...])` but never shows one. This interceptor adds a bearer token to every API call and logs failures in one place.
```ts
// auth.interceptor.ts
import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, throwError } from 'rxjs';
import { TokenStore } from './token-store';

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const token = inject(TokenStore).token();
  const authReq = token
    ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } })
    : req;

  return next(authReq).pipe(
    catchError((err: HttpErrorResponse) => {
      if (err.status === 401) {
        console.warn('Session expired');
      }
      return throwError(() => err);   // keep the error for the caller
    })
  );
};

// token-store.ts
import { Injectable, signal } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class TokenStore {
  token = signal<string | null>(null);
}

// app.config.ts
export const appConfig: ApplicationConfig = {
  providers: [provideHttpClient(withFetch(), withInterceptors([authInterceptor]))]
};
```
A request made with `http.get('/api/posts')` then goes out with:
```text
GET /api/posts
Authorization: Bearer eyJhbGciOi...
```
**Why it matters:** no component has to remember to add the header, and `inject()` works inside the interceptor function because it runs in an injection context.

### Example 3 — Angular component with signals and POST
The note's component uses the async pipe. Here is the same idea with signals via `toSignal`, plus a button that creates a post and updates the list.
```ts
import { Component, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { PostService, Post } from './post.service';

@Component({
  selector: 'app-posts',
  standalone: true,
  template: `
    <button (click)="add()" [disabled]="saving()">Add post</button>
    @if (error()) { <p class="error">{{ error() }}</p> }

    @for (post of posts(); track post.id) {
      <li>{{ post.title }}</li>
    } @empty {
      <p>No posts yet.</p>
    }
  `
})
export class PostsComponent {
  private service = inject(PostService);
  private loaded = toSignal(this.service.getPosts(), { initialValue: [] as Post[] });

  extra = signal<Post[]>([]);
  posts = () => [...this.extra(), ...this.loaded()];
  saving = signal(false);
  error = signal('');

  add() {
    this.saving.set(true);
    this.service.createPost({ userId: 1, title: 'New post', body: '...' }).subscribe({
      next: p => { this.extra.update(list => [p, ...list]); this.saving.set(false); },
      error: () => { this.error.set('Could not save the post'); this.saving.set(false); }
    });
  }
}
```
**Why it matters:** signals update the template without manual subscriptions for reading, and `@empty` removes an extra `@if` for the empty list case.

### Example 4 — React: a reusable fetch hook with cancellation, and a mutation
The note's `useEffect` can set state after the component is gone and has no error state. This hook aborts the request on unmount and returns `loading` and `error`.
```tsx
import { useEffect, useState } from 'react';

interface FetchState<T> { data: T | null; loading: boolean; error: string | null; }

export function useFetch<T>(url: string): FetchState<T> {
  const [state, setState] = useState<FetchState<T>>({ data: null, loading: true, error: null });

  useEffect(() => {
    const controller = new AbortController();
    setState({ data: null, loading: true, error: null });

    fetch(url, { signal: controller.signal })
      .then(res => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json() as Promise<T>;
      })
      .then(data => setState({ data, loading: false, error: null }))
      .catch(err => {
        if (err.name === 'AbortError') return;   // component unmounted, ignore
        setState({ data: null, loading: false, error: err.message });
      });

    return () => controller.abort();
  }, [url]);

  return state;
}
```
And creating a post with TanStack Query v5, refreshing the list afterwards:
```tsx
import { useMutation, useQueryClient } from '@tanstack/react-query';
import axios from 'axios';

export function AddPostButton() {
  const queryClient = useQueryClient();
  const mutation = useMutation({
    mutationFn: (post: { title: string; body: string; userId: number }) =>
      axios.post('https://jsonplaceholder.typicode.com/posts', post).then(r => r.data),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['posts'] }),
  });

  return (
    <button
      disabled={mutation.isPending}
      onClick={() => mutation.mutate({ title: 'Hi', body: '...', userId: 1 })}
    >
      {mutation.isPending ? 'Saving...' : 'Add post'}
    </button>
  );
}
```
**Why it matters:** `invalidateQueries` tells the `['posts']` query to refetch, so the list stays correct without manually editing local state.

### Practice
1. In the ASP.NET Core service, how do you send a custom `X-Api-Key` header on every call of the named client `JsonPlaceholder`?
   **Answer:**
   ```csharp
   builder.Services.AddHttpClient("JsonPlaceholder", c =>
   {
       c.BaseAddress = new Uri("https://jsonplaceholder.typicode.com/");
       c.DefaultRequestHeaders.Add("X-Api-Key", builder.Configuration["Api:Key"]);
   });
   ```
2. Change the Angular `getPosts()` so it only asks for posts of one user, using the query string `?userId=1` safely.
   **Answer:**
   ```ts
   getPostsByUser(userId: number) {
     return this.http.get<Post[]>(this.apiUrl, { params: { userId } });
   }
   ```
3. Why does `useFetch` return early on `AbortError`?
   **Answer:** Aborting is expected when the URL changes or the component unmounts. It is not a real failure, so we must not set an error state for it.
<!-- examples:end -->
