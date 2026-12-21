<!-- part: Modern Angular, State & Architecture -->
# Angular Interview Set 11 — Unit Testing, PWA, Drag & Drop, TransferState & a11y
> From your notes · Angular · updated 12 Mar 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> Production-readiness topics: test without a real backend, work offline, drag and drop, avoid duplicate SSR requests, accessibility and code generation. The key idea is to mock or cache the network so behaviour stays predictable.

```mermaid
flowchart LR
    A["Angular set 11"] --> B["Unit testing"]
    A --> C["PWA offline"]
    A --> D["CDK drag and drop"]
    A --> E["SSR TransferState"]
    A --> F["Accessibility"]
    A --> G["Schematics"]
    B --> B1["TestBed + HttpTestingController"]
    C --> C1["Service worker + ngsw-config"]
    E --> E1["Server fetch, client reuse"]
```

### Key points
- **TestBed** builds a mini Angular module for a test; inject the service from it.
- **HttpTestingController** intercepts HTTP calls; use `expectOne` then `flush` to fake a response.
- **PWA** is added with `ng add @angular/pwa`, which creates `ngsw-config.json` and a manifest.
- **assetGroups vs dataGroups** cache static files vs API responses in the service worker.
- **CDK drag and drop** gives `cdkDrag`, `cdkDropList` and `moveItemInArray` for reorderable lists.
- **TransferState** passes data fetched on the server to the browser so it is not requested twice.
- **Focus trap** keeps keyboard focus inside a modal for accessibility.
- **Schematics** automate repetitive boilerplate generation.

### Quick example
```typescript
it('should login', () => {
  service.login({ email: 'a@b.com', password: '1' }).subscribe(r => {
    expect(r.token).toBe('abc123');
  });
  const req = httpMock.expectOne('api/login');
  expect(req.request.method).toBe('POST');
  req.flush({ token: 'abc123' }); // fake server reply
  httpMock.verify();              // no unexpected requests -> passes
});
```

> [!TIP]
> Call `httpMock.verify()` in `afterEach` so stray or missing HTTP calls fail the test. In newer Angular prefer `provideHttpClient()` with `provideHttpClientTesting()` over the deprecated `HttpClientTestingModule`.
<!-- visual:end -->

Here are more advanced and practical Angular topics covering **Testing**, **PWA capabilities**, **Drag & Drop**, and **SSR Optimization**. These are critical for modern, production-ready applications.

---

### **1. Unit Testing: Testing Components & Services**
**Scenario:** You need to ensure your "Login Component" works correctly without actually calling the real backend API.

**Concept:** Use `TestBed` to create a testing module, and `HttpClientTestingModule` to mock API calls.

**Service Test (`auth.service.spec.ts`):**
```typescript
import { TestBed } from '@angular/core/testing';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { AuthService } from './auth.service';

describe('AuthService', () => {
  let service: AuthService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule], // Mocks the backend
      providers: [AuthService]
    });
    service = TestBed.inject(AuthService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  it('should login successfully', () => {
    const mockResponse = { token: 'abc123' };

    service.login({ email: 'test@test.com', password: '123' }).subscribe(res => {
      expect(res.token).toBe('abc123');
    });

    // Expect a request to be made to this URL
    const req = httpMock.expectOne('api/login');
    
    // Assert it was a POST request
    expect(req.request.method).toBe('POST');
    
    // Flush provides the mock response
    req.flush(mockResponse);
  });
});
```

---

### **2. Progressive Web App (PWA): Offline Capability**
**Scenario:** You want your app to load instantly, even on slow networks, and cache API responses so users can view data offline.

**Solution:** Add PWA support.

**Setup:**
```bash
ng add @angular/pwa
```
This creates `ngsw-config.json` and `manifest.webmanifest`.

**Configuring Caching (`ngsw-config.json`):**
```json
{
  "index": "/index.html",
  "assetGroups": [
    {
      "name": "app",
      "installMode": "prefetch", // Downloads files immediately
      "resources": {
        "files": ["/favicon.ico", "/index.html", "/*.bundle.css", "/*.bundle.js"]
      }
    }
  ],
  "dataGroups": [
    {
      "name": "api-calls",
      "urls": ["/api/products"],
      "cacheConfig": {
        "strategy": "freshness", // Try network first, fallback to cache if offline
        "maxSize": 100,
        "maxAge": "1d" // Cache valid for 1 day
      }
    }
  ]
}
```
**Result:** If the user visits the product page while online, the data is cached. If they go into a tunnel (offline) and come back, the app still shows the cached products instantly.

