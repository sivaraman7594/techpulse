<!-- part: Fundamentals & Complete Guides -->
# Complete Angular Guide for .NET Core Developers — Setup to Deployment (Deepseek)
> From your notes · Deepseek · updated 13 Aug 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> Angular as the SPA front end for an ASP.NET Core API: Angular calls the API through HttpClient, a dev proxy avoids CORS locally, and the API enables CORS for production.

```mermaid
sequenceDiagram
    participant B as Browser (Angular)
    participant P as Dev proxy
    participant A as ASP.NET Core API
    participant D as Database
    B->>P: GET /api/employees
    P->>A: Forward request
    A->>D: Query
    D-->>A: Rows
    A-->>B: JSON response
```

### Key points
- **Angular CLI**: `ng new`, `ng serve`, `ng generate` scaffold and run the client.
- **proxy.conf.json**: forwards `/api` calls to the .NET backend during development.
- **Components and templates**: the UI building blocks, with modern `@if` and `@for` control flow.
- **Services and DI**: similar to .NET constructor injection.
- **HttpClient and interceptors**: like middleware, adding auth headers or handling errors.
- **CORS**: configure it in the .NET API for deployed environments.
- **Routing and guards**: client-side navigation and authorization checks.
- **Forms**: template-driven and reactive, validated on client and server.
- **Signals**: modern, simple state management.

### Quick example
```typescript
@Injectable({ providedIn: 'root' })
export class EmployeeService {
  private http = inject(HttpClient);
  getAll() { return this.http.get<Employee[]>('/api/employees'); }
}
// ng serve with proxy.conf.json: { "/api": { "target": "https://localhost:7001", "secure": false } }
```

> [!TIP]
> Client-side validation and guards are only for UX; always validate and authorize again in the .NET API.
<!-- visual:end -->

## Complete Angular Guide for .NET Core Developers

**A Comprehensive Guide to Building Modern Web Applications with Angular and .NET Core**

---

