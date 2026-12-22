<!-- part: Authentication, Tokens, JWT & OAuth -->
# API Calling Methods & Token-Based Auth Across .NET Core, Angular & React (Claude)
> From your notes · Claude · updated 30 Jul 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> A full guide from REST and HTTP basics to calling APIs in .NET, Angular and React, ending with JWT login and authorization. The key idea: the client sends a signed token on each request and the API validates it.

```mermaid
flowchart LR
    A["REST and HTTP basics"] --> B["Calling APIs"]
    B --> B1[".NET HttpClient"]
    B --> B2["Angular HttpClient"]
    B --> B3["React fetch or axios"]
    B --> C["JWT auth"]
    C --> C1["Login returns token"]
    C --> C2["Bearer header on calls"]
    C --> C3["Server validates and authorizes"]
```

### Key points
- **REST** uses stateless requests and resource URLs with standard verbs.
- **Idempotent** verbs: GET, PUT, DELETE, HEAD, OPTIONS. POST is not.
- **Status codes**: 2xx success, 4xx client error, 5xx server error.
- **401** means not authenticated; **403** means authenticated but not allowed.
- **JWT** is a signed token; the server verifies it without storing a session.
- **Bearer header** carries the token: Authorization: Bearer token.
- **Interceptors** in Angular and axios attach the token automatically.
- **Roles and policies** control authorization after authentication succeeds.

### Quick example
```csharp
var client = new HttpClient();
client.DefaultRequestHeaders.Authorization =
    new AuthenticationHeaderValue("Bearer", token);
var res = await client.GetAsync("https://api.example.com/orders");
Console.WriteLine((int)res.StatusCode);
// 200 with a valid token, 401 without one
```

> [!TIP]
> Be ready to explain 401 versus 403 precisely; it is one of the most common API interview questions.
<!-- visual:end -->

## Complete Guide — API Calling Methods & Token-Based Auth (.NET Core, Angular, React)

End-to-end coverage: REST/HTTP fundamentals, every way to call APIs in .NET Core, Angular, and React, plus full JWT token-based Authentication & Authorization across all three.

---

# API Calling Methods & Token-Based Auth Across .NET Core, Angular & React (Claude)

## 1.1 What is REST?
REST (Representational State Transfer) is an architectural style for APIs using standard HTTP methods, stateless requests, and resource-based URLs.

## 1.2 HTTP Methods (Verbs)

| Method | Purpose | Idempotent | Has Body |
|---|---|---|---|
| GET | Retrieve a resource | Yes | No |
| POST | Create a new resource | No | Yes |
| PUT | Replace an entire resource | Yes | Yes |
| PATCH | Partially update a resource | No (usually) | Yes |
| DELETE | Remove a resource | Yes | No (usually) |
| HEAD | Same as GET but headers only, no body | Yes | No |
| OPTIONS | Discover allowed methods (used in CORS preflight) | Yes | No |

## 1.3 HTTP Status Codes (Complete Reference)

| Range | Meaning | Common Codes |
|---|---|---|
| 1xx | Informational | 100 Continue |
| 2xx | Success | 200 OK, 201 Created, 204 No Content |
| 3xx | Redirection | 301 Moved Permanently, 304 Not Modified |
| 4xx | Client Error | 400 Bad Request, 401 Unauthorized, 403 Forbidden, 404 Not Found, 409 Conflict, 422 Unprocessable Entity, 429 Too Many Requests |
| 5xx | Server Error | 500 Internal Server Error, 502 Bad Gateway, 503 Service Unavailable |

### 401 vs 403 (frequently confused)

| Code | Meaning |
|---|---|
| 401 Unauthorized | You are NOT authenticated (no/invalid token) |
| 403 Forbidden | You ARE authenticated, but not allowed to access this resource |

## 1.4 Important HTTP Headers

```
Content-Type: application/json          # format of the request/response body
Authorization: Bearer <token>            # credentials for authentication
Accept: application/json                 # what format the client wants back
Cache-Control: no-cache
Access-Control-Allow-Origin: *           # CORS
```

## 1.5 REST vs SOAP vs GraphQL vs gRPC

| Aspect | REST | SOAP | GraphQL | gRPC |
|---|---|---|---|---|
| Format | JSON/XML | XML only | JSON (query language) | Protobuf (binary) |
| Flexibility | Fixed endpoints/shapes | Rigid, contract-based (WSDL) | Client specifies exact data needed | Strict typed contracts (.proto) |
| Performance | Good | Heavier | Good, avoids over-fetching | Fastest (binary, HTTP/2) |
| Best for | Most general-purpose APIs | Enterprise/legacy, strict contracts | Complex, nested data needs | Microservice-to-microservice, high performance |

---

# API Calling Methods & Token-Based Auth Across .NET Core, Angular & React (Claude)

## 2.1 HttpClient — The Core Class

```csharp
// BAD PRACTICE - creating a new HttpClient per call exhausts sockets over time
using var client = new HttpClient();
var response = await client.GetAsync("https://api.example.com/employees");
```

## 2.2 IHttpClientFactory (Correct, Recommended Approach)

```csharp
// Program.cs
builder.Services.AddHttpClient("EmployeeApi", client =>
{
    client.BaseAddress = new Uri("https://api.example.com/");
    client.DefaultRequestHeaders.Add("Accept", "application/json");
});
```

