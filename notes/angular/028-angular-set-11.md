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

<!-- examples:start -->
## More examples & practice

The note gives one example per topic. These add the pieces you need to use them: a full component test with the current HTTP testing setup, an error and debounce test, a service worker update prompt, a complete two-list board, a corrected `TransferState` service, and a screen-reader announcement.

### Example 1 — Test a component that loads data over HTTP
The note tests a service. This tests a component end to end: request, response and rendered list, using `provideHttpClientTesting` instead of the deprecated module.
```ts
@Component({
  selector: 'app-product-list',
  standalone: true,
  template: `
    @if (error()) { <p class="error">{{ error() }}</p> }
    <ul>
      @for (p of products(); track p.id) { <li>{{ p.name }}</li> }
    </ul>
  `,
})
export class ProductListComponent implements OnInit {
  private http = inject(HttpClient);
  products = signal<Product[]>([]);
  error = signal<string | null>(null);

  ngOnInit() {
    this.http.get<Product[]>('/api/products').subscribe({
      next: p => this.products.set(p),
      error: () => this.error.set('Could not load products'),
    });
  }
}
```
```ts
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';

describe('ProductListComponent', () => {
  let fixture: ComponentFixture<ProductListComponent>;
  let http: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ProductListComponent],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    fixture = TestBed.createComponent(ProductListComponent);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());          // fails if a request was not expected or not answered

  it('renders the products', () => {
    fixture.detectChanges();               // runs ngOnInit, sends the GET
    http.expectOne('/api/products').flush([{ id: 1, name: 'Laptop' }, { id: 2, name: 'Phone' }]);
    fixture.detectChanges();

    const items = fixture.nativeElement.querySelectorAll('li');
    expect(items.length).toBe(2);
    expect(items[0].textContent).toContain('Laptop');
  });

  it('shows an error message when the API fails', () => {
    fixture.detectChanges();
    http.expectOne('/api/products').flush('Server down', { status: 500, statusText: 'Server Error' });
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.error').textContent).toContain('Could not load products');
  });
});
```
```text
ProductListComponent
  OK renders the products
  OK shows an error message when the API fails
```
**Why it matters:** the test never touches a real server, and `verify()` in `afterEach` catches forgotten responses.

### Example 2 — Test a debounced search with `fakeAsync`
Waiting 300 ms in a real test makes it slow. `fakeAsync` and `tick` move time forward instantly.
```ts
@Component({
  selector: 'app-search',
  standalone: true,
  imports: [ReactiveFormsModule],
  template: `<input [formControl]="term" />`,
})
export class SearchComponent {
  private http = inject(HttpClient);
  term = new FormControl('', { nonNullable: true });

  results = toSignal(
    this.term.valueChanges.pipe(
      debounceTime(300),
      switchMap(q => this.http.get<string[]>('/api/search', { params: { q } }))
    ),
    { initialValue: [] as string[] }
  );
}
```
```ts
it('waits 300 ms before searching and sends one request', fakeAsync(() => {
  const fixture = TestBed.createComponent(SearchComponent);
  const http = TestBed.inject(HttpTestingController);

  fixture.componentInstance.term.setValue('a');
  tick(100);
  fixture.componentInstance.term.setValue('ang');
  tick(299);
  http.expectNone('/api/search');          // still inside the debounce window

  tick(1);                                  // 300 ms after the last keystroke
  const req = http.expectOne(r => r.url === '/api/search' && r.params.get('q') === 'ang');
  req.flush(['angular']);

  expect(fixture.componentInstance.results()).toEqual(['angular']);
}));
```
**Why it matters:** only `'ang'` was sent. The earlier `'a'` was dropped by `debounceTime`, which is exactly the behaviour users depend on.

### Example 3 — Tell users a new version is ready (service worker)
The note configures caching. The next problem is that users keep running an old cached version. `SwUpdate` lets you offer a reload.
```ts
// app.config.ts
import { isDevMode } from '@angular/core';
import { provideServiceWorker } from '@angular/service-worker';

providers: [
  provideServiceWorker('ngsw-worker.js', {
    enabled: !isDevMode(),
    registrationStrategy: 'registerWhenStable:30000',   // register after the app is stable or after 30 s
  }),
]
```
```ts
import { SwUpdate, VersionReadyEvent } from '@angular/service-worker';

@Injectable({ providedIn: 'root' })
export class UpdateService {
  private swUpdate = inject(SwUpdate);
  private snack = inject(MatSnackBar);

  constructor() {
    if (!this.swUpdate.isEnabled) return;

    this.swUpdate.versionUpdates
      .pipe(filter((e): e is VersionReadyEvent => e.type === 'VERSION_READY'))
      .subscribe(() => {
        this.snack.open('A new version is available', 'Reload')
          .onAction()
          .subscribe(() => document.location.reload());
      });
  }
}
```
```json
{
  "dataGroups": [
    {
      "name": "products-api",
      "urls": ["/api/products/**"],
      "cacheConfig": { "strategy": "freshness", "maxSize": 100, "maxAge": "1d", "timeout": "3s" }
    }
  ]
}
```
```text
Deploy v2 -> user keeps the tab open -> toast "A new version is available [Reload]"
Network slower than 3 s -> the "freshness" strategy serves the cached products instead
```
**Why it matters:** `freshness` tries the network first and falls back to the cache after the `timeout`, so a slow connection feels like offline mode instead of a long spinner.

