<!-- part: HTTP, API Integration, Interceptors & Security -->
# Angular Interview Set 21 — Date Parsing, Response Envelopes, SSE & TTL Caching
> From your notes · Angular · updated 12 Mar 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> Handling the awkward parts of API responses: ISO date strings that are not Date objects, response envelopes, empty 204 bodies, SSE vs WebSockets, cancelling on navigation and caching with expiry.

```mermaid
flowchart TD
    R["HTTP response"] --> I["Interceptor"]
    I --> D["Convert date strings to Date"]
    I --> E["Unwrap data from envelope"]
    D --> C["Component gets clean data"]
    E --> C
```

### Key points
- **JSON dates** arrive as strings; convert them in an interceptor or mapper.
- **Envelope pattern** wraps data as `{ data, meta }`; unwrap it once with `map`.
- **204 No Content** has a null body, so do not parse it as JSON.
- **SSE** is one-way server push over HTTP; **WebSockets** are two-way.
- **takeUntilDestroyed** or the async pipe cancels work when the view is destroyed.
- **TTL cache** stores a value with a timestamp and refetches when it is expired.

### Quick example
```typescript
getCached<T>(key: string, ttlMs: number): T | null {
  const raw = localStorage.getItem(key);
  if (!raw) return null;
  const { value, savedAt } = JSON.parse(raw);
  return Date.now() - savedAt < ttlMs ? value as T : null; // null when expired
}
```

> [!TIP]
> Do not store sensitive data in localStorage cache; it is readable by any script on the page.
<!-- visual:end -->

Here are more advanced API-related scenarios focusing on **Data Transformation**, **Network Efficiency**, and **Real-Time connections**.

---

### **1. Automatic Date Parsing (The "JSON Reviver" Problem)**
**Scenario:** You fetch data from the API. JSON returns dates as strings: `"2023-10-25T10:00:00Z"`. In your TypeScript code, you accidentally treat it like a string, but you want it to be a real JavaScript `Date` object immediately.

**Level 1: Basic (Manual Conversion)**
*   *Concept:* In your component or service, manually map strings to Dates.
*   *Problem:* Repetitive code everywhere: `new Date(item.createdAt)`.

**Level 2: Advanced (HttpInterceptor with JSON Reviver)**
*   *Concept:* Intercept the response and use a JSON "Reviver" function. This automatically scans every key-value pair in the JSON response and converts date-strings to Date objects globally.

**Code:**
```typescript
// date-parser.interceptor.ts
import { Injectable } from '@angular/core';
import { HttpInterceptor, HttpRequest, HttpHandler, HttpEvent, HttpResponse } from '@angular/common/http';
import { Observable, map } from 'rxjs';

@Injectable()
export class DateParserInterceptor implements HttpInterceptor {
  // Regex to match ISO date strings (e.g., 2023-10-25T10:00:00Z)
  private isoDateFormat = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d*)?Z$/;

  intercept(req: HttpRequest<any>, next: HttpHandler): Observable<HttpEvent<any>> {
    return next.handle(req).pipe(
      map((event: HttpEvent<any>) => {
        if (event instanceof HttpResponse) {
          // Transform the body using the reviver
          const body = event.body;
          this.convertDates(body);
          return event.clone({ body });
        }
        return event;
      })
    );
  }

  private convertDates(object: any) {
    if (object === null || object === undefined) return;

    if (typeof object === 'object') {
      for (const key of Object.keys(object)) {
        const value = object[key];
        if (typeof value === 'string' && this.isoDateFormat.test(value)) {
          // Convert string to Date object
          object[key] = new Date(value);
        } else if (typeof value === 'object') {
          // Recursively search nested objects/arrays
          this.convertDates(value);
        }
      }
    }
  }
}
```
*Result:* In your entire app, whenever an API returns a date string, you automatically receive a `Date` object.

---

### **2. Unwrapping API Responses (The "Envelope" Pattern)**
**Scenario:** Your enterprise backend wraps all responses in a generic structure:
```json
{
  "statusCode": 200,
  "message": "Success",
  "data": { "id": 1, "name": "User" }
}
```
You don't want your components constantly writing `response.data`.

**Level 1: Basic (Accessing `response.data`)**
*   *Concept:* `this.http.get(...).subscribe(res => this.user = res.data)`

**Level 2: Advanced (Auto-Unwrapping Interceptor)**
*   *Concept:* If the response has a `data` property, extract it before it reaches the component.

**Code:**
```typescript
// unwrap.interceptor.ts
intercept(req: HttpRequest<any>, next: HttpHandler): Observable<HttpEvent<any>> {
  return next.handle(req).pipe(
    map(event => {
      if (event instanceof HttpResponse && event.body?.data) {
        // Clone the event but replace body with the inner data
        return event.clone({ body: event.body.data });
      }
      return event;
    })
  );
}
```
*Result:* Your component now receives the raw `{ id: 1, name: "User" }` directly, keeping your code clean.

