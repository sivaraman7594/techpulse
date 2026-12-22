<!-- part: HTTP, API Integration, Interceptors & Security -->
# Angular Interview Set 6 — Polling, Parallel Calls, Optimistic UI & Retry
> From your notes · Angular · updated 12 Mar 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> API strategy patterns with RxJS: polling, parallel versus sequential calls, optimistic updates, retry with backoff, cursor pagination and blob downloads.

```mermaid
flowchart TD
    A["API strategies"] --> B["Parallel: forkJoin"]
    A --> C["Sequential: switchMap or concatMap"]
    A --> D["Polling: interval, switchMap, takeWhile"]
    A --> E["Retry with backoff"]
    A --> F["Optimistic update"]
    F --> G{"Server ok?"}
    G -->|"No"| H["Roll back UI"]
    G -->|"Yes"| I["Keep UI state"]
```

### Key points
- **Polling**: `interval` plus `switchMap` checks status, `takeWhile` stops when the job finishes.
- **forkJoin**: runs independent calls in parallel and waits for all.
- **switchMap / concatMap**: chain dependent calls in sequence.
- **Optimistic UI**: update the screen immediately and roll back on error.
- **Retry with backoff**: `retry({ count, delay })` spaces attempts out.
- **Cursor pagination**: request the next page by cursor, stable for changing data.
- **Blob download**: `responseType: 'blob'` plus an object URL.

### Quick example
```typescript
forkJoin({
  user: this.http.get<User>('/api/user'),
  orders: this.http.get<Order[]>('/api/orders')
}).subscribe(({ user, orders }) => {
  console.log(user.name, orders.length);
});
// Both requests start together; the callback runs when both finish
```

> [!TIP]
> Use parallel calls only for independent data; if call B needs A's result, chain them with switchMap.
<!-- visual:end -->

Here are advanced Angular topics specifically focused on complex **API Scenarios** and data handling patterns used in enterprise applications.

---

### **1. Polling Strategy (Real-Time Status Updates)**
**Scenario:** A user exports a large Excel report. The API returns `202 Accepted` and a `jobId`. The frontend needs to check the status every 5 seconds until the job is "Completed" or "Failed".

**Solution:** Use RxJS `interval`, `switchMap`, and `takeWhile`.

**Service Code:**
```typescript
import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, interval, switchMap, takeWhile, map, filter } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class JobService {
  constructor(private http: HttpClient) {}

  // Standard API call to get status
  checkJobStatus(jobId: string): Observable<{ status: string, resultUrl?: string }> {
    return this.http.get<any>(`/api/jobs/${jobId}`);
  }

  // Advanced Polling Logic
  pollJobStatus(jobId: string): Observable<string> {
    return interval(5000).pipe( // Emit every 5 seconds
      switchMap(() => this.checkJobStatus(jobId)), // Switch to API call
      map(response => response.status),
      takeWhile(status => status !== 'COMPLETED' && status !== 'FAILED', true), // Stop polling if completed/failed (inclusive: true allows the last value through)
      filter(status => status === 'COMPLETED') // Optionally filter for UI
    );
  }
}
```

**Component Usage:**
```typescript
startExport() {
  this.jobService.pollJobStatus('12345').subscribe({
    next: (status) => {
      if (status === 'COMPLETED') {
        this.notificationService.show('Your report is ready!');
        // Download logic...
      } else if (status === 'FAILED') {
        this.notificationService.show('Export failed.');
      }
    }
  });
}
```

---

### **2. Parallel vs Sequential API Calls**
**Scenario:** You have a complex dashboard.
*   **Scenario A:** You need User Profile, Notifications, and App Settings. They are independent. Waiting for one-by-one is slow.
*   **Scenario B:** You need to create an Order, get the Order ID, and *then* upload an attachment using that ID.

**Solution A: Parallel Calls (`forkJoin`)**
Use this when requests don't depend on each other. It waits for all to finish.
```typescript
import { forkJoin } from 'rxjs';

loadDashboardData() {
  forkJoin({
    profile: this.http.get('/api/profile'),
    notifications: this.http.get('/api/notifications'),
    settings: this.http.get('/api/settings')
  }).subscribe({
    next: (results) => {
      this.profile = results.profile;
      this.notifications = results.notifications;
      this.settings = results.settings;
      this.isLoading = false; // Single loading state for all
    }
  });
}
```

**Solution B: Sequential Calls (`switchMap` or `concatMap`)**
Use this when Request B needs data from Request A.
```typescript
import { switchMap } from 'rxjs';

submitOrderWithAttachment(orderData: any, file: File) {
  this.http.post('/api/orders', orderData).pipe(
    switchMap((orderResponse: any) => {
      // Request 1 finished. Now use its ID for Request 2.
      const orderId = orderResponse.id;
      const formData = new FormData();
      formData.append('file', file);
      
      return this.http.post(`/api/orders/${orderId}/attachment`, formData);
    })
  ).subscribe({
    next: (finalResponse) => console.log('Order created and file uploaded!'),
    error: (err) => console.error('Error in one of the steps', err)
  });
}
```

