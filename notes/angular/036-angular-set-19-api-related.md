<!-- part: HTTP, API Integration, Interceptors & Security -->
# Angular Interview Set 19 — API Adapters, Mocking, forkJoin & Validation Errors
> From your notes · Angular · updated 12 Mar 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> API-facing patterns: isolate the frontend from backend shapes with an adapter, mock the API during development, surface 400 validation errors on fields, cancel stale requests, combine parallel calls and track upload progress.

```mermaid
flowchart LR
    API["Backend DTO"] --> AD["Adapter maps to model"]
    AD --> SV["Service"]
    SV --> CO["Component uses clean model"]
```

### Key points
- **Adapter pattern** converts backend DTOs into UI models so API changes touch one place.
- **API mocking** (interceptor or mock server) lets frontend work without the backend.
- **400 validation errors** are mapped onto form controls with `setErrors`.
- **Debounce** limits request rate; **cancel on navigate** stops requests of a destroyed view.
- **forkJoin** waits for all calls to complete once; **combineLatest** emits whenever any source emits.
- **Upload progress** uses `reportProgress: true` and `observe: 'events'`.

### Quick example
```typescript
this.http.post('/api/upload', form, { reportProgress: true, observe: 'events' })
  .subscribe(e => {
    if (e.type === HttpEventType.UploadProgress && e.total) {
      this.percent = Math.round(100 * e.loaded / e.total); // 0..100
    }
  });
```

> [!TIP]
> forkJoin never emits if any source never completes, and it errors if any source errors; know when to use combineLatest instead.
<!-- visual:end -->

Here are advanced **API-related** scenarios in Angular, covering real-world challenges like data consistency, development without a backend, and handling complex validation errors.

---

### **1. The Adapter Pattern (Decoupling Frontend from Backend)**
**Scenario:** The backend API changes a field name from `user_name` to `userName`. You have 50 components using `data.user_name`. Fixing them all is a nightmare.

**Level 1: Basic (Direct Binding)**
*   *Concept:* Bind directly to the API response structure in your components.
*   *Risk:* Tight coupling. If the backend changes, your app breaks.

**Level 2: Advanced (Adapter Pattern)**
*   *Concept:* Create a "Middleman" service. It converts Backend Data -> Frontend Model. The component only knows the Frontend Model.
*   *Code:*

```typescript
// 1. Define the Frontend Model (How WE want the data)
export interface User {
  fullName: string;
  id: number;
  isActive: boolean;
}

// 2. Define the API DTO (How the BACKEND sends it)
interface UserApiDTO {
  user_name: string; // snake_case from backend
  user_id: number;
  status: 'active' | 'inactive';
}

@Injectable({ providedIn: 'root' })
export class UserService {
  private apiUrl = 'api/users';

  constructor(private http: HttpClient) {}

  getUsers(): Observable<User[]> {
    return this.http.get<UserApiDTO[]>(this.apiUrl).pipe(
      // 3. Transform data here
      map(apiData => this.adapter(apiData))
    );
  }

  // The Adapter Logic
  private adapter(dtos: UserApiDTO[]): User[] {
    return dtos.map(dto => ({
      fullName: dto.user_name,    // Mapping snake_case to camelCase
      id: dto.user_id,
      isActive: dto.status === 'active' // Mapping string to boolean
    }));
  }
}
```

---

### **2. API Mocking (Backend-less Development)**
**Scenario:** The frontend team is ready to code, but the backend API is 2 weeks behind. You don't want to wait.

**Level 1: Basic (Hardcoded Data)**
*   *Concept:* Comment out the real HTTP call and return a local variable. You have to remember to uncomment it later (often forgotten).

**Level 2: Advanced (HttpInterceptor Mocking)**
*   *Concept:* Create an Interceptor that detects specific API URLs and returns mock data *only in development environment*. The real code remains untouched.

**Code:**
```typescript
// mock-api.interceptor.ts
import { Injectable } from '@angular/core';
import { HttpInterceptor, HttpRequest, HttpHandler, HttpEvent, HttpResponse } from '@angular/common/http';
import { Observable, of } from 'rxjs';
import { environment } from 'src/environments/environment';

@Injectable()
export class MockApiInterceptor implements HttpInterceptor {
  intercept(req: HttpRequest<any>, next: HttpHandler): Observable<HttpEvent<any>> {
    
    // Only run in development OR if specifically enabled
    if (!environment.production) {
      
      // Check if request matches a specific URL
      if (req.url.includes('/api/users') && req.method === 'GET') {
        console.log('Mocking API: /api/users');
        
        const mockUsers = [
          { id: 1, name: 'Mock User 1' },
          { id: 2, name: 'Mock User 2' }
        ];

        // Return a mock HttpResponse
        return of(new HttpResponse({ status: 200, body: mockUsers }));
      }
    }

    // Pass through if not mocked
    return next.handle(req);
  }
}
```

