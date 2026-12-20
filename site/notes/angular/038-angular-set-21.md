<!-- part: Interview Q&A -->
# Angular Set 21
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
