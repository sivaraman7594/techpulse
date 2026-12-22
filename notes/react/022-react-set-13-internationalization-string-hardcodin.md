<!-- part: Sets 10–16 — API, Data & Architecture Patterns -->
# React Interview Set 13 — i18n, Date Libraries, Web Workers & Config
> From your notes · React · updated 15 Mar 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> Four topics: i18n frameworks instead of hardcoded strings, date libraries instead of raw Date, Web Workers for heavy computation, and a validated config singleton. Keep text, time and settings out of component logic.

```mermaid
flowchart LR
    A["Component calls t(key)"] --> B["i18n library"]
    C["Language JSON files"] --> B
    D["User locale"] --> B
    B --> E["Translated text"]
    F["Heavy task"] --> G["Web Worker"]
    G --> H["Result via postMessage"]
```

### Key points
- **i18n keys** - components reference keys; each language is a JSON file.
- **Adding a language** - add a file, not a new codebase.
- **Intl / date libraries** - correct locale formatting and time zones; Intl is built in, date-fns and Day.js help with arithmetic.
- **Web Worker** - runs heavy work off the main thread so the UI stays responsive.
- **Config singleton** - read and validate env vars once at startup, fail fast if missing.
- **Vite env vars** - client variables need the VITE_ prefix and are public.

### Quick example
```tsx
import { useTranslation } from "react-i18next";

function Welcome({ userName }: { userName: string }) {
  const { t } = useTranslation();
  return <h1>{t("welcome", { name: userName })}</h1>;
}
// en.json: { "welcome": "Welcome back, {{name}}!" }
// Output: "Welcome back, Asha!" (or the translated text for the active language)
```

> [!TIP]
> Never put secrets in front-end env vars; anything bundled into client code is visible to users.
<!-- visual:end -->

Here are four more advanced comparisons focusing on **Internationalization, Date Handling, Performance Offloading, and Configuration Management**.

---

### **45. Internationalization: String Hardcoding vs. i18n Frameworks**

**Basic (Hardcoded Strings):**
You write English text directly in your JSX. When the marketing team asks for a Spanish version, you have to copy-paste the entire app and manually replace every string, resulting in two codebases to maintain.

**Advanced (i18n Libraries):**
You use a library like `react-i18next`. You write "keys" instead of text. The library swaps the language instantly based on user preference without changing component logic.

| Feature | Basic Implementation | Advanced Implementation |
| :--- | :--- | :--- |
| **Maintenance** | High (Duplicate codebases) | Low (Single codebase, JSON files) |
| **Scalability** | Poor (Add lang = rewrite app) | High (Add lang = add JSON file) |
| **Context** | Hard (Formatting dates/numbers manually) | Built-in (Auto formats for locale) |

**Simplification Code:**

```jsx
// --- BASIC: Hardcoded (Rigid) ---
const WelcomeMessage = ({ userName }) => {
  return <h1>Welcome back, {userName}!</h1>;
};
// To translate this, you have to refactor this component entirely.

// --- ADVANCED: i18n (Flexible) ---
import { useTranslation } from 'react-i18next';

const WelcomeMessage = ({ userName }) => {
  const { t } = useTranslation();

  // 'welcome_key' looks up the string in a JSON file
  // Example JSON: { "en": { "welcome_key": "Welcome back, {{name}}!" }, "es": { "welcome_key": "¡Bienvenido, {{name}}!" } }
  return <h1>{t('welcome_key', { name: userName })}</h1>;
};
```
**Why it simplifies:** You decouple content from code. Translators can work on JSON files without touching React code. You also get locale-aware formatting (dates, currency) for free.

---

### **46. Date Logic: Native Date vs. Abstraction Libraries**

**Basic (Native `Date` Object):**
You use `new Date()` and try to manipulate it manually (e.g., adding days, calculating "time ago"). Native Date APIs are inconsistent, buggy with timezones, and math is difficult.

**Advanced (Date Libraries - date-fns / Day.js):**
You use a lightweight library designed for date math and formatting. It handles edge cases (Daylight Savings, Leap Years) automatically.