```csharp
// Usage in a service
public class EmployeeApiService
{
    private readonly HttpClient _httpClient;

    public EmployeeApiService(IHttpClientFactory httpClientFactory)
    {
        _httpClient = httpClientFactory.CreateClient("EmployeeApi");
    }

    public async Task<List<Employee>> GetEmployeesAsync()
    {
        var response = await _httpClient.GetAsync("employees");
        response.EnsureSuccessStatusCode();
        return await response.Content.ReadFromJsonAsync<List<Employee>>();
    }

    public async Task<Employee> CreateEmployeeAsync(Employee employee)
    {
        var response = await _httpClient.PostAsJsonAsync("employees", employee);
        response.EnsureSuccessStatusCode();
        return await response.Content.ReadFromJsonAsync<Employee>();
    }

    public async Task UpdateEmployeeAsync(int id, Employee employee)
    {
        var response = await _httpClient.PutAsJsonAsync($"employees/{id}", employee);
        response.EnsureSuccessStatusCode();
    }

    public async Task DeleteEmployeeAsync(int id)
    {
        var response = await _httpClient.DeleteAsync($"employees/{id}");
        response.EnsureSuccessStatusCode();
    }
}
```

**Why IHttpClientFactory over `new HttpClient()`:** It manages the underlying `HttpMessageHandler` pool, preventing socket exhaustion (a classic production bug) while still respecting DNS changes — unlike a single long-lived static `HttpClient`.

## 2.3 Typed Clients (cleanest pattern, recommended)

```csharp
// Program.cs
builder.Services.AddHttpClient<IEmployeeApiClient, EmployeeApiClient>(client =>
{
    client.BaseAddress = new Uri("https://api.example.com/");
});
```

```csharp
public interface IEmployeeApiClient
{
    Task<List<Employee>> GetEmployeesAsync();
}

public class EmployeeApiClient : IEmployeeApiClient
{
    private readonly HttpClient _httpClient;
    public EmployeeApiClient(HttpClient httpClient) => _httpClient = httpClient;   // pre-configured, injected directly

    public async Task<List<Employee>> GetEmployeesAsync()
        => await _httpClient.GetFromJsonAsync<List<Employee>>("employees");
}

// Usage - just inject IEmployeeApiClient anywhere via DI
public class EmployeeController : ControllerBase
{
    private readonly IEmployeeApiClient _client;
    public EmployeeController(IEmployeeApiClient client) => _client = client;
}
```

## 2.4 Refit (declarative, interface-based HTTP client — very popular)

```bash
dotnet add package Refit.HttpClientFactory
```

```csharp
public interface IEmployeeApi
{
    [Get("/employees")]
    Task<List<Employee>> GetEmployees();

    [Post("/employees")]
    Task<Employee> CreateEmployee([Body] Employee employee);

    [Get("/employees/{id}")]
    Task<Employee> GetEmployee(int id);
}
```

```csharp
// Program.cs
builder.Services.AddRefitClient<IEmployeeApi>()
    .ConfigureHttpClient(c => c.BaseAddress = new Uri("https://api.example.com/"));
```
**Why Refit:** No manual URL string building or JSON serialization code — just define the interface, Refit generates the implementation at compile time.

## 2.5 RestSharp (alternative popular library)

```csharp
var client = new RestClient("https://api.example.com/");
var request = new RestRequest("employees", Method.Get);
var response = await client.ExecuteAsync<List<Employee>>(request);
var employees = response.Data;
```

## 2.6 Resilience — Retry, Circuit Breaker with Polly

```bash
dotnet add package Microsoft.Extensions.Http.Polly
```

```csharp
builder.Services.AddHttpClient<IEmployeeApiClient, EmployeeApiClient>(client =>
{
    client.BaseAddress = new Uri("https://api.example.com/");
})
.AddPolicyHandler(GetRetryPolicy())
.AddPolicyHandler(GetCircuitBreakerPolicy());

static IAsyncPolicy<HttpResponseMessage> GetRetryPolicy() =>
    HttpPolicyExtensions.HandleTransientHttpError()
        .WaitAndRetryAsync(3, retryAttempt => TimeSpan.FromSeconds(Math.Pow(2, retryAttempt)));  // exponential backoff

static IAsyncPolicy<HttpResponseMessage> GetCircuitBreakerPolicy() =>
    HttpPolicyExtensions.HandleTransientHttpError()
        .CircuitBreakerAsync(5, TimeSpan.FromSeconds(30));
```

## 2.7 Comparison of .NET HTTP Calling Methods

| Method | Boilerplate | Type Safety | Best For |
|---|---|---|---|
| Raw HttpClient | High | Manual | Full control, one-off calls |
| IHttpClientFactory (named) | Medium | Manual | General-purpose, avoids socket exhaustion |
| Typed Client | Low | Good | Clean architecture, most recommended default |
| Refit | Very Low | Excellent (compile-time) | Large APIs with many endpoints |
| RestSharp | Medium | Manual | Teams already familiar with it |

---

# API Calling Methods & Token-Based Auth Across .NET Core, Angular & React (Claude)

## 3.1 What is JWT?
A JSON Web Token is a self-contained, digitally signed token with 3 parts: **Header.Payload.Signature** — carries claims (user info) that the server can verify without a database lookup on every request.

