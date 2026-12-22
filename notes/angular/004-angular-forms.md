<!-- part: Forms & RxJS Observables -->
# Angular Forms — Template-Driven vs Reactive, Validators & Form State
> From your notes · Angular · updated 4 Mar 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> Angular has template-driven forms (simple, logic in HTML) and reactive forms (explicit FormGroup/FormControl in code, better for complex and testable forms).

```mermaid
flowchart TD
    A["Angular forms"] --> B["Template-driven"]
    A --> C["Reactive"]
    B --> D["ngModel, ngForm"]
    C --> E["FormGroup"]
    E --> F["FormControl"]
    F --> G["Validators"]
    G --> H["valid or invalid state"]
    H --> I["Show errors, enable submit"]
```

### Key points
- **Template-driven**: uses `ngModel` and `ngForm`, good for small forms.
- **Reactive**: built in the class, scalable and unit-testable.
- **ReactiveFormsModule**: must be imported to use `[formGroup]`.
- **FormControl / FormGroup**: one field and a group of fields.
- **Validators**: built-in (`required`, `email`, `minLength`) or custom functions.
- **Form state**: `valid`, `touched`, `dirty` drive error display.
- **ngSubmit**: handles submission; read `form.value`.

### Quick example
```typescript
import { FormGroup, FormControl, Validators } from '@angular/forms';

profileForm = new FormGroup({
  email: new FormControl('', [Validators.required, Validators.email])
});

onSubmit() {
  console.log(this.profileForm.valid, this.profileForm.value);
}
// Empty email -> false { email: '' }
```

> [!TIP]
> Show validation messages only when the control is `touched` or `dirty`, otherwise users see errors before typing.
<!-- visual:end -->

Here is a detailed explanation and real-time scenario examples for the **12 questions regarding Angular Forms**.

---

### 1. What is the difference between Template-driven forms and Reactive forms?

**Explanation:**
*   **Template-driven forms:** Defined in the HTML template using directives like `ngModel` and `ngForm`. Logic is inferred by Angular. Good for simple forms.
*   **Reactive forms:** Defined explicitly in the component class using `FormGroup` and `FormControl`. The logic is managed in code. Good for complex, scalable, and testable forms.

**Real-Time Scenario:**
*   **Template-driven:** A simple "Contact Us" form with just Name, Email, and Message. You can quickly write it in HTML.
*   **Reactive:** A complex "Bank Account Opening" form with dynamic sections (add joint account holders), conditional validation, and real-time API checks. Reactive forms allow you to unit test the logic easily without rendering the HTML.

---

### 2. How do you create a Reactive form in Angular?

**Explanation:**
You import `ReactiveFormsModule` and use the `FormGroup` and `FormControl` classes to define the structure of your form in the component.

**Sample Code:**
```typescript
// Component
import { Component } from '@angular/core';
import { FormGroup, FormControl } from '@angular/forms';

@Component({
  selector: 'app-profile',
  template: `
    <form [formGroup]="profileForm" (ngSubmit)="onSubmit()">
      <input type="text" formControlName="firstName">
      <button type="submit">Submit</button>
    </form>
  `
})
export class ProfileComponent {
  profileForm = new FormGroup({
    firstName: new FormControl(''),
    lastName: new FormControl('')
  });

  onSubmit() {
    console.log(this.profileForm.value);
  }
}
```

---

### 3. How do you add validators in Reactive forms?

**Explanation:**
Validators are functions added to `FormControl` (usually as the second argument). You can use built-in validators (like `Validators.required`) or custom functions.

**Sample Code:**
```typescript
profileForm = new FormGroup({
  username: new FormControl('', [
    Validators.required,       // Built-in
    Validators.minLength(5),   // Built-in
    forbiddenNameValidator    // Custom validator
  ])
});
```

---

### 4. How do you implement required field validation?

**Explanation:**
You add `Validators.required` to the control. In the template, you check the control's `valid` or `errors` property to show an error message.

**Real-Time Scenario:**
A login form where the Email field cannot be empty.

**Sample Code:**
```typescript
// Component
email: new FormControl('', [Validators.required])

// Template
<input id="email" formControlName="email">
<div *ngIf="email.invalid && email.touched">
  Email is required.
</div>
```

---

### 5. How do you validate a form with 100 fields where 50 are mandatory?