---

### **3. Optimistic UI Updates**
**Scenario:** A user clicks "Like" on a post. Waiting for the API to respond (200ms - 1s) feels laggy.

**Solution:** Update the UI *immediately* (optimistically). If the API fails, revert the UI and show an error.

**Component Code:**
```typescript
likePost(post: Post) {
  // 1. Optimistic Update: Update UI immediately
  const previousState = post.liked;
  post.liked = true;
  post.likesCount++;

  // 2. Send API Request
  this.postService.toggleLike(post.id).subscribe({
    next: () => {
      // Success: UI is already correct, do nothing or sync with server data
    },
    error: (err) => {
      // 3. Revert on Failure
      post.liked = previousState;
      post.likesCount--;
      this.toastr.error('Failed to like post. Please try again.');
    }
  });
}
```

---

### **4. Automatic Retry on Failure (Exponential Backoff)**
**Scenario:** The user is on a mobile network with spotty connectivity. A temporary glitch causes an API call to fail. You don't want to crash the app; you want to try again automatically.

**Solution:** Use the `retry` operator.

```typescript
import { retry, catchError } from 'rxjs/operators';
import { throwError, timer } from 'rxjs';

// Service Method
getCriticalData() {
  return this.http.get('/api/critical-data').pipe(
    retry({
      count: 3, // Retry 3 times
      delay: (error, retryCount) => {
        // Exponential backoff: Wait 1s, then 2s, then 3s
        return timer(retryCount * 1000); 
      }
    }),
    catchError(err => {
      // After 3 retries, give up
      return throwError(() => new Error('Failed after 3 retries'));
    })
  );
}
```

---

### **5. Infinite Scroll / Pagination (Cursor-Based)**
**Scenario:** A news feed. You load 10 items. When the user scrolls to the bottom, you load the next 10.

**Solution:** Combine `fromEvent` (scroll) or a library with API pagination.

**Service Code:**
```typescript
getNews(page: number, limit: number = 10): Observable<NewsResponse> {
  return this.http.get<NewsResponse>(`/api/news?page=${page}&limit=${limit}`);
}
```

**Component Code:**
```typescript
import { Component, OnInit, HostListener } from '@angular/core';

export class NewsListComponent implements OnInit {
  newsItems: any[] = [];
  currentPage = 1;
  isLoading = false;
  hasMoreData = true;

  constructor(private newsService: NewsService) {}

  ngOnInit() {
    this.loadNews();
  }

  loadNews() {
    if (this.isLoading || !this.hasMoreData) return;

    this.isLoading = true;
    this.newsService.getNews(this.currentPage).subscribe({
      next: (response) => {
        this.newsItems.push(...response.data);
        this.currentPage++;
        this.isLoading = false;
        
        // If API returns less than expected, no more data
        if (response.data.length === 0) {
          this.hasMoreData = false;
        }
      },
      error: () => this.isLoading = false
    });
  }

  // Listen for scroll events
  @HostListener('window:scroll', ['$event'])
  onScroll() {
    // Logic: If user is within 100px of bottom
    const scrollHeight = document.documentElement.scrollHeight;
    const currentScroll = window.innerHeight + window.scrollY;
    
    if (currentScroll + 100 > scrollHeight) {
      this.loadNews();
    }
  }
}
```

---

### **6. Handling File Downloads (Blob Response)**
**Scenario:** A user clicks "Download Invoice PDF". The API returns a binary stream (Blob). You need to trigger a browser download.

**Service Code:**
```typescript
downloadInvoice(id: string): Observable<Blob> {
  return this.http.get(`/api/invoices/${id}/pdf`, { 
    responseType: 'blob' // CRITICAL: Tell Angular to expect a blob, not JSON
  });
}
```

**Component Code:**
```typescript
download() {
  this.invoiceService.downloadInvoice('INV-001').subscribe({
    next: (blob: Blob) => {
      // Create a URL for the blob
      const url = window.URL.createObjectURL(blob);
      
      // Create a hidden anchor element
      const a = document.createElement('a');
      a.href = url;
      a.download = 'invoice-001.pdf'; // Filename
      
      // Trigger download
      document.body.appendChild(a);
      a.click();
      
      // Cleanup
      document.body.removeChild(a);
      window.URL.revokeObjectURL(url);
    },
    error: (err) => console.error('Download failed', err)
  });
}
```

---

### **Summary of API Strategies**