```
eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6IkpvaG4ifQ.SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c
   Header (algorithm)              Payload (claims)                       Signature (verifies integrity)
```

## 3.2 Generating a JWT Token (Login Endpoint)

```csharp
// appsettings.json
{
  "Jwt": {
    "Key": "YourSuperSecretKeyThatIsAtLeast32CharactersLong!",
    "Issuer": "MyApp",
    "Audience": "MyAppUsers",
    "ExpiryMinutes": 60
  }
}
```

```csharp
public class TokenService
{
    private readonly IConfiguration _config;
    public TokenService(IConfiguration config) => _config = config;

    public string GenerateToken(User user)
    {
        var claims = new List<Claim>
        {
            new Claim(JwtRegisteredClaimNames.Sub, user.Id.ToString()),
            new Claim(JwtRegisteredClaimNames.Email, user.Email),
            new Claim(ClaimTypes.Role, user.Role),
            new Claim(JwtRegisteredClaimNames.Jti, Guid.NewGuid().ToString())
        };

        var key = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(_config["Jwt:Key"]));
        var creds = new SigningCredentials(key, SecurityAlgorithms.HmacSha256);

        var token = new JwtSecurityToken(
            issuer: _config["Jwt:Issuer"],
            audience: _config["Jwt:Audience"],
            claims: claims,
            expires: DateTime.UtcNow.AddMinutes(double.Parse(_config["Jwt:ExpiryMinutes"])),
            signingCredentials: creds
        );

        return new JwtSecurityTokenHandler().WriteToken(token);
    }
}
```

```csharp
// AuthController.cs
[ApiController]
[Route("api/auth")]
public class AuthController : ControllerBase
{
    private readonly TokenService _tokenService;
    private readonly IUserService _userService;

    [HttpPost("login")]
    public async Task<IActionResult> Login(LoginDto dto)
    {
        var user = await _userService.ValidateCredentialsAsync(dto.Email, dto.Password);
        if (user == null) return Unauthorized(new { message = "Invalid credentials" });

        var accessToken = _tokenService.GenerateToken(user);
        var refreshToken = _tokenService.GenerateRefreshToken();

        await _userService.SaveRefreshTokenAsync(user.Id, refreshToken);

        return Ok(new { accessToken, refreshToken, expiresIn = 3600 });
    }
}
```

## 3.3 Configuring JWT Authentication Middleware

```csharp
// Program.cs
builder.Services.AddAuthentication(options =>
{
    options.DefaultAuthenticateScheme = JwtBearerDefaults.AuthenticationScheme;
    options.DefaultChallengeScheme = JwtBearerDefaults.AuthenticationScheme;
})
.AddJwtBearer(options =>
{
    options.TokenValidationParameters = new TokenValidationParameters
    {
        ValidateIssuer = true,
        ValidateAudience = true,
        ValidateLifetime = true,
        ValidateIssuerSigningKey = true,
        ValidIssuer = builder.Configuration["Jwt:Issuer"],
        ValidAudience = builder.Configuration["Jwt:Audience"],
        IssuerSigningKey = new SymmetricSecurityKey(
            Encoding.UTF8.GetBytes(builder.Configuration["Jwt:Key"]))
    };
});

builder.Services.AddAuthorization();

var app = builder.Build();

app.UseAuthentication();   // MUST come before UseAuthorization
app.UseAuthorization();
```

## 3.4 Protecting Endpoints — [Authorize]

```csharp
[Authorize]                                   // any authenticated user
[HttpGet]
public IActionResult GetEmployees() => Ok(employees);

[Authorize(Roles = "Admin")]                  // role-based
[HttpDelete("{id}")]
public IActionResult Delete(int id) { /* ... */ return NoContent(); }

[Authorize(Policy = "MinimumAge")]            // policy-based (more flexible)
[HttpGet("sensitive-data")]
public IActionResult GetSensitiveData() => Ok();
```

```csharp
// Custom Policy example
builder.Services.AddAuthorization(options =>
{
    options.AddPolicy("MinimumAge", policy =>
        policy.RequireAssertion(context =>
            context.User.HasClaim(c => c.Type == "Age" && int.Parse(c.Value) >= 18)));
});
```

## 3.5 Refresh Token Flow (why access tokens are short-lived)

```csharp
[HttpPost("refresh")]
public async Task<IActionResult> Refresh(RefreshRequestDto dto)
{
    var storedToken = await _userService.GetRefreshTokenAsync(dto.RefreshToken);
    if (storedToken == null || storedToken.ExpiresAt < DateTime.UtcNow)
        return Unauthorized(new { message = "Invalid or expired refresh token" });

    var user = await _userService.GetUserByIdAsync(storedToken.UserId);
    var newAccessToken = _tokenService.GenerateToken(user);
    var newRefreshToken = _tokenService.GenerateRefreshToken();

    await _userService.ReplaceRefreshTokenAsync(dto.RefreshToken, newRefreshToken, user.Id);

    return Ok(new { accessToken = newAccessToken, refreshToken = newRefreshToken });
}
```

**Why two tokens?**

| Token | Lifetime | Purpose |
|---|---|---|
| Access Token | Short (15-60 min) | Sent with every API request; if stolen, damage window is small |
| Refresh Token | Long (days/weeks), stored securely (DB + httpOnly cookie) | Used ONLY to get a new access token, revocable server-side |