**Explanation:**
Manually writing HTML for 100 fields is inefficient. The best approach is **Dynamic Form Generation**:
1.  Create a configuration array (JSON) defining the fields and their validation rules.
2.  Use `FormBuilder` or `FormGroup` to loop through this config and generate controls dynamically.
3.  Loop through the config in the HTML to render inputs dynamically.

**Real-Time Scenario:**
An "Insurance Claim Form" that changes based on the type of accident. Instead of hardcoding 100 fields, you store the definition in a database, fetch it, and generate the form on the fly.

**Code Snippet:**
```typescript
const fieldsConfig = [
  { name: 'firstName', required: true },
  { name: 'age', required: false }
];

const group: any = {};
fieldsConfig.forEach(field => {
  group[field.name] = field.required 
    ? new FormControl('', Validators.required) 
    : new FormControl('');
});
this.bigForm = new FormGroup(group);
```

---

### 6. How do you check form validity before submitting?

**Explanation:**
You check the `valid` property of the `FormGroup`.

**Sample Code:**
```typescript
onSubmit() {
  if (this.myForm.valid) {
    // Send data to API
    this.service.save(this.myForm.value);
  } else {
    // Show errors
    console.log('Form is invalid');
  }
}
```

---

### 7. How can you implement custom validators?

**Explanation:**
A custom validator is a function that takes a `FormControl` and returns `null` if valid, or an error object if invalid.

**Real-Time Scenario:**
A password field that requires at least one special character and one number.

**Sample Code:**
```typescript
export function complexPasswordValidator(control: FormControl): { [key: string]: boolean } | null {
  const value = control.value;
  const hasNumber = /\d/.test(value);
  const hasSpecial = /[!@#$%^&*]/.test(value);
  
  if (hasNumber && hasSpecial) {
    return null; // Valid
  }
  return { weakPassword: true }; // Invalid
}
```

---

### 8. How do you perform asynchronous validation?

**Explanation:**
Asynchronous validators are passed as the **third argument** to a `FormControl`. They return a `Promise` or `Observable`. Angular waits for the async operation to complete before setting the validity.

**Real-Time Scenario:**
A "Register Username" field. As the user types, you need to check if the username is already taken in the database.

**Sample Code:**
```typescript
username: new FormControl('', 
  [Validators.required], // Sync validators
  [this.uniqueUsernameValidator.bind(this)] // Async validators
);

// Validator Function
uniqueUsernameValidator(control: FormControl): Observable<ValidationErrors | null> {
  return this.userService.checkUsername(control.value).pipe(
    map(isTaken => isTaken ? { usernameTaken: true } : null)
  );
}
```

---

### 9. How do you mark all fields as touched on submit?

**Explanation:**
Angular hides validation errors until a field is "touched" (user clicks out). If a user hits "Submit" without touching fields, errors won't show. You force the UI to show errors by iterating through controls and calling `markAsTouched()`.

**Sample Code:**
```typescript
onSubmit() {
  if (this.myForm.invalid) {
    this.markFormGroupTouched(this.myForm);
  }
}

markFormGroupTouched(formGroup: FormGroup) {
  Object.values(formGroup.controls).forEach(control => {
    control.markAsTouched();
    if (control instanceof FormGroup) {
      this.markFormGroupTouched(control); // Recursion for nested groups
    }
  });
}
```

---

### 10. How can CanDeactivate guard be used to prevent navigation when a form has unsaved data?

**Explanation:**
You create a `CanDeactivate` guard that checks if the form's `dirty` property is true (meaning data has changed) or if it is invalid.

**Real-Time Scenario:**
A user is editing a profile. They type a new name but accidentally click a "Home" link in the menu. The guard pops up: "You have unsaved changes. Do you want to leave?"

**Sample Code:**
```typescript
// Guard
canDeactivate(component: EditProfileComponent): boolean {
  if (component.myForm.dirty) {
    return confirm('You have unsaved changes. Discard them?');
  }
  return true;
}
```

---

### 11. How do you check if a form is dirty or pristine?

**Explanation:**
These are boolean properties on the form model:
*   **`pristine`**: True if the user has **not** changed anything since loading.
*   **`dirty`**: True if the user **has** changed something.

**Real-Time Scenario:**
You want to disable the "Save" button if the user hasn't changed anything to prevent unnecessary API calls.

**Sample Code:**
```html
<button [disabled]="myForm.pristine">Save Changes</button>
```

