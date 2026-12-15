# Angular Living Book — extra rules (read AUTHORING.md first, it still applies)

Files: `C:\Users\Dev\TechPulse\site\book\angular\chapters\NN-name.js` (names fixed in `site\book\angular\index.html`).
Book settings: `site\book\angular\book.config.js` (parts 1–20; tab labels arch → "Live diagram", options → "Approaches",
cost → "Budget"). Good structural models: the React chapters in `site\book\react\chapters\` (same engine, same
schema) — match their depth, but write Angular content from scratch.

The reader asked for: **deep architecture explanations, samples, and the different approaches** for each topic.
So every chapter must:
- explain *how it works inside* (what Angular actually does at runtime / compile time), not just the API;
- show real samples (Read code blocks, runnable Try it, Build steps);
- compare the approaches (Options tab = "Approaches": a table of the realistic ways to do it, with when to use /
  avoid, plus a decision tree), and say which is the recommended modern default and why.

## Content standard
- Current Angular (Dec 2026): **Angular 22.x** (the playground runs 22.3.0). Baseline = modern Angular:
  standalone components (default; `standalone: true` no longer needed), signals (`signal`, `computed`, `effect`,
  `linkedSignal`, `resource`, `httpResource`, `rxResource`), signal-based `input()` / `output()` / `model()` /
  `viewChild()` queries, built-in control flow (`@if`, `@for` with `track`, `@switch`, `@let`, `@defer`), `inject()`,
  functional guards/resolvers/interceptors, `provideHttpClient`, zoneless change detection (default for new apps since
  v21), application builder (esbuild + Vite dev server), SSR with `@angular/ssr`, incremental hydration, Vitest as
  default unit-test runner for new projects (v21+), Signal Forms (`@angular/forms/signals`, newer — state its
  stability status carefully). NgModules, `*ngIf`/`*ngFor`, zone.js, constructor injection, class-based guards,
  `@angular/animations`, Karma → "legacy you will meet" with the migration path.
- **Accuracy:** the real Angular 22.3 source is in `site\book\angular\vendor\*.mjs` — grep it to confirm an API
  name/export exists before you teach it (e.g. `Select-String ...\vendor\core__fesm2022__core.mjs -Pattern 'linkedSignal'`).
  Version-specific claims you are not sure of (what landed exactly in v21 vs v22, stability labels, dates) → hedge
  ("in recent versions", "check angular.dev/roadmap") rather than invent. Links to angular.dev / official docs.
- Practical and logical: why → mental model → how it works inside → code → approaches → pitfalls. Plain English,
  real-life analogies. Generic examples only (shop, dealer portal, dashboard, todo, chat, bookings). **No real
  company/person names, no internal names, no IPs/IDs.**
- Libraries to be accurate on: NgRx (Store, Effects, Entity, SignalStore `@ngrx/signals`), NGXS, Elf, TanStack Query
  for Angular, Angular Material/CDK, PrimeNG, Taiga UI, Spartan, NG-ZORRO, Tailwind, Transloco, ngx-translate,
  Nx, Native Federation / Module Federation, Analog, Playwright, Cypress, Jest, Vitest, Storybook, ESLint
  (angular-eslint). If unsure of an exact signature, describe it instead of inventing one.

## Live diagram (`arch`) for Angular
Same diagram schema and simulator as the other books. Model **flows of events, signals, change detection, DI
lookups, HTTP and navigation**, e.g.:
- click (source) → event listener → signal.set → reactive graph (computed nodes, `fanout`) → mark views dirty →
  change detection (scheduler, `queue: true`) → template update → DOM paint;
- component → service → HttpClient → interceptor chain → API (`kind: 'ext'`, `sync: true`), `retries` on the
  interceptor, `fail` link to an error handler node (`kind: 'dlq'`), scenarios: API down, slow API, 10× users;
- router: URL change → guards → resolvers → lazy chunk load → component activate → render;
- DI: inject() → element injector → parent element injectors → environment injector → root → platform → NullInjector
  (fail → `dlq` "NG0201 No provider");
- SSR: browser → server render → HTML stream → hydration → event replay.
Labels default to started / completed / waiting / retries / errors / dropped; override per diagram with `labels`.

## Try it (`playground`) — required: 2–4 per chapter (reference catalogs may skip it)
The playground runs **real Angular 22.3 (JIT compiler, zoneless)** offline in a sandboxed frame. Code is
TypeScript with normal imports:
```js
playground: [{ title: 'Counter with signals', desc: 'HTML', try: ['Change X…', 'Add Y…'], code: `import { Component, signal, computed } from '@angular/core';

@Component({
  selector: 'app-root',
  template: \`
    <button (click)="count.update(c => c + 1)">Clicked {{ count() }} times</button>
    @if (count() > 3) { <p>Double: {{ double() }}</p> }
  \`,
})
export class App {
  count = signal(0);
  double = computed(() => this.count() * 2);
}` }]
```
Rules (the validator **really runs** every snippet and fails on compile or runtime errors):
- Must define a component **class `App`** with **`selector: 'app-root'`**. Do **not** call `bootstrapApplication` —
  the runner does it (with `provideZonelessChangeDetection()`). Extra providers: declare
  `const appProviders = [ ... ];` at top level (e.g. `provideRouter(routes)`, `provideHttpClient()`).
- Available packages: `@angular/core` (+ `/rxjs-interop`), `@angular/common` (+ `/http`, `/http/testing`, `/testing`),
  `@angular/forms` (+ `/signals`), `@angular/router`, `@angular/platform-browser`, `rxjs`, `rxjs/operators`.
  Nothing else (no Material, no NgRx, no animations package) — show those in Read/Build code instead.
- Use `inject()` — **constructor parameter injection does not work** in the playground (no type metadata in JIT).
  Signal `input()/output()/model()/viewChild()` etc. work. `@Input()` decorators also work.
- Templates must be inline (`template:`), styles inline (`styles:`). No `templateUrl`/`styleUrl`.
- Router: add `provideLocationMocks()` from `@angular/common/testing` to `appProviders` (the frame has no real URL).
- Zoneless: UI updates come from signals, template events, `async` pipe, `markForCheck`. A plain field changed inside
  `setTimeout` will NOT refresh the view — that is a good teaching point; use signals.
- No network. Simulate APIs with a service returning `of(data).pipe(delay(800))` or a Promise + setTimeout, or use
  `provideHttpClient()` + `provideHttpClientTesting()` and `HttpTestingController` to answer requests.
- `console.log` appears in the Console panel — use it to show lifecycle order, effect runs, CD counts.
- Keep each snippet under ~70 lines. Inside the chapter file the code is a JS template literal: escape every backtick
  as \` and never write `${` (write `$` + `{` via string concat, or avoid). Angular templates use `{{ }}`, which is fine.
- Babel strips types (no type checking), so type errors won't show — keep the code type-correct anyway.

## Budget (`cost`)
Use it for **performance budgets** (`measure` mode: initial bundle KB → download/parse ms on 4G/3G, lazy chunks,
CD cycles × component count, SSR TTFB) or **hosting cost** (money mode: Azure Static Web Apps, App Service for SSR,
Firebase Hosting, Vercel, Netlify, CDN egress). Prices approximate, editable.

## Build
Use `shell` (ng / npm commands — `ng new`, `ng generate`, `ng add`, `ng update`, `ng build`), `code` (files:
component .ts, app.config.ts, app.routes.ts), `config` (angular.json, tsconfig, eslint), `test`, `steps`.
Build steps should produce a working mini-project for the chapter topic with Angular CLI.

## Chapter ids (use these for `related`, `see`, `info.see` links)
01 ng-big-picture, ng-workspace-cli, ng-typescript · 02 components, templates, control-flow, projection-lifecycle ·
03 signals, signal-components, resource · 04 rxjs, rxjs-interop · 05 change-detection, compiler-ivy ·
06 di, di-advanced · 07 directives, pipes · 08 state-services, state-libraries · 09 http-client, data-patterns ·
10 routing, routing-advanced · 11 forms-approaches, reactive-forms, signal-forms · 12 styling, ui-libraries, animations ·
13 performance, defer-lazy · 14 rendering-approaches, hydration · 15 unit-testing, e2e-testing ·
16 security, accessibility, i18n · 17 app-architecture, monorepo-microfrontends, migration ·
18 build-tooling, deploy-hosting · 19 case-portal, case-legacy-migration ·
20 ref-api, ref-template-cli, ref-libraries, ref-errors, ref-rxjs

## Check your work
A local server is already running on port 8790 (do not stop it; if it is down, start it from `C:\Users\Dev\TechPulse`
with the venv Python: `-m http.server 8790 --bind 127.0.0.1`). Use your **own** `--user-data-dir` (other writers
run in parallel) and always run it through a job with a timeout:
```powershell
$edge = "${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe"
$j = Start-Job { param($e,$u) & $e --headless --disable-gpu --disable-features=IsolateSandboxedIframes --disable-site-isolation-trials `
  --user-data-dir="$env:TEMP\edge-<yourname>" --virtual-time-budget=300000 --dump-dom $u 2>&1 | Out-String } `
  -ArgumentList $edge, 'http://127.0.0.1:8790/book-tools/validate.html?book=angular&only=01-foundations'
if (Wait-Job $j -Timeout 240) { [regex]::Match((Receive-Job $j), '(?s)<pre id="out">(.*?)</pre>').Groups[1].Value } else { 'TIMEOUT'; Stop-Job $j }
```
`--disable-features=IsolateSandboxedIframes` is required (otherwise headless never delivers messages to the preview
frame). Each `play` line shows the text the example rendered — read it to confirm the example does what you claim.
Fix until there are 0 `ERR` lines. Warnings on intentional failures in scenarios are fine.