## 3.6 Calling a Protected API from .NET (Backend-to-Backend with a Token)

```csharp
public class SecureApiClient
{
    private readonly HttpClient _httpClient;
    public SecureApiClient(HttpClient httpClient) => _httpClient = httpClient;

    public async Task<List<Employee>> GetEmployeesAsync(string accessToken)
    {
        _httpClient.DefaultRequestHeaders.Authorization =
            new AuthenticationHeaderValue("Bearer", accessToken);

        var response = await _httpClient.GetAsync("employees");
        response.EnsureSuccessStatusCode();
        return await response.Content.ReadFromJsonAsync<List<Employee>>();
    }
}
```

### Machine-to-Machine Auth (Client Credentials Flow, no user involved)

```csharp
// Getting a token using client_id/client_secret (e.g., calling Azure AD protected API)
var tokenClient = new HttpClient();
var tokenResponse = await tokenClient.PostAsync("https://login.microsoftonline.com/{tenant}/oauth2/v2.0/token",
    new FormUrlEncodedContent(new Dictionary<string, string>
    {
        { "client_id", clientId },
        { "client_secret", clientSecret },
        { "scope", "api://myapi/.default" },
        { "grant_type", "client_credentials" }
    }));
var token = (await tokenResponse.Content.ReadFromJsonAsync<TokenResponse>()).AccessToken;
```

---

# API Calling Methods & Token-Based Auth Across .NET Core, Angular & React (Claude)

## 4.1 HttpClient Setup

```typescript
// main.ts (standalone)
bootstrapApplication(AppComponent, {
  providers: [provideHttpClient(withInterceptors([authInterceptor, errorInterceptor]))]
});
```

## 4.2 Basic CRUD Calls

```typescript
@Injectable({ providedIn: 'root' })
export class EmployeeService {
  private http = inject(HttpClient);
  private apiUrl = 'https://api.example.com/employees';

  getAll(): Observable<Employee[]> {
    return this.http.get<Employee[]>(this.apiUrl);
  }
  getById(id: number): Observable<Employee> {
    return this.http.get<Employee>(`${this.apiUrl}/${id}`);
  }
  create(employee: Employee): Observable<Employee> {
    return this.http.post<Employee>(this.apiUrl, employee);
  }
  update(id: number, employee: Employee): Observable<Employee> {
    return this.http.put<Employee>(`${this.apiUrl}/${id}`, employee);
  }
  delete(id: number): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/${id}`);
  }
}
```

## 4.3 Auth Service (Login, Store Tokens)

```typescript
@Injectable({ providedIn: 'root' })
export class AuthService {
  private http = inject(HttpClient);
  private tokenKey = 'accessToken';
  private refreshKey = 'refreshToken';

  login(email: string, password: string): Observable<AuthResponse> {
    return this.http.post<AuthResponse>('https://api.example.com/auth/login', { email, password }).pipe(
      tap(response => {
        localStorage.setItem(this.tokenKey, response.accessToken);
        localStorage.setItem(this.refreshKey, response.refreshToken);
      })
    );
  }

  refreshToken(): Observable<AuthResponse> {
    const refreshToken = localStorage.getItem(this.refreshKey);
    return this.http.post<AuthResponse>('https://api.example.com/auth/refresh', { refreshToken }).pipe(
      tap(response => {
        localStorage.setItem(this.tokenKey, response.accessToken);
        localStorage.setItem(this.refreshKey, response.refreshToken);
      })
    );
  }

  logout(): void {
    localStorage.removeItem(this.tokenKey);
    localStorage.removeItem(this.refreshKey);
  }

  getToken(): string | null { return localStorage.getItem(this.tokenKey); }
  isLoggedIn(): boolean { return !!this.getToken(); }
}
```

## 4.4 Auth Interceptor (Automatically Attach Token to Every Request)

```typescript
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const authService = inject(AuthService);
  const token = authService.getToken();

  if (token) {
    const cloned = req.clone({
      setHeaders: { Authorization: `Bearer ${token}` }
    });
    return next(cloned);
  }
  return next(req);
};
```

## 4.5 Error Interceptor (Auto-Refresh on 401)

```typescript
export const errorInterceptor: HttpInterceptorFn = (req, next) => {
  const authService = inject(AuthService);
  const router = inject(Router);

  return next(req).pipe(
    catchError(error => {
      if (error.status === 401) {
        return authService.refreshToken().pipe(
          switchMap(response => {
            const clonedReq = req.clone({
              setHeaders: { Authorization: `Bearer ${response.accessToken}` }
            });
            return next(clonedReq);   // retry the original request with new token
          }),
          catchError(refreshError => {
            authService.logout();
            router.navigate(['/login']);
            return throwError(() => refreshError);
          })
        );
      }
      return throwError(() => error);
    })
  );
};
```

## 4.6 Route Guard (Protect Angular Routes)

```typescript
export const authGuard: CanActivateFn = () => {
  const authService = inject(AuthService);
  const router = inject(Router);

  if (authService.isLoggedIn()) return true;
  router.navigate(['/login']);
  return false;
};

// app.routes.ts
{ path: 'employees', component: EmployeeListComponent, canActivate: [authGuard] }
```

## 4.7 Login Component

```typescript
export class LoginComponent {
  private authService = inject(AuthService);
  private router = inject(Router);
  email = '';
  password = '';
  errorMessage = '';

