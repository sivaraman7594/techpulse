<!-- part: HTTP, API Integration, Interceptors & Security -->
# Angular Full Set 2 — Advanced Interceptors, Typeahead, Guards & Testing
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

<!-- examples:start -->
## More examples & practice

The note shows senior patterns in class-based and NgModule style. These examples add the current standalone versions (signals, functional interceptors, `provideHttpClientTesting`) and cover gaps: a cache with expiry, upload progress, error cases in tests and the difference between `switchMap`, `mergeMap`, `concatMap` and `exhaustMap`.

### Example 1 — Loading spinner with a signal counter (functional interceptor)
The same idea as the note's loading interceptor, but the pending count lives in a signal. The overlay needs no async pipe, and `finalize` still runs on success, error and cancel.
```ts
// loading.service.ts
import { Injectable, computed, signal } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class LoadingService {
  private pending = signal(0);
  readonly isLoading = computed(() => this.pending() > 0);

  start() { this.pending.update(n => n + 1); }
  stop()  { this.pending.update(n => Math.max(0, n - 1)); }
}

// loading.interceptor.ts
import { inject } from '@angular/core';
import { HttpInterceptorFn } from '@angular/common/http';
import { finalize } from 'rxjs';

export const loadingInterceptor: HttpInterceptorFn = (req, next) => {
  const loading = inject(LoadingService);
  loading.start();
  return next(req).pipe(finalize(() => loading.stop()));
};

// app.component.ts
@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet],
  template: `
    @if (loading.isLoading()) { <div class="overlay">Loading...</div> }
    <router-outlet />
  `
})
export class AppComponent {
  loading = inject(LoadingService);
}
```
```text
3 requests start      -> pending = 3, overlay visible
2 requests finish     -> pending = 1, overlay still visible
last request finishes -> pending = 0, overlay hidden
```
**Why it matters:** the counter stops the spinner from disappearing while other requests are still running.

### Example 2 — Cache with expiry and invalidation on writes
The note's cache never expires, so a user could see old data forever. This version keeps entries for 60 seconds and clears the cache when something is changed.
```ts
// cache.interceptor.ts
import { HttpInterceptorFn, HttpResponse } from '@angular/common/http';
import { of, tap } from 'rxjs';

interface CacheEntry { response: HttpResponse<unknown>; expires: number; }

const TTL_MS = 60_000;
const cache = new Map<string, CacheEntry>();

export const cacheInterceptor: HttpInterceptorFn = (req, next) => {
  if (req.method !== 'GET') {
    // after a successful POST/PUT/DELETE the cached lists may be wrong
    return next(req).pipe(
      tap(event => { if (event instanceof HttpResponse) cache.clear(); })
    );
  }

  const hit = cache.get(req.urlWithParams);
  if (hit && hit.expires > Date.now()) {
    return of(hit.response.clone());
  }

  return next(req).pipe(
    tap(event => {
      if (event instanceof HttpResponse) {
        cache.set(req.urlWithParams, { response: event, expires: Date.now() + TTL_MS });
      }
    })
  );
};
```
```text
GET /api/countries            -> network (cached)
GET /api/countries            -> from cache, no network call
POST /api/countries (success) -> cache cleared
GET /api/countries            -> network again
```
**Why it matters:** cache only data that changes rarely, and always give it an expiry.

> [!WARNING]
> Never cache responses that contain user-specific data in a module-level map shared across users. Clear the cache on logout.

### Example 3 — Modern typeahead with a FormControl and signals
The note uses a `Subject` and a manual `(input)` handler. A `FormControl` already exposes `valueChanges`, and `toSignal` handles subscription and cleanup. Short terms are ignored and an API error does not kill the stream.
```ts
// user-search.component.ts
import { Component, inject } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { toSignal } from '@angular/core/rxjs-interop';
import { catchError, debounceTime, distinctUntilChanged, map, of, switchMap } from 'rxjs';

@Component({
  selector: 'app-user-search',
  standalone: true,
  imports: [ReactiveFormsModule],
  template: `
    <input [formControl]="term" placeholder="Search users..." class="form-control">
    <ul>
      @for (u of users(); track u.id) {
        <li>{{ u.name }}</li>
      } @empty {
        <li>No results</li>
      }
    </ul>
  `
})
export class UserSearchComponent {
  private userService = inject(UserService);
  term = new FormControl('', { nonNullable: true });

  users = toSignal(
    this.term.valueChanges.pipe(
      debounceTime(300),
      map(t => t.trim()),
      distinctUntilChanged(),
      switchMap(t =>
        t.length < 2
          ? of<User[]>([])                                      // do not call the API
          : this.userService.searchUsers(t).pipe(
              catchError(() => of<User[]>([]))                  // error inside switchMap
            )
      )
    ),
    { initialValue: [] as User[] }
  );
}
```
```text
types "a"         -> no request
types "ang"       -> after 300 ms: GET /api/users?search=ang
types "angu" fast -> earlier request cancelled, only the latest result is shown
```
**Why it matters:** `catchError` inside `switchMap` keeps the outer stream alive. If it were outside, the first error would end the search for good.

