<!-- part: HTTP, API Integration, Interceptors & Security -->
# Angular Interview Set 7 — File Upload, Offline Queue, Preloading & NgRx Effects
> From your notes · Angular · updated 12 Mar 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> Resilient and scalable app patterns: upload progress, conditional retry, offline request queuing, custom preloading and NgRx Effects to keep API logic out of components.

```mermaid
flowchart LR
    A["User action"] --> B["Dispatch action"]
    B --> C["Effect"]
    C --> D["API call"]
    D -->|"success"| E["Success action"]
    D -->|"failure"| F["Failure action"]
    E --> G["Reducer updates store"]
    F --> G
```

### Key points
- **Upload progress**: `reportProgress: true, observe: 'events'` emits `UploadProgress` events.
- **Smart retry**: retry only transient errors (5xx, network), never 4xx.
- **Offline queue**: store failed requests and replay when back online.
- **Custom preloading**: a `PreloadingStrategy` decides which lazy routes to prefetch.
- **NgRx Effects**: handle side effects like HTTP outside components and reducers.

### Quick example
```typescript
this.http.get<Item[]>('/api/items').pipe(
  retry({
    count: 3,
    delay: (err) => err.status >= 500 ? timer(1000) : throwError(() => err)
  })
).subscribe();
// 5xx: retried up to 3 times; 4xx: fails immediately
```

> [!TIP]
> Retrying non-idempotent requests like POST can create duplicates; limit retries to safe or idempotent calls.
<!-- visual:end -->

Here are advanced Angular topics with deep-dive explanations, focusing on complex API interactions, performance optimization, and architectural patterns.

---

### **1. File Upload with Progress Tracking**
**Scenario:** A user needs to upload a large video file (e.g., 500MB). A standard POST request provides no feedback. The user thinks the app is frozen and refreshes the page.

**Deep Dive Explanation:**
Standard `HttpClient` calls wait for the full response before notifying the component. To show a progress bar, we need to listen to the **events** emitted during the upload process. Angular’s `HttpClient` allows us to set `reportProgress: true` and observe `'events'`.

**Service Code:**
```typescript
import { Injectable } from '@angular/core';
import { HttpClient, HttpRequest, HttpEventType, HttpResponse } from '@angular/common/http';
import { Observable, map, filter, tap } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class UploadService {
  constructor(private http: HttpClient) {}

  uploadFile(file: File): Observable<number> {
    const formData = new FormData();
    formData.append('file', file);

    // 1. Create a generic HttpRequest instead of a simple post
    const req = new HttpRequest('POST', '/api/upload', formData, {
      reportProgress: true, // Enable progress tracking
      responseType: 'json'
    });

    return this.http.request(req).pipe(
      // 2. Filter for specific event types
      map(event => {
        if (event.type === HttpEventType.UploadProgress) {
          // Calculate percentage
          const percentDone = Math.round(100 * event.loaded / (event.total || 1));
          return percentDone;
        }
        return 0; // Default return if not progress event
      }),
      filter(progress => progress > 0) // Only emit when we have progress
    );
  }
}
```

**Component Code:**
```typescript
progress = 0;

onFileSelected(event: any) {
  const file = event.target.files[0];
  
  this.uploadService.uploadFile(file).subscribe({
    next: (percent) => {
      this.progress = percent;
      console.log(`Uploaded: ${percent}%`);
    },
    complete: () => {
      console.log('Upload Complete!');
      this.progress = 0; // Reset
    },
    error: (err) => console.error('Upload failed', err)
  });
}
```

---

### **2. Smart Retry Logic (Conditional Retry)**
**Scenario:** A mobile user temporarily loses connectivity. Your app tries to fetch data. A simple "Retry" button is annoying. You want the app to automatically retry, but **only** for network errors or server overloads (503), not for "Unauthorized" (401) or "Not Found" (404).

**Deep Dive Explanation:**
Using RxJS `retry`, we can inject logic to decide *if* a specific error is worth retrying. This prevents hammering the server with useless requests (like retrying a 404 request 5 times).