---

### **3. Drag and Drop (Angular CDK)**
**Scenario:** You are building a Trello-like board where users move cards between lists.

**Solution:** Use `@angular/cdk/drag-drop`.

**Template:**
```html
<div cdkDropListGroup class="board">
  <!-- List 1 -->
  <div class="list" cdkDropList (cdkDropListDropped)="drop($event)">
    <div *ngFor="let item of todoList" cdkDrag>
      {{ item }}
    </div>
  </div>
</div>
```

**Component Logic:**
```typescript
import { CdkDragDrop, moveItemInArray, transferArrayItem } from '@angular/cdk/drag-drop';

export class BoardComponent {
  todoList = ['Get up', 'Brush teeth', 'Take a shower'];
  doneList = ['Go to work', 'Pick up dinner', 'Go to bed'];

  drop(event: CdkDragDrop<string[]>) {
    if (event.previousContainer === event.container) {
      // Moving within the same list
      moveItemInArray(
        event.container.data, 
        event.previousIndex, 
        event.currentIndex
      );
    } else {
      // Moving between different lists
      transferArrayItem(
        event.previousContainer.data,
        event.container.data,
        event.previousIndex,
        event.currentIndex
      );
    }
  }
}
```

---

### **4. TransferState: Fixing SSR Double Requests**
**Scenario:** You implement Server-Side Rendering (SSR). The server fetches data to render HTML. Then, the client loads the app and fetches the *same data again*. This wastes time and resources.

**Solution:** Use `TransferState` to pass data from the Server to the Client browser.

**Server/Service Code:**
```typescript
import { Injectable, TransferState, makeStateKey } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { isPlatformServer } from '@angular/common';
import { Injectable, Inject, PLATFORM_ID } from '@angular/core';

const DATA_KEY = makeStateKey<any>('productData');

@Injectable({ providedIn: 'root' })
export class ProductService {
  
  constructor(
    private http: HttpClient, 
    private state: TransferState,
    @Inject(PLATFORM_ID) private platformId: Object
  ) {}

  getProduct(id: string) {
    // 1. Check if data already exists in state (passed from server)
    const cached = this.state.get(DATA_KEY, null);
    if (cached) {
      console.log('Found data in TransferState, no API call needed');
      return of(cached);
    }

    return this.http.get(`/api/products/${id}`).pipe(
      tap(data => {
        // 2. If running on Server, save data to state
        if (isPlatformServer(this.platformId)) {
          console.log('Server: Saving to TransferState');
          this.state.set(DATA_KEY, data);
        }
      })
    );
  }
}
```
**Result:** The server fetches data, renders HTML, and embeds the data in the HTML script tag. The client reads that tag and uses the data immediately, skipping the second API call.

---

### **5. Accessibility (a11y): Focus Traps**
**Scenario:** You open a modal dialog. A keyboard user presses `Tab`. The focus should stay *inside* the modal, not cycle through the background page elements.

**Solution:** Use `cdkTrapFocus` from the CDK A11y module.

**Template:**
```html
<div class="modal-overlay">
  <!-- Focus is trapped inside this div -->
  <div cdkTrapFocus cdkTrapFocusAutoCapture class="modal-content">
    
    <h2>Modal Title</h2>
    
    <!-- Tabbing cycles only between these inputs -->
    <input type="text" placeholder="Name">
    <button>Save</button>
    <button (click)="close()">Cancel</button>
    
  </div>
</div>
```

**Why this matters:** This is essential for WCAG compliance (accessibility standards) and ensures keyboard users can navigate your app efficiently.

---

### **6. Schematics: Automating Boilerplate**
**Scenario:** Your team strictly follows a folder structure. Every time you create a "Feature", you need a Component, a Service, a Model, and a Module.

**Solution:** Create a custom schematic instead of manually creating files.

**Usage (Generating standard files):**
```bash
ng generate component user-list --module user --dry-run
```

**Advanced (Custom Schematics):**
You can write code (using TypeScript) inside a `schematics` project in your workspace that generates files based on templates.
1.  Define a `schema.json` (inputs like name, path).
2.  Define `templates` (files to be copied).
3.  Run `ng generate my-schematic:my-feature --name=Dashboard`.

This ensures every developer on the team generates code that follows the exact architectural standards of the company.
