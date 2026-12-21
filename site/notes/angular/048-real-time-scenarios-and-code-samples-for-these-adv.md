<!-- part: Real-Time Scenarios -->
# Reactive Forms Scenarios with Code — Large Forms, Async Validation & Auto-Save
> From your notes · Angular · updated 4 Mar 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> Advanced reactive forms scenarios: required-field control in large forms, dynamic controls, async validation, nested FormGroup and FormArray, marking invalid fields on submit, performance and auto-save.

```mermaid
flowchart TD
    F["FormGroup"] --> G1["FormGroup: address"]
    F --> A1["FormArray: phones"]
    F --> C1["FormControl: username"]
    C1 --> V["Async validator checks server"]
    F --> S["Submit"]
    S --> M["markAllAsTouched shows errors"]
```

### Key points
- **Validators.required** only on the mandatory controls; form is invalid until they are filled.
- **addControl / removeControl** change the form based on user selection.
- **Async validators** run after sync validators pass; combine with `debounceTime`.
- **FormArray** handles repeated groups; validity bubbles up to the parent.
- **markAllAsTouched** reveals every error on submit.
- **Performance**: use `updateOn: 'blur'` and OnPush for very large forms.
- **Auto-save** uses `valueChanges` with debounce or `interval(30000)`.

### Quick example
```typescript
usernameTaken(): AsyncValidatorFn {
  return c => timer(400).pipe(
    switchMap(() => this.api.exists(c.value)),
    map(taken => taken ? { taken: true } : null)
  );
}
// new FormControl('', { asyncValidators: [this.usernameTaken()], updateOn: 'blur' })
```

> [!TIP]
> The `timer` plus `switchMap` trick debounces an async validator because Angular cancels the previous pending validation.
<!-- visual:end -->

Here is a detailed explanation with real-time scenarios and code samples for these advanced Angular Reactive Forms questions.

---

### 1. You have 100 fields, but only 50 are mandatory. How would you ensure the form cannot be submitted unless the required 50 are filled?

**Explanation:**
You do not need to manually check 50 variables. Angular's `FormGroup` has a calculated property called `valid`. When you initialize your form controls, you attach `Validators.required` to the 50 mandatory fields. Angular handles the rest.

**Real-Time Scenario:**
A "User Registration" form with optional marketing preferences. Only Email and Password are mandatory.
*   If any control with `Validators.required` is empty, the `FormGroup` becomes `invalid`.
*   The Submit button checks `form.valid`.

**Sample Code:**
```typescript
// Component
this.registrationForm = this.fb.group({
  // Mandatory fields
  email: ['', Validators.required],
  password: ['', Validators.required],
  // Optional fields
  nickname: [''],
  newsletter: [false]
});

onSubmit() {
  // This one check covers all 50 mandatory fields logic
  if (this.registrationForm.valid) {
    this.service.register(this.registrationForm.value);
  } else {
    console.log('Please fill all mandatory fields');
  }
}
```

---

### 2. How would you dynamically add or remove form controls based on user selection?

**Explanation:**
Use the `addControl` and `removeControl` methods on a `FormGroup`. This is useful for conditional fields.

**Real-Time Scenario:**
A "Shipping Form". If the user selects "Other" from the Country dropdown, you need to show a "State/Province" text box that wasn't there originally.

**Sample Code:**
```typescript
// Component
onCountryChange(selectedValue: string) {
  if (selectedValue === 'Other') {
    // Add the control dynamically
    this.myForm.addControl('otherCountryName', new FormControl('', Validators.required));
  } else {
    // Remove the control if it exists
    if (this.myForm.contains('otherCountryName')) {
      this.myForm.removeControl('otherCountryName');
    }
  }
}
```

---

### 3. You need to validate a username field by checking availability from the server. How would you implement async validation?

**Explanation:**
Angular allows you to pass a third argument to `FormControl`: an Async Validator. This validator returns a `Promise` or `Observable` that resolves to `null` (valid) or an error object.

**Real-Time Scenario:**
A "Sign Up" page. As the user types a username, the app checks if it already exists in the database.

**Sample Code:**
```typescript
// Validator Function
uniqueUsernameValidator(service: UserService): AsyncValidatorFn {
  return (control: AbstractControl): Observable<ValidationErrors | null> => {
    return service.checkUsername(control.value).pipe(
      map(isTaken => (isTaken ? { usernameTaken: true } : null)),
      catchError(() => of(null)) // Handle API errors gracefully
    );
  };
}

// Component Initialization
this.form = this.fb.group({
  // 1st arg: Default value
  // 2nd arg: Sync validators
  // 3rd arg: Async validators
  username: ['', [Validators.required], [this.uniqueUsernameValidator(this.userService)]]
});
```

