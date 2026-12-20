<!-- part: Interview Q&A -->
# Angular Full Set 2
> From your notes · Angular · updated 12 Mar 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> Senior-level patterns: advanced interceptors, avoiding the token refresh race condition, debounced typeahead search, guards, file uploads with FormData, and unit testing API calls.

```mermaid
flowchart LR
    A["Senior Angular patterns"] --> B["Interceptors"]
    A --> C["Token refresh race"]
    A --> D["RxJS typeahead"]
    A --> E["Route guards"]
    A --> F["File upload"]
    A --> G["API unit tests"]
    C --> H["Queue requests while refreshing"]
```

### Key points
- **Refresh race condition**: several 401s must trigger only one refresh, the rest wait.
- **BehaviorSubject gate**: holds the new token and releases queued requests.
- **Typeahead**: `debounceTime`, `distinctUntilChanged`, `switchMap`.
- **Guards**: check auth and roles before routes activate.
- **File upload**: send `FormData`, let the browser set the multipart Content-Type.
- **Upload progress**: `reportProgress: true, observe: 'events'`.
- **Testing**: `HttpTestingController` mocks and verifies requests.

### Quick example
```typescript
it('loads users', () => {
  service.getUsers().subscribe(users => expect(users.length).toBe(1));

  const req = httpMock.expectOne('/api/users');
  expect(req.request.method).toBe('GET');
  req.flush([{ id: 1 }]);
  httpMock.verify();
});
// Passes without any real network call
```

> [!TIP]
> Never set the Content-Type header manually for FormData; the browser needs to add the multipart boundary.
<!-- visual:end -->

Since you need **more in-depth** knowledge, let's dive into advanced patterns that separate "junior" code from "senior/architect" level Angular applications. We will cover **Advanced Interceptor Patterns**, **State Management with RxJS**, **Route Guards**, and **Unit Testing**.

---

### **1. Advanced Interceptor Patterns**

In a real-time enterprise application, you often need more than just adding a token. You need to handle **Loading States** and **Request Caching**.

#### **A. Global Loading Spinner Interceptor**
Instead of triggering a loading variable in every component, we can centralize it.

**Step 1: Create a Loading Service**
```typescript
import { Injectable } from '@angular/core';
import { BehaviorSubject } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class LoadingService {
  private loadingSubject = new BehaviorSubject<boolean>(false);
  public loading$ = this.loadingSubject.asObservable();

  show() {
    this.loadingSubject.next(true);
  }

  hide() {
    this.loadingSubject.next(false);
  }
}
```

**Step 2: Create the Loading Interceptor**
This interceptor counts pending requests to ensure the spinner doesn't hide prematurely if multiple API calls happen simultaneously.

```typescript
import { Injectable } from '@angular/core';
import { HttpInterceptor, HttpHandler, HttpRequest, HttpEvent } from '@angular/common/http';
import { Observable, finalize } from 'rxjs';
import { LoadingService } from './loading.service';

@Injectable()
export class LoadingInterceptor implements HttpInterceptor {
  private totalRequests = 0;

  constructor(private loadingService: LoadingService) {}

  intercept(req: HttpRequest<any>, next: HttpHandler): Observable<HttpEvent<any>> {
    this.totalRequests++;
    this.loadingService.show();

    return next.handle(req).pipe(
      finalize(() => {
        this.totalRequests--;
        if (this.totalRequests === 0) {
          this.loadingService.hide();
        }
      })
    );
  }
}
```

#### **B. Caching Interceptor (Performance Optimization)**
For GET requests that don't change often (like dropdown lists or configuration data), we can cache the response to avoid unnecessary network calls.