---

### **3. Handling Complex Validation Errors (400 Bad Request)**
**Scenario:** A user submits a form. The backend validates and returns a `400 Bad Request` with a list of specific field errors: `{ "email": "Invalid format", "age": "Must be over 18" }`. You need to show these errors next to the correct form fields.

**Level 1: Basic (Generic Alert)**
*   *Concept:* Show a toast message "Submission Failed". The user doesn't know which field is wrong.

**Level 2: Advanced (Mapping Errors to FormControls)**
*   *Concept:* Parse the error object and programmatically set errors on the specific `FormControl` instances.

**Code:**
```typescript
// component.ts
onSubmit() {
  this.userService.createUser(this.form.value).subscribe({
    next: () => alert('Success!'),
    error: (err) => {
      if (err.status === 400 && err.error?.errors) {
        this.setServerErrors(err.error.errors);
      }
    }
  });
}

// Helper function to map API errors to Form Controls
setServerErrors(errors: { [key: string]: string }) {
  for (const field in errors) {
    if (this.form.controls[field]) {
      // 1. Set the error on the control
      this.form.controls[field].setErrors({ 
        serverError: errors[field] 
      });
      
      // 2. Optional: Mark as touched so the user sees the error immediately
      this.form.controls[field].markAsTouched();
    }
  }
}
```

**Template:**
```html
<input formControlName="email">
<!-- Show generic errors AND server-specific errors -->
<small *ngIf="email.errors?.serverError" class="error">
  {{ email.errors.serverError }}
</small>
```

---

