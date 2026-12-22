<!-- part: Sets 23–30 — UI Infrastructure, Browser APIs & PWA -->
# React Interview Set 30 — Multi-Step Forms, CSV/PDF Export, WYSIWYG & Push
> From your notes · React · updated 15 Mar 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> Five topics: multi-step forms, CSV/PDF export, rich text editors, deep linking with modal routing, and push notifications. Keep wizard state in one place and let the URL drive modals.

```mermaid
stateDiagram-v2
    [*] --> Step1
    Step1 --> Step2: next if valid
    Step2 --> Step1: back
    Step2 --> Step3: next if valid
    Step3 --> Step2: back
    Step3 --> Submitted: submit
    Submitted --> [*]
```

### Key points
- **Wizard:** hold all step data in a parent (state, reducer or context) and validate per step.
- **Persist drafts** so a refresh does not lose progress.
- **CSV export:** build a string, create a `Blob`, and download via an object URL; escape quotes and commas.
- **PDF export:** use a library; heavy ones should be lazy loaded.
- **Rich text:** use an established editor (Tiptap, Lexical, Slate) and sanitize saved HTML.
- **Modal routing:** put the modal in the URL so it can be shared and the back button closes it.
- **Push notifications** need a service worker, user permission and a server that sends the push.

### Quick example
```tsx
function downloadCsv(rows) {
  const csv = rows.map((r) => r.map((c) => `"${String(c).replaceAll('"', '""')}"`).join(",")).join("\n");
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
  const a = Object.assign(document.createElement("a"), { href: url, download: "data.csv" });
  a.click();
  URL.revokeObjectURL(url); // file data.csv is saved
}
```

> [!TIP]
> Ask for notification permission after a user action, not on page load; browsers may block unsolicited prompts.
<!-- visual:end -->

Here are five more topics comparing **Basic**, **Moderate**, and **Advanced** implementations, focusing on **Complex UI Patterns, Data Exporting, and Browser Integration**.

---

### **56. Multi-Step Forms (Wizards)**

**Scenario:** A long registration process split into "User Details", "Preferences", and "Review" steps.

| Level | Approach | Characteristics |
| :--- | :--- | :--- |
| **Basic** | **Switch/Case Render** | Using a `step` state variable and a giant `switch` statement inside one massive component. Hard to maintain and test. |
| **Moderate** | **Lifting State Up** | Breaking steps into separate components, but storing the master form state in the parent `Wizard` component. |
| **Advanced** | **State Machine (XState)** | Managing the flow as a formal state machine. Handles complex transitions (Next, Back, Skip, branching paths) and validation logic visually and robustly. |

**Code Evolution:**

```jsx
// --- BASIC: Monolithic Switch (Messy) ---
const Wizard = () => {
  const [step, setStep] = useState(1);
  const [data, setData] = useState({});

  const renderStep = () => {
    switch (step) {
      case 1: return <Step1 data={data} />;
      case 2: return <Step2 data={data} />;
      case 3: return <Step3 data={data} />;
      default: return null;
    }
  };

  return (
    <div>
      {renderStep()}
      <button onClick={() => setStep(s => s + 1)}>Next</button>
    </div>
  );
};

// --- MODERATE: Component Composition (Cleaner) ---
const Wizard = () => {
  const [data, setData] = useState({});
  const [step, setStep] = useState(0);

  // Array of components
  const steps = [Step1, Step2, Step3];
  const StepComponent = steps[step];

  const next = () => setStep(s => Math.min(s + 1, steps.length - 1));
  const prev = () => setStep(s => Math.max(s - 1, 0));

  return (
    <div>
      {/* Pass state and controls to each step */}
      <StepComponent data={data} setData={setData} />
      <div className="controls">
        {step > 0 && <button onClick={prev}>Back</button>}
        {step < steps.length - 1 && <button onClick={next}>Next</button>}
      </div>
    </div>
  );
};