> [!WARNING]
> JSON does not allow comments. The `//` comments in the note's `ngsw-config.json` must be removed in a real file.

### Example 4 — A complete two-list board with drag and drop
The note's template has only one list. This is the whole board, with a drag handle and a connection between the lists.
```ts
import { CdkDragDrop, DragDropModule, moveItemInArray, transferArrayItem } from '@angular/cdk/drag-drop';

@Component({
  selector: 'app-board',
  standalone: true,
  imports: [DragDropModule],
  template: `
    <div class="board" cdkDropListGroup>
      <section>
        <h3>To do ({{ todo.length }})</h3>
        <div class="list" cdkDropList [cdkDropListData]="todo" (cdkDropListDropped)="drop($event)">
          @for (t of todo; track t) {
            <div class="card" cdkDrag><span cdkDragHandle>::</span> {{ t }}</div>
          }
        </div>
      </section>

      <section>
        <h3>Done ({{ done.length }})</h3>
        <div class="list" cdkDropList [cdkDropListData]="done" (cdkDropListDropped)="drop($event)">
          @for (t of done; track t) {
            <div class="card" cdkDrag><span cdkDragHandle>::</span> {{ t }}</div>
          }
        </div>
      </section>
    </div>
  `,
})
export class BoardComponent {
  todo = ['Write tests', 'Fix bug 42'];
  done = ['Set up CI'];

  drop(event: CdkDragDrop<string[]>) {
    if (event.previousContainer === event.container) {
      moveItemInArray(event.container.data, event.previousIndex, event.currentIndex);
    } else {
      transferArrayItem(event.previousContainer.data, event.container.data, event.previousIndex, event.currentIndex);
    }
    // persist here, e.g. this.api.saveOrder({ todo: this.todo, done: this.done })
  }
}
```
```text
Drag "Fix bug 42" into Done -> todo = ['Write tests'], done = ['Fix bug 42', 'Set up CI']
```
**Why it matters:** `cdkDropListGroup` connects every list inside it, and `[cdkDropListData]` gives the drop handler the real arrays to change.

### Example 5 — `TransferState` done correctly
The note's service has two problems: one fixed key is shared by every product id, and the code fetches again on the browser if nothing was cached. Also, with hydration enabled, Angular already caches GET requests made with `HttpClient`.
```ts
// app.config.ts: HttpClient GET responses are transferred automatically with hydration
provideClientHydration(withHttpTransferCacheOptions({ includePostRequests: false })),
```
For data that does not come from `HttpClient` (or needs a custom rule), use a key per item:
```ts
@Injectable({ providedIn: 'root' })
export class ProductService {
  private http = inject(HttpClient);
  private state = inject(TransferState);
  private isServer = isPlatformServer(inject(PLATFORM_ID));

  getProduct(id: string): Observable<Product> {
    const key = makeStateKey<Product>(`product-${id}`);   // one key per product

    const cached = this.state.get(key, null);
    if (cached) {
      this.state.remove(key);                              // use it once, then go back to normal requests
      return of(cached);
    }

    return this.http.get<Product>(`/api/products/${id}`).pipe(
      tap(p => { if (this.isServer) this.state.set(key, p); })
    );
  }
}
```
```text
Server:  GET /api/products/7  -> HTML contains the data in a script tag
Browser: getProduct('7')      -> served from TransferState, no second request
Browser: getProduct('8')      -> normal GET (different key)
```
**Why it matters:** with one shared key the browser would show product 7 for every id.

### Example 6 — Announce changes to screen readers
When a filter updates a list without a page load, sighted users see the change but screen reader users hear nothing. `LiveAnnouncer` fixes that.
```ts
import { LiveAnnouncer } from '@angular/cdk/a11y';

@Component({
  selector: 'app-results',
  standalone: true,
  template: `
    <input type="search" aria-label="Search products" (input)="search($any($event.target).value)" />
    <ul aria-live="off">
      @for (r of results(); track r.id) { <li>{{ r.name }}</li> }
    </ul>
  `,
})
export class ResultsComponent {
  private announcer = inject(LiveAnnouncer);
  private api = inject(ProductApi);
  results = signal<Product[]>([]);

  search(q: string) {
    this.api.search(q).subscribe(list => {
      this.results.set(list);
      this.announcer.announce(`${list.length} results found`, 'polite');   // read after the current speech
    });
  }
}
```
```text
Screen reader says: "3 results found"
```
**Why it matters:** the message is read without moving the keyboard focus, which is what WCAG expects for dynamic updates.

### Practice
1. In a unit test, how do you simulate a network failure (not a 500 response) for `GET /api/products`?
   **Answer:** `http.expectOne('/api/products').error(new ProgressEvent('error'))`. The component's `error` callback receives an `HttpErrorResponse` with status 0.
2. What does `cdkDropListGroup` do, and what would you use instead for just two lists?
   **Answer:** it connects all child drop lists so items can move between them. For two lists you can instead set `[cdkDropListConnectedTo]="[otherList]"` on each.
3. Add `ng generate` flags so a new standalone component `user-list` is created without a test file and with OnPush.
   **Answer:** `ng generate component user-list --skip-tests --change-detection=OnPush`
<!-- examples:end -->
