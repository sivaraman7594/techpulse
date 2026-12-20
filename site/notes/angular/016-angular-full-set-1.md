<!-- part: Interview Q&A -->
# Angular Full Set 1
> From your notes · Angular · updated 12 Mar 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> Layered Angular API architecture: components call services, services use HttpClient, and interceptors centrally add tokens, handle errors and refresh expired tokens.

```mermaid
sequenceDiagram
    participant C as Component
    participant S as Service
    participant I as Interceptor
    participant A as API
    C->>S: getOrders()
    S->>I: HTTP request
    I->>A: Request plus Bearer token
    A-->>I: 401 expired
    I->>A: Refresh token, retry
    A-->>C: Data
```

### Key points
- **Layering**: components handle UI, services handle API calls.
- **HttpClient**: returns cold Observables, typed with generics.
- **Interceptor**: one place for headers, logging, loading and errors.
- **Auth header**: clone the request (immutable) and add the token.
- **Global error handling**: `catchError` maps status codes to user messages.
- **Refresh token**: on 401, refresh once, then retry the failed request.
- **async pipe**: use it in the component so cleanup is automatic.

### Quick example
```typescript
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const token = inject(AuthService).token();
  const authReq = token
    ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } })
    : req;
  return next(authReq);
};
// provideHttpClient(withInterceptors([authInterceptor]))
```

> [!TIP]
> Requests are immutable, so always `clone()` before changing them in an interceptor.
<!-- visual:end -->

This is a comprehensive guide to Angular architecture, covering core concepts, API integration, Interceptors, and security best practices with real-time examples.

---

### **1. Angular Architecture Fundamentals**

Before diving into code, understanding the flow is crucial. Angular is a component-based framework.

*   **Component:** Controls a patch of the screen (UI). It handles user interactions and displays data.
*   **Service:** Handles business logic and data fetching (API calls). It is injected into components using **Dependency Injection (DI)**.
*   **Module:** Organizes related code.

**The Golden Rule:** Components should be lean. They should focus on the view. Services should focus on data and logic.

---

### **2. Service Communication & API Calling**

To communicate with a backend API, we use the `HttpClient` module. This is done inside a Service.

#### **Step 1: Setup (app.config.ts for Angular 17+ or AppModule)**
First, ensure `HttpClient` is available globally.

```typescript
// Modern Angular (Standalone)
import { ApplicationConfig } from '@angular/core';
import { provideHttpClient } from '@angular/common/http';

export const appConfig: ApplicationConfig = {
  providers: [
    provideHttpClient() // Enables HttpClient throughout the app
  ]
};
```

#### **Step 2: Create a Service**
We will create an `AuthService` to handle login and an `UserService` to fetch data.

**File: `auth.service.ts`**
```typescript
import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, tap } from 'rxjs';

@Injectable({
  providedIn: 'root' // Singleton service available globally
})
export class AuthService {
  private apiUrl = 'https://api.example.com/auth';
  
  constructor(private http: HttpClient) {}

  login(credentials: { email: string; password: string }): Observable<any> {
    return this.http.post<any>(`${this.apiUrl}/login`, credentials).pipe(
      tap(response => {
        // Store token upon successful login
        if (response && response.token) {
          localStorage.setItem('access_token', response.token);
        }
      })
    );
  }

  logout(): void {
    localStorage.removeItem('access_token');
  }

  getToken(): string | null {
    return localStorage.getItem('access_token');
  }
}
```

**File: `user.service.ts`**
```typescript
import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class UserService {
  private apiUrl = 'https://api.example.com/users';

  constructor(private http: HttpClient) {}

  getUsers(): Observable<any[]> {
    return this.http.get<any[]>(this.apiUrl);
  }
}
```

---

### **3. Interceptors: The Heart of HTTP Handling**

Interceptors sit between your application and the backend. They can transform requests (add headers) and responses (handle errors globally).