// --- ADVANCED: State Machine (Robust) ---
import { useMachine } from '@xstate/react';
import wizardMachine from './wizardMachine'; // Defined externally

const Wizard = () => {
  const [state, send] = useMachine(wizardMachine);

  return (
    <div>
      {/* State node determines rendering */}
      {state.matches('details') && <Step1 onSubmit={() => send('NEXT')} />}
      {state.matches('preferences') && <Step2 onBack={() => send('BACK')} onSubmit={() => send('NEXT')} />}
      
      {/* Logic like 'canProceed' is handled by the machine */}
      <button disabled={!state.can('NEXT')} onClick={() => send('NEXT')}>
        Next
      </button>
    </div>
  );
};
```

---

### **57. Client-Side Data Exporting (CSV/PDF)**

**Scenario:** Allowing a user to download a report of their data (e.g., a list of transactions).

| Level | Approach | Characteristics |
| :--- | :--- | :--- |
| **Basic** | **Server-Side Link** | Opening a new tab `<a href="/api/export/csv">`. Requires a server roundtrip and file storage. |
| **Moderate** | **Client-Side CSV Blob** | Formatting data into a CSV string manually, creating a Blob, and triggering a download. Fast, no server load. |
| **Advanced** | **PDF Generation (jsPDF)** | Generating a styled PDF on the client-side with tables, logos, and custom fonts entirely in the browser. |

**Code Evolution:**

```jsx
// --- BASIC: Server Link (Dependent on Backend) ---
<a href="/api/reports/transactions.csv" target="_blank">
  Download CSV
</a>

// --- MODERATE: CSV Blob (Independent) ---
const exportCSV = (data) => {
  // 1. Manual formatting
  const headers = "Date,Amount,Description\n";
  const rows = data.map(r => `${r.date},${r.amount},${r.desc}`).join("\n");
  const csvContent = headers + rows;

  // 2. Create Blob
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);

  // 3. Trigger Download
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', 'transactions.csv');
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
};

// --- ADVANCED: PDF Generation (Professional) ---
import { jsPDF } from 'jspdf';
import 'jspdf-autotable'; // Plugin for tables

const exportPDF = (data) => {
  const doc = new jsPDF();
  
  // Add Logo
  doc.addImage(logoImg, 'PNG', 10, 10, 30, 10);
  
  // Add Title
  doc.setFontSize(18);
  doc.text("Transaction Report", 14, 30);

  // Add Table
  doc.autoTable({
    startY: 35,
    head: [['Date', 'Amount', 'Status']],
    body: data.map(r => [r.date, r.amount, r.status]),
    theme: 'striped', // Styling
  });

  doc.save('report.pdf');
};
```

---

### **58. Rich Text Editors (WYSIWYG)**

**Scenario:** A content management system where users write articles with bold text, links, and lists.

| Level | Approach | Characteristics |
| :--- | :--- | :--- |
| **Basic** | **Textarea** | Plain text only. No formatting allowed. |
| **Moderate** | **ContentEditable + execCommand** | Using the native browser editable API. Fast to implement but inconsistent across browsers (Chrome vs Safari), and hard to sanitize HTML output. |
| **Advanced** | **Document Model (Slate/TipTap)** | Using a library that treats content as a JSON object tree, not HTML. Allows for complex nodes (like embedded tweets or code blocks) and total control over output. |

**Code Evolution:**

```jsx
// --- BASIC: Plain Text ---
<textarea value={content} onChange={e => setContent(e.target.value)} />

// --- MODERATE: ContentEditable (Simple but Risky) ---
const Editor = () => {
  const editorRef = useRef();

  const handleBold = () => {
    document.execCommand('bold'); // Browser API
  };

  const getHTML = () => {
    return editorRef.current.innerHTML; // Messy HTML output
  };

  return (
    <div>
      <button onClick={handleBold}>B</button>
      <div 
        ref={editorRef} 
        contentEditable 
        className="border p-2"
      />
    </div>
  );
};

// --- ADVANCED: Slate.js (Structured) ---
import { createEditor } from 'slate';
import { Slate, Editable, withReact } from 'slate-react';

