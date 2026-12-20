<!-- part: Interview Q&A -->
# Angular interview set 1
> From your notes · Angular · updated 4 Mar 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> HTTP interceptors sit between your code and the server, so cross-cutting concerns like auth headers, logging and global error handling live in one place.

```mermaid
flowchart LR
    A["Component"] --> B["Interceptor 1"]
    B --> C["Interceptor 2"]
    C --> D["Server"]
    D --> E["Interceptor 2 response"]
    E --> F["Interceptor 1 response"]
    F --> A
```

### Key points
- **Interceptor**: handles every request and response going through HttpClient.
- **Functional interceptor**: `HttpInterceptorFn` registered with `withInterceptors`.
- **Multiple interceptors**: run in the registered order for requests and in reverse for responses.
- **Global errors**: `catchError` in the interceptor for 401, 403 and 500 handling.
- **Clone requests**: requests are immutable, use `req.clone()`.
- **Skipping**: use an `HttpContext` token or a header flag to bypass an interceptor.

### Quick example
```typescript
export const loggingInterceptor: HttpInterceptorFn = (req, next) => {
  console.log('Request:', req.method, req.url);
  return next(req);
};
// provideHttpClient(withInterceptors([loggingInterceptor, authInterceptor]))
// Order: logging -> auth -> server -> auth -> logging
```

> [!TIP]
> Know the order rule: request flows in array order, response flows back in reverse.
<!-- visual:end -->

Here is a detailed explanation and real-time scenario examples for each of the 7 questions regarding Angular HTTP Interceptors.

---

### 1. What is an HTTP interceptor in Angular?

**Explanation:**
An HTTP Interceptor is a middleware mechanism in Angular that sits between your application and the backend API. It intercepts every HTTP request sent by the `HttpClient` and every HTTP response received from the server. This allows you to transform, modify, or handle requests and responses globally before they reach their destination.

**Real-Time Scenario:**
Imagine a banking application. Every time a user tries to view their balance or make a transaction, the backend needs to verify who they are.
*   **Without Interceptor:** You would have to manually add an authentication token (JWT) to the headers of every single API call in every service file.
*   **With Interceptor:** You create one Interceptor that automatically attaches the Auth Token to the header of **every** outgoing request automatically.

---

### 2. How do you create an interceptor?

**Explanation:**
To create an interceptor, you create a class that implements the `HttpInterceptor` interface. This class must implement the `intercept` method, which takes the request and a `next` handler (to pass the request along the chain).

**Sample Code:**

```typescript
import { Injectable } from '@angular/core';
import {
  HttpRequest,
  HttpHandler,
  HttpEvent,
  HttpInterceptor
} from '@angular/common/http';
import { Observable } from 'rxjs';

@Injectable()
export class AuthInterceptor implements HttpInterceptor {
  intercept(request: HttpRequest<unknown>, next: HttpHandler): Observable<HttpEvent<unknown>> {
    // Logic to modify request goes here
    
    // Pass the request to the next handler
    return next.handle(request);
  }
}
```

**Registration (Important):**
You must register the interceptor in your `app.module.ts` or `app.config.ts`:

```typescript
providers: [
  { provide: HTTP_INTERCEPTORS, useClass: AuthInterceptor, multi: true }
]
```

---

### 3. How can we use multiple interceptors in Angular?

**Explanation:**
Angular allows you to register multiple interceptors. You simply add them to the `providers` array in your module configuration using the `multi: true` option. This tells Angular's dependency injection system that there is more than one interceptor.

**Real-Time Scenario:**
In a large enterprise app, you might want to separate concerns:
1.  **AuthInterceptor:** Adds the JWT token.
2.  **LoggingInterceptor:** Logs the time taken for the request to the console for performance monitoring.
3.  **CacheInterceptor:** Checks if the data is already cached before sending the request to the server.

**Code:**
```typescript
providers: [
  { provide: HTTP_INTERCEPTORS, useClass: AuthInterceptor, multi: true },
  { provide: HTTP_INTERCEPTORS, useClass: LoggingInterceptor, multi: true }
]
```

