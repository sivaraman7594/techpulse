<!-- part: Interview Q&A -->
# Angular set 7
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