## Table of Contents
1. [Introduction to Angular](#1-introduction-to-angular)
2. [Setting Up Your Development Environment](#2-setting-up-your-development-environment)
3. [Angular Architecture Fundamentals](#3-angular-architecture-fundamentals)
4. [Building Components](#4-building-components)
5. [Data Binding and Templates](#5-data-binding-and-templates)
6. [Services and Dependency Injection](#6-services-and-dependency-injection)
7. [HTTP Client and API Integration](#7-http-client-and-api-integration)
8. [Routing and Navigation](#8-routing-and-navigation)
9. [Forms in Angular](#9-forms-in-angular)
10. [State Management with Signals](#10-state-management-with-signals)
11. [Angular Material and UI Components](#11-angular-material-and-ui-components)
12. [Testing Angular Applications](#12-testing-angular-applications)
13. [Performance Optimization](#13-performance-optimization)
14. [Deployment and Production](#14-deployment-and-production)
15. [Common Challenges and Solutions](#15-common-challenges-and-solutions)
16. [Appendices](#appendices)

---

## 1. Introduction to Angular

### 1.1 What is Angular?

Angular is a TypeScript-based, open-source web framework maintained by Google. It is designed for building dynamic, scalable single-page applications (SPAs) that work seamlessly with .NET Core backends.

**Core Features:**

| Feature | Description | .NET Analogy |
| --- | --- | --- |
| **Component-Based Architecture** | UI built from reusable components | Similar to Blazor components |
| **Dependency Injection** | Built-in DI system for services | Similar to .NET Core DI |
| **TypeScript** | Strongly-typed superset of JavaScript | Similar to C# type safety |
| **Reactive Programming** | RxJS for handling async operations | Similar to async/await patterns |
| **Signal-based Reactivity** | Fine-grained state management | Similar to Observable/Reactive extensions |
| **Standalone APIs** | Simplified application setup | Similar to Minimal APIs in .NET |

### 1.2 Angular vs React vs Vue for .NET Developers

| Aspect | Angular | React | Vue |
| --- | --- | --- | --- |
| **Language** | TypeScript (strongly typed) | JSX (JavaScript + XML) | JavaScript/TypeScript optional |
| **Learning Curve** | Steeper but structured | Moderate | Gentler |
| **Architecture** | Opinionated, full-featured | Flexible, library-based | Flexible |
| **.NET Similarity** | DI, decorators, services | More functional style | Mixed approach |
| **Enterprise Ready** | Yes | Yes | Yes |
| **Tooling** | Angular CLI | Create React App, Vite | Vue CLI, Vite |

**For .NET Developers**: Angular's structured approach, built-in dependency injection, and TypeScript alignment make it the most natural choice for teams coming from a .NET background.

---

## 2. Setting Up Your Development Environment

### 2.1 Prerequisites for Angular Development

**Installation Requirements**:

| Component | Requirement | Verification Command |
| --- | --- | --- |
| **Node.js** | Active LTS version | `node -v` |
| **npm** | Included with Node.js | `npm -v` |
| **Angular CLI** | Latest stable version | `ng version` |
| **Visual Studio 2022** | v17.8+ with ASP.NET workload | From installer |

### 2.2 Installing Angular CLI

```bash
# Complete Angular Guide for .NET Core Developers — Setup to Deployment (Deepseek)
npm install -g @angular/cli

# Complete Angular Guide for .NET Core Developers — Setup to Deployment (Deepseek)
ng version
```

### 2.3 Creating a New Angular Project with .NET Core Backend

**Option 1: Visual Studio Built-in Template (Recommended for Teams)**

```bash
# Complete Angular Guide for .NET Core Developers — Setup to Deployment (Deepseek)
# Complete Angular Guide for .NET Core Developers — Setup to Deployment (Deepseek)
# Complete Angular Guide for .NET Core Developers — Setup to Deployment (Deepseek)
```

**Key Files Created by the Template**:

| File | Purpose | .NET Relevance |
| --- | --- | --- |
| `proxy.conf.js` | API proxy for development | Redirects API calls to .NET backend |
| `aspnetcore-https.js` | HTTPS certificate setup | Enables secure local development |
| `package.json` | Frontend dependencies | Includes Angular packages |
| `angular.json` | Build configuration | Defines build and serve settings |

**Option 2: Manual Setup (More Control)**

```bash
# Complete Angular Guide for .NET Core Developers — Setup to Deployment (Deepseek)
ng new MyAngularApp --ssr=false --style=css

# Complete Angular Guide for .NET Core Developers — Setup to Deployment (Deepseek)
dotnet new webapi -n MyApi

# Complete Angular Guide for .NET Core Developers — Setup to Deployment (Deepseek)
# Complete Angular Guide for .NET Core Developers — Setup to Deployment (Deepseek)
```

### 2.4 Setting Up Proxy for Development

Create `proxy.conf.json` in the Angular project root to forward API requests to your .NET backend during development:

```json
{
  "/api": {
    "target": "http://localhost:5266",
    "secure": false,
    "changeOrigin": true,
    "pathRewrite": {
      "^/api": ""
    }
  }
}
```

Update `angular.json` to use the proxy:

```json
"serve": {
  "options": {
    "proxyConfig": "proxy.conf.json"
  }
}
```

### 2.5 Visual Studio Launch Configuration

When using Visual Studio, both projects launch together. To prevent opening the weather API page automatically, uncheck "Launch Browser" in the profile settings:

```json
// .vscode/launch.json
{
  "version": "0.2.0",
  "configurations": [
    {
      "name": "Angular and .NET API",
      "type": "coreclr",
      "request": "launch",
      "program": "${workspaceFolder}/src/MyApi/bin/Debug/net8.0/MyApi.dll",
      "args": [],
      "cwd": "${workspaceFolder}/src/MyApi",
      "env": {
        "ASPNETCORE_ENVIRONMENT": "Development"
      }
    }
  ]
}
```

---

## 3. Angular Architecture Fundamentals

### 3.1 Key Building Blocks

| Component | Description | .NET Analogy |
| --- | --- | --- |
| **Modules** | Containers for related code | Namespaces/Assemblies |
| **Components** | UI building blocks with template | Razor Components |
| **Templates** | HTML view with Angular bindings | Razor Views |
| **Services** | Business logic and data access | C# Services |
| **Dependency Injection** | Injects dependencies into components | .NET Core DI |
| **Directives** | DOM manipulation instructions | Custom HTML Helpers |
| **Pipes** | Data transformation | LINQ transformations |
| **Routes** | Navigation configuration | MVC Routing |

### 3.2 Angular Application Structure

```text
my-app/
├── src/
│   ├── app/
│   │   ├── components/
│   │   │   ├── weather/
│   │   │   │   ├── weather.component.ts
│   │   │   │   ├── weather.component.html
│   │   │   │   └── weather.component.css
│   │   ├── services/
│   │   │   └── weather.service.ts
│   │   ├── models/
│   │   │   └── weather.model.ts
│   │   ├── app.component.ts
│   │   ├── app.component.html
│   │   ├── app.config.ts
│   │   └── app.routes.ts
│   ├── assets/
│   ├── environments/
│   │   ├── environment.ts
│   │   └── environment.prod.ts
│   ├── index.html
│   ├── main.ts
│   └── styles.css
├── angular.json
├── package.json
├── tsconfig.json
└── proxy.conf.json
```

### 3.3 The Entry Point: main.ts

```typescript
import { bootstrapApplication } from '@angular/platform-browser';
import { appConfig } from './app/app.config';
import { AppComponent } from './app/app.component';

// Bootstrap the application with standalone component
bootstrapApplication(AppComponent, appConfig)
  .catch((err) => console.error(err));
```

### 3.4 App Configuration (app.config.ts)

```typescript
import { ApplicationConfig, provideZoneChangeDetection } from '@angular/core';
import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { routes } from './app.routes';

export const appConfig: ApplicationConfig = {
  providers: [
    provideZoneChangeDetection({ eventCoalescing: true }),
    provideRouter(routes),
    provideHttpClient() // Enables HTTP requests
  ]
};
```

---

## 4. Building Components

### 4.1 Component Structure

A component consists of three main parts:
1. **Class**: Contains logic and data (TypeScript)
2. **Template**: Renders the view (HTML)
3. **Styles**: Visual styling (CSS)

**Component Example**:

```typescript
// weather.component.ts
import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { WeatherService } from '../../services/weather.service';
import { WeatherForecast } from '../../models/weather.model';

@Component({
  selector: 'app-weather',
  standalone: true,  // Standalone API (modern Angular)
  imports: [CommonModule],
  templateUrl: './weather.component.html',
  styleUrls: ['./weather.component.css']
})
export class WeatherComponent implements OnInit {
  // Signal for reactive state
  forecasts = signal<WeatherForecast[]>([]);
  loading = signal<boolean>(false);
  error = signal<string | null>(null);

  // Inject service (similar to constructor DI in .NET)
  private weatherService = inject(WeatherService);

  ngOnInit() {
    this.loadWeatherData();
  }

  async loadWeatherData() {
    this.loading.set(true);
    this.error.set(null);

    try {
      const data = await this.weatherService.getWeatherForecasts();
      this.forecasts.set(data);
    } catch (err) {
      this.error.set('Failed to load weather data');
      console.error(err);
    } finally {
      this.loading.set(false);
    }
  }
}
```

### 4.2 Component Template

```html
<!-- weather.component.html -->
<div class="weather-container">
  <h2>Weather Forecast</h2>

  <!-- Loading state -->
  @if (loading()) {
    <div class="loading-spinner">Loading weather data...</div>
  }

  <!-- Error state -->
  @if (error()) {
    <div class="error-message">{{ error() }}</div>
  }

  <!-- Data display -->
  @if (forecasts().length > 0) {
    <table class="weather-table">
      <thead>
        <tr>
          <th>Date</th>
          <th>Temperature (C)</th>
          <th>Temperature (F)</th>
          <th>Summary</th>
        </tr>
      </thead>
      <tbody>
        @for (forecast of forecasts(); track forecast.date) {
          <tr>
            <td>{{ forecast.date | date:'mediumDate' }}</td>
            <td>{{ forecast.temperatureC }}</td>
            <td>{{ forecast.temperatureF }}</td>
            <td>{{ forecast.summary }}</td>
          </tr>
        }
      </tbody>
    </table>
  }
</div>
```

### 4.3 Component Styles

```css
/* weather.component.css */
.weather-container {
  padding: 20px;
  max-width: 800px;
  margin: 0 auto;
  font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
}

.weather-table {
  width: 100%;
  border-collapse: collapse;
  margin-top: 20px;
}

.weather-table th {
  background-color: #007acc;
  color: white;
  padding: 12px;
  text-align: left;
}

.weather-table td {
  padding: 10px;
  border-bottom: 1px solid #ddd;
}

.loading-spinner {
  text-align: center;
  padding: 20px;
  color: #007acc;
}

.error-message {
  background-color: #f8d7da;
  color: #721c24;
  padding: 10px;
  border-radius: 4px;
  border: 1px solid #f5c6cb;
}
```

### 4.4 Creating Components with Angular CLI

```bash
# Complete Angular Guide for .NET Core Developers — Setup to Deployment (Deepseek)
ng generate component components/weather

# Complete Angular Guide for .NET Core Developers — Setup to Deployment (Deepseek)
ng generate component components/weather --standalone --inline-template

# Complete Angular Guide for .NET Core Developers — Setup to Deployment (Deepseek)
ng generate component components/dashboard --route dashboard
```

---

## 5. Data Binding and Templates

### 5.1 Types of Data Binding

| Binding Type | Syntax | Description | .NET Analogy |
| --- | --- | --- | --- |
| **Interpolation** | `{{ value }}` | One-way from component to template | Razor `@value` |
| **Property Binding** | `[property]="value"` | Binds component property to DOM | Razor `@bind` |
| **Event Binding** | `(event)="handler()"` | Responds to DOM events | Event handlers |
| **Two-way Binding** | `[(ngModel)]="value"` | Bi-directional data binding | Blazor `@bind` |

### 5.2 Interpolation and Property Binding

```typescript
// dashboard.component.ts
export class DashboardComponent {
  title = 'Weather Dashboard';
  isDarkMode = false;
  user = { name: 'John', role: 'Admin' };

  toggleTheme() {
    this.isDarkMode = !this.isDarkMode;
  }
}
```

```html
<!-- dashboard.component.html -->
<h1>{{ title }}</h1>
<div [class.dark-theme]="isDarkMode">
  <p>Welcome, {{ user.name }} ({{ user.role }})</p>
  <button (click)="toggleTheme()">Toggle Theme</button>
</div>
```

### 5.3 Control Flow Syntax (Modern Angular)

```html
<!-- Conditional rendering -->
@if (isLoggedIn) {
  <p>Welcome back, {{ username }}</p>
} @else {
  <p>Please log in</p>
}

<!-- Looping -->
@for (item of items; track item.id) {
  <div>{{ item.name }}</div>
} @empty {
  <p>No items available</p>
}

<!-- Switch/Case -->
@switch (status) {
  @case ('loading') {
    <div>Loading...</div>
  }
  @case ('success') {
    <div>Data loaded!</div>
  }
  @default {
    <div>Unknown status</div>
  }
}
```

### 5.4 Pipes for Data Transformation

```typescript
import { Pipe, PipeTransform } from '@angular/core';

@Pipe({
  name: 'temperatureFormat',
  standalone: true
})
export class TemperatureFormatPipe implements PipeTransform {
  transform(value: number, unit: 'C' | 'F' = 'C'): string {
    if (unit === 'F') {
      return `${(value * 9/5) + 32}°F`;
    }
    return `${value}°C`;
  }
}
```

```html
<!-- Using the pipe -->
<td>{{ forecast.temperatureC | temperatureFormat:'C' }}</td>
<td>{{ forecast.temperatureC | temperatureFormat:'F' }}</td>

<!-- Built-in pipes -->
<p>{{ currentDate | date:'fullDate' }}</p>
<p>{{ price | currency:'USD' }}</p>
<p>{{ message | uppercase }}</p>
```

---

## 6. Services and Dependency Injection

### 6.1 Creating Services

Services in Angular are similar to services in .NET Core - they encapsulate business logic and data access.

```typescript
// weather.service.ts
import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, catchError, throwError } from 'rxjs';
import { WeatherForecast } from '../models/weather.model';

@Injectable({
  providedIn: 'root'  // Singleton across application
})
export class WeatherService {
  // Similar to .NET constructor injection
  private http = inject(HttpClient);
  private baseUrl = '/api/weather';

  getWeatherForecasts(): Observable<WeatherForecast[]> {
    return this.http.get<WeatherForecast[]>(this.baseUrl)
      .pipe(
        catchError(this.handleError)
      );
  }

  private handleError(error: any) {
    console.error('An error occurred:', error);
    return throwError(() => new Error('Failed to load weather data'));
  }
}
```

### 6.2 Using Services in Components

```typescript
// weather.component.ts
export class WeatherComponent implements OnInit {
  private weatherService = inject(WeatherService);

  ngOnInit() {
    this.weatherService.getWeatherForecasts()
      .subscribe({
        next: (data) => this.forecasts.set(data),
        error: (err) => this.error.set(err.message)
      });
  }
}
```

### 6.3 Dependency Injection Hierarchy

| Level | Provider | Scope | .NET Analogy |
| --- | --- | --- | --- |
| **Root** | `providedIn: 'root'` | Singleton across app | `AddSingleton` |
| **Module** | `providers: [Service]` | Within module | Scoped services |
| **Component** | `providers: [Service]` | Component instance | Transient services |

### 6.4 Interceptors for HTTP Requests

```typescript
// auth.interceptor.ts
import { HttpInterceptorFn } from '@angular/common/http';

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  // Add authorization header (similar to .NET middleware)
  const token = localStorage.getItem('authToken');

  if (token) {
    const cloned = req.clone({
      headers: req.headers.set('Authorization', `Bearer ${token}`)
    });
    return next(cloned);
  }

  return next(req);
};

// Register in app.config.ts
export const appConfig: ApplicationConfig = {
  providers: [
    provideHttpClient(
      withInterceptors([authInterceptor])
    )
  ]
};
```

---

## 7. HTTP Client and API Integration

### 7.1 Setting Up HttpClient

```typescript
// app.config.ts
import { provideHttpClient, withInterceptors } from '@angular/common/http';

export const appConfig: ApplicationConfig = {
  providers: [
    provideHttpClient(
      withInterceptors([authInterceptor, errorInterceptor])
    )
  ]
};
```

### 7.2 Making HTTP Requests

```typescript
// order.service.ts
import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

@Injectable({
  providedIn: 'root'
})
export class OrderService {
  private http = inject(HttpClient);

  // GET request
  getOrder(id: number): Observable<Order> {
    return this.http.get<Order>(`/api/orders/${id}`);
  }

  // POST request
  createOrder(order: Order): Observable<Order> {
    return this.http.post<Order>('/api/orders', order);
  }

  // PUT request
  updateOrder(id: number, order: Order): Observable<void> {
    return this.http.put<void>(`/api/orders/${id}`, order);
  }

  // DELETE request
  deleteOrder(id: number): Observable<void> {
    return this.http.delete<void>(`/api/orders/${id}`);
  }
}
```

### 7.3 Error Handling with RxJS

```typescript
import { catchError, retry, timeout } from 'rxjs/operators';

export class DataService {
  getData(): Observable<Data> {
    return this.http.get<Data>('/api/data')
      .pipe(
        timeout(30000), // 30 second timeout
        retry(3),       // Retry up to 3 times
        catchError(error => {
          if (error.status === 404) {
            return throwError(() => new Error('Resource not found'));
          }
          if (error.status === 500) {
            return throwError(() => new Error('Server error'));
          }
          return throwError(() => error);
        })
      );
  }
}
```

### 7.4 .NET Core API CORS Configuration

```csharp
// Program.cs - Enable CORS for Angular
var builder = WebApplication.CreateBuilder(args);

builder.Services.AddCors(options =>
{
    options.AddPolicy("AngularApp", policy =>
    {
        policy.WithOrigins("http://localhost:4200")
              .AllowAnyHeader()
              .AllowAnyMethod()
              .AllowCredentials();
    });
});

var app = builder.Build();

app.UseCors("AngularApp");
app.UseHttpsRedirection();
app.MapControllers();
app.Run();
```

---

## 8. Routing and Navigation

### 8.1 Setting Up Routes

```typescript
// app.routes.ts
import { Routes } from '@angular/router';
import { HomeComponent } from './components/home/home.component';
import { AboutComponent } from './components/about/about.component';
import { WeatherComponent } from './components/weather/weather.component';
import { OrderDetailComponent } from './components/order-detail/order-detail.component';

export const routes: Routes = [
  { path: '', component: HomeComponent },
  { path: 'about', component: AboutComponent },
  { path: 'weather', component: WeatherComponent },
  { path: 'orders/:id', component: OrderDetailComponent },
  { path: '**', redirectTo: '' } // Wildcard route for 404
];
```

### 8.2 Router Outlet and Navigation

```html
<!-- app.component.html -->
<nav>
  <a routerLink="/" routerLinkActive="active">Home</a>
  <a routerLink="/about" routerLinkActive="active">About</a>
  <a routerLink="/weather" routerLinkActive="active">Weather</a>
</nav>

<!-- Router outlet renders the matched component -->
<router-outlet></router-outlet>
```

### 8.3 Parameterized Routes

```typescript
// order-detail.component.ts
import { Component, OnInit, inject } from '@angular/core';
import { ActivatedRoute } from '@angular/router';

@Component({
  selector: 'app-order-detail',
  standalone: true,
  template: `
    <h2>Order Details</h2>
    <p>Order ID: {{ orderId }}</p>
  `
})
export class OrderDetailComponent implements OnInit {
  private route = inject(ActivatedRoute);
  orderId: string = '';

  ngOnInit() {
    // Get route parameter
    this.orderId = this.route.snapshot.paramMap.get('id') || '';

    // Or subscribe for changes
    this.route.paramMap.subscribe(params => {
      this.orderId = params.get('id') || '';
      this.loadOrderDetails(this.orderId);
    });
  }

  loadOrderDetails(id: string) {
    // Load order data
  }
}
```

### 8.4 Navigation in Code

```typescript
import { Router } from '@angular/router';

export class LoginComponent {
  private router = inject(Router);

  login() {
    // Authentication logic
    if (authenticated) {
      this.router.navigate(['/dashboard']);
    }
  }

  navigateWithParams() {
    this.router.navigate(['/orders', 123], {
      queryParams: { page: 1, filter: 'recent' }
    });
  }
}
```

### 8.5 Route Guards (Authorization)

```typescript
// auth.guard.ts
import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';

export const authGuard: CanActivateFn = (route, state) => {
  const authService = inject(AuthService);
  const router = inject(Router);

  if (authService.isLoggedIn()) {
    return true;
  }

  router.navigate(['/login']);
  return false;
};

// Use in routes
export const routes: Routes = [
  { path: 'dashboard', component: DashboardComponent, canActivate: [authGuard] }
];
```

---

## 9. Forms in Angular

### 9.1 Template-Driven Forms

```typescript
// contact-form.component.ts
import { Component } from '@angular/core';
import { FormsModule } from '@angular/forms';

@Component({
  selector: 'app-contact-form',
  standalone: true,
  imports: [FormsModule],
  template: `
    <form #contactForm="ngForm" (ngSubmit)="onSubmit(contactForm)">
      <div>
        <label>Name:</label>
        <input type="text" name="name" [(ngModel)]="contact.name" required />
      </div>
      <div>
        <label>Email:</label>
        <input type="email" name="email" [(ngModel)]="contact.email" required />
      </div>
      <div>
        <label>Message:</label>
        <textarea name="message" [(ngModel)]="contact.message" rows="4"></textarea>
      </div>
      <button type="submit" [disabled]="!contactForm.valid">Submit</button>
    </form>
  `
})
export class ContactFormComponent {
  contact = { name: '', email: '', message: '' };

  onSubmit(form: any) {
    console.log('Form submitted:', this.contact);
    // Send to API
  }
}
```

### 9.2 Reactive Forms

```typescript
// reactive-form.component.ts
import { Component } from '@angular/core';
import { FormBuilder, FormGroup, Validators, ReactiveFormsModule } from '@angular/forms';

@Component({
  selector: 'app-reactive-form',
  standalone: true,
  imports: [ReactiveFormsModule],
  template: `
    <form [formGroup]="orderForm" (ngSubmit)="onSubmit()">
      <div>
        <label>Order Number</label>
        <input formControlName="orderNumber" />
        <div *ngIf="orderForm.get('orderNumber')?.invalid && orderForm.get('orderNumber')?.touched">
          Order number is required
        </div>
      </div>
      <div>
        <label>Quantity</label>
        <input type="number" formControlName="quantity" />
        <div *ngIf="orderForm.get('quantity')?.hasError('min')">
          Quantity must be at least 1
        </div>
      </div>
      <button type="submit" [disabled]="orderForm.invalid">Submit Order</button>
    </form>
  `
})
export class ReactiveFormComponent {
  orderForm: FormGroup;

  constructor(private fb: FormBuilder) {
    this.orderForm = this.fb.group({
      orderNumber: ['', Validators.required],
      quantity: [1, [Validators.min(1), Validators.max(100)]]
    });
  }

  onSubmit() {
    if (this.orderForm.valid) {
      console.log(this.orderForm.value);
    }
  }
}
```

### 9.3 Form Validation Comparison

| Feature | Template-Driven | Reactive Forms |
| --- | --- | --- |
| **Setup** | Easier for simple forms | More code but more control |
| **Validation** | Directive-based | Function-based |
| **Testing** | More difficult | Easier to unit test |
| **Dynamic Forms** | Harder to implement | Built-in support |
| **Best For** | Simple forms | Complex, dynamic forms |

---

## 10. State Management with Signals

### 10.1 Understanding Signals

Signals are Angular's new reactive primitive for managing state, providing fine-grained reactivity.

```typescript
// counter.component.ts
import { Component, signal, computed, effect } from '@angular/core';

@Component({
  selector: 'app-counter',
  standalone: true,
  template: `
    <div>
      <p>Count: {{ count() }}</p>
      <p>Double Count: {{ doubleCount() }}</p>
      <button (click)="increment()">Increment</button>
      <button (click)="decrement()">Decrement</button>
    </div>
  `
})
export class CounterComponent {
  // Reactive state
  count = signal(0);

  // Computed values (similar to computed properties in .NET)
  doubleCount = computed(() => this.count() * 2);

  // Side effects
  private logEffect = effect(() => {
    console.log(`Count changed to: ${this.count()}`);
  });

  increment() {
    this.count.update(value => value + 1);
  }

  decrement() {
    this.count.update(value => value - 1);
  }
}
```

### 10.2 Signal-based State Service

```typescript
// app-state.service.ts
import { Injectable, signal, computed, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';

interface AppState {
  user: User | null;
  isLoading: boolean;
  error: string | null;
}

@Injectable({
  providedIn: 'root'
})
export class AppStateService {
  private http = inject(HttpClient);

  // Private state
  private userState = signal<User | null>(null);
  private loadingState = signal<boolean>(false);
  private errorState = signal<string | null>(null);

  // Public readonly signals
  readonly user = this.userState.asReadonly();
  readonly isLoading = this.loadingState.asReadonly();
  readonly error = this.errorState.asReadonly();

  // Computed state
  readonly isAuthenticated = computed(() => this.user() !== null);

  async loadUser(id: number) {
    this.loadingState.set(true);
    this.errorState.set(null);

    try {
      const user = await this.http.get<User>(`/api/users/${id}`).toPromise();
      this.userState.set(user);
    } catch (err) {
      this.errorState.set('Failed to load user');
    } finally {
      this.loadingState.set(false);
    }
  }

  logout() {
    this.userState.set(null);
    this.errorState.set(null);
  }
}
```

### 10.3 Using Signals in Components

```typescript
// user-profile.component.ts
import { Component, inject } from '@angular/core';
import { AppStateService } from '../../services/app-state.service';

@Component({
  selector: 'app-user-profile',
  standalone: true,
  template: `
    @if (state.isLoading()) {
      <div class="spinner">Loading...</div>
    }

    @if (state.error()) {
      <div class="error">{{ state.error() }}</div>
    }

    @if (state.isAuthenticated()) {
      <div class="profile">
        <h2>Welcome, {{ state.user()?.name }}</h2>
        <button (click)="state.logout()">Logout</button>
      </div>
    } @else {
      <button (click)="loadUser()">Load User</button>
    }
  `
})
export class UserProfileComponent {
  state = inject(AppStateService);

  loadUser() {
    this.state.loadUser(1);
  }
}
```

---

## 11. Angular Material and UI Components

### 11.1 Setting Up Angular Material

```bash
# Complete Angular Guide for .NET Core Developers — Setup to Deployment (Deepseek)
ng add @angular/material

# Complete Angular Guide for .NET Core Developers — Setup to Deployment (Deepseek)
# Complete Angular Guide for .NET Core Developers — Setup to Deployment (Deepseek)
# Complete Angular Guide for .NET Core Developers — Setup to Deployment (Deepseek)
```

### 11.2 Using Material Components

```typescript
// material.module.ts
import { NgModule } from '@angular/core';
import { MatTableModule } from '@angular/material/table';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatDialogModule } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatSnackBarModule } from '@angular/material/snack-bar';

@NgModule({
  exports: [
    MatTableModule,
    MatButtonModule,
    MatCardModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatSnackBarModule
  ]
})
export class MaterialModule { }
```

### 11.3 Building a Material UI Component

```typescript
// order-list.component.ts
import { Component, inject, signal, effect } from '@angular/core';
import { MatTableDataSource } from '@angular/material/table';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MaterialModule } from '../../material.module';
import { OrderService } from '../../services/order.service';

@Component({
  selector: 'app-order-list',
  standalone: true,
  imports: [MaterialModule],
  template: `
    <div class="order-list-container">
      <mat-card>
        <mat-card-header>
          <mat-card-title>Orders</mat-card-title>
        </mat-card-header>
        <mat-card-content>
          <table mat-table [dataSource]="dataSource" class="mat-elevation-z8">
            <!-- ID Column -->
            <ng-container matColumnDef="id">
              <th mat-header-cell *matHeaderCellDef>Order ID</th>
              <td mat-cell *matCellDef="let order">{{ order.id }}</td>
            </ng-container>

            <!-- Customer Column -->
            <ng-container matColumnDef="customer">
              <th mat-header-cell *matHeaderCellDef>Customer</th>
              <td mat-cell *matCellDef="let order">{{ order.customerName }}</td>
            </ng-container>

            <!-- Total Column -->
            <ng-container matColumnDef="total">
              <th mat-header-cell *matHeaderCellDef>Total</th>
              <td mat-cell *matCellDef="let order">{{ order.total | currency }}</td>
            </ng-container>

            <!-- Status Column -->
            <ng-container matColumnDef="status">
              <th mat-header-cell *matHeaderCellDef>Status</th>
              <td mat-cell *matCellDef="let order">
                <mat-chip [color]="getStatusColor(order.status)">
                  {{ order.status }}
                </mat-chip>
              </td>
            </ng-container>

            <!-- Actions Column -->
            <ng-container matColumnDef="actions">
              <th mat-header-cell *matHeaderCellDef>Actions</th>
              <td mat-cell *matCellDef="let order">
                <button mat-icon-button (click)="viewOrder(order.id)">
                  <mat-icon>visibility</mat-icon>
                </button>
                <button mat-icon-button color="warn" (click)="deleteOrder(order.id)">
                  <mat-icon>delete</mat-icon>
                </button>
              </td>
            </ng-container>

            <tr mat-header-row *matHeaderRowDef="displayedColumns"></tr>
            <tr mat-row *matRowDef="let row; columns: displayedColumns;"></tr>
          </table>
        </mat-card-content>
      </mat-card>
    </div>
  `,
  styles: [`
    .order-list-container {
      padding: 20px;
      max-width: 1200px;
      margin: 0 auto;
    }

    table {
      width: 100%;
    }

    .mat-mdc-chip {
      background-color: #007acc;
      color: white;
    }
  `]
})
export class OrderListComponent {
  private orderService = inject(OrderService);
  private snackBar = inject(MatSnackBar);

  displayedColumns = ['id', 'customer', 'total', 'status', 'actions'];
  dataSource = new MatTableDataSource<Order>();

  constructor() {
    this.loadOrders();
  }

  async loadOrders() {
    try {
      const orders = await this.orderService.getOrders().toPromise();
      this.dataSource.data = orders;
    } catch (error) {
      this.snackBar.open('Failed to load orders', 'Close', { duration: 3000 });
    }
  }

  getStatusColor(status: string): string {
    const colors: Record<string, string> = {
      'Pending': 'accent',
      'Completed': 'primary',
      'Cancelled': 'warn'
    };
    return colors[status] || 'accent';
  }

  viewOrder(id: number) {
    // Navigate to order details
  }

  async deleteOrder(id: number) {
    if (confirm('Are you sure you want to delete this order?')) {
      try {
        await this.orderService.deleteOrder(id).toPromise();
        this.snackBar.open('Order deleted', 'Close', { duration: 3000 });
        this.loadOrders();
      } catch (error) {
        this.snackBar.open('Failed to delete order', 'Close', { duration: 3000 });
      }
    }
  }
}
```

---

## 12. Testing Angular Applications

### 12.1 Unit Testing with Jasmine

```typescript
// weather.service.spec.ts
import { TestBed } from '@angular/core/testing';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { WeatherService } from './weather.service';

describe('WeatherService', () => {
  let service: WeatherService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule],
      providers: [WeatherService]
    });

    service = TestBed.inject(WeatherService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('should fetch weather forecasts', () => {
    const mockData = [
      { date: '2024-01-01', temperatureC: 25, summary: 'Sunny' }
    ];

    service.getWeatherForecasts().subscribe(data => {
      expect(data.length).toBe(1);
      expect(data[0].summary).toBe('Sunny');
    });

    const req = httpMock.expectOne('/api/weather');
    expect(req.request.method).toBe('GET');
    req.flush(mockData);
  });

  it('should handle errors', () => {
    service.getWeatherForecasts().subscribe({
      error: (error) => {
        expect(error).toBeDefined();
      }
    });

    const req = httpMock.expectOne('/api/weather');
    req.flush('Error occurred', { status: 500, statusText: 'Server Error' });
  });
});
```

### 12.2 Component Testing

```typescript
// weather.component.spec.ts
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { WeatherComponent } from './weather.component';
import { WeatherService } from '../../services/weather.service';
import { of } from 'rxjs';

describe('WeatherComponent', () => {
  let component: WeatherComponent;
  let fixture: ComponentFixture<WeatherComponent>;
  let weatherServiceSpy: jasmine.SpyObj<WeatherService>;

  beforeEach(async () => {
    const spy = jasmine.createSpyObj('WeatherService', ['getWeatherForecasts']);

    await TestBed.configureTestingModule({
      imports: [WeatherComponent],
      providers: [{ provide: WeatherService, useValue: spy }]
    }).compileComponents();

    fixture = TestBed.createComponent(WeatherComponent);
    component = fixture.componentInstance;
    weatherServiceSpy = TestBed.inject(WeatherService) as jasmine.SpyObj<WeatherService>;
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should load weather data on init', () => {
    const mockData = [{ date: '2024-01-01', temperatureC: 25, summary: 'Sunny' }];
    weatherServiceSpy.getWeatherForecasts.and.returnValue(of(mockData));

    fixture.detectChanges();

    expect(component.forecasts()).toEqual(mockData);
    expect(weatherServiceSpy.getWeatherForecasts).toHaveBeenCalled();
  });
});
```

---

## 13. Performance Optimization

### 13.1 Build Configuration Comparison

| Aspect | Development Build | Production Build |
| --- | --- | --- |
| **Command** | `ng build` or `ng serve` | `ng build --prod` |
| **Compilation** | JIT (Just-in-Time) | AOT (Ahead-of-Time) |
| **Source Maps** | Generated | Not generated |
| **Minification** | No | Yes |
| **Uglification** | No | Yes |
| **Tree Shaking** | No | Yes |
| **Bundle Size** | Large | Small |

### 13.2 AOT Compilation Advantages

| Advantage | Description | Impact |
| --- | --- | --- |
| **Faster Rendering** | Browser downloads pre-compiled app | Instant rendering |
| **Fewer Async Requests** | Inlines templates and styles | Eliminates separate AJAX requests |
| **Smaller Download** | No Angular compiler needed | Reduced payload size |
| **Early Error Detection** | Catches template binding errors | Earlier bug detection |
| **Better Security** | Templates compiled to JavaScript | No injection attacks |

### 13.3 Lazy Loading Routes

```typescript
// app.routes.ts
export const routes: Routes = [
  {
    path: 'admin',
    loadComponent: () => import('./admin/admin.component')
      .then(m => m.AdminComponent),
    canActivate: [authGuard]
  },
  {
    path: 'reports',
    loadChildren: () => import('./reports/routes')
      .then(m => m.REPORT_ROUTES)
  }
];
```

### 13.4 Deferred Loading with @defer

```html
<!-- @defer for lazy-loading sections -->
@defer {
  <heavy-component />
} @loading {
  <div class="spinner">Loading heavy component...</div>
} @placeholder {
  <div>Component will load when visible</div>
} @error {
  <div>Failed to load component</div>
}

<!-- Load on interaction -->
@defer (on interaction) {
  <comment-section />
} @placeholder {
  <button>Load Comments</button>
}
```

### 13.5 Change Detection Optimization

```typescript
import { ChangeDetectionStrategy, Component, signal } from '@angular/core';

@Component({
  selector: 'app-optimized',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div>{{ data() }}</div>
  `
})
export class OptimizedComponent {
  // OnPush triggers only when data changes
  data = signal('Initial value');
}
```

---

## 14. Deployment and Production

### 14.1 Building for Production

```bash
# Complete Angular Guide for .NET Core Developers — Setup to Deployment (Deepseek)
ng build --configuration production

# Complete Angular Guide for .NET Core Developers — Setup to Deployment (Deepseek)
ng build --configuration production --optimization=true

# Complete Angular Guide for .NET Core Developers — Setup to Deployment (Deepseek)
ng build --configuration production --stats-json
```

### 14.2 Deploying to Azure App Service with .NET API

```yaml
# Complete Angular Guide for .NET Core Developers — Setup to Deployment (Deepseek)
name: Deploy Angular App to Azure

on:
  push:
    branches: [ main ]

jobs:
  build-and-deploy:
    runs-on: ubuntu-latest

    steps:
    - uses: actions/checkout@v3

    - name: Setup Node.js
      uses: actions/setup-node@v3
      with:
        node-version: '20'

    - name: Install dependencies
      run: npm ci

    - name: Build Angular app
      run: npm run build -- --configuration production

    - name: Deploy to Azure Web App
      uses: azure/webapps-deploy@v2
      with:
        app-name: 'my-angular-app'
        package: ./dist
```

### 14.3 Deployment Options

| Option | Description | Best For |
| --- | --- | --- |
| **Azure Static Web Apps** | Integrated CI/CD with GitHub | Small to medium apps |
| **Azure App Service** | Full hosting with .NET backend | Enterprise applications |
| **Azure Storage Static Website** | Simple blob storage hosting | Static apps |
| **Containerized Deployment** | Docker container hosting | Microservices architecture |

---

## 15. Common Challenges and Solutions

### 15.1 CORS Issues

**Problem**: Angular app makes API calls that fail with CORS errors.

**Root Cause**: The .NET backend blocks cross-origin requests.

**Solution**:

```csharp
// Program.cs
builder.Services.AddCors(options =>
{
    options.AddPolicy("AllowAngularApp", policy =>
    {
        policy.WithOrigins("http://localhost:4200")
              .AllowAnyMethod()
              .AllowAnyHeader()
              .AllowCredentials();
    });
});

app.UseCors("AllowAngularApp");
```

Alternatively, use the Angular proxy configuration during development.

### 15.2 Version Compatibility Issues

**Problem**: Angular 20.x.x has compatibility issues with Visual Studio 2022 templates.

**Solution**: Create projects manually instead of using the combined template:

```bash
# Complete Angular Guide for .NET Core Developers — Setup to Deployment (Deepseek)
dotnet new webapi -n MyApi

# Complete Angular Guide for .NET Core Developers — Setup to Deployment (Deepseek)
ng new MyAngularApp

# Complete Angular Guide for .NET Core Developers — Setup to Deployment (Deepseek)
# Complete Angular Guide for .NET Core Developers — Setup to Deployment (Deepseek)
```

### 15.3 Cold Starts with SSR

**Problem**: Server-side rendering cold starts can be slow.

**Solution**:

```html
<!-- Use @defer for sections not needed immediately -->
@defer {
  <slow-component />
} @loading {
  <div>Loading...</div>
}
```

```typescript
// Configure SSR with hydration
bootstrapApplication(AppComponent, {
  providers: [
    provideClientHydration()
  ]
});
```

### 15.4 Bundle Size Optimization

| Strategy | Implementation | Impact |
| --- | --- | --- |
| **Lazy Loading** | Load routes on demand | Reduces initial load |
| **Tree Shaking** | Remove unused code | Smaller bundle size |
| **AOT Compilation** | Ahead-of-time compile | Faster startup |
| **Budget Monitoring** | Configure bundle budgets | Prevents bloat |
| **CDN for Assets** | Use CDN for static files | Faster global loading |

### 15.5 State Management Decisions

| Approach | Use Case | Pros | Cons |
| --- | --- | --- | --- |
| **Signals** | Simple state, component data | Fine-grained, reactive | New pattern |
| **Services** | Shared state, API calls | Simple, familiar | No reactivity |
| **NgRx** | Complex enterprise apps | Powerful, Redux pattern | Steep learning curve |
| **Other Libraries** | Specialized needs | Flexibility | Additional dependency |

---

## Appendices

### Appendix A: Angular CLI Commands

| Command | Description | Example |
| --- | --- | --- |
| `ng new` | Create new Angular app | `ng new my-app` |
| `ng serve` | Start dev server | `ng serve --open` |
| `ng generate` | Generate code | `ng generate component hero` |
| `ng build` | Build app | `ng build --configuration production` |
| `ng test` | Run unit tests | `ng test --watch=false` |
| `ng e2e` | Run end-to-end tests | `ng e2e` |
| `ng add` | Add library | `ng add @angular/material` |
| `ng update` | Update Angular | `ng update @angular/core` |
| `ng lint` | Lint code | `ng lint` |
| `ng analytics` | CLI analytics | `ng analytics off` |

### Appendix B: Essential Angular Libraries for .NET Developers

| Library | Purpose | .NET Analogy |
| --- | --- | --- |
| **@angular/material** | UI components | Blazor Component Library |
| **@angular/forms** | Form management | ASP.NET MVC Model Binding |
| **@angular/router** | Client-side routing | ASP.NET MVC Routing |
| **@angular/common/http** | HTTP client | HttpClient in .NET |
| **@angular/cdk** | Component Dev Kit | Class Libraries |
| **ngx-translate** | Localization | .NET Resource Files |
| **@ngrx/store** | State management | Application State |
| **chart.js** | Charts | Chart controls in .NET |

### Appendix C: Quick Start - Minimal Angular + .NET API

#### C.1 .NET Core API (Program.cs)

```csharp
var builder = WebApplication.CreateBuilder(args);

builder.Services.AddCors(options =>
{
    options.AddPolicy("AllowAngular", policy =>
    {
        policy.WithOrigins("http://localhost:4200")
              .AllowAnyMethod()
              .AllowAnyHeader();
    });
});

builder.Services.AddControllers();
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen();

var app = builder.Build();

if (app.Environment.IsDevelopment())
{
    app.UseSwagger();
    app.UseSwaggerUI();
}

app.UseCors("AllowAngular");
app.UseHttpsRedirection();
app.MapControllers();

app.Run();
```

#### C.2 Angular API Service

```typescript
@Injectable({ providedIn: 'root' })
export class ApiService {
  private http = inject(HttpClient);
  private baseUrl = 'https://localhost:5266/api';

  getData(): Observable<any> {
    return this.http.get(`${this.baseUrl}/weather`);
  }
}
```

---

## Conclusion

### Key Takeaways

| Area | Key Learning | .NET Parallel |
| --- | --- | --- |
| **Component Architecture** | Modular, reusable UI pieces | Razor Components |
| **Dependency Injection** | Built-in DI system | .NET Core DI |
| **Type Safety** | TypeScript strongly typed | C# type system |
| **State Management** | Signals for reactive state | Observable pattern |
| **HTTP Integration** | HttpClient with interceptors | HttpClient in .NET |
| **Routing** | Client-side routing | MVC Routing |
| **Testing** | Jasmine/Protractor | xUnit/NUnit |

### Best Practices Summary

- Use **Standalone Components** for modern Angular development
- Implement **Signals** for reactive state management
- Use **AOT Compilation** for production builds
- Implement **Lazy Loading** for large applications
- Follow **Angular Style Guide** for consistency
- Write **Unit Tests** for services and components
- Configure **CORS** properly for API integration
- Use **Proxy Configuration** for development
- Monitor **Bundle Size** with budgets
- Implement **Error Handling** with interceptors

---

*This guide provides everything you need to build production-ready Angular applications that seamlessly integrate with .NET Core backends.*

<!-- examples:start -->
## More examples & practice

The guide explains the Angular and ASP.NET Core pieces separately. These examples connect both sides: a Minimal API with a matching typed service and dev proxy, mapping .NET validation errors onto a reactive form, JWT login with guard and interceptor, a signal store with optimistic delete, serving the built Angular app from ASP.NET Core, and `@defer` triggers.

### Example 1 — One endpoint, both sides, and the dev proxy
An orders list needs a .NET endpoint, a typed Angular service and a proxy so `ng serve` can call the API without CORS problems. The URL is `/api/orders` everywhere, so the proxy does not need `pathRewrite`.
```csharp
// Program.cs (.NET 8)
var builder = WebApplication.CreateBuilder(args);
var app = builder.Build();

var orders = new List<Order>
{
    new(1, "Ann", 120.50m),
    new(2, "Bob", 75.00m)
};

var api = app.MapGroup("/api/orders");
api.MapGet("/", () => orders);
api.MapGet("/{id:int}", (int id) =>
    orders.FirstOrDefault(o => o.Id == id) is { } order ? Results.Ok(order) : Results.NotFound());

app.Run();

record Order(int Id, string Customer, decimal Amount);
```
`proxy.conf.json` in the Angular project root:
```json
{
  "/api": {
    "target": "http://localhost:5266",
    "secure": false,
    "changeOrigin": true
  }
}
```
```ts
// order.service.ts
export interface Order { id: number; customer: string; amount: number; }   // camelCase, like the JSON

@Injectable({ providedIn: 'root' })
export class OrderService {
  private http = inject(HttpClient);
  getAll()          { return this.http.get<Order[]>('/api/orders'); }
  getById(id: number) { return this.http.get<Order>(`/api/orders/${id}`); }
}
```
```bash
ng serve --proxy-config proxy.conf.json
```
```text
Browser:  GET http://localhost:4200/api/orders
Proxy  :  forwards to http://localhost:5266/api/orders
Response: [{"id":1,"customer":"Ann","amount":120.50},{"id":2,"customer":"Bob","amount":75.00}]
```
**Why it matters:** ASP.NET Core serializes to camelCase by default, so the TypeScript interface uses `customer`, not `Customer`.

> [!WARNING]
> The proxy sample in the guide uses `pathRewrite: { "^/api": "" }`. That removes `/api` before the request reaches .NET, so it only works if your controllers have no `/api` prefix. Keep the two sides consistent.

### Example 2 — Show server validation errors on the form fields
Client rules are only for convenience. The API validates again, and the Angular form should show what the API says. The .NET side returns `400` with a `ValidationProblem`, and the client puts each message on the matching control.
```csharp
// Program.cs
api.MapPost("/", (CreateOrder dto) =>
{
    var errors = new Dictionary<string, string[]>();
    if (string.IsNullOrWhiteSpace(dto.Customer))
        errors["customer"] = ["Customer is required."];
    if (dto.Amount <= 0)
        errors["amount"] = ["Amount must be greater than 0."];

    if (errors.Count > 0)
        return Results.ValidationProblem(errors);

    var order = new Order(orders.Count + 1, dto.Customer, dto.Amount);
    orders.Add(order);
    return Results.Created($"/api/orders/{order.Id}", order);
});

record CreateOrder(string Customer, decimal Amount);
```
```ts
// new-order.component.ts
@Component({
  selector: 'app-new-order',
  standalone: true,
  imports: [ReactiveFormsModule],
  template: `
    <form [formGroup]="form" (ngSubmit)="save()">
      <input formControlName="customer" placeholder="Customer">
      @if (form.controls.customer.errors?.['server']; as msg) { <small>{{ msg }}</small> }

      <input type="number" formControlName="amount">
      @if (form.controls.amount.errors?.['server']; as msg) { <small>{{ msg }}</small> }

      <button type="submit">Save</button>
    </form>
  `
})
export class NewOrderComponent {
  private http = inject(HttpClient);
  form = inject(FormBuilder).nonNullable.group({
    customer: [''],
    amount: [0]
  });

  save() {
    this.http.post<Order>('/api/orders', this.form.getRawValue()).subscribe({
      next: order => console.log('Created', order.id),
      error: (err: HttpErrorResponse) => {
        const errors = err.error?.errors as Record<string, string[]> | undefined;
        if (err.status !== 400 || !errors) return;

        for (const [field, messages] of Object.entries(errors)) {
          const key = field.charAt(0).toLowerCase() + field.slice(1);   // "Customer" -> "customer"
          this.form.get(key)?.setErrors({ server: messages[0] });
        }
      }
    });
  }
}
```
```json
{
  "type": "https://tools.ietf.org/html/rfc9110#section-15.5.1",
  "title": "One or more validation errors occurred.",
  "status": 400,
  "errors": {
    "customer": ["Customer is required."],
    "amount": ["Amount must be greater than 0."]
  }
}
```
**Why it matters:** the same rule set is enforced where it counts (the server), and users still see friendly messages next to the right field.

### Example 3 — JWT login: .NET issues the token, Angular sends it
The guide shows the interceptor and the guard but not the server side. This is a minimal, complete loop. The credentials check is hard-coded for the demo only. Use ASP.NET Core Identity or your user store in a real app.
```csharp
// Program.cs
using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Text;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.IdentityModel.Tokens;

var builder = WebApplication.CreateBuilder(args);
var keyBytes = Encoding.UTF8.GetBytes(builder.Configuration["Jwt:Key"]!);   // at least 32 characters, from user-secrets or Key Vault

builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(o => o.TokenValidationParameters = new TokenValidationParameters
    {
        ValidateIssuer = true,   ValidIssuer = "orders-api",
        ValidateAudience = true, ValidAudience = "orders-spa",
        ValidateIssuerSigningKey = true,
        IssuerSigningKey = new SymmetricSecurityKey(keyBytes)
    });
builder.Services.AddAuthorizationBuilder()
    .AddPolicy("AdminOnly", p => p.RequireRole("Admin"));

var app = builder.Build();
app.UseAuthentication();
app.UseAuthorization();

app.MapPost("/api/auth/login", (LoginRequest req) =>
{
    if (req.Email != "admin@example.com" || req.Password != "Demo-Password-1")   // demo only
        return Results.Unauthorized();

    var token = new JwtSecurityToken(
        issuer: "orders-api",
        audience: "orders-spa",
        claims: [new Claim(ClaimTypes.Name, req.Email), new Claim(ClaimTypes.Role, "Admin")],
        expires: DateTime.UtcNow.AddMinutes(30),
        signingCredentials: new SigningCredentials(new SymmetricSecurityKey(keyBytes), SecurityAlgorithms.HmacSha256));

    return Results.Ok(new { token = new JwtSecurityTokenHandler().WriteToken(token) });
});

app.MapDelete("/api/orders/{id:int}", (int id) => Results.NoContent())
   .RequireAuthorization("AdminOnly");

app.Run();
record LoginRequest(string Email, string Password);
```
```ts
// auth.service.ts
@Injectable({ providedIn: 'root' })
export class AuthService {
  private http = inject(HttpClient);
  private _token = signal<string | null>(sessionStorage.getItem('token'));

  readonly token = this._token.asReadonly();
  readonly isLoggedIn = computed(() => this._token() !== null);

  login(email: string, password: string) {
    return this.http.post<{ token: string }>('/api/auth/login', { email, password }).pipe(
      tap(res => { sessionStorage.setItem('token', res.token); this._token.set(res.token); })
    );
  }

  logout() { sessionStorage.removeItem('token'); this._token.set(null); }
}

// auth.interceptor.ts
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const token = inject(AuthService).token();
  return next(token ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }) : req);
};

// auth.guard.ts
export const authGuard: CanActivateFn = () =>
  inject(AuthService).isLoggedIn() ? true : inject(Router).createUrlTree(['/login']);
```
```text
POST /api/auth/login (wrong password)       -> 401
DELETE /api/orders/1 without token          -> 401 Unauthorized
DELETE /api/orders/1 with a User-role token -> 403 Forbidden
DELETE /api/orders/1 with an Admin token    -> 204 No Content
```
**Why it matters:** 401 means "who are you?" and 403 means "you are not allowed". The Angular guard only hides screens, while `RequireAuthorization` protects the data.

### Example 4 — A signal store with an optimistic delete
The guide's `AppStateService` uses `toPromise()`, which is deprecated. This store uses `firstValueFrom`, and removes the row immediately and restores it if the API fails.
```ts
// order.store.ts
import { Injectable, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class OrderStore {
  private http = inject(HttpClient);

  private _orders = signal<Order[]>([]);
  private _loading = signal(false);
  private _error = signal<string | null>(null);

  readonly orders = this._orders.asReadonly();
  readonly loading = this._loading.asReadonly();
  readonly error = this._error.asReadonly();
  readonly total = computed(() => this._orders().reduce((sum, o) => sum + o.amount, 0));

  async load() {
    this._loading.set(true);
    this._error.set(null);
    try {
      this._orders.set(await firstValueFrom(this.http.get<Order[]>('/api/orders')));
    } catch {
      this._error.set('Could not load orders.');
    } finally {
      this._loading.set(false);
    }
  }

  async remove(id: number) {
    const before = this._orders();
    this._orders.update(list => list.filter(o => o.id !== id));     // optimistic
    try {
      await firstValueFrom(this.http.delete<void>(`/api/orders/${id}`));
    } catch {
      this._orders.set(before);                                     // roll back
      this._error.set('Delete failed. The order was restored.');
    }
  }
}

// order-list.component.ts
@Component({
  selector: 'app-order-list',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (store.loading()) { <p>Loading...</p> }
    @if (store.error(); as msg) { <p class="error">{{ msg }}</p> }
    <ul>
      @for (o of store.orders(); track o.id) {
        <li>{{ o.customer }} - {{ o.amount | currency }}
          <button (click)="store.remove(o.id)">Delete</button></li>
      }
    </ul>
    <strong>Total: {{ store.total() | currency }}</strong>
  `,
  imports: [CurrencyPipe]
})
export class OrderListComponent implements OnInit {
  store = inject(OrderStore);
  ngOnInit() { this.store.load(); }
}
```
```text
Loaded:         Ann - $120.50, Bob - $75.00      Total: $195.50
Delete Ann OK:  Bob - $75.00                     Total: $75.00
Delete fails:   row returns, message "Delete failed. The order was restored."
```
**Why it matters:** `total` is a `computed`, so it always matches the list, with no manual recalculation.

### Example 5 — Host the built Angular app inside ASP.NET Core
For production you can serve the Angular files from the same .NET app, so there is no CORS and only one deployment. Deep links such as `/orders/5` must return `index.html`, or a browser refresh gives a 404.
```json
// angular.json (build options: write the output into the API's wwwroot)
"outputPath": {
  "base": "../MyApi/wwwroot",
  "browser": ""
}
```
```csharp
// Program.cs
var app = builder.Build();

app.UseDefaultFiles();     // serves index.html for "/"
app.UseStaticFiles();      // js, css, assets from wwwroot

app.MapGroup("/api/orders").MapGet("/", () => new[] { "demo" });

app.MapFallback("/api/{**path}", () => Results.NotFound());   // unknown API URLs stay 404
app.MapFallbackToFile("index.html");                          // everything else -> Angular router

app.Run();
```
```bash
ng build --configuration production
dotnet publish ../MyApi -c Release
```
```text
GET /                 -> index.html (Angular starts)
GET /orders/5         -> index.html (Angular router shows order 5, also after F5)
GET /api/orders       -> JSON from the API
GET /api/unknown      -> 404, not index.html
```
**Why it matters:** the specific `/api/{**path}` fallback wins over the general one, so a mistyped API URL is not answered with HTML.

### Example 6 — `@defer` triggers for heavy parts of a page
The guide lists `@defer`. This shows the common triggers: load when scrolled into view, prefetch when the browser is idle, or load only after a condition becomes true.
```html
<h2>Sales dashboard</h2>

@defer (on viewport; prefetch on idle) {
  <app-sales-chart [data]="sales()" />
} @placeholder (minimum 200ms) {
  <div class="chart-placeholder">Chart will appear here</div>
} @loading (after 100ms; minimum 500ms) {
  <div class="spinner">Loading chart...</div>
} @error {
  <p>The chart could not be loaded.</p>
}

<!-- load an admin-only panel only when the flag becomes true -->
@defer (when isAdmin()) {
  <app-audit-panel />
}
```
```text
Page opens            -> placeholder shown, chart code is prefetched when idle
User scrolls to it    -> chart code already downloaded, renders at once
Non-admin user        -> audit-panel code is never downloaded
```
**Why it matters:** the deferred component must be standalone and must not be used outside the `@defer` block in the same template, otherwise it stays in the main bundle. `on viewport` needs a `@placeholder` so there is an element to watch.

### Practice
1. The API returns `401` for every call after the token expires. Which Angular piece should react to this globally, and what should it do?
   **Answer:** An HTTP interceptor with `catchError`. On status 401 it calls `auth.logout()` and navigates to `/login`.
2. Why does a refresh on `/orders/5` give a 404 when Angular is hosted by ASP.NET Core, and how do you fix it?
   **Answer:** The server has no file or endpoint for `/orders/5`. Add `app.MapFallbackToFile("index.html");` so the Angular router handles the URL.
3. Write a `computed` signal named `overdueCount` that counts orders where `isOverdue` is true, from `orders = signal<Order[]>([])`.
   **Answer:** `overdueCount = computed(() => this.orders().filter(o => o.isOverdue).length);`
<!-- examples:end -->