const Editor = () => {
  const [editor] = useState(() => withReact(createEditor()));
  
  // Value is a JSON object, not HTML strings
  const [value, setValue] = useState([
    { type: 'paragraph', children: [{ text: 'A line of text' }] }
  ]);

  return (
    <Slate editor={editor} value={value} onChange={setValue}>
      <Editable />
    </Slate>
  );
};
// Allows you to render custom React components for specific block types.
```

---

### **59. Deep Linking & Modal Routing**

**Scenario:** Opening a modal over a list. If the user refreshes or shares the link, the modal should open automatically. If they close it, they return to the list.

| Level | Approach | Characteristics |
| :--- | :--- | :--- |
| **Basic** | **State Boolean** | `<Modal open={isOpen} />`. The URL doesn't change. Refreshing the page loses the modal. No deep linking. |
| **Moderate** | **Query Param** | Using `?modal=details`. Easy to parse, but the URL looks "ugly" and isn't semantic. |
| **Advanced** | **Parallel Routes (Next.js) / Overlay Pattern** | Using a dedicated route path (e.g., `/list/:itemId`) rendered *inside* a layout wrapper that displays the list *and* the modal. |

**Code Evolution:**

```jsx
// --- BASIC: State Boolean (Lost on Refresh) ---
const List = () => {
  const [showModal, setShowModal] = useState(false);
  return (
    <div>
      {showModal && <Modal onClose={() => setShowModal(false)} />}
      <button onClick={() => setShowModal(true)}>Open</button>
    </div>
  );
};

// --- MODERATE: Query Param (Sharable) ---
const List = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const isModalOpen = searchParams.get('modal') === 'true';

  return (
    <div>
      {isModalOpen && <Modal onClose={() => setSearchParams({})} />}
      <button onClick={() => setSearchParams({ modal: 'true' })}>Open</button>
    </div>
  );
};

// --- ADVANCED: Semantic Route (Twitter/Instagram Style) ---
// Router Configuration (Conceptually)
<Routes>
  {/* The parent route renders the list */}
  <Route path="/" element={<Layout />}>
    <Route index element={<List />} />
    {/* This route renders the modal ON TOP of the list */}
    <Route path="items/:itemId" element={<ItemModal />} /> 
  </Route>
</Routes>

// ItemModal.jsx
const ItemModal = () => {
  const navigate = useNavigate();
  
  return (
    <Modal onClose={() => navigate('/')}> {/* Navigate back to list */}
      {/* Content */}
    </Modal>
  );
};
```

---

### **60. Browser Push Notifications**

**Scenario:** Sending a notification to the user when a long-running background task (like video rendering) finishes.

| Level | Approach | Characteristics |
| :--- | :--- | :--- |
| **Basic** | **Alert()** | Blocks the browser. Only works if the user is on the tab. |
| **Moderate** | **Notification API** | Requesting permission and showing a system notification. Works even if the tab is in the background. |
| **Advanced** | **Service Worker + Push** | Using a Service Worker. Notifications can be shown even if the browser/app is **closed**, triggered by a backend Push event (FCM/Web Push). |

**Code Evolution:**

```jsx
// --- BASIC: Alert (Blocking) ---
alert('Your video is ready!');

// --- MODERATE: Native Notification (Open Tab Only) ---
const showNotification = () => {
  if (Notification.permission === 'granted') {
    new Notification('Video Ready', { body: 'Click to view' });
  } else if (Notification.permission !== 'denied') {
    Notification.requestPermission().then(permission => {
      if (permission === 'granted') {
        new Notification('Video Ready', { body: 'Click to view' });
      }
    });
  }
};

// --- ADVANCED: Service Worker Push (Real-Time) ---
// 1. Register Service Worker
navigator.serviceWorker.register('/sw.js');

