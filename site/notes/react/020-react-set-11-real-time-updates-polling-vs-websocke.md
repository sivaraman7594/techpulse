<!-- part: Sets 10–16 — API, Data & Architecture Patterns -->
# React Interview Set 11 — WebSockets, Presigned Uploads & Feature Flags
> From your notes · React · updated 15 Mar 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> Four topics: polling versus WebSockets, presigned URLs for large uploads, feature flags instead of deleting code, and an analytics abstraction layer. Choose the transport that matches the update pattern.

```mermaid
sequenceDiagram
    participant B as Browser
    participant A as API
    participant S as Object storage
    B->>A: Request upload URL
    A-->>B: Presigned URL
    B->>S: PUT file directly
    S-->>B: 200 OK
    B->>A: Notify upload complete
```

### Key points
- **Polling** - client asks repeatedly; simple but wasteful and delayed.
- **WebSocket** - persistent two-way connection with instant push.
- **Cleanup** - close sockets in the effect cleanup.
- **Multipart upload** - sends the file through your server, which uses its bandwidth and memory.
- **Presigned URL** - browser uploads straight to storage with a time-limited signed link.
- **Feature flags** - ship code dark and toggle it without redeploying.
- **Analytics layer** - one wrapper so the vendor can change in one place.

### Quick example
```tsx
import { useEffect, useState } from "react";

function useLiveFeed(url: string) {
  const [msg, setMsg] = useState<string | null>(null);
  useEffect(() => {
    const ws = new WebSocket(url);
    ws.onmessage = e => setMsg(e.data);
    return () => ws.close();           // cleanup
  }, [url]);
  return msg;
}
// Output: msg updates the instant the server pushes data
```

> [!TIP]
> Mention fallbacks: WebSockets need reconnect logic, and Server-Sent Events suit one-way server pushes.
<!-- visual:end -->

Here are four more advanced comparisons focusing on **Real-Time Data, Media Handling, Feature Management, and Analytics**.

---

### **37. Real-Time Updates: Polling vs. WebSockets**

**Basic (Polling):**
You need real-time data (e.g., a stock ticker or chat). You use `setInterval` inside `useEffect` to hit the API every 5 seconds. This hammers the server, creates unnecessary network traffic, and updates lag between intervals.

**Advanced (WebSockets / Socket.io):**
You open a persistent connection. The server pushes data to the client only when it changes. Updates are instant, and network usage is minimal.

| Feature | Basic Implementation | Advanced Implementation |
| :--- | :--- | :--- |
| **Method** | `setInterval` (Repeated HTTP Requests) | WebSocket (Persistent Connection) |
| **Latency** | High (Waits for next interval) | Instant (Push-based) |
| **Server Load** | Heavy (Constant requests) | Light (Only sends changes) |

**Simplification Code:**

```jsx
// --- BASIC: Polling (Inefficient) ---
const StockTicker = () => {
  const [price, setPrice] = useState(0);

  useEffect(() => {
    // Fetch every 3 seconds
    const interval = setInterval(async () => {
      const res = await fetch('/api/stock-price');
      const data = await res.json();
      setPrice(data.price);
    }, 3000);

    return () => clearInterval(interval);
  }, []);

  return <div>Price: ${price}</div>;
};

// --- ADVANCED: WebSockets (Efficient) ---
import { useEffect, useState } from 'react';
import io from 'socket.io-client';

const StockTicker = () => {
  const [price, setPrice] = useState(0);

  useEffect(() => {
    // Connect once
    const socket = io('https://api.mysite.com');

    // Listen for specific events
    socket.on('price-update', (newPrice) => {
      setPrice(newPrice);
    });

    // Cleanup on unmount
    return () => socket.disconnect();
  }, []);

  return <div>Price: ${price}</div>;
};
```
**Why it simplifies:** You eliminate the complexity of managing intervals and dealing with "stale" data between fetches. The data flows naturally as it changes.

---

### **38. Large File Uploads: Standard Multipart vs. Presigned URLs**

**Basic (Multipart Form Data):**
The user uploads a 1GB video. The browser sends it to your API server, which buffers it in memory/disk before sending it to cloud storage (AWS S3). This crashes your API server (Out of Memory) or times out.