#### **Scenario:**
1.  **Request:** Add the JWT `Authorization` header to every outgoing request automatically.
2.  **Response:** Catch `401 Unauthorized` errors globally and redirect to login.

#### **Code: Auth Interceptor**

```typescript
// auth.interceptor.ts
import { Injectable } from '@angular/core';
import {
  HttpRequest,
  HttpHandler,
  HttpEvent,
  HttpInterceptor,
  HttpErrorResponse
} from '@angular/common/http';
import { Observable, catchError, switchMap, throwError, from } from 'rxjs';
import { AuthService } from './auth.service';
import { Router } from '@angular/router';

@Injectable()
export class AuthInterceptor implements HttpInterceptor {

  constructor(private authService: AuthService, private router: Router) {}

  intercept(request: HttpRequest<unknown>, next: HttpHandler): Observable<HttpEvent<unknown>> {
    // 1. Get the token
    const token = this.authService.getToken();

    // 2. Clone the request and add the header
    // HTTP requests are immutable in Angular, so we must clone them
    if (token) {
      request = request.clone({
        setHeaders: {
          Authorization: `Bearer ${token}`
        }
      });
    }

    // 3. Handle the request and catch errors
    return next.handle(request).pipe(
      catchError((error: HttpErrorResponse) => {
        if (error.status === 401) {
          // Auto logout if 401 response returned from api
          this.authService.logout();
          this.router.navigate(['/login']);
        }
        
        // Return the error to the component for local handling if needed
        return throwError(() => error);
      })
    );
  }
}
```

#### **Registering the Interceptor**
In modern Angular (Standalone), register it in `app.config.ts`:

```typescript
import { HTTP_INTERCEPTORS } from '@angular/common/http';
import { AuthInterceptor } from './auth.interceptor';

export const appConfig: ApplicationConfig = {
  providers: [
    provideHttpClient(),
    { provide: HTTP_INTERCEPTORS, useClass: AuthInterceptor, multi: true }
  ]
};
```

---

### **4. Advanced Error Handling Strategy**

While the interceptor handles global errors (like 401), components need to handle specific errors (e.g., "User not found" or validation errors).

**Best Practice:** Create a Global Error Handler Service.

**File: `error-handler.service.ts`**
```typescript
import { Injectable } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { MatSnackBar } from '@angular/material/snack-bar'; // Example using Angular Material

@Injectable({ providedIn: 'root' })
export class ErrorHandlerService {
  
  constructor(private snackBar: MatSnackBar) {}

  handleError(error: HttpErrorResponse, customMessage?: string) {
    let errorMessage = 'An unknown error occurred!';

    if (error.error instanceof ErrorEvent) {
      // Client-side error (Network issue)
      errorMessage = `Error: ${error.error.message}`;
    } else {
      // Backend error
      switch (error.status) {
        case 404:
          errorMessage = 'Resource not found';
          break;
        case 403:
          errorMessage = 'Access Denied';
          break;
        case 500:
          errorMessage = 'Internal Server Error';
          break;
        default:
          errorMessage = error.error?.message || error.message;
      }
    }

    // Show UI Notification
    this.snackBar.open(errorMessage, 'Dismiss', {
      duration: 3000,
      panelClass: ['error-snackbar']
    });

    // Log to external service (e.g., Sentry, LogRocket)
    console.error('API Error:', error);
    
    return errorMessage;
  }
}
```

---

### **5. Token Handling: Refresh Token Logic (Real-Time Scenario)**

JWTs expire. When they do, you shouldn't just log the user out immediately. You should try to refresh the token.

**Concept:**
1.  Interceptor catches a 401 error.
2.  Check if we have a Refresh Token.
3.  Call `/refresh-token` API.
4.  Update stored Access Token.
5.  Retry the original failed request.

**Updated Interceptor for Refresh Token:**

