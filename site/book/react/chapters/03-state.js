BOOK.add({
  id: 'state-events', part: 3, order: 1, icon: '🧠', minutes: 45,
  title: 'State, events & snapshots',
  tagline: 'useState in depth: events, snapshots, batching, immutable updates, lifting state and where state should live.',
  summary: '<b>State is a component\'s memory.</b> When state changes, React calls your component again (a <i>render</i>) and shows the new result. The big idea: every render sees state as a <b>fixed snapshot</b>. You never edit the screen; you describe the next state and React redraws.',
  analogy: 'State is like the scoreboard at a cricket ground. Players (event handlers) do not repaint the board by hand. They report "one run scored" to the scorer (<code>setState</code>), the scorer updates the official numbers, and the board is redrawn from those numbers. Anyone who photographed the board an over ago (a snapshot) still holds the old score, however much play has happened since.',
  points: [
    '<b>State</b> is data a component remembers between renders. Plain variables are reset on every render; state is not.',
    '<b>setState does not change the variable you are holding.</b> It schedules a new render; that render gets a new snapshot.',
    '<b>Batching:</b> React groups every update made in one event (React 18+: anywhere, including timeouts and promises) into a single render.',
    'Use the <b>updater form</b> <code>setCount(c =&gt; c + 1)</code> when the next value depends on the previous one.',
    '<b>Never mutate</b> objects or arrays in state. Create a new copy (<code>{...obj}</code>, <code>.map</code>, <code>.filter</code>, spread). React compares by identity.',
    '<b>Lift state up</b> to the nearest common parent when two components must agree; push it <b>down</b> again when only one needs it.',
    '<b>Do not store what you can compute.</b> Derived values (filtered list, total, full name) are calculated during render.',
    'Events are written as props (<code>onClick</code>), receive a <b>synthetic event</b>, and you pass a <b>function</b>, never the result of calling one.',
  ],
  read: [
    { h: 'What state is, and why a plain variable is not enough', p: `
      <p>A React component is a function. React calls it to get the UI for "right now". Every call starts fresh: local variables are created again. So a variable you change inside the function cannot be remembered, and changing it does not tell React to redraw.</p>
      <pre><code>function Counter() {
  let count = 0;                    // reset to 0 on EVERY render
  return &lt;button onClick={() =&gt; { count++; }}&gt;{count}&lt;/button&gt;;   // never updates
}</code></pre>
      <p><code>useState</code> fixes both problems at once: it <b>keeps a value between renders</b> (React stores it outside your function) and gives you a <b>setter that triggers a render</b>.</p>
      <pre><code>import { useState } from 'react';

function Counter() {
  const [count, setCount] = useState(0);        // [current value, setter]
  return &lt;button onClick={() =&gt; setCount(count + 1)}&gt;Clicked {count} times&lt;/button&gt;;
}</code></pre>
      <p>React remembers state <b>by position</b>: the first <code>useState</code> call in the component is slot 0, the second is slot 1, and so on. That is why hooks must be called in the same order every render, never inside <code>if</code> or loops (more in the <i>Rules of Hooks</i> in the Effects chapter).</p>
      <p><b>Initial value:</b> it is used only on the first render. If computing it is expensive, pass a function and React calls it once: <code>useState(() =&gt; loadDraft())</code>. Writing <code>useState(loadDraft())</code> works but calls <code>loadDraft</code> on every render and throws the result away.</p>` },
    { h: 'Events: handlers, synthetic events, what to pass', p: `
      <p>You attach behaviour with props named in camelCase: <code>onClick</code>, <code>onChange</code>, <code>onSubmit</code>, <code>onKeyDown</code>, <code>onPointerDown</code>. The value is a <b>function</b>.</p>
      <pre><code>&lt;button onClick={handleSave}&gt;Save&lt;/button&gt;            // pass the function: React calls it on click
&lt;button onClick={handleSave()}&gt;Save&lt;/button&gt;          // BUG: calls it during render, passes undefined
&lt;button onClick={() =&gt; handleDelete(item.id)}&gt;Delete&lt;/button&gt;   // inline arrow to pass an argument</code></pre>
      <p>Your handler receives a <b>SyntheticEvent</b>: a thin React wrapper around the browser event with the same interface (<code>e.target</code>, <code>e.preventDefault()</code>, <code>e.stopPropagation()</code>) and cross-browser differences smoothed over. <code>e.nativeEvent</code> gives the raw one. Since React 17 events are attached to the <b>root container</b> (not <code>document</code>), and the old "event pooling" is gone, so reading <code>e</code> later in a promise is fine.</p>
      <ul>
        <li><b>Bubbling:</b> events travel from the clicked element up through its parents. <code>e.stopPropagation()</code> stops it. Add <code>Capture</code> (<code>onClickCapture</code>) to listen on the way down.</li>
        <li><b><code>onChange</code> differs from the DOM:</b> in React it fires on <b>every keystroke</b> (like the DOM <code>input</code> event), not on blur.</li>
        <li><b>Forms:</b> <code>onSubmit</code> on the <code>&lt;form&gt;</code> plus <code>e.preventDefault()</code> is better than a click handler on the button: Enter key and assistive tech work for free. (React 19 adds form <i>Actions</i>; see the Forms chapter.)</li>
        <li>Handlers are <b>not</b> pure. This is where side effects belong: send a request, update state, navigate. Rendering must stay pure.</li>
        <li>Naming: props that receive handlers start with <code>on</code> (<code>onSelect</code>), the functions you write start with <code>handle</code> (<code>handleSelect</code>).</li>
      </ul>` },
    { h: 'State is a snapshot', p: `
      <p>This is the most important mental model in the chapter. When React renders, it hands your component <b>that render's values</b> of props and state. Inside that render, <code>count</code> is a constant. Calling <code>setCount</code> does not change it; it asks React for a <b>new render</b> with a new constant.</p>
      <pre><code>function Counter() {
  const [count, setCount] = useState(0);
  function handleClick() {
    setCount(count + 1);   // schedules a render with count = 1
    setCount(count + 1);   // still count = 0 here, so also asks for 1
    setCount(count + 1);   // same again
    console.log(count);    // prints 0, not 1
  }                        // result after the click: 1, not 3
}</code></pre>
      <p>The same applies to async code. If you click, then wait 3 seconds in a <code>setTimeout</code>, the timeout still sees the <code>count</code> from the render in which you clicked. This is not a bug: each render (and each handler born in it) is a consistent photograph. It is also why you can reason about UI as <code>UI = f(state)</code>.</p>
      <p class="note"><b>Mini exercise:</b> in the "Snapshot" playground, click <i>+3 (wrong)</i>, then <i>+3 (updater)</i>, and read the log lines before you read the explanation below.</p>` },
    { h: 'Queues, updater functions and batching', p: `
      <p>React does not render after every <code>setState</code> call. It puts the update in a <b>queue</b> and, when your handler finishes, processes the queue once and renders once. That is <b>batching</b>. Before React 18 batching only happened inside React event handlers; since <b>React 18 (with <code>createRoot</code>) it is automatic everywhere</b>: timeouts, promises, native event handlers.</p>
      <p>An update can be a <b>value</b> ("replace with 5") or an <b>updater function</b> ("take the latest value and compute the next"). The queue is processed in order:</p>
      <pre><code>setCount(5);              // replace with 5
setCount(n =&gt; n + 1);     // take 5 -&gt; 6
setCount(42);             // replace with 42
// final state after render: 42</code></pre>
      <p>Rule: if the new value is computed <b>from the old value</b>, use the updater form (<code>c =&gt; c + 1</code>). If it is simply "the thing the user typed", pass the value. Updater functions must be <b>pure</b>: no side effects, same input gives same output (StrictMode calls them twice in development to catch mistakes).</p>
      <ul>
        <li><b>Same value, no render:</b> if you set a value that is <code>Object.is</code>-equal to the current one, React skips re-rendering children and effects (it may call your component once more before it bails out; that is normal).</li>
        <li><b>Opting out:</b> <code>ReactDOM.flushSync(() =&gt; setX(1))</code> forces an immediate render. You almost never need it (reading layout right after an update is the usual reason).</li>
        <li><b>Why not render immediately?</b> Because the second <code>setB</code> in the same handler would render a half-updated screen. Batching keeps the UI consistent and faster.</li>
      </ul>` },
    { h: 'Objects and arrays: update immutably', p: `
      <p>React decides "did this state change?" by comparing <b>identity</b> (<code>Object.is</code>), not by looking inside. If you mutate an object in place and hand the same object back, React sees "same" and may skip the update; memoised children also compare by identity and would show stale data.</p>
      <p>So: <b>treat state as read-only</b> and always pass a <b>new</b> object or array. This is a shallow copy of only the path that changed; untouched parts are shared (cheap).</p>
      <table><tr><th>Task</th><th>Avoid (mutates)</th><th>Prefer (new value)</th></tr>
      <tr><td>Add</td><td><code>arr.push(x)</code></td><td><code>[...arr, x]</code></td></tr>
      <tr><td>Remove</td><td><code>arr.splice(i, 1)</code></td><td><code>arr.filter(t =&gt; t.id !== id)</code></td></tr>
      <tr><td>Replace one item</td><td><code>arr[i] = y</code></td><td><code>arr.map(t =&gt; t.id === id ? y : t)</code></td></tr>
      <tr><td>Sort / reverse</td><td><code>arr.sort()</code></td><td><code>[...arr].sort(...)</code> or <code>arr.toSorted(...)</code></td></tr>
      <tr><td>Change a field</td><td><code>user.name = 'A'</code></td><td><code>setUser({ ...user, name: 'A' })</code></td></tr>
      <tr><td>Nested field</td><td><code>s.address.city = 'Pune'</code></td><td><code>{ ...s, address: { ...s.address, city: 'Pune' } }</code></td></tr></table>
      <p>Deeply nested updates get noisy. Two good fixes: <b>flatten the state</b> (keep items in a list or a map by id, not trees inside trees) or use <b>Immer</b> (see the Reducers chapter), which lets you write "mutating" code on a draft and produces a new immutable value.</p>
      <p class="note"><b>Shallow copy gotcha:</b> <code>{ ...obj }</code> copies only the first level. A nested object is still shared with the old state. Copy every level you change.</p>` },
    { h: 'Controlled inputs, the basics', p: `
      <p>A <b>controlled</b> input has its value owned by React state. The input shows <code>value</code> and reports edits through <code>onChange</code>:</p>
      <pre><code>const [name, setName] = useState('');
&lt;input value={name} onChange={e =&gt; setName(e.target.value)} /&gt;</code></pre>
      <p>Every keystroke goes through state, so you can validate, format or mirror the text elsewhere instantly. Rules: use <code>value</code> <b>together with</b> <code>onChange</code> (or <code>readOnly</code>); never let a controlled value become <code>undefined</code> (React warns about switching from uncontrolled to controlled: start with <code>''</code>, not <code>undefined</code>); checkboxes use <code>checked</code>, not <code>value</code>; <code>&lt;select&gt;</code> and <code>&lt;textarea&gt;</code> take <code>value</code> too.</p>
      <p>The alternative, an <b>uncontrolled</b> input, lets the DOM keep the text and you read it on submit (<code>new FormData(form)</code> or a ref). It is lighter for simple forms. The Forms chapter compares both and React Hook Form.</p>` },
    { h: 'Lifting state up and where state should live', p: `
      <p>If two components need to show or change the same data, state cannot live in either one. <b>Move it to their closest common parent</b> and pass it down as props plus a callback to change it. The parent is the single source of truth; children become simple.</p>
      <pre><code>function Shop() {
  const [query, setQuery] = useState('');                   // owned here
  return (&lt;&gt;
    &lt;SearchBox value={query} onChange={setQuery} /&gt;
    &lt;ProductList query={query} /&gt;                           // both agree, always
  &lt;/&gt;);
}</code></pre>
      <p>The opposite move matters just as much: <b>colocate</b>. State that only one component uses should live in that component. Putting everything at the top makes every keystroke re-render the whole page (see the live diagrams).</p>
      <p><b>A practical order to ask the questions:</b></p>
      <ol>
        <li>Can I compute it from props or other state? Then it is <b>not state</b>.</li>
        <li>Does only one component use it? Keep it <b>local</b> there.</li>
        <li>Do a few nearby components need it? <b>Lift</b> to the common parent.</li>
        <li>Should it survive refresh or be shareable by link (filters, page, tab)? Put it in the <b>URL</b>.</li>
        <li>Is it data owned by a server (lists, profiles)? Use a <b>server-state cache</b> (TanStack Query, RTK Query, framework loaders), not <code>useState</code>.</li>
        <li>Used far apart in the tree (theme, user, cart)? <b>Context</b> or a small <b>store</b>.</li>
      </ol>
      <p>See the Context and State libraries chapters for the last two.</p>` },
    { h: 'Choosing the state shape: derived state and duplication', p: `
      <p>Keep state <b>minimal</b> and <b>non-redundant</b>. The classic mistake is storing a value and something computed from it, then trying to keep them in sync.</p>
      <pre><code>// Bad: two sources of truth that can disagree
const [items, setItems] = useState(all);
const [visible, setVisible] = useState(all);        // must be updated whenever items or filter change
useEffect(() =&gt; setVisible(items.filter(match)), [items, filter]);   // extra render, easy to forget

// Good: compute during render
const [items, setItems] = useState(all);
const [filter, setFilter] = useState('');
const visible = items.filter(i =&gt; i.name.includes(filter));       // always correct, no effect
const total = visible.reduce((s, i) =&gt; s + i.price, 0);</code></pre>
      <ul>
        <li><b>Store the id, not a copy:</b> keep <code>selectedId</code>, then <code>const selected = items.find(i =&gt; i.id === selectedId)</code>. If the item is edited elsewhere there is no stale copy.</li>
        <li><b>Do not mirror props into state</b> (<code>useState(props.color)</code>) unless you really want an "initial value" (then name it <code>initialColor</code>). Later prop changes are ignored.</li>
        <li><b>Avoid contradictions:</b> <code>isLoading</code> + <code>isError</code> + <code>isSuccess</code> as three booleans allows impossible combos. Use one <code>status</code> string (<code>'idle' | 'loading' | 'success' | 'error'</code>). This leads naturally to reducers.</li>
        <li><b>Flatten:</b> prefer <code>{ byId: {...}, ids: [...] }</code> to deep trees.</li>
        <li>If a derived calculation is truly heavy, wrap it in <code>useMemo</code> (or let the React Compiler do it) rather than copying it into state.</li>
      </ul>` },
    { h: 'Common mistakes at a glance', p: `
      <table><tr><th>Symptom</th><th>Reason</th><th>Fix</th></tr>
      <tr><td>UI does not update after changing an array</td><td>You mutated and set the same reference</td><td>Return a new array</td></tr>
      <tr><td>"+3" button adds only 1</td><td>Snapshot: all three calls used the same <code>count</code></td><td>Updater function</td></tr>
      <tr><td>Log shows the old value right after <code>setX</code></td><td>State changes on the next render</td><td>Use the value you computed, or <code>useEffect</code> if you truly react to the new value</td></tr>
      <tr><td>Page re-renders on every key stroke</td><td>State lives too high</td><td>Colocate state or split the component</td></tr>
      <tr><td>Clicking runs the handler immediately on load</td><td><code>onClick={fn()}</code></td><td><code>onClick={fn}</code> or <code>() =&gt; fn(x)</code></td></tr>
      <tr><td>Infinite loop: "Too many re-renders"</td><td>Calling <code>setX</code> directly in the render body</td><td>Move it into a handler or effect</td></tr></table>` },
  ],
  terms: [
    ['State', 'Data a component remembers between renders. Changing it (through the setter) schedules a new render.'],
    ['useState', 'Hook that returns <code>[value, setValue]</code>. The initial value is used only on the first render.'],
    ['Render', 'React calling your component function to compute the UI description for the current props and state. Must be pure.'],
    ['Snapshot', 'The fixed set of props, state and handlers belonging to one render. Inside it, state never changes.'],
    ['Updater function', 'A function passed to the setter, <code>setX(prev =&gt; next)</code>. React feeds it the latest queued value.'],
    ['Batching', 'Grouping several state updates into one render. Automatic everywhere in React 18+.'],
    ['Synthetic event', 'React\'s cross-browser wrapper around the native event passed to handlers. <code>e.nativeEvent</code> is the original.'],
    ['Event bubbling', 'An event travelling from the target element up through its ancestors. Stopped with <code>stopPropagation()</code>.'],
    ['Immutability', 'Never changing an object in place; creating a modified copy instead so identity changes when content changes.'],
    ['Controlled input', 'A form field whose displayed value comes from React state via <code>value</code> and <code>onChange</code>.'],
    ['Lifting state up', 'Moving state to the closest common parent of the components that need it.'],
    ['Colocation', 'Keeping state as close as possible to where it is used, so fewer components re-render.'],
    ['Derived state', 'A value you can compute from existing props/state. Calculate it during render; do not store it.'],
    ['Single source of truth', 'Each piece of data is owned by exactly one place; everything else reads it.'],
    ['Lazy initial state', '<code>useState(() =&gt; compute())</code>: the function runs once, on mount only.'],
  ],
  links: [
    ['State: a component\'s memory', 'https://react.dev/learn/state-a-components-memory'],
    ['Responding to events', 'https://react.dev/learn/responding-to-events'],
    ['State as a snapshot', 'https://react.dev/learn/state-as-a-snapshot'],
    ['Queueing a series of state updates', 'https://react.dev/learn/queueing-a-series-of-state-updates'],
    ['Updating objects in state', 'https://react.dev/learn/updating-objects-in-state'],
    ['Updating arrays in state', 'https://react.dev/learn/updating-arrays-in-state'],
    ['Choosing the state structure', 'https://react.dev/learn/choosing-the-state-structure'],
    ['Sharing state between components', 'https://react.dev/learn/sharing-state-between-components'],
  ],
  related: ['reducers', 'rendering', 'context', 'forms'],

  // ---------------------------------------------------------------- live diagrams
  arch: [
    {
      id: 'click', title: 'From a click to pixels', vb: [360, 560],
      desc: 'A click runs your handler. The handler only <b>queues</b> state updates. React then renders <code>App</code>, which calls every child, and finally commits the changes to the DOM. Watch the <b>Update queue</b> bar: that is batching and backpressure.',
      normal: 'Normal day: each click is rendered and committed before the next one arrives.',
      labels: { sent: 'clicks', done: 'paints' },
      zones: [{ label: 'React', x: 8, y: 150, w: 344, h: 270, tone: 'net' }],
      nodes: [
        { id: 'click', label: 'User clicks', sub: 'onClick', icon: '👆', x: 180, y: 36, kind: 'source', rate: 1.2,
          info: { what: 'A browser event. React listens once on the root container and finds the right handler by walking the component tree.', how: ['Synthetic event object passed to your handler'], breaks: ['Handler written as <code>onClick={fn()}</code> runs at render, not on click'] } },
        { id: 'handler', label: 'Event handler', sub: 'setCount(c => c+1)', icon: '🖱️', x: 180, y: 106, conc: 4, cap: 12,
          info: { what: 'Your function. It reads the <b>current snapshot</b> and calls setters. It does not change the screen itself.', how: ['Runs outside rendering: side effects are fine here'], breaks: ['Reading state right after a setter returns the old value'], see: 'state-events' } },
        { id: 'queue', label: 'Update queue', sub: 'batched', icon: '📥', x: 180, y: 182, kind: 'queue', queue: true, cap: 10, qmax: 12,
          info: { what: 'Every setter call is added here. When the handler finishes, React processes the whole queue and renders <b>once</b>.', how: ['Updater functions are applied in order', 'Same-value updates are discarded'], breaks: ['A slow render means updates pile up and the UI feels laggy'] } },
        { id: 'render', label: 'Render App', sub: 'call components', icon: '🧮', x: 180, y: 256, fanout: true, conc: 1, cap: 3,
          info: { what: 'React calls <code>App</code> with the new state. Because <code>App</code> re-rendered, it returns new elements for each child, so by default <b>every child is called too</b>.', how: ['Pure calculation, no DOM yet', 'Result: a tree of descriptions, then diffing'], breaks: ['Side effects in render run twice in StrictMode and cause bugs'], see: 'rendering' } },
        { id: 'header', label: 'Header', sub: 'cheap', icon: '🏷️', x: 65, y: 336, w: 96, conc: 2, cap: 20, info: { what: 'A small child. Renders in microseconds.' } },
        { id: 'list', label: 'ItemList', sub: '500 rows', icon: '📋', x: 180, y: 336, w: 96, conc: 1, cap: 4, info: { what: 'A big child. Each re-render calls every row component.', how: ['Fix with: lower the state, <code>memo</code>, virtualisation, or the React Compiler'], breaks: ['Slow children block the whole render'] } },
        { id: 'footer', label: 'Footer', sub: 'cheap', icon: '🔻', x: 295, y: 336, w: 96, conc: 2, cap: 20, info: { what: 'Another small child.' } },
        { id: 'commit', label: 'Commit', sub: 'update the DOM', icon: '✍️', x: 180, y: 404, kind: 'store', conc: 6, cap: 30,
          info: { what: 'React compares the new tree with the old one and applies only the differences to the real DOM, then runs layout effects.', how: ['Synchronous and cannot be interrupted'] } },
        { id: 'paint', label: 'Browser paint', sub: 'pixels', icon: '🖼️', x: 180, y: 490, kind: 'store', conc: 6, cap: 30, info: { what: 'The browser lays out and draws. Your <code>useEffect</code> callbacks run after this.' } },
      ],
      links: [
        { from: 'click', to: 'handler' },
        { from: 'handler', to: 'queue', label: 'setState' },
        { from: 'queue', to: 'render', label: 'one render' },
        { from: 'render', to: 'header', sync: true },
        { from: 'render', to: 'list', sync: true },
        { from: 'render', to: 'footer', sync: true },
        { from: 'header', to: 'commit' }, { from: 'list', to: 'commit' }, { from: 'footer', to: 'commit' },
        { from: 'commit', to: 'paint' },
      ],
      scenarios: [
        { id: 'rapid', label: 'Rapid clicks ×5', load: 5, desc: '<b>Five times more clicks.</b> The queue fills because renders take time, and React processes the <i>whole</i> queue per render: that is batching working. Updates are not lost, they are merged.' },
        { id: 'heavy', label: 'ItemList slow', slow: { list: 0.12 }, desc: '<b>The list takes very long to render.</b> The render step waits for its slowest child, so the update queue fills up and clicks feel laggy. Fix: move state out of <code>App</code>, memoise the list, or virtualise it.' },
        { id: 'crash', label: 'Child throws', down: ['list'], desc: '<b>A child throws during render.</b> Without an Error Boundary the error travels up and React unmounts the whole tree (white screen). Items are dropped (red). See the Suspense &amp; errors chapter.' },
      ],
    },
    {
      id: 'colocate', title: 'Colocating state', vb: [360, 480],
      desc: 'The search text now lives <b>inside the field</b>, so typing re-renders only the field. The heavy <code>Chart</code> is a sibling that never hears about keystrokes. Compare with the previous design where <code>App</code> owned the text.',
      normal: 'Normal day: only the Field re-renders on each keystroke.',
      labels: { sent: 'keystrokes', done: 'paints' },
      zones: [{ label: 'Page', x: 8, y: 82, w: 344, h: 260, tone: 'net' }],
      nodes: [
        { id: 'keys', label: 'Typing', sub: 'onChange', icon: '⌨️', x: 180, y: 38, kind: 'source', rate: 2.5, info: { what: 'One keystroke fires <code>onChange</code> on a controlled input.' } },
        { id: 'field', label: 'SearchField', sub: 'owns the text', icon: '🔎', x: 180, y: 130, conc: 2, cap: 14,
          info: { what: 'The component that owns <code>const [text, setText] = useState(\'\')</code>. Only it (and its children) re-render.', how: ['State lives next to where it is used'], see: 'state-events' } },
        { id: 'q', label: 'Update queue', sub: 'tiny', icon: '📥', x: 180, y: 206, kind: 'queue', queue: true, cap: 14, qmax: 12, info: { what: 'Batched updates for this one component.' } },
        { id: 'dom', label: 'DOM input', sub: 'commit', icon: '✍️', x: 180, y: 282, kind: 'store', conc: 6, cap: 30, info: { what: 'Only the input\'s value is touched.' } },
        { id: 'chart', label: 'Chart', sub: 'heavy sibling', icon: '📈', x: 90, y: 400, conc: 1, cap: 1, info: { what: 'Expensive to render, but nothing tells it to. It has no incoming updates in this design.', breaks: ['If you lift the text into <code>App</code> the chart re-renders on every key'] } },
        { id: 'side', label: 'Sidebar', sub: 'idle', icon: '📚', x: 270, y: 400, conc: 1, cap: 4, info: { what: 'Another sibling that stays idle.' } },
      ],
      links: [
        { from: 'keys', to: 'field' }, { from: 'field', to: 'q', label: 'setText' }, { from: 'q', to: 'dom' },
      ],
      scenarios: [
        { id: 'slowchart', label: 'Chart very slow', slow: { chart: 0.05 }, desc: '<b>The chart takes a second to render.</b> Typing stays instant because the chart is not in the update path. The throughput line does not change.' },
        { id: 'fast', label: 'Fast typist ×4', load: 4, desc: '<b>4× keystrokes.</b> The input path is tiny, so it keeps up. Colocation is the cheapest performance optimisation there is.' },
      ],
    },
  ],

  flows: [
    {
      title: 'One click, one render, one commit', diagram: 'click',
      steps: [
        { t: 'The user clicks', links: ['click>handler'], d: '<p>The browser fires a native <code>click</code>. React has one listener on the root; it finds your <code>onClick</code> and calls it with a <b>SyntheticEvent</b>.</p>' },
        { t: 'The handler reads the snapshot and queues updates', links: ['handler>queue'], d: '<p>Inside the handler <code>count</code> is still the value from the last render. <code>setCount(c =&gt; c + 1)</code> does not change it; it <b>adds an update to the queue</b>.</p>', warn: 'Calling <code>console.log(count)</code> right after the setter prints the old value. That is the snapshot rule, not a bug.' },
        { t: 'The handler ends, React processes the queue', links: ['queue>render'], d: '<p>All updates queued in this event (and, in React 18+, in the same tick) are applied in order to compute the <b>next state</b>. This is batching: three setters, one render.</p>' },
        { t: 'React renders App and its children', links: ['render>header', 'render>list', 'render>footer'], d: '<p>React calls <code>App</code> with the new state. <code>App</code> returns elements for its children; by default each child component function is called again, even if its props did not change.</p>', tip: 'Rendering is just calling functions. It is not "touching the DOM". Cheap renders are fine.' },
        { t: 'Compare old and new trees', nodes: ['render'], d: '<p>React compares the new element tree with the previous one (<b>reconciliation</b>). It decides which DOM nodes to create, update or remove.</p>' },
        { t: 'Commit to the DOM', links: ['header>commit', 'list>commit', 'footer>commit'], d: '<p>In the <b>commit</b> phase React applies the minimal DOM changes in one synchronous step and updates refs.</p>' },
        { t: 'The browser paints, effects run', links: ['commit>paint'], d: '<p>The browser draws the pixels. Then your <code>useEffect</code> callbacks run. The Effects chapter explains how that connects to external systems.</p>' },
      ],
    },
    {
      title: 'Why moving state down removes lag', diagram: 'colocate',
      steps: [
        { t: 'A keystroke arrives', links: ['keys>field'], d: '<p><code>onChange</code> fires with the new text.</p>' },
        { t: 'Only the owner queues an update', links: ['field>q'], d: '<p><code>setText</code> belongs to <code>SearchField</code>. React marks <b>that component</b> as needing a render. Its siblings are not touched.</p>' },
        { t: 'Render and commit stay tiny', links: ['q>dom'], d: '<p>React re-renders <code>SearchField</code> and its children only. The commit changes one DOM attribute.</p>' },
        { t: 'Heavy siblings do nothing', nodes: ['chart', 'side'], d: '<p>A component re-renders only if its <b>own state changed, its parent re-rendered, or a context it reads changed</b>. The chart is none of these.</p>', tip: 'If the text must also filter a big list, lift it only as far as the common parent, and consider <code>useDeferredValue</code> (Rendering chapter).' },
      ],
    },
  ],

  playground: [
    { title: 'Snapshot: why "+3" adds 1', desc: 'Three plain setters read the same snapshot, so they all ask for the same next value. The updater form chains them. Also watch the timeout: it remembers the old snapshot.',
      try: ['Click "+3 (wrong)" then "+3 (updater)" and compare.', 'Click "Log in 1.5 s", then click +1 quickly several times. What does the delayed log show?', 'Change the wrong handler to use setCount(count + 3) once. Does it work now? Why?'],
      code: `const { useState } = React;

function App() {
  const [count, setCount] = useState(0);
  const [log, setLog] = useState([]);
  const note = msg => setLog(l => [msg].concat(l).slice(0, 5));

  function addThreeWrong() {
    setCount(count + 1);
    setCount(count + 1);
    setCount(count + 1);
    note('wrong: handler saw count = ' + count);
  }
  function addThreeUpdater() {
    setCount(c => c + 1);
    setCount(c => c + 1);
    setCount(c => c + 1);
    note('updater: handler saw count = ' + count);
  }
  function logLater() {
    const seen = count;
    setTimeout(() => note('1.5 s later this click still remembers ' + seen), 1500);
  }
  console.log('render with count =', count);

  return (
    <div style={{ fontFamily: 'sans-serif', padding: 12 }}>
      <h2>count = {count}</h2>
      <button onClick={() => setCount(c => c + 1)}>+1</button>{' '}
      <button onClick={addThreeWrong}>+3 (wrong)</button>{' '}
      <button onClick={addThreeUpdater}>+3 (updater)</button>{' '}
      <button onClick={logLater}>Log in 1.5 s</button>{' '}
      <button onClick={() => setCount(0)}>reset</button>
      <ul>{log.map((m, i) => <li key={i}>{m}</li>)}</ul>
    </div>
  );
}` },
    { title: 'Immutable updates: a todo list', desc: 'Add, toggle and remove items without mutating. The "left" counter is <b>derived</b> during render, not stored in state.',
      try: ['Open the Console and see how few renders happen per click.', 'Break it on purpose: in toggle, write t.done = !t.done on the found item and return todos. What happens?', 'Add a "Clear done" button using filter.'],
      code: `const { useState } = React;
let nextId = 4;

function App() {
  const [todos, setTodos] = useState([
    { id: 1, text: 'Learn state', done: true },
    { id: 2, text: 'Update arrays immutably', done: false },
    { id: 3, text: 'Derive, do not store', done: false },
  ]);
  const [text, setText] = useState('');

  function add(e) {
    e.preventDefault();
    if (!text.trim()) return;
    setTodos([...todos, { id: nextId++, text: text.trim(), done: false }]);
    setText('');
  }
  const toggle = id =>
    setTodos(todos.map(t => (t.id === id ? { ...t, done: !t.done } : t)));
  const remove = id => setTodos(todos.filter(t => t.id !== id));
  const left = todos.filter(t => !t.done).length;   // derived, not state

  console.log('render, todos =', todos.length);
  return (
    <div style={{ fontFamily: 'sans-serif', padding: 12 }}>
      <form onSubmit={add}>
        <input value={text} onChange={e => setText(e.target.value)} placeholder="New task" />
        <button>Add</button>
      </form>
      <ul>
        {todos.map(t => (
          <li key={t.id} style={{ textDecoration: t.done ? 'line-through' : 'none' }}>
            <label><input type="checkbox" checked={t.done} onChange={() => toggle(t.id)} /> {t.text}</label>
            {' '}<button onClick={() => remove(t.id)}>x</button>
          </li>
        ))}
      </ul>
      <p>{left} left</p>
    </div>
  );
}` },
    { title: 'Lift state up: one source of truth', desc: 'Two inputs, one piece of state in the parent. Each input shows a <b>derived</b> value, so they can never disagree.',
      try: ['Type in either box.', 'Type letters. How does the code cope with NaN?', 'Add a third box for Kelvin (K = C + 273.15).'],
      code: `const { useState } = React;

function TempInput({ label, value, onChange }) {
  return (
    <label style={{ display: 'block', margin: '8px 0' }}>
      {label}{' '}
      <input value={value} onChange={e => onChange(e.target.value)} />
    </label>
  );
}

const round = n => String(Math.round(n * 10) / 10);

function App() {
  // the ONLY state: what the user typed last, and in which scale
  const [temp, setTemp] = useState({ scale: 'c', value: '25' });
  const n = parseFloat(temp.value);
  const bad = isNaN(n);

  const c = temp.scale === 'c' ? temp.value : bad ? '' : round(((n - 32) * 5) / 9);
  const f = temp.scale === 'f' ? temp.value : bad ? '' : round((n * 9) / 5 + 32);

  return (
    <div style={{ fontFamily: 'sans-serif', padding: 12 }}>
      <TempInput label="Celsius" value={c} onChange={v => setTemp({ scale: 'c', value: v })} />
      <TempInput label="Fahrenheit" value={f} onChange={v => setTemp({ scale: 'f', value: v })} />
      <p>{bad ? 'Type a number' : n > 30 && temp.scale === 'c' ? 'Hot day' : 'Fine'}</p>
    </div>
  );
}` },
    { title: 'Batching: count the renders', desc: 'Two setters in one event cost one render. In React 18+ the same is true inside a timeout. <code>flushSync</code> opts out and renders twice.',
      try: ['Click each button and compare "renders".', 'Why does the first button not render twice?', 'Wrap three setters in one flushSync call. How many renders now?'],
      code: `const { useState, useRef } = React;

function App() {
  const [a, setA] = useState(0);
  const [b, setB] = useState(0);
  const renders = useRef(0);
  renders.current += 1;           // demo only: counting renders

  function inHandler() { setA(x => x + 1); setB(x => x + 1); }
  function inTimeout() {
    setTimeout(() => { setA(x => x + 1); setB(x => x + 1); }, 0);
  }
  function unbatched() {
    setTimeout(() => {
      ReactDOM.flushSync(() => setA(x => x + 1));
      ReactDOM.flushSync(() => setB(x => x + 1));
    }, 0);
  }
  console.log('render #' + renders.current, 'a=' + a, 'b=' + b);

  return (
    <div style={{ fontFamily: 'sans-serif', padding: 12 }}>
      <p>a = {a}, b = {b}</p>
      <p><b>renders so far: {renders.current}</b></p>
      <button onClick={inHandler}>Two setters in a handler</button><br /><br />
      <button onClick={inTimeout}>Two setters in a timeout</button><br /><br />
      <button onClick={unbatched}>Two setters with flushSync</button>
    </div>
  );
}` },
  ],

  options: {
    intro: 'State has several possible homes. Choose the <b>smallest scope that works</b>.',
    cols: ['', 'Local useState', 'Lifted to parent', 'Context', 'URL (search params)', 'Server-state cache', 'External store'],
    rows: [
      ['Scope', 'One component', 'A subtree', 'A whole subtree, any depth', 'The whole app + browser', 'Whole app', 'Whole app'],
      ['Best for', 'Open/closed, input text, hover', 'Filter shared by list + chart', 'Theme, locale, current user', 'Filters, tab, page, search', 'Lists, profiles, anything from an API', 'Cart, editor, complex client UI'],
      ['Survives refresh', 'No', 'No', 'No', 'Yes', 'Only with persistence', 'Only with persistence'],
      ['Shareable link', 'No', 'No', 'No', 'Yes', 'No', 'No'],
      ['Re-render scope', 'That component', 'Parent and its children', 'Every consumer', 'Components reading the param', 'Components using the query', 'Components using the selector'],
      ['Boilerplate', 'None', 'Props', 'Provider + hook', 'Router hooks', 'Query library', 'Store library'],
    ],
    best: [
      { name: 'Local useState', when: 'Only one component needs it. Start here every time.' },
      { name: 'Lift to parent', when: 'Two or three siblings must agree. Pass value and setter down.' },
      { name: 'Context', when: 'Rarely changing values that many distant components read.' },
      { name: 'URL', when: 'The user might bookmark, share, refresh or press Back.' },
      { name: 'Server-state cache', when: 'The data lives on a server and can go stale.' },
      { name: 'External store', when: 'Frequent updates read by many components, or logic outside React.' },
    ],
  },
  decide: {
    title: 'Where should this piece of state live?', start: 'q1',
    nodes: {
      q1: { q: 'Can you compute it from other props or state?', a: [['Yes', 'rDerive'], ['No', 'q2']] },
      q2: { q: 'Does the data come from a server and can it go stale or be shared between screens?', a: [['Yes', 'rQuery'], ['No', 'q3']] },
      q3: { q: 'Should it survive a refresh or be part of a shareable link (filter, page, tab)?', a: [['Yes', 'rUrl'], ['No', 'q4']] },
      q4: { q: 'Does only one component use it?', a: [['Yes', 'rLocal'], ['No', 'q5']] },
      q5: { q: 'Are the users of it close together in the tree (common parent within 2–3 levels)?', a: [['Yes', 'rLift'], ['No', 'q6']] },
      q6: { q: 'Does it change often (several times a second) and is it read by many components?', a: [['Yes', 'rStore'], ['No, it rarely changes', 'rContext']] },
      rDerive: { r: 'Do not store it', why: 'Compute it during render. Wrap in <code>useMemo</code> only if it is measurably slow.' },
      rQuery: { r: 'Server-state cache', why: 'TanStack Query, RTK Query, SWR or your framework\'s loaders. They handle caching, retries and staleness.' },
      rUrl: { r: 'URL search params', why: 'Free persistence, deep links and Back button. Use router hooks (<code>useSearchParams</code>).' },
      rLocal: { r: 'Local useState', why: 'Smallest scope, fewest re-renders, easiest to delete.' },
      rLift: { r: 'Lift to the common parent', why: 'Pass value + setter as props. Add composition (<code>children</code>) to avoid deep drilling.' },
      rStore: { r: 'A small store (Zustand, Jotai, Redux Toolkit)', why: 'Selectors let only the affected components re-render.' },
      rContext: { r: 'Context', why: 'Great for theme, locale, auth user. Split contexts by change frequency.' },
    },
  },

  cost: {
    intro: 'A 60 fps screen has about <b>16 ms per frame</b>. If one keystroke re-renders too many components, typing stutters. Compare where the state lives. Numbers are editable estimates; real timings come from the React DevTools Profiler.',
    measure: { suffix: ' ms', per: ' per keystroke', unit: 'ms' },
    inputs: [
      { id: 'total', label: 'Components on the page', min: 10, max: 5000, val: 800, log: true, unit: '' },
      { id: 'sub', label: 'Components under the field\'s parent', min: 2, max: 500, val: 40, log: true, unit: '' },
      { id: 'us', label: 'Average cost of one render', min: 5, max: 500, val: 60, unit: 'µs' },
    ],
    plans: [
      { name: 'State at the top (App)', note: 'every keystroke re-renders the whole tree', noBest: true, items: [
        { label: 'Component renders', note: 'µs → ms', unit: 'µs', price: 0.001, qty: v => v.total * v.us } ] },
      { name: 'Lifted to a nearby parent', note: 'only that subtree', items: [
        { label: 'Component renders', unit: 'µs', price: 0.001, qty: v => v.sub * v.us } ] },
      { name: 'Colocated in the field', note: 'field + its children', items: [
        { label: 'Component renders', unit: 'µs', price: 0.001, qty: v => 3 * v.us } ] },
    ],
    tips: [
      'Anything under ~4 ms per interaction is invisible; above ~16 ms users start to notice stutter on slower phones.',
      'Real phones are 3–6× slower than your laptop. Multiply the average render cost accordingly (Chrome DevTools: CPU throttling 4×).',
      'Colocating state is free. <code>memo</code> and the React Compiler help when you cannot move it.',
      'Measure with the React DevTools Profiler ("Why did this render?") before optimising.',
    ],
  },

  build: {
    intro: 'Build a small product filter with a Vite + React app: controlled search box, derived list, an immutable cart, and state that lives in the right place.',
    arch: '<code>App</code> owns the cart (needed by two siblings). <code>SearchBox</code> owns its own text until the user presses Enter. The visible list is derived, never stored.',
    steps: [
      { t: 'Create the project', d: 'Vite is the standard way to start a plain React SPA (Create React App is deprecated).',
        shell: 'npm create vite@latest shop-state -- --template react\ncd shop-state\nnpm install\nnpm run dev' },
      { t: 'Model the state minimally', d: 'Keep only the query and the cart as state. The filtered list and total are computed.',
        code: `// src/App.jsx
import { useState } from 'react';
import { PRODUCTS } from './data';

export default function App() {
  const [query, setQuery] = useState('');
  const [cart, setCart] = useState({});          // { [productId]: quantity }

  const visible = PRODUCTS.filter(p => p.name.toLowerCase().includes(query.toLowerCase()));
  const lines = PRODUCTS.filter(p => cart[p.id]);
  const total = lines.reduce((s, p) => s + p.price * cart[p.id], 0);

  const add = id => setCart(c => ({ ...c, [id]: (c[id] || 0) + 1 }));
  const remove = id => setCart(c => {
    const { [id]: _gone, ...rest } = c;           // new object without the key
    return rest;
  });

  return (
    <main>
      <input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search" />
      <ul>{visible.map(p => (
        <li key={p.id}>{p.name} ₹{p.price} <button onClick={() => add(p.id)}>Add</button></li>
      ))}</ul>
      <h2>Cart: ₹{total}</h2>
      <ul>{lines.map(p => (
        <li key={p.id}>{p.name} × {cart[p.id]} <button onClick={() => remove(p.id)}>Remove</button></li>
      ))}</ul>
    </main>
  );
}` },
      { t: 'Add the data file', d: 'A static list is enough; the Data fetching chapter replaces it with a server query.',
        code: `// src/data.js
export const PRODUCTS = [
  { id: 1, name: 'Masala chai pack', price: 220 },
  { id: 2, name: 'Filter coffee 250g', price: 340 },
  { id: 3, name: 'Steel tiffin box', price: 599 },
  { id: 4, name: 'Cotton kurta', price: 899 },
];` },
      { t: 'Colocate the search state', d: 'Prove the lesson: extract the search box so typing re-renders only it, and let it report the final query on Enter.',
        code: `// src/SearchBox.jsx
import { useState } from 'react';

export default function SearchBox({ onSearch }) {
  const [text, setText] = useState('');                 // local: only this component needs it
  return (
    <form onSubmit={e => { e.preventDefault(); onSearch(text); }}>
      <input value={text} onChange={e => setText(e.target.value)} />
      <button>Search</button>
    </form>
  );
}
// In App: <SearchBox onSearch={setQuery} />` },
      { t: 'Test the logic', d: 'State logic tested through the UI is the most honest test (Testing chapter).',
        test: `// src/App.test.jsx (npm i -D vitest jsdom @testing-library/react @testing-library/user-event @testing-library/jest-dom)
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from './App';

test('adding twice increases quantity', async () => {
  render(<App />);
  const add = screen.getAllByRole('button', { name: 'Add' })[0];
  await userEvent.click(add);
  await userEvent.click(add);
  expect(screen.getByText(/× 2/)).toBeInTheDocument();
});` },
    ],
    verify: [
      'Open React DevTools → Profiler, record while typing: with the colocated SearchBox only that component lights up.',
      'Add the same item three times quickly: quantity is 3 (updater form used).',
      'Search for "tea": the list filters, there is no <code>filtered</code> state variable anywhere.',
    ],
  },

  pitfalls: [
    { t: 'Mutating state', symptom: 'You push to an array or change a field and nothing re-renders (or only sometimes).', cause: 'The same reference was handed back to React, which sees "no change".', fix: 'Always create a new array/object. Use spread, map, filter; for deep structures use Immer or flatten.' },
    { t: 'Reading state right after the setter', symptom: '<code>setName(x); save(name);</code> saves the old name.', cause: 'State is a snapshot; <code>name</code> is the value of this render.', fix: 'Use the local value: <code>save(x)</code>. Or compute <code>const next = ...; setName(next); save(next);</code>.' },
    { t: 'Several setters that depend on the previous value', symptom: 'Counter increments by 1 instead of 3, or lost updates in async code.', cause: 'All calls closed over the same stale value.', fix: 'Updater function <code>setX(prev =&gt; ...)</code>.' },
    { t: 'Copying props into state', symptom: 'Parent passes a new <code>user</code> but the form still shows the old one.', cause: '<code>useState(props.user)</code> uses the prop only on the first render.', fix: 'Read the prop directly, or reset with a <code>key</code>: <code>&lt;Form key={user.id} user={user} /&gt;</code>.' },
    { t: 'Duplicated derived state + effect to sync', symptom: 'Flicker, an extra render, values briefly disagreeing.', cause: 'Storing <code>filtered</code> and syncing with <code>useEffect</code>.', fix: 'Compute it in render. See "You might not need an effect" on react.dev.' },
    { t: 'Calling the handler instead of passing it', symptom: 'Runs on load or "Too many re-renders".', cause: '<code>onClick={doIt()}</code> or <code>onClick={setOpen(true)}</code>.', fix: '<code>onClick={doIt}</code> or <code>onClick={() =&gt; setOpen(true)}</code>.' },
    { t: 'Everything in App', symptom: 'Typing in one input makes the whole page lag.', cause: 'State is too high, so every keystroke re-renders the full tree.', fix: 'Colocate state; split the field into its own component; pass <code>children</code> through.' },
    { t: 'Switching an input from uncontrolled to controlled', symptom: 'Console warning about changing an input from uncontrolled to controlled.', cause: 'The initial value was <code>undefined</code>.', fix: 'Initialise with <code>\'\'</code> (or <code>false</code> for checkboxes).' },
  ],
  checklist: [
    'No state that can be computed from other state or props.',
    'State lives in the lowest component that all its users share.',
    'No mutation: only spread/map/filter/toSorted, or Immer.',
    'Updater functions used whenever the next value depends on the previous one.',
    'Status modelled as one value (<code>idle | loading | success | error</code>), not several booleans.',
    'Every controlled input has an initial value of the right type.',
    'Handlers are passed, not called (<code>onClick={fn}</code>).',
    'Server data is in a query cache and shareable UI state is in the URL, not in <code>useState</code>.',
    'Profiled one slow interaction before adding <code>memo</code> or <code>useCallback</code>.',
  ],
  quiz: [
    { q: 'A handler calls <code>setCount(count + 1)</code> three times with count = 0. What is count after the next render?', a: ['3', '1', '0', '2'], c: 1, why: 'All three calls read the same snapshot (0), so each asks for 1. Use the updater form to chain.' },
    { q: 'Which line correctly removes an item from array state?', a: ['items.splice(i, 1); setItems(items)', 'setItems(items.filter(x => x.id !== id))', 'items.pop()', 'setItems(items.delete(id))'], c: 1, why: 'filter returns a new array, so React sees a changed reference.' },
    { q: 'What is the difference in React 18+ batching compared with React 17?', a: ['There is none', 'Updates in timeouts and promises are batched too', 'Batching was removed', 'Only class components batch'], c: 1, why: 'With createRoot, batching is automatic everywhere, not only in React event handlers.' },
    { q: 'Two sibling components must show the same filter value. Where does the state go?', a: ['In both, synced with an effect', 'In their closest common parent', 'In a global variable', 'In localStorage'], c: 1, why: 'Lift state up: one source of truth, passed down as props.' },
    { q: 'Which is derived state that should NOT be stored in useState?', a: ['The text in an input', 'The list of items filtered by the query', 'Whether a dropdown is open', 'The selected tab'], c: 1, why: 'The filtered list can be computed from the items and the query during render.' },
    { q: '<code>&lt;button onClick={save()}&gt;</code> does what?', a: ['Calls save on click', 'Calls save during every render and passes its result', 'Does nothing', 'Calls save once on mount only'], c: 1, why: 'Parentheses call the function immediately. Pass <code>save</code> or <code>() =&gt; save()</code>.' },
    { q: 'You want a typed search text to reset when the selected user changes. Cleanest approach?', a: ['useEffect that calls setText(\'\')', '<code>&lt;Form key={user.id} /&gt;</code>', 'A global reset flag', 'Re-create the page'], c: 1, why: 'A different key makes React throw away the old instance and its state.' },
  ],
});