**Advanced (Presigned URL / Direct Upload):**
The API gives the client a temporary, signed URL. The browser uploads the file *directly* to AWS S3, bypassing your API server entirely.

| Feature | Basic Implementation | Advanced Implementation |
| :--- | :--- | :--- |
| **Data Flow** | Client -> API Server -> Cloud Storage | Client -> Cloud Storage |
| **Server Load** | High (Processing heavy files) | Zero (Just URL generation) |
| **Timeouts** | Frequent (Server limits) | Rare (Cloud handles it) |

**Simplification Code:**

```jsx
// --- BASIC: Naive Upload (Server Bottleneck) ---
const uploadFile = async (file) => {
  const formData = new FormData();
  formData.append('file', file);

  // This request hits your server, overwhelming it
  await fetch('/api/upload', {
    method: 'POST',
    body: formData
  });
};

// --- ADVANCED: Presigned URL (Scalable) ---
const uploadFileAdvanced = async (file) => {
  // 1. Ask your API for a temporary upload URL
  const { url } = await fetch('/api/get-upload-url', {
    method: 'POST',
    body: JSON.stringify({ filename: file.name })
  }).then(r => r.json());

  // 2. Upload DIRECTLY to S3/CloudStorage
  // Your server never touches the file content
  await fetch(url, {
    method: 'PUT',
    headers: { 'Content-Type': file.type },
    body: file
  });
};
```
**Why it simplifies:** You decouple file processing from your business logic. It is cheaper (bandwidth costs), faster (direct to CDN), and scales infinitely without upgrading your API server.

---

### **39. Feature Releases: Code Deletion vs. Feature Flags**

**Basic (Merge & Deploy):**
You want to release a new "Discount" feature for Black Friday. You merge the code. On Dec 1st, you have to do another deployment to "turn it off." If the feature has a bug, you must rollback the entire application.

**Advanced (Feature Flags):**
You wrap the feature in a boolean check controlled by a remote service (LaunchDarkly, Firebase Remote Config). You can turn it off/on instantly without redeploying code.

| Feature | Basic Implementation | Advanced Implementation |
| :--- | :--- | :--- |
| **Toggle Speed** | Slow (Requires CI/CD Deploy) | Instant (Remote Config update) |
| **Risk** | High (Broken code breaks site) | Low (Disable instantly) |
| **Targeting** | Everyone gets it | Can target specific users (Beta) |

**Simplification Code:**

```jsx
// --- BASIC: Hardcoded Logic (Rigid) ---
const HomePage = () => {
  return (
    <div>
      <h1>Welcome</h1>
      {/* To remove this, you must push a code commit */}
      <DiscountBanner /> 
    </div>
  );
};

// --- ADVANCED: Feature Flags (Dynamic) ---
import { useFeatureFlag } from './feature-flag-service';

const HomePage = () => {
  const showDiscount = useFeatureFlag('black-friday-sale');

  return (
    <div>
      <h1>Welcome</h1>
      {/* Controlled remotely. Can be turned off in a dashboard in seconds. */}
      {showDiscount && <DiscountBanner />}
    </div>
  );
};
```
**Why it simplifies:** It decouples "Deployment" from "Release." You can merge code to production daily that isn't "turned on" yet, reducing merge conflicts and integration hell.

---

### **40. Analytics: Scattered Calls vs. Abstraction Layer**

**Basic (Direct Library Calls):**
You paste `analytics.track('Login')` or `gtag('event', ...)` directly inside your component event handlers. If you switch analytics providers (e.g., Google Analytics to Mixpanel), you have to search and replace code across 100 files.

**Advanced (Analytics Abstraction):**
You create a central `trackEvent` function or custom hook. Components call this generic function, and the implementation details of *which* provider to use are hidden away.

| Feature | Basic Implementation | Advanced Implementation |
| :--- | :--- | :--- |
| **Vendor Lock** | High (Locked to Google/Mixpanel) | None (Swap provider in 1 file) |
| **Testing** | Hard (Mocking global libs) | Easy (Mock single function) |
| **Consistency** | Messy (Typos in event names) | Centralized event definitions |

**Simplification Code:**