  login() {
    this.authService.login(this.email, this.password).subscribe({
      next: () => this.router.navigate(['/dashboard']),
      error: () => this.errorMessage = 'Invalid email or password'
    });
  }
}
```

---

# API Calling Methods & Token-Based Auth Across .NET Core, Angular & React (Claude)

## 5.1 Fetch API — Basic CRUD

```jsx
const API_URL = 'https://api.example.com/employees';

async function getEmployees() {
  const res = await fetch(API_URL);
  if (!res.ok) throw new Error('Failed to fetch');
  return res.json();
}

async function createEmployee(employee) {
  const res = await fetch(API_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(employee)
  });
  return res.json();
}
```

## 5.2 Axios (more common in real projects — auto JSON parsing, interceptors built-in)

```bash
npm install axios
```

```jsx
// api/axiosInstance.js
import axios from 'axios';

const axiosInstance = axios.create({
  baseURL: 'https://api.example.com',
  headers: { 'Content-Type': 'application/json' }
});

export default axiosInstance;
```

```jsx
// api/employeeApi.js
import axiosInstance from './axiosInstance';

export const getEmployees = () => axiosInstance.get('/employees').then(res => res.data);
export const getEmployee = (id) => axiosInstance.get(`/employees/${id}`).then(res => res.data);
export const createEmployee = (data) => axiosInstance.post('/employees', data).then(res => res.data);
export const updateEmployee = (id, data) => axiosInstance.put(`/employees/${id}`, data).then(res => res.data);
export const deleteEmployee = (id) => axiosInstance.delete(`/employees/${id}`);
```

## 5.3 Auth Service (Login & Token Storage)

```jsx
// api/authApi.js
import axiosInstance from './axiosInstance';

export async function login(email, password) {
  const res = await axiosInstance.post('/auth/login', { email, password });
  localStorage.setItem('accessToken', res.data.accessToken);
  localStorage.setItem('refreshToken', res.data.refreshToken);
  return res.data;
}

export function logout() {
  localStorage.removeItem('accessToken');
  localStorage.removeItem('refreshToken');
}

export function getToken() {
  return localStorage.getItem('accessToken');
}
```

## 5.4 Axios Interceptor (Attach Token + Auto-Refresh on 401)

```jsx
// api/axiosInstance.js (extended)
axiosInstance.interceptors.request.use(config => {
  const token = localStorage.getItem('accessToken');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

axiosInstance.interceptors.response.use(
  response => response,
  async error => {
    const originalRequest = error.config;

    if (error.response?.status === 401 && !originalRequest._retry) {
      originalRequest._retry = true;
      try {
        const refreshToken = localStorage.getItem('refreshToken');
        const { data } = await axios.post('https://api.example.com/auth/refresh', { refreshToken });
        localStorage.setItem('accessToken', data.accessToken);
        originalRequest.headers.Authorization = `Bearer ${data.accessToken}`;
        return axiosInstance(originalRequest);   // retry original request with new token
      } catch (refreshError) {
        localStorage.clear();
        window.location.href = '/login';
        return Promise.reject(refreshError);
      }
    }
    return Promise.reject(error);
  }
);
```

## 5.5 Using React Query with the API layer (recommended for real apps)

```jsx
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { getEmployees, createEmployee } from '../api/employeeApi';

function EmployeeList() {
  const { data: employees, isLoading, error } = useQuery({
    queryKey: ['employees'],
    queryFn: getEmployees
  });

  const queryClient = useQueryClient();
  const addMutation = useMutation({
    mutationFn: createEmployee,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['employees'] })
  });

  if (isLoading) return <p>Loading...</p>;
  if (error) return <p>Error loading employees</p>;

  return (
    <div>
      <button onClick={() => addMutation.mutate({ name: 'New Employee' })}>Add</button>
      <ul>{employees.map(e => <li key={e.id}>{e.name}</li>)}</ul>
    </div>
  );
}
```

## 5.6 Auth Context (React) — Global Auth State

```jsx
const AuthContext = createContext();

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [isAuthenticated, setIsAuthenticated] = useState(!!localStorage.getItem('accessToken'));

  const loginUser = async (email, password) => {
    const data = await login(email, password);
    setUser(data.user);
    setIsAuthenticated(true);
  };

  const logoutUser = () => {
    logout();
    setUser(null);
    setIsAuthenticated(false);
  };

  return (
    <AuthContext.Provider value={{ user, isAuthenticated, loginUser, logoutUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
```

## 5.7 Protected Route (React Router)

```jsx
function ProtectedRoute({ children }) {
  const { isAuthenticated } = useAuth();
  return isAuthenticated ? children : <Navigate to="/login" />;
}

// Usage
<Route path="/dashboard" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
```

## 5.8 Login Component

```jsx
function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const { loginUser } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      await loginUser(email, password);
      navigate('/dashboard');
    } catch {
      setError('Invalid email or password');
    }
  };

  return (
    <form onSubmit={handleSubmit}>
      <input value={email} onChange={e => setEmail(e.target.value)} placeholder="Email" />
      <input type="password" value={password} onChange={e => setPassword(e.target.value)} placeholder="Password" />
      {error && <p>{error}</p>}
      <button type="submit">Login</button>
    </form>
  );
}
```

---

# API Calling Methods & Token-Based Auth Across .NET Core, Angular & React (Claude)

| Storage Option | XSS Risk | CSRF Risk | Notes |
|---|---|---|---|
| localStorage | High (any injected JS can read it) | Low | Common but least secure; avoid for high-security apps |
| sessionStorage | High | Low | Same XSS risk, cleared when tab closes |
| httpOnly Cookie | Low (JS cannot read it) | Higher (needs CSRF token/SameSite protection) | Most secure option, but requires backend cookie support |
| In-memory (JS variable) | Lowest | Low | Safest against XSS, but lost on page refresh (needs refresh-token-in-cookie fallback) |

**Best practice for high-security apps:** Store the access token in memory (React state / Angular service variable), and the refresh token in an `httpOnly`, `Secure`, `SameSite=Strict` cookie — combines XSS resistance with persistence across reloads.

```csharp
// .NET Core - setting a refresh token as httpOnly cookie
Response.Cookies.Append("refreshToken", refreshToken, new CookieOptions
{
    HttpOnly = true,
    Secure = true,
    SameSite = SameSiteMode.Strict,
    Expires = DateTimeOffset.UtcNow.AddDays(7)
});
```

---

# API Calling Methods & Token-Based Auth Across .NET Core, Angular & React (Claude)

```csharp
// .NET Core - Program.cs
builder.Services.AddCors(options =>
{
    options.AddPolicy("AllowFrontend", policy =>
        policy.WithOrigins("https://myfrontend.com")
              .AllowAnyMethod()
              .AllowAnyHeader()
              .AllowCredentials());   // required if sending cookies (httpOnly refresh token)
});