---

### 4. In what order are multiple interceptors executed?

**Explanation:**
Interceptors are executed in the order they are registered in the `providers` array.
*   **Outgoing Request:** Executed top-to-bottom (First registered runs first).
*   **Incoming Response:** Executed bottom-to-top (Last registered processes the response first).

**Real-Time Scenario:**
If you register `AuthInterceptor` first and `LoggingInterceptor` second:
1.  Request leaves app → `AuthInterceptor` adds token → `LoggingInterceptor` logs the time → Request hits Server.
2.  Response comes from Server → `LoggingInterceptor` stops timer → `AuthInterceptor` checks for 401 errors → Response reaches Component.

---

### 5. How do you handle HTTP errors globally using interceptors?

**Explanation:**
You can use RxJS operators like `catchError` inside the interceptor to catch failed HTTP requests (like 404, 500, or 401). This prevents the error from crashing the application or requiring a `try-catch` block in every component.

**Real-Time Scenario:**
If the user's session expires, the server returns a **401 Unauthorized** error. Instead of showing a broken page, the interceptor catches this error globally, redirects the user to the Login Page, and shows a toast notification saying "Session Expired."

**Sample Code:**
```typescript
import { catchError } from 'rxjs/operators';
import { throwError } from 'rxjs';

@Injectable()
export class ErrorInterceptor implements HttpInterceptor {
  constructor(private router: Router, private toast: ToastService) {}

  intercept(request: HttpRequest<any>, next: HttpHandler): Observable<HttpEvent<any>> {
    return next.handle(request).pipe(
      catchError((error: HttpErrorResponse) => {
        if (error.status === 401) {
          // Auto-logout if 401 response returned from api
          this.router.navigate(['/login']);
          this.toast.showError('Session expired. Please login again.');
        }
        
        // Return the error to the local subscriber if needed
        return throwError(() => error);
      })
    );
  }
}
```

---

### 6. How can you clone and modify HTTP requests in an interceptor?

**Explanation:**
Angular `HttpRequest` objects are **immutable**. You cannot modify them directly (e.g., `request.headers.append(...)` will not work). You must use the `.clone()` method to create a copy of the request with modified properties.

**Real-Time Scenario:**
Your backend API expects all requests to be in JSON format and requires a specific API Key header for security tracking.

**Sample Code:**
```typescript
@Injectable()
export class ApiKeyInterceptor implements HttpInterceptor {
  intercept(req: HttpRequest<any>, next: HttpHandler) {
    // Clone the request and set the new header
    const modifiedReq = req.clone({
      setHeaders: {
        'Content-Type': 'application/json',
        'X-API-KEY': 'my-secret-api-key-123'
      }
    });

    // Send the cloned request to the next handler
    return next.handle(modifiedReq);
  }
}
```

---

### 7. How do you skip an interceptor for a specific request?