```jsx
// --- BASIC: Vendor Locked (Risky) ---
import ReactGA from 'react-ga';

const CheckoutButton = () => {
  const handleClick = () => {
    // What if we switch to Mixpanel next month?
    ReactGA.event({ category: 'User', action: 'Clicked Checkout' });
    processCheckout();
  };

  return <button onClick={handleClick}>Checkout</button>;
};

// --- ADVANCED: Abstraction (Safe) ---
// analytics/index.js
export const trackEvent = (eventName, payload) => {
  // Single place to manage all providers
  ReactGA.event(eventName, payload); 
  Mixpanel.track(eventName, payload);
  console.log(`Event tracked: ${eventName}`);
};

// CheckoutButton.jsx
import { trackEvent } from '../analytics';

const CheckoutButton = () => {
  const handleClick = () => {
    // Component doesn't care WHO is tracking it
    trackEvent('checkout_initiated');
    processCheckout();
  };

  return <button onClick={handleClick}>Checkout</button>;
};
```
**Why it simplifies:** You future-proof your application. You can add a new analytics tool, or remove an old one, in minutes without touching your UI components.

<!-- examples:start -->
## More examples & practice

These examples add a reconnecting WebSocket hook, a full presigned-upload flow with progress (server and client), a small feature-flag provider, and a typed analytics layer.

### Example 1 — A WebSocket hook that reconnects with backoff
Connections drop (Wi-Fi changes, server restarts). The quick example never reconnects. This hook reconnects with a growing delay and reports the connection status.
```tsx
import { useEffect, useState } from "react";

type Status = "connecting" | "open" | "closed";

export function useLiveFeed<T>(url: string) {
  const [data, setData] = useState<T | null>(null);
  const [status, setStatus] = useState<Status>("connecting");

  useEffect(() => {
    let ws: WebSocket | null = null;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let attempt = 0;
    let stopped = false;

    const connect = () => {
      setStatus("connecting");
      ws = new WebSocket(url);

      ws.onopen = () => { attempt = 0; setStatus("open"); };
      ws.onmessage = e => setData(JSON.parse(e.data) as T);
      ws.onclose = () => {
        setStatus("closed");
        if (stopped) return;                              // we closed it on purpose
        const delay = Math.min(1000 * 2 ** attempt++, 30_000); // 1s, 2s, 4s ... max 30s
        timer = setTimeout(connect, delay);
      };
    };

    connect();
    return () => {
      stopped = true;
      clearTimeout(timer);
      ws?.close();
    };
  }, [url]);

  return { data, status };
}

// Usage
function StockTicker() {
  const { data, status } = useLiveFeed<{ symbol: string; price: number }>("wss://api.example.com/prices");
  return <p>{status !== "open" ? `(${status})` : ""} {data ? `${data.symbol}: ${data.price}` : "Waiting..."}</p>;
}
```
```text
t=0s   connect -> open          "MSFT: 421.3"
t=40s  server restarts -> closed, retry in 1s -> open again
```
**Why it matters:** without the `stopped` flag, closing the socket on unmount would schedule a reconnect and leak a connection.

### Example 2 — A presigned upload with progress (server and client)
The server only signs a short-lived URL. The browser then sends the file straight to storage. `fetch` has no upload progress, so the client uses `XMLHttpRequest`.
```ts
// server.ts (Node + Express + AWS SDK v3)
import express from "express";
import { randomUUID } from "node:crypto";
import path from "node:path";
import { S3Client, PutObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

const s3 = new S3Client({ region: "eu-west-1" });
const app = express();
app.use(express.json());

app.post("/api/get-upload-url", async (req, res) => {
  const { filename, contentType } = req.body as { filename: string; contentType: string };
  const key = `uploads/${randomUUID()}-${path.basename(filename)}`;   // never trust a client path

  const command = new PutObjectCommand({
    Bucket: process.env.BUCKET!,
    Key: key,
    ContentType: contentType,                                         // the browser must send the same type
  });
  const url = await getSignedUrl(s3, command, { expiresIn: 300 });    // valid for 5 minutes
  res.json({ url, key });
});
```
```ts
// client: upload.ts
export function putWithProgress(url: string, file: File, onProgress: (pct: number) => void) {
  return new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", url);
    xhr.setRequestHeader("Content-Type", file.type);
    xhr.upload.onprogress = e => {
      if (e.lengthComputable) onProgress(Math.round((e.loaded / e.total) * 100));
    };
    xhr.onload = () => (xhr.status >= 200 && xhr.status < 300
      ? resolve() : reject(new Error(`Upload failed: ${xhr.status}`)));
    xhr.onerror = () => reject(new Error("Network error"));
    xhr.send(file);
  });
}

export async function uploadFile(file: File, onProgress: (pct: number) => void) {
  const res = await fetch("/api/get-upload-url", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ filename: file.name, contentType: file.type }),
  });
  const { url, key } = (await res.json()) as { url: string; key: string };
  await putWithProgress(url, file, onProgress);
  return key;
}
```
```text
progress: 12% ... 47% ... 100%  -> key "uploads/6f1c...-holiday.mp4"
```
> [!IMPORTANT]
> The storage bucket needs a CORS rule that allows `PUT` from your site, and the `Content-Type` sent by the browser must match the one that was signed, or storage answers 403.

