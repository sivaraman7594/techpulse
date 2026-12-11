BOOK.add({
  id: 'rendering', part: 4, order: 1, icon: '⚙️', minutes: 50,
  title: 'How React renders',
  tagline: 'Trigger, render, commit. What causes re-renders, how diffing and keys work, StrictMode, concurrent rendering and Fiber.',
  summary: 'Rendering is React <b>calling your components to find out what the screen should look like</b>. It happens in three steps: <b>trigger</b> (something changed), <b>render</b> (call components, build a description, a pure calculation) and <b>commit</b> (apply the minimal changes to the real DOM). Understanding these steps explains almost every "why did it re-render?" and "why did my state reset?" question.',
  analogy: 'A restaurant. <b>Trigger:</b> a customer places an order. <b>Render:</b> the kitchen reads the order and prepares a plan for the plate (cheap, can be redone, can be abandoned if a more urgent order comes in). <b>Commit:</b> the waiter puts the plate on the table (visible, done in one go). Keys are table numbers: they tell the waiter which plate belongs to which guest even when guests change seats.',
  points: [
    '<b>Three steps:</b> trigger → render (call components, pure) → commit (touch the DOM, once).',
    '<b>Render does not mean "DOM changed".</b> React re-renders a lot, but only commits real differences.',
    'A component re-renders when <b>its state changes, its parent re-renders, or a context it reads changes</b>. Changing props alone is not a trigger; the parent re-rendering is.',
    '<b>Reconciliation:</b> React diffs the new tree against the old using <b>type and position</b>, and <b>key</b> for lists.',
    '<b>Keys give identity.</b> Use stable ids, never array index for lists that reorder, insert or delete.',
    '<b>State belongs to a position in the tree.</b> Same type at same position keeps state; different type or key resets it.',
    '<b>StrictMode</b> (dev only) renders twice and re-runs effects to expose impurity.',
    '<b>Concurrent rendering</b> lets React pause and resume renders. <code>useTransition</code> and <code>useDeferredValue</code> mark updates as non-urgent so typing stays responsive.',
  ],
  read: [
    { h: 'Trigger → render → commit', p: `
      <p>Every screen update goes through these steps:</p>
      <ol>
        <li><b>Trigger.</b> Either the <b>initial render</b> (<code>createRoot(el).render(&lt;App /&gt;)</code>) or a <b>state update</b> in a component (a setter or <code>dispatch</code>).</li>
        <li><b>Render.</b> React calls your component functions, starting at the component whose state changed (and including all its descendants, unless something bails out). Each call returns elements (JSX). Rendering is a <b>pure calculation</b>: same props, state and context give the same JSX. No DOM is touched.</li>
        <li><b>Commit.</b> React compares the result with the previous tree and applies <b>only the differences</b> to the DOM in one synchronous step. Then it updates refs, runs layout effects, the browser paints, and passive effects (<code>useEffect</code>) run.</li>
      </ol>
      <pre><code>function Profile({ user }) {                 // RENDER: runs on every trigger
  const initials = user.name.split(' ').map(w =&gt; w[0]).join('');   // pure calculation: fine
  // document.title = user.name;               // NOT fine: side effect in render
  return &lt;h2&gt;{initials}&lt;/h2&gt;;                  // returns a description, not DOM
}</code></pre>
      <p>Two consequences worth remembering: (1) "re-render" is cheap when nothing changed, because the commit step touches nothing; (2) anything that must <b>not</b> run on every render (network calls, subscriptions, timers) belongs in an event handler or an effect.</p>` },
    { h: 'What causes a component to re-render?', p: `
      <table><tr><th>Cause</th><th>Re-renders</th></tr>
      <tr><td>Its own <code>setState</code> / <code>dispatch</code> with a <i>different</i> value</td><td>That component and all its descendants</td></tr>
      <tr><td>Its parent re-rendered</td><td>It, regardless of whether props changed (unless <code>memo</code>)</td></tr>
      <tr><td>A context it reads (<code>useContext</code> / <code>use</code>) changed value</td><td>Every consumer, even if it uses only part of the value</td></tr>
      <tr><td>A store subscription (<code>useSyncExternalStore</code>) changed</td><td>Components whose selected snapshot changed</td></tr>
      <tr><td>Props changed</td><td>Not a trigger by itself: props change <i>because</i> the parent re-rendered</td></tr></table>
      <p><b>Top-down default.</b> When a component renders, React renders its <b>entire subtree</b>. A state change at the top of the app re-renders everything below it. This sounds wasteful, but it is usually fast, and the commit only changes real differences.</p>
      <p><b>The children trick.</b> If a component receives <code>children</code> from a parent that did <i>not</i> re-render, those children are the <b>same element objects</b> as before, so React skips them. This is why moving state into a small wrapper that takes <code>children</code> is such a powerful optimisation (see the playground "Who re-renders?").</p>
      <pre><code>function ClockWrapper({ children }) {
  const [now, setNow] = useState(new Date());   // ticks every second
  useInterval(() =&gt; setNow(new Date()), 1000);
  return &lt;div&gt;{now.toLocaleTimeString()}{children}&lt;/div&gt;;   // children are NOT re-rendered
}
// &lt;ClockWrapper&gt;&lt;HugeDashboard /&gt;&lt;/ClockWrapper&gt;</code></pre>
      <p><b>Bailing out.</b> <code>React.memo(Component)</code> skips re-rendering when props are shallowly equal. The <b>React Compiler</b> (stable since late 2025, opt-in via a Babel/Vite plugin) adds this kind of memoisation automatically at build time. Memoisation chapter has details.</p>` },
    { h: 'Reconciliation: how React diffs', p: `
      <p>A fully general tree diff is far too slow, so React uses two <b>heuristics</b> that work well in practice:</p>
      <ol>
        <li><b>Elements of different types produce different trees.</b> If a <code>&lt;div&gt;</code> becomes a <code>&lt;section&gt;</code>, or <code>&lt;Form&gt;</code> becomes <code>&lt;Wizard&gt;</code>, React destroys the old subtree (state lost, DOM removed) and builds a new one.</li>
        <li><b>Keys identify children</b> among siblings. Without keys, children are matched by <b>position</b>.</li>
      </ol>
      <p>For the <b>same type at the same position</b>, React keeps the DOM node or component instance and just <b>updates its props</b> (for DOM nodes: only changed attributes and styles; for components: calls it again with new props, keeping state).</p>
      <pre><code>// Before                          After
&lt;div className="a"&gt;                &lt;div className="b"&gt;          // same type: keep node, change className
  &lt;Counter /&gt;                      &lt;Counter /&gt;               // same type, same spot: STATE KEPT
&lt;/div&gt;                             &lt;/div&gt;

&lt;div&gt;&lt;Counter /&gt;&lt;/div&gt;               &lt;section&gt;&lt;Counter /&gt;&lt;/section&gt;   // div to section: Counter is unmounted and remounted: STATE LOST</code></pre>
      <p class="note"><b>Never define a component inside another component.</b> A new function each render is a <i>new type</i> every time, so React remounts it on every render and loses state and focus. Define components at module top level.</p>` },
    { h: 'Keys: identity in lists', p: `
      <p>When you render a list, give each item a <code>key</code>: a string or number that is <b>unique among siblings</b> and <b>stable</b> for that item over time (a database id).</p>
      <pre><code>{todos.map(t =&gt; &lt;TodoRow key={t.id} todo={t} /&gt;)}</code></pre>
      <p>Why it matters: with keys, React can see that "the item with id 7 moved from position 2 to position 0" and <b>reorder the existing DOM nodes and component state</b>. Without good keys it only knows "position 0 now has different props" and reuses the wrong instance.</p>
      <table><tr><th>Key choice</th><th>When OK</th><th>Problem</th></tr>
      <tr><td>Database / stable id</td><td>Always</td><td>None</td></tr>
      <tr><td>Array index</td><td>Static list that never reorders, inserts or deletes</td><td>Insert/delete/sort: state (input text, checkboxes, focus) stays at the <b>position</b>, so it jumps to the wrong item. Also extra DOM work.</td></tr>
      <tr><td><code>Math.random()</code> / <code>crypto.randomUUID()</code> in render</td><td>Never</td><td>New key every render: every item is remounted every render. Slow, loses focus.</td></tr>
      <tr><td>Generated once when item is created</td><td>Items without ids</td><td>Fine: store the id with the item</td></tr></table>
      <ul>
        <li>The key is <b>not passed as a prop</b> (<code>props.key</code> is not available). Pass the id separately if the child needs it.</li>
        <li>The key must be on the <b>outermost element</b> in the <code>.map</code> (use <code>&lt;Fragment key=...&gt;</code> if you return a fragment).</li>
        <li>Keys only need to be unique <b>among siblings</b>, not globally.</li>
      </ul>` },
    { h: 'Preserving and resetting state', p: `
      <p>State is not stored "in the component function". React stores it <b>in the tree, at a position</b>. So:</p>
      <ul>
        <li><b>Same component type at the same position keeps its state</b> even if you "swapped" the data (switching a chat from "Asha" to "Ravi" with <code>&lt;Chat contact={c} /&gt;</code> keeps the half-typed draft).</li>
        <li>A different type or removing the component <b>resets</b> state.</li>
        <li>Two copies of the same component in different positions have <b>independent</b> state.</li>
      </ul>
      <p><b>Reset deliberately with a key.</b> Giving a component a different <code>key</code> makes React treat it as a brand new instance:</p>
      <pre><code>&lt;Chat key={contact.id} contact={contact} /&gt;      // switching contact = fresh draft, fresh state</code></pre>
      <p>This is usually cleaner than an <code>useEffect</code> that tries to reset each state variable by hand. In reverse, if state is being lost unexpectedly, look for a changing key, a changing component type, a component defined inside another, or conditional wrappers that change the element type.</p>` },
    { h: 'StrictMode: finding impure code', p: `
      <p><code>&lt;StrictMode&gt;</code> is a development-only helper (it does nothing in production builds). In dev it:</p>
      <ul>
        <li><b>Renders every component twice</b>, and calls state updater functions, reducers and <code>useState</code>/<code>useMemo</code> initialisers twice. Pure code gives identical results, so you notice nothing. Impure code (mutating props, pushing to an outer array, random values) shows glitches. React logs the second call greyed out in the console.</li>
        <li><b>Re-runs effects once:</b> mount → cleanup → mount, simulating a component being hidden and shown again. If your effect breaks (double subscription, double request), you are missing a cleanup.</li>
        <li>In <b>React 19</b>, ref callbacks are also double-invoked in dev, and during the second render React <b>reuses the memoised results</b> of the first for <code>useMemo</code> and <code>useCallback</code> to reduce surprising work.</li>
        <li>Warns about deprecated APIs.</li>
      </ul>
      <p>Keep it on. "StrictMode made my effect run twice" is not a bug in React; it is showing you a real bug that users would hit when React unmounts and remounts things (fast navigation, Offscreen/Activity, Suspense, Fast Refresh).</p>` },
    { h: 'Concurrent rendering', p: `
      <p>Before React 18 a render, once started, could not be stopped: a slow render froze the page until finished. <b>Concurrent rendering</b> (enabled when you use <code>createRoot</code>) makes rendering <b>interruptible</b>. React can start rendering an update, pause to handle something more urgent (a keystroke), then resume or throw away the half-finished work. The <b>commit</b> step is still atomic.</p>
      <p>Concurrency is a capability, not a mode you switch on. You opt in per update by marking it as non-urgent:</p>
      <ul>
        <li><b>Urgent updates</b> (typing, clicking, pressing): must feel instant. Default priority.</li>
        <li><b>Transition updates</b> (switching a tab, filtering a big list, navigating): may take time; can be interrupted.</li>
      </ul>
      <pre><code>import { useState, useTransition } from 'react';

function Search({ items }) {
  const [text, setText] = useState('');       // urgent: the input
  const [query, setQuery] = useState('');     // non-urgent: drives the heavy list
  const [isPending, startTransition] = useTransition();

  function handleChange(e) {
    setText(e.target.value);                  // render the input right now
    startTransition(() =&gt; setQuery(e.target.value));   // render the list when there is time
  }
  return (&lt;&gt;
    &lt;input value={text} onChange={handleChange} /&gt;
    {isPending &amp;&amp; &lt;Spinner /&gt;}
    &lt;HeavyList query={query} /&gt;                  // wrap in memo so it skips urgent renders
  &lt;/&gt;);
}</code></pre>
      <p><b><code>useDeferredValue(value)</code></b> is the same idea from the "receiving" side: it returns a copy of the value that <b>lags behind</b> during urgent renders. Use it when you do not own the setter (a prop):</p>
      <pre><code>const deferredQuery = useDeferredValue(query);
const stale = query !== deferredQuery;          // show a dimmed list while catching up
return &lt;HeavyList query={deferredQuery} /&gt;;       // HeavyList must be memo'd</code></pre>
      <p><b>What transitions do not do:</b> they do not make slow code fast and do not run on another thread. They only let React <b>yield</b> so urgent work is not blocked. In React 19 <code>startTransition</code> also accepts <b>async functions</b> (these are "Actions", see the React 19 chapter). A transition that suspends keeps showing the old UI instead of a fallback.</p>` },
    { h: 'Priorities, the scheduler and batching', p: `
      <p>React gives every update a <b>lane</b> (priority). Discrete events (click, keypress) get the highest; transitions get low lanes; offscreen work lowest. The scheduler hands React work in short slices (about 5 ms) and checks between slices whether higher-priority work arrived or the browser needs the main thread to paint.</p>
      <ul>
        <li><b>Batching:</b> updates in the same lane within the same tick are merged into one render. Automatic in React 18+, including in timeouts, promises and native handlers.</li>
        <li><b>Transitions are interruptible and can be abandoned:</b> typing another character restarts the render with the latest value. Only the final state is committed.</li>
        <li><b>Do not use <code>startTransition</code> for controlled input values</b> (the text in the input): that must be urgent. Put only the <i>expensive consequence</i> inside.</li>
        <li><code>flushSync</code> forces a synchronous render for the rare case you must read the DOM right after an update.</li>
      </ul>` },
    { h: 'Fiber, at a high level', p: `
      <p><b>Fiber</b> is the name of React's internal reconciler (since React 16). You never call it, but knowing the shape explains the behaviour above.</p>
      <ul>
        <li>Each element in your tree has a <b>fiber</b>: a plain JavaScript object recording its type, props, state (the hooks list), the DOM node, and links to <b>parent (return), first child and next sibling</b>. It is a linked list, not recursion, so React can stop and continue at any fiber.</li>
        <li>React keeps <b>two trees</b>: the <b>current</b> tree (what is on screen) and the <b>work-in-progress</b> tree it builds during render. On commit, the work-in-progress becomes current (a pointer swap). Abandoning a render simply throws the work-in-progress away.</li>
        <li>The <b>work loop</b> processes one fiber at a time ("unit of work"): <code>beginWork</code> calls your component and reconciles its children; <code>completeWork</code> prepares DOM changes on the way back up. After each unit the loop can check "should I yield?".</li>
        <li>Fibers carry <b>effect flags</b> (placement, update, deletion, ref, layout/passive effects). The commit phase walks only the fibers that have flags.</li>
        <li>Hooks live in a <b>linked list on the fiber</b>, in call order. That is the mechanical reason for the Rules of Hooks.</li>
      </ul>
      <p>You do not need to memorise this. Remember the outcome: render work is <b>pausable and restartable</b>, commit work is <b>fast and atomic</b>.</p>` },
    { h: 'A mental checklist for "why is this slow / why did that reset?"', p: `
      <ol>
        <li>Open React DevTools → Profiler → "Record why each component rendered". It tells you: props changed, state changed, parent rendered, context changed.</li>
        <li>Is state too high? Move it down or lift <code>children</code>.</li>
        <li>Are lists keyed with real ids? Are inline components being created in render?</li>
        <li>Is one component genuinely expensive? <code>memo</code> + stable props, virtualise long lists, or mark the update as a transition.</li>
        <li>Is the commit heavy (thousands of DOM nodes)? Render fewer nodes (windowing), not fewer renders.</li>
      </ol>` },
  ],
  terms: [
    ['Render', 'React calling your component to compute its JSX for the current props, state and context. Pure; does not touch the DOM.'],
    ['Commit', 'The synchronous step that applies the difference to the DOM, updates refs and runs layout effects.'],
    ['Trigger', 'What starts a render: the initial <code>root.render</code> or a state update.'],
    ['Reconciliation', 'Comparing the previous and next element trees to decide minimal DOM changes.'],
    ['Diffing heuristics', 'Different type means different tree; keys identify children among siblings.'],
    ['Key', 'A special string/number on list items giving them a stable identity across renders.'],
    ['Remount', 'Destroying a component instance (and its state) and creating a fresh one, e.g. after a key or type change.'],
    ['Bail-out', 'React skipping work: same state value, <code>memo</code> with equal props, or unchanged element identity.'],
    ['StrictMode', 'Dev-only wrapper that double-renders and re-runs effects to expose impure code and missing cleanups.'],
    ['Concurrent rendering', 'Rendering that can be paused, resumed or abandoned so urgent updates are handled first.'],
    ['Transition', 'An update marked non-urgent with <code>startTransition</code>/<code>useTransition</code>; interruptible.'],
    ['useDeferredValue', 'Returns a value that lags behind the latest one during urgent renders, to defer expensive rendering.'],
    ['Lane', 'Internal priority class of an update in React\'s scheduler.'],
    ['Fiber', 'React\'s internal per-element work unit object and the name of its reconciler architecture.'],
    ['Work-in-progress tree', 'The tree React builds during render; swapped in as "current" at commit.'],
    ['Pure rendering', 'Rendering has no side effects and the same inputs give the same output.'],
  ],
  links: [
    ['Render and commit', 'https://react.dev/learn/render-and-commit'],
    ['Preserving and resetting state', 'https://react.dev/learn/preserving-and-resetting-state'],
    ['Rendering lists (keys)', 'https://react.dev/learn/rendering-lists'],
    ['Keeping components pure', 'https://react.dev/learn/keeping-components-pure'],
    ['StrictMode', 'https://react.dev/reference/react/StrictMode'],
    ['useTransition', 'https://react.dev/reference/react/useTransition'],
    ['useDeferredValue', 'https://react.dev/reference/react/useDeferredValue'],
    ['React Compiler', 'https://react.dev/learn/react-compiler'],
  ],
  related: ['state-events', 'memo-hooks', 'performance', 'effects', 'react-19'],

  arch: [
    {
      id: 'cascade', title: 'Update → render → commit', vb: [360, 560],
      desc: 'A state update flows through the <b>update queue</b> into <b>Render App</b>. Because <code>App</code> re-rendered, it calls <b>every child</b>. Only after all children finish does React commit to the DOM. Watch the queue when a child is slow.',
      normal: 'Parent re-renders all children: every update calls Header, ProductList and Footer, then commits once.',
      labels: { sent: 'updates', done: 'paints' },
      zones: [{ label: 'React render phase', x: 8, y: 150, w: 344, h: 190, tone: 'net' }],
      nodes: [
        { id: 'upd', label: 'setState', sub: 'typing', icon: '⌨️', x: 180, y: 36, kind: 'source', rate: 1.3, info: { what: 'Something changed: a keystroke calls <code>setText</code> in <code>App</code>.' } },
        { id: 'h', label: 'Event handler', sub: 'onChange', icon: '🖱️', x: 180, y: 106, conc: 4, cap: 14, info: { what: 'Runs your code, queues the update.' } },
        { id: 'q', label: 'Render queue', sub: 'pending updates', icon: '📥', x: 180, y: 180, kind: 'queue', queue: true, cap: 8, qmax: 12, info: { what: 'Updates wait here until React can render. A slow render means a longer queue and laggy input.', how: ['Same-lane updates are merged'] } },
        { id: 'app', label: 'Render App', sub: 'calls children', icon: '🧮', x: 180, y: 250, fanout: true, conc: 1, cap: 3, info: { what: 'Calls <code>App</code>, which returns new elements. Without <code>memo</code> each child function is called again.', how: ['Pure; no DOM changes yet'], see: 'rendering' } },
        { id: 'hd', label: 'Header', sub: 'cheap', icon: '🏷️', x: 65, y: 316, w: 96, conc: 2, cap: 20, info: { what: 'Cheap child.' } },
        { id: 'pl', label: 'ProductList', sub: 'expensive', icon: '📋', x: 180, y: 316, w: 96, conc: 1, cap: 4, info: { what: 'Renders 500 rows. Re-renders on every keystroke because its parent did.', how: ['Fix: <code>memo</code> + stable props, move state down, virtualise, or <code>useDeferredValue</code>'] } },
        { id: 'ft', label: 'Footer', sub: 'cheap', icon: '🔻', x: 295, y: 316, w: 96, conc: 2, cap: 20, info: { what: 'Cheap child.' } },
        { id: 'com', label: 'Commit', sub: 'diff → DOM', icon: '✍️', x: 180, y: 400, kind: 'store', conc: 6, cap: 30, info: { what: 'Applies only the real differences to the DOM, in one go.' } },
        { id: 'pt', label: 'Paint', sub: 'browser', icon: '🖼️', x: 180, y: 480, kind: 'store', conc: 6, cap: 30, info: { what: 'The user sees the result. Passive effects run afterwards.' } },
      ],
      links: [
        { from: 'upd', to: 'h' }, { from: 'h', to: 'q', label: 'update' }, { from: 'q', to: 'app' },
        { from: 'app', to: 'hd', sync: true }, { from: 'app', to: 'pl', sync: true }, { from: 'app', to: 'ft', sync: true },
        { from: 'hd', to: 'com' }, { from: 'pl', to: 'com' }, { from: 'ft', to: 'com' }, { from: 'com', to: 'pt' },
      ],
      scenarios: [
        { id: 'all', label: 'Parent re-renders all', desc: '<b>Default behaviour.</b> The parent rendered, so all three children are called, even though only the text changed. All are cheap here, so the queue stays near empty.' },
        { id: 'slow', label: 'Expensive component slow', slow: { pl: 0.1 }, desc: '<b>ProductList is slow.</b> The render step waits for its slowest child, the queue grows and typing lags. This is the symptom that sends people to <code>memo</code>, transitions or virtualisation.' },
        { id: 'fast', label: 'Typing ×4', load: 4, desc: '<b>A fast typist.</b> Updates are merged per render so nothing is lost, but with a heavy child the backlog and lag grow quickly.' },
        { id: 'throw', label: 'Child throws', down: ['pl'], desc: '<b>ProductList throws during render.</b> The commit never happens; without an Error Boundary the whole tree unmounts. Items are dropped (red).' },
      ],
    },
    {
      id: 'lanes', title: 'Memo gate and transition lane', vb: [360, 560],
      desc: 'The keystroke is split in two. The <b>urgent lane</b> updates the input immediately. The <b>transition lane</b> feeds the heavy list through a <b>memo gate</b>: when props are equal (most renders here) React bails out and skips the list.',
      normal: 'Memoised child skipped: most updates are bailed out at the gate; the input is always instant.',
      labels: { sent: 'keystrokes', done: 'commits' },
      zones: [{ label: 'Urgent', x: 14, y: 150, w: 150, h: 130, tone: 'sec' }, { label: 'Transition (interruptible)', x: 176, y: 150, w: 176, h: 250, tone: 'net' }],
      nodes: [
        { id: 'key', label: 'Keystroke', sub: 'onChange', icon: '⌨️', x: 180, y: 36, kind: 'source', rate: 1.5, info: { what: 'One keystroke triggers two updates: <code>setText</code> (urgent) and <code>startTransition(() =&gt; setQuery)</code>.' } },
        { id: 'split', label: 'Handler', sub: 'two updates', icon: '🔀', x: 180, y: 104, fanout: true, conc: 4, cap: 14, info: { what: 'Sets the urgent value and wraps the expensive one in a transition.' } },
        { id: 'urg', label: 'Input render', sub: 'urgent lane', icon: '⚡', x: 85, y: 214, w: 110, conc: 2, cap: 14, info: { what: 'Highest priority: render the input with the new text right now.', how: ['Never wrapped in <code>startTransition</code>'] } },
        { id: 'tq', label: 'Transition lane', sub: 'low priority', icon: '🐢', x: 270, y: 214, kind: 'queue', queue: true, cap: 4, qmax: 16, info: { what: 'Non-urgent work. If a newer keystroke arrives, old pending renders are abandoned.', breaks: ['It does not make the list faster; it only lets React yield'] } },
        { id: 'gate', label: 'memo check', sub: 'props equal?', icon: '🧷', x: 270, y: 290, conc: 3, cap: 20, info: { what: '<code>memo(HeavyList)</code> compares props with <code>Object.is</code>. Same props mean: skip render.', how: ['Here 1 in 10 renders has different props (weight 1 vs 9)'], breaks: ['A new inline object/array/function prop each time defeats memo'], see: 'memo-hooks' } },
        { id: 'skip', label: 'Skipped', sub: 'bail out', icon: '⏭️', x: 205, y: 360, w: 96, conc: 6, cap: 40, info: { what: 'React reuses the previous result. No component function runs.' } },
        { id: 'list', label: 'HeavyList', sub: '500 rows', icon: '📋', x: 305, y: 360, w: 96, conc: 1, cap: 3, info: { what: 'The expensive component, rendered only when its props really changed.' } },
        { id: 'dom', label: 'Commit', sub: 'DOM', icon: '✍️', x: 180, y: 450, kind: 'store', conc: 8, cap: 40, info: { what: 'Input updates commit fast; the list commits when its render finishes.' } },
      ],
      links: [
        { from: 'key', to: 'split' }, { from: 'split', to: 'urg', label: 'urgent' }, { from: 'split', to: 'tq', label: 'transition' },
        { from: 'tq', to: 'gate' }, { from: 'gate', to: 'skip', w: 9 }, { from: 'gate', to: 'list', w: 1, sync: true },
        { from: 'urg', to: 'dom', via: [[60, 450]] }, { from: 'skip', to: 'dom' }, { from: 'list', to: 'dom', via: [[330, 450]] },
      ],
      scenarios: [
        { id: 'memo', label: 'Memo child skipped', desc: '<b>Most updates are skipped at the gate.</b> Compare "Skipped" with "HeavyList" throughput: nine out of ten renders cost almost nothing.' },
        { id: 'trans', label: 'Transition keeps input responsive', slow: { list: 0.02 }, desc: '<b>The list is very slow.</b> Its lane backs up (turtle queue), but the <b>input path keeps delivering</b> at full speed: typing never waits for the list. Without a transition both would share one slow render.' },
        { id: 'flood', label: 'Typing ×4', load: 4, desc: '<b>A fast typist.</b> The urgent lane copes; the transition lane may fall behind, and React skips intermediate states, showing only the latest.' },
      ],
    },
  ],

  flows: [
    {
      title: 'A keystroke through the render pipeline', diagram: 'cascade',
      steps: [
        { t: 'Trigger: setState', links: ['upd>h', 'h>q'], d: '<p>The handler calls <code>setText</code>. React puts an update on the <b>queue</b> for <code>App</code> and schedules a render.</p>' },
        { t: 'Render starts at the updated component', links: ['q>app'], d: '<p>React calls <code>App</code> with the new state. This is the render phase: <b>pure, interruptible (if marked as transition), no DOM yet</b>.</p>' },
        { t: 'Children are called too', links: ['app>hd', 'app>pl', 'app>ft'], d: '<p><code>App</code> returns new elements for every child. By default React renders them all, even those whose props are identical. <code>ProductList</code> is expensive, so it dominates the time.</p>', tip: 'In the Profiler, a grey bar means "did not render"; coloured bars show the cost.' },
        { t: 'Diff the new tree against the old', nodes: ['app'], d: '<p>React compares element <b>type and key</b> at each position. Same type at the same spot: update the existing DOM node and keep state. Different: replace.</p>' },
        { t: 'Commit', links: ['hd>com', 'pl>com', 'ft>com'], d: '<p>The minimal DOM mutations are applied synchronously, refs are attached, and layout effects run.</p>', warn: 'Layout effects run before the browser paints. Heavy work there blocks the frame.' },
        { t: 'Paint and passive effects', links: ['com>pt'], d: '<p>The browser paints. After that <code>useEffect</code> callbacks run. Total time from keystroke to paint is what the user feels; keep it under ~100 ms, and the input itself under ~16 ms.</p>' },
      ],
    },
    {
      title: 'Urgent vs transition update', diagram: 'lanes',
      steps: [
        { t: 'One keystroke, two updates', links: ['key>split'], d: '<p><code>setText(v)</code> is urgent. <code>startTransition(() =&gt; setQuery(v))</code> is marked non-urgent.</p>' },
        { t: 'The urgent lane renders at once', links: ['split>urg', 'urg>dom'], d: '<p>The input re-renders with the new text and commits immediately. The user sees their character.</p>' },
        { t: 'The transition renders in the background', links: ['split>tq', 'tq>gate'], d: '<p>React starts rendering with <code>query = v</code> but yields every few milliseconds. If you type again, this render is <b>discarded</b> and restarted with the newest value.</p>' },
        { t: 'The memo gate decides', links: ['gate>skip', 'gate>list'], d: '<p>If <code>HeavyList</code> gets equal props (for example during the urgent render), <code>memo</code> skips it. Only a real change reaches the expensive component.</p>', tip: 'Without <code>memo</code> on the list, the urgent render would re-render it too and defeat the transition.' },
        { t: 'Commit when ready', links: ['skip>dom', 'list>dom'], d: '<p>Once the transition render completes, React commits it in one step. <code>isPending</code> was true meanwhile; you can show a subtle indicator.</p>' },
      ],
    },
  ],

  playground: [
    { title: 'Who re-renders?', desc: 'Render counters (using a ref, for demo only) show which components run. The parent has state. Children passed as <code>children</code> are skipped; children written inside are not; <code>memo</code> skips equal props.',
      try: ['Click the button and watch the counts.', 'Why does "passed as children" not re-render?', 'Pass a new object prop {a: 1} to the memo child. What happens to its count?'],
      code: `const { useState, useRef, memo } = React;

function useCount() { const r = useRef(0); r.current += 1; return r.current; }

function Plain({ label }) {
  const n = useCount();
  return <p>{label}: rendered <b>{n}</b>x</p>;
}
const Memoed = memo(function Memoed({ label }) {
  const n = useCount();
  return <p>{label}: rendered <b>{n}</b>x</p>;
});

function Counter({ children }) {
  const [c, setC] = useState(0);
  return (
    <div style={{ border: '1px solid #888', padding: 8 }}>
      <button onClick={() => setC(c + 1)}>state in Counter: {c}</button>
      <Plain label="plain, written inside" />
      <Memoed label="memo, written inside" />
      {children}
    </div>
  );
}

function App() {
  return (
    <div style={{ fontFamily: 'sans-serif', padding: 12 }}>
      <Counter>
        <Plain label="plain, passed as children" />
      </Counter>
    </div>
  );
}` },
    { title: 'Index keys vs stable keys', desc: 'Type something into a row, then click "Add at top". With <b>index</b> keys the typed text stays at position 0 (now the wrong row). With <b>id</b> keys it follows its item.',
      try: ['Type "hello" into the box of row A, click Add at top.', 'Tick "use stable ids" and repeat.', 'Click Reverse with each setting.'],
      code: `const { useState } = React;

function Row({ name }) {
  const [note, setNote] = useState('');
  return (
    <li style={{ margin: 4 }}>
      <b>{name}</b>{' '}
      <input value={note} onChange={e => setNote(e.target.value)} placeholder="note" />
    </li>
  );
}

let counter = 0;
function App() {
  const [items, setItems] = useState([{ id: 'a', name: 'A' }, { id: 'b', name: 'B' }, { id: 'c', name: 'C' }]);
  const [stable, setStable] = useState(false);

  return (
    <div style={{ fontFamily: 'sans-serif', padding: 12 }}>
      <label><input type="checkbox" checked={stable} onChange={e => setStable(e.target.checked)} /> use stable ids as keys</label>
      <p>
        <button onClick={() => { counter += 1; setItems([{ id: 'n' + counter, name: 'New' + counter }, ...items]); }}>Add at top</button>{' '}
        <button onClick={() => setItems([...items].reverse())}>Reverse</button>
      </p>
      <ul>
        {items.map((it, i) => <Row key={stable ? it.id : i} name={it.name} />)}
      </ul>
    </div>
  );
}` },
    { title: 'useTransition keeps typing smooth', desc: 'The list renders 150 slow rows (about 1 ms each). Toggle the transition off and type fast: the input stutters. On: the input stays instant while the list catches up.',
      try: ['Type quickly with transition ON, then OFF.', 'Remove memo from List. What changes, and why?', 'Replace useTransition with useDeferredValue(text).'],
      code: `const { useState, useTransition, memo } = React;

function SlowRow({ text }) {
  const start = performance.now();
  while (performance.now() - start < 1) { /* pretend this is expensive */ }
  return <li>{text}</li>;
}

const List = memo(function List({ query }) {
  const rows = [];
  for (let i = 0; i < 150; i++) rows.push(<SlowRow key={i} text={query + ' #' + i} />);
  return <ul style={{ maxHeight: 180, overflow: 'auto' }}>{rows}</ul>;
});

function App() {
  const [text, setText] = useState('');
  const [query, setQuery] = useState('');
  const [useT, setUseT] = useState(true);
  const [pending, startTransition] = useTransition();

  function onChange(e) {
    const v = e.target.value;
    setText(v);                                   // urgent: the input
    if (useT) startTransition(() => setQuery(v)); // non-urgent: the heavy list
    else setQuery(v);
  }
  return (
    <div style={{ fontFamily: 'sans-serif', padding: 12 }}>
      <label><input type="checkbox" checked={useT} onChange={e => setUseT(e.target.checked)} /> use transition</label>
      <p><input value={text} onChange={onChange} placeholder="type fast here" />{' '}
        {pending && <i>updating list...</i>}</p>
      <div style={{ opacity: pending ? 0.5 : 1 }}><List query={query} /></div>
    </div>
  );
}` },
    { title: 'Preserve or reset state', desc: 'State belongs to a position in the tree. Switching the person keeps the counter (same type, same place) unless you give it a <code>key</code>. Changing the wrapper element type resets it too.',
      try: ['Increase the counter, press Switch person. State is kept.', 'Tick "key by person", try again.', 'Toggle "wrapper" and see the counter reset.'],
      code: `const { useState } = React;

function Counter({ who }) {
  const [n, setN] = useState(0);
  return <button onClick={() => setN(n + 1)}>{who}: {n}</button>;
}

function App() {
  const [who, setWho] = useState('Asha');
  const [keyed, setKeyed] = useState(false);
  const [fancy, setFancy] = useState(false);

  const counter = keyed ? <Counter key={who} who={who} /> : <Counter who={who} />;
  return (
    <div style={{ fontFamily: 'sans-serif', padding: 12 }}>
      <button onClick={() => setWho(who === 'Asha' ? 'Ravi' : 'Asha')}>Switch person</button>
      <label> <input type="checkbox" checked={keyed} onChange={e => setKeyed(e.target.checked)} /> key by person</label>
      <br />
      <button onClick={() => setFancy(!fancy)}>Toggle wrapper ({fancy ? 'section' : 'div'})</button>
      <div style={{ marginTop: 12 }}>
        {fancy ? <section>{counter}</section> : <div>{counter}</div>}
      </div>
    </div>
  );
}` },
  ],

  options: {
    intro: 'Four ways to make a slow update feel fast. They solve different problems; do not stack them blindly.',
    cols: ['', 'Colocate / lift children', 'React.memo (or Compiler)', 'useTransition / useDeferredValue', 'Virtualise the list'],
    rows: [
      ['What it reduces', 'How many components re-render', 'Re-renders of children with equal props', 'Blocking of urgent updates', 'Number of DOM nodes and renders'],
      ['Makes total work smaller?', 'Yes', 'Yes', 'No (only reorders it)', 'Yes, a lot'],
      ['Code change', 'Move state / pass children', 'Wrap + keep props stable', 'Wrap one update', 'Library (TanStack Virtual, react-window)'],
      ['Risk', 'None', 'Broken by new object/function props', 'Stale UI shown briefly', 'Scroll and accessibility details'],
      ['Best for', 'State changes high up', 'Heavy child, rare prop changes', 'Typing, tab switches, filtering', 'Lists of thousands'],
    ],
    best: [
      { name: 'Colocate state first', when: 'Always the first move; costs nothing.' },
      { name: 'memo / React Compiler', when: 'A known heavy child that re-renders with the same props.' },
      { name: 'Transition / deferred value', when: 'An interaction (typing, tab change) triggers an expensive render you cannot shrink.' },
      { name: 'Virtualisation', when: 'The work is proportional to list size and the list is long.' },
    ],
  },
  decide: {
    title: 'Why is my UI slow or resetting?', start: 'q1',
    nodes: {
      q1: { q: 'Is the problem lost state (inputs clear, counters reset, focus lost)?', a: [['Yes', 'q2'], ['No, it is slow or janky', 'q4']] },
      q2: { q: 'Are you rendering a list with index or random keys?', a: [['Yes', 'rKeys'], ['No', 'q3']] },
      q3: { q: 'Is a component defined inside another component, or does the wrapper element type change?', a: [['Yes', 'rType'], ['No', 'rKeyReset']] },
      q4: { q: 'Does one interaction (typing) cause an expensive render?', a: [['Yes', 'q5'], ['No, a long list scrolls badly', 'rVirt']] },
      q5: { q: 'Can the state be moved down, or the heavy part passed as children?', a: [['Yes', 'rColocate'], ['No', 'q6']] },
      q6: { q: 'Does the heavy child get equal props most of the time?', a: [['Yes', 'rMemo'], ['No', 'rTransition']] },
      rKeys: { r: 'Use stable ids as keys', why: 'Index keys tie state to position, so inserts and reorders shuffle it.' },
      rType: { r: 'Move the component to module scope / keep element types stable', why: 'A new component type each render remounts it.' },
      rKeyReset: { r: 'Check for an unexpected key change, or add a key to reset on purpose', why: 'Different key means new instance. Same key and type keeps state.' },
      rVirt: { r: 'Virtualise (TanStack Virtual / react-window)', why: 'Render only the visible rows.' },
      rColocate: { r: 'Colocate state or lift children', why: 'Free and effective. Re-render fewer components.' },
      rMemo: { r: 'memo (or enable React Compiler) with stable props', why: 'Skip the heavy child when props are equal.' },
      rTransition: { r: 'useTransition / useDeferredValue', why: 'Keep urgent updates responsive while the slow render happens in the background.' },
    },
  },

  cost: {
    intro: 'A frame is about 16 ms. Estimate how long one keystroke blocks the main thread under different strategies. Real values come from the Profiler; multiply by 3–6 for low-end phones.',
    measure: { suffix: ' ms', per: ' per keystroke', unit: 'ms' },
    inputs: [
      { id: 'rows', label: 'Rows in the list', min: 20, max: 20000, val: 1000, log: true, unit: '' },
      { id: 'us', label: 'Cost to render one row', min: 5, max: 400, val: 30, unit: 'µs' },
      { id: 'vis', label: 'Rows visible on screen', min: 5, max: 100, val: 25, unit: '' },
    ],
    plans: [
      { name: 'Re-render everything', note: 'no memo, state at the top', noBest: true, items: [
        { label: 'Rows rendered', unit: 'µs', price: 0.001, qty: v => v.rows * v.us } ] },
      { name: 'memo (props unchanged)', note: 'only compare props, ~2 µs per row', items: [
        { label: 'Props comparison', unit: 'µs', price: 0.001, qty: v => v.rows * 2 },
        { label: 'Rows that really changed', note: '1 row', unit: 'µs', price: 0.001, qty: v => v.us } ] },
      { name: 'Virtualised list', note: 'only visible rows exist', items: [
        { label: 'Visible rows rendered', unit: 'µs', price: 0.001, qty: v => v.vis * v.us } ] },
      { name: 'Transition (render in background)', note: 'same work, but input stays free', noBest: true, items: [
        { label: 'Blocking portion (input only)', unit: 'µs', price: 0.001, qty: v => 3 * v.us },
        { label: 'Background work (not blocking)', unit: 'µs', price: 0, qty: v => v.rows * v.us } ] },
    ],
    tips: [
      'A transition does not reduce the total work, it moves it off the critical path. Combine with memo or virtualisation for the best result.',
      '1000 rows × 30 µs = 30 ms: already two missed frames. Virtualisation fixes the cause; transitions only hide it.',
      'Measure with Chrome DevTools Performance panel (CPU 4× slowdown) or the React Profiler flame chart.',
    ],
  },

  build: {
    intro: 'Build a "render lab" in a Vite project: a Profiler-wrapped list that you can make slow and then fix with colocation, memo and a transition.',
    arch: '<code>Lab</code> has text state. <code>HeavyList</code> simulates cost. <code>&lt;Profiler&gt;</code> logs real render durations to the console.',
    steps: [
      { t: 'Create the project', shell: 'npm create vite@latest render-lab -- --template react\ncd render-lab\nnpm install\nnpm run dev', d: 'The Vite React template wraps your app in StrictMode, so you will see double renders in development.' },
      { t: 'Write the slow version', d: 'State is at the top and the list re-renders on each key.',
        code: `// src/Lab.jsx
import { useState, Profiler } from 'react';

function Row({ i, q }) {
  const t = performance.now();
  while (performance.now() - t < 0.5) {}               // simulate work
  return <li>{q} #{i}</li>;
}
function HeavyList({ q }) {
  return <ul>{Array.from({ length: 200 }, (_, i) => <Row key={i} i={i} q={q} />)}</ul>;
}

export default function Lab() {
  const [q, setQ] = useState('');
  return (
    <Profiler id="list" onRender={(id, phase, ms) => console.log(id, phase, ms.toFixed(1) + ' ms')}>
      <input value={q} onChange={e => setQ(e.target.value)} />
      <HeavyList q={q} />
    </Profiler>
  );
}` },
      { t: 'Fix 1: transition + memo', d: 'Keep the input urgent. Memoise the list so urgent renders skip it.',
        code: `import { useState, useTransition, memo } from 'react';

const HeavyList = memo(function HeavyList({ q }) { /* same body as before */ });

export default function Lab() {
  const [text, setText] = useState('');
  const [q, setQ] = useState('');
  const [pending, start] = useTransition();
  return (
    <>
      <input value={text} onChange={e => { setText(e.target.value); start(() => setQ(e.target.value)); }} />
      <div style={{ opacity: pending ? 0.6 : 1 }}><HeavyList q={q} /></div>
    </>
  );
}` },
      { t: 'Fix 2: virtualise (optional)', d: 'If the work is proportional to list size, render only what is visible.',
        shell: 'npm i @tanstack/react-virtual' },
      { t: 'Inspect with DevTools', d: 'Install the React Developer Tools extension, open Profiler, tick "Record why each component rendered", record while typing, compare before and after.',
        steps: '1. Open DevTools → Components → settings (gear) → enable "Highlight updates when components render".\n2. Type in the input and watch which boxes flash.\n3. Open Profiler → record → type → stop. Click the biggest bar to see why it rendered.\n4. Repeat after each fix and note the commit duration.' },
      { t: 'Lock it in with a test', d: 'Count renders with a spy so a future change cannot silently break memoisation.',
        test: `// src/Lab.test.jsx
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { vi, test, expect } from 'vitest';

test('typing does not re-render the memoised list for equal props', async () => {
  const spy = vi.fn();
  // render <HeavyList q="a" onRenderSpy={spy} /> inside a parent with unrelated state,
  // click an unrelated button, then:
  expect(spy).toHaveBeenCalledTimes(1);
});` },
    ],
    verify: [
      'Before the fix, console shows long "update" durations on each key; after, the input commit is a few ms.',
      'DevTools "Highlight updates" no longer flashes the list for urgent renders.',
      'Typing 20 characters fast never blocks the input.',
    ],
  },

  pitfalls: [
    { t: 'Index as key on dynamic lists', symptom: 'After deleting or inserting, checkboxes, inputs or focus sit on the wrong row.', cause: 'State is tied to the position, which index keys preserve.', fix: 'Use a stable id from your data as the key.' },
    { t: 'Components defined inside components', symptom: 'Inputs lose focus on every keystroke; state resets.', cause: 'A new function (new type) each render forces a remount.', fix: 'Move the component to module scope; pass values as props.' },
    { t: 'Random keys', symptom: 'Everything remounts every render, flicker, slow list.', cause: '<code>key={Math.random()}</code> in the render.', fix: 'Generate the id once when the item is created and store it.' },
    { t: 'Side effects in render', symptom: 'Duplicates in development, counters off by one.', cause: 'StrictMode runs render twice and exposes the impure code.', fix: 'Keep render pure; move work to handlers or effects with cleanup.' },
    { t: 'memo defeated by new props', symptom: '<code>memo</code> has no effect; the profiler says "props changed".', cause: 'Inline <code>{}</code>, <code>[]</code> or <code>() =&gt; {}</code> props are new each render.', fix: 'Hoist constants, use <code>useMemo</code>/<code>useCallback</code> (or the Compiler), or pass primitives.' },
    { t: 'Transition around the controlled input', symptom: 'Text lags or the cursor jumps.', cause: 'The input\'s own value update was made non-urgent.', fix: 'Set the input value urgently; transition only the expensive consequence.' },
    { t: 'Transition without memo', symptom: 'No improvement; typing still stutters.', cause: 'The urgent render also re-renders the heavy child.', fix: '<code>memo</code> the heavy child, or use <code>useDeferredValue</code> and memoise.' },
    { t: 'Assuming a re-render equals a DOM update', symptom: 'Over-optimising components that render in microseconds.', cause: 'Misunderstanding render vs commit.', fix: 'Profile first. Optimise only measured slow renders or huge DOM commits.' },
    { t: 'Reading the DOM during render', symptom: 'Layout values are stale or the code breaks on the server.', cause: 'Render must not read or write the DOM.', fix: 'Use a ref with an effect or layout effect.' },
  ],
  checklist: [
    'Render functions are pure: no mutation, no fetch, no <code>Date.now()</code> or random in output.',
    'Lists use stable ids as keys; no index keys on dynamic lists; no random keys.',
    'No component is defined inside another component.',
    'State lives as low as possible; heavy subtrees are passed as <code>children</code> when a wrapper holds fast-changing state.',
    'StrictMode is on in development and effects have cleanups.',
    'Slow renders were measured with the Profiler before adding <code>memo</code>.',
    'Typing and clicking updates are urgent; expensive consequences use a transition or deferred value.',
    'Heavy memoised children receive stable props (or the React Compiler is enabled).',
    'Very long lists are virtualised.',
  ],
  quiz: [
    { q: 'Which is NOT a reason a component re-renders?', a: ['Its state changed', 'Its parent re-rendered', 'A context it reads changed', 'The browser window was resized'], c: 3, why: 'Resizing alone does not trigger a React render unless you store window size in state.' },
    { q: 'What happens in the commit phase?', a: ['Components are called', 'Minimal DOM changes are applied synchronously', 'Keys are generated', 'Effects are cleaned up and deleted'], c: 1, why: 'Render calls components (pure); commit applies the diff to the DOM.' },
    { q: 'A list of inputs is reordered and the typed text stays at the old positions. Cause?', a: ['Controlled inputs are broken', 'Index keys tied state to position', 'StrictMode', 'Missing memo'], c: 1, why: 'With index keys React matches by position, so state does not follow the item.' },
    { q: 'You switch from <code>&lt;Chat contact={a} /&gt;</code> to <code>&lt;Chat contact={b} /&gt;</code> and the draft message remains. How to reset it?', a: ['useEffect with setDraft(\'\')', 'Give it <code>key={contact.id}</code>', 'Wrap it in memo', 'Use flushSync'], c: 1, why: 'A different key remounts the component with fresh state.' },
    { q: 'What does StrictMode do in development?', a: ['Blocks network calls', 'Renders twice and re-runs effects to expose impure code', 'Disables concurrent features', 'Makes React faster'], c: 1, why: 'It is a dev-only checker; production builds are unaffected.' },
    { q: 'What does <code>startTransition</code> do?', a: ['Runs code in a Web Worker', 'Marks an update as non-urgent so urgent updates can interrupt it', 'Delays all renders by 300 ms', 'Caches the result'], c: 1, why: 'It lets React yield and abandon stale work; it does not use another thread.' },
    { q: 'Why can moving state into a wrapper that receives <code>children</code> speed things up?', a: ['children are lazily loaded', 'The children elements are the same objects, so React skips re-rendering them', 'It uses less memory', 'React compiles them'], c: 1, why: 'Unchanged element identity lets React bail out of the subtree.' },
    { q: 'In React Fiber, what is the work-in-progress tree?', a: ['A copy of the DOM', 'The tree being built during render, swapped in as current on commit', 'A list of effects', 'The server tree'], c: 1, why: 'React double-buffers: abandoned renders just discard the work-in-progress tree.' },
  ],
});