**Interceptor/Service Code:**
```typescript
import { Injectable } from '@angular/core';
import { HttpInterceptor, HttpHandler, HttpRequest, HttpEvent, HttpErrorResponse } from '@angular/common/http';
import { Observable, throwError, timer } from 'rxjs';
import { retryWhen, mergeMap, finalize } from 'rxjs/operators';

@Injectable()
export class SmartRetryInterceptor implements HttpInterceptor {
  
  intercept(req: HttpRequest<any>, next: HttpHandler): Observable<HttpEvent<any>> {
    return next.handle(req).pipe(
      this.smartRetry(3, 1000) // Max 3 retries, starting at 1s delay
    );
  }

  private smartRetry(maxRetries: number, delayMs: number) {
    let retries = 0;

    return retryWhen((errors) => 
      errors.pipe(
        mergeMap((error: HttpErrorResponse) => {
          // LOGIC: Only retry on 0 (network error) or 5xx (server errors)
          const shouldRetry = 
            (error.status === 0 || (error.status >= 500 && error.status < 600)) 
            && retries < maxRetries;

          if (shouldRetry) {
            retries++;
            console.log(`Retrying request. Attempt ${retries}/${maxRetries}`);
            // Exponential backoff: 1s, 2s, 4s...
            return timer(delayMs * Math.pow(2, retries - 1));
          }
          
          // If we shouldn't retry, throw the error to the component
          return throwError(() => error);
        })
      )
    );
  }
}
```

---

### **3. Offline Mode & Request Queuing (PWA Pattern)**
**Scenario:** You are building a field agent app. The agent enters data in a remote area with no signal. You want the app to accept the input, show a "Saved Locally" message, and automatically sync to the server when the internet returns.

**Deep Dive Explanation:**
This requires combining `window.addEventListener` for network status and a local storage queue (IndexedDB or LocalStorage) to hold failed requests.

**Service Code:**
```typescript
import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { fromEvent, firstValueFrom } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class OfflineService {
  private requestQueue: any[] = [];

  constructor(private http: HttpClient) {
    this.listenForNetworkChanges();
  }

  // 1. Try to save data
  async saveData(payload: any) {
    if (navigator.onLine) {
      return firstValueFrom(this.http.post('/api/save', payload));
    } else {
      // 2. If offline, push to queue
      this.requestQueue.push(payload);
      this.saveQueueToStorage();
      console.log('Offline: Added to queue');
      return Promise.resolve({ status: 'queued' });
    }
  }

  // 3. Listen for "Online" event
  private listenForNetworkChanges() {
    window.addEventListener('online', () => {
      console.log('Network is back! Processing queue...');
      this.processQueue();
    });
  }

  // 4. Process the queue
  private async processQueue() {
    const queue = this.getQueueFromStorage();
    
    for (const item of queue) {
      try {
        await firstValueFrom(this.http.post('/api/save', item));
        console.log('Synced item successfully');
        // Remove item from queue logic...
      } catch (err) {
        console.error('Failed to sync item', err);
      }
    }
  }
  
  // Helpers for LocalStorage
  private saveQueueToStorage() { /* ... */ }
  private getQueueFromStorage(): any[] { /* ... */ return []; }
}
```

---

### **4. Custom Preloading Strategy**
**Scenario:** You have a large app. Lazy loading is enabled, but users complain that clicking a module for the first time takes time to load.

**Deep Dive Explanation:**
Standard `PreloadingStrategy.PreloadAllModules` downloads everything, wasting bandwidth. A **Custom Strategy** allows you to decide *which* modules to preload based on user roles or importance.

**File: `selective-preloading.strategy.ts`**
```typescript
import { Injectable } from '@angular/core';
import { PreloadingStrategy, Route } from '@angular/router';
import { Observable, of } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class SelectivePreloadingStrategy implements PreloadingStrategy {
  
  preload(route: Route, load: () => Observable<any>): Observable<any> {
    // 1. Check if route has data flag 'preload: true'
    if (route.data && route.data['preload']) {
      console.log(`Preloading module: ${route.path}`);
      return load(); // Load this module in the background immediately
    } else {
      return of(null); // Do not load
    }
  }
}
```

**Routing Config:**
```typescript
{
  path: 'dashboard',
  loadChildren: () => import('./dashboard/dashboard.module').then(m => m.DashboardModule),
  data: { preload: true } // This module will preload after the app starts
},
{
  path: 'admin',
  loadChildren: () => import('./admin/admin.module').then(m => m.AdminModule),
  data: { preload: false } // This stays lazy until visited
}
```