**Why it matters:** your API server sends a few hundred bytes of JSON no matter how big the file is.

### Example 3 — A small feature-flag provider with safe defaults
Flags come from a remote endpoint. If loading fails, every flag must be off, so a broken flag service never breaks the page.
```tsx
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

type Flags = Record<string, boolean>;
const FlagContext = createContext<Flags>({});

export function FlagProvider({ children }: { children: ReactNode }) {
  const [flags, setFlags] = useState<Flags>({});          // everything off until loaded

  useEffect(() => {
    const ctrl = new AbortController();
    fetch("/api/flags", { signal: ctrl.signal })
      .then(r => (r.ok ? r.json() : {}))
      .then((f: Flags) => setFlags(f))
      .catch(() => { /* keep defaults (all off) */ });
    return () => ctrl.abort();
  }, []);

  return <FlagContext.Provider value={flags}>{children}</FlagContext.Provider>;
}

export const useFeatureFlag = (name: string) => useContext(FlagContext)[name] ?? false;

export function Feature({ flag, children }: { flag: string; children: ReactNode }) {
  return useFeatureFlag(flag) ? <>{children}</> : null;
}

// <Feature flag="black-friday-sale"><DiscountBanner /></Feature>
```
```json
{ "black-friday-sale": true, "new-checkout": false }
```
**Why it matters:** the sale banner appears or disappears by changing the JSON, with no deployment.

### Example 4 — A typed analytics layer
A single `trackEvent` function with a typed event map prevents typos in event names and wrong payloads, and the provider sits behind one interface.
```ts
// analytics/events.ts
export interface AnalyticsEvents {
  checkout_initiated: { cartValue: number; itemCount: number };
  login_succeeded:    { method: "password" | "google" };
  search_performed:   { query: string; results: number };
}

// analytics/index.ts
import type { AnalyticsEvents } from "./events";

interface Provider { track(name: string, payload: object): void }

const consoleProvider: Provider = {
  track: (name, payload) => console.debug("[analytics]", name, payload),
};
const providers: Provider[] = import.meta.env.DEV ? [consoleProvider] : [/* real providers */];

export function trackEvent<K extends keyof AnalyticsEvents>(name: K, payload: AnalyticsEvents[K]) {
  for (const p of providers) {
    try { p.track(name, payload); } catch { /* analytics must never break the app */ }
  }
}

// CheckoutButton.tsx
trackEvent("checkout_initiated", { cartValue: 59.9, itemCount: 3 });
trackEvent("checkout_initated", {});   // TypeScript error: unknown event name
```
```text
[analytics] checkout_initiated { cartValue: 59.9, itemCount: 3 }
```
**Why it matters:** switching from one vendor to another means editing the `providers` list only.

### Practice
1. The server only sends updates and never receives messages. Write the browser side using Server-Sent Events instead of WebSockets.
   **Answer:**
   ```tsx
   useEffect(() => {
     const es = new EventSource("/api/prices/stream");
     es.onmessage = e => setPrice(JSON.parse(e.data).price);
     return () => es.close();
   }, []);
   ```
   `EventSource` reconnects by itself.
2. A presigned URL was created 10 minutes ago with `expiresIn: 300`. What does the upload return, and what should the client do?
   **Answer:** storage rejects it with 403. The client should call `/api/get-upload-url` again and retry the upload once.
<!-- examples:end -->
