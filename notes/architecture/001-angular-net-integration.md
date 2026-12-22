<!-- part: Frontend and Backend Integration -->
# Angular + .NET Integration — Security, Dependencies & API Communication
> From your notes · Welcome! · updated 18 Feb 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> How to wire an Angular SPA to a .NET API securely: Angular sanitizes and sends XSRF headers, .NET validates JWTs and enforces policies, and both sides communicate over typed HTTP calls.

```mermaid
sequenceDiagram
    participant U as User
    participant A as Angular SPA
    participant I as HTTP Interceptor
    participant API as .NET API
    U->>A: Login credentials
    A->>API: POST /auth/login
    API-->>A: JWT access token
    A->>I: Call protected endpoint
    I->>API: Request with Bearer token
    API->>API: Validate JWT and policy
    API-->>A: 200 data or 401/403
```

### Key points
- **XSS protection**: Angular treats all bound values as untrusted and sanitizes them; bypassSecurityTrust* is a last resort.
- **CSP**: send Content-Security-Policy headers with nonces from the web server.
- **XSRF**: HttpClient copies the XSRF-TOKEN cookie into the X-XSRF-TOKEN header on mutating requests.
- **JWT bearer**: .NET validates issuer, audience, lifetime and signing key in AddJwtBearer.
- **Policies**: AddAuthorization policies (for example RequireRole Admin) guard endpoints declaratively.
- **Interceptors**: attach the token and handle 401 centrally on the Angular side.
- **AOT and Trusted Types**: use AOT in production and enable Trusted Types.
- **Secrets**: keep the signing key out of source control (user secrets or Key Vault).

### Quick example
```csharp
builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(o => o.TokenValidationParameters = new TokenValidationParameters
    {
        ValidateIssuer = true, ValidateAudience = true,
        ValidateLifetime = true, ValidateIssuerSigningKey = true
    });
builder.Services.AddAuthorization(o =>
    o.AddPolicy("ElevatedRights", p => p.RequireRole("Admin")));
app.MapGet("/admin", () => "ok").RequireAuthorization("ElevatedRights");
// no token -> 401, wrong role -> 403
```

> [!TIP]
> Do not store JWTs in localStorage if you can avoid it; prefer HttpOnly cookies or short-lived tokens, and explain the XSS trade-off.
<!-- visual:end -->

Perfect! Now I have comprehensive information. Let me create a detailed response covering all aspects of Angular and .NET integration, security, dependency management, and API communication.

Complete Guide: Angular and .NET Integration - Security, Dependencies, and API Communication

Based on the latest information, here's everything you need to know about implementing Angular applications with .NET backends:

🔒 1. SECURITY IMPLEMENTATION

Angular Security

Angular provides built-in security protections against common web vulnerabilities:

Cross-Site Scripting (XSS) Prevention
- Automatic Sanitization: Angular treats all values as untrusted by default and sanitizes them before inserting into the DOM
- Security Contexts: HTML, Style, URL, and Resource URL contexts with different sanitization rules
- DomSanitizer Service: For bypassing sanitization when needed (use carefully):
  - bypassSecurityTrustHtml()
  - bypassSecurityTrustScript()
  - bypassSecurityTrustStyle()
  - bypassSecurityTrustUrl()
  - bypassSecurityTrustResourceUrl()

Content Security Policy (CSP)
Configure your web server to return appropriate CSP headers:
default-src 'self'; 
style-src 'self' 'nonce-randomNonceGoesHere'; 
script-src 'self' 'nonce-randomNonceGoesHere';

XSRF/CSRF Protection
Angular's HttpClient automatically implements XSRF protection:
- Reads token from XSRF-TOKEN cookie
- Sets it as X-XSRF-TOKEN HTTP header
- Protects all mutating requests (POST, PUT, DELETE)
- Configure custom names using withXsrfConfiguration()