---

### **3. Handling "204 No Content" (The Delete Problem)**
**Scenario:** You call an API to delete an item. The backend returns `204 No Content` (Success, but empty body).
Angular's `HttpClient` might throw an error or parse this as `null` if configured incorrectly, especially if you expect JSON.

**Level 1: Basic (Empty Subscribe)**
*   *Concept:* `this.http.delete(...).subscribe(() => ...)` usually works, but if the backend sends an empty string instead of valid JSON, Angular crashes.

**Level 2: Advanced (Configuring Response Type)**
*   *Concept:* Explicitly tell Angular the response is text, not JSON.

**Code:**
```typescript
deleteUser(id: number): Observable<void> {
  // Specify responseType: 'text' to prevent JSON parsing errors on empty body
  return this.http.delete<void>(`/api/users/${id}`, { 
    responseType: 'text' as 'json' // Type assertion hack for TypeScript
  });
}
```

---

### **4. Server-Sent Events (SSE) vs WebSockets**
**Scenario:** You need real-time notifications. WebSockets (full duplex) are overkill if the server just needs to push updates to the client (one-way).

**Level 1: Basic (Polling)**
*   *Concept:* `interval(5000).pipe(switchMap(() => http.get(...)))`. Wasteful.

**Level 2: Advanced (SSE via HttpClient)**
*   *Concept:* Use the `text/event-stream` Accept header to keep a connection open.

**Code:**
```typescript
import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class SseService {
  getServerSentEvents(): Observable<string> {
    return new Observable(observer => {
      const eventSource = new EventSource('/api/notifications/stream');
      
      eventSource.onmessage = event => {
        observer.next(event.data);
      };

      eventSource.onerror = error => {
        observer.error(error);
      };

      // Cleanup logic
      return () => eventSource.close();
    });
  }
}
```

---

### **5. Cancel Requests on Navigation (Memory Leaks)**
**Scenario:** A user clicks a "Generate Report" button. It takes 20 seconds. After 5 seconds, they get bored and click "Home". The API call continues running in the background, and when it finishes, it might try to update a component that no longer exists (crash).

**Level 1: Basic (Async Pipe)**
*   *Concept:* The `async` pipe unsubscribes, but only cancels the local subscription, not necessarily the actual HTTP request (browser might keep it pending).

**Level 2: Advanced (Router Cancel Guard)**
*   *Concept:* Use a Resolver or a specific operator that cancels the HTTP request when the Router changes.

**Code:**
```typescript
import { Injectable } from '@angular/core';
import { Router, NavigationStart } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { Observable, Subject, takeUntil } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class ApiService {
  private cancelPendingRequests$ = new Subject<void>();

  constructor(private router: Router, private http: HttpClient) {
    // Listen for router navigation start
    this.router.events.subscribe(event => {
      if (event instanceof NavigationStart) {
        // Emit signal to cancel all pending requests
        this.cancelPendingRequests$.next();
      }
    });
  }

  getReport(): Observable<any> {
    return this.http.get('/api/heavy-report').pipe(
      // Cancel this specific request if router changes
      takeUntil(this.cancelPendingRequests$)
    );
  }
}
```

---

### **6. Caching with Expiration (LocalStorage + TTL)**
**Scenario:** You want to cache a list of "Countries" for 1 hour. You don't want to fetch it on every page reload, but you don't want the data to be stale forever.

**Level 1: Basic (Memory Cache)**
*   *Concept:* Store in a variable. Lost on page refresh.

**Level 2: Advanced (Time-To-Live Strategy)**
*   *Concept:* Store data in `localStorage` with a timestamp. Check the timestamp before serving.

**Code:**
```typescript
@Injectable({ providedIn: 'root' })
export class CountryService {
  private CACHE_KEY = 'countries_cache';
  private CACHE_TTL = 60 * 60 * 1000; // 1 Hour in ms

  getCountries(): Observable<Country[]> {
    const cached = this.getFromCache();
    
    if (cached) {
      return of(cached); // Return cached data immediately
    }

    return this.http.get<Country[]>('/api/countries').pipe(
      tap(data => this.saveToCache(data))
    );
  }

  private getFromCache(): Country[] | null {
    const item = localStorage.getItem(this.CACHE_KEY);
    if (!item) return null;

    const parsed = JSON.parse(item);
    
    // Check if expired
    if (Date.now() > parsed.expiry) {
      localStorage.removeItem(this.CACHE_KEY);
      return null;
    }
    
    return parsed.data;
  }

  private saveToCache(data: Country[]) {
    const item = {
      data: data,
      expiry: Date.now() + this.CACHE_TTL
    };
    localStorage.setItem(this.CACHE_KEY, JSON.stringify(item));
  }
}
```

