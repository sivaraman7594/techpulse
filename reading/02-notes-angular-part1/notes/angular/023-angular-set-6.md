<!-- part: Interview Q&A -->
# Angular Set 6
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