Best Security Practices
1. Keep Angular libraries updated
2. Use AOT (Ahead-of-Time) template compiler in production
3. Avoid Angular APIs marked as "Security Risk"
4. Enable Trusted Types enforcement
5. Never create templates by concatenating user input

Angular Security Documentation

.NET Core Security

Authentication & Authorization
// Program.cs - JWT Authentication Setup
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
        ValidIssuer = configuration["JWT:ValidIssuer"],
        ValidAudience = configuration["JWT:ValidAudience"],
        IssuerSigningKey = new SymmetricSecurityKey(
            Encoding.UTF8.GetBytes(configuration["JWT:Secret"]))
    };
});

// Add Authorization with Policies
builder.Services.AddAuthorization(options =>
{
    options.AddPolicy("StandardRights", policy => 
        policy.RequireRole("User", "Admin"));
    options.AddPolicy("ElevatedRights", policy => 
        policy.RequireRole("Admin"));
});

CORS Configuration
var MyAllowSpecificOrigins = "_myAllowSpecificOrigins";

builder.Services.AddCors(options =>
{
    options.AddPolicy(name: MyAllowSpecificOrigins,
        policy =>
        {
            policy.WithOrigins("http://localhost:4200")
                  .AllowAnyHeader()
                  .AllowAnyMethod()
                  .AllowCredentials();
        });
});

var app = builder.Build();
app.UseCors(MyAllowSpecificOrigins);

Important: Place UseCors() between UseRouting() and UseEndpoints()/UseAuthorization().

Microsoft CORS Documentation

🔗 2. DEPENDENCY INJECTION

Angular Dependency Injection

Angular's DI system allows you to inject services, values, and functions throughout your application:

Creating Services
import { Injectable } from '@angular/core';

@Injectable({
  providedIn: 'root'  // Singleton across entire app
})
export class AuthService {
  private token: string = '';
  
  constructor(private http: HttpClient) {}
  
  login(credentials: LoginDto) {
    return this.http.post('/api/auth/login', credentials);
  }
}

Injecting Dependencies
import { Component, inject } from '@angular/core';
import { Router } from '@angular/router';
import { AuthService } from './auth.service';

@Component({
  selector: 'app-login',
  template: Login
})
export class LoginComponent {
  // Modern approach using inject()
  private authService = inject(AuthService);
  private router = inject(Router);
  
  // OR constructor injection
  constructor(
    private authService: AuthService,
    private router: Router
  ) {}
  
  login() {
    this.authService.login(credentials).subscribe({
      next: (response) => this.router.navigate(['/dashboard']),
      error: (error) => console.error('Login failed', error)
    });
  }
}

Dependency Injection Hierarchy
- Root Level: providedIn: 'root' - Single instance for entire app
- Module Level: Provided in specific NgModule
- Component Level: Provided in component's providers array

Angular DI Documentation

.NET Dependency Injection

.NET Core has built-in DI container with three service lifetimes:

Service Lifetimes
// Transient - New instance every time
builder.Services.AddTransient();

// Scoped - One instance per HTTP request
builder.Services.AddScoped();

// Singleton - One instance for entire application
builder.Services.AddSingleton();

Registering Services
// Register custom services
builder.Services.AddScoped();
builder.Services.AddScoped();

// Register DbContext
builder.Services.AddDbContext(options =>
    options.UseNpgsql(builder.Configuration.GetConnectionString("DefaultConnection")));

// Register Identity
builder.Services.AddIdentity()
    .AddEntityFrameworkStores()
    .AddDefaultTokenProviders();

Constructor Injection
[ApiController]
[Route("api/[controller]")]
public class AuthController : ControllerBase
{
    private readonly IAuthService _authService;
    private readonly ILogger _logger;
    
    public AuthController(
        IAuthService authService, 
        ILogger logger)
    {
        _authService = authService;
        _logger = logger;
    }
    
    [HttpPost("login")]
    public async Task Login(LoginDto request)
    {
        var result = await _authService.LoginAsync(request);
        return Ok(result);
    }
}

