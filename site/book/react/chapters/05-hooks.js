BOOK.add({
  id: 'effects', part: 5, order: 1, icon: '🔌', minutes: 40,
  title: 'useEffect & side effects',
  tagline: 'Synchronise your component with the outside world, clean up after yourself, and know when NOT to use an effect.',
  summary: 'An <b>effect</b> is code that runs <b>after React has painted</b> so a component can <b>synchronise with something outside React</b>: a server connection, a timer, a browser API, a non-React widget. It is not a place for "when X changes, do Y" logic that React can already do during render or in an event handler. Most effect bugs come from using effects for the wrong job.',
  analogy: 'An effect is like <b>subscribing to a newspaper</b>. When you move to a new address (a dependency changes) you first <b>cancel</b> the old subscription (cleanup) and then <b>start</b> a new one (setup). If you never cancel, papers pile up at the old house (leaks). If you forget to say you moved, you keep getting the wrong paper (stale data).',
  points: [
    'Render must be <b>pure</b>: same props and state in, same JSX out. Anything else (network, timers, DOM APIs, subscriptions) is a <b>side effect</b>.',
    '<b>Event handlers</b> run because the user did something. <b>Effects</b> run because the component is <b>on screen</b> and something it depends on changed. Ask: "why does this code run?"',
    'Think <b>"start / stop synchronising"</b>, not "on mount / on update". Each effect describes one synchronisation with a start (setup) and a stop (cleanup).',
    'The dependency array is <b>not a tuning knob</b>. It lists every reactive value the effect reads. Let the ESLint rule <code>react-hooks/exhaustive-deps</code> tell you; do not silence it.',
    '<b>Always write cleanup</b>: unsubscribe, clear timers, abort fetches. In development <b>StrictMode</b> runs setup, cleanup, setup on purpose to prove your cleanup works.',
    'Many effects are unnecessary: derive values during render, handle user actions in handlers, reset state with a <code>key</code>, fetch with a data library.',
    '<code>useLayoutEffect</code> runs before paint (measuring layout); <code>useInsertionEffect</code> is for CSS-in-JS library authors only.',
  ],
  read: [
    { h: 'Render is pure, effects are the escape hatch', p: `
      <p>React calls your component function to <b>describe the UI</b>. It may call it more than once (StrictMode, concurrent rendering, a re-render triggered by a parent) and may throw the result away. So rendering must have no visible side effects: no <code>fetch</code>, no <code>document.title = ...</code>, no changing variables outside the function.</p>
      <p>When you really need to touch the outside world, React gives you two places:</p>
      <ul>
        <li><b>Event handlers</b> – run once because the user clicked, typed or submitted. This is the right place for "send the order", "save the form", "play the sound".</li>
        <li><b>Effects</b> – run after render <i>because the component is displayed</i>. This is the right place for "keep a WebSocket connected while this room is open", "keep the document title equal to the current page".</li>
      </ul>
      <p class="note"><b>Test question:</b> would this code still need to run if the user did nothing, just because the component appeared with these props? Yes → effect. No, it is a reaction to a click → event handler.</p>` },
    { h: 'The mental model: synchronise, do not "react to changes"', p: `
      <pre><code>function ChatRoom({ roomId }) {
  useEffect(() =&gt; {
    const conn = createConnection(roomId);   // start synchronising
    conn.connect();
    return () =&gt; conn.disconnect();           // stop synchronising
  }, [roomId]);                               // re-sync when roomId changes
  // ...
}</code></pre>
      <p>Do not read this as "run on mount, run when roomId changes, run on unmount". Read it as: <i>"While this component is visible, the connection should match the current roomId."</i> React makes it true by running <b>cleanup of the previous setup</b> and then the <b>new setup</b> whenever <code>roomId</code> differs from last time.</p>
      <p>The same effect can be started and stopped many times in the life of one component (for example when <code>roomId</code> changes, or when React 19's <code>&lt;Activity&gt;</code> hides and shows a tree). Your code must be safe either way.</p>` },
    { h: 'Dependencies: what goes in the array', p: `
      <p>The dependency array tells React <i>when the effect needs to be re-synchronised</i>. It must contain <b>every reactive value</b> the effect reads: props, state, and anything computed from them during render (including functions and objects you create in the component body).</p>
      <table><tr><th>Form</th><th>Meaning</th><th>Typical use</th></tr>
      <tr><td><code>useEffect(fn)</code></td><td>After <b>every</b> render</td><td>Rare. Usually a mistake or a debug log.</td></tr>
      <tr><td><code>useEffect(fn, [])</code></td><td>Setup once when shown, cleanup when removed. The effect reads <b>no</b> reactive values.</td><td>Global listeners, one-time init of a widget.</td></tr>
      <tr><td><code>useEffect(fn, [a, b])</code></td><td>Re-run when <code>a</code> or <code>b</code> changed (compared with <code>Object.is</code>)</td><td>Everything else.</td></tr></table>
      <p><b>Objects and functions are new every render.</b> If <code>options = { id }</code> is created in the component body and listed as a dependency, the effect runs after every render. Fix it by moving the object <i>inside</i> the effect, depending on its primitive fields (<code>[id]</code>), or moving it outside the component if it never changes.</p>
      <p class="note"><b>Never "fix" a lint warning by deleting a dependency.</b> That gives you a <i>stale closure</i>: the effect keeps using old values. Instead ask: can this value move inside the effect? Can I use a functional update (<code>setCount(c =&gt; c + 1)</code>)? Is it really an event, not synchronisation (see <code>useEffectEvent</code> below)?</p>` },
    { h: 'Cleanup, StrictMode and the "runs twice" surprise', p: `
      <p>Cleanup runs <b>before the next setup</b> and <b>when the component is removed</b>. It must undo whatever setup did: <code>removeEventListener</code>, <code>clearInterval</code>, <code>unsubscribe</code>, <code>connection.close()</code>, <code>controller.abort()</code>.</p>
      <p>In <b>development</b>, <code>&lt;StrictMode&gt;</code> mounts every component, immediately runs <b>cleanup then setup again</b>, then continues. You will see your <code>console.log</code> twice. This is a <b>test</b>: if your effect survives setup → cleanup → setup, it will also survive the user navigating away and back, or React hiding and re-showing the screen. Production builds do not do this extra cycle.</p>
      <ul>
        <li>Seeing a double fetch in dev is <b>not</b> a bug to "fix" by removing StrictMode. Add cleanup (abort) or use a data library that dedupes.</li>
        <li>An effect that must run only once per <i>user action</i> (a purchase, an analytics "order placed") does not belong in an effect at all. Put it in the event handler.</li>
        <li>Analytics "page viewed" in an effect is fine to run twice in dev; it runs once in production.</li>
      </ul>
      <p>StrictMode also double-invokes component bodies, state initialisers and reducers (to expose impure render code) and, since React 19, re-uses memoised results from the first render on the second one.</p>` },
    { h: 'Fetching in effects: race conditions and AbortController', p: `
      <p>The classic bug: the user types "re", then "rea", then "reac". Three requests fly. The response for "re" is the slowest and arrives <b>last</b>, so the screen shows results for the wrong query. Cleanup solves this because it runs when the query changes.</p>
      <pre><code>useEffect(() =&gt; {
  const controller = new AbortController();
  setStatus('loading');
  fetch('/api/search?q=' + encodeURIComponent(query), { signal: controller.signal })
    .then(r =&gt; { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
    .then(data =&gt; { setResults(data); setStatus('success'); })
    .catch(err =&gt; {
      if (err.name === 'AbortError') return;   // we cancelled it, not a real error
      setStatus('error');
    });
  return () =&gt; controller.abort();            // cancel the old request
}, [query]);</code></pre>
      <p>If your API call cannot be aborted, use an <code>ignore</code> flag: <code>let ignore = false; ... if (!ignore) setResults(data); return () =&gt; { ignore = true; }</code>.</p>
      <p>Even with this, hand-written fetching misses caching, deduping, retries, refetch on focus and shared state. For anything beyond a demo use a data library or a framework loader — see <b>Data fetching</b>.</p>` },
    { h: 'You might not need an effect', p: `
      <p>Most effects in beginner code are really one of these. Replacing them makes the app faster <i>and</i> removes whole classes of bugs.</p>
      <table><tr><th>You wrote</th><th>Do this instead</th></tr>
      <tr><td><code>useEffect(() =&gt; setFullName(first + ' ' + last), [first, last])</code></td><td>Compute during render: <code>const fullName = first + ' ' + last;</code> (useMemo only if truly expensive).</td></tr>
      <tr><td>Effect that resets state when a prop changes (<code>setComment('')</code> when <code>userId</code> changes)</td><td>Give the component a <code>key</code>: <code>&lt;Profile key={userId} /&gt;</code>. React throws the old state away.</td></tr>
      <tr><td>Effect that runs after a click flag becomes true to POST data</td><td>Do the POST in the click/submit handler.</td></tr>
      <tr><td>Effect that calls the parent's <code>onChange</code> after state changed</td><td>Call it in the same handler that sets state, or lift the state up.</td></tr>
      <tr><td>Effect chains: effect A sets state, which triggers effect B, which sets state…</td><td>Calculate everything in one event handler or derive in render.</td></tr>
      <tr><td>Subscribing to an external store with effect + state</td><td><code>useSyncExternalStore</code> (handles tearing and SSR).</td></tr>
      <tr><td>Fetching server data</td><td>TanStack Query / SWR / RTK Query / framework loader / <code>use()</code> with Suspense.</td></tr>
      <tr><td>Adjusting some state when a prop changes</td><td>Store ids instead of copies (e.g. <code>selectedId</code>, not <code>selectedItem</code>) and derive the rest; as a last resort set state <i>during render</i> guarded by a condition.</td></tr></table>
      <p class="note">Good uses of effects: connections and subscriptions, timers, <code>IntersectionObserver</code>, focusing or measuring DOM, controlling non-React libraries (maps, charts, video players), analytics page views, syncing <code>document.title</code> or <code>localStorage</code>.</p>` },
    { h: 'useEffectEvent: reading the latest value without re-syncing', p: `
      <p>Sometimes an effect <i>reads</i> a value but should not <i>restart</i> when it changes. Example: a chat connection must restart when <code>roomId</code> changes, but showing a toast with the current <code>theme</code> when it connects should not reconnect when the theme changes.</p>
      <pre><code>import { useEffect, useEffectEvent } from 'react';

function ChatRoom({ roomId, theme }) {
  const onConnected = useEffectEvent(() =&gt; {
    showToast('Connected', theme);          // always sees the latest theme
  });
  useEffect(() =&gt; {
    const conn = createConnection(roomId);
    conn.on('connected', () =&gt; onConnected());
    conn.connect();
    return () =&gt; conn.disconnect();
  }, [roomId]);                             // theme is not a dependency
}</code></pre>
      <p><b>Status:</b> <code>useEffectEvent</code> was experimental for a long time and became stable in <b>React 19.2</b> (October 2025). Rules: call it only from inside effects (or other effect events), never pass it to child components or put it in dependency arrays. Use <code>eslint-plugin-react-hooks</code> 6+ so the linter understands it. On older React you can emulate it with a ref updated in an effect, but prefer upgrading.</p>` },
    { h: 'useLayoutEffect and useInsertionEffect', p: `
      <table><tr><th>Hook</th><th>When it runs</th><th>Use for</th></tr>
      <tr><td><code>useEffect</code></td><td>After the browser has painted (usually)</td><td>Almost everything.</td></tr>
      <tr><td><code>useLayoutEffect</code></td><td>After DOM updates, <b>before</b> paint, blocks painting</td><td>Measure an element (<code>getBoundingClientRect</code>) and re-position a tooltip before the user sees a flicker.</td></tr>
      <tr><td><code>useInsertionEffect</code></td><td>Before any layout effects, before DOM reads</td><td>Only for CSS-in-JS library authors to inject <code>&lt;style&gt;</code> rules. You will not write it in an app.</td></tr></table>
      <p>Layout effects delay the first paint, so keep them tiny. They do not run on the server; on the server React warns for <code>useLayoutEffect</code> in older versions, so frameworks pattern with an "isomorphic layout effect" or measure only on the client.</p>
      <p>Order you can rely on within one commit: children's effects run before their parents', and the cleanups of effects that changed run before the new setups.</p>` },
    { h: 'Effects, the Compiler and React 19 notes', p: `
      <ul>
        <li><b>React Compiler</b> memoises render work automatically but it does not change what effects mean. Effects still need correct dependencies; the compiler's ESLint rules help find mistakes.</li>
        <li>In React 19 the <b>ref callback</b> can return a cleanup function, which is often neater than an effect for "attach a listener to this DOM node" (see <b>Refs</b>).</li>
        <li><b>Server Components</b> never run effects. Effects exist only in Client Components.</li>
        <li>React 19.2 adds <code>&lt;Activity mode="hidden"&gt;</code>: hidden trees keep state but <b>unmount their effects</b> (cleanup runs) and re-run setup when shown again. Another reason cleanup must be complete.</li>
        <li>Do not make the effect function itself <code>async</code> (it would return a promise, not a cleanup function). Define an inner async function, or use <code>.then()</code>.</li>
      </ul>` },
  ],
  terms: [
    ['Side effect', 'Anything a component does besides computing JSX: network calls, timers, subscriptions, DOM changes outside React, writing storage.'],
    ['Pure render', 'A component that returns the same JSX for the same props, state and context and changes nothing outside itself while rendering.'],
    ['Effect', 'A function passed to <code>useEffect</code>. It runs after render to synchronise with an external system, and may return a cleanup function.'],
    ['Setup / cleanup', 'Setup is the effect body; cleanup is the function it returns. Cleanup runs before the next setup and on removal.'],
    ['Dependency array', 'The list of reactive values an effect reads. When any differs (by <code>Object.is</code>) from the last run, the effect re-synchronises.'],
    ['Reactive value', 'A prop, state, context value, or anything derived from them in the component body. Values defined outside the component are not reactive.'],
    ['Stale closure', 'An effect or callback that "remembers" old props/state because they were left out of the dependency array.'],
    ['StrictMode', 'A development-only wrapper that double-invokes render and effects (setup → cleanup → setup) to expose impure code and missing cleanup.'],
    ['AbortController', 'Browser API to cancel a <code>fetch</code>. Call <code>abort()</code> in cleanup; the promise rejects with <code>AbortError</code>.'],
    ['Race condition', 'Two async operations finish in an unexpected order and the older result overwrites the newer one.'],
    ['useLayoutEffect', 'Effect that runs synchronously after DOM mutations but before the browser paints. Used for measuring and positioning.'],
    ['useInsertionEffect', 'Effect that runs before layout effects, meant for CSS-in-JS libraries injecting style rules.'],
    ['useEffectEvent', 'Hook (stable in React 19.2) that wraps non-reactive logic so an effect can read the latest props/state without re-running.'],
    ['useSyncExternalStore', 'Hook for subscribing to an external store safely, instead of an effect + state.'],
    ['Idempotent effect', 'An effect that gives the same final result however many times setup/cleanup cycles run. StrictMode checks for this.'],
  ],
  links: [
    ['react.dev: Synchronizing with Effects', 'https://react.dev/learn/synchronizing-with-effects'],
    ['react.dev: You Might Not Need an Effect', 'https://react.dev/learn/you-might-not-need-an-effect'],
    ['react.dev: Lifecycle of Reactive Effects', 'https://react.dev/learn/lifecycle-of-reactive-effects'],
    ['react.dev: Separating Events from Effects', 'https://react.dev/learn/separating-events-from-effects'],
    ['react.dev: useEffect reference', 'https://react.dev/reference/react/useEffect'],
    ['react.dev: useEffectEvent', 'https://react.dev/reference/react/useEffectEvent'],
  ],

  arch: [
    {
      id: 'lifecycle', title: 'One render, one effect cycle', vb: [360, 560],
      desc: 'A prop changes (a user picks another chat room). React renders, commits the DOM, runs the <b>old effect\'s cleanup</b>, then the <b>new setup</b>, which talks to the external system. Pick a scenario to see what happens when that system is slow or down.',
      normal: 'Normal: each change flows render → commit → cleanup → setup → connection.',
      labels: { sent: 'changes', done: 'synced', waiting: 'waiting', retry: 'retries', dlq: 'error UI', failed: 'dropped' },
      zones: [{ label: 'Outside React', x: 8, y: 395, w: 344, h: 150, tone: 'ext' }],
      nodes: [
        { id: 'chg', label: 'Prop change', sub: 'roomId = travel', icon: '🖱️', x: 180, y: 36, kind: 'source', rate: 1,
          info: { what: 'A new prop or state value that the effect depends on. Typing, selecting, navigating.', how: ['React compares each dependency with <code>Object.is</code>'], breaks: ['A dependency that is a new object every render makes this fire on every render'] } },
        { id: 'render', label: 'Render', sub: 'pure function', icon: '🧮', x: 180, y: 108, conc: 4, cap: 10,
          info: { what: 'React calls your component. It must not fetch or subscribe here.', see: 'rendering' } },
        { id: 'commit', label: 'Commit DOM', sub: 'then paint', icon: '🧱', x: 180, y: 180, conc: 4, cap: 10,
          info: { what: 'React updates the real DOM. Layout effects run here, before the browser paints. Effects are scheduled for after paint.' } },
        { id: 'cleanup', label: 'Cleanup', sub: 'old effect stops', icon: '🧹', x: 180, y: 252, conc: 3, cap: 8,
          info: { what: 'The function returned by the previous setup runs, with the OLD values in its closure.', breaks: ['Missing cleanup → duplicate listeners, leaked connections, stale responses'] } },
        { id: 'setup', label: 'Setup', sub: 'new effect starts', icon: '▶️', x: 180, y: 324, conc: 3, cap: 6, retries: 2, retryDelay: 1,
          info: { what: 'The effect body runs with the NEW values and starts synchronising with the outside system.', how: ['Errors thrown here go to the nearest error boundary'], see: 'suspense-errors' } },
        { id: 'ext', label: 'Connection', sub: 'server / timer / API', icon: '🔗', x: 180, y: 440, kind: 'ext', conc: 3, cap: 4,
          info: { what: 'The external system: WebSocket, browser API, map widget, subscription.', breaks: ['Slow connect: UI shows old room data for a while', 'Down: setup throws'] } },
        { id: 'err', label: 'Error UI', sub: 'error boundary', icon: '🛑', x: 295, y: 324, kind: 'dlq', queue: true, qmax: 20, w: 96,
          info: { what: 'If setup throws during commit, the nearest error boundary renders its fallback.', see: 'suspense-errors' } },
        { id: 'live', label: 'In sync', sub: 'UI = server state', icon: '✅', x: 180, y: 510, kind: 'store', conc: 10, cap: 30, w: 110,
          info: { what: 'The component and the outside world agree again.' } },
      ],
      links: [
        { from: 'chg', to: 'render', label: 'props' },
        { from: 'render', to: 'commit' },
        { from: 'commit', to: 'cleanup', label: 'after paint' },
        { from: 'cleanup', to: 'setup' },
        { from: 'setup', to: 'ext', sync: true, label: 'connect' },
        { from: 'ext', to: 'live' },
        { from: 'setup', to: 'err', fail: true, label: 'throws' },
      ],
      scenarios: [
        { id: 'fast', label: 'Typing fast ×4', load: 4, desc: '<b>Changes arrive 4× faster</b> (typing in a search box). Every change runs a full cleanup + setup. The connection step is the narrowest part, so work waits. Fix: debounce the value, or only depend on what truly matters.' },
        { id: 'slow', label: 'Slow network', slow: { ext: 0.15 }, desc: '<b>The connection is very slow.</b> Setup waits on the external system; the screen shows the previous state for longer. Show a loading state and cancel the previous request in cleanup.' },
        { id: 'down', label: 'Server down', down: ['ext'], desc: '<b>The server is unreachable.</b> Setup retries, then throws, and the render goes to the <b>error boundary</b> (red). Without a boundary the whole tree unmounts.' },
      ],
    },
    {
      id: 'race', title: 'Search box and the stale response', vb: [360, 470],
      desc: 'Every keystroke starts a request. Fast and slow responses can arrive out of order. With cleanup (abort) the old request is cancelled; without it, the oldest answer may land last and win.',
      normal: 'Normal: requests complete in order and the list updates.',
      labels: { sent: 'keystrokes', done: 'rendered', waiting: 'in flight', retry: 'retries', dlq: 'cancelled', failed: 'dropped' },
      zones: [{ label: 'Network', x: 8, y: 250, w: 344, h: 130, tone: 'ext' }],
      nodes: [
        { id: 'key', label: 'Keystrokes', sub: 'q = re, rea, reac', icon: '⌨️', x: 180, y: 38, kind: 'source', rate: 1.5,
          info: { what: 'Each keystroke changes <code>query</code> and so re-runs the effect.' } },
        { id: 'eff', label: 'Effect', sub: 'fetch + abort', icon: '🔌', x: 180, y: 118, conc: 6, cap: 10, retries: 1, retryDelay: 1,
          info: { what: 'Starts a fetch with an AbortController; cleanup aborts the previous one.', how: ['<code>return () =&gt; controller.abort()</code>'], breaks: ['No abort / ignore flag → stale results overwrite fresh ones'] } },
        { id: 'api', label: 'Search API', sub: 'variable latency', icon: '🌐', x: 180, y: 300, kind: 'ext', conc: 4, cap: 3, maxWait: 6,
          info: { what: 'The server. Latency varies per request, which is exactly what causes out-of-order responses.', breaks: ['429 when typing too fast without debounce'] } },
        { id: 'state', label: 'setResults', sub: 'state update', icon: '📥', x: 180, y: 395, conc: 6, cap: 20,
          info: { what: 'Only the response for the CURRENT query should reach this point.' } },
        { id: 'ui', label: 'Result list', sub: 'what user sees', icon: '📋', x: 180, y: 445, kind: 'store', w: 110, h: 36, conc: 10, cap: 30,
          info: { what: 'The list on screen.' } },
        { id: 'stale', label: 'Cancelled', sub: 'aborted / ignored', icon: '🗑️', x: 295, y: 118, kind: 'dlq', queue: true, qmax: 30, w: 96,
          info: { what: 'Requests dropped by cleanup. This is healthy: it means stale work never reached the UI.' } },
      ],
      links: [
        { from: 'key', to: 'eff', label: 'query' },
        { from: 'eff', to: 'api', sync: true, label: 'GET /search' },
        { from: 'api', to: 'state' },
        { from: 'state', to: 'ui' },
        { from: 'eff', to: 'stale', fail: true, label: 'abort' },
      ],
      scenarios: [
        { id: 'burst', label: 'Fast typist ×3', load: 3, desc: '<b>Many keystrokes per second.</b> The API (3 per second) becomes the bottleneck and requests are rejected or wait. Debounce the input by 250–300 ms so only the final text is searched.' },
        { id: 'slowapi', label: 'API slow', slow: { api: 0.2 }, desc: '<b>The API takes seconds.</b> Many requests are in flight at once; with abort in cleanup only the latest matters.' },
        { id: 'apidown', label: 'API down', down: ['api'], desc: '<b>Every request fails.</b> The effect retries once, then the failure is handled by the cancel/error path. Show an error state with a Retry button.' },
      ],
    },
  ],

  flows: [
    {
      title: 'What React does when a dependency changes', diagram: 'lifecycle',
      steps: [
        { t: 'Something changes', links: ['chg>render'], d: '<p>A parent passes a new <code>roomId</code>, or state is set. React schedules a re-render of the component.</p>' },
        { t: 'Render (pure)', nodes: ['render'], d: '<p>Your function runs with the new values and returns JSX. Effects are <b>not</b> run yet. The closure of this render captures this render\'s <code>roomId</code>.</p>', warn: 'Never start the connection here. Render can run twice or be thrown away.' },
        { t: 'Commit to the DOM', links: ['render>commit'], d: '<p>React updates the DOM. Layout effects (<code>useLayoutEffect</code>) run now, before the browser paints.</p>' },
        { t: 'Browser paints', nodes: ['commit'], d: '<p>The user sees the new screen. Then React runs passive effects, so a slow effect does not delay the first paint.</p>' },
        { t: 'Cleanup of the old effect', links: ['commit>cleanup'], d: '<p>React compares dependencies with the previous render. Because <code>roomId</code> changed, it runs the previous effect\'s cleanup <b>with the old values</b>: <code>disconnect(oldRoom)</code>.</p>', tip: 'Cleanup always runs before the next setup, never after.' },
        { t: 'Setup with new values', links: ['cleanup>setup'], d: '<p>The effect body runs again with the new <code>roomId</code> and returns a new cleanup function.</p>' },
        { t: 'Talk to the outside world', links: ['setup>ext', 'ext>live'], d: '<p>The connection opens; messages arrive; state updates trigger further renders. If an error is thrown during setup, the nearest error boundary takes over.</p>' },
        { t: 'Unmount', nodes: ['cleanup'], d: '<p>When the component leaves the screen (or an <code>&lt;Activity&gt;</code> hides it), the last cleanup runs. Nothing may be left running.</p>' },
      ],
    },
  ],

  options: {
    intro: 'Where should this code live? Most "effect" problems disappear when you choose the right place.',
    cols: ['', 'During render', 'Event handler', 'useEffect', 'useLayoutEffect', 'Data library / use()'],
    rows: [
      ['Runs when', 'Every render', 'User does something', 'Shown + deps change (after paint)', 'Shown + deps change (before paint)', 'Component needs the data'],
      ['Good for', 'Derived values, formatting', 'Submit, save, play, navigate', 'Subscriptions, timers, widgets, title', 'Measure and position DOM', 'Server data, cache, retries'],
      ['Can have side effects?', 'No', 'Yes', 'Yes', 'Yes (keep tiny)', 'Handled for you'],
      ['Needs cleanup?', 'No', 'Rarely', 'Yes', 'Yes', 'Library does it'],
      ['Runs on server (SSR)?', 'Yes', 'No', 'No', 'No', 'Depends'],
      ['Risk', 'Impure code', 'Forgetting loading/error', 'Loops, stale data, races', 'Slows first paint', 'Another dependency'],
    ],
    best: [
      { name: 'Compute in render', when: 'The value can be calculated from props and state. Add <code>useMemo</code> only if profiling shows it is slow.' },
      { name: 'Event handler', when: 'The work is a response to a click, key press or submit. This is where "send to server" belongs.' },
      { name: 'useEffect', when: 'You must keep something outside React in sync while the component is on screen.' },
      { name: 'useLayoutEffect', when: 'You must read layout and change the DOM before the user sees a flicker (tooltips, popovers).' },
      { name: 'Data library', when: 'You are loading and caching server data. It handles races, retries and dedupe so your effect does not have to.' },
    ],
  },
  decide: {
    title: 'Do I need an effect?', start: 'q1',
    nodes: {
      q1: { q: 'Can the value be calculated from existing props or state?', a: [['Yes', 'rRender'], ['No', 'q2']] },
      q2: { q: 'Is the code a response to something the user did (click, submit, key press)?', a: [['Yes', 'rHandler'], ['No', 'q3']] },
      q3: { q: 'Is it loading data from a server?', a: [['Yes', 'rData'], ['No', 'q4']] },
      q4: { q: 'Is it reading from an external store (browser API, third-party store) that notifies changes?', a: [['Yes', 'rSync'], ['No', 'q5']] },
      q5: { q: 'Must it measure layout and change the DOM before paint to avoid a flicker?', a: [['Yes', 'rLayout'], ['No', 'rEffect']] },
      rRender: { r: 'Compute during render', why: 'Derived values need no state and no effect. Use <code>useMemo</code> only when measured slow.' },
      rHandler: { r: 'Event handler', why: 'Run it when the user acts. It runs once per action and has no dependency array.' },
      rData: { r: 'TanStack Query, SWR, a framework loader or use()', why: 'They handle caching, races, retries, dedupe. Raw fetch-in-effect is fine only for learning and tiny cases (with abort).' },
      rSync: { r: 'useSyncExternalStore', why: 'Built for subscribing to external data without tearing, and it works with server rendering.' },
      rLayout: { r: 'useLayoutEffect', why: 'Runs before paint. Keep it small and cheap.' },
      rEffect: { r: 'useEffect with cleanup', why: 'You are synchronising with an external system. Write setup, cleanup and honest dependencies.' },
    },
  },

  cost: {
    intro: 'A <b>performance budget</b> for effects. Each unnecessary effect re-run costs time (and often a network call). Estimate how much work a screen does when users interact.',
    measure: { suffix: ' ms', per: ' per interaction', unit: 'ms' },
    inputs: [
      { id: 'changes', label: 'Dependency changes per interaction', min: 1, max: 50, val: 6, unit: '' },
      { id: 'effms', label: 'Cost of one effect run (setup + cleanup)', min: 1, max: 100, val: 5, unit: 'ms' },
      { id: 'net', label: 'Network round-trip if effect fetches', min: 20, max: 1500, val: 300, log: true, unit: 'ms' },
    ],
    plans: [
      { name: 'Fetch on every keystroke', note: 'no debounce, no abort', items: [
        { label: 'Effect runs', unit: 'ms', price: 1, qty: v => v.changes * v.effms },
        { label: 'Requests started (all hit the network)', unit: 'ms of server time', price: 1, qty: v => v.changes * v.net * 0.3 },
      ] },
      { name: 'Debounced + abort', note: 'only the settled value is fetched', items: [
        { label: 'Effect runs (one after the pause)', unit: 'ms', price: 1, qty: v => v.effms },
        { label: 'Single request', unit: 'ms of server time', price: 1, qty: v => v.net * 0.3 },
      ] },
      { name: 'Data library (cached)', note: 'cache hit on repeated queries', items: [
        { label: 'Effect-free: subscription work', unit: 'ms', price: 1, qty: v => v.effms * 0.5 },
        { label: 'Network for cache misses (about 1 in 4)', unit: 'ms of server time', price: 1, qty: v => v.net * 0.3 * 0.25 * Math.min(v.changes, 3) },
      ] },
    ],
    tips: [
      'Every <code>useEffect</code> that runs on every render is a bug until proven otherwise. Check for object/function dependencies that change identity each render.',
      'Debounce input-driven effects (250–300 ms) and abort the previous request in cleanup.',
      'Prefer a data library: cached results mean <b>zero</b> effect work and zero network on repeat visits.',
      'Measure with the React DevTools Profiler: "Why did this render?" and effect timing show real cost, not guesses.',
    ],
  },

  playground: [
    {
      title: 'Watch setup and cleanup run',
      desc: 'Open the Console. Change the room, then unmount and mount. Cleanup always runs <b>before</b> the next setup. The playground uses a production React build, so there is no StrictMode double-run; the "Remount" button simulates what StrictMode does in development.',
      try: ['Switch rooms and read the log order.', 'Click "Re-render": nothing logs because <code>[roomId]</code> did not change.', 'Remove <code>[roomId]</code> from the array: now it logs on every render.', 'Use "Remount (simulate StrictMode)" to see setup → cleanup → setup.'],
      code: `const { useState, useEffect } = React;

function Room({ roomId }) {
  useEffect(() => {
    console.log('SETUP   connect to ' + roomId);
    return () => console.log('CLEANUP disconnect from ' + roomId);
  }, [roomId]);
  return <p>In room: <b>{roomId}</b></p>;
}

function App() {
  const [roomId, setRoomId] = useState('general');
  const [show, setShow] = useState(true);
  const [n, setN] = useState(0);
  const [k, setK] = useState(0);
  return (
    <div style={{ fontFamily: 'sans-serif', display: 'grid', gap: 8 }}>
      <select value={roomId} onChange={e => setRoomId(e.target.value)}>
        <option>general</option><option>travel</option><option>food</option>
      </select>
      <button onClick={() => setShow(s => !s)}>{show ? 'Unmount' : 'Mount'}</button>
      <button onClick={() => setN(n + 1)}>Re-render ({n})</button>
      <button onClick={() => setK(k + 1)}>Remount (simulate StrictMode)</button>
      {show && <Room key={k} roomId={roomId} />}
    </div>
  );
}`,
    },
    {
      title: 'Race condition: stale search results',
      desc: 'A fake search API answers after a random delay, so responses arrive out of order. Type quickly with the guard <b>off</b> and watch the wrong result win. Turn the guard on: cleanup sets <code>ignore = true</code> for old requests.',
      try: ['Type "react" fast with the guard off. Does the final list match the box?', 'Turn the guard on and repeat.', 'Add a 300 ms debounce with setTimeout inside the effect (and clear it in cleanup).'],
      code: `const { useState, useEffect } = React;

function fakeSearch(q) {
  const delay = 200 + Math.random() * 1200;
  return new Promise(res => setTimeout(() => res('results for "' + q + '" (took ' + Math.round(delay) + ' ms)'), delay));
}

function App() {
  const [q, setQ] = useState('');
  const [result, setResult] = useState('');
  const [guard, setGuard] = useState(false);

  useEffect(() => {
    if (!q) { setResult(''); return; }
    let ignore = false;
    fakeSearch(q).then(r => {
      console.log('arrived: ' + r + (guard && ignore ? '  -> ignored' : ''));
      if (!(guard && ignore)) setResult(r);
    });
    return () => { ignore = true; };
  }, [q, guard]);

  return (
    <div style={{ fontFamily: 'sans-serif', display: 'grid', gap: 8 }}>
      <input placeholder="type quickly…" value={q} onChange={e => setQ(e.target.value)} />
      <label><input type="checkbox" checked={guard} onChange={e => setGuard(e.target.checked)} /> ignore stale responses</label>
      <p>Showing: <b>{result || '—'}</b></p>
      <p style={{ color: '#666' }}>Box says: "{q}"</p>
    </div>
  );
}`,
    },
    {
      title: 'Timer, stale closure and functional updates',
      desc: 'An interval started in an effect. With <code>[]</code> and <code>setCount(count + 1)</code> the closure is stuck at 0. A functional update fixes it without adding a dependency.',
      try: ['Select "stale" mode: the counter sticks at 1.', 'Select "functional": it counts up.', 'Select "dependency": it works but restarts the timer every second (see the log).'],
      code: `const { useState, useEffect } = React;

function Ticker({ mode }) {
  const [count, setCount] = useState(0);
  useEffect(() => {
    console.log('start timer (' + mode + ')');
    const id = setInterval(() => {
      if (mode === 'functional') setCount(c => c + 1);
      else setCount(count + 1);          // reads the count of THIS render
    }, 1000);
    return () => { console.log('stop timer'); clearInterval(id); };
  }, mode === 'dependency' ? [mode, count] : [mode]);
  return <h2>{count}</h2>;
}

function App() {
  const [mode, setMode] = useState('stale');
  return (
    <div style={{ fontFamily: 'sans-serif' }}>
      {['stale', 'functional', 'dependency'].map(m => (
        <label key={m} style={{ marginRight: 12 }}>
          <input type="radio" checked={mode === m} onChange={() => setMode(m)} /> {m}
        </label>
      ))}
      <Ticker key={mode} mode={mode} />
    </div>
  );
}`,
    },
  ],

  build: {
    intro: 'Build a small, correct "online status + live search" screen with a Vite project: one subscription effect, one fetch effect with abort, and the lint rules that keep you honest.',
    arch: 'Vite + React + ESLint. Two components: <code>OnlineBadge</code> (browser events, cleanup) and <code>Search</code> (debounce, AbortController).',
    steps: [
      { t: 'Create the project', d: 'Vite is the standard way to start a plain React single-page app. Create React App is deprecated.',
        shell: 'npm create vite@latest effects-lab -- --template react\ncd effects-lab\nnpm install\nnpm run dev' },
      { t: 'Turn on the hooks lint rules', d: 'The Vite template already includes <code>eslint-plugin-react-hooks</code>. Make sure exhaustive-deps is an error, not a warning, so nobody ignores it.',
        config: '// eslint.config.js (flat config, excerpt)\nimport reactHooks from \'eslint-plugin-react-hooks\';\n\nexport default [\n  {\n    plugins: { \'react-hooks\': reactHooks },\n    rules: {\n      \'react-hooks/rules-of-hooks\': \'error\',\n      \'react-hooks/exhaustive-deps\': \'error\',\n    },\n  },\n];' },
      { t: 'A subscription with cleanup', d: 'Listen to the browser online/offline events. Setup adds listeners, cleanup removes them.',
        code: '// src/OnlineBadge.jsx\nimport { useEffect, useState } from \'react\';\n\nexport function OnlineBadge() {\n  const [online, setOnline] = useState(navigator.onLine);\n  useEffect(() => {\n    const on = () => setOnline(true);\n    const off = () => setOnline(false);\n    window.addEventListener(\'online\', on);\n    window.addEventListener(\'offline\', off);\n    return () => {\n      window.removeEventListener(\'online\', on);\n      window.removeEventListener(\'offline\', off);\n    };\n  }, []);\n  return <span>{online ? \'Online\' : \'Offline\'}</span>;\n}' },
      { t: 'A debounced, abortable search', d: 'Debounce the typed text, then fetch with an AbortController and handle loading, error and empty states.',
        code: '// src/Search.jsx\nimport { useEffect, useState } from \'react\';\n\nexport function Search() {\n  const [text, setText] = useState(\'\');\n  const [query, setQuery] = useState(\'\');\n  const [state, setState] = useState({ status: \'idle\', items: [] });\n\n  useEffect(() => {                       // debounce\n    const t = setTimeout(() => setQuery(text), 300);\n    return () => clearTimeout(t);\n  }, [text]);\n\n  useEffect(() => {\n    if (!query) return;\n    const controller = new AbortController();\n    setState(s => ({ ...s, status: \'loading\' }));\n    fetch(\'/api/search?q=\' + encodeURIComponent(query), { signal: controller.signal })\n      .then(r => { if (!r.ok) throw new Error(\'HTTP \' + r.status); return r.json(); })\n      .then(items => setState({ status: items.length ? \'success\' : \'empty\', items }))\n      .catch(e => { if (e.name !== \'AbortError\') setState({ status: \'error\', items: [] }); });\n    return () => controller.abort();\n  }, [query]);\n\n  return (\n    <div>\n      <input value={text} onChange={e => setText(e.target.value)} />\n      {state.status === \'loading\' && <p>Loading…</p>}\n      {state.status === \'error\' && <p role="alert">Something went wrong.</p>}\n      {state.status === \'empty\' && <p>No results.</p>}\n      <ul>{state.items.map(i => <li key={i.id}>{i.name}</li>)}</ul>\n    </div>\n  );\n}' },
      { t: 'Prove the cleanup works', d: 'Temporarily wrap the app in StrictMode (the Vite template already does) and check that the Network tab shows cancelled requests, the console shows no warnings, and unplugging the network flips the badge.',
        test: '# manual checks\n1. Open DevTools > Network, type "reac" quickly: earlier requests show (cancelled).\n2. Toggle DevTools > Network > Offline: badge shows Offline.\n3. Unmount OnlineBadge (conditional render): no listener leak in DevTools > Performance monitor > JS event listeners.' },
    ],
    verify: [
      'No ESLint errors for <code>react-hooks/exhaustive-deps</code>.',
      'In dev (StrictMode) the console shows each effect twice but the screen behaves the same.',
      'Typing "react" quickly sends one request after the pause, earlier ones are cancelled.',
    ],
  },

  pitfalls: [
    { t: 'Infinite loop', symptom: 'The tab freezes, "Maximum update depth exceeded", or the network tab shows endless requests.', cause: 'The effect sets state that it also depends on, or lists an object/array created in render as a dependency (new identity each time).', fix: 'Move the object inside the effect, depend on primitives, use a functional update, or memoise the value. Ask whether the effect is needed at all.' },
    { t: 'Missing cleanup', symptom: 'Duplicate event handlers, a memory leak, warnings after navigating away, messages from a previous room.', cause: 'Setup adds a listener/interval/subscription and nothing removes it.', fix: 'Always return a cleanup that mirrors setup. StrictMode exposes this immediately in development.' },
    { t: 'Stale closure', symptom: 'A timer or listener keeps using an old value (counter stuck at 1).', cause: 'The dependency array omits a value the effect reads.', fix: 'Add the dependency, use functional state updates, or <code>useEffectEvent</code> for non-reactive reads. Never suppress the lint rule.' },
    { t: 'Fetch race condition', symptom: 'The list shows results for the previous search.', cause: 'Out-of-order responses, no abort or ignore flag.', fix: 'AbortController in cleanup, or an <code>ignore</code> flag, or a data library.' },
    { t: 'Effect used to derive state', symptom: 'A flash of wrong UI, double renders, bugs when two states drift apart.', cause: '<code>useEffect(() =&gt; setX(f(y)), [y])</code> renders once with the old X, then again.', fix: 'Compute during render: <code>const x = f(y)</code>.' },
    { t: 'Async effect function', symptom: 'Warning "An effect function must not return anything besides a function".', cause: '<code>useEffect(async () =&gt; ...)</code> returns a Promise.', fix: 'Call an inner <code>async function load()</code> inside the effect, or use <code>.then</code>.' },
    { t: '"Fixing" StrictMode double-fetch by removing StrictMode', symptom: 'Bugs only appear in production later (Activity, navigation, Fast Refresh).', cause: 'The real bug (no cleanup) is still there.', fix: 'Keep StrictMode. Make the effect idempotent and cancellable.' },
    { t: 'Purchase or analytics event in an effect', symptom: 'Order placed twice in development or after remount.', cause: 'One-time user actions placed in a re-runnable effect.', fix: 'Put it in the event handler that caused it.' },
  ],

  checklist: [
    'Every effect synchronises with an <b>external</b> system; derived values are computed in render.',
    'Every effect has a cleanup that fully undoes setup (listener, timer, connection, fetch).',
    '<code>react-hooks/exhaustive-deps</code> is an error in CI and no dependency is silenced with a comment.',
    'No object or function created in render is listed as a dependency without memoisation.',
    'Fetching in effects (if any) aborts or ignores stale responses and handles loading, error and empty states.',
    'One-off user actions (submit, purchase) live in event handlers, not effects.',
    'StrictMode is on in development and the app behaves identically after setup → cleanup → setup.',
    'Server data goes through a data library or framework loader, not hand-written effects.',
  ],
  quiz: [
    { q: 'What is useEffect mainly for?', a: ['Computing derived values', 'Synchronising a component with an external system', 'Running code on every click', 'Replacing useState'], c: 1, why: 'Effects connect components to things outside React: servers, timers, browser APIs, non-React widgets.' },
    { q: 'When does the cleanup function run?', a: ['Only on unmount', 'Before the next setup and on unmount', 'After every render, before paint', 'Never in development'], c: 1, why: 'Cleanup runs before the effect re-runs with new dependencies and when the component is removed.' },
    { q: 'Why does an effect log twice in development?', a: ['A React bug', 'StrictMode runs setup → cleanup → setup to test your cleanup', 'The browser calls it twice', 'The dependency array is wrong'], c: 1, why: 'It is intentional and development-only. Production does not do this.' },
    { q: 'You want to reset a comment box when userId changes. Best approach?', a: ['useEffect that calls setComment(\'\')', 'Give the component key={userId}', 'Store comment in localStorage', 'useLayoutEffect'], c: 1, why: 'A changed key makes React discard the old component state, no effect needed.' },
    { q: 'Which dependency array runs the effect after EVERY render?', a: ['[]', '[value]', 'No array at all', '[null]'], c: 2, why: 'Omitting the array means "after every render".' },
    { q: 'How do you avoid showing the response of an old request?', a: ['Increase the timeout', 'Abort (or ignore) the previous request in cleanup', 'Use setTimeout', 'Call the API twice'], c: 1, why: 'Cleanup runs when the query changes; aborting makes the stale response harmless.' },
    { q: 'The lint rule complains about a missing dependency. Best response?', a: ['Add // eslint-disable-next-line', 'Remove the value from the effect or add it, or use a functional update / useEffectEvent', 'Wrap in setTimeout', 'Turn off the rule'], c: 1, why: 'Fix the cause; suppressing creates stale closures.' },
  ],
  related: ['refs', 'memo-hooks', 'custom-hooks', 'data-fetching', 'rendering'],
});
BOOK.add({
  id: 'refs', part: 5, order: 2, icon: '📌', minutes: 30,
  title: 'Refs & the DOM',
  tagline: 'useRef for values that must not cause renders, for DOM nodes, and for talking to child components.',
  summary: 'A <b>ref</b> is a box (<code>{ current: value }</code>) that React keeps for you between renders. Changing it does <b>not</b> re-render. Use it for two jobs: remembering things that are not part of the picture (timer ids, previous values) and <b>reaching a real DOM element</b> (focus an input, scroll, measure, play a video).',
  analogy: 'State is the <b>whiteboard in a shop window</b>: change it and everyone outside sees a new picture (a re-render). A ref is a <b>sticky note in the back office</b>: you can scribble on it any time, it never changes what customers see, and it is still there tomorrow.',
  points: [
    '<code>useRef(initial)</code> returns the <b>same object every render</b>. Read and write <code>ref.current</code> in event handlers and effects, <b>not during render</b>.',
    'Changing a ref does not trigger a render. If the screen must update, use state.',
    '<code>&lt;input ref={inputRef} /&gt;</code> fills <code>inputRef.current</code> with the DOM node after commit (and <code>null</code> when removed).',
    '<b>React 19:</b> <code>ref</code> is a normal prop for function components, so <code>forwardRef</code> is no longer needed (it still works).',
    '<b>Ref callbacks</b> (<code>ref={el =&gt; ...}</code>) can return a cleanup function in React 19. They run again if the function identity changes.',
    '<code>useImperativeHandle</code> lets a child expose a small, intentional API (<code>focus()</code>, <code>reset()</code>) instead of its whole DOM node.',
    'Prefer props and state. Reach for refs only for things React cannot express declaratively: focus, scroll, selection, media playback, measuring, third-party widgets.',
  ],
  read: [
    { h: 'useRef: a value that survives renders but does not cause one', p: `
      <pre><code>function Stopwatch() {
  const [now, setNow] = useState(0);
  const intervalRef = useRef(null);          // survives re-renders

  function start() {
    intervalRef.current = setInterval(() =&gt; setNow(n =&gt; n + 1), 100);
  }
  function stop() {
    clearInterval(intervalRef.current);       // same id as when we started
  }
  return &lt;&gt;&lt;p&gt;{now}&lt;/p&gt;&lt;button onClick={start}&gt;Start&lt;/button&gt;&lt;button onClick={stop}&gt;Stop&lt;/button&gt;&lt;/&gt;;
}</code></pre>
      <p>A plain <code>let id</code> variable would be reset on every render. State would work but would cause a pointless re-render each time you store the id. A ref is the right tool: <b>mutable, persistent, invisible to rendering</b>.</p>
      <table><tr><th></th><th>useState</th><th>useRef</th></tr>
      <tr><td>Returns</td><td><code>[value, setValue]</code></td><td><code>{ current }</code></td></tr>
      <tr><td>Changing it</td><td>Triggers a re-render</td><td>Does not</td></tr>
      <tr><td>Update style</td><td>Immutable, via setter</td><td>Mutate <code>current</code> directly</td></tr>
      <tr><td>Read during render?</td><td>Yes</td><td>Avoid (value may be stale or unpredictable)</td></tr>
      <tr><td>Use for</td><td>Anything shown on screen</td><td>Timer ids, previous value, DOM nodes, "is mounted" flags, instances of non-React objects</td></tr></table>
      <p class="note"><b>Rule:</b> do not write or read <code>ref.current</code> during rendering, except to initialise it once (<code>if (ref.current === null) ref.current = new Thing()</code>). That keeps render pure and predictable.</p>` },
    { h: 'Refs to DOM elements', p: `
      <pre><code>function SearchBox() {
  const inputRef = useRef(null);
  useEffect(() =&gt; { inputRef.current.focus(); }, []);   // focus when shown
  return (
    &lt;&gt;
      &lt;input ref={inputRef} placeholder="Search…" /&gt;
      &lt;button onClick={() =&gt; inputRef.current.select()}&gt;Select text&lt;/button&gt;
    &lt;/&gt;
  );
}</code></pre>
      <p>React sets <code>inputRef.current</code> to the DOM node <b>when it commits</b> the element, and back to <code>null</code> when the element is removed. So the ref is <code>null</code> during the first render and inside conditionally rendered parts. Use it in <b>event handlers and effects</b>, and guard with <code>?.</code> if the element may not exist.</p>
      <p><b>What refs are good for:</b> focus, scroll into view, text selection, play/pause media, measuring size, triggering animations through the Web Animations API, integrating a chart/map library. <b>What they are not for:</b> setting text, classes or styles by hand. If you write <code>el.textContent = ...</code> yourself, React and you will fight.</p>` },
    { h: 'Ref callbacks, lists of refs and React 19 cleanup', p: `
      <p>Instead of an object you can pass a <b>function</b> to <code>ref</code>. React calls it with the node when attached and with <code>null</code> when detached (React 18). In <b>React 19</b> the function may return a <b>cleanup function</b>; then React calls that instead of passing <code>null</code>.</p>
      <pre><code>&lt;div
  ref={(node) =&gt; {
    const obs = new ResizeObserver(() =&gt; console.log(node.offsetWidth));
    obs.observe(node);
    return () =&gt; obs.disconnect();       // React 19: runs on detach
  }}
/&gt;</code></pre>
      <p><b>Careful:</b> an inline arrow creates a new function every render, so React detaches and re-attaches each time. Wrap it in <code>useCallback</code> when that matters. (The React Compiler does this for you.) In React 19 an implicit-return arrow like <code>ref={el =&gt; (x = el)}</code> would be treated as a cleanup function by TypeScript; use braces so nothing is returned.</p>
      <p><b>Many elements:</b> you cannot call <code>useRef</code> in a loop. Use one ref holding a <code>Map</code> and a ref callback per item:</p>
      <pre><code>const itemsRef = useRef(new Map());
{items.map(item =&gt; (
  &lt;li key={item.id} ref={(node) =&gt; {
    itemsRef.current.set(item.id, node);
    return () =&gt; itemsRef.current.delete(item.id);
  }}&gt;{item.name}&lt;/li&gt;
))}
// later: itemsRef.current.get(id).scrollIntoView()</code></pre>` },
    { h: 'Passing a ref to your own component: React 19 vs forwardRef', p: `
      <p>Custom components do not expose their DOM node by default. <b>React 18 and earlier</b> needed <code>forwardRef</code>:</p>
      <pre><code>// React 18 style
const FancyInput = forwardRef(function FancyInput(props, ref) {
  return &lt;input ref={ref} className="fancy" {...props} /&gt;;
});</code></pre>
      <p><b>React 19:</b> <code>ref</code> is just a prop for function components:</p>
      <pre><code>// React 19 style
function FancyInput({ ref, ...props }) {
  return &lt;input ref={ref} className="fancy" {...props} /&gt;;
}
// usage is identical: &lt;FancyInput ref={inputRef} /&gt;</code></pre>
      <p><code>forwardRef</code> still works in 19 but is expected to be deprecated in a future version; a codemod is available. Class components do not receive <code>ref</code> as a prop (it points to the instance). The playground in this book runs React 18.3, so its examples use <code>forwardRef</code>.</p>` },
    { h: 'useImperativeHandle: expose a small API, not the whole node', p: `
      <p>Sometimes the parent should be able to say "focus" or "reset" but must not be able to change your input's styles or value behind your back. <code>useImperativeHandle</code> customises what the ref gives the parent.</p>
      <pre><code>function Field({ ref }) {                  // React 19
  const inputRef = useRef(null);
  useImperativeHandle(ref, () =&gt; ({
    focus() { inputRef.current.focus(); },
    clear() { inputRef.current.value = ''; },
  }), []);
  return &lt;input ref={inputRef} /&gt;;
}
// parent: fieldRef.current.focus()</code></pre>
      <p>Use it sparingly. Most "the parent wants to call the child" problems are better solved by <b>lifting state up</b>, passing a prop (<code>autoFocus</code>, <code>resetKey</code>) or using a <code>key</code>. Imperative handles are right for media players, editors, maps, scrollers and form fields.</p>` },
    { h: 'Measuring layout and portals', p: `
      <p><b>Measuring:</b> read size and position with <code>getBoundingClientRect()</code> inside <code>useLayoutEffect</code> (before paint, so users never see a jump) and store the result in <b>state</b> so the UI can use it. For continuous changes use <code>ResizeObserver</code> in a ref callback or effect.</p>
      <pre><code>const ref = useRef(null);
const [height, setHeight] = useState(0);
useLayoutEffect(() =&gt; {
  setHeight(ref.current.getBoundingClientRect().height);
}, [text]);</code></pre>
      <p><b>Portals</b> (<code>createPortal(children, domNode)</code> from <code>react-dom</code>) render a child into another DOM place such as <code>document.body</code>: modals, tooltips, toasts that must escape <code>overflow: hidden</code> or <code>z-index</code> traps. The portal child stays in the React tree: it still receives context and its events <b>bubble through React parents</b>, not DOM parents. Refs work normally: <code>ref</code> on an element inside a portal points to the real node wherever it lives.</p>
      <p>A common combo: a ref on the trigger button measures where to place the portal popup; a ref inside the popup is focused when it opens and focus is returned to the trigger when it closes.</p>` },
    { h: 'Patterns: previous value, latest callback, "is mounted"', p: `
      <ul>
        <li><b>Previous value</b> – store in a ref inside an effect: <code>useEffect(() =&gt; { prev.current = value; })</code> and read <code>prev.current</code> during the <i>next</i> render. (A deliberate, documented exception to "do not read refs in render".)</li>
        <li><b>Latest callback</b> – keep a ref to the newest handler so a long-lived listener always calls it without re-subscribing. In React 19.2+ prefer <code>useEffectEvent</code>.</li>
        <li><b>Instance of a non-React object</b> – a chart or map created once: initialise lazily and destroy in effect cleanup.</li>
        <li><b>Do not</b> use refs to hold data the UI shows, and do not mirror state into a ref "to avoid re-renders" unless you can prove it is correct.</li>
        <li><b>Do not</b> use <code>document.getElementById</code> in components; refs are scoped, SSR-safe and survive duplicate ids.</li>
      </ul>` },
    { h: 'Escape hatch etiquette (and flushSync)', p: `
      <p>Refs let you break React's declarative rules, so stay in your lane:</p>
      <ul>
        <li>Only <b>read</b> DOM facts (size, scroll, focus) and call <b>non-destructive</b> methods (<code>focus</code>, <code>scrollIntoView</code>, <code>play</code>).</li>
        <li>Never manually add or remove DOM nodes that React manages; React will crash trying to remove something that is gone.</li>
        <li>If you set state and need the DOM updated <i>immediately</i> afterwards (for example to scroll to a just-added list item), React batches updates, so the DOM is old on the next line. Use an effect that depends on the new data, or <code>flushSync(() =&gt; setItems(...))</code> from <code>react-dom</code> as a last resort.</li>
        <li>Accessibility: after you move focus programmatically, make sure it is where a keyboard or screen-reader user expects it.</li>
      </ul>` },
  ],
  terms: [
    ['Ref', 'A plain object <code>{ current }</code> that React preserves between renders. Mutating it does not re-render.'],
    ['useRef', 'Hook that creates (once) and returns the same ref object on every render.'],
    ['DOM ref', 'A ref attached to a host element (<code>&lt;div ref={r}&gt;</code>); <code>r.current</code> becomes the real DOM node after commit.'],
    ['Ref callback', 'A function passed as <code>ref</code>. Called with the node on attach and (React 18) with <code>null</code> on detach; in React 19 it may return a cleanup.'],
    ['forwardRef', 'React 18 helper to let a function component receive a <code>ref</code>. Unnecessary in React 19 where ref is a prop.'],
    ['ref as a prop', 'React 19 change: function components receive <code>ref</code> in their props like any other prop.'],
    ['useImperativeHandle', 'Hook to decide which methods/values a parent sees on your component\'s ref.'],
    ['Portal', '<code>createPortal(child, container)</code>: render child into a different DOM node while staying in the same React tree.'],
    ['useLayoutEffect', 'Effect that runs after DOM updates but before paint; used to measure layout.'],
    ['ResizeObserver', 'Browser API that notifies when an element\'s size changes; wire it in a ref callback or effect.'],
    ['flushSync', 'From <code>react-dom</code>: forces React to apply pending updates synchronously. Rare escape hatch.'],
    ['Uncontrolled input', 'An input whose value lives in the DOM; you read it through a ref or <code>FormData</code> instead of state.'],
    ['Imperative vs declarative', 'Declarative: describe the UI for the current state. Imperative: give step-by-step commands (<code>node.focus()</code>). Refs are the imperative escape hatch.'],
  ],
  links: [
    ['react.dev: Referencing Values with Refs', 'https://react.dev/learn/referencing-values-with-refs'],
    ['react.dev: Manipulating the DOM with Refs', 'https://react.dev/learn/manipulating-the-dom-with-refs'],
    ['react.dev: useRef', 'https://react.dev/reference/react/useRef'],
    ['react.dev: useImperativeHandle', 'https://react.dev/reference/react/useImperativeHandle'],
    ['react.dev: createPortal', 'https://react.dev/reference/react-dom/createPortal'],
    ['React 19 release notes: ref as a prop', 'https://react.dev/blog/2024/12/05/react-19'],
  ],

  arch: [
    {
      id: 'refstate', title: 'Ref write vs state update', vb: [360, 500],
      desc: 'One click handler does two things at once: it writes a ref and it sets state. Follow both paths. The ref path ends immediately with <b>no render</b>. The state path goes through the update queue, a render and a DOM commit.',
      normal: 'Normal: both paths complete; only the state path re-renders.',
      labels: { sent: 'clicks', done: 'finished', waiting: 'queued', retry: 'retries', dlq: 'errors', failed: 'dropped' },
      zones: [{ label: 'React', x: 8, y: 150, w: 344, h: 340, tone: 'net' }],
      nodes: [
        { id: 'click', label: 'Click', sub: 'user event', icon: '🖱️', x: 180, y: 38, kind: 'source', rate: 1.2,
          info: { what: 'Any event: click, scroll, keypress, timer tick.' } },
        { id: 'handler', label: 'Handler', sub: 'does both', icon: '🎛️', x: 180, y: 110, fanout: true, conc: 6, cap: 20,
          info: { what: 'Event handler that writes <code>ref.current</code> and calls <code>setState</code>.' } },
        { id: 'ref', label: 'ref.current', sub: 'mutate in place', icon: '📝', x: 90, y: 200, conc: 6, cap: 30,
          info: { what: 'Direct mutation. Instant, synchronous, invisible to React.', how: ['Persisting values: timer ids, previous values, DOM nodes'], breaks: ['Showing a ref value in JSX: screen does not update until something else re-renders'] } },
        { id: 'quiet', label: 'No render', sub: 'screen unchanged', icon: '🤫', x: 90, y: 290, kind: 'store', conc: 10, cap: 40,
          info: { what: 'Nothing visible happens. That is the point of a ref.' } },
        { id: 'queue', label: 'State queue', sub: 'batched updates', icon: '📬', x: 270, y: 200, kind: 'queue', queue: true, qmax: 20, cap: 6,
          info: { what: 'setState does not change the variable now; it queues an update. React batches updates from one event.' } },
        { id: 'render', label: 'Render', sub: 'component runs', icon: '🧮', x: 270, y: 290, conc: 3, cap: 5,
          info: { what: 'The component function runs again with the new state.', see: 'rendering' } },
        { id: 'dom', label: 'DOM commit', sub: 'screen updates', icon: '🧱', x: 270, y: 380, kind: 'store', conc: 6, cap: 20,
          info: { what: 'React updates the DOM and then fills/clears refs for changed elements.' } },
      ],
      links: [
        { from: 'click', to: 'handler' },
        { from: 'handler', to: 'ref', label: 'write' },
        { from: 'handler', to: 'queue', label: 'setState' },
        { from: 'ref', to: 'quiet' },
        { from: 'queue', to: 'render' },
        { from: 'render', to: 'dom' },
      ],
      scenarios: [
        { id: 'spam', label: 'Rapid clicks ×5', load: 5, desc: '<b>5× the events.</b> The ref path stays instant. The state path queues updates (batched) and renders at its own pace. This is why scroll position or mouse coordinates that do not affect the UI belong in refs.' },
        { id: 'slowrender', label: 'Slow render', slow: { render: 0.15 }, desc: '<b>The component is expensive.</b> The queue grows and the UI feels laggy, while ref writes are unaffected. Writing to a ref is not the fix for slow renders; memoise or split the component.' },
        { id: 'crash', label: 'Render throws', down: ['render'], desc: '<b>A render error.</b> State updates cannot complete, but the ref path keeps working (and lies to you: the UI is not in sync). Add an error boundary.' },
      ],
    },
  ],

  flows: [
    {
      title: 'From click to a ref and a state update', diagram: 'refstate',
      steps: [
        { t: 'Event fires', links: ['click>handler'], d: '<p>React calls your handler. Handlers see the values of the render they belong to (state is a snapshot), but <code>ref.current</code> is always the current mutable value.</p>' },
        { t: 'Write the ref', links: ['handler>ref', 'ref>quiet'], d: '<p><code>timerRef.current = id</code>. It happens immediately, nothing is scheduled, nothing re-renders.</p>' },
        { t: 'Queue the state update', links: ['handler>queue'], d: '<p><code>setCount(c =&gt; c + 1)</code> adds an update to React\'s queue. Several updates in the same event are batched into one render (automatic batching, React 18+).</p>' },
        { t: 'Render and commit', links: ['queue>render', 'render>dom'], d: '<p>React renders the component with the new state, diffs the result and updates the DOM. Then it <b>attaches refs</b> to new elements and sets old ones to <code>null</code>.</p>', tip: 'This is why DOM refs are only reliable in effects and handlers, never in the render body.' },
        { t: 'Effects run', nodes: ['dom'], d: '<p>Layout effects and effects run after commit; here <code>inputRef.current</code> is the real node and you can call <code>focus()</code> or measure it.</p>' },
      ],
    },
  ],

  options: {
    intro: 'Where should a changing value live? Choose by <b>"does the screen depend on it?"</b>',
    cols: ['', 'useState', 'useRef', 'Plain variable (outside)', 'useReducer / context', 'DOM (uncontrolled input)'],
    rows: [
      ['Triggers render', 'Yes', 'No', 'No', 'Yes', 'No'],
      ['Survives re-render', 'Yes', 'Yes', 'Yes (module-wide)', 'Yes', 'Yes'],
      ['Per component instance', 'Yes', 'Yes', 'No: shared by all', 'Per provider', 'Per element'],
      ['Read in render', 'Safe', 'Avoid', 'Avoid', 'Safe', 'Not applicable'],
      ['Typical content', 'Form values, toggles, lists', 'Timer id, previous value, DOM node', 'Constants, caches', 'Shared app state', 'File input, quick forms'],
    ],
    best: [
      { name: 'useState', when: 'The value changes what the user sees.' },
      { name: 'useRef', when: 'You need to remember something between renders that is not shown, or you need a DOM node.' },
      { name: 'Ref callback', when: 'You attach observers/listeners to a node and want a built-in cleanup, or you have a dynamic list of nodes.' },
      { name: 'useImperativeHandle', when: 'A reusable component needs a tiny command API (focus, play, reset) for its parent.' },
      { name: 'Uncontrolled input + FormData', when: 'You only need the values on submit; avoids state for every keystroke.' },
    ],
  },
  decide: {
    title: 'State, ref or something else?', start: 'q1',
    nodes: {
      q1: { q: 'Does the user need to SEE a change when this value changes?', a: [['Yes', 'rState'], ['No', 'q2']] },
      q2: { q: 'Is it a DOM element you need to focus, scroll, measure or play?', a: [['Yes', 'q3'], ['No', 'q4']] },
      q3: { q: 'Do you need to expose that to a parent component?', a: [['Yes', 'rImp'], ['No', 'rDom']] },
      q4: { q: 'Is it a timer id, previous value, or an instance of a non-React object for this component?', a: [['Yes', 'rRef'], ['No', 'rVar']] },
      rState: { r: 'useState (or useReducer)', why: 'Anything that affects the output belongs in state so React re-renders.' },
      rImp: { r: 'ref prop + useImperativeHandle', why: 'Expose a small API such as <code>focus()</code>. In React 19 take <code>ref</code> as a prop; in 18 use forwardRef.' },
      rDom: { r: 'useRef + ref={...}', why: 'Use the node inside effects and event handlers, not during render.' },
      rRef: { r: 'useRef', why: 'Persistent, mutable, no re-render. Initialise once; clean up in an effect.' },
      rVar: { r: 'Module-level variable or constant', why: 'If it is shared by all instances and not reactive, a variable outside the component is fine.' },
    },
  },

  cost: {
    intro: 'A render budget: how many extra re-renders does it cost if you use state instead of a ref for a value the UI does not show (for example scroll position or mouse coordinates)?',
    measure: { suffix: ' ms', per: ' of render work per second', unit: 'ms' },
    inputs: [
      { id: 'events', label: 'Events per second (scroll / mousemove)', min: 1, max: 120, val: 60, unit: '/s' },
      { id: 'ms', label: 'Render time of the component', min: 0.2, max: 20, val: 3, unit: 'ms' },
      { id: 'kids', label: 'Child components that re-render with it', min: 0, max: 200, val: 30, unit: '' },
    ],
    plans: [
      { name: 'State for every event', note: 'setX on each scroll/mouse event', items: [
        { label: 'Parent renders', unit: 'ms', price: 1, qty: v => v.events * v.ms },
        { label: 'Children re-rendered (0.1 ms each)', unit: 'ms', price: 0.1, qty: v => v.events * v.kids },
      ] },
      { name: 'Ref (no render)', note: 'store in ref.current, read in handlers', noBest: false, items: [
        { label: 'Ref writes', unit: 'ms', price: 0.001, qty: v => v.events },
      ] },
      { name: 'State, throttled to 10/s', note: 'only when UI must follow', items: [
        { label: 'Parent renders', unit: 'ms', price: 1, qty: v => Math.min(10, v.events) * v.ms },
        { label: 'Children re-rendered (0.1 ms each)', unit: 'ms', price: 0.1, qty: v => Math.min(10, v.events) * v.kids },
      ] },
    ],
    tips: [
      'A 16 ms frame budget is easily blown by re-rendering a big tree on every scroll or mousemove event.',
      'Ref is only the right choice if the screen does not need the value. If it does, throttle or use <code>useDeferredValue</code> / <code>useTransition</code>.',
      'Often the better fix is CSS (<code>position: sticky</code>, scroll-snap, <code>:hover</code>) and no JavaScript at all.',
    ],
  },

  playground: [
    {
      title: 'Ref vs state: who triggers a render?',
      desc: 'Two counters. The state counter re-renders the component (watch the render count and the Console). The ref counter changes silently; its value only shows up when something else causes a render.',
      try: ['Click the ref button several times: the screen does not change. Then click "Just re-render".', 'Click the state button: render count goes up.', 'Try showing <code>renders.current</code> in JSX: it lags by one render.'],
      code: `const { useState, useRef } = React;

function App() {
  const [stateCount, setStateCount] = useState(0);
  const refCount = useRef(0);
  const renders = useRef(0);
  const [, force] = useState(0);
  renders.current += 1;
  console.log('render #' + renders.current);

  return (
    <div style={{ fontFamily: 'sans-serif', display: 'grid', gap: 8 }}>
      <button onClick={() => setStateCount(c => c + 1)}>State clicks: {stateCount}</button>
      <button onClick={() => { refCount.current += 1; console.log('ref is now ' + refCount.current); }}>
        Ref clicks (silent)
      </button>
      <button onClick={() => force(x => x + 1)}>Just re-render</button>
      <p>ref value shown at last render: <b>{refCount.current}</b></p>
    </div>
  );
}`,
    },
    {
      title: 'DOM refs: focus, scroll and measure',
      desc: 'A ref to an input (focus/select), a ref to a long list (scroll to the end) and a layout measurement stored in state before paint.',
      try: ['Click "Focus + select".', 'Click "Scroll to bottom".', 'Resize the text length and watch the measured height update.', 'Replace useLayoutEffect with useEffect and compare how the badge appears.'],
      code: `const { useState, useRef, useLayoutEffect } = React;

function App() {
  const inputRef = useRef(null);
  const listRef = useRef(null);
  const boxRef = useRef(null);
  const [text, setText] = useState('Edit me and I will be measured.');
  const [height, setHeight] = useState(0);

  useLayoutEffect(() => {
    setHeight(Math.round(boxRef.current.getBoundingClientRect().height));
  }, [text]);

  return (
    <div style={{ fontFamily: 'sans-serif', display: 'grid', gap: 8 }}>
      <input ref={inputRef} defaultValue="hello" />
      <button onClick={() => { inputRef.current.focus(); inputRef.current.select(); }}>Focus + select</button>

      <div ref={listRef} style={{ height: 70, overflow: 'auto', border: '1px solid #ccc' }}>
        {Array.from({ length: 20 }, (_, i) => <div key={i}>Row {i + 1}</div>)}
      </div>
      <button onClick={() => { listRef.current.scrollTop = listRef.current.scrollHeight; }}>Scroll to bottom</button>

      <textarea value={text} onChange={e => setText(e.target.value)} rows={2} />
      <div ref={boxRef} style={{ width: 160, background: '#eef' }}>{text}</div>
      <p>Measured height: <b>{height}px</b></p>
    </div>
  );
}`,
    },
    {
      title: 'forwardRef + useImperativeHandle',
      desc: 'The child exposes only <code>focus()</code> and <code>shake()</code> to the parent. In React 19 you would write <code>function Field({ ref })</code> and drop forwardRef; this playground runs React 18.3 so it uses forwardRef.',
      try: ['Call the child methods from the parent buttons.', 'Add a <code>clear()</code> method.', 'Try reading <code>fieldRef.current.value</code>: it is undefined because the node is not exposed.'],
      code: `const { useRef, useImperativeHandle, forwardRef, useState } = React;

const Field = forwardRef(function Field(props, ref) {
  const inputRef = useRef(null);
  const [shaking, setShaking] = useState(false);
  useImperativeHandle(ref, () => ({
    focus() { inputRef.current.focus(); },
    shake() { setShaking(true); setTimeout(() => setShaking(false), 400); },
  }), []);
  return (
    <input ref={inputRef} placeholder={props.label}
      style={{ padding: 6, border: '2px solid ' + (shaking ? 'crimson' : '#999'),
               transform: shaking ? 'translateX(6px)' : 'none', transition: 'transform .1s' }} />
  );
});

function App() {
  const fieldRef = useRef(null);
  return (
    <div style={{ fontFamily: 'sans-serif', display: 'grid', gap: 8 }}>
      <Field ref={fieldRef} label="Email" />
      <button onClick={() => fieldRef.current.focus()}>Focus child</button>
      <button onClick={() => fieldRef.current.shake()}>Shake child (invalid!)</button>
      <button onClick={() => console.log(Object.keys(fieldRef.current))}>Log what the ref exposes</button>
    </div>
  );
}`,
    },
  ],

  build: {
    intro: 'Build a reusable <code>TextField</code> with an imperative <code>focus()</code>, a modal portal that traps focus on open, and a measured auto-growing textarea.',
    arch: 'Vite React app: <code>TextField</code> (ref as a prop), <code>Modal</code> (portal + focus return), <code>AutoGrow</code> (ref + layout effect).',
    steps: [
      { t: 'Create the project', d: 'A fresh Vite app with React 19.',
        shell: 'npm create vite@latest refs-lab -- --template react\ncd refs-lab\nnpm install\nnpm ls react   # should show 19.x' },
      { t: 'TextField with ref as a prop (React 19)', d: 'No forwardRef. The parent can focus the real input.',
        code: '// src/TextField.jsx\nexport function TextField({ label, ref, ...rest }) {\n  return (\n    <label>\n      {label}\n      <input ref={ref} {...rest} />\n    </label>\n  );\n}\n\n// usage\n// const ref = useRef(null);\n// <TextField label="Name" ref={ref} />  then ref.current.focus()' },
      { t: 'Modal with a portal and focus return', d: 'Render into <code>document.body</code>, focus the dialog when it opens, return focus to the trigger on close. Native <code>&lt;dialog&gt;</code> with <code>showModal()</code> gives focus trapping for free.',
        code: '// src/Modal.jsx\nimport { useEffect, useRef } from \'react\';\nimport { createPortal } from \'react-dom\';\n\nexport function Modal({ open, onClose, children }) {\n  const dialogRef = useRef(null);\n  useEffect(() => {\n    const d = dialogRef.current;\n    if (open && !d.open) d.showModal();\n    if (!open && d.open) d.close();\n  }, [open]);\n  return createPortal(\n    <dialog ref={dialogRef} onClose={onClose}>\n      {children}\n      <button onClick={onClose}>Close</button>\n    </dialog>,\n    document.body\n  );\n}' },
      { t: 'AutoGrow textarea', d: 'Measure <code>scrollHeight</code> in a layout effect so there is no flicker.',
        code: '// src/AutoGrow.jsx\nimport { useLayoutEffect, useRef } from \'react\';\n\nexport function AutoGrow({ value, onChange }) {\n  const ref = useRef(null);\n  useLayoutEffect(() => {\n    const el = ref.current;\n    el.style.height = \'auto\';\n    el.style.height = el.scrollHeight + \'px\';\n  }, [value]);\n  return <textarea ref={ref} value={value} onChange={onChange} rows={1} />;\n}' },
      { t: 'Test it', d: 'A React Testing Library test that checks focus moves.',
        test: '// src/TextField.test.jsx (Vitest + @testing-library/react)\nimport { render } from \'@testing-library/react\';\nimport { createRef } from \'react\';\nimport { TextField } from \'./TextField\';\n\ntest(\'parent can focus the input\', () => {\n  const ref = createRef();\n  const { getByLabelText } = render(<TextField label="Name" ref={ref} />);\n  ref.current.focus();\n  expect(getByLabelText(\'Name\')).toHaveFocus();\n});' },
    ],
    verify: [
      'Pressing a "Focus" button focuses the real input of <code>TextField</code>.',
      'Opening the modal traps Tab inside it and closing returns focus to the opener.',
      'The textarea grows with its content without a visible jump.',
    ],
  },

  pitfalls: [
    { t: 'Reading ref.current during render', symptom: 'Values are one render behind or <code>null</code>; behaviour differs between dev and prod.', cause: 'Refs are mutated outside React\'s control; DOM refs are attached only after commit.', fix: 'Read refs in event handlers and effects. Use state for anything that affects output.' },
    { t: 'Ref is null', symptom: '<code>Cannot read properties of null (reading \'focus\')</code>.', cause: 'The element is conditionally rendered, or you used the ref before commit.', fix: 'Use it in an effect/handler after the element exists; guard with <code>ref.current?.focus()</code>.' },
    { t: 'Putting UI data in a ref', symptom: 'The screen does not update after a change.', cause: 'Mutating a ref does not trigger a render.', fix: 'Use state for anything displayed.' },
    { t: 'Passing ref to a function component without support', symptom: 'Warning: "Function components cannot be given refs" (React 18).', cause: 'The component does not use <code>forwardRef</code> (or in 19 does not accept <code>ref</code> in props).', fix: 'React 19: destructure <code>ref</code> and pass it on. React 18: wrap in forwardRef.' },
    { t: 'Manual DOM edits fighting React', symptom: 'Random "Failed to execute removeChild" errors or text that reverts.', cause: 'Code changes nodes React owns through a ref or <code>innerHTML</code>.', fix: 'Let React render it; use refs only to read or call safe methods. Give third-party widgets their own empty container.' },
    { t: 'Inline ref callback re-fires every render', symptom: 'Observers recreated constantly; "ref called with null then node" on every render.', cause: 'A new function identity each render makes React detach and reattach.', fix: 'Wrap in <code>useCallback</code> (or rely on React Compiler) when setup is expensive.' },
    { t: 'Overusing useImperativeHandle', symptom: 'Parents call child methods all over; hard to follow data flow.', cause: 'Imperative commands replace props and state.', fix: 'Prefer lifting state or passing props; keep the imperative API tiny.' },
  ],

  checklist: [
    'Anything the user sees comes from state or props, never from a ref.',
    'Refs are read/written only in event handlers and effects (except one-time lazy init).',
    'DOM nodes are used for focus/scroll/measure/media, not to rewrite content.',
    'Effects that create observers or widgets clean them up (or use a React 19 ref-callback cleanup).',
    'Reusable components forward <code>ref</code> (prop in 19, forwardRef in 18) to the right element.',
    'Imperative handles expose the smallest possible API.',
    'Focus is managed for modals, popovers and route changes (accessibility).',
    'Portals are used for overlays; z-index and overflow problems are solved without hacks.',
  ],
  quiz: [
    { q: 'What happens when you assign to ref.current?', a: ['Component re-renders', 'Nothing is re-rendered; the value just changes', 'React throws', 'State is reset'], c: 1, why: 'Refs are mutable and invisible to React\'s rendering.' },
    { q: 'When is a DOM ref (inputRef.current) available?', a: ['During the first render', 'After the element is committed to the DOM', 'Only after a re-render', 'Never in function components'], c: 1, why: 'React attaches refs at commit time; use them in effects and handlers.' },
    { q: 'React 19: how does a function component receive a ref?', a: ['Only via forwardRef', 'As a normal prop named ref', 'Through context', 'It cannot'], c: 1, why: 'ref is a regular prop for function components in React 19.' },
    { q: 'Best tool for storing a setInterval id between renders?', a: ['useState', 'useRef', 'A global variable', 'useMemo'], c: 1, why: 'It must persist but should not trigger a render.' },
    { q: 'What does useImperativeHandle do?', a: ['Makes a component faster', 'Customises the value a parent gets from a ref', 'Creates a portal', 'Replaces useEffect'], c: 1, why: 'It exposes a limited imperative API instead of the DOM node.' },
    { q: 'A modal must escape a parent with overflow: hidden. Use…', a: ['position: fixed only', 'createPortal into document.body', 'useRef', 'dangerouslySetInnerHTML'], c: 1, why: 'Portals render in another DOM place while keeping React context and event bubbling.' },
    { q: 'When should you measure an element and position a tooltip to avoid flicker?', a: ['In render', 'In useLayoutEffect', 'In a setTimeout', 'On the server'], c: 1, why: 'Layout effects run after DOM changes but before paint.' },
  ],
  related: ['effects', 'custom-hooks', 'components-props', 'accessibility', 'react-19'],
});
BOOK.add({
  id: 'memo-hooks', part: 5, order: 3, icon: '🧠', minutes: 30,
  title: 'useMemo, useCallback, memo & the Compiler',
  tagline: 'Referential equality, when memoisation helps, when it hurts, and how React Compiler does it for you.',
  summary: 'Memoisation means <b>remembering the result of work so you do not repeat it</b>. React gives you <code>useMemo</code> (remember a value), <code>useCallback</code> (remember a function) and <code>memo</code> (skip re-rendering a component when props are equal). They only help when <b>equality</b> works: React compares with <code>Object.is</code>, and objects and functions are new on every render. The <b>React Compiler</b> now adds most of this automatically.',
  analogy: 'A <b>tiffin service</b> cooks the same dal for regular customers. If your order is identical to yesterday ("same props"), they hand you the box already made. If you change even one ingredient they cook fresh. But keeping a kitchen of pre-made boxes costs space and effort, so it only pays for dishes that are slow to cook and ordered again and again.',
  points: [
    'Every render creates <b>new objects, arrays and functions</b>. <code>{} === {}</code> is false, so "same-looking" props are "different" to React.',
    '<code>memo(Component)</code> skips a re-render if all props are <code>Object.is</code>-equal. It is useless if you pass a fresh object or function each time.',
    '<code>useMemo(() =&gt; compute(a), [a])</code> caches a <b>value</b>; <code>useCallback(fn, [a])</code> caches a <b>function</b> (it is <code>useMemo(() =&gt; fn)</code>).',
    'Memoisation is a <b>performance optimisation, not a correctness tool</b>. Your code must work if React forgets the cache.',
    '<b>Measure first</b> with the React DevTools Profiler. Most components are fast enough; extra memo adds code and bugs.',
    'Before memo, try <b>moving state down</b> or <b>passing children</b>: they remove re-renders without any hook.',
    '<b>React Compiler</b> (stable 1.0, October 2025) memoises components and hooks at build time, so in new code you rarely write these by hand.',
  ],
  read: [
    { h: 'Why re-renders happen and why they are usually fine', p: `
      <p>A component re-renders when its <b>state changes</b>, when its <b>parent re-renders</b>, or when a <b>context</b> it reads changes. By default, when a parent renders, <b>all children render too</b>, even if their props did not change. That sounds wasteful but rendering is just calling functions; React then only touches the DOM if the output differs. A typical component renders in well under a millisecond.</p>
      <p>You need to act only when you can <b>see</b> slowness: typing lags, scrolling stutters, the Profiler shows a render taking tens of milliseconds. Then pick the cheapest fix, in this order:</p>
      <ol>
        <li><b>Move state down</b>: put the fast-changing state (input text) in a small child component so the big sibling does not re-render.</li>
        <li><b>Lift content up / use children</b>: <code>&lt;Layout&gt;{expensiveTree}&lt;/Layout&gt;</code> — the <code>children</code> element was created by the parent and is the same object, so React skips it when Layout's own state changes.</li>
        <li><b>Virtualise</b> long lists (render only visible rows).</li>
        <li><b>Memoise</b> (<code>memo</code>, <code>useMemo</code>, <code>useCallback</code>) — or let the Compiler do it.</li>
      </ol>` },
    { h: 'Referential equality: the one idea behind it all', p: `
      <pre><code>const a = { id: 1 };
const b = { id: 1 };
a === b;                 // false  (two different objects)
Object.is(a, a);         // true   (same object)
(() =&gt; 1) === (() =&gt; 1); // false  (two different functions)</code></pre>
      <p>React uses <code>Object.is</code> for props in <code>memo</code> and for dependency arrays. Primitives (numbers, strings, booleans) compare by value, so they are safe. Objects, arrays and functions compare by <b>identity</b>.</p>
      <pre><code>function Parent() {
  const [n, setN] = useState(0);
  const style = { color: 'red' };            // new object every render
  const onSave = () =&gt; save(n);              // new function every render
  return &lt;Child style={style} onSave={onSave} /&gt;;  // memo(Child) still re-renders
}</code></pre>
      <p>Stabilise the identity (with <code>useMemo</code>/<code>useCallback</code>, or by moving <code>style</code> outside the component) <b>and</b> wrap the child in <code>memo</code>. One without the other does nothing.</p>` },
    { h: 'memo: skip re-rendering a child', p: `
      <pre><code>const Row = memo(function Row({ item, onSelect }) {
  console.log('render row', item.id);
  return &lt;li onClick={() =&gt; onSelect(item.id)}&gt;{item.name}&lt;/li&gt;;
});</code></pre>
      <p>When the parent re-renders, React compares each prop of <code>Row</code> with the previous one. If all are equal, it <b>reuses the previous output</b>. Notes:</p>
      <ul>
        <li>State inside the memoised component and context it reads still cause renders.</li>
        <li><code>children</code> is a prop too, and JSX creates a new element each time, so a memoised component that receives JSX children is not skipped.</li>
        <li>A custom comparison function <code>memo(C, areEqual)</code> exists but is easy to get wrong (forgetting a prop causes stale UI). Avoid it.</li>
        <li>It is worth it for components that are <b>expensive to render</b> and <b>re-rendered often with the same props</b>: list rows, chart panels, tree nodes.</li>
      </ul>` },
    { h: 'useMemo and useCallback', p: `
      <pre><code>// cache an expensive calculation
const visible = useMemo(() =&gt; filterAndSort(products, query), [products, query]);

// cache a function so a memoised child sees the same prop
const handleSelect = useCallback((id) =&gt; setSelected(id), []);

// cache an object passed to context or a child
const value = useMemo(() =&gt; ({ user, logout }), [user, logout]);</code></pre>
      <p><b>When it is worth it:</b></p>
      <ul>
        <li>The calculation is measurably slow (about 1 ms or more in the Profiler with realistic data, e.g. filtering 5,000 rows).</li>
        <li>The value is a <b>prop of a memo child</b> or a <b>dependency</b> of another hook/effect, and its identity matters.</li>
        <li>The value is the <b>context value</b> of a provider with many consumers.</li>
      </ul>
      <p><b>When it is wasted:</b> small arithmetic, string formatting, a handler passed to a plain DOM element (<code>&lt;button onClick&gt;</code> does not care about identity), a callback passed to a child that is not memoised. Memoisation itself has a cost: storing the cache, comparing dependencies, extra code to read.</p>
      <p class="note"><b>Setters from useState are already stable</b> and so is <code>dispatch</code>; you never need to wrap them or list them for identity reasons (the linter knows).</p>` },
    { h: 'How it goes wrong', p: `
      <ul>
        <li><b>Wrong or missing dependencies</b> → the cached value or function is <i>stale</i> (old state). The linter catches most cases.</li>
        <li><b>Memo with an unstable prop</b> → you paid the comparison cost and never skipped anything. Profile with "Why did this render?".</li>
        <li><b>Mutating</b> an object and calling the setter with the same reference → React sees "equal" and does nothing. Always create new arrays/objects when updating state.</li>
        <li><b>Memoising everything</b> → noisy code, slower first render, more memory, and the real bottleneck (a huge list, a network waterfall) untouched.</li>
        <li><b>Relying on memo for correctness</b> (for example "this effect must run only once because the function is memoised"). React may discard caches; use a ref or fix the design.</li>
        <li><b>Expensive work during render</b> inside a memoised child still runs on first render: memo does not make the first paint faster.</li>
      </ul>` },
    { h: 'React Compiler: automatic memoisation', p: `
      <p><b>React Compiler</b> is a build-time tool (a Babel plugin, <code>babel-plugin-react-compiler</code>) that analyses your components and hooks and inserts fine-grained memoisation for you: values, functions and JSX elements are cached when their inputs are unchanged. It reached a stable <b>1.0</b> in October 2025 and works with React 19 (and 17/18 with a small runtime package and a <code>target</code> setting).</p>
      <p>What changes for you:</p>
      <ul>
        <li>New code can usually <b>skip manual <code>useMemo</code>/<code>useCallback</code>/<code>memo</code></b>. Existing manual memoisation is left alone and is still honoured.</li>
        <li>It can memoise things hooks cannot, such as work after an early <code>return</code> and individual JSX elements.</li>
        <li>You still must follow the <b>Rules of React</b>: pure render, no mutating props/state, hooks at the top level. The compiler <b>skips (bails out of) components</b> that break the rules instead of breaking them, so they just stay unoptimised.</li>
        <li>Use <code>eslint-plugin-react-hooks</code> (recommended config in v6+) to see which patterns the compiler cannot handle.</li>
        <li>Adoption options: whole project; per directory; or opt-in mode with <code>compilationMode: 'annotation'</code> and a <code>'use memo'</code> directive; opt a component out with <code>'use no memo'</code>.</li>
        <li>It is not magic: it does not make a slow algorithm fast, shrink a 10,000-row list, or fix network waterfalls.</li>
      </ul>
      <pre><code>// vite.config.js
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react({ babel: { plugins: [['babel-plugin-react-compiler', {}]] } })],
});</code></pre>
      <p>Check it is working: React DevTools shows a <b>"Memo ✨"</b> badge next to compiled components.</p>` },
    { h: 'A practical strategy for 2026', p: `
      <ol>
        <li>Write straightforward, pure components. Keep state close to where it is used.</li>
        <li>Enable the <b>React Compiler</b> for new projects (Vite or Next.js both support it).</li>
        <li>Profile real slowness with the DevTools Profiler (record, interact, read the flame graph; "Highlight updates" shows renders).</li>
        <li>Fix structural causes first: state placement, children-as-props, list virtualisation, splitting context.</li>
        <li>Only then add manual <code>memo</code> / <code>useMemo</code> on hot spots, with a comment explaining the measurement.</li>
        <li>For slow input-driven renders, use <code>useDeferredValue</code> or <code>useTransition</code> (see <b>Performance</b>) instead of memo.</li>
      </ol>` },
  ],
  terms: [
    ['Memoisation', 'Caching the result of a computation and reusing it when the inputs are the same.'],
    ['Referential equality', 'Two values are equal only if they are the same object in memory (<code>Object.is</code>). Two identical-looking objects are not equal.'],
    ['Object.is', 'The comparison React uses for props and dependency arrays. Like <code>===</code> but treats <code>NaN</code> as equal to itself and distinguishes +0 / -0.'],
    ['memo', 'Higher-order component that skips re-rendering when props are shallowly equal to the previous props.'],
    ['useMemo', 'Hook that caches a computed value until its dependencies change.'],
    ['useCallback', 'Hook that caches a function identity until its dependencies change.'],
    ['Re-render', 'Calling a component function again to produce new output. Cheap; not the same as updating the DOM.'],
    ['Profiler', 'React DevTools tab (and <code>&lt;Profiler&gt;</code> component) that records render timing and causes.'],
    ['React Compiler', 'Build-time optimiser that automatically memoises components and hooks. Stable 1.0 in late 2025.'],
    ['Rules of React', 'Pure components, immutable props/state, hooks only at top level. The compiler relies on them.'],
    ['Bail out', 'When the compiler or React skips work: compiler skips unsafe components; React skips a render if state is set to the same value.'],
    ['Stale closure', 'A cached function that captured old state because its dependency list was incomplete.'],
    ['List virtualisation', 'Rendering only the visible rows of a long list (react-window, TanStack Virtual).'],
    ['useDeferredValue', 'Hook that lets a slow part of the UI lag behind a fast-changing value so typing stays smooth.'],
  ],
  links: [
    ['react.dev: useMemo', 'https://react.dev/reference/react/useMemo'],
    ['react.dev: useCallback', 'https://react.dev/reference/react/useCallback'],
    ['react.dev: memo', 'https://react.dev/reference/react/memo'],
    ['React Compiler: introduction', 'https://react.dev/learn/react-compiler'],
    ['React Compiler: installation', 'https://react.dev/learn/react-compiler/installation'],
    ['react.dev: React Developer Tools / Profiler', 'https://react.dev/learn/react-developer-tools'],
  ],

  arch: [
    {
      id: 'memoflow', title: 'Parent renders: which children re-render?', vb: [360, 520],
      desc: 'A parent holds state and passes props to three children. A plain child always re-renders. A <code>memo</code> child with stable props is skipped. A <code>memo</code> child that gets a new function each time is <b>not</b> skipped. Items = renders requested; "completed" = actual child renders.',
      normal: 'Normal: the parent renders; the memo child with stable props is skipped (see the "skipped" counter).',
      labels: { sent: 'state changes', done: 'child renders', waiting: 'waiting', retry: 'retries', dlq: 'skipped', failed: 'dropped' },
      zones: [{ label: 'Parent re-render', x: 8, y: 100, w: 344, h: 400, tone: 'net' }],
      nodes: [
        { id: 'chg', label: 'State change', sub: 'setCount / typing', icon: '⌨️', x: 180, y: 36, kind: 'source', rate: 1.2,
          info: { what: 'Typing, a click, a timer. Anything that changes the parent state.' } },
        { id: 'parent', label: 'Parent', sub: 'renders, passes props', icon: '👪', x: 180, y: 130, fanout: true, conc: 6, cap: 12,
          info: { what: 'Re-runs and creates new objects/functions for its children (unless memoised or compiled).', see: 'rendering' } },
        { id: 'plain', label: 'Plain child', sub: 'no memo', icon: '🧩', x: 65, y: 230, w: 96, conc: 3, cap: 5,
          info: { what: 'Always re-renders when the parent does.' } },
        { id: 'memo', label: 'memo child', sub: 'stable props', icon: '🛡️', x: 180, y: 230, w: 96, conc: 3, cap: 5,
          info: { what: 'Props are Object.is-equal, so React reuses the last result.', how: ['<code>memo(Child)</code> plus primitive props or memoised objects'] } },
        { id: 'memo2', label: 'memo + new fn', sub: 'unstable prop', icon: '🐛', x: 295, y: 230, w: 96, conc: 3, cap: 5,
          info: { what: 'A fresh <code>onSave</code> function each render defeats memo. Fix with useCallback or the Compiler.', breaks: ['The most common memo mistake'] } },
        { id: 'skip', label: 'Skipped', sub: 'reused output', icon: '⏭️', x: 180, y: 330, kind: 'dlq', queue: true, qmax: 40, w: 96,
          info: { what: 'Renders that memo avoided.' } },
        { id: 'work', label: 'Expensive work', sub: 'sort / chart', icon: '🏋️', x: 65, y: 330, w: 96, conc: 2, cap: 3,
          info: { what: 'The costly part of the plain child (for example sorting 5,000 rows each render).', see: 'performance' } },
        { id: 'work2', label: 'Expensive work', sub: 'same, memo2', icon: '🏋️', x: 295, y: 330, w: 96, conc: 2, cap: 3,
          info: { what: 'The same cost, wasted because memo did not help.' } },
        { id: 'dom', label: 'DOM diff', sub: 'commit changes', icon: '🧱', x: 180, y: 440, kind: 'store', conc: 10, cap: 30,
          info: { what: 'React compares outputs and updates only what differs. Cheap compared with rendering.' } },
      ],
      links: [
        { from: 'chg', to: 'parent', label: 'render' },
        { from: 'parent', to: 'plain' }, { from: 'parent', to: 'memo' }, { from: 'parent', to: 'memo2' },
        { from: 'plain', to: 'work' }, { from: 'memo2', to: 'work2' },
        { from: 'memo', to: 'skip', label: 'props equal' },
        { from: 'work', to: 'dom', via: [[65, 400], [150, 400]] }, { from: 'work2', to: 'dom', via: [[295, 400], [210, 400]] },
      ],
      scenarios: [
        { id: 'type', label: 'Fast typing ×4', load: 4, desc: '<b>Every keystroke re-renders the parent.</b> The plain and unstable-memo children both pay for expensive work 4× more often and start to queue; the stable memo child is skipped for free.' },
        { id: 'heavy', label: 'Child is heavy', slow: { work: 0.15, work2: 0.15 }, desc: '<b>The expensive work is 6× slower.</b> Work piles up in the two children that did not skip. Memoisation (or moving state down) is justified here, because a real bottleneck exists.' },
        { id: 'crash', label: 'Plain child crashes', down: ['plain'], desc: '<b>A child throws.</b> Memoisation has nothing to do with correctness: errors still need a boundary.' },
      ],
    },
  ],

  flows: [
    {
      title: 'What happens on one keystroke', diagram: 'memoflow',
      steps: [
        { t: 'State changes in the parent', links: ['chg>parent'], d: '<p><code>setQuery(text)</code> schedules a re-render of the parent component.</p>' },
        { t: 'Parent function runs again', nodes: ['parent'], d: '<p>Every variable in the body is recreated: arrays, objects and arrow functions get <b>new identities</b> (unless the Compiler or hooks cache them).</p>' },
        { t: 'React renders the children', links: ['parent>plain', 'parent>memo', 'parent>memo2'], d: '<p>By default React renders every child element the parent returns. For a <code>memo</code> child it first compares props.</p>' },
        { t: 'memo with equal props: skip', links: ['memo>skip'], d: '<p>Same primitives, same object and function identities → <code>Object.is</code> equal → React reuses the previous output and does not even call the component.</p>', tip: 'This is the only case where memo saves work.' },
        { t: 'memo with a new function: no skip', links: ['parent>memo2', 'memo2>work2'], d: '<p>The prop <code>onSave</code> is a new function so props differ. The child renders and does its expensive work after all.</p>', warn: 'Wrapping in memo without stabilising props costs comparison time and gains nothing.' },
        { t: 'Commit', links: ['work>dom', 'work2>dom'], d: '<p>React diffs the outputs and updates only changed DOM nodes. The DOM work is usually the cheap part.</p>' },
      ],
    },
  ],

  options: {
    intro: 'Ways to stop wasted work, from cheapest to most involved.',
    cols: ['', 'Move state down', 'children as props', 'memo', 'useMemo', 'useCallback', 'React Compiler'],
    rows: [
      ['Skips', 'Whole subtree', 'Subtree owned by parent', 'A component render', 'A calculation', 'Function identity', 'Components, values, JSX automatically'],
      ['Code added', 'Restructure', 'Restructure', 'Wrapper', 'Hook + deps', 'Hook + deps', 'Build plugin'],
      ['Risk', 'None', 'None', 'Useless if props unstable', 'Stale deps', 'Stale deps', 'Skips rule-breaking components'],
      ['Needs equality?', 'No', 'No', 'Yes', 'Yes (deps)', 'Yes (deps)', 'Handled'],
      ['Use first?', 'Yes', 'Yes', 'No: measure', 'No: measure', 'Only for memo children / deps', 'Yes for new apps'],
    ],
    best: [
      { name: 'Move state down', when: 'A fast-changing state (input) is re-rendering a big, unrelated tree.' },
      { name: 'React Compiler', when: 'New or modern codebase on React 19 (or 17/18 with the runtime). Default choice for memoisation.' },
      { name: 'memo + useCallback', when: 'Without the Compiler, a measured-slow child gets a function or object prop from a parent that re-renders often.' },
      { name: 'useMemo', when: 'A measured-slow calculation, or an object whose identity is a dependency or a context value.' },
    ],
  },
  decide: {
    title: 'Should I memoise this?', start: 'q1',
    nodes: {
      q1: { q: 'Is something actually slow or janky (measured in the Profiler)?', a: [['Yes', 'q2'], ['No / not sure', 'rNone']] },
      q2: { q: 'Can you move the fast-changing state into a smaller component or pass children instead?', a: [['Yes', 'rStruct'], ['No', 'q3']] },
      q3: { q: 'Is the React Compiler enabled?', a: [['Yes', 'rCompiler'], ['No', 'q4']] },
      q4: { q: 'Is the slowness inside a calculation (not the render of a child)?', a: [['Yes', 'rMemo'], ['No, a child re-renders needlessly', 'rComp']] },
      rNone: { r: 'Do nothing', why: 'Most renders are cheap. Premature memoisation adds bugs and noise.' },
      rStruct: { r: 'Restructure first', why: 'Moving state down or using children removes renders with zero hooks.' },
      rCompiler: { r: 'Let the Compiler handle it; fix rule violations', why: 'Check the DevTools "Memo" badge and ESLint compiler rules. Add manual memo only for gaps you measured.' },
      rMemo: { r: 'useMemo around the calculation', why: 'Dependencies must list every input. Consider also making the algorithm faster or paginating.' },
      rComp: { r: 'memo(Child) + stable props (useCallback / useMemo)', why: 'You need both parts. Verify in the Profiler that the child now skips.' },
    },
  },

  cost: {
    intro: 'A <b>render budget</b>: total render time per user interaction with and without memoisation. Numbers are editable; measure your own components with the Profiler.',
    measure: { suffix: ' ms', per: ' per interaction', unit: 'ms' },
    inputs: [
      { id: 'rows', label: 'Rows in the list', min: 10, max: 5000, val: 500, log: true, unit: 'rows' },
      { id: 'rowms', label: 'Render time per row', min: 0.01, max: 1, val: 0.05, unit: 'ms' },
      { id: 'changed', label: 'Rows whose props really change', min: 1, max: 50, val: 1, unit: 'rows' },
    ],
    plans: [
      { name: 'No memoisation', note: 'all rows re-render', items: [
        { label: 'Row renders', unit: 'ms', price: 1, qty: v => v.rows * v.rowms },
      ] },
      { name: 'memo rows + stable props', note: 'only changed rows render', items: [
        { label: 'Props comparison (0.002 ms per row)', unit: 'ms', price: 0.002, qty: v => v.rows },
        { label: 'Changed rows render', unit: 'ms', price: 1, qty: v => Math.min(v.rows, v.changed) * v.rowms },
      ] },
      { name: 'memo rows, unstable function prop', note: 'common mistake', noBest: true, items: [
        { label: 'Props comparison', unit: 'ms', price: 0.002, qty: v => v.rows },
        { label: 'All rows render anyway', unit: 'ms', price: 1, qty: v => v.rows * v.rowms },
      ] },
      { name: 'Virtualised list (30 visible rows)', note: 'render only what is visible', items: [
        { label: 'Visible row renders', unit: 'ms', price: 1, qty: v => Math.min(30, v.rows) * v.rowms },
      ] },
    ],
    tips: [
      'A 60 fps screen has about 16 ms per frame; aim to keep interaction work under 50 ms.',
      'Virtualising 5,000 rows beats memoising them: you render 30 instead of skipping 4,999.',
      'The third plan shows why "I added memo and nothing changed": the function prop was new every time.',
    ],
  },

  playground: [
    {
      title: 'memo with and without a stable callback',
      desc: 'Three children are rendered by a parent that re-renders on each click. Watch the Console: <b>Plain</b> always logs, <b>Memo + unstable</b> logs too, <b>Memo + stable</b> is skipped.',
      try: ['Click "Re-render parent" and count the logs.', 'Change <code>stable</code> to wrap the handler in useCallback with <code>[]</code>.', 'Make the parent pass an inline object prop to the stable child and see memo break.'],
      code: `const { useState, useCallback, memo } = React;

function Plain({ onPick }) { console.log('Plain rendered'); return <button onClick={onPick}>Plain</button>; }
const MemoUnstable = memo(function MemoUnstable({ onPick }) { console.log('Memo + unstable rendered'); return <button onClick={onPick}>Memo + unstable</button>; });
const MemoStable = memo(function MemoStable({ onPick }) { console.log('Memo + stable rendered'); return <button onClick={onPick}>Memo + stable</button>; });

function App() {
  const [n, setN] = useState(0);
  const unstable = () => console.log('picked');
  const stable = useCallback(() => console.log('picked'), []);
  return (
    <div style={{ fontFamily: 'sans-serif', display: 'grid', gap: 8 }}>
      <button onClick={() => setN(n + 1)}>Re-render parent ({n})</button>
      <Plain onPick={unstable} />
      <MemoUnstable onPick={unstable} />
      <MemoStable onPick={stable} />
    </div>
  );
}`,
    },
    {
      title: 'useMemo for a slow calculation',
      desc: 'Filtering a big fake list takes time. Typing in the unrelated "note" box re-renders the component. With useMemo the slow filter runs only when the query changes. Toggle memo and watch the logged times.',
      try: ['Type in the note box with memo off: lag and a log per key.', 'Switch memo on: typing in the note is instant.', 'Remove <code>query</code> from the dependencies to see a stale list (and imagine the bug).'],
      code: `const { useState, useMemo } = React;

const ITEMS = Array.from({ length: 20000 }, (_, i) => 'item ' + i);

function slowFilter(q) {
  const t = performance.now();
  const out = ITEMS.filter(x => { for (let i = 0; i < 300; i++) Math.sqrt(i); return x.includes(q); });
  console.log('filter took ' + Math.round(performance.now() - t) + ' ms');
  return out;
}

function App() {
  const [query, setQuery] = useState('99');
  const [note, setNote] = useState('');
  const [useIt, setUseIt] = useState(false);
  const memoised = useMemo(() => slowFilter(query), [query]);
  const plain = useIt ? null : slowFilter(query);
  const result = useIt ? memoised : plain;
  return (
    <div style={{ fontFamily: 'sans-serif', display: 'grid', gap: 8 }}>
      <label><input type="checkbox" checked={useIt} onChange={e => setUseIt(e.target.checked)} /> use cached (memo) result</label>
      <input value={query} onChange={e => setQuery(e.target.value)} placeholder="query" />
      <input value={note} onChange={e => setNote(e.target.value)} placeholder="unrelated note" />
      <p>{result.length} matches</p>
    </div>
  );
}`,
    },
    {
      title: 'Move state down instead of memoising',
      desc: 'The same slow list, but the fast-changing input lives in its own small component, so typing never re-renders the heavy sibling. No memo needed.',
      try: ['Type in the input and watch the Console: the heavy list does not render.', 'Move the <code>useState</code> back up into App and watch it render on every key.'],
      code: `const { useState } = React;

function HeavyList() {
  console.log('HeavyList rendered');
  const rows = [];
  for (let i = 0; i < 3000; i++) rows.push(<li key={i}>row {i}</li>);
  return <ul style={{ height: 100, overflow: 'auto' }}>{rows}</ul>;
}

function NoteBox() {
  const [note, setNote] = useState('');
  return <input value={note} onChange={e => setNote(e.target.value)} placeholder="type here" />;
}

function App() {
  return (
    <div style={{ fontFamily: 'sans-serif', display: 'grid', gap: 8 }}>
      <NoteBox />
      <HeavyList />
    </div>
  );
}`,
    },
  ],

  build: {
    intro: 'Set up a Vite project with the React Compiler and its lint rules, then prove memoisation with the Profiler.',
    arch: 'Vite + React 19 + <code>babel-plugin-react-compiler</code> + ESLint. A list of 2,000 rows with a typing box.',
    steps: [
      { t: 'Create the project', d: 'React 19 on Vite.',
        shell: 'npm create vite@latest memo-lab -- --template react\ncd memo-lab\nnpm install' },
      { t: 'Install the compiler plugin', d: 'It is a Babel plugin used through the Vite React plugin.',
        shell: 'npm install -D babel-plugin-react-compiler eslint-plugin-react-hooks@latest' },
      { t: 'Enable it in Vite', d: 'Add the plugin to <code>@vitejs/plugin-react</code>. Use <code>compilationMode: \'annotation\'</code> if you want to opt in per component with <code>\'use memo\'</code>.',
        config: '// vite.config.js\nimport { defineConfig } from \'vite\';\nimport react from \'@vitejs/plugin-react\';\n\nexport default defineConfig({\n  plugins: [\n    react({\n      babel: { plugins: [[\'babel-plugin-react-compiler\', {}]] },\n    }),\n  ],\n});' },
      { t: 'Write plain code, no manual memo', d: 'The compiler should skip unchanged rows even though we pass a new arrow function each time.',
        code: '// src/App.jsx\nimport { useState } from \'react\';\n\nfunction Row({ item, onSelect }) {\n  console.log(\'row\', item.id);\n  return <li onClick={() => onSelect(item.id)}>{item.name}</li>;\n}\n\nexport default function App() {\n  const [text, setText] = useState(\'\');\n  const [selected, setSelected] = useState(null);\n  const items = Array.from({ length: 2000 }, (_, i) => ({ id: i, name: \'Item \' + i }));\n  return (\n    <>\n      <input value={text} onChange={e => setText(e.target.value)} />\n      <p>Selected: {selected}</p>\n      <ul>{items.map(i => <Row key={i.id} item={i} onSelect={setSelected} />)}</ul>\n    </>\n  );\n}' },
      { t: 'Verify in DevTools', d: 'Install React DevTools. Components compiled by the compiler show a "Memo ✨" badge. Use the Profiler tab: record while typing and check how many rows rendered.',
        test: '1. Run npm run dev, open DevTools > Components: App and Row show the Memo badge.\n2. Profiler > record > type 3 letters > stop. Rows should not re-render while typing.\n3. Add \'use no memo\' to the top of Row and repeat: rows re-render on every key.' },
    ],
    verify: [
      'Typing in the input does not log "row" lines for unchanged rows.',
      'ESLint reports no rules-of-react or compiler violations.',
      'The Profiler flame graph is mostly grey (skipped) while typing.',
    ],
  },

  pitfalls: [
    { t: 'memo with an inline object or function prop', symptom: 'Child re-renders every time despite memo.', cause: 'New identity each render.', fix: 'Stabilise with useCallback/useMemo, hoist constants outside the component, or use the Compiler.' },
    { t: 'Stale closure in useCallback', symptom: 'Handler uses old state values.', cause: 'Missing dependency.', fix: 'List all dependencies or use a functional update; keep exhaustive-deps on.' },
    { t: 'Mutating state', symptom: 'UI does not update after <code>arr.push(x); setArr(arr)</code>.', cause: 'Same reference, React bails out.', fix: 'Create a new array: <code>setArr([...arr, x])</code>.' },
    { t: 'useMemo around trivial work', symptom: 'Code is harder to read; no speedup.', cause: 'Cargo-cult optimisation.', fix: 'Remove it unless the Profiler shows a real cost.' },
    { t: 'Memoising the wrong thing', symptom: 'Still janky after adding memo.', cause: 'Real cost is a huge list, layout thrash or a network waterfall.', fix: 'Virtualise lists, avoid layout reads in render, profile first.' },
    { t: 'Compiler "does nothing"', symptom: 'No Memo badge or no improvement.', cause: 'Component breaks the Rules of React (mutates props, reads refs in render) so the compiler skipped it, or the plugin is not running.', fix: 'Run the ESLint rules, fix violations, check the build config. Use <code>\'use no memo\'</code> temporarily to compare.' },
    { t: 'Memoised context value forgotten', symptom: 'Every consumer re-renders when the provider re-renders.', cause: 'Provider value is a new object each render.', fix: 'Memoise the value (or rely on the Compiler) and split contexts by change frequency.' },
  ],

  checklist: [
    'Slowness is confirmed with the Profiler before any optimisation.',
    'State lives as low as possible; heavy subtrees receive stable props or children.',
    'React Compiler is enabled for new code, with its ESLint rules in CI.',
    'Where manual memo is used, props are stabilised and there is a comment with the measured gain.',
    'Dependency arrays are complete; exhaustive-deps is an error.',
    'State is never mutated; updates create new objects/arrays.',
    'Context provider values are memoised or split to limit re-render fan-out.',
    'Long lists are virtualised or paginated.',
  ],
  quiz: [
    { q: 'Why does memo(Child) not skip when the parent passes onClick={() => ...}?', a: ['memo only works with state', 'The inline function is a new object each render so props differ', 'Arrow functions are not allowed', 'memo needs useEffect'], c: 1, why: 'Props are compared with Object.is; a new function identity is "different".' },
    { q: 'What is useCallback(fn, deps) equivalent to?', a: ['useEffect(fn)', 'useMemo(() => fn, deps)', 'useRef(fn)', 'memo(fn)'], c: 1, why: 'It memoises the function itself, not its result.' },
    { q: 'What should you do first when typing in an input feels slow?', a: ['Wrap everything in useMemo', 'Profile, then try moving state down into a small component', 'Disable StrictMode', 'Use class components'], c: 1, why: 'Structural fixes cost nothing and remove renders entirely.' },
    { q: 'What does the React Compiler do?', a: ['Compiles JSX to JS only', 'Adds automatic memoisation at build time', 'Replaces the DOM', 'Runs components on the server'], c: 1, why: 'It inserts fine-grained caching so you rarely write useMemo/useCallback/memo by hand.' },
    { q: 'What happens to a component that breaks the Rules of React under the Compiler?', a: ['The build fails always', 'It is skipped (not optimised)', 'It is rewritten', 'It runs twice'], c: 1, why: 'The compiler bails out for components it cannot prove safe.' },
    { q: 'Is memoisation allowed to change what your app displays?', a: ['Yes, it is for correctness', 'No, it is only an optimisation; code must work without it', 'Only with useCallback', 'Only in production'], c: 1, why: 'React may discard caches; behaviour must not depend on them.' },
    { q: 'Best fix for rendering 5,000 rows?', a: ['memo every row', 'Virtualise the list', 'useCallback', 'Use a class'], c: 1, why: 'Render only the visible rows; skipping 5,000 comparisons is still work.' },
  ],
  related: ['effects', 'rendering', 'performance', 'react-19', 'context'],
});
BOOK.add({
  id: 'custom-hooks', part: 5, order: 4, icon: '🪝', minutes: 35,
  title: 'Rules of hooks & custom hooks',
  tagline: 'Why hooks have rules, how to extract your own, and a toolbox: useLocalStorage, useDebounce, useOnline, useFetch.',
  summary: 'A <b>custom hook</b> is just a function whose name starts with <code>use</code> and that calls other hooks. It lets you <b>share logic between components</b> (not state: every component that calls it gets its own copy). The <b>rules of hooks</b> exist because React identifies each hook by <b>the order in which it is called</b>.',
  analogy: 'Hooks are like <b>numbered lockers</b> in a gym. React hands you locker 1, 2, 3 in the order you ask. If tomorrow you skip asking for locker 2 (a hook inside an <code>if</code>), your bag in locker 3 is suddenly in "locker 2" and everything is mixed up. A custom hook is a <b>recipe card</b> ("how to set up a gym bag"): anyone can follow it, but each person fills their own lockers.',
  points: [
    '<b>Rule 1:</b> call hooks only at the <b>top level</b> of a component or custom hook: not in loops, conditions, nested functions, after an early <code>return</code>, or in <code>try/catch</code>.',
    '<b>Rule 2:</b> call hooks only from <b>React function components</b> or <b>custom hooks</b>, never from plain functions or event handlers.',
    'React stores hook state in a <b>list per component</b>, matched by call order. That is why order must be identical every render.',
    'A custom hook = a function named <code>useSomething</code> that calls hooks. The <code>use</code> prefix lets the linter (and the React Compiler) check the rules.',
    'Custom hooks share <b>logic</b>, not <b>state</b>. Two components calling <code>useCounter()</code> have two independent counters.',
    'Good hooks have a small, clear contract: inputs in, values and functions out, cleanup included, no hidden global state.',
    'Test hooks through a component or with <code>renderHook</code> from React Testing Library.',
  ],
  read: [
    { h: 'Why the rules exist: hooks are matched by order', p: `
      <p>You write <code>const [a, setA] = useState(0); const [b, setB] = useState('')</code>. React does not know the names <code>a</code> and <code>b</code>. It only knows "first hook call, second hook call". Internally each component has an ordered list of hook slots. On every render React walks the list in the same order.</p>
      <pre><code>function Bad({ loggedIn }) {
  if (loggedIn) {
    const [name, setName] = useState('');   // slot 1 only sometimes!
  }
  const [theme, setTheme] = useState('dark'); // slot 1 or 2? React cannot tell
}</code></pre>
      <p>If the condition changes between renders, slot numbers shift and state, effects and refs get attached to the wrong hook. So React (and the ESLint rule <code>react-hooks/rules-of-hooks</code>) insist that the sequence never changes.</p>
      <p><b>How to handle a conditional need:</b> always call the hook, and put the condition <i>inside</i> it (<code>useEffect(() =&gt; { if (!loggedIn) return; ... })</code>), or split into two components and render one of them conditionally. The new <code>use()</code> API in React 19 is the one exception: it <b>can</b> be called in conditions and loops (but still only inside components and hooks).</p>` },
    { h: 'The rules, with fixes', p: `
      <table><tr><th>Breaking the rule</th><th>Fix</th></tr>
      <tr><td>Hook inside <code>if</code></td><td>Call it always; put the <code>if</code> inside the hook callback.</td></tr>
      <tr><td>Hook after an early <code>return</code></td><td>Move all hooks above any <code>return</code>.</td></tr>
      <tr><td>Hook inside a loop (<code>items.map(i =&gt; useX(i))</code>)</td><td>Extract an <code>&lt;Item /&gt;</code> component that calls the hook; or one hook that handles the list.</td></tr>
      <tr><td>Hook in an event handler</td><td>Call the hook at the top, use its returned function in the handler.</td></tr>
      <tr><td>Hook in a regular function <code>getData()</code></td><td>Rename it <code>useData()</code> and call it from a component, or turn it into a plain function without hooks.</td></tr>
      <tr><td>Hook in a class component</td><td>Convert to a function component (or wrap in a small function component).</td></tr>
      <tr><td>Hook in <code>useMemo</code>/<code>useEffect</code> callback</td><td>Call hooks outside and pass values in.</td></tr></table>` },
    { h: 'Extracting a custom hook', p: `
      <p>Extract when <b>two or more components</b> repeat the same combination of hooks, or when a component mixes "how it works" with "what it looks like" and is hard to read.</p>
      <pre><code>// before: every component repeats this
const [online, setOnline] = useState(navigator.onLine);
useEffect(() =&gt; {
  const on = () =&gt; setOnline(true), off = () =&gt; setOnline(false);
  window.addEventListener('online', on);
  window.addEventListener('offline', off);
  return () =&gt; { window.removeEventListener('online', on); window.removeEventListener('offline', off); };
}, []);

// after
function useOnline() {
  return useSyncExternalStore(
    (cb) =&gt; {
      window.addEventListener('online', cb);
      window.addEventListener('offline', cb);
      return () =&gt; { window.removeEventListener('online', cb); window.removeEventListener('offline', cb); };
    },
    () =&gt; navigator.onLine,
    () =&gt; true                                  // server snapshot
  );
}
const online = useOnline();</code></pre>
      <p><b>Naming and design:</b> start with <code>use</code>; name after <b>what it gives</b> (<code>useOnline</code>, <code>useDebounce</code>), not after lifecycle ("useOnMount"). Avoid vague <code>useEffectOnce</code> wrappers. Return a <b>value</b>, a <b>tuple</b> (<code>[value, setValue]</code>, like <code>useState</code>) or an <b>object</b> (<code>{ data, error, isLoading }</code>) when there are many fields. Keep the signature small and stable.</p>` },
    { h: 'Sharing logic, not state', p: `
      <p>Each call to a custom hook runs the hooks inside it <b>again for that component</b>. Two buttons that both call <code>useCounter()</code> count independently. This surprises people who expect a "shared" value.</p>
      <p>If you want to <b>share state</b> you have three options:</p>
      <ul>
        <li><b>Lift state up</b> to a common parent and pass it down.</li>
        <li><b>Context</b> for app-wide, slowly changing values.</li>
        <li><b>An external store</b> (module variable + <code>useSyncExternalStore</code>, Zustand, TanStack Query cache). The hook subscribes; the store is shared.</li>
      </ul>
      <p>Server data is the most common case: <code>useQuery(['user', id])</code> in five components shares <b>one cache entry</b> and one request, because the shared state is in the query cache, not in the hook.</p>` },
    { h: 'A toolbox of small hooks', p: `
      <pre><code>// useLocalStorage: state that survives reloads
function useLocalStorage(key, initial) {
  const [value, setValue] = useState(() =&gt; {
    try { const s = localStorage.getItem(key); return s !== null ? JSON.parse(s) : initial; }
    catch { return initial; }
  });
  useEffect(() =&gt; {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch {}
  }, [key, value]);
  return [value, setValue];
}

// useDebounce: a value that settles after a pause
function useDebounce(value, ms = 300) {
  const [v, setV] = useState(value);
  useEffect(() =&gt; {
    const t = setTimeout(() =&gt; setV(value), ms);
    return () =&gt; clearTimeout(t);
  }, [value, ms]);
  return v;
}

// useFetch: the minimal honest version (use TanStack Query for real apps)
function useFetch(url) {
  const [state, setState] = useState({ status: 'loading', data: null, error: null });
  useEffect(() =&gt; {
    const c = new AbortController();
    setState({ status: 'loading', data: null, error: null });
    fetch(url, { signal: c.signal })
      .then(r =&gt; { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then(data =&gt; setState({ status: 'success', data, error: null }))
      .catch(error =&gt; { if (error.name !== 'AbortError') setState({ status: 'error', data: null, error }); });
    return () =&gt; c.abort();
  }, [url]);
  return state;
}</code></pre>
      <p class="note">Notice every hook has cleanup, handles errors, and has an honest dependency list. <code>useFetch</code> is a good teaching example, but caching, deduping and retries are why real projects use a data library (next chapters).</p>` },
    { h: 'Design guidelines for good hooks', p: `
      <ul>
        <li><b>Do one thing.</b> <code>useUserForm</code> that fetches, validates, stores and tracks analytics is a component in disguise. Compose small hooks instead.</li>
        <li><b>Accept arguments, do not read globals.</b> Pass the <code>key</code>, <code>url</code>, <code>delay</code>. Easier to test and reuse.</li>
        <li><b>Stable returns.</b> If you return functions or objects that consumers put in dependency arrays, memoise them (<code>useCallback</code>, <code>useMemo</code>) or rely on the Compiler.</li>
        <li><b>Respect the lifecycle.</b> Clean up everything you start; be safe when called twice in StrictMode.</li>
        <li><b>SSR safe.</b> Do not touch <code>window</code> or <code>localStorage</code> during render; read them in effects, lazy initial state guarded by <code>typeof window</code>, or <code>useSyncExternalStore</code> with a server snapshot.</li>
        <li><b>Do not hide effects that should be events.</b> A hook returning <code>save()</code> is better than a hook that saves automatically when something changes.</li>
        <li><b>TypeScript:</b> use generics (<code>useLocalStorage&lt;T&gt;</code>) and return tuples <code>as const</code>.</li>
      </ul>` },
    { h: 'Testing custom hooks', p: `
      <p>Two simple options. First: test the hook through a tiny test component and assert on what the user sees (best for hooks that exist for one UI). Second: <b>renderHook</b> from <code>@testing-library/react</code> for reusable hooks:</p>
      <pre><code>import { renderHook, act } from '@testing-library/react';
import { useCounter } from './useCounter';

test('increments', () =&gt; {
  const { result } = renderHook(() =&gt; useCounter(5));
  act(() =&gt; result.current.increment());
  expect(result.current.count).toBe(6);
});

// timers: use fake timers for debounce
vi.useFakeTimers();
const { result, rerender } = renderHook(({ v }) =&gt; useDebounce(v, 300), { initialProps: { v: 'a' } });
rerender({ v: 'ab' });
act(() =&gt; vi.advanceTimersByTime(300));
expect(result.current).toBe('ab');</code></pre>
      <p>Wrap state updates in <code>act()</code>, mock the network (Mock Service Worker) instead of the hook, and test cleanup by calling <code>unmount()</code>.</p>` },
    { h: 'Hooks you will meet (and where they live)', p: `
      <table><tr><th>Group</th><th>Hooks</th></tr>
      <tr><td>State</td><td><code>useState</code>, <code>useReducer</code></td></tr>
      <tr><td>Context</td><td><code>useContext</code></td></tr>
      <tr><td>Refs</td><td><code>useRef</code>, <code>useImperativeHandle</code></td></tr>
      <tr><td>Effects</td><td><code>useEffect</code>, <code>useLayoutEffect</code>, <code>useInsertionEffect</code>, <code>useEffectEvent</code></td></tr>
      <tr><td>Performance</td><td><code>useMemo</code>, <code>useCallback</code>, <code>useTransition</code>, <code>useDeferredValue</code></td></tr>
      <tr><td>Other</td><td><code>useId</code>, <code>useSyncExternalStore</code>, <code>useDebugValue</code></td></tr>
      <tr><td>React 19</td><td><code>use</code>, <code>useActionState</code>, <code>useOptimistic</code>, <code>useFormStatus</code> (from <code>react-dom</code>)</td></tr></table>
      <p>Libraries are mostly hooks too: <code>useQuery</code>, <code>useForm</code>, <code>useNavigate</code>, <code>useStore</code>. Reading a library hook's source is one of the best ways to learn good hook design.</p>` },
  ],
  terms: [
    ['Hook', 'A function (<code>useState</code>, <code>useEffect</code>, …) that lets a component use React features such as state and lifecycle.'],
    ['Rules of Hooks', 'Call hooks only at the top level and only from components or custom hooks, in the same order every render.'],
    ['Custom hook', 'Your own function starting with <code>use</code> that calls other hooks to package reusable logic.'],
    ['Hook call order', 'The sequence in which hooks run during render; React uses it to match each call to its stored state.'],
    ['Top level', 'Not inside conditions, loops, nested functions, after early returns, or try/catch.'],
    ['eslint-plugin-react-hooks', 'Official ESLint plugin with <code>rules-of-hooks</code> and <code>exhaustive-deps</code> (v6+ adds compiler-aware rules).'],
    ['Lazy initial state', '<code>useState(() =&gt; compute())</code>: the function runs only on the first render. Good for reading storage.'],
    ['useSyncExternalStore', 'Hook to subscribe to an external store with a subscribe function, a snapshot getter and a server snapshot.'],
    ['Debounce', 'Wait until input stops changing for N ms before acting.'],
    ['renderHook', 'Testing Library helper that renders a hook inside a test component and exposes <code>result.current</code>.'],
    ['act()', 'Test helper that flushes React updates so assertions see the final UI.'],
    ['Tuple return', 'Returning <code>[value, setter]</code> so callers can name them freely, like <code>useState</code>.'],
    ['use (React 19)', 'API that reads a promise or context, and may be called conditionally, unlike other hooks.'],
    ['useDebugValue', 'Hook to show a label for a custom hook in React DevTools.'],
  ],
  links: [
    ['react.dev: Rules of Hooks', 'https://react.dev/reference/rules/rules-of-hooks'],
    ['react.dev: Reusing Logic with Custom Hooks', 'https://react.dev/learn/reusing-logic-with-custom-hooks'],
    ['react.dev: Built-in React Hooks', 'https://react.dev/reference/react/hooks'],
    ['react.dev: useSyncExternalStore', 'https://react.dev/reference/react/useSyncExternalStore'],
    ['Testing Library: renderHook', 'https://testing-library.com/docs/react-testing-library/api/#renderhook'],
    ['eslint-plugin-react-hooks', 'https://react.dev/reference/eslint-plugin-react-hooks'],
  ],

  arch: [
    {
      id: 'hookshare', title: 'Two components, one hook, two states', vb: [360, 540],
      desc: 'Two components call the same custom hook <code>useFetch(url)</code>. Each gets <b>its own state</b> and its own request. Compare with a shared cache: only one request is needed. Use the scenarios to see what each separate copy costs when the API is slow or down.',
      normal: 'Normal: each component fetches on its own; both complete.',
      labels: { sent: 'renders', done: 'loaded', waiting: 'loading', retry: 'retries', dlq: 'errors', failed: 'dropped' },
      zones: [{ label: 'Same hook code, separate state', x: 8, y: 80, w: 344, h: 250, tone: 'net' }],
      nodes: [
        { id: 'screen', label: 'Screen', sub: 'renders A and B', icon: '📱', x: 180, y: 36, kind: 'source', rate: 1, fanout: true,
          info: { what: 'A screen that mounts two components using the same hook.' } },
        { id: 'a', label: 'Header', sub: 'useFetch(user)', icon: '🙂', x: 90, y: 130, w: 100, conc: 3, cap: 6,
          info: { what: 'Component A calls <code>useFetch(\'/api/user\')</code>.', see: 'components-props' } },
        { id: 'b', label: 'Profile', sub: 'useFetch(user)', icon: '👤', x: 270, y: 130, w: 100, conc: 3, cap: 6,
          info: { what: 'Component B calls the same hook with the same URL. It gets its own copy of state.' } },
        { id: 'sa', label: 'State A', sub: 'data/error/loading', icon: '🗂️', x: 90, y: 220, w: 100, conc: 4, cap: 10,
          info: { what: 'Hook state for component A: separate from B. Not shared.' } },
        { id: 'sb', label: 'State B', sub: 'data/error/loading', icon: '🗂️', x: 270, y: 220, w: 100, conc: 4, cap: 10,
          info: { what: 'Hook state for component B.' } },
        { id: 'api', label: 'User API', sub: 'two requests', icon: '🌐', x: 180, y: 330, kind: 'ext', conc: 4, cap: 3, maxWait: 5,
          info: { what: 'The server sees two identical requests. A shared cache (TanStack Query) would send one.', see: 'data-fetching' } },
        { id: 'ui', label: 'UI updated', sub: 'both render data', icon: '✅', x: 180, y: 410, kind: 'store', conc: 10, cap: 30, w: 110,
          info: { what: 'Both components show the data.' } },
        { id: 'err', label: 'Error UI', sub: 'per component', icon: '🛑', x: 295, y: 480, kind: 'dlq', queue: true, qmax: 20, w: 96,
          info: { what: 'Each component must handle error state itself, or an error boundary catches thrown errors.', see: 'suspense-errors' } },
      ],
      links: [
        { from: 'screen', to: 'a' }, { from: 'screen', to: 'b' },
        { from: 'a', to: 'sa' }, { from: 'b', to: 'sb' },
        { from: 'sa', to: 'api', sync: true, label: 'GET' }, { from: 'sb', to: 'api', sync: true, label: 'GET' },
        { from: 'api', to: 'ui' },
        { from: 'sa', to: 'err', fail: true, via: [[20, 260], [20, 480]] },
        { from: 'sb', to: 'err', fail: true, via: [[340, 260], [340, 440], [295, 440]] },
      ],
      scenarios: [
        { id: 'crowd', label: '10× users', load: 4, desc: '<b>Traffic grows.</b> Each component instance sends its own request, so the API receives twice what it needs per screen. The API (3 per second) becomes the bottleneck and starts rejecting. A shared cache halves the load.' },
        { id: 'slow', label: 'API slow', slow: { api: 0.2 }, desc: '<b>The API takes seconds.</b> Both components show loading independently; their spinners are out of sync. Use Suspense or a shared cache for a coordinated experience.' },
        { id: 'down', label: 'API down', down: ['api'], desc: '<b>The API is down.</b> Each component ends in its own error state (red). Every consumer of the hook must handle <code>error</code>.' },
      ],
    },
  ],

  flows: [
    {
      title: 'What a custom hook call really does', diagram: 'hookshare',
      steps: [
        { t: 'The screen renders two components', links: ['screen>a', 'screen>b'], d: '<p>Both call <code>useFetch(url)</code> at their top level, in the same order every render.</p>' },
        { t: 'Each call gets its own slots', links: ['a>sa', 'b>sb'], d: '<p>Inside the hook, <code>useState</code> and <code>useEffect</code> attach to <b>the component that is currently rendering</b>. Component A and B each get their own list of hook slots.</p>', tip: 'A custom hook is not a singleton. It is a macro that expands into the caller.' },
        { t: 'Effects start requests', links: ['sa>api', 'sb>api'], d: '<p>After paint, each effect starts its own <code>fetch</code>. Two identical requests leave the browser.</p>', warn: 'A query cache dedupes these into one request. That is a big reason to prefer TanStack Query for server data.' },
        { t: 'Responses update separate state', links: ['api>ui'], d: '<p>When a response arrives, <code>setState</code> runs in each component and each re-renders independently.</p>' },
        { t: 'Failure is per component', links: ['sa>err', 'sb>err'], d: '<p>If the API fails, each hook instance holds its own error. Either render an error UI from the returned <code>error</code>, or rethrow during render so an error boundary handles it.</p>' },
      ],
    },
  ],

  options: {
    intro: 'Where to put reusable logic in React.',
    cols: ['', 'Custom hook', 'Utility function', 'Component', 'HOC / render prop', 'Context / store'],
    rows: [
      ['Uses hooks / state?', 'Yes', 'No', 'Yes', 'Yes', 'Yes'],
      ['Shares', 'Logic', 'Pure computation', 'Logic + UI', 'Logic + UI (legacy style)', 'State'],
      ['Per-caller state?', 'Yes (separate)', 'n/a', 'Yes', 'Yes', 'No, shared'],
      ['Best for', 'Subscriptions, form logic, fetching', 'Formatting, maths, validation', 'Reusable UI blocks', 'Old libraries', 'Auth, theme, cache'],
      ['Testing', 'renderHook', 'Plain unit test', 'Render and query', 'Render', 'Render with provider'],
    ],
    best: [
      { name: 'Custom hook', when: 'Several components need the same stateful logic with their own independent state.' },
      { name: 'Plain function', when: 'No React features needed. Easiest to test; prefer it over a hook.' },
      { name: 'Component', when: 'The reusable piece includes markup.' },
      { name: 'Context or external store', when: 'Many components must see the same state.' },
    ],
  },
  decide: {
    title: 'Should this be a custom hook?', start: 'q1',
    nodes: {
      q1: { q: 'Does the logic call any hook (useState, useEffect, useRef…)?', a: [['No', 'rFn'], ['Yes', 'q2']] },
      q2: { q: 'Is it repeated in 2+ components, or does it clutter one component?', a: [['Yes', 'q3'], ['No', 'rInline']] },
      q3: { q: 'Should all callers see the SAME state?', a: [['Yes', 'rStore'], ['No, independent state', 'q4']] },
      q4: { q: 'Is it loading server data?', a: [['Yes', 'rQuery'], ['No', 'rHook']] },
      rFn: { r: 'A plain function', why: 'No hooks, no <code>use</code> prefix. Simplest and easy to test.' },
      rInline: { r: 'Keep it inline for now', why: 'Extract once there is real repetition or a readability problem.' },
      rStore: { r: 'Context or external store', why: 'Hooks do not share state by themselves. Use context, Zustand or a query cache.' },
      rQuery: { r: 'useQuery from TanStack Query (wrapped in your own hook)', why: 'Wrap it as <code>useUser(id)</code> to hide keys and fetcher; the cache is shared automatically.' },
      rHook: { r: 'Write a custom hook', why: 'Name it <code>useX</code>, add cleanup, keep the API small, test with renderHook.' },
    },
  },

  cost: {
    intro: 'A <b>request budget</b>: how many HTTP requests one screen sends depending on how its data hook is built. Fewer requests = faster page and lower server cost.',
    measure: { suffix: ' requests', per: ' per minute', unit: 'requests' },
    inputs: [
      { id: 'users', label: 'Active users', min: 10, max: 100000, val: 1000, log: true, unit: 'users' },
      { id: 'comps', label: 'Components using the same data', min: 1, max: 12, val: 4, unit: '' },
      { id: 'nav', label: 'Screens opened per user per minute', min: 1, max: 10, val: 2, unit: '' },
    ],
    plans: [
      { name: 'Hand-written useFetch in each component', note: 'no cache, no dedupe', items: [
        { label: 'Requests', unit: 'requests', price: 1, qty: v => v.users * v.comps * v.nav },
      ] },
      { name: 'Fetch once in parent, pass props', note: 'lifted', items: [
        { label: 'Requests', unit: 'requests', price: 1, qty: v => v.users * v.nav },
      ] },
      { name: 'TanStack Query hook (staleTime 60s)', note: 'dedupe + cache', items: [
        { label: 'Requests (deduped, cached)', unit: 'requests', price: 1, qty: v => v.users * Math.min(v.nav, 1) },
      ] },
    ],
    tips: [
      'Server load grows with users × components when each hook instance fetches by itself.',
      'Lift the fetch, or use a cache that dedupes by key. Wrap the library in a custom hook so components stay simple.',
      'Debounce hooks that react to typing; combine with abort to avoid wasted work.',
    ],
  },

  playground: [
    {
      title: 'useLocalStorage and useDebounce',
      desc: 'Two custom hooks in action. The name is saved to localStorage (in the sandbox) and the search value settles 500 ms after you stop typing. Open the Console to see when the debounced value changes.',
      try: ['Type fast: the debounced value updates only after a pause.', 'Reload the preview (Run again) and see whether the name is remembered.', 'Change the delay to 1000.'],
      code: `const { useState, useEffect } = React;

function useLocalStorage(key, initial) {
  const [value, setValue] = useState(() => {
    try { const s = localStorage.getItem(key); return s !== null ? JSON.parse(s) : initial; }
    catch (e) { return initial; }
  });
  useEffect(() => {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) {}
  }, [key, value]);
  return [value, setValue];
}

function useDebounce(value, ms) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}

function App() {
  const [name, setName] = useLocalStorage('demo-name', 'Asha');
  const [text, setText] = useState('');
  const settled = useDebounce(text, 500);
  useEffect(() => { console.log('debounced value is now: ' + settled); }, [settled]);
  return (
    <div style={{ fontFamily: 'sans-serif', display: 'grid', gap: 8 }}>
      <input value={name} onChange={e => setName(e.target.value)} />
      <p>Hello, {name} (saved)</p>
      <input value={text} onChange={e => setText(e.target.value)} placeholder="search…" />
      <p>live: {text} | settled: {settled}</p>
    </div>
  );
}`,
    },
    {
      title: 'useFetch with a simulated API',
      desc: 'A reusable <code>useFetch</code> hook against a fake API that sometimes fails. Two components use the hook: each has its own state and its own request (see the Console).',
      try: ['Press "Reload" in each box.', 'Raise the failure rate to 0.9 and watch the error states.', 'Add a retry counter inside the hook.'],
      code: `const { useState, useEffect } = React;

let calls = 0;
function fakeApi(id) {
  calls += 1;
  const n = calls;
  console.log('request #' + n + ' for ' + id);
  return new Promise((resolve, reject) => setTimeout(() => {
    if (Math.random() < 0.3) reject(new Error('Server error'));
    else resolve({ id: id, name: 'User ' + id });
  }, 700));
}

function useFetch(id, nonce) {
  const [s, setS] = useState({ status: 'loading', data: null, error: null });
  useEffect(() => {
    let ignore = false;
    setS({ status: 'loading', data: null, error: null });
    fakeApi(id).then(
      data => { if (!ignore) setS({ status: 'success', data: data, error: null }); },
      error => { if (!ignore) setS({ status: 'error', data: null, error: error }); }
    );
    return () => { ignore = true; };
  }, [id, nonce]);
  return s;
}

function Box({ title }) {
  const [nonce, setNonce] = useState(0);
  const s = useFetch(1, nonce);
  return (
    <div style={{ border: '1px solid #ccc', padding: 8, margin: 4 }}>
      <b>{title}</b>:{' '}
      {s.status === 'loading' && 'loading…'}
      {s.status === 'error' && <span style={{ color: 'crimson' }}>{s.error.message}</span>}
      {s.status === 'success' && s.data.name}
      {' '}<button onClick={() => setNonce(nonce + 1)}>Reload</button>
    </div>
  );
}

function App() {
  return <div style={{ fontFamily: 'sans-serif' }}><Box title="Header" /><Box title="Profile" /></div>;
}`,
    },
    {
      title: 'useOnline with useSyncExternalStore',
      desc: 'A hook that subscribes to the browser online/offline events the recommended way. Toggle the network in DevTools, or use the buttons which dispatch the events for you.',
      try: ['Click "Simulate offline".', 'Use the hook in two components: both update.', 'Add a <code>useWindowWidth</code> hook with the same pattern.'],
      code: `const { useSyncExternalStore } = React;

function subscribe(cb) {
  window.addEventListener('online', cb);
  window.addEventListener('offline', cb);
  return () => {
    window.removeEventListener('online', cb);
    window.removeEventListener('offline', cb);
  };
}
function useOnline() {
  return useSyncExternalStore(subscribe, () => navigator.onLine, () => true);
}

function Badge() {
  const online = useOnline();
  console.log('Badge render, online = ' + online);
  return <b style={{ color: online ? 'green' : 'crimson' }}>{online ? 'Online' : 'Offline'}</b>;
}

function App() {
  return (
    <div style={{ fontFamily: 'sans-serif', display: 'grid', gap: 8 }}>
      <p>Status: <Badge /></p>
      <p>Same hook, second component: <Badge /></p>
      <button onClick={() => window.dispatchEvent(new Event('offline'))}>Dispatch offline event</button>
      <button onClick={() => window.dispatchEvent(new Event('online'))}>Dispatch online event</button>
      <small>(Events re-read navigator.onLine, so the badge reflects the real browser state.)</small>
    </div>
  );
}`,
    },
  ],

  build: {
    intro: 'Create a small <code>hooks/</code> library with tests: <code>useDebounce</code>, <code>useLocalStorage</code>, <code>useOnline</code>, using Vitest and React Testing Library.',
    arch: '<code>src/hooks/*.js</code> with <code>*.test.js</code> beside each hook; Vitest with jsdom.',
    steps: [
      { t: 'Create the project and test tools', d: 'Vite + Vitest + Testing Library.',
        shell: 'npm create vite@latest hooks-lab -- --template react\ncd hooks-lab\nnpm install\nnpm install -D vitest jsdom @testing-library/react @testing-library/jest-dom' },
      { t: 'Configure Vitest', d: 'Use jsdom and expose globals so <code>test</code>/<code>expect</code> are available.',
        config: '// vite.config.js\nimport { defineConfig } from \'vitest/config\';\nimport react from \'@vitejs/plugin-react\';\n\nexport default defineConfig({\n  plugins: [react()],\n  test: { environment: \'jsdom\', globals: true },\n});' },
      { t: 'Write useDebounce', d: 'One effect with cleanup.',
        code: '// src/hooks/useDebounce.js\nimport { useEffect, useState } from \'react\';\n\nexport function useDebounce(value, ms = 300) {\n  const [v, setV] = useState(value);\n  useEffect(() => {\n    const t = setTimeout(() => setV(value), ms);\n    return () => clearTimeout(t);\n  }, [value, ms]);\n  return v;\n}' },
      { t: 'Test it with fake timers', d: 'renderHook + act + fake timers.',
        test: '// src/hooks/useDebounce.test.js\nimport { renderHook, act } from \'@testing-library/react\';\nimport { useDebounce } from \'./useDebounce\';\n\ntest(\'settles after the delay\', () => {\n  vi.useFakeTimers();\n  const { result, rerender } = renderHook(({ v }) => useDebounce(v, 300), { initialProps: { v: \'a\' } });\n  rerender({ v: \'ab\' });\n  expect(result.current).toBe(\'a\');\n  act(() => { vi.advanceTimersByTime(300); });\n  expect(result.current).toBe(\'ab\');\n  vi.useRealTimers();\n});' },
      { t: 'Lint the rules of hooks', d: 'Confirm the linter catches conditional hooks.',
        test: '// add this temporarily and run: npx eslint src\nfunction Bad({ x }) {\n  if (x) { const [a] = useState(0); }   // error: React Hook "useState" is called conditionally\n}' },
    ],
    verify: [
      '<code>npx vitest run</code> passes.',
      'ESLint reports <code>react-hooks/rules-of-hooks</code> for the intentionally bad code, then clean after removal.',
      'Two components using <code>useLocalStorage</code> with the same key stay independent until reload (state is not shared).',
    ],
  },

  pitfalls: [
    { t: 'Hook called conditionally', symptom: '"Rendered more hooks than during the previous render" or state attached to the wrong variable.', cause: 'A hook sits inside an <code>if</code>, loop or after an early return.', fix: 'Always call hooks in the same order. Put conditions inside the hook, or split into components.' },
    { t: 'Expecting hook state to be shared', symptom: 'Two components show different values from the same hook.', cause: 'Each call has its own state.', fix: 'Lift state, use context, or an external store / query cache.' },
    { t: 'Hook name without use', symptom: 'ESLint cannot check rules; hooks used in a function named <code>getUser</code> trigger errors or silently break.', cause: 'The linter only treats <code>useX</code> functions as hooks.', fix: 'Name hooks <code>useX</code>; name non-hooks without the prefix.' },
    { t: 'Unstable return values', symptom: 'Effects or memo children using the hook result re-run every render.', cause: 'Returning a new object or function each call.', fix: 'Memoise returned objects/functions (or use the Compiler); return primitives when possible.' },
    { t: 'Touching window during render (SSR)', symptom: '"window is not defined" on the server, or hydration mismatch.', cause: 'Reading <code>localStorage</code> or <code>navigator</code> while rendering.', fix: 'Read in effects, use <code>useSyncExternalStore</code> with a server snapshot, or load the component client-only.' },
    { t: 'Hook doing too much', symptom: 'A 200-line hook nobody dares to change.', cause: 'Fetching, validation, formatting and analytics in one.', fix: 'Split into small hooks and compose them.' },
    { t: 'Missing cleanup in the hook', symptom: 'Leaks only seen when many components use the hook.', cause: 'Listeners/timers started in the hook but never removed.', fix: 'Every effect inside a hook needs cleanup, same as in components.' },
  ],

  checklist: [
    'All hooks are called at the top level in a fixed order; <code>rules-of-hooks</code> is an ESLint error in CI.',
    'Custom hooks start with <code>use</code> and have a small, documented contract.',
    'Hooks clean up everything they start and are safe in StrictMode.',
    'Server data uses a cache-aware library; ad-hoc <code>useFetch</code> is limited to demos.',
    'Hooks avoid touching browser globals during render (SSR safe).',
    'Returned functions/objects are stable where consumers depend on them.',
    'Reusable hooks have tests with <code>renderHook</code>, including cleanup and edge cases.',
    'State that must be shared lives in context or a store, not in "a hook".',
  ],
  quiz: [
    { q: 'Why can\'t you call a hook inside an if statement?', a: ['It is slower', 'React matches hooks by call order, which must not change', 'if blocks are not allowed in components', 'Hooks need a semicolon'], c: 1, why: 'Hook state is stored in an ordered list; skipping a call shifts all later slots.' },
    { q: 'Two components call useCounter(). What happens to the count?', a: ['It is shared', 'Each has an independent count', 'The second one throws', 'It resets both'], c: 1, why: 'Custom hooks share logic, not state.' },
    { q: 'Which is a valid place to call a hook?', a: ['Inside a click handler', 'Inside a loop', 'At the top level of a custom hook', 'Inside a regular utility function'], c: 2, why: 'Only components and custom hooks, at the top level.' },
    { q: 'Why does the name need the use prefix?', a: ['It is faster', 'Tools like ESLint and the Compiler recognise hooks by it', 'React requires it at runtime', 'For TypeScript only'], c: 1, why: 'The convention enables automatic checking of the rules.' },
    { q: 'Which hook is built for subscribing to browser events or external stores safely?', a: ['useMemo', 'useSyncExternalStore', 'useId', 'useDebugValue'], c: 1, why: 'It supports tear-free reads and server snapshots.' },
    { q: 'Which API CAN be called conditionally in React 19?', a: ['useState', 'useEffect', 'use', 'useRef'], c: 2, why: '<code>use</code> is the exception; it still must be called inside a component or hook.' },
    { q: 'Best way to test a reusable custom hook?', a: ['Call it as a normal function', 'renderHook from Testing Library with act()', 'Snapshot the file', 'Manual only'], c: 1, why: 'Hooks need a React render context; renderHook provides it.' },
  ],
  related: ['effects', 'refs', 'memo-hooks', 'data-fetching', 'testing'],
});