| Feature | Basic Implementation | Advanced Implementation |
| :--- | :--- | :--- |
| **Math** | Manual milliseconds calculation | Semantic functions (`addDays`) |
| **Timezones** | Painful handling | Built-in support |
| **Chaining** | Verbose variable reassignment | Chainable syntax |

**Simplification Code:**

```jsx
// --- BASIC: Native Date (Complex) ---
const Deadline = () => {
  const deadline = new Date();
  // Add 7 days manually
  deadline.setDate(deadline.getDate() + 7);
  
  // Calculate time remaining
  const now = new Date();
  const diff = deadline - now;
  const daysLeft = Math.floor(diff / (1000 * 60 * 60 * 24)); // Magic numbers

  return <div>Expires in {daysLeft} days</div>;
};

// --- ADVANCED: date-fns (Semantic) ---
import { addDays, differenceInDays, format } from 'date-fns';

const Deadline = () => {
  const deadline = addDays(new Date(), 7);
  const daysLeft = differenceInDays(deadline, new Date());

  return (
    <div>
      {/* Also handles formatting cleanly */}
      Expires on {format(deadline, 'MMMM do, yyyy')} ({daysLeft} days left)
    </div>
  );
};
```
**Why it simplifies:** You write readable English (`addDays`, `isAfter`) instead of math formulas. It eliminates an entire class of bugs related to timezone offsets and edge cases.

---

### **47. Performance: Main Thread Blocking vs. Web Workers**

**Basic (Main Thread Execution):**
You need to filter a 50,000-row CSV file client-side. You run the loop in your component. The entire browser UI freezes (scroll, buttons) until the loop finishes because JavaScript is single-threaded.

**Advanced (Web Workers):**
You offload the heavy calculation to a separate background thread. The UI stays smooth and responsive, while the worker processes the data and sends the result back.

| Feature | Basic Implementation | Advanced Implementation |
| :--- | :--- | :--- |
| **Responsiveness** | UI Freezes (Lag) | UI Smooth (Responsive) |
| **Architecture** | Single Thread | Multi-threaded (Simulated) |
| **User Experience** | Frustrating | Professional |

**Simplification Code:**

```jsx
// --- BASIC: Blocking (Freeze UI) ---
const FilterList = ({ rows }) => {
  const [results, setResults] = useState([]);

  const handleFilter = () => {
    // This loop blocks the screen from repainting
    const filtered = rows.filter(row => row.isActive && row.value > 100);
    setResults(filtered);
  };

  return <button onClick={handleFilter}>Filter</button>;
};

// --- ADVANCED: Web Worker (Background) ---
// worker.js
self.onmessage = (e) => {
  const rows = e.data;
  const filtered = rows.filter(row => row.isActive && row.value > 100);
  self.postMessage(filtered);
};

// FilterList.jsx
const FilterList = ({ rows }) => {
  const [results, setResults] = useState([]);

  const handleFilter = () => {
    const worker = new Worker(new URL('./worker.js', import.meta.url));
    
    worker.postMessage(rows);

    worker.onmessage = (e) => {
      setResults(e.data);
      worker.terminate(); // Clean up
    };
  };

  return <button onClick={handleFilter}>Filter</button>;
};
```
**Why it simplifies:** You overcome the limitations of JavaScript's single-threaded nature without complex backend changes. You utilize the user's device CPU cores efficiently.

---

### **48. Configuration: Scattered Env Vars vs. Validated Config Singleton**

**Basic (Direct Process Env):**
You call `process.env.API_URL` in 50 different files. If the variable name changes, or if someone forgets to set it in production, the app crashes mysteriously or defaults to undefined.

**Advanced (Config Singleton/Schema):**
You read all environment variables in one file at startup, validate them, and export a clean, typed config object.

| Feature | Basic Implementation | Advanced Implementation |
| :--- | :--- | :--- |
| **Safety** | Runtime crashes possible | Startup validation (Fail fast) |
| **Reusability** | Typing strings manually | Autocomplete for config |
| **Defaults** | `|| 'default'` scattered everywhere | Centralized defaults |

**Simplification Code:**

