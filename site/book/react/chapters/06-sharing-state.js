BOOK.add({
  id: 'context', part: 6, order: 1, icon: '🌐', minutes: 40,
  title: 'Context',
  tagline: 'Pass data through the tree without prop drilling, and know exactly when every consumer re-renders.',
  summary: '<b>Context</b> lets a component make a value available to <b>every component below it</b>, at any depth, without passing props through each level. It is perfect for rarely-changing, widely-needed data (theme, locale, current user). It is <b>not</b> a state manager: when the value changes, <b>every consumer re-renders</b>.',
  analogy: 'A building\'s PA system. Instead of walking a message from room to room (prop drilling), the manager speaks into the PA (the provider) and everyone who tuned in (<code>useContext</code>) hears it. The catch: when the announcement changes, <i>everyone</i> listening stops what they are doing, even if the change did not concern them.',
  points: [
    'Three parts: <code>createContext(default)</code>, a <b>provider</b> that supplies the value, and <code>useContext(Ctx)</code> (or <code>use(Ctx)</code>) to read it.',
    '<b>React 19:</b> render the context itself as the provider, <code>&lt;ThemeContext value={...}&gt;</code>. In React 18 write <code>&lt;ThemeContext.Provider value={...}&gt;</code>.',
    '<b>A consumer re-renders whenever the provider\'s value changes</b> (compared with <code>Object.is</code>), even if it reads one field of an object. <code>memo</code> does not stop this.',
    'A <b>new object literal</b> as <code>value</code> on every render makes every consumer re-render every time. Memoise it or keep it in state.',
    '<b>Split contexts</b> by change frequency and by role (state vs dispatch). Fast-changing data in its own context.',
    '<b>Context + useReducer</b> is the standard "small app store". For fine-grained updates move to a store library.',
    'Prefer <b>composition</b> (passing <code>children</code> or components as props) before reaching for context.',
    'Do not put <b>server data</b> in context; use a query library. Context also works only in Client Components.',
  ],
  read: [
    { h: 'The problem: prop drilling', p: `
      <p>Imagine <code>App → Layout → Sidebar → UserMenu → Avatar</code>, and <code>Avatar</code> needs the logged-in user. Passing <code>user</code> through <code>Layout</code> and <code>Sidebar</code>, which do not use it, is <b>prop drilling</b>. A little is fine and even good (explicit and easy to trace). When it spans many layers or many props, context helps.</p>
      <p>Before context, try <b>composition</b>: let the top component build the part that needs the data and pass it down as <code>children</code> or a prop:</p>
      <pre><code>&lt;Layout sidebar={&lt;Sidebar&gt;&lt;UserMenu user={user} /&gt;&lt;/Sidebar&gt;} /&gt;     // Layout and Sidebar never see "user"</code></pre>
      <p>See the Composition chapter. Use context when many components at different depths need the same value.</p>` },
    { h: 'createContext, provider, useContext', p: `
      <pre><code>// ThemeContext.jsx
import { createContext, useContext, useState } from 'react';

const ThemeContext = createContext('light');            // 1. create (default = value without a provider)

export function ThemeProvider({ children }) {
  const [theme, setTheme] = useState('light');
  const value = { theme, toggle: () =&gt; setTheme(t =&gt; (t === 'light' ? 'dark' : 'light')) };
  return &lt;ThemeContext value={value}&gt;{children}&lt;/ThemeContext&gt;;    // 2. provide (React 19)
  // React 18: &lt;ThemeContext.Provider value={value}&gt;...&lt;/ThemeContext.Provider&gt;
}

export function useTheme() {                            // 3. consume through a custom hook
  return useContext(ThemeContext);   // simplest form; see the throwing version below
}</code></pre>
      <p>Cleaner pattern: use <code>null</code> as the default and <b>throw</b> from the hook if there is no provider, so a missing provider fails loudly with a clear message:</p>
      <pre><code>const ThemeContext = createContext(null);
export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used inside &lt;ThemeProvider&gt;');
  return ctx;
}</code></pre>
      <p><b>Rules:</b> <code>useContext</code> reads the value of the <b>closest provider above</b> the component. Providers can be nested to override values for a subtree (a dark card inside a light page). The <b>default value</b> is used only when there is no provider above at all. Wrap the provider near the top (<code>main.jsx</code>) or around the feature that needs it.</p>
      <p><b>React 19: <code>use(Ctx)</code>.</b> Like <code>useContext</code>, but it can be called <b>conditionally</b> (after an early return, inside an <code>if</code>). Use whichever reads better; <code>useContext</code> remains fully supported.</p>` },
    { h: 'How context re-renders (the rule that matters)', p: `
      <p>When a provider receives a new <code>value</code> (different by <code>Object.is</code>), React finds every component below it that <b>reads that context</b> and re-renders it, <b>skipping any <code>memo</code> in between</b>. Components that do not read the context are not affected by it (they only re-render if their own parent does).</p>
      <ul>
        <li><b>No selectors.</b> A component reading <code>useContext(AppCtx)</code> re-renders when <i>any</i> field of the value changes, even one it never uses.</li>
        <li><b>Identity matters.</b> <code>value={{ user, theme }}</code> creates a <b>new object on every render of the provider</b>, so all consumers re-render whenever the provider re-renders, even if user and theme are identical.</li>
        <li><b>The provider re-rendering is not the same as the value changing.</b> If the provider\'s parent re-renders but you pass a stable value (state or memoised), consumers are skipped. Children passed via <code>children</code> are also skipped.</li>
      </ul>
      <pre><code>// BAD: new object every render of App
function App() {
  const [user, setUser] = useState(null);
  return &lt;UserCtx value={{ user, setUser }}&gt;...&lt;/UserCtx&gt;;       // every App render re-renders all consumers
}

// OK: stable identity unless user changes (setUser is stable)
function App() {
  const [user, setUser] = useState(null);
  const value = useMemo(() =&gt; ({ user, setUser }), [user]);
  return &lt;UserCtx value={value}&gt;...&lt;/UserCtx&gt;;
}</code></pre>
      <p class="note">With the <b>React Compiler</b> the memoisation of <code>value</code> is automatic, but the design advice below (split contexts) still applies, because the value really does change.</p>` },
    { h: 'Optimising: split contexts', p: `
      <p>Since there are no selectors, you control re-renders by <b>how you carve up contexts</b>.</p>
      <table><tr><th>Technique</th><th>Example</th><th>Effect</th></tr>
      <tr><td>Separate by change frequency</td><td><code>ThemeContext</code> (rare) and <code>CursorContext</code> (60/s)</td><td>Theme consumers are unaffected by cursor moves</td></tr>
      <tr><td>Separate state and dispatch</td><td><code>CartStateContext</code> + <code>CartDispatchContext</code></td><td>Buttons that only dispatch never re-render</td></tr>
      <tr><td>Separate by domain</td><td>Auth, Cart, Settings in different providers</td><td>Changes stay local</td></tr>
      <tr><td>Memoise the value</td><td><code>useMemo(() =&gt; ({...}), [deps])</code></td><td>Provider re-renders no longer cascade</td></tr>
      <tr><td>Keep state low</td><td>Provider around the feature, not the whole app</td><td>Smaller blast radius</td></tr>
      <tr><td>Memoise heavy consumers' children</td><td>Consumer reads context, passes slice to <code>memo</code> child</td><td>Heavy child re-renders only when its slice changes</td></tr></table>
      <p><code>useContextSelector</code> was proposed for React but has <b>not shipped</b>. If you need selector-style subscriptions, use a store (Zustand, Redux Toolkit, Jotai) or the community <code>use-context-selector</code> package. These are built on <code>useSyncExternalStore</code>.</p>` },
    { h: 'Context + useReducer: the standard pattern', p: `
      <p>The combination gives you a small, dependency-free app store: the reducer holds the rules, two contexts publish state and dispatch.</p>
      <pre><code>const TasksCtx = createContext(null);
const TasksDispatchCtx = createContext(null);

export function TasksProvider({ children }) {
  const [tasks, dispatch] = useReducer(tasksReducer, []);
  return (
    &lt;TasksCtx value={tasks}&gt;
      &lt;TasksDispatchCtx value={dispatch}&gt;{children}&lt;/TasksDispatchCtx&gt;
    &lt;/TasksCtx&gt;
  );
}
export const useTasks = () =&gt; useContext(TasksCtx);
export const useTasksDispatch = () =&gt; useContext(TasksDispatchCtx);</code></pre>
      <p>Because <code>children</code> comes from outside, the provider re-rendering does not re-render the whole subtree; only components calling <code>useTasks()</code> update. This scales well for one feature (cart, editor, wizard). For app-wide, high-frequency state, prefer a store.</p>` },
    { h: 'Good uses, and when NOT to use context', p: `
      <table><tr><th>Good use</th><th>Why it works</th></tr>
      <tr><td>Theme, colour mode, density</td><td>Changes rarely; read everywhere</td></tr>
      <tr><td>Locale and translations</td><td>Rarely changes</td></tr>
      <tr><td>Current user / auth session</td><td>Changes on login/logout only</td></tr>
      <tr><td>Router, form instance, toast API, feature flags</td><td>Stable objects/functions</td></tr>
      <tr><td>Compound components (Tabs, Accordion) sharing internal state</td><td>Scoped to one component family</td></tr></table>
      <table><tr><th>Avoid context for</th><th>Use instead</th></tr>
      <tr><td>Server data (lists, details)</td><td>TanStack Query / RTK Query / framework loaders</td></tr>
      <tr><td>High-frequency values (mouse position, scroll, timers, typing text)</td><td>Local state, refs, or a store with selectors</td></tr>
      <tr><td>Large, frequently changing global state with many readers</td><td>Zustand / Redux Toolkit / Jotai</td></tr>
      <tr><td>Avoiding two levels of props</td><td>Plain props or composition</td></tr>
      <tr><td>Anything on the server only</td><td>Server Components cannot use context; read data directly or pass props to client components</td></tr></table>` },
    { h: 'Structure, testing and gotchas', p: `
      <ul>
        <li><b>One file per context:</b> create the context, the provider and the hook together; export the provider and hook, <i>not</i> the raw context. Callers cannot misuse it.</li>
        <li><b>Provider order:</b> several providers nest ("provider pyramid"). Combine them in one <code>AppProviders</code> component to keep <code>main.jsx</code> clean.</li>
        <li><b>Testing:</b> render the component inside its provider (<code>render(&lt;ThemeProvider&gt;&lt;Button /&gt;&lt;/ThemeProvider&gt;)</code>) or create a <code>renderWithProviders</code> helper. Tests should pass real value, not mock the context.</li>
        <li><b>Hot reload / duplicate modules:</b> two copies of the same context module (for example, a library bundled twice) create two separate contexts, so the consumer sees the default value. Check dependency duplication.</li>
        <li><b>Default value surprise:</b> reading with no provider silently gives the default. Prefer the throw-in-hook pattern.</li>
        <li><b>Portals:</b> context flows through portals (a modal rendered with <code>createPortal</code> still sees its React ancestors\' context).</li>
        <li><b>Layered override:</b> a nested provider replaces the value only for its subtree. Great for per-section themes.</li>
      </ul>` },
    { h: 'Context in React 19 and with libraries', p: `
      <ul>
        <li><code>&lt;Context value&gt;</code> replaces <code>&lt;Context.Provider&gt;</code>. <code>Provider</code> still works; a codemod will migrate it, and it is expected to be deprecated later.</li>
        <li><code>use(Context)</code> can be conditional; <code>use(promise)</code> pairs with Suspense (see Data fetching).</li>
        <li><b>Server Components:</b> cannot create or read context. Put providers in a <code>'use client'</code> file and let server components pass them <code>children</code>.</li>
        <li>Libraries built on context: React Router, TanStack Query (<code>QueryClientProvider</code>), Redux (<code>Provider</code>), UI kits (theme). The store libraries inside pass a <b>stable store object</b> through context and subscribe components individually, which avoids the "everyone re-renders" problem.</li>
      </ul>` },
  ],
  terms: [
    ['Context', 'A way for a component to provide a value to its whole subtree without passing props.'],
    ['createContext', 'Creates a context object with a default value.'],
    ['Provider', 'The component that supplies a context value. In React 19: the context itself, <code>&lt;Ctx value&gt;</code>.'],
    ['useContext', 'Hook that reads the nearest provider\'s value and subscribes the component to its changes.'],
    ['use (React 19)', 'API that reads a context or a promise; unlike hooks it can be called conditionally.'],
    ['Consumer', 'Any component that reads a context value.'],
    ['Prop drilling', 'Passing props through many intermediate components that do not use them.'],
    ['Default value', 'The value returned when no provider exists above the consumer.'],
    ['Value identity', 'Whether the provider\'s <code>value</code> is the same reference as last render; decides if consumers re-render.'],
    ['Split context', 'Dividing one big context into smaller ones by change frequency or role.'],
    ['State/dispatch contexts', 'Two contexts from a reducer: one for state, one for the stable dispatch function.'],
    ['Composition', 'Passing components or <code>children</code> as props instead of data, avoiding drilling.'],
    ['Selector', 'A function picking a slice of a larger state so a component re-renders only if that slice changes. Not available with plain context.'],
    ['useSyncExternalStore', 'React hook for subscribing to an external store; the base of Redux, Zustand and others.'],
    ['Compound component', 'A family of components (Tabs, Tab, Panel) that share implicit state through context.'],
  ],
  links: [
    ['Passing data deeply with context', 'https://react.dev/learn/passing-data-deeply-with-context'],
    ['createContext', 'https://react.dev/reference/react/createContext'],
    ['useContext', 'https://react.dev/reference/react/useContext'],
    ['use (React 19)', 'https://react.dev/reference/react/use'],
    ['Scaling up with reducer and context', 'https://react.dev/learn/scaling-up-with-reducer-and-context'],
    ['React 19 release: context as provider', 'https://react.dev/blog/2024/12/05/react-19'],
  ],
  related: ['state-events', 'reducers', 'state-libraries', 'composition', 'custom-hooks'],

  arch: [
    {
      id: 'bigctx', title: 'One big context', vb: [360, 520],
      desc: 'One provider holds <code>{ user, theme, mouse }</code>. The mouse changes constantly, so <b>every consumer re-renders</b> even though only <code>Cursor</code> cares. Heavy <code>Chart</code> only wanted the theme.',
      normal: 'Value changes: all consumers re-render each time, memo or not.',
      labels: { sent: 'changes', done: 'renders' },
      zones: [{ label: 'AppContext.Provider', x: 8, y: 80, w: 344, h: 270, tone: 'net' }],
      nodes: [
        { id: 'src', label: 'Value changes', sub: 'mouse / state', icon: '🖱️', x: 180, y: 36, kind: 'source', rate: 2, info: { what: 'Something inside the provider\'s state changes (here: frequently).' } },
        { id: 'prov', label: 'Provider', sub: 'new value', icon: '📡', x: 180, y: 122, fanout: true, conc: 4, cap: 14, info: { what: 'Gets a new <code>value</code>. React marks every consumer for re-render.', breaks: ['<code>value={{...}}</code> inline: new identity on every provider render'], see: 'context' } },
        { id: 'cur', label: 'Cursor', sub: 'uses mouse', icon: '🖱️', x: 65, y: 220, w: 96, conc: 2, cap: 16, info: { what: 'Genuinely needs the changing value.' } },
        { id: 'btn', label: 'ThemeButton', sub: 'uses theme', icon: '🎨', x: 180, y: 220, w: 96, conc: 2, cap: 16, info: { what: 'Uses only <code>theme</code>, yet re-renders on every mouse move.' } },
        { id: 'chart', label: 'Chart', sub: 'uses theme', icon: '📈', x: 295, y: 220, w: 96, conc: 1, cap: 3, info: { what: 'Heavy. Only needs <code>theme</code>. <code>memo</code> cannot save it: context bypasses memo.', breaks: ['Slow chart re-rendering at mouse speed'] } },
        { id: 'dom', label: 'Commit', sub: 'DOM', icon: '✍️', x: 180, y: 320, kind: 'store', conc: 10, cap: 50, info: { what: 'Most commits change nothing, but the render work was done.' } },
      ],
      links: [
        { from: 'src', to: 'prov' }, { from: 'prov', to: 'cur', sync: true }, { from: 'prov', to: 'btn', sync: true }, { from: 'prov', to: 'chart', sync: true },
        { from: 'cur', to: 'dom' }, { from: 'btn', to: 'dom' }, { from: 'chart', to: 'dom' },
      ],
      scenarios: [
        { id: 'all', label: 'Every consumer renders', desc: '<b>Value changed:</b> all three consumers render, even those that ignore the changed field.' },
        { id: 'chartslow', label: 'Chart slow', slow: { chart: 0.1 }, desc: '<b>The heavy chart</b> holds the provider\'s work back (sync), so throughput collapses and the whole app feels slow, although the chart never needed the mouse.' },
        { id: 'fast', label: 'Mouse ×5', load: 5, desc: '<b>Faster changes.</b> Unrelated components burn CPU. Fix: split the mouse out of this context (next diagram).' },
      ],
    },
    {
      id: 'splitctx', title: 'Split contexts', vb: [360, 440],
      desc: 'The fast-changing clock lives in its own context; the rarely-changing theme in another. Clock ticks reach only <code>Clock</code>. Theme consumers re-render only when the theme actually changes.',
      normal: 'Normal: clock ticks go to one consumer; theme changes (rare) go to the theme readers.',
      labels: { sent: 'changes', done: 'renders' },
      zones: [{ label: 'ClockContext', x: 8, y: 80, w: 130, h: 130, tone: 'sec' }, { label: 'ThemeContext', x: 148, y: 80, w: 204, h: 220, tone: 'net' }],
      nodes: [
        { id: 'tick', label: 'Clock tick', sub: 'every 500 ms', icon: '⏱️', x: 72, y: 36, w: 110, kind: 'source', rate: 2, info: { what: 'High-frequency state.' } },
        { id: 'tog', label: 'Theme toggle', sub: 'rare', icon: '🌗', x: 270, y: 36, w: 110, kind: 'source', rate: 0.25, info: { what: 'The user flips dark mode now and then.' } },
        { id: 'cp', label: 'ClockProvider', sub: 'value', icon: '📡', x: 72, y: 130, w: 110, conc: 3, cap: 14, info: { what: 'Only <code>Clock</code> consumes it.' } },
        { id: 'tp', label: 'ThemeProvider', sub: 'value', icon: '📡', x: 270, y: 130, w: 110, fanout: true, conc: 3, cap: 14, info: { what: 'Stable between toggles; its consumers are left alone by clock ticks.' } },
        { id: 'clk', label: 'Clock', sub: 'reads clock', icon: '🕒', x: 72, y: 228, w: 100, conc: 2, cap: 14, info: { what: 'Re-renders on each tick. Cheap.' } },
        { id: 'btn', label: 'Button', sub: 'reads theme', icon: '🔘', x: 215, y: 228, w: 80, conc: 2, cap: 14, info: { what: 'Re-renders only on theme change.' } },
        { id: 'card', label: 'Card', sub: 'reads theme', icon: '🗂️', x: 310, y: 228, w: 80, conc: 2, cap: 14, info: { what: 'Re-renders only on theme change.' } },
        { id: 'chart', label: 'Chart', sub: 'heavy · theme', icon: '📈', x: 262, y: 300, w: 120, conc: 1, cap: 3, info: { what: 'Heavy, but now only re-renders on theme change, not every tick.' } },
        { id: 'dom', label: 'Commit', sub: 'DOM', icon: '✍️', x: 180, y: 390, kind: 'store', conc: 10, cap: 50, info: { what: 'Updates the pieces that changed.' } },
      ],
      links: [
        { from: 'tick', to: 'cp' }, { from: 'tog', to: 'tp' },
        { from: 'cp', to: 'clk' }, { from: 'tp', to: 'btn' }, { from: 'tp', to: 'card' }, { from: 'tp', to: 'chart' },
        { from: 'clk', to: 'dom', via: [[72, 390]] }, { from: 'btn', to: 'dom', via: [[215, 355], [215, 390]] }, { from: 'card', to: 'dom', via: [[340, 355], [340, 390]] }, { from: 'chart', to: 'dom', via: [[262, 355], [262, 390]] },
      ],
      scenarios: [
        { id: 'tick5', label: 'Clock ×5', load: 5, desc: '<b>Ticks 5× faster.</b> Only <code>Clock</code> works harder; the theme side hardly moves.' },
        { id: 'chartslow', label: 'Chart very slow', slow: { chart: 0.1 }, desc: '<b>The chart is slow</b>, but it is only hit by (rare) theme changes, so the clock path is unaffected.' },
        { id: 'themeflood', label: 'Theme flipped ×8', load: 8, desc: '<b>Someone toggles the theme repeatedly</b> (and the clock runs 8×). Theme consumers all update because they genuinely depend on it.' },
      ],
    },
  ],

  flows: [
    {
      title: 'What happens when a provider value changes', diagram: 'bigctx',
      steps: [
        { t: 'Provider state changes', links: ['src>prov'], d: '<p>A <code>setState</code> in the provider component (or a new <code>value</code> prop) triggers a render of the provider.</p>' },
        { t: 'New value compared with Object.is', nodes: ['prov'], d: '<p>React compares the new <code>value</code> with the previous one. A fresh object literal is <b>always</b> different, even with identical contents.</p>', warn: 'Wrap object values in <code>useMemo</code>, or keep scalars/stable references.' },
        { t: 'Every consumer is scheduled', links: ['prov>cur', 'prov>btn', 'prov>chart'], d: '<p>React walks the subtree and marks every component that called <code>useContext</code> for this context. <code>memo</code> wrappers in between are skipped over: the consumer still re-renders.</p>' },
        { t: 'Consumers render and commit', links: ['cur>dom', 'btn>dom', 'chart>dom'], d: '<p>Each consumer runs; those whose output did not change cause no DOM work, but their render cost was paid.</p>', tip: 'Split the context (see next diagram) so unrelated consumers are never marked.' },
      ],
    },
    {
      title: 'Why splitting helps', diagram: 'splitctx',
      steps: [
        { t: 'Fast data gets its own provider', links: ['tick>cp', 'cp>clk'], d: '<p>Only <code>Clock</code> reads <code>ClockContext</code>, so only it re-renders every 500 ms.</p>' },
        { t: 'Slow data gets another', links: ['tog>tp'], d: '<p>The theme changes on a user action, not on a timer.</p>' },
        { t: 'Theme consumers are untouched by ticks', links: ['tp>btn', 'tp>card', 'tp>chart'], d: '<p>They subscribe to a different context. Clock ticks do not produce a new theme value.</p>', tip: 'Rule: if two values change at different rates, they belong in different contexts.' },
        { t: 'Commit', links: ['clk>dom'], d: '<p>Small, targeted updates. This is the same effect that store selectors give you, achieved by structure.</p>' },
      ],
    },
  ],

  playground: [
    { title: 'Theme context', desc: 'A provider, a custom hook that throws without a provider, and two consumers at different depths. In React 18 (this playground) use <code>.Provider</code>; in React 19 write <code>&lt;ThemeContext value=...&gt;</code>.',
      try: ['Toggle the theme. Which components update?', 'Add a nested ThemeContext.Provider with value "dark" around one Card.', 'Remove the provider and see the thrown error message.'],
      code: `const { createContext, useContext, useState } = React;

const ThemeContext = createContext(null);

function ThemeProvider({ children }) {
  const [theme, setTheme] = useState('light');
  const value = { theme, toggle: () => setTheme(t => (t === 'light' ? 'dark' : 'light')) };
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}
function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used inside <ThemeProvider>');
  return ctx;
}

function ToggleButton() {
  const { theme, toggle } = useTheme();
  return <button onClick={toggle}>Theme: {theme}</button>;
}
function Card({ title }) {
  const { theme } = useTheme();
  const dark = theme === 'dark';
  return (
    <div style={{ padding: 10, margin: '8px 0', borderRadius: 6,
      background: dark ? '#222' : '#f3f3f3', color: dark ? '#eee' : '#111' }}>
      {title} ({theme})
    </div>
  );
}
function Deep() { return <Card title="A card three levels down" />; }

function App() {
  return (
    <ThemeProvider>
      <div style={{ fontFamily: 'sans-serif', padding: 12 }}>
        <ToggleButton />
        <Card title="Top card" />
        <div><div><Deep /></div></div>
      </div>
    </ThemeProvider>
  );
}` },
    { title: 'One context vs split contexts', desc: 'Render counters show who re-renders. The single context bundles a fast counter and a slow value, so the ThemeLabel re-renders on every tick. Split contexts leave it alone.',
      try: ['Press "tick" a few times: compare counts in the two columns.', 'Wrap ThemeLabel in memo. Does it help in the single column?', 'Put the value of the single provider in useMemo and see why it is not enough.'],
      code: `const { createContext, useContext, useState, useRef, memo } = React;

const Big = createContext(null);
const Fast = createContext(0);
const Slow = createContext('blue');

function useCount() { const r = useRef(0); r.current += 1; return r.current; }

function BigTicker() { const { tick } = useContext(Big); return <div>Ticker sees {tick} (renders {useCount()})</div>; }
function BigLabel() { const { color } = useContext(Big); return <div>Label sees {color} (renders {useCount()})</div>; }
const SplitTicker = memo(function SplitTicker() { const t = useContext(Fast); return <div>Ticker sees {t} (renders {useCount()})</div>; });
const SplitLabel = memo(function SplitLabel() { const c = useContext(Slow); return <div>Label sees {c} (renders {useCount()})</div>; });

function App() {
  const [tick, setTick] = useState(0);
  const [color, setColor] = useState('blue');
  return (
    <div style={{ fontFamily: 'sans-serif', padding: 12 }}>
      <button onClick={() => setTick(tick + 1)}>tick</button>{' '}
      <button onClick={() => setColor(color === 'blue' ? 'green' : 'blue')}>change color</button>
      <h4>Single context (new object every render)</h4>
      <Big.Provider value={{ tick, color }}><BigTicker /><BigLabel /></Big.Provider>
      <h4>Split contexts</h4>
      <Fast.Provider value={tick}><Slow.Provider value={color}>
        <SplitTicker /><SplitLabel />
      </Slow.Provider></Fast.Provider>
    </div>
  );
}` },
    { title: 'Context + reducer with split dispatch', desc: 'A task list. <code>AddBox</code> reads only the dispatch context, so it never re-renders when tasks change (watch its counter).',
      try: ['Add a few tasks and compare the counters of AddBox and TaskList.', 'Merge both contexts into one and see AddBox start re-rendering.', 'Add a "done" action and a toggle.'],
      code: `const { createContext, useContext, useReducer, useRef, useState, memo } = React;

const TasksCtx = createContext([]);
const DispatchCtx = createContext(null);

function reducer(tasks, a) {
  switch (a.type) {
    case 'added': return [...tasks, { id: a.id, text: a.text }];
    case 'removed': return tasks.filter(t => t.id !== a.id);
    default: throw new Error('Unknown action ' + a.type);
  }
}
function useCount() { const r = useRef(0); r.current += 1; return r.current; }
let nextId = 1;

const AddBox = memo(function AddBox() {
  const dispatch = useContext(DispatchCtx);
  const [text, setText] = useState('');
  const renders = useCount();
  return (
    <form onSubmit={e => { e.preventDefault(); if (text) { dispatch({ type: 'added', id: nextId++, text }); setText(''); } }}>
      <input value={text} onChange={e => setText(e.target.value)} placeholder="task" />
      <button>Add</button> <small>AddBox renders: {renders}</small>
    </form>
  );
});
function TaskList() {
  const tasks = useContext(TasksCtx);
  const dispatch = useContext(DispatchCtx);
  return (
    <div>
      <small>TaskList renders: {useCount()}</small>
      <ul>{tasks.map(t => <li key={t.id}>{t.text} <button onClick={() => dispatch({ type: 'removed', id: t.id })}>x</button></li>)}</ul>
    </div>
  );
}
function Provider({ children }) {
  const [tasks, dispatch] = useReducer(reducer, []);
  return <TasksCtx.Provider value={tasks}><DispatchCtx.Provider value={dispatch}>{children}</DispatchCtx.Provider></TasksCtx.Provider>;
}
function App() {
  return <Provider><div style={{ fontFamily: 'sans-serif', padding: 12 }}><AddBox /><TaskList /></div></Provider>;
}` },
  ],

  options: {
    intro: 'Context is one of several ways to move data to distant components. The right choice depends on <b>how often it changes</b> and <b>how many components read a slice of it</b>.',
    cols: ['', 'Props', 'Composition (children)', 'Context', 'Context + reducer', 'Store with selectors'],
    rows: [
      ['Best for', 'Direct parent to child', 'Avoiding drilling through layout', 'Theme, user, locale', 'Feature-wide state with rules', 'Frequently changing shared state'],
      ['Re-render control', 'Natural', 'Natural', 'All consumers', 'All consumers of that context', 'Per selector'],
      ['Setup', 'None', 'None', 'Small', 'Medium', 'Library'],
      ['Dependency', 'None', 'None', 'None', 'None', 'Zustand / RTK / Jotai ...'],
      ['Works in Server Components', 'Yes', 'Yes', 'No (client only)', 'No', 'Client only'],
      ['Debuggability', 'Great', 'Great', 'Good (DevTools shows providers)', 'Good (actions)', 'Great with devtools'],
    ],
    best: [
      { name: 'Props', when: 'One or two levels. Explicit and the easiest to follow.' },
      { name: 'Composition', when: 'A layout only forwards things; build the leaf in the parent and pass it as <code>children</code>.' },
      { name: 'Context', when: 'Slow-changing values used at many depths (theme, auth, locale, feature flags).' },
      { name: 'Context + reducer', when: 'A feature subtree shares state and update rules (cart, wizard, editor).' },
      { name: 'Store with selectors', when: 'Many components read different slices of fast-changing state.' },
    ],
  },
  decide: {
    title: 'Should this be context?', start: 'q1',
    nodes: {
      q1: { q: 'Is it data fetched from a server (lists, entities)?', a: [['Yes', 'rQuery'], ['No', 'q2']] },
      q2: { q: 'Is it needed by components only 1–2 levels down?', a: [['Yes', 'rProps'], ['No', 'q3']] },
      q3: { q: 'Could you build the deep component in the parent and pass it down as <code>children</code> / a prop?', a: [['Yes', 'rCompose'], ['No', 'q4']] },
      q4: { q: 'Does it change often (several times a second) or is it large with many different readers?', a: [['Yes', 'rStore'], ['No', 'q5']] },
      q5: { q: 'Is there update logic (multiple actions, rules)?', a: [['Yes', 'rReducer'], ['No, just a value', 'rContext']] },
      rQuery: { r: 'A server-state library', why: 'TanStack Query, RTK Query or your framework loaders. They cache, dedupe and refetch.' },
      rProps: { r: 'Plain props', why: 'Explicit and traceable. Do not over-abstract.' },
      rCompose: { r: 'Composition', why: 'Slots and children remove drilling without any global mechanism.' },
      rStore: { r: 'A store with selectors (Zustand, Jotai, RTK)', why: 'Components subscribe to slices and re-render only when their slice changes.' },
      rReducer: { r: 'Context + useReducer (two contexts)', why: 'Rules in one pure function; state and dispatch split for fewer re-renders.' },
      rContext: { r: 'Plain context', why: 'Memoise the value and keep it focused.' },
    },
  },

  cost: {
    intro: 'Estimate main-thread time per second spent re-rendering consumers when a context value changes. Edit the numbers from your Profiler results.',
    measure: { suffix: ' ms', per: ' per second', unit: 'ms' },
    inputs: [
      { id: 'cons', label: 'Components reading the context', min: 1, max: 500, val: 60, log: true, unit: '' },
      { id: 'hz', label: 'Value changes per second', min: 1, max: 60, val: 10, unit: '/s' },
      { id: 'us', label: 'Average consumer render cost', min: 5, max: 500, val: 80, unit: 'µs' },
      { id: 'share', label: 'Consumers that really need the changing part', min: 1, max: 100, val: 5, unit: '%' },
    ],
    plans: [
      { name: 'One big context', note: 'everyone re-renders on every change', noBest: true, items: [
        { label: 'Consumer renders', unit: 'µs', price: 0.001, qty: v => v.cons * v.hz * v.us } ] },
      { name: 'Split by change frequency', note: 'only interested consumers', items: [
        { label: 'Consumer renders', unit: 'µs', price: 0.001, qty: v => Math.max(1, Math.round(v.cons * v.share / 100)) * v.hz * v.us } ] },
      { name: 'Store with selectors', note: 'plus ~10 µs selector check per consumer', items: [
        { label: 'Selector checks', unit: 'µs', price: 0.001, qty: v => v.cons * v.hz * 10 },
        { label: 'Affected renders', unit: 'µs', price: 0.001, qty: v => Math.max(1, Math.round(v.cons * v.share / 100)) * v.hz * v.us } ] },
    ],
    tips: [
      '1000 ms per second would mean the main thread is fully busy. Staying below ~100 ms per second leaves room for everything else.',
      'The big win is not rendering uninterested consumers at all, which comes from splitting or selectors, not from faster components.',
      'Values that change at 60/s (mouse, scroll) should never be in context; use refs, CSS variables or an external store.',
    ],
  },

  build: {
    intro: 'Build an app shell with a theme context (React 19 syntax), an auth context with a throwing hook, and a cart using context + reducer with split dispatch.',
    arch: '<code>AppProviders</code> nests Theme, Auth and Cart providers. Components call <code>useTheme()</code>, <code>useAuth()</code>, <code>useCart()</code> and <code>useCartDispatch()</code>.',
    steps: [
      { t: 'Create the project', shell: 'npm create vite@latest ctx-app -- --template react\ncd ctx-app\nnpm install\nnpm i react@latest react-dom@latest', d: 'React 19 is needed for <code>&lt;Context value&gt;</code> and <code>use()</code>.' },
      { t: 'Theme context', d: 'A stable, memoised value.',
        code: `// src/theme.jsx
import { createContext, useContext, useMemo, useState } from 'react';

const ThemeContext = createContext(null);

export function ThemeProvider({ children }) {
  const [theme, setTheme] = useState('light');
  const value = useMemo(
    () => ({ theme, toggle: () => setTheme(t => (t === 'light' ? 'dark' : 'light')) }),
    [theme]
  );
  return <ThemeContext value={value}>{children}</ThemeContext>;
}
export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used inside <ThemeProvider>');
  return ctx;
}` },
      { t: 'Cart with two contexts', d: 'Reducer inside, state and dispatch separated.',
        code: `// src/cart.jsx
import { createContext, useContext, useReducer } from 'react';

function cartReducer(lines, a) {
  switch (a.type) {
    case 'added': {
      const f = lines.find(l => l.id === a.item.id);
      return f ? lines.map(l => (l.id === f.id ? { ...l, qty: l.qty + 1 } : l)) : [...lines, { ...a.item, qty: 1 }];
    }
    case 'removed': return lines.filter(l => l.id !== a.id);
    default: throw new Error('Unknown action: ' + a.type);
  }
}
const CartState = createContext(null);
const CartDispatch = createContext(null);

export function CartProvider({ children }) {
  const [lines, dispatch] = useReducer(cartReducer, []);
  return (
    <CartState value={lines}>
      <CartDispatch value={dispatch}>{children}</CartDispatch>
    </CartState>
  );
}
export const useCart = () => useContext(CartState);
export const useCartDispatch = () => useContext(CartDispatch);` },
      { t: 'Combine providers', d: 'One component keeps <code>main.jsx</code> readable. Put fast-changing providers lowest.',
        code: `// src/AppProviders.jsx
import { ThemeProvider } from './theme';
import { CartProvider } from './cart';

export default function AppProviders({ children }) {
  return (
    <ThemeProvider>
      <CartProvider>{children}</CartProvider>
    </ThemeProvider>
  );
}
// main.jsx: root.render(<StrictMode><AppProviders><App /></AppProviders></StrictMode>)` },
      { t: 'Test with the provider', d: 'Render inside the real provider; assert behaviour, not internals.',
        test: `// src/cart.test.jsx
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { CartProvider, useCart, useCartDispatch } from './cart';

function Demo() {
  const lines = useCart(); const dispatch = useCartDispatch();
  return <button onClick={() => dispatch({ type: 'added', item: { id: 1, name: 'Tea' } })}>add ({lines.length})</button>;
}
test('adds a line', async () => {
  render(<CartProvider><Demo /></CartProvider>);
  await userEvent.click(screen.getByRole('button'));
  expect(screen.getByRole('button')).toHaveTextContent('add (1)');
});` },
    ],
    verify: [
      'Profiler: clicking Add re-renders only components that call <code>useCart()</code>, not those that call <code>useCartDispatch()</code>.',
      'Toggling the theme does not re-render the cart table unless it reads the theme.',
      'Removing a provider in a test produces the clear "must be used inside" error.',
    ],
  },

  pitfalls: [
    { t: 'Inline object as provider value', symptom: 'All consumers re-render whenever the provider\'s parent renders.', cause: '<code>value={{ a, b }}</code> creates a new identity each render.', fix: '<code>useMemo</code> the value, or keep it in state; use the React Compiler.' },
    { t: 'One giant AppContext', symptom: 'Everything re-renders on every change; sluggish typing.', cause: 'Unrelated fast and slow data share one context.', fix: 'Split by frequency and domain; separate state and dispatch; or use a store.' },
    { t: 'Expecting memo to block context updates', symptom: '<code>memo</code> child still re-renders.', cause: 'Context changes bypass memo for consumers.', fix: 'Read context in a small parent and pass a slice as props to the memo child.' },
    { t: 'Silent default value', symptom: 'Theme is undefined or default; "works in tests, not in the app".', cause: 'Component rendered outside the provider.', fix: 'Throw in the custom hook when the context is null; render tests inside providers.' },
    { t: 'High-frequency data in context', symptom: 'Dropped frames while scrolling or dragging.', cause: 'Mouse/scroll values change dozens of times per second.', fix: 'Use refs, CSS variables, local state, or a store with selectors.' },
    { t: 'Server data in context', symptom: 'Manual loading flags, duplicated fetches, stale data.', cause: 'Context cannot cache, dedupe or refetch.', fix: 'Use TanStack Query / RTK Query; context only for the client instance.' },
    { t: 'Provider in a Server Component', symptom: 'Error: createContext only works in Client Components.', cause: 'Context is a client feature.', fix: 'Create the provider in a <code>\'use client\'</code> file and pass server-rendered <code>children</code> into it.' },
    { t: 'Using <code>.Provider</code> and <code>&lt;Ctx value&gt;</code> mixed up across versions', symptom: 'Nothing is provided and consumers see the default (React 18).', cause: '<code>&lt;Ctx value&gt;</code> works only in React 19.', fix: 'Check the installed React version; use <code>.Provider</code> on 18.' },
  ],
  checklist: [
    'Context holds slow-changing, widely used values (theme, user, locale, flags).',
    'Provider value is stable: memoised or state; no inline object literals.',
    'Fast-changing data lives in its own context, a ref or a store.',
    'State and dispatch are separate contexts when using a reducer.',
    'Every context has a custom hook that throws outside its provider.',
    'Raw context objects are not exported; only provider and hook.',
    'Server data is in a query library, not in context.',
    'Providers combined in an <code>AppProviders</code> component; tests render inside providers.',
  ],
  quiz: [
    { q: 'A provider\'s parent re-renders and passes <code>value={{ user }}</code> (new object). What happens?', a: ['Nothing, user is the same', 'All consumers re-render', 'Only the first consumer re-renders', 'React throws a warning and stops'], c: 1, why: 'A new object literal fails the Object.is check every render, so every consumer re-renders.' },
    { q: 'Does <code>memo</code> prevent a context consumer from re-rendering when the context value changes?', a: ['Yes, always', 'No, context updates bypass memo for consumers', 'Only with useCallback', 'Only in StrictMode'], c: 1, why: 'The consumer subscribed to the context itself, so a value change re-renders it regardless of props.' },
    { q: 'How do you provide a context value in React 19?', a: ['<code>&lt;Ctx.Provider value&gt;</code> only', '<code>&lt;Ctx value&gt;</code>', '<code>Ctx.provide(value)</code>', '<code>useProvider(Ctx)</code>'], c: 1, why: 'React 19 lets the context itself act as the provider. Provider still works.' },
    { q: 'Why split a reducer\'s state and dispatch into two contexts?', a: ['Required by React', 'dispatch is stable so dispatch-only components skip re-renders', 'To make dispatch faster', 'To avoid StrictMode'], c: 1, why: 'Components reading only the dispatch context never see a value change.' },
    { q: 'Which is a good fit for context?', a: ['Mouse position', 'A list of orders fetched from an API', 'The current colour theme', 'The text of a search box'], c: 2, why: 'Theme changes rarely and is read widely. The others change often or are server data.' },
    { q: 'What does <code>use(Context)</code> offer over <code>useContext</code>?', a: ['It is faster', 'It can be called conditionally', 'It works without a provider', 'It prevents re-renders'], c: 1, why: 'Unlike hooks, <code>use</code> may be called inside conditions and loops.' },
    { q: 'Where can context NOT be created or read?', a: ['Client Components', 'Server Components', 'Portals', 'Nested providers'], c: 1, why: 'Server Components have no state or context. Put providers in a client file.' },
    { q: 'What is a cleaner alternative to drilling props through a layout?', a: ['Global variables', 'Composition: pass elements as children or props', 'localStorage', 'Re-creating the component'], c: 1, why: 'Building the deep element in the parent avoids intermediate props entirely.' },
  ],
});