app.UseCors("AllowFrontend");
```
**Note:** CORS is enforced by the BROWSER, not the server — it protects users from malicious sites making unauthorized requests using their credentials, not the API itself from attackers using tools like Postman.

---

# API Calling Methods & Token-Based Auth Across .NET Core, Angular & React (Claude)

```
1. User submits login form (Angular/React)
2. Frontend POSTs credentials to /api/auth/login (.NET Core)
3. .NET Core validates credentials, generates JWT access token + refresh token
4. Frontend stores access token (memory/localStorage) and refresh token (httpOnly cookie ideally)
5. Frontend attaches "Authorization: Bearer <token>" header via interceptor on every subsequent request
6. .NET Core's JWT middleware validates the token signature, expiry, issuer, audience on each request
7. If valid, [Authorize] attribute allows the request through; controller executes
8. If token expired (401), frontend interceptor automatically calls /api/auth/refresh
9. New access token received, original failed request is automatically retried
10. If refresh token also invalid/expired, user is redirected to login
```

---

## Final Interview Tips

1. Be ready to explain **why we use IHttpClientFactory instead of `new HttpClient()`** — socket exhaustion is a classic gotcha question.
2. Know the **full JWT structure** (Header.Payload.Signature) and what each part does.
3. Explain **why access tokens are short-lived and refresh tokens are long-lived** — a very common security question.
4. Be able to draw/explain the **401 → auto-refresh → retry** interceptor flow in either Angular or React — shows practical, production-level understanding.
5. Know the **difference between 401 and 403** cold — asked constantly.
6. Understand **where to safely store tokens** and the XSS/CSRF trade-offs of each option.

<!-- examples:start -->
## More examples & practice

This guide shows JWT login and a refresh endpoint, but it leaves out how refresh tokens are made and protected, how to avoid refresh races in Angular and React, what a CORS preflight looks like, and the HTTP features behind 304/412 and gRPC. These examples cover those parts.

### Example 1 — Refresh tokens: generate, store hashed, rotate and detect reuse
The note calls `GenerateRefreshToken()` and `ReplaceRefreshTokenAsync()` without showing them. A refresh token is a random string, never a JWT, and the database should store only its hash.
```csharp
public class RefreshToken
{
    public int Id { get; set; }
    public int UserId { get; set; }
    public string TokenHash { get; set; } = "";
    public DateTime ExpiresAt { get; set; }
    public DateTime? RevokedAt { get; set; }
}

public static class RefreshTokens
{
    public static string Generate() =>
        Convert.ToBase64String(RandomNumberGenerator.GetBytes(64));        // 512 bits of randomness

    public static string Hash(string token) =>
        Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(token)));
}

app.MapPost("/api/auth/refresh", async (RefreshRequest req, AppDb db, TokenService tokens) =>
{
    var hash = RefreshTokens.Hash(req.RefreshToken);
    var stored = await db.RefreshTokens.SingleOrDefaultAsync(t => t.TokenHash == hash);
    if (stored is null) return Results.Unauthorized();

    if (stored.RevokedAt is not null)
    {
        // An old token is being used again: it was probably stolen. Revoke the whole family.
        await db.RefreshTokens
            .Where(t => t.UserId == stored.UserId && t.RevokedAt == null)
            .ExecuteUpdateAsync(s => s.SetProperty(t => t.RevokedAt, DateTime.UtcNow));
        return Results.Unauthorized();
    }
    if (stored.ExpiresAt < DateTime.UtcNow) return Results.Unauthorized();

    var user = await db.Users.FindAsync(stored.UserId);
    var newRefresh = RefreshTokens.Generate();

    stored.RevokedAt = DateTime.UtcNow;                                    // one-time use
    db.RefreshTokens.Add(new RefreshToken
    {
        UserId = stored.UserId,
        TokenHash = RefreshTokens.Hash(newRefresh),
        ExpiresAt = DateTime.UtcNow.AddDays(7)
    });
    await db.SaveChangesAsync();

    return Results.Ok(new { accessToken = tokens.GenerateToken(user!), refreshToken = newRefresh });
});