---

### **5. NgRx Effects (Decoupling API Logic)**
**Scenario:** You have a button that triggers an API call. On success, you need to:
1. Update the UI state.
2. Show a Success Toast.
3. Log analytics to an external service.

Writing all this in a component makes it messy. In a real-time enterprise app, we use **NgRx Effects**.

**Deep Dive Explanation:**
Effects listen for `Actions` dispatched from components (or other effects). They handle side effects (API calls) and dispatch new actions with the results. The component only says "I want to load data", it doesn't care how.

**File: `user.effects.ts`**
```typescript
import { Injectable } from '@angular/core';
import { Actions, createEffect, ofType } from '@ngrx/effects';
import { HttpClient } from '@angular/common/http';
import { catchError, map, mergeMap, tap } from 'rxjs/operators';
import { of } from 'rxjs';

@Injectable()
export class UserEffects {
  
  // 1. Listen for 'Load Users' action
  loadUsers$ = createEffect(() => this.actions$.pipe(
    ofType('[Users Page] Load Users'),
    mergeMap(() => this.http.get<any[]>('/api/users').pipe(
      // 2. On success, dispatch Success action with data
      map(users => ({ type: '[Users API] Load Success', payload: users })),
      // 3. On failure, dispatch Failure action
      catchError(error => of({ type: '[Users API] Load Failure', payload: error }))
    ))
  ));

  // 4. Separate effect for side-effects (Toast/Logging)
  loadSuccess$ = createEffect(() => this.actions$.pipe(
    ofType('[Users API] Load Success'),
    tap(() => {
      console.log('Analytics: Users loaded successfully');
      // this.toastr.success('Users loaded');
    })
  ), { dispatch: false }); // This effect does not dispatch a new action

  constructor(
    private actions$: Actions,
    private http: HttpClient
  ) {}
}
```

**Component Usage:**
```typescript
// Component is extremely clean
loadUsers() {
  this.store.dispatch({ type: '[Users Page] Load Users' });
}
```

<!-- examples:start -->
## More examples & practice

The note uses patterns that have newer forms: `retryWhen` is deprecated, interceptors are now functions, and NgRx has functional effects. These examples rebuild the main ideas the current way and fill the gaps the note leaves as comments, such as the offline queue storage.

### Example 1 — Upload with a typed progress state and cancel
The note's service returns only a number. A union type lets the component tell "uploading" from "finished" and read the server response at the end.
```ts
import { HttpClient, HttpEventType } from '@angular/common/http';
import { filter, map, Observable } from 'rxjs';

export interface UploadResult { fileId: string; url: string; }
export type UploadState =
  | { state: 'uploading'; progress: number }
  | { state: 'done'; result: UploadResult };

@Injectable({ providedIn: 'root' })
export class UploadService {
  private http = inject(HttpClient);

  upload(file: File): Observable<UploadState> {
    const body = new FormData();
    body.append('file', file, file.name);

    return this.http.post<UploadResult>('/api/upload', body, {
      reportProgress: true,
      observe: 'events',
    }).pipe(
      map((e): UploadState | null => {
        switch (e.type) {
          case HttpEventType.UploadProgress:
            return { state: 'uploading', progress: e.total ? Math.round((100 * e.loaded) / e.total) : 0 };
          case HttpEventType.Response:
            return { state: 'done', result: e.body! };
          default:
            return null;
        }
      }),
      filter((s): s is UploadState => s !== null)
    );
  }
}
```
```ts
@Component({
  selector: 'app-uploader',
  standalone: true,
  template: `
    <input type="file" (change)="pick($event)" />
    @if (status(); as s) {
      @if (s.state === 'uploading') {
        <progress max="100" [value]="s.progress"></progress> {{ s.progress }}%
        <button (click)="cancel()">Cancel</button>
      } @else {
        <p>Uploaded: {{ s.result.url }}</p>
      }
    }
  `,
})
export class UploaderComponent {
  private uploads = inject(UploadService);
  status = signal<UploadState | null>(null);
  private sub?: Subscription;

  pick(e: Event) {
    const file = (e.target as HTMLInputElement).files?.[0];
    if (!file) return;
    this.sub = this.uploads.upload(file).subscribe(s => this.status.set(s));
  }

  cancel() {
    this.sub?.unsubscribe();   // aborts the XHR, the upload stops
    this.status.set(null);
  }
}
```
```text
12%  ->  47%  ->  100%  ->  Uploaded: /files/a1b2.mp4
```
**Why it matters:** unsubscribing from an `HttpClient` request cancels the underlying request, so "Cancel" works with no extra code.