### **4. Cancellation: Debouncing vs. Cancelling on Navigate**
**Scenario:** 
1.  User types in a search box (Don't fire API for every keystroke).
2.  User navigates away from the page (Cancel the pending API call).

**Level 1: Basic (Async Pipe)**
*   *Concept:* The `async` pipe automatically unsubscribes when the component is destroyed. This handles the navigation case.

**Level 2: Advanced (Debounce + DistinctUntilChanged)**
*   *Concept:* For search inputs, we must add timing logic to prevent spamming the API.

**Code:**
```typescript
// component.ts
import { Subject } from 'rxjs';
import { debounceTime, distinctUntilChanged, switchMap } from 'rxjs/operators';

export class SearchComponent implements OnDestroy {
  private searchTerms = new Subject<string>();

  results$: Observable<any>;

  constructor(private dataService: DataService) {
    this.results$ = this.searchTerms.pipe(
      debounceTime(300),       // Wait 300ms after last keystroke
      distinctUntilChanged(),  // Ignore if text is same as previous
      switchMap(term => this.dataService.search(term)) // Switch to new search
    );
  }

  // Triggered by input event
  search(term: string) {
    this.searchTerms.next(term);
  }
  
  // Optional: Clean up Subject on destroy (good practice)
  ngOnDestroy() {
    this.searchTerms.complete();
  }
}
```

---

### **5. Parallel Requests with Dependent Data (`forkJoin` vs `combineLatest`)**
**Scenario:** You need to load a User Profile AND their Settings simultaneously. The page shouldn't show until both are ready.

**Level 1: Basic (Nested Subscribe)**
*   *Problem:* "Pyramid of Doom". Slow sequential loading.

**Level 2: Advanced (forkJoin)**
*   *Concept:* Wait for all observables to complete, then emit the last values from each.
*   *Code:*

```typescript
import { forkJoin } from 'rxjs';

loadDashboard() {
  this.isLoading = true;

  forkJoin({
    profile: this.http.get('/api/profile'),
    settings: this.http.get('/api/settings'),
    notifications: this.http.get('/api/notifications')
  }).subscribe({
    next: (results) => {
      // All calls finished successfully
      this.profile = results.profile;
      this.settings = results.settings;
      this.notifications = results.notifications;
      
      this.isLoading = false;
    },
    error: (err) => {
      // If ANY call fails, we end up here.
      this.isLoading = false;
      console.error('Dashboard failed to load', err);
    }
  });
}
```

---

### **6. Uploading Files with Progress Tracking**
**Scenario:** Uploading a 50MB video. The user needs to see a progress bar, not just a frozen screen.

**Level 1: Basic (Post)**
*   *Concept:* `http.post('/upload', file)`. The UI freezes until done.

**Level 2: Advanced (Report Progress)**
*   *Concept:* Listen to `HttpEvent` to track upload percentage.

**Code:**
```typescript
// service.ts
uploadFile(file: File): Observable<number> {
  const formData = new FormData();
  formData.append('file', file);

  const req = new HttpRequest('POST', '/api/upload', formData, {
    reportProgress: true, // KEY CONFIG
    responseType: 'json'
  });

  return this.http.request(req).pipe(
    map(event => this.getProgress(event)),
    filter(progress => progress !== null) // Filter out nulls
  );
}

private getProgress(event: HttpEvent<any>): number | null {
  switch (event.type) {
    case HttpEventType.UploadProgress:
      // Calculate percentage
      return Math.round(100 * event.loaded / (event.total || 1));
    case HttpEventType.Response:
      return 100; // Done
    default:
      return null;
  }
}
```

<!-- examples:start -->
## More examples & practice

These examples show the note's API patterns in modern Angular: a functional mock interceptor, typed forms with server errors, a signal-based search, `forkJoin` with per-call error handling, and a full upload service and component.

### Example 1 — Functional mock interceptor with a small route table
The note's mock interceptor is class-based and handles one URL. Here is a functional version that supports several routes and a fake delay, enabled only through a flag.
```ts
// mock-api.interceptor.ts
import { HttpInterceptorFn, HttpResponse } from '@angular/common/http';
import { delay, of } from 'rxjs';

const mocks: Record<string, unknown> = {
  'GET /api/users': [{ user_id: 1, user_name: 'Ann', status: 'active' }],
  'GET /api/settings': { theme: 'dark' },
};

export const mockApiInterceptor: HttpInterceptorFn = (req, next) => {
  const key = `${req.method} ${req.url}`;
  if (key in mocks) {
    return of(new HttpResponse({ status: 200, body: mocks[key] })).pipe(delay(300));
  }
  return next(req); // not mocked: go to the real backend
};

// app.config.ts
import { environment } from '../environments/environment';

const interceptors = environment.useMockApi ? [mockApiInterceptor] : [];

export const appConfig: ApplicationConfig = {
  providers: [provideHttpClient(withInterceptors(interceptors))],
};
```
```text
GET /api/users    -> 200 (after 300 ms) [{"user_id":1,"user_name":"Ann","status":"active"}]
GET /api/orders   -> forwarded to the real server
```
**Why it matters:** the fake data uses the backend's DTO shape, so the adapter from the note is tested too, and the delay lets you see loading states.

### Example 2 — Server validation errors on a typed reactive form
The note loops over `this.form.controls[field]`. With typed forms, use `get` and show the message with the new control flow. Also handle ASP.NET Core's `ValidationProblemDetails` shape, where each field has an array of messages.
```ts
form = inject(FormBuilder).nonNullable.group({
  email: ['', [Validators.required, Validators.email]],
  age: [18],
});

onSubmit() {
  this.userService.createUser(this.form.getRawValue()).subscribe({
    next: () => this.router.navigate(['/users']),
    error: (err: HttpErrorResponse) => {
      if (err.status !== 400) return;
      // ASP.NET Core: { "errors": { "Email": ["Invalid format"], "Age": ["Must be over 18"] } }
      const errors = err.error?.errors as Record<string, string[]> | undefined;
      for (const [field, messages] of Object.entries(errors ?? {})) {
        const name = field.charAt(0).toLowerCase() + field.slice(1); // Email -> email
        const control = this.form.get(name);
        control?.setErrors({ serverError: messages.join(' ') });
        control?.markAsTouched();
      }
    },
  });
}
```
```html
<input formControlName="email" />
@if (form.controls.email.errors?.['serverError']; as msg) {
  <small class="error">{{ msg }}</small>
}
```
```json
{ "title": "One or more validation errors occurred.", "status": 400,
  "errors": { "Email": ["Invalid format"], "Age": ["Must be over 18"] } }
```
> [!WARNING]
> `setErrors` is cleared on the next validation run of that control. That is good (the error disappears when the user edits the field), but do not set the error on a control and expect it to stay forever.

**Why it matters:** each message appears next to its own field, and the property-name mapping removes the "Email vs email" mismatch that often breaks this feature.

### Example 3 — Search with signals: `toObservable`, `switchMap` and `toSignal`
The note uses a `Subject`. In Angular 16+ the input can be a signal, with the RxJS part kept only for timing and cancelling.
```ts
import { Component, inject, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { debounceTime, distinctUntilChanged, switchMap, of, catchError } from 'rxjs';

@Component({
  selector: 'app-search',
  standalone: true,
  template: `
    <input [value]="term()" (input)="term.set($any($event.target).value)" />
    <ul>
      @for (r of results(); track r.id) { <li>{{ r.name }}</li> }
    </ul>
  `,
})
export class SearchComponent {
  private data = inject(DataService);
  term = signal('');

  results = toSignal(
    toObservable(this.term).pipe(
      debounceTime(300),
      distinctUntilChanged(),
      switchMap(t =>
        t.length < 2 ? of([]) : this.data.search(t).pipe(catchError(() => of([])))
      ),
    ),
    { initialValue: [] as { id: number; name: string }[] },
  );
}
```
**Why it matters:** `toSignal` unsubscribes automatically when the component is destroyed, which covers the "cancel on navigate" case, and `switchMap` cancels the older HTTP call when a new term arrives.

### Example 4 — `forkJoin` where one failure should not break the dashboard
In the note one failing call fails everything. Often a dashboard should still render with partial data.
```ts
import { forkJoin, of, catchError } from 'rxjs';

loadDashboard() {
  this.isLoading.set(true);

  forkJoin({
    profile: this.http.get<Profile>('/api/profile'),               // required
    settings: this.http.get<Settings>('/api/settings')
      .pipe(catchError(() => of(null))),                           // optional
    notifications: this.http.get<Notice[]>('/api/notifications')
      .pipe(catchError(() => of([] as Notice[]))),                 // optional
  }).subscribe({
    next: r => {
      this.dashboard.set(r);
      this.isLoading.set(false);
    },
    error: () => {            // only the required call can reach here
      this.error.set('Profile could not be loaded');
      this.isLoading.set(false);
    },
  });
}
```
```text
profile 200, settings 500, notifications 200
=> dashboard = { profile, settings: null, notifications: [...] }
```
**Why it matters:** `catchError` per call turns a hard failure into a default value, so you decide which calls are essential.

### Example 5 — Upload service and component with progress bar and cancel
The note returns a number from the service. This version also supports cancel (by unsubscribing) and shows a `<progress>` element.
```ts
// upload.service.ts
@Injectable({ providedIn: 'root' })
export class UploadService {
  private http = inject(HttpClient);

  upload(file: File): Observable<{ percent: number; done: boolean }> {
    const body = new FormData();
    body.append('file', file, file.name);

    return this.http.post('/api/upload', body, {
      reportProgress: true,
      observe: 'events',
    }).pipe(
      map((e): { percent: number; done: boolean } | null => {
        if (e.type === HttpEventType.UploadProgress)
          return { percent: Math.round((100 * e.loaded) / (e.total ?? e.loaded)), done: false };
        if (e.type === HttpEventType.Response) return { percent: 100, done: true };
        return null;
      }),
      filter((x): x is { percent: number; done: boolean } => x !== null),
    );
  }
}

// upload.component.ts
export class UploadComponent {
  private svc = inject(UploadService);
  percent = signal(0);
  private sub?: Subscription;

  onFile(input: HTMLInputElement) {
    const file = input.files?.[0];
    if (!file) return;
    this.sub = this.svc.upload(file).subscribe(s => this.percent.set(s.percent));
  }
  cancel() { this.sub?.unsubscribe(); this.percent.set(0); }
}
```
```html
<input type="file" #f (change)="onFile(f)" />
<progress max="100" [value]="percent()"></progress> {{ percent() }}%
<button (click)="cancel()">Cancel</button>
```
**Why it matters:** unsubscribing from an `HttpClient` call aborts the browser request, so cancel needs no extra code.

### Practice
1. Write a `toUser` adapter for one DTO `{ user_id, user_name }` as a pure function and use it with `map`.
   **Answer:**
   ```ts
   const toUser = (d: UserApiDTO): User => ({ id: d.user_id, fullName: d.user_name, isActive: d.status === 'active' });
   getUsers() { return this.http.get<UserApiDTO[]>('/api/users').pipe(map(list => list.map(toUser))); }
   ```
2. You need two calls where the second needs the first's result (user, then the user's orders). Which operator?
   **Answer:** `switchMap` (or `concatMap`): `this.http.get<User>('/api/me').pipe(switchMap(u => this.http.get<Order[]>(`/api/users/${u.id}/orders`)))`. `forkJoin` is only for independent calls.
3. What is the difference between `combineLatest` and `forkJoin` for `[of(1), of(2)]` with a `BehaviorSubject` as a third source?
   **Answer:** `forkJoin` waits for completion, so a `BehaviorSubject` that never completes means it never emits. `combineLatest` emits as soon as every source has a value and again after each new value.
<!-- examples:end -->