| Scenario | Strategy | Key RxJS Operator |
| :--- | :--- | :--- |
| **Export Job Status** | Polling | `interval`, `switchMap`, `takeWhile` |
| **Dashboard (Independent)** | Parallel Requests | `forkJoin` |
| **Dependent Data (Order -> Item)** | Sequential Requests | `switchMap` |
| **Like Button** | Optimistic UI | State revert in `error` block |
| **Spotty Network** | Retry Mechanism | `retry`, `delay` |
| **Infinite Feed** | Pagination | `HostListener` + `push()` |
| **PDF Download** | Blob Handling | `responseType: 'blob'` |

<!-- examples:start -->
## More examples & practice

The note names the right operators for each API scenario. These examples tighten the details that decide whether they work in production: polling that handles slow responses, a true exponential backoff, optimistic updates with immutable state, real cursor pagination, and downloads that keep the server's file name.

### Example 1 — Polling a job with `timer`, `exhaustMap` and a time limit
The note's version uses `switchMap`, which cancels a slow status call every time the next tick arrives. `exhaustMap` waits for the running call and skips the tick instead. This version also returns the whole job, so the UI can show `FAILED`.
```ts
import { timer, exhaustMap, takeWhile, takeUntil, Observable } from 'rxjs';

export interface Job {
  id: string;
  status: 'PENDING' | 'RUNNING' | 'COMPLETED' | 'FAILED';
  resultUrl?: string;
}

@Injectable({ providedIn: 'root' })
export class JobService {
  private http = inject(HttpClient);

  watch(jobId: string): Observable<Job> {
    return timer(0, 3000).pipe(                               // first check immediately, then every 3 s
      exhaustMap(() => this.http.get<Job>(`/api/jobs/${jobId}`)),
      takeWhile(job => job.status === 'PENDING' || job.status === 'RUNNING', true), // inclusive: emit the final job
      takeUntil(timer(2 * 60_000))                            // give up after 2 minutes
    );
  }
}

// component
this.jobs.watch(id).subscribe(job => {
  this.status.set(job.status);
  if (job.status === 'COMPLETED') this.downloadUrl.set(job.resultUrl!);
});
```
```text
t=0s   PENDING
t=3s   RUNNING
t=6s   RUNNING
t=9s   COMPLETED   <- the stream completes here, polling stops
```
**Why it matters:** `takeWhile(..., true)` includes the first value that fails the test, which is the one the user is waiting for.

### Example 2 — Real exponential backoff that skips client errors
The note's comment says "1s, 2s, 3s", but `retryCount * 1000` is linear. Exponential doubles the wait and avoids hammering a struggling server.
```ts
import { HttpErrorResponse } from '@angular/common/http';
import { retry, throwError, timer } from 'rxjs';

getCriticalData() {
  return this.http.get<Data>('/api/critical-data').pipe(
    retry({
      count: 3,
      delay: (error: HttpErrorResponse, retryCount) => {
        // 4xx errors will not fix themselves: fail immediately
        if (error.status >= 400 && error.status < 500) {
          return throwError(() => error);
        }
        const wait = 2 ** (retryCount - 1) * 1000;   // 1000, 2000, 4000
        console.log(`Retry ${retryCount} in ${wait} ms`);
        return timer(wait);
      },
    })
  );
}
```
```text
Server returns 503, 503, 200:
Retry 1 in 1000 ms
Retry 2 in 2000 ms
-> data arrives after about 3 seconds

Server returns 404:
(no retries, the error reaches the subscriber at once)
```
**Why it matters:** `retryCount` starts at 1. After `count` retries, the last error is passed on automatically, so a separate `catchError` is only needed for a custom message.

> [!WARNING]
> Only retry safe or idempotent requests. Retrying a `POST` that creates an order can create two orders.

### Example 3 — Optimistic update with immutable signals and rollback
The note mutates `post.liked` directly. With signals (or OnPush) the list must be replaced, and the rollback should restore the exact previous list.
```ts
@Component({
  selector: 'app-feed',
  standalone: true,
  template: `
    @for (p of posts(); track p.id) {
      <article>
        <h3>{{ p.title }}</h3>
        <button (click)="toggleLike(p)">{{ p.liked ? 'Unlike' : 'Like' }} ({{ p.likes }})</button>
      </article>
    }
  `,
})
export class FeedComponent {
  private api = inject(PostService);
  private toast = inject(ToastService);

  posts = signal<Post[]>([]);

  toggleLike(post: Post) {
    const previous = this.posts();                       // snapshot for rollback

    this.posts.update(list =>
      list.map(p => p.id === post.id
        ? { ...p, liked: !p.liked, likes: p.likes + (p.liked ? -1 : 1) }
        : p)
    );

    this.api.setLike(post.id, !post.liked).subscribe({
      error: () => {
        this.posts.set(previous);                        // rollback
        this.toast.error('Could not update your like. Try again.');
      },
    });
  }
}
```
```text
Click Like  -> button shows "Unlike (13)" immediately
API fails   -> button returns to "Like (12)" and a toast appears
```
**Why it matters:** the UI answers in 0 ms and the server stays the source of truth because a failure restores the old state.