🌐 3. API COMMUNICATION BETWEEN ANGULAR AND .NET

Angular Side - Making API Calls

HttpClient Setup
// app.config.ts (Angular 17+)
import { provideHttpClient, withInterceptors } from '@angular/common/http';

export const appConfig: ApplicationConfig = {
  providers: [
    provideHttpClient(
      withInterceptors([authInterceptor])
    )
  ]
};

Creating API Client Services
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../environments/environment';

@Injectable({
  providedIn: 'root'
})
export class AuthClient {
  private http = inject(HttpClient);
  private baseUrl = environment.apiUrl;
  
  login(request: LoginRequest): Observable {
    return this.http.post(
      ${this.baseUrl}/api/auth/login, 
      request
    );
  }
  
  register(request: RegisterRequest): Observable {
    return this.http.post(
      ${this.baseUrl}/api/auth/register, 
      request
    );
  }
  
  refreshToken(request: RefreshTokenDto): Observable {
    return this.http.post(
      ${this.baseUrl}/api/auth/refresh-token, 
      request
    );
  }
}

Token Interceptor
import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { AuthService } from './auth.service';

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const authService = inject(AuthService);
  const token = authService.getToken();
  
  if (token) {
    const clonedRequest = req.clone({
      setHeaders: {
        Authorization: Bearer ${token}
      }
    });
    return next(clonedRequest);
  }
  
  return next(req);
};

Error Handling Interceptor
import { HttpInterceptorFn, HttpErrorResponse } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError, switchMap } from 'rxjs';

export const errorInterceptor: HttpInterceptorFn = (req, next) => {
  const router = inject(Router);
  const authService = inject(AuthService);
  
  return next(req).pipe(
    catchError((error: HttpErrorResponse) => {
      if (error.status === 401) {
        // Try to refresh token
        return authService.refreshToken().pipe(
          switchMap((newToken) => {
            const clonedRequest = req.clone({
              setHeaders: { Authorization: Bearer ${newToken} }
            });
            return next(clonedRequest);
          }),
          catchError(() => {
            authService.logout();
            router.navigate(['/login']);
            return throwError(() => error);
          })
        );
      }
      
      if (error.status === 403) {
        alert('You do not have permission');
      }
      
      if (error.status === 500) {
        alert('Internal server error');
      }
      
      return throwError(() => error);
    })
  );
};

Environment Configuration
// environment.ts
export const environment = {
  production: false,
  apiUrl: 'https://localhost:5001'
};

// environment.prod.ts
export const environment = {
  production: true,
  apiUrl: 'https://api.yourapp.com'
};

.NET Side - API Controllers

Controller Setup
[ApiController]
[Route("api/[controller]")]
public class AuthController : ControllerBase
{
    private readonly IMediator _mediator;
    
    public AuthController(IMediator mediator)
    {
        _mediator = mediator;
    }
    