// 2. Subscribe to Push (One time setup)
const subscribeUser = async () => {
  const registration = await navigator.serviceWorker.ready;
  const subscription = await registration.pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: urlBase64ToUint8Array(VAPID_KEY)
  });
  
  // Send subscription to your backend
  await fetch('/api/push/subscribe', { method: 'POST', body: JSON.stringify(subscription) });
};

// 3. sw.js (Service Worker file, not React)
self.addEventListener('push', (event) => {
  const data = event.data.json();
  self.registration.showNotification(data.title, {
    body: data.body,
    icon: '/icon.png'
  });
});
```

<!-- examples:start -->
## More examples & practice

The note leaves several parts as outlines (the wizard's validation, the XState machine, the push helpers). These examples fill them in: a validated wizard with a saved draft, an XState v5 machine, safe CSV and lazy PDF export, a rich text editor with sanitized output, modal routing that keeps the list visible, and a complete web push setup.

### Example 1 — A wizard with per-step validation and a saved draft
The note's "lifting state up" version has no validation and loses progress on refresh. This version validates each step with zod before moving on and keeps the draft in `sessionStorage`.
```tsx
import { useEffect, useState } from "react";
import { z } from "zod";

const details = z.object({
  name: z.string().min(2, "Name is too short"),
  email: z.string().email("Enter a valid email"),
});
const preferences = z.object({
  plan: z.enum(["free", "pro"]),
  newsletter: z.boolean(),
});
const stepSchemas = [details, preferences];

type Draft = { name: string; email: string; plan: "free" | "pro"; newsletter: boolean };
const empty: Draft = { name: "", email: "", plan: "free", newsletter: false };
const STORAGE_KEY = "signup-draft";