<!-- examples:start -->
## More examples & practice

These examples turn the note's ideas into modern, typed code: a functional date interceptor, a typed envelope, correct handling of 204 responses, an SSE stream that reconnects, request cancellation on destroy, and a reusable TTL cache.

### Example 1 — Functional date-parsing interceptor
The note mutates the response body in a class-based interceptor. This version is functional, builds new objects and only touches JSON bodies.
```ts
import { HttpInterceptorFn, HttpResponse } from '@angular/common/http';
import { map } from 'rxjs';

const ISO_DATE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?(Z|[+-]\d{2}:\d{2})$/;

function reviveDates(value: unknown): unknown {
  if (typeof value === 'string' && ISO_DATE.test(value)) return new Date(value);
  if (Array.isArray(value)) return value.map(reviveDates);
  if (value && typeof value === 'object' && !(value instanceof Date) && !(value instanceof Blob)) {
    return Object.fromEntries(
      Object.entries(value).map(([k, v]) => [k, reviveDates(v)])
    );
  }
  return value;
}

export const dateInterceptor: HttpInterceptorFn = (req, next) =>
  next(req).pipe(
    map(event =>
      event instanceof HttpResponse && event.body
        ? event.clone({ body: reviveDates(event.body) })
        : event
    ),
  );

// app.config.ts
provideHttpClient(withInterceptors([dateInterceptor]))
```
```text
Response body:  { "id": 5, "createdAt": "2023-10-25T10:00:00Z" }
In component:   order.createdAt instanceof Date  ->  true
Template:       {{ order.createdAt | date:'dd MMM yyyy' }}  ->  25 Oct 2023
```
**Why it matters:** the `date` pipe and date comparisons work without conversions in every component. The regex is strict, so normal text is never converted by mistake.

### Example 2 — Typed envelope with a small `unwrap` operator
Unwrapping every response in an interceptor also affects calls that have no envelope (for example `/config.json`). A typed operator is explicit and safe.
```ts
// api-response.ts
export interface ApiResponse<T> {
  statusCode: number;
  message: string;
  data: T;
}

export const unwrap = <T>() => (source$: Observable<ApiResponse<T>>) =>
  source$.pipe(
    map(res => {
      if (res.statusCode >= 400) throw new Error(res.message);
      return res.data;
    }),
  );

// user.service.ts
getUser(id: number): Observable<User> {
  return this.http.get<ApiResponse<User>>(`/api/users/${id}`).pipe(unwrap<User>());
}
```
```json
{ "statusCode": 200, "message": "Success", "data": { "id": 1, "name": "Ann" } }
```
```text
getUser(1) emits { id: 1, name: 'Ann' }
```
**Why it matters:** the return type is `Observable<User>`, so components never see the envelope, and business errors inside a 200 response become normal RxJS errors.

### Example 3 — Delete with `204 No Content` the right way
The note forces `responseType: 'text'` with a type hack. In current Angular a `204` with the default JSON type already gives `null`, so you only need to type it as `void` and, if needed, read the status.
```ts
@Injectable({ providedIn: 'root' })
export class UserApi {
  private http = inject(HttpClient);

  // Simple: body is null on 204
  delete(id: number): Observable<void> {
    return this.http.delete<void>(`/api/users/${id}`);
  }

  // When the status matters (204 deleted, 404 not found is an error)
  deleteWithStatus(id: number): Observable<boolean> {
    return this.http.delete(`/api/users/${id}`, { observe: 'response' }).pipe(
      map(res => res.status === 204),
    );
  }
}
```
```csharp
// ASP.NET Core minimal API that returns 204
app.MapDelete("/api/users/{id:int}", async (int id, AppDb db) =>
{
    var user = await db.Users.FindAsync(id);
    if (user is null) return Results.NotFound();
    db.Users.Remove(user);
    await db.SaveChangesAsync();
    return Results.NoContent();   // 204, empty body
});
```
> [!TIP]
> Use `responseType: 'text'` only when the server really sends a non-JSON body, for example a plain `OK`. An empty body that is not sent with 204 can also fail JSON parsing.

**Why it matters:** no type hack is needed, and `observe: 'response'` gives access to status and headers when you need them.