---

### 4. A form has nested FormGroups and FormArrays. How would you manage validation and submission?

**Explanation:**
Angular forms are tree-structured.
*   **Validation:** Validation bubbles up. If a control inside a nested `FormGroup` is invalid, the parent group also becomes invalid. You check `this.form.valid` at the top level.
*   **Submission:** `this.form.value` automatically aggregates all nested values into a single JSON object matching the form structure.

**Real-Time Scenario:**
A "Job Application" form.
*   Personal Details (Nested FormGroup)
*   Work History (FormArray of Group)

**Sample Code:**
```typescript
// Structure Definition
this.form = this.fb.group({
  personalDetails: this.fb.group({ // Nested Group
    name: ['', Validators.required],
    email: ['', Validators.required]
  }),
  workHistory: this.fb.array([ // FormArray
    this.createWorkHistoryGroup()
  ])
});

onSubmit() {
  if (this.form.valid) {
    // JSON Output automatically handles nesting:
    // { personalDetails: {...}, workHistory: [...] }
    console.log(this.form.value); 
  }
}

// Helper to access nested group in HTML
get personalDetails() { return this.form.get('personalDetails') as FormGroup; }
```

---

### 5. How would you mark all invalid fields when the user clicks submit?

**Explanation:**
By default, Angular only shows errors after a field is "touched". If a user hits submit without touching required fields, errors won't show. We need to manually mark all controls as `touched` to trigger the UI error messages.

**Sample Code:**
```typescript
onSubmit() {
  if (this.form.invalid) {
    this.markAllAsTouched(this.form);
    return;
  }
  // Submit logic...
}

// Recursive helper to handle nested groups/arrays
markAllAsTouched(formGroup: FormGroup | FormArray) {
  Object.values(formGroup.controls).forEach(control => {
    control.markAsTouched();
    if (control instanceof FormGroup || control instanceof FormArray) {
      this.markAllAsTouched(control);
    }
  });
}
```
*(Note: Angular 12+ has a built-in `this.form.markAllAsTouched()` method, but the custom recursive one is useful for older versions or specific logic).*

---

### 6. How would you optimize performance for a very large form?

**Explanation:**
Large forms (hundreds of fields) cause performance issues because Angular checks the entire form tree on every change detection cycle.

**Strategies:**
1.  **OnPush Strategy:** Use `ChangeDetectionStrategy.OnPush` in your components. This tells Angular to only check the component if inputs change, not on every event.
2.  **Sub-Components:** Break the form into smaller components (e.g., `AddressComponent`, `PersonalInfoComponent`). Pass only the relevant `FormGroup` to each child. This isolates change detection.
3.  **ControlValueAccessor:** For complex custom inputs, implement this interface to make them act like native form controls.

**Sample Code (OnPush):**
```typescript
@Component({
  selector: 'app-address-form',
  templateUrl: './address-form.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush // Optimization
})
export class AddressFormComponent {
  @Input() addressGroup: FormGroup; // Receive only a slice of the main form
}
```

---

### 7. How would you auto-save form data every 30 seconds?

**Explanation:**
You can combine RxJS `interval` with `valueChanges` on the form. You only want to save if data has actually changed (dirty) or simply check the current value every 30 seconds.

**Real-Time Scenario:**
A "Blog Post Editor". The user is typing. Every 30 seconds, the system saves a draft silently in the background.

**Sample Code:**
```typescript
ngOnInit() {
  // Emit value every 30 seconds
  interval(30000).pipe(
    // Filter: Only save if the form is dirty (changed) and valid
    filter(() => this.form.dirty && this.form.valid),
    // Switch to the save API call
    switchMap(() => this.service.saveDraft(this.form.value))
  ).subscribe(() => {
    console.log('Auto-saved');
    this.form.markAsPristine(); // Reset dirty state after save
  });
}
```

<!-- examples:start -->
## More examples & practice

The note's samples use untyped forms and short snippets. These examples add complete, typed standalone components (Angular 17+): a register form with a cross-field validator and conditional control, a FormArray with a live total, debounced auto-save, and a custom control with `ControlValueAccessor`.

