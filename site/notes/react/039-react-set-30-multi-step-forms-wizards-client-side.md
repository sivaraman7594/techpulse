<!-- part: Interview Q&A -->
# React set 30 - Multi-Step Forms (Wizards), Client-Side Data Exporting (CSV/PDF), Rich Text Editors (WYSIWYG…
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