### Example 4 — SSE stream with typed events, `NgZone` and automatic reconnect
The note's `EventSource` wrapper stops on the first error. `EventSource` itself reconnects, but errors that your observable forwards end the stream. This version keeps it alive.
```ts
import { Injectable, NgZone, inject } from '@angular/core';
import { Observable, retry, timer } from 'rxjs';

export interface Notice { id: number; text: string; }

@Injectable({ providedIn: 'root' })
export class NoticeStream {
  private zone = inject(NgZone);

  stream$(): Observable<Notice> {
    return new Observable<Notice>(observer => {
      const source = new EventSource('/api/notifications/stream');

      source.onmessage = e =>
        this.zone.run(() => observer.next(JSON.parse(e.data) as Notice));

      source.onerror = () => {
        source.close();
        this.zone.run(() => observer.error(new Error('SSE connection lost')));
      };

      return () => source.close(); // runs on unsubscribe
    }).pipe(
      // new connection after 3 seconds, forever
      retry({ delay: () => timer(3000) }),
    );
  }
}
```
```text
data: {"id":1,"text":"Order shipped"}

data: {"id":2,"text":"New message"}
```
**Why it matters:** `EventSource` events run outside the Angular zone in some setups, so `zone.run` makes sure the screen updates. `unsubscribe` closes the connection, so leaving the page stops the stream.

### Example 5 — Cancel work on destroy with `takeUntilDestroyed` (and abort the HTTP call)
The note keeps a global `Subject` fed by router events. For one component, tie the request to the component's life instead.
```ts
import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

@Component({
  selector: 'app-report',
  standalone: true,
  template: `
    <button (click)="generate()" [disabled]="busy()">Generate report</button>
    @if (busy()) { <p>Working...</p> }
  `,
})
export class ReportComponent {
  private http = inject(HttpClient);
  private destroyRef = inject(DestroyRef);
  busy = signal(false);

  generate() {
    this.busy.set(true);
    this.http.get<Report>('/api/heavy-report').pipe(
      takeUntilDestroyed(this.destroyRef),   // needed outside the constructor
    ).subscribe({
      next: r => { this.busy.set(false); console.log(r); },
      error: () => this.busy.set(false),
    });
  }
}
```
```text
User clicks Home after 5 s -> component destroyed -> subscription ends
-> the browser aborts the XHR/fetch (the network tab shows "canceled")
```
> [!IMPORTANT]
> `takeUntilDestroyed()` without an argument works only in an injection context (constructor or field initialiser). Inside a method you must pass a `DestroyRef`.

**Why it matters:** unsubscribing from an `HttpClient` observable aborts the real request, so the old report cannot update a destroyed view.

### Example 6 — Generic TTL cache helper (memory first, `sessionStorage` second)
The note's cache is tied to one service and one key. A tiny helper can be reused by many services, and version the key so old data is not read after a release.
```ts
interface Entry<T> { data: T; expiry: number; }

@Injectable({ providedIn: 'root' })
export class TtlCache {
  private memory = new Map<string, Entry<unknown>>();
  private static readonly VERSION = 'v2';

  get<T>(key: string): T | null {
    const k = `${TtlCache.VERSION}:${key}`;
    let entry = this.memory.get(k) as Entry<T> | undefined;
    if (!entry) {
      const raw = sessionStorage.getItem(k);
      entry = raw ? (JSON.parse(raw) as Entry<T>) : undefined;
    }
    if (!entry || Date.now() > entry.expiry) {
      this.memory.delete(k);
      sessionStorage.removeItem(k);
      return null;
    }
    this.memory.set(k, entry);
    return entry.data;
  }

  set<T>(key: string, data: T, ttlMs: number) {
    const k = `${TtlCache.VERSION}:${key}`;
    const entry: Entry<T> = { data, expiry: Date.now() + ttlMs };
    this.memory.set(k, entry);
    sessionStorage.setItem(k, JSON.stringify(entry));
  }
}

// usage
getCountries(): Observable<Country[]> {
  const hit = this.cache.get<Country[]>('countries');
  return hit
    ? of(hit)
    : this.http.get<Country[]>('/api/countries').pipe(
        tap(list => this.cache.set('countries', list, 60 * 60 * 1000)),
      );
}
```
**Why it matters:** repeated calls in the same page load hit memory, a page refresh hits `sessionStorage`, and an expired or old-version entry is refetched.

### Practice
1. Why does the date interceptor in Example 1 skip `Blob` bodies?
   **Answer:** a `Blob` is an object, so a recursive walk would copy it as a plain object and break the download. The check returns it unchanged.
2. Write the one line that turns `Observable<ApiResponse<Order[]>>` into `Observable<Order[]>` without the `unwrap` operator.
   **Answer:** `.pipe(map(r => r.data))`
3. When would you choose WebSockets over SSE?
   **Answer:** when the client must also send frequent messages on the same connection (chat, games, collaborative editing). For one-way push such as notifications, SSE is simpler and works over normal HTTP.
<!-- examples:end -->