---

### 12. How do you reset a form after submission?

**Explanation:**
You use the `reset()` method. This clears the input values and resets the state flags (sets `pristine` to true and `untouched` to true), effectively returning the form to its initial state.

**Real-Time Scenario:**
After a user successfully submits a "Support Ticket," you want to clear all the fields so they can type a new ticket immediately.

**Sample Code:**
```typescript
onSubmit() {
  this.service.submit(this.myForm.value).subscribe(() => {
    this.myForm.reset(); // Clears values & resets state
  });
}

// You can also reset to specific default values:
// this.myForm.reset({ firstName: 'John', lastName: '' });
```

<!-- examples:start -->
## More examples & practice

The note gives short snippets for each question. These examples add a full template-driven form, a typed dynamic form with its template, a complete submit flow, and a parameterized validator with a unit test.

### Example 1 — A complete template-driven "Contact Us" form (Q1)
Q1 says template-driven forms suit small forms like Contact Us, but gives no code.
```ts
import { Component } from '@angular/core';
import { FormsModule, NgForm } from '@angular/forms';

@Component({
  selector: 'app-contact',
  standalone: true,
  imports: [FormsModule],
  template: `
    <form #contactForm="ngForm" (ngSubmit)="send(contactForm)">
      <input name="name" [(ngModel)]="model.name" required minlength="3" #name="ngModel" placeholder="Name">
      @if (name.invalid && (name.touched || contactForm.submitted)) {
        <small>
          @if (name.errors?.['required']) { Name is required } @else { At least 3 characters }
        </small>
      }

      <input name="email" type="email" [(ngModel)]="model.email" required email #email="ngModel" placeholder="Email">
      @if (email.invalid && (email.touched || contactForm.submitted)) { <small>Enter a valid email</small> }

      <textarea name="message" [(ngModel)]="model.message" required placeholder="Message"></textarea>

      <button type="submit" [disabled]="contactForm.invalid">Send</button>
    </form>
  `
})
export class ContactComponent {
  model = { name: '', email: '', message: '' };

  send(form: NgForm) {
    console.log(form.value);
    form.resetForm();
  }
}
```
```text
{ name: 'Raj', email: 'raj@example.com', message: 'Hello' }
```
> [!WARNING]
> Every `ngModel` inside a `<form>` needs a `name` attribute. Without it Angular throws "If ngModel is used within a form tag, either the name attribute must be set or the form control must be defined as 'standalone'".

**Why it matters:** the whole form is just HTML plus a model object, which is why it is quick for small forms. The cost is that you cannot unit test the rules without rendering the template.

### Example 2 — A dynamic form from a JSON config, typed and rendered (Q5)
Q5 builds the group with `any` and does not show the HTML. This version is typed and shows how the template loops over the same config.
```ts
import { Component } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, ValidatorFn, Validators } from '@angular/forms';

interface FieldConfig {
  name: string;
  label: string;
  type: 'text' | 'email';
  required?: boolean;
  minLength?: number;
}

// Could come from an API or database
const claimFields: FieldConfig[] = [
  { name: 'claimantName', label: 'Claimant name', type: 'text', required: true, minLength: 3 },
  { name: 'email', label: 'Email', type: 'email', required: true },
  { name: 'notes', label: 'Notes', type: 'text' }
];

@Component({
  selector: 'app-claim-form',
  standalone: true,
  imports: [ReactiveFormsModule],
  template: `
    <form [formGroup]="form" (ngSubmit)="submit()">
      @for (f of fields; track f.name) {
        <label>
          {{ f.label }} @if (f.required) { <span>*</span> }
          <input [type]="f.type" [formControlName]="f.name">
        </label>
        @if (form.controls[f.name].invalid && form.controls[f.name].touched) {
          <small>{{ f.label }} is not valid</small>
        }
      }
      <button type="submit" [disabled]="form.invalid">Send claim</button>
    </form>
  `
})
export class ClaimFormComponent {
  fields = claimFields;
  form = this.buildForm(this.fields);

  private buildForm(fields: FieldConfig[]) {
    const controls: Record<string, FormControl<string>> = {};
    for (const f of fields) {
      const validators: ValidatorFn[] = [];
      if (f.required) validators.push(Validators.required);
      if (f.type === 'email') validators.push(Validators.email);
      if (f.minLength) validators.push(Validators.minLength(f.minLength));
      controls[f.name] = new FormControl('', { nonNullable: true, validators });
    }
    return new FormGroup(controls);
  }

  submit() { console.log(this.form.getRawValue()); }
}
```
The Send button stays disabled until `claimantName` and `email` are valid. After filling them, `submit()` logs:
```text
{ claimantName: 'Asha Rao', email: 'asha@example.com', notes: '' }
```
**Why it matters:** with 100 fields, only the JSON grows. The component and template stay the same.