BOOK.add({
  id: 'state-libraries', part: 6, order: 2, icon: '🧰', minutes: 55,
  title: 'State libraries & where state lives',
  tagline: 'Server vs client vs URL state, then Redux Toolkit, Zustand, Jotai, MobX, XState, Valtio and TanStack Store compared.',
  summary: 'Most "state management" pain disappears once you split state by <b>who owns it</b>: <b>server state</b> (a cache of remote data), <b>URL state</b> (shareable position), <b>local UI state</b> (<code>useState</code>) and a small amount of real <b>client state</b> (cart, editor, preferences). Only that last kind needs a library, and in 2026 the popular choices are small and sit on <code>useSyncExternalStore</code>.',
  analogy: 'A kitchen with different storage places: the <b>fridge</b> (server state) holds things bought elsewhere that go stale and need restocking (a query cache); the <b>menu board on the wall</b> (URL) tells everyone what is being cooked and can be photographed and shared; the <b>chef\'s notepad</b> (local state) is private to one station; and the <b>shared order rail</b> (a store) is where stations coordinate. You would not keep milk on the order rail.',
  points: [
    '<b>Server state</b> (data owned by an API) belongs in a <b>cache library</b>: TanStack Query or RTK Query, or framework loaders. Not in Redux by hand and not in <code>useState</code>.',
    '<b>URL state</b> (filters, tab, page, search, selected id) belongs in the URL so links, refresh and Back work.',
    '<b>Client state</b> is smaller than you think: cart, drafts, UI preferences, wizard progress.',
    '<b>Redux Toolkit 2</b> = structured, devtools, middleware, RTK Query. Great for big teams and complex flows.',
    '<b>Zustand 5</b> = tiny store hook with selectors, no provider. The usual lightweight default.',
    '<b>Jotai</b> = atoms (bottom-up, fine-grained). <b>Valtio</b> = mutable proxy. <b>MobX</b> = observable classes. <b>XState</b> = explicit state machines. <b>TanStack Store</b> = framework-agnostic store core.',
    'All of them rely on <b>selectors/subscriptions</b> so only components that use a changed slice re-render.',
    'Start with <code>useState</code> + context; add a library when you feel specific pain, and add exactly one.',
  ],
  read: [
    { h: 'Four kinds of state, four homes', p: `
      <table><tr><th>Kind</th><th>Example</th><th>Home</th><th>Why</th></tr>
      <tr><td><b>Server state</b></td><td>Products, orders, profile</td><td>TanStack Query, RTK Query, SWR, framework loaders</td><td>Remote, shared, asynchronous, goes stale; needs caching, dedupe, retries, invalidation</td></tr>
      <tr><td><b>URL state</b></td><td>Search text, sort order, page, tab, selected id</td><td>Router search params / path</td><td>Shareable, refresh-safe, Back works, SEO</td></tr>
      <tr><td><b>Local UI state</b></td><td>Menu open, input focus, hover, form draft</td><td><code>useState</code> / <code>useReducer</code></td><td>Private to a component; dies with it</td></tr>
      <tr><td><b>Global client state</b></td><td>Cart, current editor document, theme, wizard</td><td>Context, or a store (Zustand, Jotai, RTK)</td><td>Needed far apart, owned by the browser</td></tr></table>
      <p>Most apps that "need Redux" actually needed a <b>server-state cache</b>. Moving fetched data into TanStack Query often deletes 60–80% of a store (loading flags, normalising, thunks), leaving small client state that fits in Zustand or context.</p>
      <p class="note"><b>Do not copy server data into a store</b> "so everyone can read it". Let each component call the same query hook; the cache dedupes requests and updates everyone.</p>` },
    { h: 'The common foundation: useSyncExternalStore', p: `
      <p>Every store library (Redux, Zustand, Jotai, Valtio, MobX bindings, TanStack Store) lives <b>outside React</b> and tells React when it changes through one hook:</p>
      <pre><code>const value = useSyncExternalStore(subscribe, getSnapshot);</code></pre>
      <ul>
        <li><code>subscribe(callback)</code> registers a listener and returns an unsubscribe function.</li>
        <li><code>getSnapshot()</code> returns the current value. It must return the <b>same reference</b> until something really changes, or React loops. (This is why Zustand 5 requires <code>useShallow</code> for selectors returning new objects.)</li>
        <li>React re-renders the component only when <code>getSnapshot()</code> returns a different value. A <b>selector</b> inside <code>getSnapshot</code> gives fine-grained updates.</li>
        <li>It is <b>tear-free</b> under concurrent rendering: all components see the same store value within one render.</li>
      </ul>
      <p>Try the "Tiny store" playground: about 15 lines gives you a Zustand-like store.</p>` },
    { h: 'Redux Toolkit 2 and RTK Query', p: `
      <p><b>Redux</b> keeps one store, changed only by dispatched actions through pure reducers, with time-travel devtools and middleware. <b>Redux Toolkit (RTK)</b> is the official way to write it today: <code>configureStore</code>, <code>createSlice</code> (Immer inside, so you can "mutate" drafts), <code>createAsyncThunk</code>, <code>createListenerMiddleware</code>, and in RTK 2 <code>combineSlices</code> and the <code>createSelector</code> from Reselect 5. It works with <b>React-Redux 9</b>.</p>
      <pre><code>// store.js
import { configureStore, createSlice } from '@reduxjs/toolkit';

const cart = createSlice({
  name: 'cart',
  initialState: { items: [] },
  reducers: {
    added(state, action) { state.items.push(action.payload); },           // Immer: safe "mutation"
    removed(state, action) { state.items = state.items.filter(i =&gt; i.id !== action.payload); },
  },
});
export const { added, removed } = cart.actions;
export const store = configureStore({ reducer: { cart: cart.reducer } });

// App: &lt;Provider store={store}&gt;...&lt;/Provider&gt;
const count = useSelector(s =&gt; s.cart.items.length);   // re-renders only when this number changes
const dispatch = useDispatch();  dispatch(added({ id: 1, name: 'Tea' }));</code></pre>
      <p><b>RTK Query</b> (inside the same package) is a data-fetching and caching layer: describe endpoints, get generated hooks, automatic caching, deduplication, polling, optimistic updates and tag-based invalidation.</p>
      <pre><code>import { createApi, fetchBaseQuery } from '@reduxjs/toolkit/query/react';

export const api = createApi({
  reducerPath: 'api',
  baseQuery: fetchBaseQuery({ baseUrl: '/api' }),
  tagTypes: ['Product'],
  endpoints: build =&gt; ({
    getProducts: build.query({ query: () =&gt; 'products', providesTags: ['Product'] }),
    addProduct: build.mutation({
      query: body =&gt; ({ url: 'products', method: 'POST', body }),
      invalidatesTags: ['Product'],           // refetches getProducts automatically
    }),
  }),
});
export const { useGetProductsQuery, useAddProductMutation } = api;
// store: reducer: { [api.reducerPath]: api.reducer }, middleware: gdm =&gt; gdm().concat(api.middleware)</code></pre>
      <p><b>Pick Redux Toolkit when:</b> large team and codebase wanting one convention, complex cross-slice logic, audit trail/devtools needs, or you already use it and want RTK Query. <b>Skip it when</b> the app is small or most state is server state (TanStack Query alone is lighter).</p>` },
    { h: 'Zustand 5', p: `
      <p>Zustand ("state" in German) is a tiny hook-based store: create it outside React, use it anywhere, <b>no provider</b>. It is the most common lightweight choice.</p>
      <pre><code>import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { useShallow } from 'zustand/react/shallow';

export const useCart = create(persist(
  (set, get) =&gt; ({
    items: [],
    add: item =&gt; set(s =&gt; ({ items: [...s.items, item] })),
    clear: () =&gt; set({ items: [] }),
    total: () =&gt; get().items.reduce((sum, i) =&gt; sum + i.price, 0),
  }),
  { name: 'cart' }                                   // saved to localStorage
));

const count = useCart(s =&gt; s.items.length);          // selector: re-render only if count changes
const { items, add } = useCart(useShallow(s =&gt; ({ items: s.items, add: s.add })));   // v5: object selectors need useShallow</code></pre>
      <ul>
        <li><b>v5 notes:</b> requires React 18+, uses <code>useSyncExternalStore</code>, no default export (<code>import { create }</code>), and a selector returning a new object/array every call causes an infinite loop unless wrapped in <code>useShallow</code>. With TypeScript write <code>create&lt;State&gt;()(...)</code>.</li>
        <li>Middleware: <code>persist</code>, <code>devtools</code> (Redux DevTools), <code>immer</code>, <code>subscribeWithSelector</code>.</li>
        <li>Slices pattern for big stores; one store per feature is also fine.</li>
        <li>It can be used outside components: <code>useCart.getState()</code>, <code>useCart.setState(...)</code>, <code>useCart.subscribe(...)</code>.</li>
      </ul>` },
    { h: 'Jotai and Valtio: atoms and proxies', p: `
      <p><b>Jotai</b> (v2) builds state <b>bottom-up from small atoms</b>. Components subscribe to the atoms they read, so updates are naturally fine-grained. Derived atoms compute from others.</p>
      <pre><code>import { atom, useAtom, useAtomValue, useSetAtom } from 'jotai';

const priceAtom = atom(100);
const qtyAtom = atom(2);
const totalAtom = atom(get =&gt; get(priceAtom) * get(qtyAtom));     // derived, read-only

function Total() { const total = useAtomValue(totalAtom); return &lt;b&gt;{total}&lt;/b&gt;; }
function Qty() { const [q, setQ] = useAtom(qtyAtom); return &lt;button onClick={() =&gt; setQ(q + 1)}&gt;{q}&lt;/button&gt;; }</code></pre>
      <p>Utilities: <code>atomWithStorage</code> (persist), <code>atomFamily</code>, async atoms with Suspense. Good for forms, canvases, dashboards with many independent pieces.</p>
      <p><b>Valtio</b> uses a <b>mutable proxy</b>: write plain mutations, and components using <code>useSnapshot</code> re-render only for the properties they read.</p>
      <pre><code>import { proxy, useSnapshot } from 'valtio';
const state = proxy({ count: 0, user: { name: 'Asha' } });
function Counter() {
  const snap = useSnapshot(state);                 // tracks which fields you read
  return &lt;button onClick={() =&gt; { state.count++; }}&gt;{snap.count}&lt;/button&gt;;   // mutate the proxy, read the snapshot
}</code></pre>
      <p>Same author family (Poimandres) as Zustand. Pick Valtio if you like mutation style; pick Jotai for derived/relational state.</p>` },
    { h: 'MobX, XState, TanStack Store', p: `
      <p><b>MobX</b>: <b>observable</b> state objects and <b>automatic tracking</b>. Components wrapped in <code>observer</code> re-render when exactly the observables they read change. Popular with teams used to OOP/classes.</p>
      <pre><code>import { makeAutoObservable } from 'mobx';
import { observer } from 'mobx-react-lite';

class CartStore {
  items = [];
  constructor() { makeAutoObservable(this); }
  add(item) { this.items.push(item); }                    // mutation is fine
  get total() { return this.items.reduce((s, i) =&gt; s + i.price, 0); }   // computed
}
const cart = new CartStore();
const Total = observer(() =&gt; &lt;b&gt;{cart.total}&lt;/b&gt;);</code></pre>
      <p><b>XState</b> (v5): explicit <b>finite state machines / statecharts</b>. You declare states and allowed transitions, so impossible states cannot happen. Great for flows (checkout, auth, uploads, wizards), and it can run actors for async work.</p>
      <pre><code>import { createMachine } from 'xstate';
import { useMachine } from '@xstate/react';

const fetchMachine = createMachine({
  id: 'fetch', initial: 'idle',
  states: {
    idle: { on: { FETCH: 'loading' } },
    loading: { on: { RESOLVE: 'success', REJECT: 'error' } },
    success: {},
    error: { on: { RETRY: 'loading' } },
  },
});
const [snapshot, send] = useMachine(fetchMachine);   // snapshot.matches('loading'), send({ type: 'FETCH' })</code></pre>
      <p><b>TanStack Store</b>: the small framework-agnostic core used inside other TanStack libraries, with <code>@tanstack/react-store</code> bindings: <code>const store = new Store({ count: 0 })</code>, <code>useStore(store, s =&gt; s.count)</code>, <code>store.setState(s =&gt; ({ ...s, count: s.count + 1 }))</code>. Reach for it when you already live in the TanStack ecosystem or want a minimal store shared across frameworks.</p>
      <p class="note">API details change between versions. Treat these snippets as the shape of each library, and check its docs for the version you install.</p>` },
    { h: 'Server state: TanStack Query (v5) in one page', p: `
      <p>The server-state cache that most React apps should adopt first. Detailed coverage is in Data fetching; the essentials:</p>
      <pre><code>import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';

function Products() {
  const { data, isPending, error } = useQuery({
    queryKey: ['products', { page }],                  // cache key: change it, get a new request
    queryFn: () =&gt; fetch('/api/products?page=' + page).then(r =&gt; r.json()),
    staleTime: 60_000,                                  // fresh for 1 minute: no refetch on remount
  });
  ...
}
const qc = useQueryClient();
const add = useMutation({ mutationFn: createProduct, onSuccess: () =&gt; qc.invalidateQueries({ queryKey: ['products'] }) });</code></pre>
      <ul>
        <li><b>Stale-while-revalidate:</b> show cached data instantly, refetch in the background when stale (default <code>staleTime</code> is 0; unused data is garbage-collected after <code>gcTime</code>, 5 minutes by default).</li>
        <li><b>Dedupe:</b> ten components using the same key cause one request.</li>
        <li><b>Retries, focus refetch, pagination, infinite queries, optimistic updates</b> built in.</li>
      </ul>
      <p>RTK Query and SWR solve the same problem; choose RTK Query if you already run Redux, otherwise TanStack Query.</p>` },
    { h: 'URL state', p: `
      <p>If a piece of state describes <b>what the user is looking at</b>, put it in the URL. You get deep links, refresh survival, Back/Forward and shareable results for free.</p>
      <pre><code>// React Router v7
import { useSearchParams } from 'react-router';
function Products() {
  const [params, setParams] = useSearchParams();
  const sort = params.get('sort') ?? 'price';
  return &lt;select value={sort} onChange={e =&gt; setParams({ sort: e.target.value })}&gt;...&lt;/select&gt;;
}</code></pre>
      <ul>
        <li>Parse and <b>validate</b> params (Zod); they are user input.</li>
        <li>Keep URLs small and human-friendly: <code>?q=chai&amp;page=2</code>, not serialised objects.</li>
        <li>Use <code>replace</code> instead of <code>push</code> for fast-changing values (typing) so Back does not step through every character; debounce writes.</li>
        <li>Helpers exist for type-safe search params (<code>nuqs</code> for Next.js and others, TanStack Router search schemas).</li>
      </ul>` },
    { h: 'How to choose (and what not to do)', p: `
      <table><tr><th>Situation</th><th>Reach for</th></tr>
      <tr><td>Small app, a few shared values</td><td>Context (+ reducer)</td></tr>
      <tr><td>Remote data</td><td>TanStack Query / RTK Query</td></tr>
      <tr><td>Lightweight global client state, selectors, no provider</td><td><b>Zustand</b></td></tr>
      <tr><td>Many independent pieces with derived values</td><td><b>Jotai</b></td></tr>
      <tr><td>Prefer mutation syntax</td><td><b>Valtio</b> (or MobX for class models)</td></tr>
      <tr><td>Large team, strict conventions, audit/devtools, RTK Query</td><td><b>Redux Toolkit</b></td></tr>
      <tr><td>Workflow with explicit allowed transitions</td><td><b>XState</b></td></tr></table>
      <ul>
        <li><b>Do not mix five libraries.</b> Server cache + one client store + the URL is the usual maximum.</li>
        <li><b>Keep derived data derived:</b> use selectors or computed values, not copies.</li>
        <li><b>Persist deliberately:</b> only what you must, version it, and never store secrets in <code>localStorage</code>.</li>
        <li><b>SSR / Next.js:</b> create stores per request on the server (not module-level singletons) to avoid leaking data between users.</li>
        <li><b>Migration is cheap:</b> because the components only call hooks, swapping Context for Zustand later is a small change if state is encapsulated behind custom hooks.</li>
      </ul>` },
  ],
  terms: [
    ['Server state', 'Data owned by a remote API that your UI caches. Can become stale; needs refetching and invalidation.'],
    ['Client state', 'State owned by the browser app: UI choices, drafts, cart before checkout.'],
    ['URL state', 'State encoded in the address (path and search params): shareable and refresh-safe.'],
    ['Store', 'An object living outside React components that holds state and notifies subscribers.'],
    ['Selector', 'A function that picks a part of the state so a component re-renders only when that part changes.'],
    ['useSyncExternalStore', 'React hook to subscribe to an external store safely under concurrent rendering.'],
    ['Slice', 'In Redux Toolkit, a piece of state with its reducers and actions defined together by <code>createSlice</code>.'],
    ['RTK Query', 'Redux Toolkit\'s data-fetching and caching layer with generated hooks and tag invalidation.'],
    ['Atom', 'Jotai\'s smallest unit of state; components subscribe to individual atoms.'],
    ['Proxy state', 'Valtio style: a mutable-looking object that tracks reads to re-render precisely.'],
    ['Observable', 'MobX concept: data whose reads are tracked and whose changes notify observers.'],
    ['State machine', 'A model with a finite set of states and explicit transitions; XState implements statecharts.'],
    ['Stale-while-revalidate', 'Show cached data immediately and refetch in the background to update.'],
    ['Query key', 'The array identifying a cached query in TanStack Query; changing it means a different cache entry.'],
    ['Invalidation', 'Marking cached data as outdated so it is refetched (<code>invalidateQueries</code>, RTK tags).'],
    ['Middleware', 'Code between dispatch and reducer (logging, async, persistence) in Redux and Zustand.'],
  ],
  links: [
    ['Redux Toolkit docs', 'https://redux-toolkit.js.org/'],
    ['RTK Query overview', 'https://redux-toolkit.js.org/rtk-query/overview'],
    ['Zustand', 'https://zustand.docs.pmnd.rs/'],
    ['Jotai', 'https://jotai.org/'],
    ['Valtio', 'https://valtio.dev/'],
    ['MobX', 'https://mobx.js.org/'],
    ['XState', 'https://stately.ai/docs'],
    ['TanStack Query', 'https://tanstack.com/query/latest'],
    ['TanStack Store', 'https://tanstack.com/store/latest'],
    ['useSyncExternalStore', 'https://react.dev/reference/react/useSyncExternalStore'],
  ],
  related: ['context', 'reducers', 'data-fetching', 'routing', 'architecture'],

  arch: [
    {
      id: 'stores', title: 'Server cache vs client store', vb: [360, 520],
      desc: 'A screen reads two kinds of state. <b>Server state</b> goes through the query cache: fresh hits are instant, misses call the API (with retries). <b>Client state</b> comes from a small local store. When the API fails the cache can still serve stale data.',
      normal: 'Normal day: most reads are cache hits; some go to the API; client-store reads are instant.',
      labels: { sent: 'reads', done: 'rendered', dlq: 'errors', failed: 'dropped' },
      zones: [{ label: 'Browser', x: 8, y: 70, w: 344, h: 290, tone: 'net' }, { label: 'Network', x: 20, y: 368, w: 150, h: 78, tone: 'ext' }],
      nodes: [
        { id: 'use', label: 'Components', sub: 'read state', icon: '🧩', x: 180, y: 36, kind: 'source', rate: 1.8, info: { what: 'Screens calling <code>useQuery</code> (server state) or <code>useStore</code> (client state).' } },
        { id: 'hub', label: 'Hooks', sub: 'pick the source', icon: '🪝', x: 180, y: 112, conc: 8, cap: 14, info: { what: 'Each hook subscribes the component to one source. Here 60% of reads are server data, 40% client state.' } },
        { id: 'qc', label: 'Query cache', sub: 'TanStack / RTKQ', icon: '🗃️', x: 90, y: 192, retries: 2, retryDelay: 0.8, conc: 6, cap: 12, info: { what: 'Keyed cache with staleTime. Fresh entry: return it. Stale or missing: fetch, dedupe, retry.', how: ['Default retries in TanStack Query: 3 with back-off', 'Failure after retries: error state, old data kept'], breaks: ['No cache: every component fetches by itself'], see: 'data-fetching' } },
        { id: 'st', label: 'Client store', sub: 'Zustand / Jotai', icon: '🏪', x: 270, y: 192, conc: 8, cap: 20, info: { what: 'Synchronous, in-memory, selector-based. No network.', how: ['Persist middleware can save to localStorage'] } },
        { id: 'api', label: 'API', sub: 'HTTP · sync', icon: '☁️', x: 95, y: 408, kind: 'ext', conc: 4, cap: 3, info: { what: 'The server. Slow and fallible compared with memory.', breaks: ['Outage', 'Slow responses', 'Rate limits'] } },
        { id: 'ui', label: 'Rendered UI', sub: 'fresh or stale', icon: '🖼️', x: 150, y: 310, w: 100, kind: 'store', conc: 10, cap: 40, info: { what: 'What the user sees.' } },
        { id: 'err', label: 'Error UI', sub: 'retry button', icon: '⚠️', x: 290, y: 310, w: 100, kind: 'dlq', queue: true, qmax: 20, info: { what: 'Shown when retries are used up and there is no usable cached data.', how: ['Pair with an Error Boundary and a "Try again" button'] } },
      ],
      links: [
        { from: 'use', to: 'hub' },
        { from: 'hub', to: 'qc', w: 6, label: 'server state' }, { from: 'hub', to: 'st', w: 4, label: 'client' },
        { from: 'qc', to: 'ui', w: 7, label: 'cache hit' }, { from: 'qc', to: 'api', w: 3, sync: true, label: 'miss / stale', via: [[40, 250], [40, 408]] },
        { from: 'api', to: 'ui', via: [[210, 408]], label: 'data', at: 0.7 },
        { from: 'st', to: 'ui' },
        { from: 'qc', to: 'err', fail: true, label: 'retries used', via: [[190, 250], [290, 250]] },
      ],
      scenarios: [
        { id: 'down', label: 'API down', down: ['api'], desc: '<b>The API is unreachable.</b> Cache hits and the client store keep working. Misses retry (amber) and then show the Error UI (red). With <code>staleTime</code> and cached data the user may still see old data with an error banner.' },
        { id: 'slow', label: 'Slow network', slow: { api: 0.12 }, desc: '<b>Responses are 8x slower.</b> Only cache misses wait; the queue is the number of in-flight requests. Fix: longer <code>staleTime</code>, prefetching, optimistic updates, skeletons.' },
        { id: 'many', label: '10× users', load: 10, desc: '<b>Ten times the reads.</b> Cache hits absorb most traffic (and dedupe identical requests, which the real library does). The API only sees the misses.' },
      ],
    },
  ],

  flows: [
    {
      title: 'Cache hit, miss and failure', diagram: 'stores',
      steps: [
        { t: 'A component asks for data', links: ['use>hub'], d: '<p><code>useQuery({ queryKey: [\'products\'], queryFn })</code> registers the component as an observer of that cache entry.</p>' },
        { t: 'The hook picks the source', links: ['hub>qc', 'hub>st'], d: '<p>Server data goes to the cache. Client state (cart, filters) goes to the store through a selector.</p>' },
        { t: 'Fresh hit: instant', links: ['qc>ui'], d: '<p>If the entry exists and is younger than <code>staleTime</code> the cached value is returned immediately. No request.</p>' },
        { t: 'Miss or stale: fetch', links: ['qc>api'], d: '<p>The cache calls <code>queryFn</code>. Duplicate requests for the same key are merged into one. Stale data may be shown while refetching (<b>stale-while-revalidate</b>).</p>', tip: 'Set <code>staleTime</code> per kind of data: 5 minutes for a product catalogue, 0 for a live order status.' },
        { t: 'The response fills the cache', links: ['api>ui'], d: '<p>All components using the key update at once. Nobody passed props or lifted state.</p>' },
        { t: 'Failure: retry then error', links: ['qc>err'], d: '<p>On failure the library retries with back-off. When retries run out the query enters the <b>error</b> state, which your component or an Error Boundary renders. Cached data from earlier remains available.</p>', warn: 'Never hide failures: show an error with a retry action and log it.' },
      ],
    },
  ],

  playground: [
    { title: 'Tiny store with useSyncExternalStore', desc: 'About 15 lines give you the core of Zustand: a store, <code>subscribe</code>, and a hook with a selector. Counters show that <code>NameView</code> does not re-render when only the count changes.',
      try: ['Click "count + 1" and watch both render counters.', 'Change the selector in CountView to s => s (the whole state). What happens?', 'Add a reset action to the store.'],
      code: `const { useSyncExternalStore, useRef } = React;

function createStore(initial) {
  let state = initial;
  const listeners = new Set();
  return {
    getState: () => state,
    setState: patch => {
      state = { ...state, ...(typeof patch === 'function' ? patch(state) : patch) };
      listeners.forEach(l => l());
    },
    subscribe: l => { listeners.add(l); return () => listeners.delete(l); },
  };
}
const store = createStore({ count: 0, name: 'Asha' });

function useStore(selector) {
  return useSyncExternalStore(store.subscribe, () => selector(store.getState()));
}
function useRenders() { const r = useRef(0); r.current += 1; return r.current; }

function CountView() {
  const count = useStore(s => s.count);
  return <p>count = {count} (renders: {useRenders()})</p>;
}
function NameView() {
  const name = useStore(s => s.name);
  return <p>name = {name} (renders: {useRenders()})</p>;
}
function App() {
  return (
    <div style={{ fontFamily: 'sans-serif', padding: 12 }}>
      <CountView />
      <NameView />
      <button onClick={() => store.setState(s => ({ count: s.count + 1 }))}>count + 1</button>{' '}
      <button onClick={() => store.setState({ name: store.getState().name === 'Asha' ? 'Ravi' : 'Asha' })}>toggle name</button>
    </div>
  );
}` },
    { title: 'Server-state cache: stale time and dedupe', desc: 'A mini query cache (the idea behind TanStack Query). Two components share one key and cause <b>one</b> fetch. Hide and show the profile to see cache hits. Change the stale time.',
      try: ['Show the profile, hide, show again within 5 s: no new fetch.', 'Set stale time to 0 and repeat.', 'Mount both cards: how many fetches happen?'],
      code: `const { useSyncExternalStore, useEffect, useState } = React;

const cache = new Map();
const listeners = new Set();
const stats = { fetches: 0 };
const subscribe = l => { listeners.add(l); return () => listeners.delete(l); };
function setEntry(key, patch) {
  cache.set(key, { ...(cache.get(key) || {}), ...patch });
  listeners.forEach(l => l());
}
function fakeFetchUser() {
  stats.fetches += 1;
  return new Promise(r => setTimeout(() => r({ name: 'Asha', fetchedAt: new Date().toLocaleTimeString() }), 700));
}
function useQuery(key, fn, staleTime) {
  const entry = useSyncExternalStore(subscribe, () => cache.get(key));
  useEffect(() => {
    const e = cache.get(key);
    const stale = !e || !e.at || Date.now() - e.at > staleTime;
    if (stale && !(e && e.fetching)) {
      setEntry(key, { fetching: true });
      fn().then(data => setEntry(key, { data, at: Date.now(), fetching: false }));
    }
  }, [key, staleTime]);
  return entry || {};
}
function ProfileCard({ staleTime }) {
  const q = useQuery('user', fakeFetchUser, staleTime);
  return <p>{q.data ? q.data.name + ' (fetched ' + q.data.fetchedAt + ')' : 'loading...'} {q.fetching && <i>refreshing</i>}</p>;
}
function App() {
  const [show, setShow] = useState(true);
  const [two, setTwo] = useState(false);
  const [stale, setStale] = useState(5000);
  return (
    <div style={{ fontFamily: 'sans-serif', padding: 12 }}>
      <button onClick={() => setShow(!show)}>{show ? 'Hide' : 'Show'} profile</button>{' '}
      <label><input type="checkbox" checked={two} onChange={e => setTwo(e.target.checked)} /> two cards</label>{' '}
      <select value={stale} onChange={e => setStale(Number(e.target.value))}>
        <option value={0}>stale time 0</option><option value={5000}>stale time 5 s</option>
      </select>
      {show && <ProfileCard staleTime={stale} />}
      {show && two && <ProfileCard staleTime={stale} />}
      <p><b>network fetches so far: {stats.fetches}</b> (re-render to refresh)</p>
    </div>
  );
}` },
    { title: 'Redux-style store with a reducer', desc: 'The Redux idea in 25 lines: a reducer, <code>dispatch</code>, <code>subscribe</code> and a <code>useSelector</code> hook. The action log shows what a devtools extension records. (Real apps use Redux Toolkit.)',
      try: ['Dispatch a few actions and read the log.', 'Add a "removed" action.', 'Make an unknown action throw and dispatch it.'],
      code: `const { useSyncExternalStore, useState, useEffect } = React;

function createReduxStore(reducer, initial) {
  let state = initial;
  const listeners = new Set();
  const log = [];
  return {
    getState: () => state,
    getLog: () => log,
    dispatch(action) {
      state = reducer(state, action);
      log.push(action.type + (action.payload !== undefined ? ' ' + JSON.stringify(action.payload) : ''));
      listeners.forEach(l => l());
    },
    subscribe: l => { listeners.add(l); return () => listeners.delete(l); },
  };
}
function reducer(state, action) {
  switch (action.type) {
    case 'cart/added': return { ...state, items: [...state.items, action.payload] };
    case 'cart/cleared': return { ...state, items: [] };
    case 'theme/toggled': return { ...state, dark: !state.dark };
    default: return state;
  }
}
const store = createReduxStore(reducer, { items: [], dark: false });
const useSelector = sel => useSyncExternalStore(store.subscribe, () => sel(store.getState()));

function Cart() {
  const items = useSelector(s => s.items);
  return <p>Cart: {items.length ? items.join(', ') : 'empty'}</p>;
}
function Log() {
  useSelector(s => s);                 // re-render on any change
  return <pre style={{ background: '#eee', padding: 6 }}>{store.getLog().join('\\n') || 'no actions yet'}</pre>;
}
function App() {
  const dark = useSelector(s => s.dark);
  return (
    <div style={{ fontFamily: 'sans-serif', padding: 12, background: dark ? '#222' : '#fff', color: dark ? '#eee' : '#111' }}>
      <button onClick={() => store.dispatch({ type: 'cart/added', payload: 'Chai' })}>add Chai</button>{' '}
      <button onClick={() => store.dispatch({ type: 'cart/added', payload: 'Kurta' })}>add Kurta</button>{' '}
      <button onClick={() => store.dispatch({ type: 'cart/cleared' })}>clear</button>{' '}
      <button onClick={() => store.dispatch({ type: 'theme/toggled' })}>theme</button>
      <Cart /><Log />
    </div>
  );
}` },
  ],

  options: {
    intro: 'Compare by <b>mental model</b> first; every library here can build the same app. Sizes are rough gzip estimates: check bundlephobia or your own build.',
    cols: ['', 'Context + reducer', 'Redux Toolkit 2', 'Zustand 5', 'Jotai', 'MobX', 'XState', 'Valtio', 'TanStack Store'],
    rows: [
      ['Mental model', 'Reducer in React', 'One store, actions, slices', 'Small store + hook', 'Atoms, derived atoms', 'Observable objects', 'State machines', 'Mutable proxy', 'Minimal store core'],
      ['Boilerplate', 'Medium', 'Medium', 'Very low', 'Very low', 'Low', 'Medium-high', 'Very low', 'Low'],
      ['Fine-grained re-renders', 'No (per context)', 'Yes (selectors)', 'Yes (selectors)', 'Yes (per atom)', 'Yes (auto tracking)', 'Yes (selectors)', 'Yes (tracked reads)', 'Yes (selectors)'],
      ['Provider needed', 'Yes', 'Yes', 'No', 'Optional', 'No', 'No', 'No', 'No'],
      ['Devtools', 'React DevTools', 'Redux DevTools (best)', 'Via middleware', 'Via devtools package', 'MobX devtools', 'Stately inspector', 'Redux DevTools plugin', 'TanStack devtools'],
      ['Async / server data', 'Manual', 'RTK Query built in', 'Manual (+ TanStack Query)', 'Async atoms', 'Manual', 'Actors / invoke', 'Manual', 'Manual'],
      ['Learning curve', 'Low', 'Medium', 'Very low', 'Low', 'Medium', 'Medium-high', 'Low', 'Low'],
      ['Approx. size (gzip)', '0 KB', 'about 12-15 KB (+ RTK Query)', 'about 1 KB', 'about 3-4 KB', 'about 15+ KB', 'about 15+ KB', 'about 3 KB', 'about 1-2 KB'],
      ['Best for', 'Feature state', 'Large teams / complex flows', 'Default lightweight store', 'Many small related values', 'OOP-minded teams', 'Workflows, protocols', 'Mutation lovers', 'TanStack users'],
    ],
    best: [
      { name: 'Context + reducer', when: 'Small scope, no extra dependency, state changes slowly.' },
      { name: 'Redux Toolkit 2 (+ RTK Query)', when: 'Big app, many developers, need strict conventions, devtools, middleware or already on Redux.' },
      { name: 'Zustand 5', when: 'You want a simple global store with selectors and little code. A strong default.' },
      { name: 'Jotai', when: 'Lots of independent pieces of state with derived values; fine-grained subscriptions without selectors.' },
      { name: 'MobX', when: 'Domain models as classes, automatic dependency tracking, team knows OOP.' },
      { name: 'XState', when: 'Behaviour is a workflow: states, guards, retries, timeouts, parallel regions.' },
      { name: 'Valtio', when: 'You like mutating state and want automatic render tracking.' },
      { name: 'TanStack Store', when: 'A tiny shared store core, or you are already building on TanStack libraries.' },
    ],
  },
  decide: {
    title: 'Which tool for this state?', start: 'q1',
    nodes: {
      q1: { q: 'Is the data owned by a server (fetched through an API)?', a: [['Yes', 'rQuery'], ['No', 'q2']] },
      q2: { q: 'Does it describe what the user is looking at (filter, tab, page, selected id) and should survive refresh or be shareable?', a: [['Yes', 'rUrl'], ['No', 'q3']] },
      q3: { q: 'Is it used by one component, or a few nearby ones?', a: [['Yes', 'rLocal'], ['No', 'q4']] },
      q4: { q: 'Does it change slowly (theme, user, locale)?', a: [['Yes', 'rContext'], ['No', 'q5']] },
      q5: { q: 'Is it a workflow with strictly allowed transitions (checkout, upload, auth)?', a: [['Yes', 'rXState'], ['No', 'q6']] },
      q6: { q: 'Is the team large and does it want strict structure, devtools and middleware?', a: [['Yes', 'rRTK'], ['No', 'q7']] },
      q7: { q: 'Do you have many small related values with derived data?', a: [['Yes', 'rJotai'], ['No', 'rZustand']] },
      rQuery: { r: 'TanStack Query (or RTK Query / framework loaders)', why: 'Caching, dedupe, retries and invalidation come built in. Do not copy the result into a store.' },
      rUrl: { r: 'URL search params', why: 'Use router hooks and validate the values.' },
      rLocal: { r: 'useState / useReducer (lift if needed)', why: 'Smallest scope wins.' },
      rContext: { r: 'Context', why: 'Rarely changing, widely read: perfect for context. Memoise the value.' },
      rXState: { r: 'XState', why: 'Explicit states and transitions make impossible states impossible and are easy to visualise and test.' },
      rRTK: { r: 'Redux Toolkit 2', why: 'One convention for everyone, excellent devtools, RTK Query, listener middleware.' },
      rJotai: { r: 'Jotai', why: 'Atoms give fine-grained updates and natural derived state.' },
      rZustand: { r: 'Zustand 5', why: 'Minimal API, selectors, no provider, persist middleware.' },
    },
  },

  cost: {
    intro: 'Libraries are not free: their bytes are downloaded and parsed on every first visit. Estimate the time a library adds before your app becomes interactive. Sizes are <b>rough gzip estimates</b> (editable). Set the network and CPU of your <i>users</i>, not your laptop.',
    measure: { suffix: ' ms', per: ' to download and run', unit: 'ms' },
    inputs: [
      { id: 'kbps', label: 'Download speed', min: 20, max: 2000, val: 200, log: true, unit: 'KB/s' },
      { id: 'cpu', label: 'Parse + run cost on the device', min: 1, max: 10, val: 3, unit: 'ms per KB' },
    ],
    plans: [
      { name: 'Context + useReducer', note: '0 KB', items: [
        { label: 'Download', unit: 'KB', price: 0, qty: v => 0 } ] },
      { name: 'Zustand', note: 'about 1.2 KB', items: [
        { label: 'Download', note: 'KB ÷ speed', unit: 'ms', price: 1, qty: v => 1.2 * 1000 / v.kbps },
        { label: 'Parse + run', unit: 'ms', price: 1, qty: v => 1.2 * v.cpu } ] },
      { name: 'Jotai', note: 'about 3.5 KB', items: [
        { label: 'Download', unit: 'ms', price: 1, qty: v => 3.5 * 1000 / v.kbps },
        { label: 'Parse + run', unit: 'ms', price: 1, qty: v => 3.5 * v.cpu } ] },
      { name: 'Redux Toolkit + React-Redux', note: 'about 14 KB', items: [
        { label: 'Download', unit: 'ms', price: 1, qty: v => 14 * 1000 / v.kbps },
        { label: 'Parse + run', unit: 'ms', price: 1, qty: v => 14 * v.cpu } ] },
      { name: 'RTK + RTK Query', note: 'about 26 KB', items: [
        { label: 'Download', unit: 'ms', price: 1, qty: v => 26 * 1000 / v.kbps },
        { label: 'Parse + run', unit: 'ms', price: 1, qty: v => 26 * v.cpu } ] },
      { name: 'MobX + mobx-react-lite', note: 'about 17 KB', items: [
        { label: 'Download', unit: 'ms', price: 1, qty: v => 17 * 1000 / v.kbps },
        { label: 'Parse + run', unit: 'ms', price: 1, qty: v => 17 * v.cpu } ] },
    ],
    tips: [
      'Bundle size is one input, not the decision. The right model saves more engineering time than it costs in milliseconds.',
      'A server-state library (TanStack Query is roughly 12 KB gzip) usually removes more code than it adds.',
      'Measure the real size with your bundler\'s analyser (<code>vite-bundle-visualizer</code>, <code>source-map-explorer</code>); tree shaking changes the numbers.',
      '200 KB/s is roughly a slow 4G connection; 3 ms per KB is a low-end Android phone.',
    ],
  },

  build: {
    intro: 'Build a small shop screen with each state in its proper home: product data in TanStack Query, cart in Zustand (persisted), filters in the URL, and a local dialog flag in <code>useState</code>.',
    arch: 'TanStack Query for <code>/api/products</code>, a Zustand <code>useCart</code> store with <code>persist</code>, React Router search params for <code>?q=</code>, and <code>useState</code> for the cart drawer.',
    steps: [
      { t: 'Create the project and install', shell: 'npm create vite@latest shop-state2 -- --template react\ncd shop-state2\nnpm install\nnpm i zustand @tanstack/react-query react-router', d: 'React Router v7 ships as the <code>react-router</code> package (declarative mode is used here).' },
      { t: 'Cart store (client state)', d: 'Small, selector-based, persisted.',
        code: `// src/cartStore.js
import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export const useCart = create(persist(
  set => ({
    lines: [],
    add: p => set(s => {
      const f = s.lines.find(l => l.id === p.id);
      return { lines: f ? s.lines.map(l => (l.id === p.id ? { ...l, qty: l.qty + 1 } : l)) : [...s.lines, { ...p, qty: 1 }] };
    }),
    clear: () => set({ lines: [] }),
  }),
  { name: 'shop-cart' }
));
// usage: const count = useCart(s => s.lines.reduce((n, l) => n + l.qty, 0));` },
      { t: 'Server state with TanStack Query', d: 'One provider; the hook is reused by any component.',
        code: `// src/main.jsx
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter } from 'react-router';
const client = new QueryClient({ defaultOptions: { queries: { staleTime: 60_000 } } });
// root.render(<QueryClientProvider client={client}><BrowserRouter><App /></BrowserRouter></QueryClientProvider>)

// src/useProducts.js
import { useQuery } from '@tanstack/react-query';
export function useProducts(q) {
  return useQuery({
    queryKey: ['products', { q }],
    queryFn: async () => {
      const res = await fetch('/api/products?q=' + encodeURIComponent(q));
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return res.json();
    },
  });
}` },
      { t: 'URL state for the filter', d: 'The search text is in the address bar: refresh and share work.',
        code: `// src/Shop.jsx
import { useSearchParams } from 'react-router';
import { useProducts } from './useProducts';
import { useCart } from './cartStore';

export default function Shop() {
  const [params, setParams] = useSearchParams();
  const q = params.get('q') ?? '';
  const { data, isPending, error } = useProducts(q);
  const add = useCart(s => s.add);

  if (error) return <p role="alert">Could not load: {error.message}</p>;
  return (
    <>
      <input value={q} onChange={e => setParams({ q: e.target.value }, { replace: true })} placeholder="Search" />
      {isPending ? <p>Loading...</p> : <ul>{data.map(p => <li key={p.id}>{p.name} <button onClick={() => add(p)}>Add</button></li>)}</ul>}
    </>
  );
}` },
      { t: 'Optional: the same cart in Redux Toolkit', d: 'To compare styles, the same slice written with RTK.',
        code: `import { configureStore, createSlice } from '@reduxjs/toolkit';
const cart = createSlice({
  name: 'cart', initialState: { lines: [] },
  reducers: {
    added(state, { payload }) {
      const f = state.lines.find(l => l.id === payload.id);
      if (f) f.qty += 1; else state.lines.push({ ...payload, qty: 1 });   // Immer makes this safe
    },
    cleared(state) { state.lines = []; },
  },
});
export const { added, cleared } = cart.actions;
export const store = configureStore({ reducer: { cart: cart.reducer } });` },
    ],
    verify: [
      'Reload the page with <code>?q=chai</code> in the address bar: the filter is restored from the URL.',
      'Add items, refresh: the cart persists (Application tab → Local Storage shows <code>shop-cart</code>).',
      'Mount the product list in two places: the Network tab shows a single request.',
      'In React DevTools only the cart badge re-renders when an item is added.',
    ],
  },

  pitfalls: [
    { t: 'Copying server data into a store', symptom: 'Stale lists, manual loading flags, duplicate fetching code.', cause: 'Treating a cache like client state.', fix: 'Use TanStack Query / RTK Query. Keep only client-owned state in the store.' },
    { t: 'Selecting a new object in Zustand 5', symptom: 'Infinite render loop / "Maximum update depth exceeded".', cause: 'A selector like <code>s =&gt; ({ a: s.a, b: s.b })</code> returns a new object every call.', fix: 'Select primitives separately or wrap with <code>useShallow</code>.' },
    { t: 'Subscribing to the whole store', symptom: 'Every component re-renders on any change.', cause: '<code>const state = useStore()</code> with no selector.', fix: 'Always select the smallest slice you need.' },
    { t: 'Mutating state outside Immer', symptom: 'Redux warns "A state mutation was detected" or UI stays stale.', cause: 'Mutating in a plain reducer or in Zustand\'s <code>set</code> callback without the immer middleware.', fix: 'Return new objects, or write inside <code>createSlice</code> (Immer) or add the immer middleware.' },
    { t: 'Global store singleton on the server', symptom: 'One user sees another user\'s data in SSR.', cause: 'A module-level store shared by all requests.', fix: 'Create the store per request and provide it through a provider.' },
    { t: 'Storing everything in the URL or nothing in it', symptom: 'Back button breaks or links cannot be shared.', cause: 'No rule for what belongs in the address.', fix: 'Put "what you are looking at" in the URL; keep transient UI (open menus) out of it.' },
    { t: 'Persisting too much', symptom: 'Stale schema after a deploy breaks the app; sensitive data in localStorage.', cause: 'Blanket persistence without versions.', fix: 'Persist selectively with a version and migrate; never store tokens or personal data in localStorage.' },
    { t: 'Using several state libraries at once', symptom: 'Unclear where a value lives; bundle growth.', cause: 'Adopting a new tool for each feature.', fix: 'Server cache + one client store + the URL is almost always enough.' },
    { t: 'Redux for everything', symptom: 'Huge boilerplate to show a modal.', cause: 'Putting local UI state in the global store.', fix: 'Keep local state local; the store is for state that is shared.' },
  ],
  checklist: [
    'Each piece of state classified: server, URL, local or global client state.',
    'Remote data lives in a query cache with sensible <code>staleTime</code> and error handling.',
    'Shareable view state (filters, page, tab) lives in the URL and is validated.',
    'Global client state is minimal and accessed through selectors.',
    'Only one client store library in the app.',
    'Store access wrapped in custom hooks so the library can be swapped.',
    'Persisted state is versioned, minimal and contains no secrets.',
    'On the server, stores and query clients are created per request.',
    'Bundle impact of state libraries measured.',
  ],
  quiz: [
    { q: 'Which belongs in a server-state cache rather than Redux/Zustand?', a: ['Is the cart drawer open', 'The list of products from the API', 'Dark-mode preference', 'Text typed in a draft'], c: 1, why: 'Server data goes stale and needs caching, dedupe and invalidation: that is a query library\'s job.' },
    { q: 'What hook do Redux, Zustand and Jotai build on to subscribe React to external state?', a: ['useEffect', 'useSyncExternalStore', 'useContext', 'useReducer'], c: 1, why: 'useSyncExternalStore subscribes safely and avoids tearing under concurrent rendering.' },
    { q: 'In Zustand 5 a selector returns <code>s =&gt; ({ a: s.a, b: s.b })</code>. What happens?', a: ['Works perfectly', 'An infinite loop unless wrapped in useShallow', 'It is converted to a primitive', 'Nothing renders'], c: 1, why: 'A new object each call breaks snapshot stability; useShallow compares shallowly.' },
    { q: 'What does RTK Query\'s <code>invalidatesTags</code> do?', a: ['Deletes the store', 'Marks tagged cached queries as stale so they refetch', 'Blocks requests', 'Validates types'], c: 1, why: 'Mutations declare tags; queries providing those tags are refetched.' },
    { q: 'Which library is built around explicit states and allowed transitions?', a: ['Valtio', 'Jotai', 'XState', 'MobX'], c: 2, why: 'XState models state machines and statecharts.' },
    { q: 'A search box value should survive refresh and be shareable. Where should it live?', a: ['useState', 'Context', 'The URL search params', 'A Redux slice'], c: 2, why: 'URL state gives deep links, refresh-safety and a working Back button.' },
    { q: 'What is the main benefit of selectors in store libraries?', a: ['Smaller bundle', 'Components re-render only when their selected slice changes', 'Type safety', 'Server rendering'], c: 1, why: 'Selectors give fine-grained subscriptions that plain context cannot.' },
    { q: 'You have a small app with a theme and a logged-in user. Best choice?', a: ['Redux Toolkit', 'XState', 'Context', 'MobX'], c: 2, why: 'Slow-changing values read widely are exactly what context is for; no library needed.' },
  ],
});
