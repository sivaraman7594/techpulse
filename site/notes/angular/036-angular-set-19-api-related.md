<!-- part: Interview Q&A -->
# Angular set 19 - api related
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