### Example 2 — A functional retry interceptor (replacing `retryWhen`)
`retryWhen` is deprecated and class interceptors are legacy. This version retries only safe methods and only for transient errors, with exponential backoff and a little random jitter.
```ts
import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { retry, timer, throwError } from 'rxjs';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'PUT', 'DELETE']);   // idempotent by definition
const TRANSIENT = new Set([0, 502, 503, 504]);                    // 0 = network error

export const retryInterceptor: HttpInterceptorFn = (req, next) => {
  if (!SAFE_METHODS.has(req.method)) return next(req);

  return next(req).pipe(
    retry({
      count: 3,
      delay: (error: HttpErrorResponse, attempt) => {
        if (!TRANSIENT.has(error.status)) return throwError(() => error);
        const backoff = 2 ** (attempt - 1) * 500;          // 500, 1000, 2000
        const jitter = Math.random() * 200;                // avoids all clients retrying together
        return timer(backoff + jitter);
      },
    })
  );
};

// app.config.ts
provideHttpClient(withInterceptors([retryInterceptor]));
```
```text
GET /api/items -> 503, 503, 200  => 2 retries, the caller only sees the 200
GET /api/items -> 404            => no retry, error reaches the caller
POST /api/orders -> 503          => no retry, error reaches the caller
```
**Why it matters:** retry rules live in one place, and the method check stops a retry from creating duplicates.

### Example 3 — An offline queue with real storage and idempotency keys
The note leaves `saveQueueToStorage` empty. Here the queue is a signal that is saved to `localStorage` automatically, and each item has an id the server can use to ignore duplicates.
```ts
interface QueuedPost { id: string; url: string; body: unknown; }
const KEY = 'offline-queue';

@Injectable({ providedIn: 'root' })
export class OfflineQueue {
  private http = inject(HttpClient);

  private queue = signal<QueuedPost[]>(JSON.parse(localStorage.getItem(KEY) ?? '[]'));
  readonly pending = computed(() => this.queue().length);

  constructor() {
    effect(() => localStorage.setItem(KEY, JSON.stringify(this.queue())));   // persist on every change
    fromEvent(window, 'online').pipe(takeUntilDestroyed()).subscribe(() => this.flush());
  }

  async post(url: string, body: unknown) {
    const item: QueuedPost = { id: crypto.randomUUID(), url, body };
    if (!navigator.onLine) {
      this.queue.update(q => [...q, item]);
      return 'queued' as const;
    }
    await this.send(item);
    return 'sent' as const;
  }

  async flush() {
    for (const item of this.queue()) {
      try {
        await this.send(item);
        this.queue.update(q => q.filter(x => x.id !== item.id));   // remove only after success
      } catch {
        break;                                                      // still offline: keep order, try later
      }
    }
  }

  private send(item: QueuedPost) {
    return firstValueFrom(
      this.http.post(item.url, item.body, { headers: { 'Idempotency-Key': item.id } })
    );
  }
}
```
```text
Offline: post('/api/visits', {...})  -> 'queued'   (pending() = 1, saved in localStorage)
Back online: 'online' event          -> POST with Idempotency-Key, pending() = 0
```
**Why it matters:** if the app closes while offline, the queue survives. If a request reached the server but the response was lost, the same key lets the API ignore the repeat.

> [!TIP]
> For large payloads such as photos, use IndexedDB instead of `localStorage` (about 5 MB limit), and for background sync consider the service worker.

