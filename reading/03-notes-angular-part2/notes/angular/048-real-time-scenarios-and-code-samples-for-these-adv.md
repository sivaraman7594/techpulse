<!-- part: Scenarios & challenges -->
# real-time scenarios and code samples for these advanced Angular Reactive Forms questions.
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