```typescript
// auth.interceptor.ts (Refresh Logic)
intercept(request: HttpRequest<unknown>, next: HttpHandler): Observable<HttpEvent<unknown>> {
    let authReq = request;
    const token = this.authService.getToken();
    
    if (token) {
      authReq = this.addTokenHeader(request, token);
    }

    return next.handle(authReq).pipe(
      catchError(error => {
        if (error instanceof HttpErrorResponse && error.status === 401 && !authReq.url.includes('refresh-token')) {
          // Try to refresh token
          return this.handleRefreshToken(authReq, next);
        }
        return throwError(() => error);
      })
    );
}

private addTokenHeader(request: HttpRequest<any>, token: string) {
    return request.clone({
      setHeaders: {
        Authorization: `Bearer ${token}`
      }
    });
}

private handleRefreshToken(request: HttpRequest<any>, next: HttpHandler) {
    return this.authService.refreshToken().pipe(
      switchMap((tokenResponse: any) => {
        const newToken = tokenResponse.token;
        this.authService.saveToken(newToken); // Save new token to localStorage
        return next.handle(this.addTokenHeader(request, newToken));
      }),
      catchError((err) => {
        this.authService.logout(); // Refresh failed, force logout
        return throwError(() => err);
      })
    );
}
```

---

### **6. Real-Time Example: Component Usage**

Now, let's put it all together in a Component. We will fetch a list of users and handle the UI state (Loading, Error, Success).

**File: `user-list.component.ts`**
```typescript
import { Component, OnInit } from '@angular/core';
import { UserService } from './user.service';
import { ErrorHandlerService } from './error-handler.service';
import { finalize } from 'rxjs/operators';

@Component({
  selector: 'app-user-list',
  template: `
    <div class="container">
      <!-- Loading State -->
      <div *ngIf="isLoading" class="spinner"></div>

      <!-- Error State -->
      <div *ngIf="errorMessage" class="alert alert-danger">
        {{ errorMessage }}
      </div>

      <!-- Success State -->
      <table *ngIf="!isLoading && !errorMessage" class="table">
        <thead>
          <tr>
            <th>ID</th>
            <th>Name</th>
            <th>Email</th>
          </tr>
        </thead>
        <tbody>
          <tr *ngFor="let user of users">
            <td>{{ user.id }}</td>
            <td>{{ user.name }}</td>
            <td>{{ user.email }}</td>
          </tr>
        </tbody>
      </table>
    </div>
  `
})
export class UserListComponent implements OnInit {
  users: any[] = [];
  isLoading = false;
  errorMessage = '';

  constructor(
    private userService: UserService, 
    private errorHandler: ErrorHandlerService
  ) {}

  ngOnInit(): void {
    this.loadUsers();
  }

  loadUsers(): void {
    this.isLoading = true;
    this.errorMessage = '';

    this.userService.getUsers()
      .pipe(
        finalize(() => this.isLoading = false) // Runs whether success or error
      )
      .subscribe({
        next: (data) => {
          this.users = data;
        },
        error: (err) => {
          // Global interceptor handles logout, local handler shows UI message
          this.errorMessage = this.errorHandler.handleError(err);
        }
      });
  }
}
```

---

### **Summary of Best Practices**

1.  **Use Interceptors:** Never manually add headers in every service method. Let the interceptor do it.
2.  **Immutability:** Always clone `HttpRequest` objects in interceptors.
3.  **RxJS Operators:** Use `pipe`, `tap` (for side effects like saving tokens), `catchError` (for error handling), and `finalize` (for loading states).
4.  **Storage Security:**
    *   Never store sensitive data in `localStorage` if XSS is a high risk.
    *   Ideally, use `HttpOnly` cookies for refresh tokens (backend sets them).
    *   Use `localStorage` or Memory for Access Tokens.
5.  **Separation of Concerns:** Component handles UI state; Service handles API calls; Interceptor handles Auth headers and global errors.

This structure provides a scalable, secure, and maintainable architecture for professional Angular applications.
