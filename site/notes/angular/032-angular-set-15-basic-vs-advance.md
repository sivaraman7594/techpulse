<!-- part: Modern Angular, State & Architecture -->
# Angular Interview Set 15 — Basic vs Advanced Forms, Directives & RxJS
> From your notes · Angular · updated 12 Mar 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> Each topic is shown as a basic approach and its advanced upgrade: template forms to dynamic reactive forms, simple inputs to richer communication, default change detection to OnPush, plain HTTP to interceptors, nested subscribes to switchMap.

```mermaid
flowchart LR
    subgraph Basic["Basic"]
        B1["Template forms"]
        B2["Nested subscribe"]
        B3["Default change detection"]
        B4["HTTP in each service"]
    end
    subgraph Advanced["Advanced"]
        A1["Dynamic reactive forms"]
        A2["switchMap chain"]
        A3["OnPush"]
        A4["Interceptors"]
    end
    B1 --> A1
    B2 --> A2
    B3 --> A3
    B4 --> A4
```

### Key points
- **Template-driven forms** are quick for simple cases; **reactive forms** scale and can be built dynamically.
- **Component communication** goes from `@Input`/`@Output` up to shared services and signals.
- **Custom structural directives** let you create your own `*directive` behaviour.
- **OnPush** checks a component only when inputs change or an event or signal fires.
- **Interceptors** add headers, handle errors and log in one place for every request.
- **Nested subscribes** are an anti-pattern; flatten with `switchMap`.

### Quick example
```typescript
// Basic: nested subscribe (hard to cancel, leaks)
this.api.getUser().subscribe(u => this.api.getOrders(u.id).subscribe(o => this.orders = o));

// Advanced: flat and cancellable
this.orders$ = this.api.getUser().pipe(switchMap(u => this.api.getOrders(u.id)));
```

> [!TIP]
> In interviews, state the basic way first, then explain why it breaks at scale and what you would use instead.
<!-- visual:end -->

Here is a comprehensive guide that takes core Angular concepts from **Basic** implementation to **Advanced** real-world patterns. This structure helps you understand not just *how* to write code, but *why* you should evolve your approach.

---

### **1. Forms: Basic (Template) vs. Advanced (Dynamic Reactive)**
**Scenario:** Building a form to collect user data.

**Level 1: Basic (Template-Driven)**
*   *Concept:* Logic lives in the HTML. Good for simple forms.
*   *Code:*
    ```html
    <form #myForm="ngForm" (ngSubmit)="onSubmit(myForm.value)">
      <input name="email" ngModel required email>
      <button type="submit">Submit</button>
    </form>
    ```

**Level 2: Advanced (Dynamic Reactive Forms)**
*   *Scenario:* You are building a Survey Builder. The questions are defined in a database. You cannot hardcode inputs in HTML.
*   *Concept:* Logic lives in the Component Class. We build the form structure programmatically using `FormBuilder` and `FormArray`.

**Code:**
```typescript
// Component
export class SurveyComponent implements OnInit {
  surveyForm: FormGroup;

  constructor(private fb: FormBuilder) {}

  ngOnInit() {
    this.surveyForm = this.fb.group({
      title: ['', Validators.required],
      // FormArray allows adding/removing questions dynamically
      questions: this.fb.array([
        this.createQuestion() // Initialize with one question
      ])
    });
  }

  // Getter for easy access in template
  get questions(): FormArray {
    return this.surveyForm.get('questions') as FormArray;
  }

  // Factory function to create a question group
  createQuestion(): FormGroup {
    return this.fb.group({
      questionText: ['', Validators.required],
      type: ['text'] // e.g., 'text', 'checkbox'
    });
  }

  addQuestion() {
    this.questions.push(this.createQuestion());
  }

  removeQuestion(index: number) {
    this.questions.removeAt(index);
  }
}
```
```html
<!-- Template -->
<form [formGroup]="surveyForm">
  <input formControlName="title" placeholder="Survey Title">

  <div formArrayName="questions">
    <div *ngFor="let q of questions.controls; let i = index" [formGroupName]="i">
      <input formControlName="questionText" placeholder="Question {{ i + 1 }}">
      <button (click)="removeQuestion(i)">Remove</button>
    </div>
  </div>
  
  <button type="button" (click)="addQuestion()">Add Question</button>
</form>
```

---

### **2. Component Communication: Basic vs. Advanced**
**Scenario:** Sharing data between components.

**Level 1: Basic (Parent-Child)**
*   *Concept:* `@Input` passes data down, `@Output` emits events up.
*   *Limitation:* Only works for direct parent-child relationships. Passing data through 5 layers of components is messy (Prop Drilling).

**Level 2: Advanced (Service with BehaviorSubject)**
*   *Scenario:* A User Profile dropdown in the Header needs to update when the user changes their photo on the Settings page. They are far apart in the component tree.
*   *Concept:* A Singleton Service acts as a "Radio Station". One component broadcasts, the other listens.

**Code:**
```typescript
// user-state.service.ts
@Injectable({ providedIn: 'root' })
export class UserStateService {
  // Private subject (the radio transmitter)
  private userSubject = new BehaviorSubject<User>(null);

  // Public observable (the radio receiver)
  public user$ = this.userSubject.asObservable();

  // Method to broadcast change
  updateUser(user: User) {
    this.userSubject.next(user);
  }
}

// Settings Component (Emitter)
export class SettingsComponent {
  constructor(private userState: UserStateService) {}
  
  savePhoto(newPhotoUrl: string) {
    const updatedUser = { ...this.currentUser, photo: newPhotoUrl };
    this.userState.updateUser(updatedUser); // Broadcast
  }
}

// Header Component (Receiver)
export class HeaderComponent implements OnInit {
  user$: Observable<User>;
  
  constructor(private userState: UserStateService) {
    this.user$ = this.userState.user$; // Tune in
  }
}
```