    [AllowAnonymous]
    [HttpPost("login")]
    [ProducesResponseType(typeof(LoginResponseDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    public async Task Login([FromBody] LoginRequestDto request)
    {
        var command = new LoginUserCommand { Request = request };
        var response = await _mediator.Send(command);
        return Ok(response);
    }
    
    [AllowAnonymous]
    [HttpPost("register")]
    public async Task Register([FromBody] RegisterRequestDto request)
    {
        var command = new RegisterUserCommand { Request = request };
        var response = await _mediator.Send(command);
        return Ok(response);
    }
    
    [AllowAnonymous]
    [HttpPost("refresh-token")]
    public async Task RefreshToken([FromBody] RefreshTokenDto request)
    {
        var command = new RefreshTokenCommand { Request = request };
        var response = await _mediator.Send(command);
        return Ok(response);
    }
    
    [Authorize(Policy = "StandardRights")]
    [HttpGet("profile")]
    public IActionResult GetProfile()
    {
        var userId = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
        return Ok(new { UserId = userId });
    }
}

Routing Configuration
// Program.cs
var app = builder.Build();

app.UseHttpsRedirection();
app.UseStaticFiles();
app.UseRouting();

// Important order!
app.UseCors(MyAllowSpecificOrigins);
app.UseAuthentication();  // Must come before Authorization
app.UseAuthorization();

app.MapControllers();
app.Run();

🔐 4. COMPLETE AUTHENTICATION FLOW

JWT Token Implementation

Token Generation (.NET)
public class AuthService : IAuthService
{
    private readonly IConfiguration _configuration;
    private readonly UserManager _userManager;
    
    public async Task CreateToken(User user)
    {
        var claims = await GetClaims(user);
        
        var key = new SymmetricSecurityKey(
            Encoding.UTF8.GetBytes(_configuration["JWT:Secret"]));
        var credentials = new SigningCredentials(key, SecurityAlgorithms.HmacSha256);
        
        var token = new JwtSecurityToken(
            issuer: _configuration["JWT:ValidIssuer"],
            audience: _configuration["JWT:ValidAudience"],
            claims: claims,
            expires: DateTime.UtcNow.AddMinutes(30),
            signingCredentials: credentials
        );
        
        return new JwtSecurityTokenHandler().WriteToken(token);
    }
    
    private async Task> GetClaims(User user)
    {
        var claims = new List
        {
            new Claim(ClaimTypes.NameIdentifier, user.Id),
            new Claim(ClaimTypes.Email, user.Email),
            new Claim(ClaimTypes.Name, user.UserName)
        };
        
        var roles = await _userManager.GetRolesAsync(user);
        foreach (var role in roles)
        {
            claims.Add(new Claim(ClaimTypes.Role, role));
        }
        
        return claims;
    }
    
    public string GenerateRefreshToken()
    {
        var randomNumber = new byte[32];
        using var rng = RandomNumberGenerator.Create();
        rng.GetBytes(randomNumber);
        return Convert.ToBase64String(randomNumber);
    }
}

Token Storage and Management (Angular)
@Injectable({ providedIn: 'root' })
export class AuthService {
  private tokenSubject = new BehaviorSubject(null);
  public token$ = this.tokenSubject.asObservable();
  
  constructor(private http: HttpClient) {
    this.loadTokenFromStorage();
  }
  
  login(credentials: LoginDto): Observable {
    return this.http.post('/api/auth/login', credentials).pipe(
      tap(response => this.handleSuccessLogin(response))
    );
  }
  
  private handleSuccessLogin(response: LoginResponse) {
    localStorage.setItem('accessToken', response.token);
    localStorage.setItem('refreshToken', response.refreshToken);
    this.tokenSubject.next(response.token);
  }
  
  getToken(): string | null {
    return localStorage.getItem('accessToken');
  }
  
  refreshToken(): Observable {
    const refreshToken = localStorage.getItem('refreshToken');
    const accessToken = this.getToken();
    
    return this.http.post('/api/auth/refresh-token', {
      token: accessToken,
      refreshToken: refreshToken
    }).pipe(
      map(response => {
        this.handleSuccessLogin(response);
        return response.token;
      })
    );
  }
  
  logout() {
    localStorage.removeItem('accessToken');
    localStorage.removeItem('refreshToken');
    this.tokenSubject.next(null);
  }
  
  isLoggedIn(): boolean {
    const token = this.getToken();
    return !!token && !this.isTokenExpired(token);
  }
  
  private isTokenExpired(token: string): boolean {
    const decoded: any = jwtDecode(token);
    return decoded.exp * 1000  {
  const authService = inject(AuthService);
  const router = inject(Router);
  
  if (authService.isLoggedIn()) {
    // Check for required roles
    const requiredRoles = route.data['roles'] as string[];
    if (requiredRoles) {
      const userRole = authService.getRole();
      if (!requiredRoles.includes(userRole)) {
        router.navigate(['/']);
        return false;
      }
    }
    return true;
  }
  
  router.navigate(['/login']);
  return false;
};

// Usage in routes
const routes: Routes = [
  { path: 'login', component: LoginComponent },
  { 
    path: 'dashboard', 
    component: DashboardComponent,
    canActivate: [authGuard]
  },
  { 
    path: 'admin', 
    component: AdminComponent,
    canActivate: [authGuard],
    data: { roles: ['Admin'] }
  }
];

📊 5. STATE MANAGEMENT WITH NGRX (OPTIONAL BUT RECOMMENDED)

// auth.actions.ts
import { createActionGroup, props } from '@ngrx/store';
import { Token } from './models';

export const AuthActions = createActionGroup({
  source: 'Auth',
  events: {
    'Logged In': props(),
    'Log Out': {}
  }
});

// auth.reducer.ts
import { createReducer, on } from '@ngrx/store';
import { AuthActions } from './auth.actions';

export interface AuthState {
  token: Token | null;
}

const initialState: AuthState = {
  token: null
};

export const authReducer = createReducer(
  initialState,
  on(AuthActions.loggedIn, (state, { token }) => ({ ...state, token })),
  on(AuthActions.logOut, () => initialState)
);

// auth.selectors.ts
import { createFeatureSelector, createSelector } from '@ngrx/store';
import { AuthState } from './auth.reducer';

export const selectAuthState = createFeatureSelector('auth');

export const selectToken = createSelector(
  selectAuthState,
  (state) => state.token
);

🛡️ 6. KEY SECURITY BEST PRACTICES

Angular Best Practices
1. ✅ Always use HTTPS in production
2. ✅ Store tokens in localStorage or sessionStorage (NOT cookies for SPAs)
3. ✅ Implement token refresh mechanism
4. ✅ Use route guards to protect routes
5. ✅ Sanitize all user inputs
6. ✅ Enable AOT compilation
7. ✅ Implement proper error handling
8. ✅ Use environment variables for API URLs

.NET Best Practices
1. ✅ Use strong JWT secrets (at least 256 bits)
2. ✅ Implement token expiration (short-lived access tokens)
3. ✅ Use refresh tokens for long-term sessions
4. ✅ Enable CORS only for specific origins
5. ✅ Implement rate limiting
6. ✅ Use HTTPS only
7. ✅ Validate all inputs on server side
8. ✅ Use proper middleware ordering
9. ✅ Implement logging and monitoring
10. ✅ Hash passwords with BCrypt or similar

📚 Additional Resources

- Angular Security: Official Documentation
- Angular DI: Dependency Injection Guide
- .NET CORS: Microsoft CORS Documentation
- Complete Implementation: GitHub Example by Michał Szala

This comprehensive guide covers all aspects of Angular and .NET integration including security implementation, dependency injection, API communication, authentication, and best practices. The code examples are production-ready and follow current best practices as of 2026.

<!-- examples:start -->
## More examples & practice

The note lists CSP, XSRF, refresh tokens and rate limiting as best practices but shows little or no code for them. These examples add that code on both the .NET and the Angular side.

### Example 1 — Send a CSP header with a nonce from ASP.NET Core
The note says the web server must return CSP headers. This middleware creates a new nonce for every response and builds the header from it.
```csharp
using System.Security.Cryptography;

app.Use(async (ctx, next) =>
{
    var nonce = Convert.ToBase64String(RandomNumberGenerator.GetBytes(16));
    ctx.Items["csp-nonce"] = nonce;   // available when rendering index.html

    ctx.Response.Headers.ContentSecurityPolicy =
        "default-src 'self'; " +
        $"script-src 'self' 'nonce-{nonce}'; " +
        $"style-src 'self' 'nonce-{nonce}'; " +
        "img-src 'self' data:; " +
        "connect-src 'self' https://api.yourapp.com; " +
        "frame-ancestors 'none'; base-uri 'self'";
    ctx.Response.Headers.XContentTypeOptions = "nosniff";

    await next();
});
```
Angular reads the nonce from an attribute on the root element, which the server writes into `index.html`:
```html
<app-root ngCspNonce="NONCE_FROM_SERVER"></app-root>
```
```text
Content-Security-Policy: default-src 'self'; script-src 'self' 'nonce-q3Zk...=='; style-src 'self' 'nonce-q3Zk...=='; ...
```
**Why it matters:** A nonce must be new on every response. A fixed value in a static file gives no protection. If you host Angular as plain static files, use a CSP without nonces or have the server render `index.html`.

### Example 2 — XSRF protection on both sides (cookie-based auth)
Angular copies the `XSRF-TOKEN` cookie into the `X-XSRF-TOKEN` header, but the server must create the cookie and check the header. This matters when you use cookie authentication.
```csharp
using Microsoft.AspNetCore.Antiforgery;

builder.Services.AddAntiforgery(o => o.HeaderName = "X-XSRF-TOKEN");

// Angular calls this once at startup
app.MapGet("/api/antiforgery", (IAntiforgery af, HttpContext ctx) =>
{
    var tokens = af.GetAndStoreTokens(ctx);
    ctx.Response.Cookies.Append("XSRF-TOKEN", tokens.RequestToken!, new CookieOptions
    {
        HttpOnly = false,          // Angular must be able to read it
        Secure = true,
        SameSite = SameSiteMode.Strict
    });
    return Results.NoContent();
});

app.MapPost("/api/orders", async (IAntiforgery af, HttpContext ctx, OrderDto dto) =>
{
    await af.ValidateRequestAsync(ctx);    // throws AntiforgeryValidationException -> 400
    return Results.Created($"/api/orders/1", dto);
}).RequireAuthorization();
```
```ts
// app.config.ts
import { provideHttpClient, withInterceptors, withXsrfConfiguration } from '@angular/common/http';

export const appConfig: ApplicationConfig = {
  providers: [
    provideHttpClient(
      withInterceptors([authInterceptor]),
      withXsrfConfiguration({ cookieName: 'XSRF-TOKEN', headerName: 'X-XSRF-TOKEN' })
    ),
  ],
};
```
> [!IMPORTANT]
> Angular adds the XSRF header only to relative URLs (same origin) and only for mutating requests. If you send the JWT in an `Authorization` header instead of a cookie, the browser does not attach it automatically, so CSRF does not apply to that call.

**Why it matters:** The attacker's site can make the browser send your cookie, but it cannot read the XSRF cookie to copy it into a header.

### Example 3 — Refresh token rotation on the server
The note creates a random refresh token but does not show the endpoint. A safe version stores only a hash, replaces the token on every use, and revokes the whole chain if an old token is reused.
```csharp
using System.Security.Cryptography;
using System.Text;
using Microsoft.EntityFrameworkCore;

static string Hash(string token) =>
    Convert.ToBase64String(SHA256.HashData(Encoding.UTF8.GetBytes(token)));

app.MapPost("/api/auth/refresh-token", async (RefreshRequest req, AppDbContext db, IAuthService auth) =>
{
    var hash = Hash(req.RefreshToken);
    var stored = await db.RefreshTokens.Include(t => t.User)
        .SingleOrDefaultAsync(t => t.TokenHash == hash);

    if (stored is null) return Results.Unauthorized();

    if (stored.RevokedAtUtc is not null)
    {
        // An old token was used again: assume theft and end all sessions for this user
        await db.RefreshTokens
            .Where(t => t.UserId == stored.UserId && t.RevokedAtUtc == null)
            .ExecuteUpdateAsync(s => s.SetProperty(t => t.RevokedAtUtc, DateTime.UtcNow));
        return Results.Unauthorized();
    }
    if (stored.ExpiresAtUtc < DateTime.UtcNow) return Results.Unauthorized();

    var newRefresh = auth.GenerateRefreshToken();
    stored.RevokedAtUtc = DateTime.UtcNow;
    stored.ReplacedByHash = Hash(newRefresh);
    db.RefreshTokens.Add(new RefreshToken
    {
        UserId = stored.UserId,
        TokenHash = Hash(newRefresh),
        ExpiresAtUtc = DateTime.UtcNow.AddDays(7)
    });
    await db.SaveChangesAsync();

    return Results.Ok(new { token = await auth.CreateToken(stored.User), refreshToken = newRefresh });
}).AllowAnonymous();

public record RefreshRequest(string RefreshToken);
```
**Why it matters:** The database holds only hashes, so a database leak does not give attackers usable tokens. Reuse detection turns a stolen token into a forced logout.

### Example 4 — One refresh for many parallel 401 responses
The note's interceptor refreshes on every 401. If a page fires three requests at once, you get three refresh calls, and with rotation the second and third fail. Share one refresh call.
```ts
import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { Observable, catchError, finalize, shareReplay, switchMap, throwError } from 'rxjs';
import { AuthService } from './auth.service';

let refresh$: Observable<string> | null = null;

export const refreshInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthService);
  const router = inject(Router);

  // Never try to refresh for the auth endpoints themselves: this prevents a loop
  if (req.url.includes('/api/auth/')) return next(req);

  return next(req).pipe(
    catchError((err: HttpErrorResponse) => {
      if (err.status !== 401) return throwError(() => err);

      refresh$ ??= auth.refreshToken().pipe(
        finalize(() => (refresh$ = null)),
        shareReplay(1)
      );

      return refresh$.pipe(
        switchMap(token =>
          next(req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }))
        ),
        catchError(() => {
          auth.logout();
          router.navigate(['/login']);
          return throwError(() => err);
        })
      );
    })
  );
};
```
```text
GET /api/orders    -> 401
GET /api/profile   -> 401
GET /api/cart      -> 401
POST /api/auth/refresh-token -> 200   (only ONE call)
GET /api/orders, /api/profile, /api/cart -> 200 (retried with the new token)
```
**Why it matters:** One shared refresh keeps rotation working and avoids a burst of calls to the auth endpoint.

### Example 5 — Rate limit the login endpoint
"Implement rate limiting" is a best practice in the note. In .NET 8 it is built in. This allows 5 login attempts per minute from one IP address.
```csharp
using System.Threading.RateLimiting;
using Microsoft.AspNetCore.RateLimiting;

builder.Services.AddRateLimiter(options =>
{
    options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
    options.AddPolicy("login", ctx =>
        RateLimitPartition.GetFixedWindowLimiter(
            partitionKey: ctx.Connection.RemoteIpAddress?.ToString() ?? "unknown",
            factory: _ => new FixedWindowRateLimiterOptions
            {
                PermitLimit = 5,
                Window = TimeSpan.FromMinutes(1),
                QueueLimit = 0
            }));
});

app.UseRouting();
app.UseCors(MyAllowSpecificOrigins);
app.UseRateLimiter();
app.UseAuthentication();
app.UseAuthorization();

// AuthController
[AllowAnonymous]
[EnableRateLimiting("login")]
[HttpPost("login")]
public async Task<IActionResult> Login([FromBody] LoginRequestDto request) { /* ... */ }
```
```text
Attempt 1..5 -> 200 or 400
Attempt 6    -> 429 Too Many Requests
```
**Why it matters:** It slows password guessing. Behind a reverse proxy, configure forwarded headers first, or every user shares the proxy's IP.

### Practice
1. Why does Angular's XSRF header not protect a call to `https://api.other.com/orders`?
   **Answer:** Angular adds the header only for relative (same-origin) URLs. Use a same-origin proxy or add the token yourself.
2. What should the server do when a refresh token that was already used is presented again?
   **Answer:** Treat it as theft: revoke all active refresh tokens for that user and return 401.
3. Where must `UseRateLimiter()` go for `[EnableRateLimiting]` on a controller action to work?
   **Answer:** After `UseRouting()` and before the endpoints run, for example before `UseAuthentication()`.
<!-- examples:end -->