### Example 4 — Cursor-based pagination
Page numbers break when rows are inserted while the user scrolls (items repeat or are skipped). A cursor points to a specific position instead.
```json
{
  "items": [ { "id": 101, "title": "Angular 20 released" }, { "id": 100, "title": "RxJS tips" } ],
  "nextCursor": "eyJpZCI6MTAwfQ"
}
```
```ts
interface NewsPage { items: News[]; nextCursor: string | null; }

@Injectable({ providedIn: 'root' })
export class NewsService {
  private http = inject(HttpClient);

  getPage(cursor: string | null, limit = 10) {
    let params = new HttpParams().set('limit', limit);
    if (cursor) params = params.set('cursor', cursor);
    return this.http.get<NewsPage>('/api/news', { params });
  }
}

@Component({
  selector: 'app-news',
  standalone: true,
  template: `
    @for (n of items(); track n.id) { <article>{{ n.title }}</article> }
    @if (nextCursor() !== null) {
      <button (click)="loadMore()" [disabled]="loading()">Load more</button>
    }
  `,
})
export class NewsComponent {
  private news = inject(NewsService);
  items = signal<News[]>([]);
  nextCursor = signal<string | null>('');   // '' = first page not loaded, null = no more pages
  loading = signal(false);

  constructor() { this.loadMore(); }

  loadMore() {
    const cursor = this.nextCursor();
    if (this.loading() || cursor === null) return;
    this.loading.set(true);
    this.news.getPage(cursor || null).pipe(finalize(() => this.loading.set(false))).subscribe(page => {
      this.items.update(all => [...all, ...page.items]);
      this.nextCursor.set(page.nextCursor);
    });
  }
}
```
**Why it matters:** the server ends the list by returning `nextCursor: null`, so the client does not have to guess from an empty page. `finalize` resets the loading flag on success and on error.

### Example 5 — Download a file and keep the server's file name
The note hard-codes `invoice-001.pdf`. The server already knows the real name and sends it in `Content-Disposition`. Ask for the full response to read the header.
```ts
downloadInvoice(id: string) {
  return this.http.get(`/api/invoices/${id}/pdf`, {
    responseType: 'blob',
    observe: 'response',          // we need headers, not just the body
  });
}

save(id: string) {
  this.invoices.downloadInvoice(id).subscribe(res => {
    const header = res.headers.get('Content-Disposition') ?? '';
    const match = /filename\*?=(?:UTF-8'')?"?([^";]+)"?/i.exec(header);
    const fileName = match ? decodeURIComponent(match[1]) : `invoice-${id}.pdf`;

    const url = URL.createObjectURL(res.body!);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    a.click();
    URL.revokeObjectURL(url);
  });
}
```
```text
Response header:  Content-Disposition: attachment; filename="INV-2024-0042.pdf"
Browser saves:    INV-2024-0042.pdf
```
**Why it matters:** if the browser shows `null` for this header, the API must expose it with `Access-Control-Expose-Headers: Content-Disposition` for cross-origin calls.

### Practice
1. Load a profile and a list of orders in parallel, but show the profile even if the orders call fails.
   **Answer:** give each call its own `catchError`, so `forkJoin` still completes:
   ```ts
   forkJoin({
     profile: this.http.get<Profile>('/api/profile'),
     orders: this.http.get<Order[]>('/api/orders').pipe(catchError(() => of([] as Order[]))),
   }).subscribe(({ profile, orders }) => { /* ... */ });
   ```
2. Which operator would you pick to create an order, then upload its attachment, and why not `forkJoin`?
   **Answer:** `switchMap` (or `concatMap`). The second call needs the order id from the first, and `forkJoin` starts both calls at the same time.
3. Add a polling delay that doubles after each status check (3 s, 6 s, 12 s, up to 30 s).
   **Answer:** use a recursive `timer`, where each round decides the next delay:
   ```ts
   const poll = (delay: number): Observable<Job> =>
     timer(delay).pipe(
       switchMap(() => this.http.get<Job>(`/api/jobs/${id}`)),
       switchMap(job => {
         const finished = job.status === 'COMPLETED' || job.status === 'FAILED';
         return finished ? of(job) : concat(of(job), poll(Math.min(delay * 2, 30_000)));
       })
     );
   poll(3000).subscribe();
   ```
<!-- examples:end -->