BOOK.add({
  id: 'reducers', part: 3, order: 2, icon: '🧮', minutes: 40,
  title: 'Reducers & useReducer',
  tagline: 'Describe what happened (an action) and let one pure function compute the next state.',
  summary: '<code>useReducer</code> moves all the "how does state change" logic into <b>one pure function</b>, the reducer: <code>(state, action) =&gt; newState</code>. Components only say <i>what happened</i> by dispatching an action. It shines when state has several fields that change together or many different ways to change.',
  analogy: 'A bank passbook. You do not edit the balance with a pen. You hand the clerk a slip ("deposit 500", "withdraw 200"). The clerk (reducer) follows fixed rules, writes a new line and the balance follows. Anyone can replay the slips from the start and reach the same balance, and an unreasonable slip can be rejected in one place.',
  points: [
    '<b>Action</b> = a plain object saying what happened: <code>{ type: \'added\', id: 7 }</code>. <b>Dispatch</b> sends it.',
    '<b>Reducer</b> = pure function <code>(state, action) =&gt; nextState</code>. No fetch, no random, no mutation, no timers.',
    '<code>const [state, dispatch] = useReducer(reducer, initialState)</code>. <code>dispatch</code> has a <b>stable identity</b> (never changes between renders).',
    'Choose a reducer when updates are <b>many, related or need rules</b>; choose <code>useState</code> for one simple value.',
    'Name actions after <b>events</b> (<code>item_added</code>), not setters (<code>set_items</code>). One user action = one dispatch.',
    '<b>Immer</b> lets you write "mutating" code in a reducer that produces immutable results (Redux Toolkit does this for you).',
    'Pair it with context (state context + dispatch context) to share it without prop drilling.',
    'A reducer is trivial to <b>unit test</b> and to log, replay, undo.',
  ],
  read: [
    { h: 'Why reducers exist', p: `
      <p>With <code>useState</code>, update logic ends up scattered across many handlers: add here, toggle there, clear somewhere else. When the rules change ("quantity can never go below 1", "adding an existing item increments it") you must hunt through every handler.</p>
      <p>A reducer gathers it. Event handlers shrink to <i>one line each</i> ("tell the reducer what happened"), and the rules live in a single readable function.</p>
      <pre><code>import { useReducer } from 'react';

function cartReducer(state, action) {
  switch (action.type) {
    case 'added': {
      const found = state.find(l =&gt; l.id === action.id);
      return found
        ? state.map(l =&gt; (l.id === action.id ? { ...l, qty: l.qty + 1 } : l))
        : [...state, { id: action.id, name: action.name, qty: 1 }];
    }
    case 'removed':
      return state.filter(l =&gt; l.id !== action.id);
    case 'cleared':
      return [];
    default:
      throw new Error('Unknown action: ' + action.type);
  }
}

function Cart() {
  const [cart, dispatch] = useReducer(cartReducer, []);
  return &lt;button onClick={() =&gt; dispatch({ type: 'added', id: 1, name: 'Tea' })}&gt;Add tea&lt;/button&gt;;
}</code></pre>` },
    { h: 'The rules of a reducer (purity)', p: `
      <p>React calls your reducer <b>during rendering</b> to compute the next state, so it must be <b>pure</b>:</p>
      <ul>
        <li><b>Same input, same output.</b> Do not read <code>Date.now()</code>, <code>Math.random()</code>, <code>localStorage</code> or globals. Put the id or timestamp <i>in the action</i>.</li>
        <li><b>No side effects.</b> No network calls, no logging that matters, no <code>setState</code>, no timers. Do those in the handler, before or after dispatching, or in an effect.</li>
        <li><b>No mutation.</b> Return a new object/array; never <code>state.items.push(x)</code>.</li>
        <li><b>Always return state</b> (the same reference if nothing changed: React then skips the render).</li>
      </ul>
      <p>In development <b>StrictMode runs every reducer twice</b> with the same arguments and compares. A mutating or impure reducer produces visible double effects (two items added). That is a feature: it catches the bug before users do.</p>
      <p class="note">Each user interaction should be <b>one action</b> that describes the event, even if it changes many fields. "form_reset" is better than five dispatches of "set_field".</p>` },
    { h: 'useState vs useReducer: how to choose', p: `
      <table><tr><th></th><th>useState</th><th>useReducer</th></tr>
      <tr><td>Code size</td><td>Less code up front</td><td>More boilerplate, less when logic grows</td></tr>
      <tr><td>Readability</td><td>Great for simple updates</td><td>Great when many handlers update the same state</td></tr>
      <tr><td>Debugging</td><td>Hard to see which handler broke it</td><td>Log every action, replay</td></tr>
      <tr><td>Testing</td><td>Test through the component</td><td>Test the pure function alone</td></tr>
      <tr><td>Related fields</td><td>Several <code>useState</code> that must change together (bug risk)</td><td>One state object, one transition</td></tr>
      <tr><td>Passing down</td><td>Pass many setters</td><td>Pass one <code>dispatch</code></td></tr></table>
      <p><b>Rule of thumb:</b> start with <code>useState</code>. Switch to <code>useReducer</code> when you notice (a) many handlers editing the same state, (b) fields that must change together, (c) a status that is really a state machine, or (d) you want to test the logic without rendering.</p>` },
    { h: 'Modelling with actions and state machines', p: `
      <p>Name actions by <b>what the user or system did</b>, and give them the data they need:</p>
      <pre><code>{ type: 'field_changed', name: 'email', value: 'a@b.in' }
{ type: 'submit_started' }
{ type: 'submit_succeeded', orderId: 'OD-1042' }
{ type: 'submit_failed', error: 'Out of stock' }</code></pre>
      <p>A common shape for async work is a <b>status machine</b>. A single <code>status</code> makes impossible states impossible (no "loading and error at once"):</p>
      <pre><code>const initial = { status: 'idle', data: null, error: null };

function fetchReducer(state, action) {
  switch (state.status) {
    case 'idle':
    case 'error':
      if (action.type === 'fetch') return { status: 'loading', data: null, error: null };
      return state;
    case 'loading':
      if (action.type === 'resolve') return { status: 'success', data: action.data, error: null };
      if (action.type === 'reject')  return { status: 'error', data: null, error: action.error };
      return state;
    default:
      return state;
  }
}</code></pre>
      <p>Switching on <b>status first</b> and then on action means an action that makes no sense in the current status is simply ignored. When this grows, a state-machine library (XState, see State libraries) formalises it.</p>` },
    { h: 'Immer: write mutations, get immutability', p: `
      <p>Nested updates with spread get ugly. <b>Immer</b> (npm <code>immer</code>) hands you a <b>draft</b>. You change the draft normally; Immer produces a new immutable object with structural sharing.</p>
      <pre><code>import { produce } from 'immer';

const next = produce(state, draft =&gt; {
  draft.todos[2].done = true;       // looks like mutation
  draft.todos.push({ id: 9, text: 'Ship', done: false });
});                                  // 'state' is untouched; 'next' is a new object</code></pre>
      <p>Two helper packages: <code>use-immer</code> gives <code>useImmer</code> and <code>useImmerReducer</code> (reducer receives a draft and does not need to return). <b>Redux Toolkit's <code>createSlice</code></b> uses Immer inside, which is why RTK reducers can "mutate".</p>
      <p><b>Immer rules:</b> either mutate the draft <i>or</i> return a new value, not both; the result is frozen in development (mutating it later throws); keep state to plain objects, arrays, Map and Set (class instances need <code>immerable</code>).</p>` },
    { h: 'Initialiser, lazy init and resetting', p: `
      <p><code>useReducer(reducer, initialArg, init?)</code>. If you pass a third argument, React calls <code>init(initialArg)</code> once on mount. Use it to avoid building a heavy initial state on each render, or to make "reset" reuse the same function:</p>
      <pre><code>function init(userId) { return { userId, draft: loadDraft(userId), dirty: false }; }
const [state, dispatch] = useReducer(editorReducer, userId, init);
// reducer: case 'reset': return init(action.userId);</code></pre>
      <p>To reset a whole component's state when an id changes, use a <code>key</code> (Rendering chapter) instead of a reset action.</p>` },
    { h: 'Reducer + context: the "mini Redux" pattern', p: `
      <p>Deeply nested components often need to read the state and to dispatch. Put the reducer in a provider component, publish <b>two contexts</b> (state and dispatch), and any descendant can use them:</p>
      <pre><code>const CartState = createContext(null);
const CartDispatch = createContext(null);

export function CartProvider({ children }) {
  const [cart, dispatch] = useReducer(cartReducer, []);
  return (
    &lt;CartState value={cart}&gt;                       {/* React 19: no .Provider needed */}
      &lt;CartDispatch value={dispatch}&gt;
        {children}
      &lt;/CartDispatch&gt;
    &lt;/CartState&gt;
  );
}
export const useCart = () =&gt; useContext(CartState);
export const useCartDispatch = () =&gt; useContext(CartDispatch);</code></pre>
      <p><b>Why two contexts?</b> <code>dispatch</code> never changes, so components that only <i>send</i> actions (an "Add to cart" button) never re-render when the cart changes. Only readers do. The Context chapter covers the re-render rules in depth. In React 18 write <code>&lt;CartState.Provider value=...&gt;</code>.</p>` },
    { h: 'Effects, async work and reducers', p: `
      <p>A reducer cannot fetch. The usual split:</p>
      <ol>
        <li>The event handler (or an effect) <b>does the async work</b>.</li>
        <li>It dispatches <code>fetch_started</code> before, <code>fetch_succeeded</code> / <code>fetch_failed</code> after.</li>
        <li>The reducer only records what happened.</li>
      </ol>
      <pre><code>async function load(dispatch, id) {
  dispatch({ type: 'fetch_started' });
  try {
    const res = await fetch('/api/orders/' + id);
    if (!res.ok) throw new Error('HTTP ' + res.status);
    dispatch({ type: 'fetch_succeeded', data: await res.json() });
  } catch (e) {
    dispatch({ type: 'fetch_failed', error: e.message });
  }
}</code></pre>
      <p>For server data a query library does this better (Data fetching chapter). Reducers remain ideal for <b>client-side</b> state machines: wizards, editors, carts, undo/redo, games.</p>
      <p><b>Undo/redo</b> is easy because state is immutable: keep <code>{ past: [], present, future: [] }</code> and move values between them.</p>` },
    { h: 'Reducers outside React', p: `
      <p>The same idea scales up: <b>Redux</b> is "one big reducer outside React" with a store, middleware and devtools; <b>Redux Toolkit</b> makes it ergonomic; <b>Zustand</b> and <b>XState</b> borrow parts of the model. Learning <code>useReducer</code> is the foundation for all of them (State libraries chapter).</p>` },
  ],
  terms: [
    ['Reducer', 'A pure function <code>(state, action) =&gt; nextState</code> named after Array.reduce: it folds a sequence of actions into one state.'],
    ['Action', 'A plain object describing an event, usually with a <code>type</code> string plus data.'],
    ['dispatch', 'The function returned by <code>useReducer</code> that sends an action to the reducer. Its identity is stable.'],
    ['Pure function', 'Same inputs give same outputs, no side effects, no mutation of arguments.'],
    ['Side effect', 'Anything that reaches outside the function: network, storage, timers, DOM, random, mutating shared data.'],
    ['Initial state', 'The first argument after the reducer; value (or init function result) used on mount.'],
    ['Lazy initialiser', 'Third argument <code>init</code> of useReducer: called once with the initial argument to build the state.'],
    ['Immer', 'Library that turns draft mutations into immutable updates. Used by Redux Toolkit.'],
    ['Draft', 'Immer\'s temporary mutable proxy of your state inside <code>produce</code>.'],
    ['State machine', 'A model with a finite set of statuses and allowed transitions between them.'],
    ['Action creator', 'A helper function that builds an action object, e.g. <code>added(id)</code>. Avoids typos.'],
    ['Discriminated union', 'TypeScript pattern: a union of action types distinguished by <code>type</code>, giving exhaustive checking in the reducer.'],
    ['Stable identity', 'Same reference across renders. <code>dispatch</code> and state setters are stable, so they are safe as effect dependencies.'],
    ['Undo/redo', 'Keeping past and future states so you can step back and forth; trivial with immutable state.'],
  ],
  links: [
    ['Extracting state logic into a reducer', 'https://react.dev/learn/extracting-state-logic-into-a-reducer'],
    ['useReducer reference', 'https://react.dev/reference/react/useReducer'],
    ['Scaling up with reducer and context', 'https://react.dev/learn/scaling-up-with-reducer-and-context'],
    ['Immer documentation', 'https://immerjs.github.io/immer/'],
    ['Redux Toolkit: createSlice', 'https://redux-toolkit.js.org/api/createSlice'],
  ],
  related: ['state-events', 'context', 'state-libraries', 'custom-hooks'],

  arch: [
    {
      id: 'dispatch', title: 'dispatch → reducer → render', vb: [360, 540],
      desc: 'Many UI events dispatch actions. Each action waits in the update queue, the <b>pure reducer</b> computes the next state, React renders, and the DOM is committed. A logger can watch every action because actions are plain data.',
      normal: 'Normal day: actions are reduced and rendered as fast as they arrive.',
      labels: { sent: 'actions', done: 'commits' },
      zones: [{ label: 'React', x: 8, y: 150, w: 344, h: 260, tone: 'net' }],
      nodes: [
        { id: 'ui', label: 'UI events', sub: 'click · type · submit', icon: '👆', x: 180, y: 36, kind: 'source', rate: 1.4, info: { what: 'Buttons, inputs and timers.', how: ['Each handler is one line: <code>dispatch({ type, ... })</code>'] } },
        { id: 'disp', label: 'dispatch()', sub: 'send action', icon: '📨', x: 180, y: 106, conc: 6, cap: 20, info: { what: 'Stable function. It only enqueues the action; nothing is computed yet.', breaks: ['Dispatching inside render causes an infinite loop'] } },
        { id: 'q', label: 'Action queue', sub: 'batched', icon: '📥', x: 180, y: 182, kind: 'queue', queue: true, cap: 8, qmax: 14, info: { what: 'Actions waiting. React processes all queued actions in order in the next render.' } },
        { id: 'red', label: 'Reducer', sub: '(state, action)', icon: '🧮', x: 180, y: 258, fanout: true, conc: 2, cap: 6, info: { what: 'Pure function. Runs during render. Returns the next state; the same reference means "no change".', how: ['StrictMode calls it twice in development'], breaks: ['A fetch or <code>Math.random()</code> inside makes results unpredictable'], see: 'reducers' } },
        { id: 'log', label: 'Action log', sub: 'devtools / debug', icon: '📜', x: 70, y: 340, w: 96, conc: 4, cap: 30, info: { what: 'Because actions are data, you can log, replay or send them to devtools.' } },
        { id: 'view', label: 'Components', sub: 'render new state', icon: '🧩', x: 290, y: 340, w: 96, conc: 2, cap: 8, info: { what: 'Components read the new state and return new elements.' } },
        { id: 'dom', label: 'DOM commit', sub: 'update screen', icon: '✍️', x: 290, y: 420, w: 96, kind: 'store', conc: 6, cap: 30, info: { what: 'Minimal DOM changes are applied.' } },
        { id: 'logs', label: 'Log store', sub: 'timeline', icon: '🗂️', x: 70, y: 420, w: 96, kind: 'store', conc: 6, cap: 40, info: { what: 'A list of past actions you can replay.' } },
      ],
      links: [
        { from: 'ui', to: 'disp' }, { from: 'disp', to: 'q', label: 'action' }, { from: 'q', to: 'red' },
        { from: 'red', to: 'log' }, { from: 'red', to: 'view', label: 'new state' },
        { from: 'view', to: 'dom' }, { from: 'log', to: 'logs' },
      ],
      scenarios: [
        { id: 'burst', label: 'Burst ×6', load: 6, desc: '<b>A flood of actions</b> (drag, scroll, typing fast). They queue and are reduced together; the final state is the same as if they ran one by one. Fewer renders than actions: batching.' },
        { id: 'slowred', label: 'Heavy reducer', slow: { red: 0.15 }, desc: '<b>The reducer does expensive work</b> (sorting 50,000 rows on every action). It runs in render, so everything waits and the queue grows. Fix: keep reducers cheap, normalise data, memoise selectors.' },
        { id: 'slowview', label: 'Slow component', slow: { view: 0.12 }, desc: '<b>Rendering is the bottleneck, not the reducer.</b> Profile before blaming the state design.' },
      ],
    },
    {
      id: 'ctxsplit', title: 'Reducer + two contexts', vb: [360, 500],
      desc: 'The provider owns the reducer. <b>State context</b> changes on every action; <b>dispatch context</b> never changes. So "Add" buttons that only dispatch are untouched, and only the readers re-render.',
      normal: 'Normal day: actions reach the provider; only readers re-render.',
      labels: { sent: 'actions', done: 'renders' },
      zones: [{ label: 'CartProvider', x: 8, y: 70, w: 344, h: 340, tone: 'net' }],
      nodes: [
        { id: 'btn', label: 'Add buttons', sub: 'dispatch only', icon: '➕', x: 180, y: 36, kind: 'source', rate: 1.5, info: { what: 'Components that call <code>useCartDispatch()</code> only.' } },
        { id: 'prov', label: 'Provider', sub: 'useReducer', icon: '🏭', x: 180, y: 120, fanout: true, conc: 3, cap: 12, info: { what: 'Holds <code>[cart, dispatch]</code>. Re-renders on each action, but passes the <b>same children</b> so they are not re-created.', how: ['<code>children</code> prop identity is unchanged, so React skips them'] } },
        { id: 'badge', label: 'CartBadge', sub: 'reads state', icon: '🛒', x: 65, y: 220, w: 96, conc: 2, cap: 14, info: { what: 'Reads the cart; re-renders on every change.' } },
        { id: 'tbl', label: 'CartTable', sub: 'reads state', icon: '📋', x: 180, y: 220, w: 96, conc: 1, cap: 5, info: { what: 'Reads the cart; heavier.' } },
        { id: 'sum', label: 'Total', sub: 'reads state', icon: '💰', x: 295, y: 220, w: 96, conc: 2, cap: 14, info: { what: 'Derived total.' } },
        { id: 'dom', label: 'DOM', sub: 'commit', icon: '✍️', x: 180, y: 330, kind: 'store', conc: 8, cap: 40, info: { what: 'Only readers touch the DOM.' } },
        { id: 'prod', label: 'ProductGrid', sub: 'dispatch only', icon: '🛍️', x: 180, y: 450, w: 120, conc: 1, cap: 2, info: { what: 'A heavy grid of products that only dispatches. It is not connected to the state flow, so it never re-renders on cart updates.', breaks: ['With ONE combined context it would re-render on every action'] } },
      ],
      links: [
        { from: 'btn', to: 'prov', label: 'dispatch' },
        { from: 'prov', to: 'badge' }, { from: 'prov', to: 'tbl' }, { from: 'prov', to: 'sum' },
        { from: 'badge', to: 'dom' }, { from: 'tbl', to: 'dom' }, { from: 'sum', to: 'dom' },
      ],
      scenarios: [
        { id: 'many', label: 'Rapid adds ×5', load: 5, desc: '<b>Shoppers add lots of items.</b> Readers re-render; <code>ProductGrid</code> (bottom, no arrows in) is never involved because it only uses the stable dispatch.' },
        { id: 'slowtbl', label: 'CartTable slow', slow: { tbl: 0.1 }, desc: '<b>The table is expensive.</b> Because it reads state it is the bottleneck. Options: <code>memo</code> rows, virtualise, or select a slice with a store library.' },
      ],
    },
  ],

  flows: [
    {
      title: 'One action through the reducer', diagram: 'dispatch',
      steps: [
        { t: 'A handler dispatches an action', links: ['ui>disp'], d: '<p><code>dispatch({ type: \'added\', id: 7 })</code>. The action is a small plain object: it describes <b>what happened</b>, not how to update.</p>' },
        { t: 'React queues it', links: ['disp>q'], d: '<p>Nothing is computed yet. Several dispatches in the same event just add to the queue. <code>dispatch</code> returns <code>undefined</code>.</p>', warn: 'Reading <code>state</code> after <code>dispatch</code> still gives the old snapshot.' },
        { t: 'The reducer runs in render', links: ['q>red'], d: '<p>React calls <code>reducer(state, action)</code> for each queued action in order, starting from the previous state. It must be pure; in StrictMode it runs twice to check.</p>' },
        { t: 'New state goes to the components', links: ['red>view'], d: '<p>If the reducer returned a new reference React re-renders the component (and children). If it returned the same <code>state</code>, React bails out.</p>' },
        { t: 'Commit and log', links: ['view>dom', 'red>log', 'log>logs'], d: '<p>The DOM is updated. Because actions are data, a debug middleware or your own logger can record every one: a free audit trail and time-travel debugging.</p>', tip: 'You can rebuild any past state with <code>actions.reduce(reducer, initial)</code>.' },
      ],
    },
    {
      title: 'Why split state and dispatch', diagram: 'ctxsplit',
      steps: [
        { t: 'A button dispatches', links: ['btn>prov'], d: '<p>It reads only the dispatch context, whose value never changes.</p>' },
        { t: 'The provider re-renders', nodes: ['prov'], d: '<p>The reducer produced a new cart, so the provider\'s state changed and the state context gets a new value.</p>' },
        { t: 'Only state readers update', links: ['prov>badge', 'prov>tbl', 'prov>sum'], d: '<p>React walks the tree for components that <b>read the state context</b> and re-renders exactly those.</p>' },
        { t: 'Dispatch-only components are skipped', nodes: ['prod'], d: '<p>The product grid does not read the state context, and <code>children</code> is the same element as before, so React reuses it.</p>', tip: 'This is the pattern in the official "Scaling up with reducer and context" guide.' },
      ],
    },
  ],

  playground: [
    { title: 'Cart with useReducer', desc: 'All rules live in <code>cartReducer</code>: adding an existing item increments, quantity never goes below 1, remove deletes. Handlers are one-liners.',
      try: ['Add the same product twice.', 'Add an action type "discount" with a percentage and apply it to the total.', 'Throw on an unknown action type, then dispatch one to see the error.'],
      code: `const { useReducer } = React;

const PRODUCTS = [{ id: 1, name: 'Chai', price: 220 }, { id: 2, name: 'Coffee', price: 340 }, { id: 3, name: 'Tiffin', price: 599 }];

function cartReducer(state, action) {
  switch (action.type) {
    case 'added': {
      const found = state.find(l => l.id === action.product.id);
      if (found) return state.map(l => (l.id === found.id ? { ...l, qty: l.qty + 1 } : l));
      return [...state, { ...action.product, qty: 1 }];
    }
    case 'decreased':
      return state.map(l => (l.id === action.id ? { ...l, qty: Math.max(1, l.qty - 1) } : l));
    case 'removed': return state.filter(l => l.id !== action.id);
    case 'cleared': return [];
    default: throw new Error('Unknown action: ' + action.type);
  }
}

function App() {
  const [cart, dispatch] = useReducer(cartReducer, []);
  const total = cart.reduce((s, l) => s + l.price * l.qty, 0);
  return (
    <div style={{ fontFamily: 'sans-serif', padding: 12 }}>
      {PRODUCTS.map(p => (
        <button key={p.id} onClick={() => dispatch({ type: 'added', product: p })}>+ {p.name}</button>
      ))}
      <ul>
        {cart.map(l => (
          <li key={l.id}>{l.name} x {l.qty} = {l.price * l.qty}{' '}
            <button onClick={() => dispatch({ type: 'decreased', id: l.id })}>-</button>{' '}
            <button onClick={() => dispatch({ type: 'removed', id: l.id })}>remove</button>
          </li>
        ))}
      </ul>
      <b>Total: {total}</b> <button onClick={() => dispatch({ type: 'cleared' })}>clear</button>
    </div>
  );
}` },
    { title: 'Undo / redo with a reducer', desc: 'Immutable state makes history trivial: keep <code>past</code>, <code>present</code>, <code>future</code>. Draw on the counter, then undo and redo.',
      try: ['Click +1 and +10 a few times, then Undo.', 'After an Undo do a new change. What happens to Redo?', 'Limit history to 5 steps.'],
      code: `const { useReducer } = React;

function history(state, action) {
  const { past, present, future } = state;
  switch (action.type) {
    case 'add':
      return { past: [...past, present], present: present + action.n, future: [] };
    case 'undo':
      if (!past.length) return state;
      return { past: past.slice(0, -1), present: past[past.length - 1], future: [present, ...future] };
    case 'redo':
      if (!future.length) return state;
      return { past: [...past, present], present: future[0], future: future.slice(1) };
    default: return state;
  }
}

function App() {
  const [s, dispatch] = useReducer(history, { past: [], present: 0, future: [] });
  return (
    <div style={{ fontFamily: 'sans-serif', padding: 12 }}>
      <h2>{s.present}</h2>
      <button onClick={() => dispatch({ type: 'add', n: 1 })}>+1</button>{' '}
      <button onClick={() => dispatch({ type: 'add', n: 10 })}>+10</button>{' '}
      <button disabled={!s.past.length} onClick={() => dispatch({ type: 'undo' })}>Undo</button>{' '}
      <button disabled={!s.future.length} onClick={() => dispatch({ type: 'redo' })}>Redo</button>
      <p>past: [{s.past.join(', ')}] future: [{s.future.join(', ')}]</p>
    </div>
  );
}` },
    { title: 'Async status machine', desc: 'A fake request with a <code>status</code> reducer. Impossible combinations cannot exist. Errors happen randomly one time in three.',
      try: ['Click Load repeatedly, including while loading.', 'Why is clicking during "loading" ignored?', 'Add a "retry count" to the state.'],
      code: `const { useReducer } = React;

function reducer(state, action) {
  switch (state.status) {
    case 'idle':
    case 'error':
      if (action.type === 'fetch') return { status: 'loading', data: null, error: null };
      return state;
    case 'loading':
      if (action.type === 'resolve') return { status: 'success', data: action.data, error: null };
      if (action.type === 'reject') return { status: 'error', data: null, error: action.error };
      return state;
    default:
      if (action.type === 'fetch') return { status: 'loading', data: state.data, error: null };
      return state;
  }
}

function fakeApi() {
  return new Promise((ok, fail) => setTimeout(
    () => (Math.random() < 0.33 ? fail(new Error('Server busy')) : ok(['Pune', 'Chennai', 'Jaipur'])), 900));
}

function App() {
  const [s, dispatch] = useReducer(reducer, { status: 'idle', data: null, error: null });
  function load() {
    dispatch({ type: 'fetch' });
    fakeApi().then(
      data => dispatch({ type: 'resolve', data }),
      e => dispatch({ type: 'reject', error: e.message }));
  }
  console.log('status:', s.status);
  return (
    <div style={{ fontFamily: 'sans-serif', padding: 12 }}>
      <button onClick={load} disabled={s.status === 'loading'}>Load cities</button>
      <p>status: <b>{s.status}</b></p>
      {s.error && <p style={{ color: 'crimson' }}>{s.error}</p>}
      {s.data && <ul>{s.data.map(c => <li key={c}>{c}</li>)}</ul>}
    </div>
  );
}` },
  ],

  options: {
    intro: 'Four ways to hold state that changes in many ways. They are steps on one ladder: start left, move right only when you feel the pain.',
    cols: ['', 'useState', 'useReducer', 'useReducer + context', 'Redux Toolkit / store'],
    rows: [
      ['Update logic', 'In handlers', 'In one pure function', 'In one pure function', 'In slices (Immer)'],
      ['Sharing', 'Props', 'Props (pass dispatch)', 'Context (any depth)', 'Anywhere, selectors'],
      ['Re-render control', 'Component only', 'Component only', 'All readers of a context', 'Per selector'],
      ['Devtools / time travel', 'React DevTools', 'React DevTools', 'React DevTools', 'Redux DevTools'],
      ['Boilerplate', 'Lowest', 'Low', 'Medium', 'Medium-high'],
      ['Test the logic alone', 'Awkward', 'Easy', 'Easy', 'Easy'],
      ['Best for', 'One value, simple toggles', 'Forms, wizards, carts', 'Feature-wide state (cart, editor)', 'Large apps, many teams'],
    ],
    best: [
      { name: 'useState', when: 'One or two independent values. Default.' },
      { name: 'useReducer', when: 'Related fields, many ways to update, a state machine, or you want unit tests for the logic.' },
      { name: 'useReducer + context', when: 'A feature subtree (cart, editor, wizard) shares state and update logic. Not for fast-changing global data.' },
      { name: 'Redux Toolkit / Zustand', when: 'App-wide state read selectively by many components, or you need middleware and devtools.' },
    ],
  },
  decide: {
    title: 'useState or useReducer?', start: 'q1',
    nodes: {
      q1: { q: 'Is it a single value (boolean, string, number) with simple updates?', a: [['Yes', 'rState'], ['No', 'q2']] },
      q2: { q: 'Do several fields have to change together, or do you have a status like idle / loading / error?', a: [['Yes', 'rReducer'], ['No', 'q3']] },
      q3: { q: 'Do many different handlers update the same state, or do you want to unit test the logic without rendering?', a: [['Yes', 'rReducer'], ['No', 'rState']] },
      rState: { r: 'useState', why: 'Less code, easy to read. Use updater functions when depending on the previous value.' },
      rReducer: { r: 'useReducer', why: 'One pure function holds the rules. Consider Immer if nested updates hurt. Add context if the state is needed far away.' },
    },
  },

  cost: {
    intro: 'How much work do actions cause? Compare rendering after <b>every action</b> with React 18 batching, which renders once per event. Estimates are editable.',
    measure: { suffix: ' ms', per: ' per second of use', unit: 'ms' },
    inputs: [
      { id: 'ev', label: 'User events per second', min: 1, max: 60, val: 20, unit: '/s' },
      { id: 'per', label: 'Dispatches per event', min: 1, max: 50, val: 5, unit: '' },
      { id: 'ms', label: 'Cost of one render of the subtree', min: 1, max: 40, val: 3, unit: 'ms' },
    ],
    plans: [
      { name: 'Render after every dispatch', note: 'what unbatched code would do', noBest: true, items: [
        { label: 'Renders per second', unit: 'ms', price: 1, qty: v => v.ev * v.per * v.ms } ] },
      { name: 'React 18 batching', note: 'one render per event', items: [
        { label: 'Renders per second', unit: 'ms', price: 1, qty: v => v.ev * v.ms } ] },
      { name: 'One action per event + batching', note: 'the recommended style', items: [
        { label: 'Renders per second', unit: 'ms', price: 1, qty: v => v.ev * v.ms },
        { label: 'Reducer work', note: '~0.05 ms per action', unit: 'ms', price: 0.05, qty: v => v.ev } ] },
    ],
    tips: [
      'Batching already saves you from most of the cost; the real lever is the cost of one render (colocate, memo, virtualise).',
      'Keep one dispatch per user interaction so the history of actions reads like the user\'s story.',
      'A budget of 1000 ms per second means the main thread is 100% busy. Aim far below that.',
    ],
  },

  build: {
    intro: 'Build a checkout wizard whose logic is a testable reducer: steps, field edits, validation and a final submit status.',
    arch: '<code>wizardReducer</code> (pure, tested alone) → <code>useReducer</code> in <code>Wizard</code> → small step components that only dispatch.',
    steps: [
      { t: 'Create the project and install tools', d: 'Vitest runs the reducer test without a browser.',
        shell: 'npm create vite@latest wizard -- --template react\ncd wizard\nnpm install\nnpm i -D vitest' },
      { t: 'Write the reducer first', d: 'No React needed. Every transition is explicit.',
        code: `// src/wizardReducer.js
export const initial = { step: 0, form: { name: '', pin: '' }, status: 'editing', error: null };

export function wizardReducer(state, action) {
  switch (action.type) {
    case 'field_changed':
      return { ...state, form: { ...state.form, [action.name]: action.value } };
    case 'next':
      return state.step < 2 ? { ...state, step: state.step + 1 } : state;
    case 'back':
      return state.step > 0 ? { ...state, step: state.step - 1 } : state;
    case 'submit_started':
      return { ...state, status: 'submitting', error: null };
    case 'submit_succeeded':
      return { ...state, status: 'done' };
    case 'submit_failed':
      return { ...state, status: 'editing', error: action.error };
    default:
      throw new Error('Unknown action: ' + action.type);
  }
}` },
      { t: 'Test it', d: 'Pure functions are the easiest thing in React to test.',
        test: `// src/wizardReducer.test.js  (run: npx vitest run)
import { wizardReducer, initial } from './wizardReducer';
import { expect, test } from 'vitest';

test('cannot go back from step 0', () => {
  expect(wizardReducer(initial, { type: 'back' })).toBe(initial);   // same reference: no re-render
});
test('typing updates one field, keeps others', () => {
  const s = wizardReducer(initial, { type: 'field_changed', name: 'name', value: 'Asha' });
  expect(s.form).toEqual({ name: 'Asha', pin: '' });
  expect(initial.form.name).toBe('');                               // original not mutated
});` },
      { t: 'Wire it to React', d: 'The component only dispatches and renders.',
        code: `// src/Wizard.jsx
import { useReducer } from 'react';
import { wizardReducer, initial } from './wizardReducer';

export default function Wizard() {
  const [s, dispatch] = useReducer(wizardReducer, initial);
  async function submit() {
    dispatch({ type: 'submit_started' });
    try {
      await new Promise(r => setTimeout(r, 600));                  // pretend POST
      dispatch({ type: 'submit_succeeded' });
    } catch (e) { dispatch({ type: 'submit_failed', error: e.message }); }
  }
  if (s.status === 'done') return <p>Order placed.</p>;
  return (
    <section>
      <h2>Step {s.step + 1} of 3</h2>
      {s.step === 0 && <input value={s.form.name} onChange={e => dispatch({ type: 'field_changed', name: 'name', value: e.target.value })} />}
      {s.step === 1 && <input value={s.form.pin} onChange={e => dispatch({ type: 'field_changed', name: 'pin', value: e.target.value })} />}
      {s.step === 2 && <button onClick={submit} disabled={s.status === 'submitting'}>Place order</button>}
      <button onClick={() => dispatch({ type: 'back' })}>Back</button>
      <button onClick={() => dispatch({ type: 'next' })}>Next</button>
      {s.error && <p role="alert">{s.error}</p>}
    </section>
  );
}` },
      { t: 'Optional: Immer', d: 'Replace spreads with draft edits when nesting grows.',
        shell: 'npm i immer use-immer',
        code: `import { useImmerReducer } from 'use-immer';

function reducer(draft, action) {
  switch (action.type) {
    case 'field_changed': draft.form[action.name] = action.value; break;   // no return needed
    case 'next': if (draft.step < 2) draft.step++; break;
  }
}
const [s, dispatch] = useImmerReducer(reducer, initial);` },
    ],
    verify: [
      '<code>npx vitest run</code> passes without rendering anything.',
      'In StrictMode (default in the Vite template) typing adds each letter once, proving the reducer is pure.',
      'Pressing Back at step 1 causes no re-render (React DevTools highlight stays off).',
    ],
  },

  pitfalls: [
    { t: 'Mutating state in the reducer', symptom: 'UI does not update, or items appear twice in development.', cause: '<code>state.push(x); return state;</code> returns the same reference; StrictMode runs it twice.', fix: 'Return new arrays/objects, or use Immer.' },
    { t: 'Side effects in the reducer', symptom: 'Duplicate network calls or double logs.', cause: 'The reducer runs during render and twice in StrictMode.', fix: 'Do effects in handlers/effects; reducers only compute state.' },
    { t: 'Random or time values inside', symptom: 'Different results each run; flaky tests.', cause: '<code>crypto.randomUUID()</code> or <code>Date.now()</code> in the reducer.', fix: 'Generate in the handler and put it in the action payload.' },
    { t: 'Missing default / forgetting to return', symptom: 'State becomes <code>undefined</code> after an unknown action.', cause: 'A <code>switch</code> case with no return.', fix: 'Throw in <code>default</code> and return in every case.' },
    { t: 'Setter-style actions', symptom: 'The reducer is just <code>setX</code> wrapped; the logic is back in the handlers.', cause: 'Action names like <code>set_qty</code> push decisions out to callers.', fix: 'Name events; let the reducer decide the result.' },
    { t: 'One giant context re-rendering everyone', symptom: 'Typing in one field re-renders the entire page.', cause: 'State and dispatch in a single context value.', fix: 'Split state and dispatch contexts, split by domain, or use a store with selectors.' },
    { t: 'Dispatching in render', symptom: '"Too many re-renders".', cause: '<code>dispatch</code> called while rendering.', fix: 'Dispatch from handlers or effects.' },
    { t: 'Using a reducer for one boolean', symptom: 'More code than value.', cause: 'Over-engineering.', fix: 'Use <code>useState</code>.' },
  ],
  checklist: [
    'Reducer is pure: no fetch, random, Date, storage, or mutation.',
    'Actions are named after events and carry all data needed (ids, timestamps).',
    'Unknown actions throw (or are deliberately ignored) in <code>default</code>.',
    'Status modelled as one field, with transitions checked per status.',
    'Reducer has unit tests that run without React.',
    'State and dispatch exposed in separate contexts when shared.',
    'Immer used for deep updates instead of fragile spread chains.',
    'Async work lives in handlers/effects/query libraries and dispatches started/succeeded/failed.',
  ],
  quiz: [
    { q: 'Which belongs inside a reducer?', a: ['fetch(\'/api\')', 'Math.random()', 'Computing the next state from state and action', 'localStorage.setItem'], c: 2, why: 'Reducers are pure calculations. Everything else belongs in handlers or effects.' },
    { q: 'What does <code>dispatch</code> return and when does the reducer run?', a: ['The new state, immediately', 'Nothing; the reducer runs on the next render', 'A promise', 'The old state'], c: 1, why: 'dispatch only queues the action. State is a snapshot until the next render.' },
    { q: 'Why does StrictMode call reducers twice in development?', a: ['To make the app slower', 'To expose impure reducers', 'A React bug', 'To cache results'], c: 1, why: 'Pure functions give identical results twice; impurity shows up as duplicates.' },
    { q: 'Why split state and dispatch into two contexts?', a: ['Context requires two values', 'dispatch never changes, so dispatch-only components do not re-render', 'It is faster to type', 'It makes state immutable'], c: 1, why: 'Consumers of a context re-render when its value changes. dispatch is stable.' },
    { q: 'You return the same <code>state</code> object from the reducer for an unknown case. Result?', a: ['An error', 'React skips re-rendering', 'An infinite loop', 'State reset to initial'], c: 1, why: 'Same reference (Object.is) means no change.' },
    { q: 'What does Immer let you do?', a: ['Mutate real state directly', 'Write mutating code on a draft that produces a new immutable value', 'Skip reducers', 'Speed up the DOM'], c: 1, why: 'Immer records draft changes and produces a new object with structural sharing.' },
    { q: 'Which is the better action name?', a: ['set_cart', 'item_added', 'update', 'change'], c: 1, why: 'Name what happened; the reducer decides how state changes.' },
  ],
});

