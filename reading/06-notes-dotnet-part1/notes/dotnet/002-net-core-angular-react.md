<!-- part: Complete guides -->
# .Net Core, angular, React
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
