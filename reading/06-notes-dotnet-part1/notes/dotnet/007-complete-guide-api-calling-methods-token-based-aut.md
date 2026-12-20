<!-- part: Complete guides -->
# Complete Guide — API Calling Methods & Token-Based Auth (.NET Core, Angular, Rea (Claude)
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

# PART 1: REST & HTTP PROTOCOL FUNDAMENTALS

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

# PART 2: CALLING APIs FROM .NET CORE (Server-Side / Backend-to-Backend)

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

# PART 3: JWT TOKEN-BASED AUTHENTICATION IN .NET CORE (Building the API Side)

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

# PART 4: CALLING APIs FROM ANGULAR (Frontend)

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

# PART 5: CALLING APIs FROM REACT (Frontend)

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

# PART 6: TOKEN STORAGE — SECURITY CONSIDERATIONS (Applies to Angular & React)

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

# PART 7: CORS (Cross-Origin Resource Sharing) — Required When Frontend & API Are on Different Origins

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

# PART 8: FULL END-TO-END FLOW SUMMARY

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