### Example 4 — Selective preloading with a delay
Preload only the routes marked in route data, and wait a few seconds so the first screen is not slowed down.
```ts
import { Injectable } from '@angular/core';
import { PreloadingStrategy, Route } from '@angular/router';
import { EMPTY, Observable, mergeMap, timer } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class SelectivePreloadingStrategy implements PreloadingStrategy {
  preload(route: Route, load: () => Observable<unknown>): Observable<unknown> {
    const delay = route.data?.['preloadAfterMs'];
    return typeof delay === 'number'
      ? timer(delay).pipe(mergeMap(() => load()))
      : EMPTY;                          // not marked: stays lazy
  }
}

// app.config.ts
provideRouter(routes, withPreloading(SelectivePreloadingStrategy));

// routes
export const routes: Routes = [
  { path: 'dashboard', loadChildren: () => import('./dashboard/routes').then(m => m.routes), data: { preloadAfterMs: 2000 } },
  { path: 'reports',   loadComponent: () => import('./reports/reports.component').then(m => m.ReportsComponent), data: { preloadAfterMs: 8000 } },
  { path: 'admin',     loadChildren: () => import('./admin/routes').then(m => m.routes) },   // no data: only loads when visited
];
```
```text
t=0s   app starts
t=2s   dashboard chunk downloaded in the background
t=8s   reports chunk downloaded
admin chunk: downloaded only when the user opens /admin
```
**Why it matters:** `loadComponent` and `loadChildren` both work with a preloading strategy, so it applies to standalone apps too.

### Example 5 — NgRx Effects with functional effects and action groups
The note uses string action types, which are easy to mistype. `createActionGroup` makes typed actions, and functional effects (NgRx 16+) need no class.
```ts
// users.actions.ts
import { createActionGroup, emptyProps, props } from '@ngrx/store';

export const UsersActions = createActionGroup({
  source: 'Users Page',
  events: {
    Load: emptyProps(),
    'Load Success': props<{ users: User[] }>(),
    'Load Failure': props<{ error: string }>(),
  },
});
// creates: UsersActions.load(), UsersActions.loadSuccess({ users }), UsersActions.loadFailure({ error })
```
```ts
// users.effects.ts
import { inject } from '@angular/core';
import { Actions, createEffect, ofType } from '@ngrx/effects';
import { catchError, exhaustMap, map, of, tap } from 'rxjs';

export const loadUsers = createEffect(
  (actions$ = inject(Actions), api = inject(UserApi)) =>
    actions$.pipe(
      ofType(UsersActions.load),
      exhaustMap(() =>
        api.getAll().pipe(
          map(users => UsersActions.loadSuccess({ users })),
          catchError(err => of(UsersActions.loadFailure({ error: err.message })))
        )
      )
    ),
  { functional: true }
);

export const toastOnFailure = createEffect(
  (actions$ = inject(Actions), toast = inject(ToastService)) =>
    actions$.pipe(
      ofType(UsersActions.loadFailure),
      tap(({ error }) => toast.error(error))
    ),
  { functional: true, dispatch: false }
);
```
```ts
// users.reducer.ts and app.config.ts
export const usersReducer = createReducer(
  { users: [] as User[], error: null as string | null },
  on(UsersActions.loadSuccess, (state, { users }) => ({ ...state, users, error: null })),
  on(UsersActions.loadFailure, (state, { error }) => ({ ...state, error }))
);

provideStore({ users: usersReducer }),
provideEffects({ loadUsers, toastOnFailure }),
```
```ts
// component: still tiny
users = inject(Store).selectSignal(state => state.users.users);
constructor() { inject(Store).dispatch(UsersActions.load()); }
```
**Why it matters:** the component only dispatches `load()`. The HTTP call, the error toast and the state change are each in their own file and each can be tested alone. `exhaustMap` ignores repeated clicks while a load is running.

### Practice
1. In Example 2, the server answers 429 (Too Many Requests) with a `Retry-After: 5` header. Where would you change the code to wait 5 seconds?
   **Answer:** add 429 to `TRANSIENT` and read the header inside `delay`: `const s = Number(error.headers.get('Retry-After')); return timer(s ? s * 1000 : backoff);`.
2. Add a `retry` to a single call instead of all calls.
   **Answer:** `this.http.get<Item[]>('/api/items').pipe(retry({ count: 2, delay: 1000 }))`. A number `delay` is milliseconds between attempts.
3. Show the progress bar as a percentage text only when the upload is above 0%.
   **Answer:** `@if (s.state === 'uploading' && s.progress > 0) { <span>{{ s.progress }}%</span> }`
<!-- examples:end -->