```jsx
// --- BASIC: Scattered (Unsafe) ---
// api.js
fetch(process.env.REACT_APP_API_URL + '/users');

// auth.js
fetch(process.env.REACT_APP_API_URL + '/auth');

// Problem: If REACT_APP_API_URL is missing, both fail silently or crash.


// --- ADVANCED: Config Singleton (Safe) ---
// config/index.ts
import { z } from 'zod';

// Define schema
const configSchema = z.object({
  apiUrl: z.string().url(),
  apiKey: z.string().min(1),
});

// Parse and validate ONCE on startup
const config = configSchema.parse({
  apiUrl: process.env.REACT_APP_API_URL || 'http://localhost:3000',
  apiKey: process.env.REACT_APP_API_KEY,
});

export default config;

// Usage in components
import config from './config';

fetch(config.apiUrl + '/users');
// Benefits: Autocomplete works, validated URL format, safe fallbacks.
```
**Why it simplifies:** You catch missing configuration errors immediately when the app starts, rather than deep inside a user flow. You also get IntelliSense/Autocomplete for your configuration variables.

<!-- examples:start -->
## More examples & practice

These examples add full i18next setup with plurals and a language switch, the date-only string trap with Intl and date-fns, a typed Web Worker hook, and a validated config for Vite.

### Example 1 — i18next setup with plurals and a language switcher
The note shows `t()` but not how the library is initialized or how plurals work. Plural rules differ per language, so they belong in the translation files.
```ts
// i18n.ts
import i18n from "i18next";
import { initReactI18next } from "react-i18next";

const resources = {
  en: { translation: {
    welcome: "Welcome back, {{name}}!",
    items_one: "{{count}} item in your cart",
    items_other: "{{count}} items in your cart",
  } },
  es: { translation: {
    welcome: "¡Bienvenido, {{name}}!",
    items_one: "{{count}} artículo en tu carrito",
    items_other: "{{count}} artículos en tu carrito",
  } },
} as const;

i18n.use(initReactI18next).init({
  resources,
  lng: "en",
  fallbackLng: "en",
  interpolation: { escapeValue: false },   // React already escapes
});

export default i18n;
```
```tsx
// Cart.tsx
import { useTranslation } from "react-i18next";
import "./i18n";

export function Cart({ name, count }: { name: string; count: number }) {
  const { t, i18n } = useTranslation();
  return (
    <>
      <h1>{t("welcome", { name })}</h1>
      <p>{t("items", { count })}</p>
      <p>{new Intl.NumberFormat(i18n.language, { style: "currency", currency: "EUR" }).format(1234.5)}</p>
      <button onClick={() => i18n.changeLanguage("es")}>Español</button>
    </>
  );
}
```
```text
English, count = 1 : "1 item in your cart"
English, count = 3 : "3 items in your cart"
Spanish, count = 3 : "3 artículos en tu carrito"   price: "1234,50 €"
```
**Why it matters:** "1 items" bugs disappear, and adding French means adding one more resource block.

### Example 2 — The date-only string trap, and the clean fixes
A date without a time looks harmless, but `new Date("2025-03-01")` is parsed as UTC midnight. Displayed in a western time zone, it shows the previous day.
```ts
import { parseISO, format, formatDistanceToNow, addDays } from "date-fns";

// The trap
const d = new Date("2025-03-01");                        // 2025-03-01T00:00:00Z
d.toLocaleDateString("en-US", { timeZone: "America/Los_Angeles" });
// "2/28/2025"  <- one day early for the user in Los Angeles

// Fix 1: date-fns parseISO treats a date-only string as a LOCAL date
const local = parseISO("2025-03-01");
format(local, "MMMM do, yyyy");                          // "March 1st, 2025"

// Fix 2: no library, use Intl for display
new Intl.DateTimeFormat("en-GB", { dateStyle: "long" }).format(local);   // "1 March 2025"
new Intl.RelativeTimeFormat("en", { numeric: "auto" }).format(-1, "day"); // "yesterday"

// Date math without magic numbers
const due = addDays(local, 30);
formatDistanceToNow(due, { addSuffix: true });           // e.g. "in 30 days"
```
> [!TIP]
> Store and send timestamps as ISO strings with a time zone (`2025-03-01T09:30:00Z`). Use date-only strings only for real calendar dates such as birthdays, and parse them as local dates.