---

### **3. Directives: Basic vs. Advanced (Custom Structural)**
**Scenario:** Controlling DOM elements.

**Level 1: Basic (Built-in)**
*   *Concept:* Using `*ngIf` or `*ngFor`.
*   *Code:* `<div *ngIf="isLoggedIn">Welcome</div>`

**Level 2: Advanced (Custom Structural Directive)**
*   *Scenario:* You want a reusable "Debounce Click" directive. If a user clicks a button, the button should disable for 500ms to prevent double-clicks. Or a custom `*appUnless` (opposite of `*ngIf`).
*   *Concept:* We need to manipulate the `ViewContainerRef` and `TemplateRef`.

**Code:**
```typescript
// permission.directive.ts
import { Directive, Input, TemplateRef, ViewContainerRef } from '@angular/core';

@Directive({
  selector: '[appHasPermission]'
})
export class HasPermissionDirective {
  constructor(
    private templateRef: TemplateRef<any>,
    private viewContainer: ViewContainerRef
  ) {}

  @Input() set appHasPermission(role: string) {
    // Logic check
    if (role === 'admin') {
      // Render the element
      this.viewContainer.createEmbeddedView(this.templateRef);
    } else {
      // Remove the element
      this.viewContainer.clear();
    }
  }
}
```
**Usage:**
```html
<!-- Button only exists in DOM if user is 'admin' -->
<button *appHasPermission="'admin'">Delete User</button>
```

---

### **4. Performance: Basic vs. Advanced (Change Detection)**
**Scenario:** Making apps faster.

**Level 1: Basic (Default Strategy)**
*   *Concept:* Angular checks the *entire* component tree for changes on every event (click, timeout, HTTP request).
*   *Problem:* In a massive app with thousands of components, this causes lag.

**Level 2: Advanced (OnPush Strategy)**
*   *Concept:* Tell Angular: "Don't check this component unless its `@Input` references have actually changed."
*   *Benefit:* drastically reduces checks.

**Code:**
```typescript
import { ChangeDetectionStrategy, Component, Input } from '@angular/core';

@Component({
  selector: 'app-user-card',
  template: `...`,
  // MAGIC HAPPENS HERE
  changeDetection: ChangeDetectionStrategy.OnPush 
})
export class UserCardComponent {
  @Input() user: User;
}
```
*   *Note:* With `OnPush`, if you mutate data like `user.name = 'New'`, the view WON'T update because the object reference didn't change. You must be immutable: `user = { ...user, name: 'New' }`. This enforces better coding habits.

---

### **5. HTTP: Basic vs. Advanced (Interceptors)**
**Scenario:** Handling API calls.

**Level 1: Basic (Manual Headers)**
*   *Concept:* Adding headers to every single call manually.
*   *Code:*
    ```typescript
    this.http.get('/api/data', { headers: new HttpHeaders({ 'Auth': 'token' }) });
    ```

**Level 2: Advanced (Http Interceptors)**
*   *Scenario:* You have 50 API calls. You don't want to write the Auth header logic 50 times. You also want to handle generic errors (like 401 Unauthorized) globally.
*   *Concept:* An Interceptor sits in the middle of your app and the backend.

**Code:**
```typescript
// auth.interceptor.ts
@Injectable()
export class AuthInterceptor implements HttpInterceptor {
  intercept(req: HttpRequest<any>, next: HttpHandler): Observable<HttpEvent<any>> {
    // 1. Clone the request and add the header
    const authReq = req.clone({
      setHeaders: {
        Authorization: `Bearer ${this.authService.getToken()}`
      }
    });

    // 2. Handle the request
    return next.handle(authReq).pipe(
      catchError((error: HttpErrorResponse) => {
        // 3. Global Error Handling
        if (error.status === 401) {
          this.router.navigate(['/login']);
        }
        return throwError(() => error);
      })
    );
  }
}
```

---

### **6. RxJS: Basic vs. Advanced (Nested Subscribes vs. SwitchMap)**
**Scenario:** You need data from one API to call a second API.

**Level 1: Basic (Nested Subscribes - Callback Hell)**
*   *Problem:* Code is unreadable and hard to debug.
*   *Code:*
    ```typescript
    this.http.get('/user/1').subscribe(user => {
      this.http.get(`/orders/${user.id}`).subscribe(orders => {
        // Nested mess
      });
    });
    ```

**Level 2: Advanced (FlatMap Operators)**
*   *Concept:* Use operators to keep the stream flat and readable.

**Code:**
```typescript
this.http.get<User>('/user/1').pipe(
  // Wait for first call, then switch to second call
  switchMap(user => this.http.get<Order[]>(`/orders/${user.id}`)),
  // Handle errors in one place
  catchError(err => of([])) 
).subscribe(orders => {
  console.log('Orders arrived:', orders);
});
```

### **Summary Checklist**

| Topic | Basic Implementation | Advanced / Real-World Pattern |
| :--- | :--- | :--- |
| **Forms** | `ngModel` (Template) | `FormBuilder` & `FormArray` (Dynamic/Reactive) |
| **Data Flow** | `@Input` / `@Output` | Service with `BehaviorSubject` (State Management) |
| **Directives** | `*ngIf` | Custom Structural Directive (`ViewContainerRef`) |
| **Performance** | Default Change Detection | `ChangeDetectionStrategy.OnPush` |
| **HTTP** | `http.get` in component | `HttpInterceptor` for Auth & Global Errors |
| **RxJS** | `.subscribe()` | `pipe`, `switchMap`, `combineLatest` |