public record RefreshRequest(string RefreshToken);
```
```text
POST /api/auth/refresh  (token A)   -> 200  new access token + token B   (A is now revoked)
POST /api/auth/refresh  (token B)   -> 200  new access token + token C
POST /api/auth/refresh  (token A)   -> 401  reuse detected, all tokens of the user revoked
```
**Why it matters:** if the database leaks, hashed refresh tokens cannot be used. Rotation plus reuse detection limits what a stolen token can do.

### Example 2 — Angular: one refresh for many parallel 401 responses
The note's error interceptor calls `refreshToken()` for every failed request. When a page fires five calls with an expired token, that means five refreshes, and with rotation the later ones would fail. Share one refresh among them.
```ts
import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { Observable, catchError, finalize, map, shareReplay, switchMap, throwError } from 'rxjs';
import { AuthService } from './auth.service';

let refreshInFlight$: Observable<string> | null = null;

export const errorInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthService);
  const router = inject(Router);

  return next(req).pipe(
    catchError((err: HttpErrorResponse) => {
      // Do not try to refresh when the refresh/login call itself failed
      if (err.status !== 401 || req.url.includes('/api/auth/')) {
        return throwError(() => err);
      }

      refreshInFlight$ ??= auth.refreshToken().pipe(
        map(res => res.accessToken),
        finalize(() => (refreshInFlight$ = null)),
        shareReplay(1)                       // all waiting requests get the same result
      );

      return refreshInFlight$.pipe(
        switchMap(token =>
          next(req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }))),
        catchError(refreshErr => {
          auth.logout();
          router.navigate(['/login']);
          return throwError(() => refreshErr);
        })
      );
    })
  );
};
```
Network log when the token has expired and the page loads three lists:
```text
GET /api/orders      401
GET /api/customers   401
GET /api/products    401
POST /api/auth/refresh 200      <- only ONE refresh
GET /api/orders      200  (retry)
GET /api/customers   200  (retry)
GET /api/products    200  (retry)
```
**Why it matters:** the guard `req.url.includes('/api/auth/')` also prevents an infinite loop if the refresh call returns 401.

### Example 3 — React: the same single-flight refresh with axios
The note says axios "auto-refreshes on 401". This version makes sure only one refresh runs and each request is retried only once.
```tsx
import axios, { InternalAxiosRequestConfig } from 'axios';

export const api = axios.create({ baseURL: '/api', withCredentials: true });

let accessToken = '';                       // kept in memory, not localStorage
export const setAccessToken = (t: string) => { accessToken = t; };

api.interceptors.request.use(config => {
  if (accessToken) config.headers.Authorization = `Bearer ${accessToken}`;
  return config;
});

let refreshPromise: Promise<string> | null = null;
type RetryConfig = InternalAxiosRequestConfig & { _retry?: boolean };

api.interceptors.response.use(
  res => res,
  async error => {
    const original = error.config as RetryConfig;
    if (error.response?.status !== 401 || original._retry || original.url?.includes('/auth/')) {
      throw error;
    }
    original._retry = true;                 // retry only once

    // The refresh token is an httpOnly cookie, so the body is empty
    refreshPromise ??= axios
      .post<{ accessToken: string }>('/api/auth/refresh', null, { withCredentials: true })
      .then(r => { setAccessToken(r.data.accessToken); return r.data.accessToken; })
      .finally(() => { refreshPromise = null; });

    const token = await refreshPromise;
    original.headers.Authorization = `Bearer ${token}`;
    return api(original);                   // replay the failed request
  }
);
```
**Why it matters:** a shared promise is the simplest "lock". Storing the access token in a module variable follows the note's Part 6 advice (memory for access token, cookie for refresh token).

### Example 4 — What a CORS preflight really looks like
The note says CORS is enforced by the browser and shows the policy. Seeing the raw requests explains why `OPTIONS` calls appear and why a wrong policy fails.
```csharp
builder.Services.AddCors(o => o.AddPolicy("AllowFrontend", p => p
    .WithOrigins("https://myfrontend.com")
    .WithMethods("GET", "POST", "PUT", "DELETE")
    .WithHeaders("Authorization", "Content-Type")
    .AllowCredentials()
    .SetPreflightMaxAge(TimeSpan.FromMinutes(10))));    // browser caches the answer

app.UseCors("AllowFrontend");     // after UseRouting, before UseAuthentication/UseAuthorization
```
For a JSON `POST` with an `Authorization` header from `https://myfrontend.com`, the browser first sends a preflight:
```text
OPTIONS /api/employees HTTP/1.1
Origin: https://myfrontend.com
Access-Control-Request-Method: POST
Access-Control-Request-Headers: authorization,content-type

HTTP/1.1 204 No Content
Access-Control-Allow-Origin: https://myfrontend.com
Access-Control-Allow-Methods: GET,POST,PUT,DELETE
Access-Control-Allow-Headers: Authorization,Content-Type
Access-Control-Allow-Credentials: true
Access-Control-Max-Age: 600
```
Only after this succeeds does the browser send the real `POST`.