### Example 4 — Upload a file with a progress bar
The note uploads a file but cannot show progress. Using `observe: 'events'` and `reportProgress: true` gives progress events.
```ts
// user.service.ts
uploadProfilePhoto(file: File) {
  const formData = new FormData();
  formData.append('file', file);          // key must match the backend parameter name
  return this.http.post<{ url: string }>(`${this.apiUrl}/upload`, formData, {
    reportProgress: true,
    observe: 'events'                     // no manual Content-Type header
  });
}

// profile-photo.component.ts
import { HttpEventType } from '@angular/common/http';

@Component({
  selector: 'app-profile-photo',
  standalone: true,
  template: `
    <input type="file" accept="image/*" (change)="onFileSelected($event)">
    @if (progress() > 0 && progress() < 100) {
      <progress [value]="progress()" max="100"></progress>
    }
    @if (photoUrl()) { <img [src]="photoUrl()" alt="Profile photo"> }
  `
})
export class ProfilePhotoComponent {
  private userService = inject(UserService);
  progress = signal(0);
  photoUrl = signal<string | null>(null);

  onFileSelected(event: Event) {
    const file = (event.target as HTMLInputElement).files?.[0];
    if (!file) return;

    this.userService.uploadProfilePhoto(file).subscribe(e => {
      if (e.type === HttpEventType.UploadProgress && e.total) {
        this.progress.set(Math.round((100 * e.loaded) / e.total));
      } else if (e.type === HttpEventType.Response) {
        this.photoUrl.set(e.body?.url ?? null);
      }
    });
  }
}
```
```text
progress: 12 -> 47 -> 83 -> 100
response body: { "url": "/files/photos/42.jpg" }
```
**Why it matters:** the browser needs to create the multipart boundary, so never set `Content-Type` yourself for `FormData`.

### Example 5 — Testing with the current testing providers, including errors and interceptors
`HttpClientTestingModule` is deprecated. Use `provideHttpClient()` with `provideHttpClientTesting()`. The tests below check a POST body, an error response, and that an interceptor adds the header.
```ts
import { TestBed } from '@angular/core/testing';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';

describe('UserService with authInterceptor', () => {
  let service: UserService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        { provide: AuthService, useValue: { getToken: () => 'abc123' } },
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting()
      ]
    });
    service = TestBed.inject(UserService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  it('sends the body and the bearer token', () => {
    service.createUser({ name: 'Ann', email: 'ann@example.com' }).subscribe();

    const req = httpMock.expectOne('https://api.example.com/users');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ name: 'Ann', email: 'ann@example.com' });
    expect(req.request.headers.get('Authorization')).toBe('Bearer abc123');
    req.flush({ id: 5, name: 'Ann', email: 'ann@example.com' }, { status: 201, statusText: 'Created' });
  });

  it('passes a 404 to the subscriber', () => {
    let status = 0;
    service.getUserById(99).subscribe({ error: e => (status = e.status) });

    httpMock.expectOne('https://api.example.com/users/99')
      .flush('Not found', { status: 404, statusText: 'Not Found' });

    expect(status).toBe(404);
  });
});
```
```text
UserService with authInterceptor
  ok sends the body and the bearer token
  ok passes a 404 to the subscriber
```
**Why it matters:** `httpMock.verify()` in `afterEach` fails the test if a request was made that the test did not expect.

### Example 6 — switchMap, mergeMap, concatMap or exhaustMap?
The summary lists `switchMap` and `mergeMap`. The right choice depends on what should happen when a new event arrives while the previous request is still running. Here the user clicks Save three times quickly.
```ts
import { interval, of, delay, take, map, exhaustMap } from 'rxjs';

const save = (n: number) => of(`saved ${n}`).pipe(delay(100));   // fake 100 ms API call
const clicks$ = interval(10).pipe(take(3), map(i => i + 1));      // clicks 1, 2, 3

clicks$.pipe(exhaustMap(n => save(n))).subscribe(console.log);
// replace exhaustMap with switchMap, mergeMap or concatMap to compare
```
```text
exhaustMap : saved 1                        (ignores clicks while busy, good for Save buttons)
switchMap  : saved 3                        (cancels older calls, good for search and typeahead)
mergeMap   : saved 1, saved 2, saved 3      (all in parallel, order not guaranteed)
concatMap  : saved 1, saved 2, saved 3      (one after another, order kept, about 300 ms total)
```
**Why it matters:** `switchMap` on a save button can cancel a write the user wanted. Use `exhaustMap` or `concatMap` for writes.

### Practice
1. Why is the typeahead's `catchError` placed inside `switchMap`?
   **Answer:** An error ends the outer stream. Inside the inner observable, the error only ends that one request, and the search keeps working for the next keystroke.
2. Which `HttpTestingController` call fails a test if any unexpected request was made?
   **Answer:** `httpMock.verify()`, usually in `afterEach`.
3. Write the options that make `HttpClient.post` emit upload progress events.
   **Answer:** `{ reportProgress: true, observe: 'events' }`, then check `event.type === HttpEventType.UploadProgress`.
<!-- examples:end -->