**Explanation:**
Sometimes you need a specific request to bypass an interceptor (e.g., a "Login" request shouldn't have the Auth Token interceptor running, or a file upload might need to skip a JSON conversion interceptor). The common pattern is to add a custom header or parameter to the request in your service, and check for that flag in the interceptor.

**Real-Time Scenario:**
You have an `AuthInterceptor` that adds a Bearer token to every request. However, when the user clicks "Forgot Password," the API endpoint is public and rejects requests with Bearer tokens. You need to skip the interceptor for this specific call.

**Sample Code:**

**In the Service (Tagging the request):**
```typescript
getPublicData() {
  // Add a custom header to tag this request
  return this.http.get('https://api.example.com/public-data', { 
    headers: new HttpHeaders({ 'Skip-Interceptor': 'true' }) 
  });
}
```

**In the Interceptor (Checking the tag):**
```typescript
@Injectable()
export class AuthInterceptor implements HttpInterceptor {
  intercept(req: HttpRequest<any>, next: HttpHandler) {
    // Check if the custom header exists
    if (req.headers.get('Skip-Interceptor') === 'true') {
      // Do not process, just pass it through
      return next.handle(req);
    }

    // Normal logic for other requests
    const authReq = req.clone({
      setHeaders: { Authorization: 'Bearer my-token' }
    });
    
    return next.handle(authReq);
  }
}
```



----------------------------------


Set 2




Here is a detailed explanation for **Question #7: How do you skip an interceptor for a specific request?**, including a real-time scenario and code examples.

### Detailed Explanation

In Angular, HTTP Interceptors are designed to intercept **every** HTTP request made by the application. However, there are specific situations where you might need a request to bypass a certain interceptor.

Since interceptors are applied globally via the dependency injection system, you cannot simply "turn them off" for one call. Instead, the standard pattern is to **mark** the specific request with a custom header or a context token. The interceptor then checks for this marker; if it finds it, the interceptor passes the request through without applying its logic (like adding an auth token or logging).

### Real-Time Scenario

**Scenario: The "Login" Request**
Imagine you have an `AuthInterceptor` (Question #2) whose job is to attach a JSON Web Token (JWT) to every outgoing API request.

1.  **The Flow:** A logged-in user clicks "View Profile" → Interceptor adds JWT → Server validates → Success.
2.  **The Problem:** The user's token expires, or they are trying to log in for the first time. The "Login" API endpoint is public.
    *   If your interceptor tries to add an **expired** token or a malformed token to the Login request, the server might immediately reject it with a `400 Bad Request` or `401 Unauthorized` before even checking credentials.
    *   You need the Login request to skip the token injection logic entirely.

### Sample Code Implementation

We will use a **Custom Header** approach, which is the most common and easiest way to implement this.

#### Step 1: Update the Interceptor to Check for the "Skip" Flag
We modify the interceptor to look for a specific header (e.g., `X-Skip-Interceptor`). If that header exists, we return the original request immediately without modifying it.

```typescript
import { Injectable } from '@angular/core';
import {
  HttpRequest,
  HttpHandler,
  HttpEvent,
  HttpInterceptor
} from '@angular/common/http';
import { Observable } from 'rxjs';

@Injectable()
export class AuthInterceptor implements HttpInterceptor {
  
  intercept(request: HttpRequest<unknown>, next: HttpHandler): Observable<HttpEvent<unknown>> {
    
    // CHECK: Does the request have the 'X-Skip-Interceptor' header?
    if (request.headers.has('X-Skip-Interceptor')) {
      
      // ACTION: Remove the header (cleanup) and pass request through untouched
      const cleanRequest = request.clone({
        headers: request.headers.delete('X-Skip-Interceptor')
      });
      
      return next.handle(cleanRequest);
    }

    // NORMAL LOGIC: If no flag, proceed with adding the Auth Token
    const authReq = request.clone({
      setHeaders: {
        Authorization: `Bearer ${localStorage.getItem('access_token')}`
      }
    });

    return next.handle(authReq);
  }
}
```

#### Step 2: Trigger the Skip from your Service
When making the specific HTTP call (like Login), you manually add the custom header to the request options.

```typescript
import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable } from 'rxjs';

@Injectable({
  providedIn: 'root'
})
export class AuthService {

  constructor(private http: HttpClient) {}

  // This request will SKIP the interceptor
  login(username: string, password: string): Observable<any> {
    
    // Define headers specifically for this request
    const headers = new HttpHeaders({
      'Content-Type': 'application/json',
      'X-Skip-Interceptor': 'true' // This is our flag!
    });

    return this.http.post<any>('/api/auth/login', { username, password }, { headers });
  }

  // This request will PROCEED through the interceptor (Token will be added)
  getUserProfile(): Observable<any> {
    return this.http.get<any>('/api/user/profile');
  }
}
```

### Summary
1.  **Identify the request** that needs to bypass logic (e.g., Login, Public API).
2.  **Attach a marker** to that request (e.g., a custom HTTP Header).
3.  **Program the interceptor** to look for that marker. If found, let the request pass `next.handle()` without modification.


---------------------------------------------------------