**Why it matters:** the preflight is sent because of the custom `Authorization` header and JSON content type. If your authentication middleware rejects `OPTIONS` with 401, CORS looks "broken", so `UseCors` must run before `UseAuthentication`.

> [!WARNING]
> `AllowAnyOrigin()` together with `AllowCredentials()` is not allowed. ASP.NET Core throws an `InvalidOperationException` when the policy is built. List the exact origins instead.

### Example 5 — ETag, 304 and 412: caching and safe updates
The note lists 304 and 409 in the status table. Here they are in action with a validator header, so clients can cache and avoid overwriting each other's edits.
```csharp
var employees = new Dictionary<int, Employee> { [1] = new(1, "Asha", Version: 1) };

app.MapGet("/employees/{id:int}", (int id, HttpContext ctx) =>
{
    if (!employees.TryGetValue(id, out var e)) return Results.NotFound();

    var etag = $"\"{e.Version}\"";
    if (ctx.Request.Headers.IfNoneMatch == etag)
        return Results.StatusCode(StatusCodes.Status304NotModified);   // no body sent

    ctx.Response.Headers.ETag = etag;
    return Results.Ok(e);
});

app.MapPut("/employees/{id:int}", (int id, EmployeeUpdate dto, HttpContext ctx) =>
{
    if (!employees.TryGetValue(id, out var current)) return Results.NotFound();

    // Optimistic concurrency: the client must say which version it edited
    if (ctx.Request.Headers.IfMatch != $"\"{current.Version}\"")
        return Results.StatusCode(StatusCodes.Status412PreconditionFailed);

    var updated = current with { Name = dto.Name, Version = current.Version + 1 };
    employees[id] = updated;
    ctx.Response.Headers.ETag = $"\"{updated.Version}\"";
    return Results.Ok(updated);
});

public record Employee(int Id, string Name, int Version);
public record EmployeeUpdate(string Name);
```
```text
GET /employees/1                          -> 200  ETag: "1"   {"id":1,"name":"Asha","version":1}
GET /employees/1  If-None-Match: "1"      -> 304  (empty body)
PUT /employees/1  If-Match: "1"  {"name":"Asha K"}  -> 200  ETag: "2"
PUT /employees/1  If-Match: "1"  {"name":"Other"}   -> 412  (someone else changed it first)
```
**Why it matters:** `304` saves bandwidth, and `If-Match` turns PUT into a safe "update only if unchanged" operation. This is the HTTP version of EF Core's concurrency token.

### Example 6 — gRPC: the "fastest" option from the comparison table
The REST vs gRPC table says gRPC uses Protobuf over HTTP/2, but there is no code. A contract, a server and a client look like this.
```protobuf
// Protos/employee.proto
syntax = "proto3";
option csharp_namespace = "EmployeeGrpc";

service EmployeeService {
  rpc GetEmployee (EmployeeRequest) returns (EmployeeReply);
}
message EmployeeRequest { int32 id = 1; }
message EmployeeReply   { int32 id = 1; string name = 2; }
```
```csharp
// Server: add <Protobuf Include="Protos\employee.proto" GrpcServices="Server" /> in the .csproj
public class EmployeeGrpcService : EmployeeService.EmployeeServiceBase
{
    public override Task<EmployeeReply> GetEmployee(EmployeeRequest request, ServerCallContext context) =>
        Task.FromResult(new EmployeeReply { Id = request.Id, Name = "Asha" });
}

// Program.cs (server)
builder.Services.AddGrpc();
app.MapGrpcService<EmployeeGrpcService>();

// Client project: GrpcServices="Client" and package Grpc.Net.ClientFactory
builder.Services.AddGrpcClient<EmployeeService.EmployeeServiceClient>(o =>
    o.Address = new Uri("https://localhost:5001"));

// Usage
var reply = await client.GetEmployeeAsync(new EmployeeRequest { Id = 7 });
Console.WriteLine($"{reply.Id}: {reply.Name}");
```
```text
7: Asha
```
**Why it matters:** the `.proto` file is the contract, and both sides get strongly typed generated classes. gRPC is a good fit between your own microservices, but browsers cannot call it directly without gRPC-Web.

### Practice
1. In the login code, `ExpiryMinutes` is 60. Which line of the JWT middleware setup makes the API reject the token at minute 61, and which claim is checked?
   **Answer:** `ValidateLifetime = true`. It checks the `exp` claim (and `nbf`). Note that the default `ClockSkew` adds 5 minutes of tolerance, so set `ClockSkew = TimeSpan.Zero` for strict timing.
2. Set the refresh token cookie so it is only sent to the refresh endpoint.
   **Answer:**
   ```csharp
   Response.Cookies.Append("refreshToken", token, new CookieOptions
   {
       HttpOnly = true, Secure = true, SameSite = SameSiteMode.Strict,
       Path = "/api/auth/refresh",
       Expires = DateTimeOffset.UtcNow.AddDays(7)
   });
   ```
3. Why should `UseCors` come before `UseAuthentication`?
   **Answer:** the preflight `OPTIONS` request has no `Authorization` header. If authentication or authorization runs first it can answer 401 and the browser blocks the real request.
<!-- examples:end -->