```typescript
import { Injectable } from '@angular/core';
import { HttpInterceptor, HttpHandler, HttpRequest, HttpEvent, HttpResponse } from '@angular/common/http';
import { Observable, of, tap } from 'rxjs';

@Injectable()
export class CacheInterceptor implements HttpInterceptor {
  private cache = new Map<string, any>();

  intercept(req: HttpRequest<any>, next: HttpHandler): Observable<HttpEvent<any>> {
    // Only cache GET requests
    if (req.method !== 'GET') {
      return next.handle(req);
    }

    const cachedResponse = this.cache.get(req.urlWithParams);
    if (cachedResponse) {
      console.log(`Returning cached response for ${req.url}`);
      return of(cachedResponse);
    }

    return next.handle(req).pipe(
      tap(event => {
        if (event instanceof HttpResponse) {
          this.cache.set(req.urlWithParams, event);
        }
      })
    );
  }
}
```

---

### **2. Solving the "Token Refresh Race Condition"**

In the previous answer, I showed a basic refresh token logic. However, in a real-time app, if 5 API calls fire simultaneously and the token is expired, all 5 will try to refresh the token at once. This causes errors.

**Solution:** Use a `BehaviorSubject` to ensure only one refresh call happens, while other calls wait for the result.

**Updated Auth Interceptor (Senior Level):**

```typescript
import { Injectable } from '@angular/core';
import { HttpRequest, HttpHandler, HttpEvent, HttpInterceptor, HttpErrorResponse } from '@angular/common/http';
import { Observable, BehaviorSubject, throwError, switchMap, filter, take, catchError } from 'rxjs';
import { AuthService } from './auth.service';

@Injectable()
export class AuthInterceptor implements HttpInterceptor {
  private isRefreshing = false;
  private refreshTokenSubject: BehaviorSubject<any> = new BehaviorSubject<any>(null);

  constructor(public authService: AuthService) {}

  intercept(req: HttpRequest<any>, next: HttpHandler): Observable<HttpEvent<any>> {
    const token = this.authService.getToken();

    if (token) {
      req = this.addToken(req, token);
    }

    return next.handle(req).pipe(
      catchError(error => {
        if (error instanceof HttpErrorResponse && error.status === 401) {
          return this.handle401Error(req, next);
        } else {
          return throwError(() => error);
        }
      })
    );
  }

  private addToken(request: HttpRequest<any>, token: string) {
    return request.clone({
      setHeaders: {
        'Authorization': `Bearer ${token}`
      }
    });
  }

  private handle401Error(request: HttpRequest<any>, next: HttpHandler) {
    if (!this.isRefreshing) {
      this.isRefreshing = true;
      this.refreshTokenSubject.next(null);

      return this.authService.refreshToken().pipe(
        switchMap((token: any) => {
          this.isRefreshing = false;
          this.refreshTokenSubject.next(token.access_token);
          return next.handle(this.addToken(request, token.access_token));
        }),
        catchError((err) => {
          this.isRefreshing = false;
          this.authService.logout();
          return throwError(() => err);
        })
      );
    } else {
      // If isRefreshing is true, we wait until refreshTokenSubject has a non-null value
      return this.refreshTokenSubject.pipe(
        filter(token => token != null),
        take(1),
        switchMap(jwt => {
          return next.handle(this.addToken(request, jwt));
        })
      );
    }
  }
}
```

---

### **3. Advanced RxJS: Search Typeahead ( Debounce & Distinct )**

A common real-time requirement is a search bar that queries the API as the user types. Doing this poorly will crash your server.

**Scenario:** User types "Angular".
*   Bad: Fires API for "A", "An", "Ang"...
*   Good: Waits 300ms after user stops typing, then fires for "Angular".

**Component Code:**
```typescript
import { Component, OnInit } from '@angular/core';
import { Subject, debounceTime, distinctUntilChanged, switchMap, Observable } from 'rxjs';
import { UserService } from './user.service';

@Component({
  selector: 'app-user-search',
  template: `
    <input type="text" (input)="search($event)" placeholder="Search users..." class="form-control">
    <ul>
      <li *ngFor="let user of users$ | async">{{ user.name }}</li>
    </ul>
  `
})
export class UserSearchComponent implements OnInit {
  private searchTerms = new Subject<string>();
  users$: Observable<any[]>;

  constructor(private userService: UserService) {}

  ngOnInit() {
    this.users$ = this.searchTerms.pipe(
      // 1. Wait 300ms after each keystroke before considering the term
      debounceTime(300),

      // 2. Ignore new term if same as previous term
      distinctUntilChanged(),

      // 3. Switch to new search observable each time the term changes
      // switchMap cancels the previous search if a new one comes in
      switchMap((term: string) => this.userService.searchUsers(term))
    );
  }

  // Push a search term into the observable stream
  search(event: any) {
    this.searchTerms.next(event.target.value);
  }
}
```