### Example 1 — Typed form with a cross-field validator, a conditional control and `markAllAsTouched`
Only some fields are mandatory, passwords must match, and "frequency" is only active when the newsletter box is ticked. Disabling a control is cleaner than adding and removing it, and a disabled control is skipped by validation.
```ts
import { Component, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AbstractControl, NonNullableFormBuilder, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';

function passwordsMatch(group: AbstractControl): ValidationErrors | null {
  const password = group.get('password')?.value;
  const confirm = group.get('confirm')?.value;
  return password && confirm && password !== confirm ? { mismatch: true } : null;
}

@Component({
  selector: 'app-register',
  standalone: true,
  imports: [ReactiveFormsModule],
  template: `
    <form [formGroup]="form" (ngSubmit)="submit()">
      <input formControlName="email" placeholder="Email" />
      @if (form.controls.email.touched && form.controls.email.errors; as errors) {
        <small>{{ errors['required'] ? 'Email is required' : 'Email is not valid' }}</small>
      }

      <input type="password" formControlName="password" placeholder="Password" />
      <input type="password" formControlName="confirm" placeholder="Confirm" />
      @if (form.hasError('mismatch') && form.controls.confirm.touched) {
        <small>Passwords do not match</small>
      }

      <label><input type="checkbox" formControlName="newsletter" /> Newsletter</label>
      <select formControlName="frequency">
        <option value="daily">Daily</option>
        <option value="weekly">Weekly</option>
      </select>

      <button type="submit">Register</button>
    </form>
  `,
})
export class RegisterComponent {
  private readonly fb = inject(NonNullableFormBuilder);

  readonly form = this.fb.group(
    {
      email: ['', [Validators.required, Validators.email]],
      password: ['', [Validators.required, Validators.minLength(8)]],
      confirm: ['', Validators.required],
      newsletter: false,                                     // optional
      frequency: this.fb.control({ value: 'weekly', disabled: true }),
    },
    { validators: passwordsMatch }
  );

  constructor() {
    this.form.controls.newsletter.valueChanges
      .pipe(takeUntilDestroyed())
      .subscribe(on => {
        const frequency = this.form.controls.frequency;
        on ? frequency.enable() : frequency.disable();
      });
  }

  submit() {
    if (this.form.invalid) {
      this.form.markAllAsTouched();                          // reveal every error at once
      return;
    }
    console.log(this.form.value);                            // disabled controls are left out
    console.log(this.form.getRawValue());                    // includes disabled controls
  }
}
```
```text
Newsletter unchecked, valid form:
  value:     { email: 'a@b.com', password: '12345678', confirm: '12345678', newsletter: false }
  rawValue:  { ..., newsletter: false, frequency: 'weekly' }

Newsletter checked:
  value:     { ..., newsletter: true, frequency: 'weekly' }
```
**Why it matters:** `form.valid` covers all 50 mandatory fields at once, and group-level validators let you check two fields together. Use `getRawValue()` when you need disabled values too.

### Example 2 — A FormArray of invoice lines with a live total
The note creates a `FormArray` but never shows how to add and remove rows or render them. This typed version also keeps a total up to date.
```ts
import { Component, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormArray, FormControl, FormGroup, NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { map, startWith } from 'rxjs';

type LineGroup = FormGroup<{
  description: FormControl<string>;
  qty: FormControl<number>;
  price: FormControl<number>;
}>;

@Component({
  selector: 'app-invoice',
  standalone: true,
  imports: [ReactiveFormsModule],
  template: `
    <form [formGroup]="form" (ngSubmit)="save()">
      <div formArrayName="lines">
        @for (line of lines.controls; track line; let i = $index) {
          <div [formGroupName]="i">
            <input formControlName="description" placeholder="Description" />
            <input type="number" formControlName="qty" />
            <input type="number" formControlName="price" />
            <button type="button" (click)="removeLine(i)" [disabled]="lines.length === 1">Remove</button>
          </div>
        }
      </div>
      <button type="button" (click)="addLine()">Add line</button>
      <p>Total: {{ total() }}</p>
      <button type="submit" [disabled]="form.invalid">Save</button>
    </form>
  `,
})
export class InvoiceComponent {
  private readonly fb = inject(NonNullableFormBuilder);

  readonly lines = new FormArray<LineGroup>([this.newLine()]);
  readonly form = this.fb.group({ lines: this.lines });

  readonly total = toSignal(
    this.lines.valueChanges.pipe(
      startWith(null),
      map(() => this.lines.getRawValue().reduce((sum, l) => sum + l.qty * l.price, 0))
    ),
    { initialValue: 0 }
  );

  private newLine(): LineGroup {
    return this.fb.group({
      description: ['', Validators.required],
      qty: [1, [Validators.required, Validators.min(1)]],
      price: [0, [Validators.required, Validators.min(0)]],
    });
  }

  addLine() { this.lines.push(this.newLine()); }
  removeLine(index: number) { this.lines.removeAt(index); }

  save() {
    console.log(this.form.getRawValue());
  }
}
```
```text
Line 1: Keyboard, qty 2, price 10    -> Total: 20
Line 2: Cable,    qty 1, price 5.5   -> Total: 25.5
Remove line 1                         -> Total: 5.5
```
**Why it matters:** `track line` uses the control object itself, so removing a row does not recreate the other rows. Validity of every row bubbles up to `form.invalid`.