### Example 3 — A full submit flow: validate, show all errors, save, reset (Q6, Q9, Q11, Q12)
Q9 shows a recursive helper to mark controls as touched. Angular already has `markAllAsTouched()` for that, and it works for nested groups too.
```ts
@Component({
  selector: 'app-ticket',
  standalone: true,
  imports: [ReactiveFormsModule],
  template: `
    <form [formGroup]="form" (ngSubmit)="submit()">
      <input formControlName="subject" placeholder="Subject">
      @if (form.controls.subject.invalid && form.controls.subject.touched) { <small>Subject is required</small> }

      <textarea formControlName="message" placeholder="Describe the problem"></textarea>
      @if (form.controls.message.invalid && form.controls.message.touched) { <small>At least 10 characters</small> }

      <button type="submit" [disabled]="form.pristine || saving">Send ticket</button>
    </form>
  `
})
export class TicketComponent {
  private api = inject(TicketApi);
  saving = false;

  form = new FormGroup({
    subject: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    message: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.minLength(10)] })
  });

  submit() {
    if (this.form.invalid) {
      this.form.markAllAsTouched();          // show every error at once
      return;
    }
    this.saving = true;
    this.api.submit(this.form.getRawValue()).subscribe({
      next: () => { this.form.reset(); this.saving = false; },   // values '' and pristine again
      error: () => (this.saving = false)
    });
  }
}
```
Typing only a subject and pressing Enter shows `At least 10 characters` under the message box. After a successful save the fields are empty, and the button is disabled again because `form.pristine` is true.

**Why it matters:** `nonNullable: true` makes `reset()` go back to `''` instead of `null`, so the types stay `string`.

### Example 4 — A custom validator with a parameter, and a test with no HTML (Q3, Q7)
Q3 uses `forbiddenNameValidator` without defining it. A validator factory returns a validator, so you can configure it. The test shows why reactive forms are easy to unit test.
```ts
import { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';

export function forbiddenName(pattern: RegExp): ValidatorFn {
  return (control: AbstractControl): ValidationErrors | null => {
    const forbidden = pattern.test(control.value ?? '');
    return forbidden ? { forbiddenName: { value: control.value } } : null;
  };
}

// Usage
username: new FormControl('', [Validators.required, Validators.minLength(5), forbiddenName(/admin/i)])

// Test (Jasmine)
describe('forbiddenName', () => {
  const control = new FormControl('', forbiddenName(/admin/i));

  it('rejects names containing admin', () => {
    control.setValue('SuperAdmin');
    expect(control.errors).toEqual({ forbiddenName: { value: 'SuperAdmin' } });
  });

  it('accepts other names', () => {
    control.setValue('rajkumar');
    expect(control.valid).toBeTrue();
  });
});
```
In the template: `@if (username.hasError('forbiddenName')) { <small>This name is not allowed</small> }`.

> [!TIP]
> Type the parameter as `AbstractControl`, not `FormControl` as in Q7. A function that takes only `FormControl` does not match `ValidatorFn` under strict TypeScript settings. Also avoid the `g` flag on the regex, because a global regex remembers its position between calls.

### Practice
1. The Save button must be disabled when the form is invalid or nothing changed. Write the binding.
   **Answer:** `<button [disabled]="form.invalid || form.pristine">Save</button>`
2. How do you reset the form to a specific value, such as first name "John", after saving?
   **Answer:** `this.form.reset({ firstName: 'John', lastName: '' });`
3. Write the CanDeactivate guard from Q10 in the modern functional style.
   **Answer:**
   ```ts
   export const unsavedGuard: CanDeactivateFn<EditProfileComponent> = component =>
     !component.myForm.dirty || confirm('You have unsaved changes. Discard them?');
   // route: { path: 'profile', component: EditProfileComponent, canDeactivate: [unsavedGuard] }
   ```
<!-- examples:end -->