**Why it matters:** it removes the classic "the date is off by one day" bug without any manual millisecond math.

### Example 3 — A typed Web Worker hook with stale-result protection
The note creates a new worker on every click. A hook that keeps one worker, tags each request, and ignores old answers is safer when the user clicks quickly.
```ts
// filter.worker.ts
export interface Row { id: number; isActive: boolean; value: number }
export interface Request { requestId: number; rows: Row[]; min: number }
export interface Response { requestId: number; result: Row[] }

self.onmessage = (e: MessageEvent<Request>) => {
  const { requestId, rows, min } = e.data;
  const result = rows.filter(r => r.isActive && r.value > min);
  self.postMessage({ requestId, result } satisfies Response);
};
```
```tsx
// useRowFilter.ts
import { useCallback, useEffect, useRef, useState } from "react";
import type { Row, Request, Response } from "./filter.worker";

export function useRowFilter(rows: Row[]) {
  const workerRef = useRef<Worker | null>(null);
  const latest = useRef(0);
  const [result, setResult] = useState<Row[]>([]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const worker = new Worker(new URL("./filter.worker.ts", import.meta.url), { type: "module" });
    worker.onmessage = (e: MessageEvent<Response>) => {
      if (e.data.requestId !== latest.current) return;   // an older request, ignore
      setResult(e.data.result);
      setBusy(false);
    };
    workerRef.current = worker;
    return () => worker.terminate();                      // stop the thread on unmount
  }, []);

  const run = useCallback((min: number) => {
    setBusy(true);
    const requestId = ++latest.current;
    workerRef.current?.postMessage({ requestId, rows, min } satisfies Request);
  }, [rows]);

  return { result, busy, run };
}
```
```text
click(100) then click(500) quickly
-> worker answers request 1 (ignored), then request 2 (shown)
```
> [!WARNING]
> `postMessage` copies the data (structured clone). For very large arrays this copy can cost as much as the work itself. Send typed arrays as transferable objects, or move the data once and query it inside the worker.

**Why it matters:** the UI thread stays free, and fast clicks cannot show an outdated result.

### Example 4 — A validated config for a Vite app
The note uses `process.env.REACT_APP_...`, which belongs to Create React App. In Vite, variables must start with `VITE_`, are read from `import.meta.env`, and are public in the browser bundle.
```ts
// src/config.ts
import { z } from "zod";

const EnvSchema = z.object({
  VITE_API_URL: z.string().url(),
  VITE_ENABLE_MOCKS: z.enum(["true", "false"]).default("false"),
  VITE_SENTRY_DSN: z.string().optional(),
});

const parsed = EnvSchema.safeParse(import.meta.env);   // extra keys (MODE, DEV...) are ignored

if (!parsed.success) {
  // Fail fast at startup, with a clear message
  throw new Error("Invalid environment: " + JSON.stringify(parsed.error.flatten().fieldErrors));
}

export const config = {
  apiUrl: parsed.data.VITE_API_URL,
  enableMocks: parsed.data.VITE_ENABLE_MOCKS === "true",
  sentryDsn: parsed.data.VITE_SENTRY_DSN,
} as const;

// api.ts
// import { config } from "./config";
// fetch(`${config.apiUrl}/users`);
```
```text
.env missing VITE_API_URL
-> Error: Invalid environment: {"VITE_API_URL":["Required"]}
```
> [!WARNING]
> Everything with the `VITE_` prefix is visible to anyone who opens the browser dev tools. Never put secrets or private API keys in these variables.

**Why it matters:** a missing variable fails on the first page load, not deep inside a user's checkout.

### Practice
1. English has no special plural form for zero. How do you show "No messages" when the count is 0, and "1 message" / "5 messages" otherwise?
   **Answer:** add three keys: `"noMessages": "No messages"`, `"messages_one": "{{count}} message"`, `"messages_other": "{{count}} messages"`, then use `count === 0 ? t("noMessages") : t("messages", { count })`.
2. Calculate the whole days between `2025-03-01` and `2025-03-31` with date-fns, using local dates.
   **Answer:** `differenceInCalendarDays(parseISO("2025-03-31"), parseISO("2025-03-01"))` gives `30`.
<!-- examples:end -->