---

### **4. Route Guards: Security & Permissions**

Interceptors secure API calls. Guards secure the UI routes.

**Scenario:** A user tries to access `/dashboard` without logging in.

**File: `auth.guard.ts` (Modern Functional Guard)**
```typescript
import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from './auth.service';
import { map, take } from 'rxjs/operators';

export const authGuard: CanActivateFn = (route, state) => {
  const authService = inject(AuthService);
  const router = inject(Router);

  return authService.isLoggedIn().pipe(
    take(1), // Take the current value and complete
    map(isLoggedIn => {
      if (isLoggedIn) {
        return true;
      } else {
        router.navigate(['/login']);
        return false;
      }
    })
  );
};
```

**Usage in Routing:**
```typescript
import { Routes } from '@angular/router';
import { authGuard } from './auth.guard';

export const routes: Routes = [
  { path: 'login', component: LoginComponent },
  { 
    path: 'dashboard', 
    component: DashboardComponent, 
    canActivate: [authGuard] // Protected Route
  }
];
```

---

### **5. Handling File Uploads (FormData)**

API calls aren't always JSON. Uploading files requires `FormData`.

**Service Method:**
```typescript
uploadProfilePhoto(file: File): Observable<any> {
  const formData = new FormData();
  formData.append('file', file); // 'file' must match backend key
  
  // Note: Do NOT set Content-Type header manually when using FormData.
  // Angular/Browser sets it automatically with the correct boundary.
  return this.http.post(`${this.apiUrl}/upload`, formData);
}
```

**Component Method:**
```typescript
onFileSelected(event: any) {
  const file: File = event.target.files[0];
  if (file) {
    this.userService.uploadProfilePhoto(file).subscribe({
      next: (res) => console.log('Upload success', res),
      error: (err) => console.error('Upload failed', err)
    });
  }
}
```

---

### **6. Unit Testing API Calls**

In-depth knowledge includes knowing how to test without actually calling the backend. We use `HttpTestingController`.

**File: `user.service.spec.ts`**
```typescript
import { TestBed } from '@angular/core/testing';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { UserService } from './user.service';

describe('UserService', () => {
  let service: UserService;
  let httpMock: HttpTestingController; // Mocks the backend

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule], // Import testing module instead of real one
      providers: [UserService]
    });
    service = TestBed.inject(UserService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify(); // Verify that no unmatched requests are outstanding
  });

  it('should retrieve users from API', () => {
    const dummyUsers = [
      { id: 1, name: 'John' },
      { id: 2, name: 'Doe' }
    ];

    service.getUsers().subscribe(users => {
      expect(users.length).toBe(2);
      expect(users).toEqual(dummyUsers);
    });

    // Expect a request to the URL
    const req = httpMock.expectOne(service['apiUrl']);
    
    // Assert it was a GET request
    expect(req.request.method).toBe('GET');
    
    // Provide the dummy data as response
    req.flush(dummyUsers);
  });
});
```

### **Summary Checklist for Senior Angular Developer:**

1.  **State Management:** Use `BehaviorSubject` or Signals for state, don't just rely on component variables.
2.  **Operators:** Master `switchMap` (cancel previous), `mergeMap` (parallel), `forkJoin` (wait for all).
3.  **Interceptors:** Use them for **Auth**, **Global Error Handling**, **Loading Spinners**, and **Caching**.
4.  **Testing:** Always use `HttpTestingController` to mock backend responses in unit tests.
5.  **Security:** Never store tokens in `localStorage` if you can avoid it (use `HttpOnly` cookies), but if you do use `localStorage`, sanitize the data.