### Example 3 — Auto-save a draft after the user stops typing
The note saves every 30 seconds with `interval`. Saving after a short pause saves less often while typing and sooner after the last change. `switchMap` cancels a slow save if a newer one starts.
```ts
import { Component, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { EMPTY, catchError, debounceTime, filter, switchMap, tap } from 'rxjs';

@Component({
  selector: 'app-post-editor',
  standalone: true,
  imports: [ReactiveFormsModule],
  template: `
    <form [formGroup]="form">
      <input formControlName="title" />
      <textarea formControlName="body"></textarea>
      <small>{{ saveState() }}</small>
    </form>
  `,
})
export class PostEditorComponent {
  private readonly api = inject(DraftApi);                   // your HTTP service
  readonly saveState = signal<'idle' | 'saving' | 'saved' | 'error'>('idle');

  readonly form = inject(NonNullableFormBuilder).group({
    title: ['', Validators.required],
    body: [''],
  });

  constructor() {
    this.form.valueChanges
      .pipe(
        debounceTime(1000),                                  // wait for a 1 second pause
        filter(() => this.form.valid),
        tap(() => this.saveState.set('saving')),
        switchMap(() =>
          this.api.saveDraft(this.form.getRawValue()).pipe(
            tap(() => this.saveState.set('saved')),
            catchError(() => {
              this.saveState.set('error');
              return EMPTY;                                  // keep the outer stream alive
            })
          )
        ),
        takeUntilDestroyed()
      )
      .subscribe(() => this.form.markAsPristine());          // does not emit valueChanges
  }
}
```
```text
t=0.0s   user types "Hel"      (nothing sent)
t=0.4s   user types "Hello"    (timer restarts)
t=1.4s   1 second of silence   -> state: saving -> PUT /api/drafts -> state: saved
```
> [!TIP]
> `catchError` sits inside `switchMap`. If it were on the outer stream, one failed save would complete the stream and auto-save would stop for good.

### Example 4 — A custom star-rating control with `ControlValueAccessor` and OnPush
The note recommends `ControlValueAccessor` for complex inputs but shows no code. Once the component implements it, `formControlName`, validators and `touched` work like on a native input.
```ts
import { ChangeDetectionStrategy, Component, forwardRef, signal } from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';

@Component({
  selector: 'app-rating',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [{ provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => RatingComponent), multi: true }],
  template: `
    @for (star of stars; track star) {
      <button type="button" [disabled]="disabled()" [class.on]="star <= value()" (click)="select(star)">
        ★
      </button>
    }
  `,
})
export class RatingComponent implements ControlValueAccessor {
  readonly stars = [1, 2, 3, 4, 5];
  readonly value = signal(0);
  readonly disabled = signal(false);

  private onChange: (v: number) => void = () => {};
  private onTouched: () => void = () => {};

  writeValue(v: number | null): void { this.value.set(v ?? 0); }          // form -> view
  registerOnChange(fn: (v: number) => void): void { this.onChange = fn; }  // view -> form
  registerOnTouched(fn: () => void): void { this.onTouched = fn; }
  setDisabledState(isDisabled: boolean): void { this.disabled.set(isDisabled); }

  select(v: number) {
    if (this.disabled()) return;
    this.value.set(v);
    this.onChange(v);
    this.onTouched();
  }
}
```
```html
<!-- in a parent form: rating: [0, Validators.min(1)] -->
<app-rating formControlName="rating" />
@if (form.controls.rating.touched && form.controls.rating.invalid) {
  <small>Please give at least 1 star</small>
}
```
**Why it matters:** The parent form does not know the control is custom. It just reads and writes a number, which also keeps large forms simple to split into child components.

### Practice
1. A control is disabled with `control.disable()`. Is its value in `form.value`? How do you read it?
   **Answer:** No, disabled controls are left out of `form.value`. Use `form.getRawValue()`.
2. Write the line that removes the third row of a `FormArray` called `lines`.
   **Answer:** `this.lines.removeAt(2);`
3. Make an `email` control validate only when the user leaves the field.
   **Answer:**
   ```ts
   email = new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.email], updateOn: 'blur' });
   ```
<!-- examples:end -->