export function SignupWizard() {
  const [step, setStep] = useState(0);                  // 0 details, 1 preferences, 2 review
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [data, setData] = useState<Draft>(() => {
    try { return { ...empty, ...JSON.parse(sessionStorage.getItem(STORAGE_KEY) ?? "{}") }; }
    catch { return empty; }
  });

  useEffect(() => { sessionStorage.setItem(STORAGE_KEY, JSON.stringify(data)); }, [data]);

  const update = <K extends keyof Draft>(key: K, value: Draft[K]) =>
    setData((d) => ({ ...d, [key]: value }));

  function next() {
    const result = stepSchemas[step].safeParse(data);
    if (!result.success) {
      setErrors(Object.fromEntries(result.error.issues.map((i) => [String(i.path[0]), i.message])));
      return;                                            // stay on this step
    }
    setErrors({});
    setStep((s) => s + 1);
  }

  async function submit() {
    await fetch("/api/signup", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    sessionStorage.removeItem(STORAGE_KEY);              // draft is no longer needed
  }

  return (
    <form onSubmit={(e) => e.preventDefault()}>
      <p>Step {step + 1} of 3</p>
      {step === 0 && (
        <>
          <input value={data.name} onChange={(e) => update("name", e.target.value)} placeholder="Name" />
          {errors.name && <span role="alert">{errors.name}</span>}
          <input value={data.email} onChange={(e) => update("email", e.target.value)} placeholder="Email" />
          {errors.email && <span role="alert">{errors.email}</span>}
        </>
      )}
      {step === 1 && (
        <>
          <select value={data.plan} onChange={(e) => update("plan", e.target.value as Draft["plan"])}>
            <option value="free">Free</option>
            <option value="pro">Pro</option>
          </select>
          <label>
            <input type="checkbox" checked={data.newsletter} onChange={(e) => update("newsletter", e.target.checked)} />
            Newsletter
          </label>
        </>
      )}
      {step === 2 && <pre>{JSON.stringify(data, null, 2)}</pre>}

      {step > 0 && <button type="button" onClick={() => setStep((s) => s - 1)}>Back</button>}
      {step < 2 ? <button type="button" onClick={next}>Next</button> : <button type="button" onClick={submit}>Create account</button>}
    </form>
  );
}
```
```text
Name "A", Next   -> "Name is too short", still on step 1
Valid details   -> step 2; refresh the page -> the draft (name, email) is still there
```
**Why it matters:** the data is validated before the user can move on, so the Review step always shows valid data. Do not store passwords in the draft.

### Example 2 — The wizard as an XState v5 machine
The note calls `useMachine(wizardMachine)` and `state.can('NEXT')` but never shows the machine. In XState v5 you define guards on transitions and `can` takes an event object.
```ts
// wizardMachine.ts
import { assign, createMachine } from "xstate";

type Context = { email: string; plan: "free" | "pro" };
type Events =
  | { type: "SET_EMAIL"; value: string }
  | { type: "SET_PLAN"; value: "free" | "pro" }
  | { type: "NEXT" }
  | { type: "BACK" }
  | { type: "SUBMIT" };

export const wizardMachine = createMachine({
  types: {} as { context: Context; events: Events },
  id: "wizard",
  initial: "details",
  context: { email: "", plan: "free" },
  states: {
    details: {
      on: {
        SET_EMAIL: { actions: assign({ email: ({ event }) => event.value }) },
        NEXT: { target: "preferences", guard: ({ context }) => /^\S+@\S+\.\S+$/.test(context.email) },
      },
    },
    preferences: {
      on: {
        SET_PLAN: { actions: assign({ plan: ({ event }) => event.value }) },
        BACK: "details",
        NEXT: "review",
      },
    },
    review: {
      on: { BACK: "preferences", SUBMIT: "done" },
    },
    done: { type: "final" },
  },
});
```
```tsx
// Wizard.tsx
import { useMachine } from "@xstate/react";
import { wizardMachine } from "./wizardMachine";

export function Wizard() {
  const [snapshot, send] = useMachine(wizardMachine);

  return (
    <div>
      {snapshot.matches("details") && (
        <input
          value={snapshot.context.email}
          onChange={(e) => send({ type: "SET_EMAIL", value: e.target.value })}
          placeholder="Email"
        />
      )}
      {snapshot.matches("preferences") && (
        <select value={snapshot.context.plan} onChange={(e) => send({ type: "SET_PLAN", value: e.target.value as "free" | "pro" })}>
          <option value="free">Free</option>
          <option value="pro">Pro</option>
        </select>
      )}
      {snapshot.matches("review") && <p>{snapshot.context.email} - {snapshot.context.plan}</p>}

      <button disabled={!snapshot.can({ type: "BACK" })} onClick={() => send({ type: "BACK" })}>Back</button>
      <button disabled={!snapshot.can({ type: "NEXT" })} onClick={() => send({ type: "NEXT" })}>Next</button>
    </div>
  );
}
```
```text
details, email "abc"        -> can NEXT? false (guard fails), Next is disabled
details, email "a@b.com"    -> can NEXT? true  -> preferences -> review
```
**Why it matters:** impossible states (such as "review" without a valid email) cannot happen, and the Next button's disabled state comes from the machine, not from extra `if` logic.

### Example 3 — Safe CSV export and a lazy-loaded PDF export
The note's CSV joins raw values with commas, so a description like `Coffee, large` breaks the columns. Spreadsheet programs also run cells that start with `=` as formulas, which is a known attack ("CSV injection"). The PDF code is loaded only when the user clicks.
```ts
// export.ts
export type Tx = { date: string; amount: number; description: string };

const cell = (value: unknown): string => {
  let s = String(value ?? "");
  if (typeof value === "string" && /^[=+\-@]/.test(s)) s = `'${s}`;   // neutralise formulas
  return `"${s.replaceAll('"', '""')}"`;                              // quote and escape quotes
};

export function toCsv(rows: Tx[]): string {
  const lines = [["Date", "Amount", "Description"], ...rows.map((r) => [r.date, r.amount, r.description])]
    .map((line) => line.map(cell).join(","));
  return "﻿" + lines.join("\r\n");   // BOM so Excel reads UTF-8 correctly
}

export function downloadCsv(rows: Tx[], fileName = "transactions.csv") {
  const url = URL.createObjectURL(new Blob([toCsv(rows)], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}

export async function downloadPdf(rows: Tx[]) {
  // Heavy libraries are only fetched when the user clicks Export
  const [{ jsPDF }, { default: autoTable }] = await Promise.all([
    import("jspdf"),
    import("jspdf-autotable"),
  ]);
  const doc = new jsPDF();
  doc.setFontSize(18);
  doc.text("Transaction Report", 14, 20);
  autoTable(doc, {
    startY: 28,
    head: [["Date", "Amount", "Description"]],
    body: rows.map((r) => [r.date, r.amount.toFixed(2), r.description]),
    theme: "striped",
  });
  doc.save("transactions.pdf");
}
```
```text
Input row: { date: "2026-03-01", amount: -12.5, description: 'Coffee, "large"' }
CSV line : "2026-03-01","-12.5","Coffee, ""large"""
Input row: description "=HYPERLINK(...)"  ->  "'=HYPERLINK(...)"  (shown as text, not run)
```
**Why it matters:** `autoTable(doc, options)` is the form that works with TypeScript. The older `doc.autoTable(...)` needs a type patch.

### Example 4 — A rich text editor with Tiptap and sanitized output
The note says `contentEditable` output is "hard to sanitize". With Tiptap you get a JSON document you can store, and you sanitize any HTML before showing it.
```tsx
import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import DOMPurify from "dompurify";
import { useMemo } from "react";

export function ArticleEditor({ onSave }: { onSave: (doc: { json: object; html: string }) => void }) {
  const editor = useEditor({
    extensions: [StarterKit],                      // paragraphs, headings, bold, lists, code ...
    content: "<p>Start writing...</p>",
  });

  if (!editor) return null;

  return (
    <div>
      <button onClick={() => editor.chain().focus().toggleBold().run()}>Bold</button>
      <button onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}>H2</button>
      <button onClick={() => editor.chain().focus().toggleBulletList().run()}>List</button>
      <EditorContent editor={editor} />
      <button onClick={() => onSave({ json: editor.getJSON(), html: editor.getHTML() })}>Save</button>
    </div>
  );
}

// Showing saved content: never trust stored HTML
export function Article({ html }: { html: string }) {
  const clean = useMemo(() => DOMPurify.sanitize(html), [html]);
  return <div dangerouslySetInnerHTML={{ __html: clean }} />;
}
```
```text
DOMPurify.sanitize('<p>Hi</p><img src=x onerror=alert(1)>')
-> <p>Hi</p><img src="x">        (the onerror handler is removed)
```
**Why it matters:** the editor limits what users can create, but an attacker can send HTML straight to your API. Sanitize on the server too, and again when rendering.

### Example 5 — Modal routing that keeps the list visible behind the modal
The note's "semantic route" version would replace the list with the modal. React Router's "background location" pattern shows the modal on top of the list when you click, but still opens a full page if someone loads the URL directly.
```tsx
import { Link, Route, Routes, useLocation, useNavigate, useParams, type Location } from "react-router-dom";

const items = [{ id: "1", name: "Keyboard" }, { id: "2", name: "Mouse" }];

function List() {
  const location = useLocation();
  return (
    <ul>
      {items.map((i) => (
        <li key={i.id}>
          {/* state.backgroundLocation tells the app to keep showing the list */}
          <Link to={`/items/${i.id}`} state={{ backgroundLocation: location }}>{i.name}</Link>
        </li>
      ))}
    </ul>
  );
}

function ItemDetails() {
  const { itemId } = useParams();
  const item = items.find((i) => i.id === itemId);
  return <p>{item ? `Details for ${item.name}` : "Not found"}</p>;
}

function ItemModal() {
  const navigate = useNavigate();
  return (
    <div role="dialog" aria-modal="true" className="overlay">
      <ItemDetails />
      <button onClick={() => navigate(-1)}>Close</button>   {/* back to the list */}
    </div>
  );
}

export default function App() {
  const location = useLocation();
  const background = (location.state as { backgroundLocation?: Location } | null)?.backgroundLocation;

  return (
    <>
      {/* When a background exists, render THAT route (the list) underneath */}
      <Routes location={background ?? location}>
        <Route path="/" element={<List />} />
        <Route path="/items/:itemId" element={<ItemDetails />} />   {/* full page for direct visits */}
      </Routes>

      {background && (
        <Routes>
          <Route path="/items/:itemId" element={<ItemModal />} />
        </Routes>
      )}
    </>
  );
}
```
```text
Click "Mouse" in the list  -> URL /items/2, list visible, modal on top
Press Back or Close        -> URL /, modal gone
Open /items/2 in a new tab -> full "Details for Mouse" page (no background state)
```
**Why it matters:** the modal has a shareable URL, the back button closes it, and the list does not reload or lose its scroll position.

### Example 6 — A complete Web Push setup (browser, service worker and server)
The note uses `urlBase64ToUint8Array` and `/sw.js` without showing them. Here are all the pieces, with the permission asked from a button click.
```ts
// push.ts (browser)
function urlBase64ToUint8Array(base64: string): Uint8Array {
  const padding = "=".repeat((4 - (base64.length % 4)) % 4);
  const b64 = (base64 + padding).replace(/-/g, "+").replace(/_/g, "/");
  return Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
}

export async function enablePush() {
  if (!("serviceWorker" in navigator) || !("PushManager" in window)) {
    throw new Error("Push is not supported in this browser.");
  }
  const permission = await Notification.requestPermission();   // call this from a click handler
  if (permission !== "granted") throw new Error("Notifications were not allowed.");

  const registration = await navigator.serviceWorker.register("/sw.js");
  await navigator.serviceWorker.ready;

  const subscription =
    (await registration.pushManager.getSubscription()) ??
    (await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(import.meta.env.VITE_VAPID_PUBLIC_KEY),
    }));

  await fetch("/api/push/subscribe", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(subscription),                          // endpoint + keys
  });
}
```
```js
// public/sw.js (service worker)
self.addEventListener("push", (event) => {
  const data = event.data?.json() ?? { title: "Update", body: "" };
  event.waitUntil(
    self.registration.showNotification(data.title, {
      body: data.body,
      icon: "/icon.png",
      data: { url: data.url ?? "/" },
    })
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(clients.openWindow(event.notification.data.url));   // open the page
});
```
```js
// server.js (Node, using the web-push package)
import webpush from "web-push";

webpush.setVapidDetails(
  "mailto:admin@example.com",
  process.env.VAPID_PUBLIC_KEY,
  process.env.VAPID_PRIVATE_KEY
);

// subscription = the JSON saved from /api/push/subscribe
await webpush.sendNotification(
  subscription,
  JSON.stringify({ title: "Video ready", body: "Your render has finished.", url: "/videos/42" })
);
```
> [!IMPORTANT]
> Generate the VAPID keys once with `npx web-push generate-vapid-keys`. The private key stays on the server, and only the public key goes in the browser code.

**Why it matters:** the service worker runs even when the tab is closed, which is the only way to notify a user who has left the site.

### Practice
1. In Example 1, how would you stop the user from jumping to step 3 by editing the URL or state?
   **Answer:** Keep `step` inside the component and only increase it in `next()`, after `safeParse` succeeds. On Submit, validate both schemas again (for example `details.merge(preferences).safeParse(data)`) before sending.
2. Why does Example 3 prefix a value that starts with `=` with a single quote?
   **Answer:** Excel and similar tools treat a cell starting with `=`, `+`, `-` or `@` as a formula, which can run commands or leak data. The leading quote makes the cell plain text.
3. In Example 5, what does `navigate(-1)` do when the user opened `/items/2` directly in a new tab?
   **Answer:** There is no earlier entry in this tab's history, so it may leave the site or do nothing. For full-page visits, use the page version (not the modal) or `navigate("/")` as a fallback when `background` is missing.
<!-- examples:end -->
