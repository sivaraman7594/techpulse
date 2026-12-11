/* Part 19: Reference — every React API, the ecosystem directory, and decoded errors. */
(function () {
  const D = 'https://react.dev/reference/';
  // api(name, cat, pkg, since, status, short, purpose, syntax, pitfalls, see, slug, example)
  const api = (name, cat, pkg, since, status, short, purpose, syntax, pitfalls, see, slug, example) => {
    const o = { name, short, cat, pkg, since, status, purpose, syntax, pitfalls, link: D + slug };
    if (see) o.see = see;
    if (example) o.code = example;
    return o;
  };
  const R = 'react/', RD = 'react-dom/';

  const hooks = [
    api('useState', 'State hooks', 'react', '16.8', 'Stable', 'Remember a value between renders; setting it re-renders.',
      `Gives a component memory. Returns the current value and a setter. Calling the setter schedules a re-render with the new value. React keeps the value per component instance, per call position.`,
      `<code>const [state, setState] = useState(initial | () =&gt; initial)</code><br><code>setState(next | prev =&gt; next)</code>`,
      [`State is a snapshot: <code>setCount(count + 1)</code> three times adds 1, not 3. Use the updater form <code>c =&gt; c + 1</code>.`, `Never mutate objects/arrays in state; copy them.`, `Pass a function for expensive initial values (lazy init), not the call result.`, `Setting the same value (by <code>Object.is</code>) bails out of re-rendering.`],
      'state-events', 'react/useState', `const [count, setCount] = useState(0);
<button onClick={() => setCount(c => c + 1)}>{count}</button>`),
    api('useReducer', 'State hooks', 'react', '16.8', 'Stable', 'State with a reducer function; good for many related transitions.',
      `Like useState, but all updates go through a pure <code>reducer(state, action)</code>. Best when the next state depends on several fields or when you want update logic in one testable place.`,
      `<code>const [state, dispatch] = useReducer(reducer, initialArg, init?)</code>`,
      [`The reducer must be pure: no fetch, no random, no mutation.`, `In Strict Mode the reducer runs twice in development to catch impurity.`, `Always return a new object for changes; returning the same state skips re-render.`],
      'reducers', 'react/useReducer', `function reducer(s, a) {
  switch (a.type) {
    case 'inc': return { n: s.n + 1 };
    default: throw Error('Unknown action');
  }
}
const [s, dispatch] = useReducer(reducer, { n: 0 });`),
    api('useContext', 'State hooks', 'react', '16.8', 'Stable', 'Read the nearest value of a Context.',
      `Reads a value that a parent provided with <code>&lt;Context&gt;</code> without passing props through every level. The component re-renders whenever the context value changes (by <code>Object.is</code>). In React 19 you can also read context with <code>use(Context)</code>, even after an early return.`,
      `<code>const value = useContext(SomeContext)</code>`,
      [`A new object literal as provider value re-renders every consumer on each parent render; memoise it or split contexts.`, `Without a provider you get the default value passed to createContext.`, `Context is not a state manager; it only transports values.`],
      'context', 'react/useContext', `const theme = useContext(ThemeContext);`),
    api('useRef', 'State hooks', 'react', '16.8', 'Stable', 'A mutable box that survives renders without causing them.',
      `Returns <code>{ current }</code>, the same object every render. Used for DOM nodes (<code>ref={ref}</code>) and for values that are not shown on screen (timer ids, previous value, latest callback).`,
      `<code>const ref = useRef(initial)</code> &nbsp; <code>&lt;input ref={ref} /&gt;</code>`,
      [`Writing <code>ref.current</code> does not re-render.`, `Do not read or write <code>ref.current</code> during rendering (except lazy init); do it in handlers/effects.`, `React 19: <code>ref</code> callbacks may return a cleanup function. In 19 TypeScript, <code>useRef</code> requires an argument.`],
      'refs', 'react/useRef', `const inputRef = useRef(null);
<button onClick={() => inputRef.current.focus()}>Focus</button>
<input ref={inputRef} />`),
    api('useImperativeHandle', 'State hooks', 'react', '16.8', 'Stable', 'Choose what a parent gets when it holds your ref.',
      `Lets a child expose a small imperative API (<code>focus()</code>, <code>scrollToTop()</code>) through a ref instead of the whole DOM node. In 19 the child receives <code>ref</code> as a normal prop.`,
      `<code>useImperativeHandle(ref, () =&gt; ({ focus }), deps?)</code>`,
      [`Prefer props and state; use this only for focus, scroll, play/pause and similar.`, `Do not expose a setter that lets the parent bypass your own state.`],
      'refs', 'react/useImperativeHandle', `function Field({ ref }) {
  const inner = useRef(null);
  useImperativeHandle(ref, () => ({ focus: () => inner.current.focus() }), []);
  return <input ref={inner} />;
}`),
    api('useEffect', 'Effect hooks', 'react', '16.8', 'Stable', 'Run code after render to sync with something outside React.',
      `Runs after the browser paints (usually). Use it to synchronise with external systems: subscriptions, timers, network, non-React widgets. The returned function is cleanup and runs before the next effect and on unmount.`,
      `<code>useEffect(() =&gt; { setup; return () =&gt; cleanup }, [deps])</code>`,
      [`Do not use it to compute data from props/state; calculate during render.`, `Missing dependencies cause stale closures; keep the lint rule on.`, `Strict Mode runs setup, cleanup, setup once in development; make effects idempotent.`, `A callback cannot be <code>async</code>; call an async function inside.`, `Fetching in effects needs cancel/ignore logic; prefer a data library or <code>use</code>.`],
      'effects', 'react/useEffect', `useEffect(() => {
  const id = setInterval(tick, 1000);
  return () => clearInterval(id);
}, []);`),
    api('useLayoutEffect', 'Effect hooks', 'react', '16.8', 'Stable', 'Like useEffect but fires before the browser paints.',
      `Runs synchronously after DOM changes and before paint. Use it to measure layout (size, position) and re-render before the user sees a flicker (tooltips, popovers).`,
      `<code>useLayoutEffect(() =&gt; { measure; return cleanup }, [deps])</code>`,
      [`Blocks painting; slow work here hurts performance.`, `Does nothing on the server; may log a warning in older versions when server rendering.`, `Rarely needed; try useEffect first.`],
      'effects', 'react/useLayoutEffect', `useLayoutEffect(() => {
  setHeight(ref.current.getBoundingClientRect().height);
}, []);`),
    api('useInsertionEffect', 'Effect hooks', 'react', '18.0', 'Stable', 'Inject styles before layout effects; for CSS-in-JS library authors.',
      `Fires before any DOM mutations are read by layout effects. Meant for libraries that insert <code>&lt;style&gt;</code> rules at render time.`,
      `<code>useInsertionEffect(() =&gt; { insertCSS() }, [deps])</code>`,
      [`App code should almost never use it.`, `Cannot update state and refs are not attached yet.`],
      'styling', 'react/useInsertionEffect'),
    api('useEffectEvent', 'Effect hooks', 'react', '19.2 (stable; was experimental before)', 'Stable', 'Read the latest props/state inside an effect without re-running it.',
      `Wraps a function so it always sees the latest values but is not a dependency of the effect. Typical: an effect connects to a chat room and calls <code>onConnected</code> which shows a themed toast; theme changes must not reconnect. Hedge: check your installed version; it shipped as stable in 19.2 and needs <code>eslint-plugin-react-hooks</code> v6+ to lint correctly.`,
      `<code>const onEvent = useEffectEvent(() =&gt; { ... })</code> then call <code>onEvent()</code> inside an effect`,
      [`Only call it from inside effects (not during render, not passed to children).`, `Do not use it just to silence the dependency linter; real dependencies must stay.`],
      'effects', 'react/useEffectEvent', `const onConnected = useEffectEvent(() => showToast(theme));
useEffect(() => { const c = connect(room); c.on('ok', onConnected); return () => c.close(); }, [room]);`),
    api('useMemo', 'Performance hooks', 'react', '16.8', 'Stable', 'Cache a calculation between renders.',
      `Remembers the result of a function until a dependency changes. Use for genuinely expensive work or to keep object identity stable for memoised children. With the React Compiler most manual memoisation becomes unnecessary.`,
      `<code>const v = useMemo(() =&gt; compute(a, b), [a, b])</code>`,
      [`It is a performance hint, not a semantic guarantee; React may recompute.`, `Wrong or missing deps return stale values.`, `Measure first; wrapping everything adds cost and noise.`],
      'memo-hooks', 'react/useMemo', `const visible = useMemo(() => todos.filter(t => !t.done), [todos]);`),
    api('useCallback', 'Performance hooks', 'react', '16.8', 'Stable', 'Cache a function so its identity stays the same.',
      `Equivalent to <code>useMemo(() =&gt; fn, deps)</code>. Helps when passing handlers to <code>memo</code> children or when a function is a dependency of an effect.`,
      `<code>const fn = useCallback((x) =&gt; { ... }, [deps])</code>`,
      [`Useless if the child is not memoised.`, `Stale closures if dependencies are incomplete.`],
      'memo-hooks', 'react/useCallback', `const onSave = useCallback(() => save(id), [id]);`),
    api('useTransition', 'Performance hooks', 'react', '18.0', 'Stable', 'Mark a state update as non-urgent so the UI stays responsive.',
      `Returns <code>[isPending, startTransition]</code>. Updates inside <code>startTransition</code> are interruptible; typing stays smooth while a heavy list updates. In 19, the callback may be async (an Action) and <code>isPending</code> stays true until it finishes.`,
      `<code>const [isPending, startTransition] = useTransition()</code><br><code>startTransition(() =&gt; setTab(next))</code>`,
      [`Cannot control a text input's own value inside a transition.`, `State updates after an <code>await</code> inside an async transition must be wrapped in another <code>startTransition</code> (as of 19).`, `Does not delay already-visible Suspense content; it keeps old UI instead of showing a fallback.`],
      'performance', 'react/useTransition', `const [pending, start] = useTransition();
start(() => setQuery(text));`),
    api('useDeferredValue', 'Performance hooks', 'react', '18.0', 'Stable', 'Show a lagging copy of a value while the fresh one renders in the background.',
      `Returns a deferred version of a value. On urgent updates React first renders with the old value, then re-renders with the new one at low priority. React 19 adds an optional initial value argument.`,
      `<code>const deferred = useDeferredValue(value, initialValue?)</code>`,
      [`Not a debounce: it has no fixed delay and no network savings.`, `Pass primitives or objects created outside render, otherwise it never settles.`, `Pair with <code>memo</code> on the slow child.`],
      'performance', 'react/useDeferredValue', `const deferred = useDeferredValue(query);
<SlowList query={deferred} />`),
    api('useId', 'Other hooks', 'react', '18.0', 'Stable', 'Generate a stable unique id for accessibility attributes.',
      `Returns an id string that matches on server and client, so <code>htmlFor</code>/<code>id</code>, <code>aria-describedby</code> pairs do not mismatch during hydration.`,
      `<code>const id = useId()</code>`,
      [`Do not use it for list keys.`, `Not valid as a CSS selector without escaping (contains colons or special characters, format varies by version).`],
      'accessibility', 'react/useId', `const id = useId();
<label htmlFor={id}>Name</label><input id={id} />`),
    api('useSyncExternalStore', 'Other hooks', 'react', '18.0', 'Stable', 'Subscribe to an external store safely (tear-free).',
      `Reads data from a store outside React (Redux, Zustand, browser APIs such as <code>navigator.onLine</code>). Guarantees every component sees the same snapshot in a render.`,
      `<code>useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot?)</code>`,
      [`<code>getSnapshot</code> must return a cached/stable value; returning a new object each call causes an infinite loop.`, `Provide <code>getServerSnapshot</code> when server rendering.`, `<code>subscribe</code> must be a stable function (define outside the component or memoise).`],
      'state-libraries', 'react/useSyncExternalStore', `const online = useSyncExternalStore(
  cb => { addEventListener('online', cb); addEventListener('offline', cb);
    return () => { removeEventListener('online', cb); removeEventListener('offline', cb); }; },
  () => navigator.onLine, () => true);`),
    api('useDebugValue', 'Other hooks', 'react', '16.8', 'Stable', 'Label a custom hook in React DevTools.',
      `Adds a readable value next to your custom hook in DevTools.`,
      `<code>useDebugValue(value, format?)</code>`,
      [`Only useful inside custom hooks shared with others.`, `Use the format function when computing the label is expensive.`],
      'custom-hooks', 'react/useDebugValue'),
    api('useActionState', 'Resource & form hooks', 'react', '19.0', 'Stable', 'State for a form Action: result, wrapped action, pending flag.',
      `Wraps an async function <code>(prevState, formData) =&gt; newState</code>. Returns the latest result, a new action to pass to <code>&lt;form action&gt;</code>, and an <code>isPending</code> boolean. Replaces the Canary-era <code>useFormState</code>.`,
      `<code>const [state, formAction, isPending] = useActionState(fn, initialState, permalink?)</code>`,
      [`Actions run one at a time in a queue.`, `The form is reset after a successful action; keep values in state if you want them kept.`, `For progressive enhancement with Server Functions pass a <code>permalink</code>.`],
      'forms', 'react/useActionState', `const [err, action, pending] = useActionState(async (_prev, fd) => {
  const r = await save(fd.get('name'));
  return r.ok ? null : r.message;
}, null);
<form action={action}>...</form>`),
    api('useOptimistic', 'Resource & form hooks', 'react', '19.0', 'Stable', 'Show the expected result immediately while an Action is still running.',
      `Returns <code>[optimisticState, addOptimistic]</code>. Inside an Action you call <code>addOptimistic(value)</code>; the UI shows it until the real state arrives, then it falls back to the real value (also if the Action fails).`,
      `<code>const [optimistic, addOptimistic] = useOptimistic(state, reducer?)</code>`,
      [`Must be called inside an Action or transition.`, `On failure the UI reverts silently; show an error message yourself.`],
      'forms', 'react/useOptimistic', `const [items, addOptimistic] = useOptimistic(todos, (cur, t) => [...cur, t]);`),
    api('use', 'Resource & form hooks', 'react', '19.0', 'Stable', 'Read a Promise or Context during render; can be called conditionally.',
      `With a Promise it suspends the component until resolved (use with <code>Suspense</code> and an Error Boundary). With a Context it reads the value like useContext, but may sit inside <code>if</code>/loops. Not a hook in rules-of-hooks terms, though it starts with <code>use</code>.`,
      `<code>const data = use(promise)</code> &nbsp; <code>const theme = use(ThemeContext)</code>`,
      [`Do not create the Promise in the same component each render; pass it from a parent/Server Component or cache it (otherwise infinite suspend loop).`, `Cannot be used in a try/catch; use an Error Boundary.`, `Promises created in Client Components are not stable across renders.`],
      'data-fetching', 'react/use', `function Comments({ promise }) {
  const comments = use(promise);
  return comments.map(c => <p key={c.id}>{c.text}</p>);
}`),
    api('useFormStatus', 'Resource & form hooks', 'react-dom', '19.0', 'Stable', 'Know if the parent form is submitting.',
      `Imported from <code>react-dom</code>. Returns <code>{ pending, data, method, action }</code> for the closest parent <code>&lt;form&gt;</code>. Lets design-system buttons disable themselves.`,
      `<code>import { useFormStatus } from 'react-dom'</code><br><code>const { pending } = useFormStatus()</code>`,
      [`Must be rendered inside the form, not in the same component that renders the <code>&lt;form&gt;</code>.`, `Only reports forms that use a function <code>action</code>.`],
      'forms', 'react-dom/hooks/useFormStatus', `function Submit() {
  const { pending } = useFormStatus();
  return <button disabled={pending}>Save</button>;
}`),
  ];

  const comps = [
    api('Fragment (&lt;&gt;&lt;/&gt;)', 'Components', 'react', '16.2', 'Stable', 'Group children without adding a DOM element.',
      `Return several siblings from one component. Use the long form <code>&lt;Fragment key=...&gt;</code> when you need a key in a list.`,
      `<code>&lt;&gt;...&lt;/&gt;</code> or <code>&lt;Fragment key={id}&gt;...&lt;/Fragment&gt;</code>`,
      [`Short syntax cannot take a key or other props.`], 'jsx', 'react/Fragment'),
    api('StrictMode', 'Components', 'react', '16.3', 'Stable', 'Development-only checks that find impure code.',
      `Re-renders components twice, re-runs effects once extra (setup, cleanup, setup) and warns about deprecated APIs. No effect in production.`,
      `<code>&lt;StrictMode&gt;&lt;App /&gt;&lt;/StrictMode&gt;</code>`,
      [`Double logging in dev is expected, not a bug.`, `React 19 reuses memoised results during the double render.`], 'rendering', 'react/StrictMode'),
    api('Suspense', 'Components', 'react', '16.6 (lazy), 18 (server/data)', 'Stable', 'Show a fallback while children wait for code or data.',
      `Wraps parts of the tree that may suspend (<code>lazy</code>, <code>use(promise)</code>, Suspense-enabled data libraries, Server Components). Streams SSR in chunks. Nest boundaries to reveal UI progressively.`,
      `<code>&lt;Suspense fallback={&lt;Spinner /&gt;}&gt;...&lt;/Suspense&gt;</code>`,
      [`Does not detect fetches made in useEffect.`, `Updates inside a transition keep old UI instead of showing the fallback.`, `One boundary around the entire app means a full-page spinner; place several.`],
      'suspense-errors', 'react/Suspense'),
    api('Profiler', 'Components', 'react', '16.9', 'Stable', 'Measure render timings of a subtree programmatically.',
      `Calls <code>onRender(id, phase, actualDuration, baseDuration, startTime, commitTime)</code> after each commit of the wrapped tree.`,
      `<code>&lt;Profiler id="list" onRender={cb}&gt;...&lt;/Profiler&gt;</code>`,
      [`Disabled in the default production build; needs the profiling build.`, `Adds overhead; use sparingly.`], 'performance', 'react/Profiler'),
    api('Activity', 'Components', 'react', '19.2 (stable); was unstable_Offscreen', 'Stable', 'Hide part of the UI while keeping its state, at low priority.',
      `<code>mode="hidden"</code> keeps the subtree's state and DOM but unmounts its effects and defers its rendering; <code>mode="visible"</code> shows it. Good for tabs, back-navigation, and pre-rendering the next screen. Hedge: verify the version you ship.`,
      `<code>&lt;Activity mode={tab === 'a' ? 'visible' : 'hidden'}&gt;...&lt;/Activity&gt;</code>`,
      [`Effects are cleaned up while hidden, so side effects like video playback stop; hidden DOM still exists.`, `Hidden children render at low priority.`], 'react-19', 'react/Activity'),
    api('ViewTransition', 'Components', 'react', 'Canary (19.2 canary channel)', 'Canary-Experimental', 'Animate between UI states with the browser View Transitions API.',
      `Wrap elements to give them view-transition names and let React run animations around transitions, navigations and Suspense reveals. Experimental; API may change.`,
      `<code>&lt;ViewTransition&gt;...&lt;/ViewTransition&gt;</code> (from the Canary/experimental channel)`,
      [`Not in the stable release as of this writing; check release notes.`, `Browser support for View Transitions varies.`], 'react-19', 'react/ViewTransition'),
    api('SuspenseList', 'Components', 'react', 'Experimental', 'Canary-Experimental', 'Coordinate the reveal order of several Suspense boundaries.',
      `Experimental component that controls the order (<code>revealOrder</code>) in which sibling boundaries show their content. Unstable; do not rely on it in production.`,
      `<code>&lt;SuspenseList revealOrder="forwards"&gt;...&lt;/SuspenseList&gt;</code>`,
      [`Only in experimental builds.`], 'suspense-errors', 'react/Suspense'),
  ];

  const apis = [
    api('createContext', 'React APIs', 'react', '16.3', 'Stable', 'Create a Context object to share values down the tree.',
      `Returns a Context with a default value. In React 19 render the Context itself as the provider: <code>&lt;ThemeContext value=...&gt;</code>; <code>.Provider</code> still works but will be deprecated later. <code>.Consumer</code> is legacy.`,
      `<code>const Ctx = createContext(defaultValue)</code>`,
      [`Create contexts outside components.`, `Default value is used only when no provider is above.`], 'context', 'react/createContext', `const ThemeContext = createContext('light');
<ThemeContext value="dark"><Page /></ThemeContext>`),
    api('lazy', 'React APIs', 'react', '16.6', 'Stable', 'Load a component\'s code only when first rendered.',
      `Takes a function returning a dynamic <code>import()</code> promise whose module has a default export. Must render inside <code>Suspense</code>.`,
      `<code>const Chart = lazy(() =&gt; import('./Chart'))</code>`,
      [`Declare at module top level, not inside a component.`, `Needs a default export.`, `Add an Error Boundary for failed chunk loads.`], 'performance', 'react/lazy'),
    api('memo', 'React APIs', 'react', '16.6', 'Stable', 'Skip re-rendering when props are shallow-equal.',
      `Wraps a function component. Optional second argument is a custom comparison function. Useful for large lists and slow children. React Compiler does much of this automatically.`,
      `<code>const Row = memo(function Row(props) { ... })</code>`,
      [`New object/array/function props defeat it.`, `A child's own state or context changes still re-render it.`], 'memo-hooks', 'react/memo'),
    api('startTransition', 'React APIs', 'react', '18.0', 'Stable', 'Standalone version of useTransition without the pending flag.',
      `Marks updates inside as non-urgent. Use outside components (routers, stores) where hooks are unavailable. React 19 allows async functions.`,
      `<code>startTransition(() =&gt; { setState(x) })</code>`,
      [`No <code>isPending</code>; use the hook if you need it.`, `The function must update state synchronously (before the first await) to be tracked, unless in async-aware 19 code.`], 'performance', 'react/startTransition'),
    api('act', 'React APIs', 'react', '16.9 (react-dom/test-utils); 18.3/19 (react)', 'Stable', 'Flush React updates in tests before asserting.',
      `Wraps interactions in tests so effects, state updates and promises settle before assertions. In React 19 import <code>act</code> from <code>react</code>; <code>react-dom/test-utils</code> is removed. Testing Library already calls it.`,
      `<code>await act(async () =&gt; { root.render(&lt;App /&gt;) })</code>`,
      [`Needs <code>globalThis.IS_REACT_ACT_ENVIRONMENT = true</code> when not using Testing Library.`, `The "not wrapped in act" warning means an update happened outside it.`], 'testing', 'react/act'),
    api('cache', 'React APIs', 'react', '19.0 (Server Components only)', 'Stable', 'Memoise a data function per server request.',
      `For Server Components. Wraps a function so repeated calls with the same arguments during one request share the result. Cache is cleared per request. Not useful in client components (they have no request cache).`,
      `<code>const getUser = cache(async (id) =&gt; db.user(id))</code>`,
      [`Call the cached function, not the original, to get sharing.`, `Define at module level.`, `Only works in Server Components environments.`], 'server-components', 'react/cache'),
    api('createElement', 'React APIs', 'react', '0.x', 'Stable', 'What JSX compiles to (older transform); build elements by hand.',
      `Creates a React element object. JSX normally compiles to the newer <code>jsx()</code> runtime; you rarely call this directly, except in dynamic or library code.`,
      `<code>createElement(type, props, ...children)</code>`,
      [`Children passed as extra arguments need keys if arrays.`], 'jsx', 'react/createElement', `createElement('h1', { className: 'title' }, 'Hello');`),
    api('cloneElement', 'React APIs', 'react', '0.x', 'Legacy', 'Copy an element with changed props.',
      `Returns a new element based on an existing one with merged props. Considered fragile because it breaks when child structure changes. Prefer render props, context or composition.`,
      `<code>cloneElement(element, props?, ...children)</code>`,
      [`Cloning children leaks implicit contracts between components.`, `Does not keep the original <code>ref</code> unless passed.`], 'composition', 'react/cloneElement'),
    api('isValidElement', 'React APIs', 'react', '0.x', 'Stable', 'Check whether a value is a React element.',
      `Returns true for elements produced by JSX/createElement. Strings, numbers and arrays are not elements.`,
      `<code>isValidElement(value)</code>`, [`Does not accept component functions; it checks an already created element.`], 'jsx', 'react/isValidElement'),
    api('Children', 'React APIs', 'react', '0.x', 'Legacy', 'Utilities to inspect/transform the children prop (map, forEach, count, only, toArray).',
      `<code>Children.map/forEach/count/only/toArray</code>. Treat children as opaque data. Rarely recommended; prefer explicit props or context.`,
      `<code>Children.map(children, fn)</code> &nbsp; <code>Children.toArray(children)</code>`,
      [`Fragments are not unwrapped, empty nodes skipped.`, `Returned keys are modified by toArray.`], 'composition', 'react/Children'),
    api('Component', 'React APIs', 'react', '0.x', 'Legacy', 'Base class for class components.',
      `Class components with <code>render()</code>, lifecycle methods and <code>this.state</code>. New code should use functions. The only feature without a hook is the Error Boundary (<code>getDerivedStateFromError</code>/<code>componentDidCatch</code>).`,
      `<code>class Box extends Component { render() { ... } }</code>`,
      [`No hooks in classes.`, `Remember to bind methods or use arrow properties.`, `Libraries like <code>react-error-boundary</code> wrap this for you.`], 'suspense-errors', 'react/Component'),
    api('PureComponent', 'React APIs', 'react', '15.3', 'Legacy', 'Class component that skips re-render on shallow-equal props/state.',
      `Class-based equivalent of <code>memo</code>.`, `<code>class Row extends PureComponent { ... }</code>`,
      [`Mutating props/state objects breaks the shallow compare.`], 'memo-hooks', 'react/PureComponent'),
    api('forwardRef', 'React APIs', 'react', '16.3', 'Legacy', 'Pass a ref through a component (not needed in React 19).',
      `In React 19, function components receive <code>ref</code> as a normal prop, so <code>forwardRef</code> is unnecessary and will be deprecated. Keep it for React 18 and below.`,
      `<code>const Input = forwardRef((props, ref) =&gt; &lt;input ref={ref} {...props} /&gt;)</code>`,
      [`Codemods exist to convert to the ref-as-prop style.`], 'refs', 'react/forwardRef'),
    api('createRef', 'React APIs', 'react', '16.3', 'Legacy', 'Create a ref object (for class components).',
      `Returns <code>{ current: null }</code>. In function components use <code>useRef</code> since createRef creates a new object each render.`,
      `<code>this.inputRef = createRef()</code>`, [`Using it in a function component loses the value between renders.`], 'refs', 'react/createRef'),
    api('captureOwnerStack', 'React APIs', 'react', '19.1', 'Stable', 'Development-only: get the owner stack string for debugging.',
      `Returns the component stack of "who rendered whom" at the call site (development builds only; <code>null</code> in production). Useful in <code>onCaughtError</code> logging and custom error overlays.`,
      `<code>import { captureOwnerStack } from 'react'</code>`,
      [`Returns null in production.`, `Only meaningful while rendering or inside React error callbacks.`], 'suspense-errors', 'react/captureOwnerStack'),
    api('cacheSignal', 'React APIs', 'react', '19.2 (Server Components)', 'Canary-Experimental', 'Know when a cache() lifetime ends so you can abort work.',
      `Returns an <code>AbortSignal</code> tied to the <code>cache()</code> scope for the current render so abandoned renders can cancel their fetches. Hedge: RSC-only and newer; check docs before relying on it.`,
      `<code>const signal = cacheSignal()</code>`, [`Only for Server Components setups.`], 'server-components', 'react/cacheSignal'),
    api('version', 'React APIs', 'react', '0.x', 'Stable', 'The installed React version string.',
      `A string like <code>"19.1.0"</code>. Handy in bug reports and for feature detection of the runtime, not for logic.`,
      `<code>import { version } from 'react'</code>`, [`Different from the package.json range; this is what actually loaded.`], 'react-intro', 'react'),
    api('experimental_taintObjectReference', 'React APIs', 'react', 'Experimental', 'Canary-Experimental', 'Block an object from being passed to the client (Server Components).',
      `Marks an object so React throws if it is serialised to a Client Component. A last line of defence against leaking a whole user record. Companion: <code>experimental_taintUniqueValue(message, lifetime, value)</code> for secrets like tokens.`,
      `<code>experimental_taintObjectReference('Do not pass user to client', user)</code>`,
      [`Does not stop derived copies (a spread copy is untainted).`, `Experimental; not a substitute for a Data Access Layer.`], 'security', 'react/experimental_taintObjectReference'),
    api('experimental_taintUniqueValue', 'React APIs', 'react', 'Experimental', 'Canary-Experimental', 'Block a secret string/bigint from reaching the client.',
      `Tags a unique value (for example an API key read from env) so React errors if the same value is sent to a Client Component.`,
      `<code>experimental_taintUniqueValue(message, lifetimeObject, value)</code>`,
      [`Works on exact values only; transformed strings are not caught.`], 'security', 'react/experimental_taintUniqueValue'),
    api('createFactory', 'Removed in 19', 'react', 'removed 19.0', 'Removed', 'Removed. Use JSX or createElement.',
      `Helper that returned a function creating elements of a type. Removed in React 19.`, `Replace <code>createFactory('div')</code> with <code>createElement('div', ...)</code> or JSX.`,
      [`A codemod exists in react-codemod.`], 'react-19', 'react/createFactory'),
  ];

  const dom = [
    api('createPortal', 'react-dom', 'react-dom', '16.0', 'Stable', 'Render children into a different DOM node (modals, tooltips).',
      `Renders React children into another DOM container while keeping them in the same React tree for context and events (events bubble to React ancestors).`,
      `<code>createPortal(children, domNode, key?)</code>`,
      [`Target node must exist; use <code>document.body</code> or a ref'd container.`, `On the server there is no portal target; render conditionally after mount.`], 'components-props', 'react-dom/createPortal', `createPortal(<Modal />, document.body)`),
    api('flushSync', 'react-dom', 'react-dom', '16.0 (stable 18)', 'Stable', 'Force React to update the DOM synchronously.',
      `Runs the callback and flushes updates immediately. Rare cases: read the DOM right after a change (scroll to new item) or integrate with browser APIs.`,
      `<code>flushSync(() =&gt; setState(x))</code>`,
      [`Hurts performance and may force Suspense fallbacks.`, `Cannot be called inside render or effects of the same flush.`], 'performance', 'react-dom/flushSync'),
    api('preconnect', 'react-dom', 'react-dom', '19.0', 'Stable', 'Hint the browser to open a connection to a server early.',
      `Adds a <code>&lt;link rel="preconnect"&gt;</code>. Call during render or in an event handler.`,
      `<code>preconnect('https://api.example.com')</code>`, [`Only for origins you will definitely use soon.`], 'performance', 'react-dom/preconnect'),
    api('prefetchDNS', 'react-dom', 'react-dom', '19.0', 'Stable', 'Resolve a hostname\'s DNS early.',
      `Cheaper than preconnect: only DNS lookup. Useful for many third-party hosts.`, `<code>prefetchDNS('https://cdn.example.com')</code>`, [`Does not open TCP/TLS.`], 'performance', 'react-dom/prefetchDNS'),
    api('preinit', 'react-dom', 'react-dom', '19.0', 'Stable', 'Fetch and apply a stylesheet or script immediately.',
      `Downloads and evaluates/inserts a resource: <code>{ as: 'style' | 'script' }</code>.`,
      `<code>preinit('https://cdn.example.com/app.css', { as: 'style' })</code>`, [`De-duplicated by URL.`], 'performance', 'react-dom/preinit'),
    api('preinitModule', 'react-dom', 'react-dom', '19.0', 'Stable', 'Fetch and evaluate an ES module early.',
      `Like preinit for ES modules (<code>as: 'script'</code> optional).`, `<code>preinitModule('https://cdn.example.com/widget.mjs', { as: 'script' })</code>`, [`Only for modules you will use.`], 'performance', 'react-dom/preinitModule'),
    api('preload', 'react-dom', 'react-dom', '19.0', 'Stable', 'Download a resource (font, image, style, script) without applying it.',
      `Emits <code>&lt;link rel="preload"&gt;</code> with <code>as</code> such as 'font', 'image', 'style', 'script', 'fetch'.`,
      `<code>preload('/hero.webp', { as: 'image' })</code>`, [`Fonts need <code>crossOrigin</code>.`, `Mismatched <code>as</code> causes a double download.`], 'performance', 'react-dom/preload'),
    api('preloadModule', 'react-dom', 'react-dom', '19.0', 'Stable', 'Download an ES module without running it.',
      `<code>&lt;link rel="modulepreload"&gt;</code> equivalent.`, `<code>preloadModule('/chunk.js', { as: 'script' })</code>`, [`Does not execute the module.`], 'performance', 'react-dom/preloadModule'),
    api('requestFormReset', 'react-dom', 'react-dom', '19.0', 'Stable', 'Reset an uncontrolled form after an Action.',
      `React resets forms automatically after a function <code>action</code> succeeds. Call this to reset a form manually within a transition or Action.`,
      `<code>requestFormReset(formElement)</code>`, [`Must be called inside a transition/Action.`], 'forms', 'react-dom/requestFormReset'),
    api('unstable_batchedUpdates', 'react-dom', 'react-dom', 'legacy', 'Legacy', 'Old way to batch updates outside events.',
      `React 18 batches automatically everywhere; this export is retained only for compatibility.`, `<code>unstable_batchedUpdates(fn)</code>`, [`Not needed in React 18+.`], 'rendering', 'react-dom'),
    api('createRoot', 'react-dom/client', 'react-dom/client', '18.0', 'Stable', 'Create a root to render React into a DOM container (client-only apps).',
      `Entry point of a client rendered app. Returns an object with <code>render</code> and <code>unmount</code>. Replaces <code>ReactDOM.render</code>.`,
      `<code>const root = createRoot(container, options?)</code>`,
      [`Call once per container.`, `Options: <code>onCaughtError</code>, <code>onUncaughtError</code>, <code>onRecoverableError</code>, <code>identifierPrefix</code>.`], 'react-intro', 'react-dom/client/createRoot', `import { createRoot } from 'react-dom/client';
createRoot(document.getElementById('root')).render(<App />);`),
    api('hydrateRoot', 'react-dom/client', 'react-dom/client', '18.0', 'Stable', 'Attach React to server-rendered HTML.',
      `Reuses existing markup and adds event handlers. The first client render must match server HTML.`,
      `<code>const root = hydrateRoot(container, &lt;App /&gt;, options?)</code>`,
      [`Mismatches cause hydration errors (Date.now(), window checks, extensions modifying HTML).`, `Same options as createRoot plus <code>formState</code>.`], 'server-components', 'react-dom/client/hydrateRoot'),
    api('root.render', 'react-dom/client', 'react-dom/client', '18.0', 'Stable', 'Render or update the root element.',
      `Calling again with new JSX updates the tree. Does not accept a callback.`, `<code>root.render(&lt;App /&gt;)</code>`, [`Do not call render repeatedly in a loop to update; use state.`], 'react-intro', 'react-dom/client/createRoot'),
    api('root.unmount', 'react-dom/client', 'react-dom/client', '18.0', 'Stable', 'Destroy the tree and run all cleanups.',
      `Removes React from the container (for widgets embedded in other pages).`, `<code>root.unmount()</code>`, [`Cannot render into an unmounted root again.`, `Call outside of rendering.`], 'react-intro', 'react-dom/client/createRoot'),
    api('onCaughtError / onUncaughtError / onRecoverableError', 'react-dom/client', 'react-dom/client', '19.0', 'Stable', 'Root options to log errors in React 19.',
      `<code>onCaughtError(error, info)</code>: error caught by an Error Boundary. <code>onUncaughtError</code>: not caught, tree unmounted. <code>onRecoverableError</code>: React recovered itself (e.g. hydration mismatch fallback). <code>info.componentStack</code> available. React 19 logs each error once instead of re-throwing.`,
      `<code>createRoot(el, { onCaughtError, onUncaughtError, onRecoverableError })</code>`,
      [`Use them to send to a monitoring service.`, `Production errors have minified messages; map via source maps.`], 'suspense-errors', 'react-dom/client/createRoot'),
    api('renderToPipeableStream', 'react-dom/server', 'react-dom/server', '18.0', 'Stable', 'Stream HTML in Node.js with Suspense support.',
      `Returns <code>{ pipe, abort }</code>. Streams the shell first, then Suspense content as it resolves. Options: <code>bootstrapScripts</code>, <code>onShellReady</code>, <code>onAllReady</code>, <code>onShellError</code>, <code>onError</code>.`,
      `<code>const { pipe } = renderToPipeableStream(&lt;App /&gt;, { onShellReady() { pipe(res) } })</code>`,
      [`Use <code>onAllReady</code> for crawlers/static output.`, `Set status code in <code>onShellReady</code>/<code>onShellError</code>.`], 'server-components', 'react-dom/server/renderToPipeableStream'),
    api('renderToReadableStream', 'react-dom/server', 'react-dom/server', '18.0', 'Stable', 'Stream HTML on Web Streams runtimes (Deno, edge, Bun).',
      `Async function returning a <code>ReadableStream</code> with an <code>allReady</code> promise.`,
      `<code>const stream = await renderToReadableStream(&lt;App /&gt;, options)</code>`, [`Not for Node's classic streams; use renderToPipeableStream there.`], 'server-components', 'react-dom/server/renderToReadableStream'),
    api('renderToString', 'react-dom/server', 'react-dom/server', '0.x', 'Legacy', 'Render to an HTML string synchronously (no streaming).',
      `Does not wait for Suspense data; outputs fallbacks. Kept for compatibility. Prefer streaming APIs.`, `<code>const html = renderToString(&lt;App /&gt;)</code>`, [`Blocks the event loop; slow for big trees.`, `No Suspense waiting.`], 'server-components', 'react-dom/server/renderToString'),
    api('renderToStaticMarkup', 'react-dom/server', 'react-dom/server', '0.x', 'Stable', 'Render non-interactive HTML (emails, static pages).',
      `Same as renderToString without React-specific attributes; the result cannot be hydrated.`, `<code>renderToStaticMarkup(&lt;Email /&gt;)</code>`, [`Do not hydrate this output.`], 'server-components', 'react-dom/server/renderToStaticMarkup'),
    api('renderToStaticNodeStream / renderToNodeStream', 'react-dom/server', 'react-dom/server', 'removed 19 (renderToNodeStream)', 'Removed', 'Old Node stream APIs; renderToNodeStream removed in 19.',
      `<code>renderToNodeStream</code> was removed in React 19. <code>renderToStaticNodeStream</code> remains as a legacy API. Use <code>renderToPipeableStream</code> instead.`,
      `Replace with <code>renderToPipeableStream</code>.`, [`Neither supports Suspense streaming.`], 'server-components', 'react-dom/server'),
    api('resume / resumeToPipeableStream', 'react-dom/server', 'react-dom/server', '19.2', 'Stable', 'Continue a partially pre-rendered page (postponed state).',
      `Part of Partial Pre-rendering: prerender a static shell, save the <code>postponed</code> state, later <code>resume</code> the dynamic holes per request. Hedge: usually used via frameworks. <code>resume</code> is for Web Streams, <code>resumeToPipeableStream</code> for Node.`,
      `<code>resume(&lt;App /&gt;, postponedState, options)</code>`, [`Needs the same component tree as the prerender.`, `Framework-level feature in practice.`], 'frameworks', 'react-dom/server/resume'),
    api('prerender', 'react-dom/static', 'react-dom/static', '19.0', 'Stable', 'Generate static HTML for a tree, waiting for all data (Web Streams).',
      `Returns <code>{ prelude, postponed }</code> after all Suspense resolves. Built for static site generation.`, `<code>const { prelude } = await prerender(&lt;App /&gt;, options)</code>`, [`Does not stream partial output.`, `Use for build-time rendering.`], 'frameworks', 'react-dom/static/prerender'),
    api('prerenderToNodeStream', 'react-dom/static', 'react-dom/static', '19.0', 'Stable', 'Same as prerender for Node.js streams.',
      `Node version of prerender; returns <code>{ prelude, postponed }</code> where prelude is a Node Readable.`, `<code>const { prelude } = await prerenderToNodeStream(&lt;App /&gt;)</code>`, [`Pipe the prelude to a file or response.`], 'frameworks', 'react-dom/static/prerenderToNodeStream'),
    api('resumeAndPrerender / resumeAndPrerenderToNodeStream', 'react-dom/static', 'react-dom/static', '19.2', 'Stable', 'Prerender again from a saved postponed state.',
      `Completes a partial prerender into full static HTML. Mostly framework territory.`, `<code>resumeAndPrerender(&lt;App /&gt;, postponed)</code>`, [`Hedge: advanced; check docs for your version.`], 'frameworks', 'react-dom/static'),
    api('\'use client\'', 'Directives', 'directive', '19.0 (RSC stable)', 'Stable', 'Mark a module as the boundary where Client Components start.',
      `Put at the very top of a file. The file and everything it imports run on the client (and are SSR\'d). Props crossing from server must be serialisable.`,
      `<code>'use client'</code> as the first statement`, [`Applies to the whole module graph below it, not only one component.`, `Cannot receive functions from Server Components as props (except Server Functions).`, `Needed for hooks like useState/useEffect and event handlers.`], 'server-components', 'rsc/use-client'),
    api('\'use server\'', 'Directives', 'directive', '19.0', 'Stable', 'Mark Server Functions callable from the client.',
      `At the top of a file marks all exports; inside an async function marks that function. The client gets a reference that makes a network call. Not the same as server components (which need no directive).`,
      `<code>'use server'</code>`, [`Every Server Function is a public HTTP endpoint: validate input and check auth.`, `Arguments and returns must be serialisable.`, `Cannot define in a Client Component file inline.`], 'server-components', 'rsc/use-server'),
    api('\'use memo\' / \'use no memo\'', 'Directives', 'directive', 'Compiler 1.0', 'Stable', 'React Compiler opt-in / opt-out per function or file.',
      `With the compiler in <code>annotation</code> mode, <code>'use memo'</code> opts a function in; <code>'use no memo'</code> opts out of automatic memoisation.`, `<code>function Foo() { 'use no memo'; ... }</code>`, [`Opt out is a temporary escape hatch; fix the code if possible.`], 'performance', 'react-compiler/directives'),
    api('&lt;form&gt;', 'DOM components', 'react-dom', '19.0', 'Stable', 'action accepts a function; forms reset after success.',
      `<code>action={fn}</code> receives <code>FormData</code>; React runs it in a transition and resets uncontrolled fields. <code>formAction</code> on buttons overrides per button. Also accepts a URL string.`, `<code>&lt;form action={saveFn}&gt;</code>`, [`<code>e.preventDefault()</code> not needed with action.`, `Resets fields after success; keep values in state to avoid.`], 'forms', 'react-dom/components/form'),
    api('&lt;input&gt;', 'DOM components', 'react-dom', '0.x', 'Stable', 'Controlled with value + onChange; uncontrolled with defaultValue.',
      `Pass <code>value</code> and <code>onChange</code> for controlled input; <code>defaultValue</code> for uncontrolled. Checkbox/radio use <code>checked</code>/<code>defaultChecked</code>.`, `<code>&lt;input value={v} onChange={e =&gt; setV(e.target.value)} /&gt;</code>`, [`<code>value</code> without <code>onChange</code> makes it read-only (warning).`, `Never switch between <code>undefined</code> and a value.`, `<code>onChange</code> fires on every keystroke in React.`], 'forms', 'react-dom/components/input'),
    api('&lt;select&gt;', 'DOM components', 'react-dom', '0.x', 'Stable', 'value on select, not selected on option.',
      `Use <code>value</code>/<code>defaultValue</code> on the <code>&lt;select&gt;</code>. For <code>multiple</code> pass an array.`, `<code>&lt;select value={v} onChange=...&gt;</code>`, [`Do not use <code>selected</code> on <code>&lt;option&gt;</code>.`, `Multiple needs an array value.`], 'forms', 'react-dom/components/select'),
    api('&lt;textarea&gt;', 'DOM components', 'react-dom', '0.x', 'Stable', 'Use value, not children.',
      `Text lives in <code>value</code> / <code>defaultValue</code>, not between the tags.`, `<code>&lt;textarea value={t} onChange={...} /&gt;</code>`, [`Children are not supported.`], 'forms', 'react-dom/components/textarea'),
    api('&lt;progress&gt; / &lt;option&gt;', 'DOM components', 'react-dom', '0.x', 'Stable', 'Native elements with small React notes.',
      `<code>&lt;progress value max&gt;</code> is indeterminate when value is null. <code>&lt;option&gt;</code> children must be text.`, `<code>&lt;progress value={0.4} max={1} /&gt;</code>`, [`Option children cannot contain elements.`], 'forms', 'react-dom/components/progress'),
    api('&lt;title&gt;, &lt;meta&gt;, &lt;link&gt; (metadata)', 'DOM components', 'react-dom', '19.0', 'Stable', 'Render anywhere; React hoists them into &lt;head&gt;.',
      `React 19 hoists <code>&lt;title&gt;</code>, <code>&lt;meta&gt;</code> and <code>&lt;link&gt;</code> found in components into the document head and de-duplicates them. <code>&lt;link rel="stylesheet" precedence="default"&gt;</code> integrates with Suspense: stylesheets load before reveal, ordered by precedence.`,
      `<code>&lt;title&gt;{post.title}&lt;/title&gt;</code>`, [`Last rendered title wins.`, `Without <code>precedence</code> a stylesheet link stays where rendered.`, `Frameworks have their own metadata APIs that may supersede this.`], 'react-19', 'react-dom/components/title'),
    api('&lt;script&gt; and &lt;style&gt;', 'DOM components', 'react-dom', '19.0', 'Stable', 'async scripts are de-duplicated; style supports precedence.',
      `<code>&lt;script async src&gt;</code> renders once even if several components ask for it. <code>&lt;style href precedence&gt;</code> inserts inline CSS in order and de-duplicates by <code>href</code>.`, `<code>&lt;script async src="https://example.com/w.js" /&gt;</code>`, [`Sync scripts are not hoisted.`, `Scripts are not executed when rendered via <code>innerHTML</code> semantics.`], 'react-19', 'react-dom/components/script'),
    api('Custom elements (Web Components)', 'DOM components', 'react-dom', '19.0', 'Stable', 'Full support for custom elements in React 19.',
      `Props are set as properties when the element defines them, otherwise attributes; custom events via <code>on</code>-prefixed names. Previously needed refs and manual listeners.`, `<code>&lt;my-chart data={rows} onpoint-click={fn} /&gt;</code>`, [`Event naming rules depend on version; test.`], 'react-19', 'react-dom/components'),
    api('Removed: ReactDOM.render / hydrate / unmountComponentAtNode', 'Removed in 19', 'react-dom', 'removed 19.0', 'Removed', 'Use createRoot, hydrateRoot, root.unmount.',
      `The React 17 root APIs were removed in 19.`, `<code>ReactDOM.render(&lt;App /&gt;, el)</code> becomes <code>createRoot(el).render(&lt;App /&gt;)</code>`, [`React 18 prints a warning; 19 throws.`], 'react-19', 'react-dom/render'),
    api('Removed: findDOMNode', 'Removed in 19', 'react-dom', 'removed 19.0', 'Removed', 'Use a ref to the DOM node.',
      `Returned the DOM node of a class component. Attach a ref instead.`, `<code>const ref = useRef(); &lt;div ref={ref} /&gt;</code>`, [`Libraries relying on it break; update them.`], 'refs', 'react-dom/findDOMNode'),
    api('Removed: propTypes / defaultProps (functions) / string refs / legacy context', 'Removed in 19', 'react', 'removed 19.0', 'Removed', 'Use TypeScript, default parameters, callback refs, createContext.',
      `<code>propTypes</code> checks are silently ignored; <code>defaultProps</code> on function components is removed (still works on classes); string refs and <code>contextTypes</code> removed; module-pattern factory components removed.`,
      `<code>function Btn({ size = 'md' }) { ... }</code>`, [`Run the official codemods before upgrading.`], 'react-19', 'react-dom/test-utils'),
    api('Removed: react-dom/test-utils, react-test-renderer (deprecated)', 'Removed in 19', 'react-dom', 'removed 19.0 / deprecated', 'Removed', 'Use act from react and React Testing Library.',
      `<code>test-utils</code> removed except <code>act</code> (now exported from <code>react</code>). <code>react-test-renderer</code> is deprecated; use Testing Library.`, `<code>import { act } from 'react'</code>`, [`Snapshot tests of renderer output should move to DOM-based tests.`], 'testing', 'react/act'),
  ];

  const items = [...hooks, ...comps, ...apis, ...dom];

  BOOK.add({
    id: 'ref-hooks', part: 19, order: 1, icon: '📖', minutes: 30,
    title: 'Every React API',
    tagline: 'Every hook, component, function and directive, what it is for, with syntax and pitfalls.',
    summary: `React's public surface is small, but it is spread over several packages. This chapter explains how the surface is organised and then lists <b>every API</b> in the Catalog tab with purpose, syntax, example, pitfalls and status (Stable, Canary/Experimental, Legacy, Removed). Written for React 19; newer features are marked with the version where they arrived.`,
    analogy: `Think of a hardware shop. <code>react</code> is the aisle of tools every job needs; <code>react-dom</code> is the aisle for the browser; <code>react-dom/server</code> and <code>react-dom/static</code> are the workshop for making pages ahead of time. The catalog is the shop's index card.`,
    points: [
      `<code>react</code> has hooks, components and core APIs. It does not know about the DOM.`,
      `<code>react-dom</code> talks to the browser; <code>react-dom/client</code> starts your app; <code>react-dom/server</code> and <code>react-dom/static</code> create HTML on the server.`,
      `Hooks follow two rules: call them only at the top level, and only from components or custom hooks.`,
      `React 19 added <code>use</code>, <code>useActionState</code>, <code>useOptimistic</code>, <code>useFormStatus</code>, ref as a prop, and metadata tags.`,
      `Legacy does not mean broken: class components and <code>forwardRef</code> still work, but new code should not use them.`,
      `Experimental APIs (taint, ViewTransition) can change; do not build production code on them without checking.`,
    ],
    read: [
      { h: 'How the API surface is organised', p: `<table><tr><th>Entry point</th><th>What lives here</th></tr>
<tr><td><code>react</code></td><td>Hooks, <code>Suspense</code>, <code>memo</code>, <code>lazy</code>, <code>createContext</code>, <code>startTransition</code>, <code>use</code>, <code>cache</code>, <code>act</code>, JSX runtime (<code>react/jsx-runtime</code>)</td></tr>
<tr><td><code>react-dom</code></td><td><code>createPortal</code>, <code>flushSync</code>, resource hints (<code>preload</code>…), <code>useFormStatus</code>, <code>requestFormReset</code></td></tr>
<tr><td><code>react-dom/client</code></td><td><code>createRoot</code>, <code>hydrateRoot</code></td></tr>
<tr><td><code>react-dom/server</code></td><td>Streaming and string rendering on the server: <code>renderToPipeableStream</code>, <code>renderToReadableStream</code>, <code>renderToString</code>, <code>resume</code></td></tr>
<tr><td><code>react-dom/static</code></td><td><code>prerender</code>, <code>prerenderToNodeStream</code> for static HTML at build time</td></tr></table>
<p class="note">Why split? React itself is renderer-agnostic. React Native, <code>react-three-fiber</code> and others reuse <code>react</code> with a different renderer.</p>` },
      { h: 'Rules of Hooks', p: `<ol><li>Call hooks only at the <b>top level</b> of a component or custom hook: not in <code>if</code>, loops, nested functions, after an early <code>return</code>, or in <code>try/catch</code>.</li>
<li>Call hooks only from <b>React function components or custom hooks</b> (functions named <code>useSomething</code>), never from plain functions or classes.</li></ol>
<p>Why: React remembers state by the <b>order</b> of hook calls. If the order changes between renders, state gets attached to the wrong hook. The ESLint plugin <code>eslint-plugin-react-hooks</code> enforces <code>rules-of-hooks</code> and <code>exhaustive-deps</code>. The exception is <code>use</code>, which may be called conditionally.</p>` },
      { h: 'Hooks by job', p: `<ul><li><b>Remember:</b> <code>useState</code>, <code>useReducer</code>, <code>useRef</code></li><li><b>Share:</b> <code>useContext</code>, <code>use(Context)</code></li><li><b>Sync with the outside:</b> <code>useEffect</code>, <code>useLayoutEffect</code>, <code>useInsertionEffect</code>, <code>useSyncExternalStore</code>, <code>useEffectEvent</code></li><li><b>Optimise:</b> <code>useMemo</code>, <code>useCallback</code>, <code>useTransition</code>, <code>useDeferredValue</code></li><li><b>Forms and async:</b> <code>useActionState</code>, <code>useOptimistic</code>, <code>useFormStatus</code>, <code>use</code></li><li><b>Utility:</b> <code>useId</code>, <code>useDebugValue</code>, <code>useImperativeHandle</code></li></ul>` },
      { h: 'Directives', p: `Directives are string statements at the top of a file or function, handled by your bundler/framework, not by React at runtime.<ul><li><code>'use client'</code>: this file starts the client part of the module graph.</li><li><code>'use server'</code>: exported async functions are Server Functions callable from the client.</li><li><code>'use memo'</code> / <code>'use no memo'</code>: React Compiler per-function control.</li></ul><p>Frameworks add their own (for example Next.js <code>'use cache'</code>); those are not part of React.</p>` },
      { h: 'Release channels and status', p: `<ul><li><b>Stable</b>: semver, safe for production.</li><li><b>Canary</b>: what frameworks like Next.js use; features that are final but not released yet.</li><li><b>Experimental</b>: may change or vanish; names often start with <code>experimental_</code> or <code>unstable_</code>.</li><li><b>Legacy</b>: still works, kept for compatibility, with a better replacement.</li><li><b>Removed</b>: gone in React 19, with a codemod or replacement.</li></ul><p class="note">Feature status moves quickly. Always confirm on react.dev and the release blog for the version you install.</p>` },
      { h: 'What changed in 19 at a glance', p: `<table><tr><th>Before</th><th>React 19</th></tr><tr><td><code>forwardRef</code></td><td><code>ref</code> is a prop</td></tr><tr><td><code>&lt;Ctx.Provider&gt;</code></td><td><code>&lt;Ctx value&gt;</code></td></tr><tr><td><code>useFormState</code> (Canary)</td><td><code>useActionState</code></td></tr><tr><td><code>react-helmet</code> for titles</td><td>native <code>&lt;title&gt;</code>, <code>&lt;meta&gt;</code></td></tr><tr><td><code>ReactDOM.render</code></td><td><code>createRoot</code></td></tr><tr><td>manual loading/error state</td><td>Actions, <code>use</code>, Suspense</td></tr></table>` },
    ],
    terms: [
      ['Hook', 'A function starting with <code>use</code> that lets a component use React features such as state or effects.'],
      ['Renderer', 'The package that turns React elements into a target: <code>react-dom</code> for browsers, React Native for phones.'],
      ['Action', 'An async function passed to <code>&lt;form action&gt;</code> or run in a transition; React tracks its pending state.'],
      ['Server Function', 'A function marked <code>\'use server\'</code> that the client calls over the network as if it were local.'],
      ['Hydration', 'Attaching React event handlers to HTML that was already produced by the server.'],
      ['Canary channel', 'Release channel with features that are ready for frameworks but not yet in a stable number.'],
      ['Legacy API', 'An API that still works but has a recommended replacement.'],
      ['Strict Mode', 'A development wrapper that double-invokes code to expose impurity.'],
      ['Resource hint', 'A browser hint such as preload/preconnect that makes a later request faster.'],
      ['Portal', 'Renders children in another DOM location while keeping React tree behaviour.'],
      ['Tearing', 'When parts of the UI show different versions of external data in one render; <code>useSyncExternalStore</code> prevents it.'],
    ],
    links: [['React reference', 'https://react.dev/reference/react'], ['React DOM reference', 'https://react.dev/reference/react-dom'], ['Rules of React', 'https://react.dev/reference/rules'], ['React versions', 'https://react.dev/versions'], ['React 19 upgrade guide', 'https://react.dev/blog/2024/04/25/react-19-upgrade-guide']],
    playground: [
      { title: 'Hooks tour', desc: 'Five hooks in one small app: state, reducer, ref, memo and id.', try: ['Click Add and watch the console for render logs.', 'Type in the box; notice the expensive memo does not re-run.', 'Change the memo dependencies and see what happens.'],
        code: `const { useState, useReducer, useRef, useMemo, useId } = React;

function reducer(s, a) {
  if (a.type === 'add') return { n: s.n + a.by };
  if (a.type === 'reset') return { n: 0 };
  return s;
}

function App() {
  const [s, dispatch] = useReducer(reducer, { n: 0 });
  const [text, setText] = useState('');
  const box = useRef(null);
  const id = useId();
  const squares = useMemo(() => {
    console.log('memo ran for n =', s.n);
    return [1, 2, 3].map(k => k * s.n);
  }, [s.n]);
  console.log('render');
  return (
    <div style={{ fontFamily: 'sans-serif' }}>
      <button onClick={() => dispatch({ type: 'add', by: 2 })}>Add 2</button>{' '}
      <button onClick={() => dispatch({ type: 'reset' })}>Reset</button>
      <p>n = {s.n}, multiples = {squares.join(', ')}</p>
      <label htmlFor={id}>Type here: </label>
      <input id={id} ref={box} value={text} onChange={e => setText(e.target.value)} />
      <button onClick={() => box.current.focus()}>Focus</button>
    </div>
  );
}` },
      { title: 'useTransition and useDeferredValue', desc: 'Keep typing smooth while a slow list renders.', try: ['Type quickly in the box; the input stays responsive.', 'Remove useDeferredValue (use query directly) and feel the lag.'],
        code: `const { useState, useDeferredValue, memo } = React;

const Slow = memo(function Slow({ q }) {
  const items = [];
  for (let i = 0; i < 400; i++) {
    const t = performance.now();
    while (performance.now() - t < 0.5) {}
    items.push(<li key={i}>{q} #{i}</li>);
  }
  return <ul style={{ height: 120, overflow: 'auto' }}>{items}</ul>;
});

function App() {
  const [q, setQ] = useState('');
  const deferred = useDeferredValue(q);
  return (
    <div style={{ fontFamily: 'sans-serif' }}>
      <input value={q} onChange={e => setQ(e.target.value)} placeholder="type" />
      <p>{q !== deferred ? 'Updating list…' : 'List is current'}</p>
      <Slow q={deferred} />
    </div>
  );
}` },
      { title: 'useSyncExternalStore and useImperativeHandle', desc: 'A tiny external store, plus a child that exposes only focus().', try: ['Click the button to change the store from outside React.', 'Add another method to the handle, like clear().'],
        code: `const { useSyncExternalStore, useImperativeHandle, useRef, forwardRef } = React;

let count = 0;
const listeners = new Set();
const store = {
  subscribe(cb) { listeners.add(cb); return () => listeners.delete(cb); },
  get: () => count,
  inc() { count++; listeners.forEach(l => l()); },
};

const Field = forwardRef(function Field(props, ref) {
  const inner = useRef(null);
  useImperativeHandle(ref, () => ({ focus: () => inner.current.focus() }), []);
  return <input ref={inner} placeholder="child input" />;
});

function App() {
  const n = useSyncExternalStore(store.subscribe, store.get);
  const field = useRef(null);
  return (
    <div style={{ fontFamily: 'sans-serif' }}>
      <p>Store value: {n}</p>
      <button onClick={store.inc}>Increment store</button>
      <hr />
      <Field ref={field} />
      <button onClick={() => field.current.focus()}>Focus child</button>
    </div>
  );
}` },
    ],
    quiz: [
      { q: 'Which package do you import createRoot from?', a: ['react', 'react-dom/client', 'react-dom/server', 'react-dom/static'], c: 1, why: '<code>createRoot</code> and <code>hydrateRoot</code> live in <code>react-dom/client</code>.' },
      { q: 'Why can hooks not be called inside an if statement?', a: ['It is slower', 'React tracks hooks by call order, which must be the same every render', 'Hooks are async', 'Linters forbid it only'], c: 1, why: 'State is matched to hooks by position in the call order.' },
      { q: 'Which API can be called conditionally?', a: ['useState', 'useEffect', 'use', 'useMemo'], c: 2, why: '<code>use</code> can be called inside conditions and loops, unlike other hooks.' },
      { q: 'In React 19 what replaces forwardRef for most cases?', a: ['createRef', 'ref as a normal prop', 'useImperativeHandle only', 'findDOMNode'], c: 1, why: 'Function components receive <code>ref</code> as a prop in 19.' },
      { q: 'Which is a Legacy API with a better replacement?', a: ['renderToPipeableStream', 'renderToString', 'createRoot', 'prerender'], c: 1, why: '<code>renderToString</code> does not stream or wait for Suspense; use the streaming APIs.' },
      { q: 'Where does useFormStatus come from?', a: ['react', 'react-dom', 'react-dom/server', 'react-router'], c: 1, why: 'It is exported by <code>react-dom</code> and must be used in a child of the form.' },
      { q: 'What does cache() do?', a: ['Caches data in the browser', 'Memoises a function per server request in Server Components', 'Saves to localStorage', 'Replaces useMemo'], c: 1, why: 'It is for Server Components request-scoped memoisation.' },
    ],
    catalog: {
      intro: `Search or filter every public React API. Tap an item to see purpose, syntax, pitfalls and a link to the official page. <b>Status</b> tells you how safe it is to use.`,
      groupBy: 'cat', filters: ['cat', 'status', 'pkg'], filterLabels: { cat: 'Group', status: 'Status', pkg: 'Package' },
      fields: [['purpose', 'What it is for'], ['syntax', 'Syntax'], ['since', 'Since'], ['pitfalls', 'Pitfalls']],
      note: `Versions and status are given to the best of our knowledge for React 19.x and may change. Confirm on <a href="https://react.dev/reference/react" target="_blank" rel="noopener">react.dev</a>. Some link slugs may move.`,
      items,
    },
    related: ['react-19', 'ref-errors', 'ref-ecosystem'],
  });

  // ---------------------------------------------------------------- ecosystem
  // row: [name, cat, type, status, short, purpose, useWhen, alternatives, size, link]
  const lib = r => { const o = { name: r[0], cat: r[1], type: r[2], status: r[3], short: r[4], purpose: r[5], useWhen: r[6], alternatives: r[7], link: r[9] }; if (r[8]) o.size = r[8]; return o; };
  const L = [
    // Build tools
    ['Vite', 'Build tools', 'Tool', 'Active', 'Fast dev server and bundler; the default for new React SPAs.', 'Serves source as native ES modules in dev with instant hot reload and builds for production with Rollup (Rolldown in newer versions).', 'Starting a client-side React app or a library, with TypeScript, CSS modules and env handling out of the box.', 'Rsbuild, Parcel, webpack, a framework', '', 'https://vite.dev'],
    ['webpack', 'Build tools', 'Tool', 'Active', 'The long-standing configurable bundler.', 'Bundles JS, CSS and assets with loaders and plugins; huge plugin ecosystem and module federation.', 'You maintain an existing webpack app or need module federation or very custom pipelines.', 'Rspack, Vite, Parcel', '', 'https://webpack.js.org'],
    ['Rspack', 'Build tools', 'Tool', 'Active', 'Rust-based, webpack-compatible bundler.', 'Drop-in-ish replacement for webpack with much faster builds, supports most loaders and plugins.', 'You have a large webpack project and want faster builds without rewriting config.', 'webpack, Rsbuild, Vite', '', 'https://rspack.dev'],
    ['Rsbuild', 'Build tools', 'Tool', 'Active', 'Rspack-based build tool with sensible defaults.', 'Zero-config-ish app builder on top of Rspack with React presets.', 'You want Vite-like simplicity but webpack-compatible internals.', 'Vite, Parcel', '', 'https://rsbuild.dev'],
    ['Parcel', 'Build tools', 'Tool', 'Active', 'Zero-config bundler.', 'Detects what you import and configures itself; includes React Fast Refresh.', 'Small projects where you want no config file.', 'Vite, esbuild', '', 'https://parceljs.org'],
    ['esbuild', 'Build tools', 'Tool', 'Active', 'Extremely fast JS/TS bundler written in Go.', 'Used inside many tools (Vite dev, tsup). Bundles and minifies; no type checking, limited plugin API.', 'Scripts, libraries or custom tooling where speed matters.', 'SWC, Rollup, tsup', '', 'https://esbuild.github.io'],
    ['SWC', 'Build tools', 'Tool', 'Active', 'Rust-based compiler for TS/JSX.', 'Transpiles TypeScript and JSX much faster than Babel; used by Next.js and Vite plugin-react-swc.', 'You want fast transforms and do not need Babel-only plugins.', 'Babel, esbuild', '', 'https://swc.rs'],
    ['Babel', 'Build tools', 'Tool', 'Active', 'JavaScript compiler with a rich plugin system.', 'Transforms JSX, TypeScript and new syntax; hosts the React Compiler plugin.', 'You need plugins such as babel-plugin-react-compiler or custom transforms.', 'SWC, esbuild', '', 'https://babeljs.io'],
    ['Turbopack', 'Build tools', 'Tool', 'Active', 'Rust bundler integrated into Next.js.', 'Next.js default dev bundler in recent versions; incremental builds. Not a general standalone tool.', 'You use Next.js and want faster dev refresh.', 'webpack (in Next.js)', '', 'https://nextjs.org/docs/app/api-reference/turbopack'],
    ['Create React App', 'Build tools', 'Tool', 'Deprecated', 'The old official starter; deprecated in 2025.', 'Wrapper around webpack and Jest. The React team deprecated it and recommends a framework or Vite.', 'Do not start new projects with it; plan migration for existing ones.', 'Vite, Next.js, React Router framework mode', '', 'https://react.dev/blog/2025/02/14/sunsetting-create-react-app'],
    ['Rollup', 'Build tools', 'Tool', 'Active', 'Bundler favoured for libraries.', 'Produces clean ES module bundles with tree shaking; Vite uses it for production builds (hedge: moving to Rolldown).', 'Publishing a React component library.', 'tsup, Vite library mode, esbuild', '', 'https://rollupjs.org'],
    ['tsup', 'Build tools', 'Tool', 'Maintenance', 'Zero-config TypeScript library bundler on esbuild.', 'Builds ESM/CJS bundles and type declarations for packages. Check activity before adopting; tsdown is a newer alternative.', 'Small TypeScript library builds.', 'tsdown, Vite library mode, unbuild', '', 'https://tsup.egoist.dev'],
    ['Nx', 'Build tools', 'Tool', 'Active', 'Monorepo build system with generators.', 'Task caching, dependency graph and code generators for multi-package repos.', 'Several apps and libraries in one repository.', 'Turborepo, pnpm workspaces', '', 'https://nx.dev'],
    ['Turborepo', 'Build tools', 'Tool', 'Active', 'Task runner and cache for JS monorepos.', 'Runs package scripts in dependency order with local/remote caching.', 'You use pnpm/npm workspaces and want fast CI.', 'Nx, Lerna', '', 'https://turbo.build/repo'],
    ['pnpm', 'Build tools', 'Tool', 'Active', 'Fast, disk-efficient package manager.', 'Content-addressed store and strict node_modules; good workspaces support.', 'Monorepos or anyone tired of slow installs.', 'npm, Yarn, Bun', '', 'https://pnpm.io'],
    // Frameworks
    ['Next.js', 'Frameworks', 'Framework', 'Active', 'Full-stack React framework with App Router and Server Components.', 'File-based routing, SSR/SSG/ISR, Server Components, Server Actions, image and font optimisation, API routes.', 'SEO-heavy sites, dashboards needing server rendering, or one repo for UI and backend.', 'React Router framework mode, TanStack Start, Remix, Astro', '', 'https://nextjs.org'],
    ['React Router (framework mode)', 'Frameworks', 'Framework', 'Active', 'React Router v7 can act as a full framework (the successor to Remix v2).', 'Loaders, actions, SSR and type-safe routes using Vite.', 'You like route-centred data loading and web-standard Request/Response.', 'Next.js, TanStack Start', '', 'https://reactrouter.com'],
    ['Remix', 'Frameworks', 'Framework', 'Maintenance', 'Remix v2 merged into React Router v7; Remix is being reimagined separately (hedge).', 'Existing Remix v2 apps continue; new work is steered to React Router v7.', 'You are on Remix v2 and plan the migration to React Router v7.', 'React Router v7, Next.js', '', 'https://remix.run'],
    ['TanStack Start', 'Frameworks', 'Framework', 'Active', 'Full-stack framework built on TanStack Router.', 'Type-safe routing, server functions and SSR (hedge: young project, check release status).', 'You love TanStack Router/Query and want end-to-end types.', 'Next.js, React Router', '', 'https://tanstack.com/start'],
    ['Astro', 'Frameworks', 'Framework', 'Active', 'Content-first framework using islands of React.', 'Ships zero JS by default; hydrate React islands only where needed.', 'Marketing sites, blogs and docs with a few interactive widgets.', 'Next.js, Docusaurus', '', 'https://astro.build'],
    ['Gatsby', 'Frameworks', 'Framework', 'Maintenance', 'Static site generator with a GraphQL data layer; slowed down since 2023.', 'Builds static sites from CMS/markdown sources. Little new development.', 'Maintaining existing Gatsby sites.', 'Astro, Next.js', '', 'https://www.gatsbyjs.com'],
    ['Docusaurus', 'Frameworks', 'Framework', 'Active', 'React-based documentation site generator.', 'MDX docs, versioning, search and i18n out of the box.', 'Documentation and developer portals.', 'Astro Starlight, Nextra', '', 'https://docusaurus.io'],
    ['Expo', 'Frameworks', 'Framework', 'Active', 'The standard framework and toolchain for React Native.', 'Managed builds, Expo Router, OTA updates and a large module library.', 'Building iOS/Android apps with React.', 'React Native CLI', '', 'https://expo.dev'],
    ['Waku', 'Frameworks', 'Framework', 'Active', 'Minimal React framework focused on Server Components.', 'Lightweight RSC-first framework by the Jotai/Zustand maintainers (hedge: pre-1.0).', 'Learning or building small RSC apps without a large framework.', 'Next.js, Astro', '', 'https://waku.gg'],
    ['Preact', 'Frameworks', 'Library', 'Active', '3 KB React-compatible alternative.', 'Same API via preact/compat, much smaller runtime; not every library works.', 'Size-critical widgets and embeds.', 'React', '~4 KB', 'https://preactjs.com'],
    // Routing
    ['React Router', 'Routing', 'Library', 'Active', 'The most widely used router (v7).', 'Nested routes, loaders/actions in data mode, plus framework mode with SSR.', 'Any SPA needing client-side navigation.', 'TanStack Router, Wouter', '', 'https://reactrouter.com'],
    ['TanStack Router', 'Routing', 'Library', 'Active', 'Fully type-safe router with search-param state.', 'Typed links, params and search params, built-in data loading and caching.', 'TypeScript-heavy apps wanting compile-time route safety.', 'React Router', '', 'https://tanstack.com/router'],
    ['Wouter', 'Routing', 'Library', 'Active', 'Tiny hook-based router.', 'Minimal API for simple apps (about 2 KB).', 'Small apps or widgets.', 'React Router', '~2 KB', 'https://github.com/molefrog/wouter'],
    ['Reach Router', 'Routing', 'Library', 'Deprecated', 'Merged into React Router v6.', 'No longer developed.', 'Migrate to React Router.', 'React Router', '', 'https://reach.tech/router'],
    ['nuqs', 'Routing', 'Library', 'Active', 'Type-safe URL query-string state.', 'useState-like hooks that sync to the URL search params across frameworks.', 'Filters, tabs and pagination that should be shareable via URL.', 'TanStack Router search params, manual URLSearchParams', '', 'https://nuqs.47ng.com'],
    // Server state
    ['TanStack Query', 'Server state & data', 'Library', 'Active', 'Fetching, caching and syncing server data (v5).', 'Queries, mutations, background refetch, retries, pagination, optimistic updates, devtools.', 'Almost any app that reads from an API.', 'SWR, RTK Query, Apollo (GraphQL)', '~13 KB', 'https://tanstack.com/query'],
    ['SWR', 'Server state & data', 'Library', 'Active', 'Stale-while-revalidate data fetching hooks.', 'Small API: useSWR(key, fetcher) with cache, revalidate on focus and mutation helpers.', 'Simple read-mostly data needs, especially with Next.js.', 'TanStack Query', '~4 KB', 'https://swr.vercel.app'],
    ['RTK Query', 'Server state & data', 'Library', 'Active', 'Data fetching built into Redux Toolkit.', 'Defines endpoints once and generates hooks and cache invalidation.', 'You already use Redux Toolkit.', 'TanStack Query', '', 'https://redux-toolkit.js.org/rtk-query/overview'],
    ['Axios', 'Server state & data', 'Library', 'Active', 'Promise-based HTTP client.', 'Interceptors, automatic JSON, cancellation, upload progress.', 'You want interceptors and a richer API than fetch.', 'fetch, ky, ofetch', '~13 KB', 'https://axios-http.com'],
    ['ky', 'Server state & data', 'Library', 'Active', 'Tiny fetch wrapper.', 'Adds retries, hooks, JSON helpers on top of fetch.', 'Want fetch ergonomics without Axios weight.', 'Axios, ofetch', '~4 KB', 'https://github.com/sindresorhus/ky'],
    ['tRPC', 'Server state & data', 'Framework', 'Active', 'End-to-end typed APIs without code generation.', 'Share TypeScript types between server and React client; integrates with TanStack Query.', 'Full-stack TypeScript monorepos.', 'GraphQL, OpenAPI codegen', '', 'https://trpc.io'],
    ['Orval', 'Server state & data', 'Tool', 'Active', 'Generate typed clients and hooks from OpenAPI.', 'Creates TanStack Query hooks and types from a Swagger/OpenAPI spec.', 'Your backend publishes OpenAPI.', 'openapi-typescript, Kubb', '', 'https://orval.dev'],
    ['openapi-typescript', 'Server state & data', 'Tool', 'Active', 'Generate TypeScript types from OpenAPI.', 'Pairs with openapi-fetch for a tiny typed client.', 'You want types only, no heavy codegen.', 'Orval', '', 'https://openapi-ts.dev'],
    // GraphQL
    ['Apollo Client', 'GraphQL', 'Library', 'Active', 'Feature-rich GraphQL client with normalised cache.', 'Queries, mutations, subscriptions, cache policies and devtools.', 'GraphQL APIs needing a normalised cache.', 'urql, Relay', '~30 KB', 'https://www.apollographql.com/docs/react'],
    ['urql', 'GraphQL', 'Library', 'Active', 'Lightweight, extensible GraphQL client.', 'Document cache by default, normalised cache optional.', 'Simpler GraphQL apps.', 'Apollo Client', '', 'https://commerce.nearform.com/open-source/urql'],
    ['Relay', 'GraphQL', 'Framework', 'Active', 'Facebook-style GraphQL client with compiler.', 'Colocated fragments, strict conventions and Suspense integration.', 'Very large GraphQL apps with a Relay-compliant server.', 'Apollo Client', '', 'https://relay.dev'],
    ['GraphQL Code Generator', 'GraphQL', 'Tool', 'Active', 'Generate types and hooks from schema and documents.', 'Plugins for typed operations, hooks and resolvers.', 'Typed GraphQL in React.', 'gql.tada', '', 'https://the-guild.dev/graphql/codegen'],
    ['graphql-request', 'GraphQL', 'Library', 'Active', 'Minimal GraphQL fetch client.', 'Tiny client; combine with TanStack Query.', 'No need for a normalised cache.', 'Apollo, urql', '', 'https://github.com/graffle-js/graffle'],
    // Client state
    ['Redux Toolkit', 'Client state', 'Library', 'Active', 'Official, opinionated Redux (v2).', 'createSlice, configureStore, Immer-based reducers, RTK Query, strong devtools.', 'Large apps with complex shared state and teams that want conventions.', 'Zustand, Jotai, MobX', '~11 KB + react-redux', 'https://redux-toolkit.js.org'],
    ['Redux (core)', 'Client state', 'Library', 'Maintenance', 'The original predictable state container.', 'Core store; new code should use Redux Toolkit.', 'Only as the engine under RTK.', 'Redux Toolkit', '', 'https://redux.js.org'],
    ['Zustand', 'Client state', 'Library', 'Active', 'Small hook-based store (v5).', 'create() a store and select slices with a hook; no provider; middleware for persist and devtools.', 'Shared client state without ceremony.', 'Jotai, Redux Toolkit', '~1 KB', 'https://zustand.docs.pmnd.rs'],
    ['Jotai', 'Client state', 'Library', 'Active', 'Atomic state with derived atoms.', 'Bottom-up atoms; fine-grained re-renders; works with Suspense.', 'Many small independent pieces of state.', 'Zustand, Recoil (archived)', '~3 KB', 'https://jotai.org'],
    ['Recoil', 'Client state', 'Library', 'Deprecated', 'Facebook\'s atom library; repository archived.', 'No longer maintained and not tested with newer React versions.', 'Migrate to Jotai.', 'Jotai, Zustand', '', 'https://recoiljs.org'],
    ['Valtio', 'Client state', 'Library', 'Active', 'Proxy-based mutable-style state.', 'Mutate a proxy object; components re-render on used properties.', 'You like mutable syntax.', 'Zustand, MobX', '~3 KB', 'https://valtio.dev'],
    ['MobX', 'Client state', 'Library', 'Active', 'Observable state with automatic tracking.', 'Classes or objects made observable; observer components re-render on change.', 'OOP style or complex derived state.', 'Valtio, Redux Toolkit', '~16 KB', 'https://mobx.js.org'],
    ['XState', 'Client state', 'Library', 'Active', 'State machines and statecharts (v5).', 'Model flows explicitly with states, events and actors; @xstate/react hooks.', 'Wizards, auth flows and anything with strict states.', 'useReducer, Zustand', '', 'https://stately.ai/docs'],
    ['Immer', 'Client state', 'Library', 'Active', 'Write immutable updates with mutable syntax.', 'produce(state, draft =&gt; ...) returns a new immutable object; used inside RTK.', 'Deeply nested updates.', 'spread syntax, structuredClone', '~5 KB', 'https://immerjs.github.io/immer'],
    ['Nano Stores', 'Client state', 'Library', 'Active', 'Tiny framework-agnostic stores.', 'Atoms and maps with tiny size, React binding available.', 'Sharing state between islands (Astro).', 'Zustand', '<1 KB', 'https://github.com/nanostores/nanostores'],
    ['Legend State', 'Client state', 'Library', 'Active', 'Fast observable state with persistence.', 'Fine-grained reactivity (v3 reached stable in 2025, hedge).', 'Performance-sensitive state.', 'Jotai, MobX', '', 'https://legendapp.com/open-source/state'],
    ['Reselect', 'Client state', 'Library', 'Active', 'Memoised selectors.', 'createSelector for derived data from Redux or any state.', 'Redux apps with expensive derived data.', 'useMemo', '', 'https://github.com/reduxjs/reselect'],
    // Forms
    ['React Hook Form', 'Forms', 'Library', 'Active', 'Performant uncontrolled forms (v7).', 'register/Controller, minimal re-renders, resolvers for Zod/Yup, field arrays.', 'Most forms, especially large ones.', 'TanStack Form, Formik, Conform', '~9 KB', 'https://react-hook-form.com'],
    ['TanStack Form', 'Forms', 'Library', 'Active', 'Type-safe headless form state.', 'Fine-grained reactivity, async validation, framework-agnostic.', 'You want strict typing and control.', 'React Hook Form', '', 'https://tanstack.com/form'],
    ['Formik', 'Forms', 'Library', 'Maintenance', 'Older popular form library.', 'Controlled form state with Yup integration; slow release cadence, more re-renders.', 'Maintaining existing Formik forms.', 'React Hook Form', '~13 KB', 'https://formik.org'],
    ['React Final Form', 'Forms', 'Library', 'Maintenance', 'Subscription-based forms.', 'Field-level subscriptions; low activity.', 'Existing code only.', 'React Hook Form', '', 'https://final-form.org/react'],
    ['Conform', 'Forms', 'Library', 'Active', 'Progressive-enhancement forms for server actions.', 'Works with native FormData, Zod, Remix/React Router and Next.js server actions.', 'Server-first form flows that work without JS.', 'React Hook Form', '', 'https://conform.guide'],
    // Validation
    ['Zod', 'Validation', 'Library', 'Active', 'TypeScript-first schema validation.', 'Define a schema once, parse data and infer the type (v4 is current, hedge).', 'Validate forms, API responses and env vars.', 'Valibot, ArkType, Yup', '~13 KB (v3)', 'https://zod.dev'],
    ['Valibot', 'Validation', 'Library', 'Active', 'Modular, tree-shakable schema validation.', 'Very small bundles because of function-per-rule design.', 'Bundle-size sensitive apps.', 'Zod', '~1 KB+', 'https://valibot.dev'],
    ['ArkType', 'Validation', 'Library', 'Active', 'Validation with TypeScript-like syntax.', 'Write schemas that look like TS types; fast runtime.', 'You like type-syntax schemas.', 'Zod', '', 'https://arktype.io'],
    ['Yup', 'Validation', 'Library', 'Maintenance', 'Older schema validation.', 'Popular with Formik; weaker type inference than Zod.', 'Existing code.', 'Zod', '~12 KB', 'https://github.com/jquense/yup'],
    ['Ajv', 'Validation', 'Library', 'Active', 'JSON Schema validator.', 'Fast, standards-based validation of JSON Schema documents.', 'You already have JSON Schema or OpenAPI.', 'Zod', '', 'https://ajv.js.org'],
    // UI kits
    ['MUI (Material UI)', 'UI kits', 'Library', 'Active', 'Material Design components for React.', 'Large set of styled components, theming, plus MUI X advanced grids and pickers.', 'Admin tools and dashboards needing many ready components.', 'Ant Design, Mantine, Chakra UI', '', 'https://mui.com'],
    ['Ant Design', 'UI kits', 'Library', 'Active', 'Enterprise UI kit.', 'Rich tables, forms, date pickers and i18n; popular for admin apps.', 'Data-heavy enterprise back offices.', 'MUI, Mantine', '', 'https://ant.design'],
    ['Chakra UI', 'UI kits', 'Library', 'Active', 'Accessible component library (v3 built on Ark UI).', 'Style props, theming and good accessibility defaults.', 'Fast product UI with a clean API.', 'Mantine, MUI', '', 'https://chakra-ui.com'],
    ['Mantine', 'UI kits', 'Library', 'Active', 'Full-featured components and hooks.', 'Components, forms, notifications, dates and 50+ hooks; CSS-modules based.', 'Complete kit with good DX.', 'Chakra, MUI', '', 'https://mantine.dev'],
    ['shadcn/ui', 'UI kits', 'Library', 'Active', 'Copy-paste components built on Radix and Tailwind.', 'A CLI adds component source into your repo, so you own the code.', 'You want customisable components without a dependency lock-in.', 'Mantine, Park UI', '', 'https://ui.shadcn.com'],
    ['React Bootstrap', 'UI kits', 'Library', 'Active', 'Bootstrap components as React.', 'Bootstrap 5 styling without jQuery.', 'Teams already using Bootstrap.', 'Reactstrap', '', 'https://react-bootstrap.github.io'],
    ['Fluent UI React', 'UI kits', 'Library', 'Active', 'Microsoft\'s design system (v9).', 'Components matching Microsoft 365 and Azure apps, accessible, themeable.', 'Apps embedded in Microsoft 365, Teams or Azure portals.', 'MUI', '', 'https://react.fluentui.dev'],
    ['Carbon', 'UI kits', 'Library', 'Active', 'Open source design system for enterprise products.', 'Accessible components and data viz.', 'Enterprise portals.', 'Ant Design', '', 'https://carbondesignsystem.com'],
    ['HeroUI (formerly NextUI)', 'UI kits', 'Library', 'Active', 'Tailwind-based component library.', 'Built on React Aria; renamed from NextUI in 2025.', 'Tailwind projects wanting polished defaults.', 'shadcn/ui', '', 'https://www.heroui.com'],
    ['PrimeReact', 'UI kits', 'Library', 'Active', '90+ components with themes.', 'DataTable, charts and forms for business apps.', 'Business UIs.', 'Ant Design', '', 'https://primereact.org'],
    ['Semantic UI React', 'UI kits', 'Library', 'Maintenance', 'React bindings for Semantic UI.', 'Low activity.', 'Existing apps.', 'Fomantic, Mantine', '', 'https://react.semantic-ui.com'],
    // Headless
    ['Radix UI', 'Headless UI', 'Library', 'Active', 'Unstyled accessible primitives.', 'Dialog, Popover, Dropdown, Tabs etc. with correct keyboard and ARIA behaviour.', 'Building your own design system.', 'React Aria, Base UI, Ark UI', '', 'https://www.radix-ui.com'],
    ['React Aria', 'Headless UI', 'Library', 'Active', 'Adobe\'s accessibility hooks and components.', 'Behaviour hooks plus React Aria Components; excellent i18n and a11y.', 'Highest accessibility standards.', 'Radix UI', '', 'https://react-spectrum.adobe.com/react-aria'],
    ['Headless UI', 'Headless UI', 'Library', 'Active', 'Tailwind Labs\' unstyled components.', 'Menu, Listbox, Dialog and more for Tailwind.', 'Tailwind projects with few components.', 'Radix UI', '', 'https://headlessui.com'],
    ['Base UI', 'Headless UI', 'Library', 'Active', 'Unstyled components from the MUI and Radix authors.', 'Newer headless library (hedge: check version stability).', 'Headless needs with MUI team backing.', 'Radix UI', '', 'https://base-ui.com'],
    ['Ark UI', 'Headless UI', 'Library', 'Active', 'Headless components from state machines.', 'Framework-agnostic primitives (Zag.js).', 'Design systems targeting several frameworks.', 'Radix UI', '', 'https://ark-ui.com'],
    ['Floating UI', 'Headless UI', 'Library', 'Active', 'Positioning for tooltips and popovers.', 'Computes placement, flip, shift and arrows; @floating-ui/react adds interactions.', 'Custom tooltips and dropdowns.', 'Popper (legacy)', '', 'https://floating-ui.com'],
    ['Downshift', 'Headless UI', 'Library', 'Active', 'Hooks for comboboxes and selects.', 'useCombobox, useSelect with accessibility.', 'Autocomplete and dropdowns.', 'React Aria', '', 'https://www.downshift-js.com'],
    ['cmdk', 'Headless UI', 'Library', 'Active', 'Command palette component.', 'Fast, composable command menu.', 'Cmd+K palettes.', 'kbar', '', 'https://github.com/pacocoursey/cmdk'],
    ['Sonner', 'Headless UI', 'Library', 'Active', 'Toast notifications.', 'Opinionated, good looking toasts with a tiny API.', 'Simple toast needs.', 'react-hot-toast, react-toastify', '', 'https://sonner.emilkowal.ski'],
    ['react-hot-toast', 'Headless UI', 'Library', 'Active', 'Lightweight toasts.', 'Headless-friendly notification API.', 'Simple notifications.', 'Sonner', '~5 KB', 'https://react-hot-toast.com'],
    ['Vaul', 'Headless UI', 'Library', 'Active', 'Drawer / bottom-sheet component.', 'Mobile-style drawers built on Radix Dialog.', 'Bottom sheets.', 'Radix Dialog', '', 'https://vaul.emilkowal.ski'],
    // Styling
    ['Tailwind CSS', 'Styling', 'Framework', 'Active', 'Utility-first CSS framework (v4).', 'Compose styles with utility classes; JIT builds only used CSS; v4 uses a CSS-first config.', 'Fast UI development with design tokens.', 'CSS Modules, UnoCSS, Panda CSS', '', 'https://tailwindcss.com'],
    ['CSS Modules', 'Styling', 'Tool', 'Active', 'Locally scoped CSS files.', 'Import class names from a .module.css; supported by Vite and Next.js.', 'Plain CSS with scoping.', 'Tailwind, vanilla-extract', '', 'https://github.com/css-modules/css-modules'],
    ['styled-components', 'Styling', 'Library', 'Maintenance', 'CSS-in-JS with template literals; announced maintenance mode in 2025.', 'Runtime CSS-in-JS; has friction with Server Components.', 'Existing apps only.', 'CSS Modules, Tailwind, Emotion', '~12 KB', 'https://styled-components.com'],
    ['Emotion', 'Styling', 'Library', 'Active', 'Runtime CSS-in-JS used by MUI.', 'css prop and styled API; runtime cost and RSC limits.', 'You use MUI.', 'vanilla-extract', '~8 KB', 'https://emotion.sh'],
    ['vanilla-extract', 'Styling', 'Library', 'Active', 'Zero-runtime, type-safe CSS in TypeScript.', 'Write styles in .css.ts files, compiled to static CSS.', 'Type-safe zero-runtime styling.', 'Panda CSS, StyleX', '', 'https://vanilla-extract.style'],
    ['Panda CSS', 'Styling', 'Library', 'Active', 'Build-time CSS-in-JS with recipes.', 'Type-safe style props generated statically; RSC-friendly.', 'Design systems wanting typed tokens.', 'Tailwind, vanilla-extract', '', 'https://panda-css.com'],
    ['StyleX', 'Styling', 'Library', 'Active', 'Compile-time styling system.', 'Atomic CSS with a JS API; made for large codebases.', 'Large design-system teams.', 'Panda CSS', '', 'https://stylexjs.com'],
    ['Linaria', 'Styling', 'Library', 'Active', 'Zero-runtime CSS-in-JS.', 'Write CSS in JS and extract it at build time.', 'styled-components API without runtime.', 'vanilla-extract', '', 'https://linaria.dev'],
    ['Stitches', 'Styling', 'Library', 'Deprecated', 'Variant-based CSS-in-JS; no longer maintained.', 'Project discontinued.', 'Migrate.', 'Panda CSS', '', 'https://stitches.dev'],
    ['clsx', 'Styling', 'Library', 'Active', 'Build className strings conditionally.', 'Tiny utility: clsx(\'a\', cond &amp;&amp; \'b\').', 'Conditional classes.', 'classnames', '<1 KB', 'https://github.com/lukeed/clsx'],
    ['tailwind-merge', 'Styling', 'Library', 'Active', 'Merge Tailwind classes without conflicts.', 'twMerge(\'p-2\', \'p-4\') keeps the last conflicting class.', 'Reusable Tailwind components.', 'tailwind-variants', '', 'https://github.com/dcastil/tailwind-merge'],
    ['class-variance-authority', 'Styling', 'Library', 'Active', 'Variant API for class names.', 'cva() defines variants such as size and intent; used by shadcn/ui.', 'Component variants with Tailwind.', 'tailwind-variants', '', 'https://cva.style'],
    ['Sass', 'Styling', 'Tool', 'Active', 'CSS preprocessor.', 'Variables, nesting and mixins; native CSS now covers much of it.', 'Existing Sass codebases.', 'Native CSS nesting', '', 'https://sass-lang.com'],
    // Animation
    ['Motion (Framer Motion)', 'Animation', 'Library', 'Active', 'Declarative animation for React (package "motion").', 'motion components, layout animations, gestures, AnimatePresence.', 'UI transitions and gestures.', 'React Spring, GSAP', '~30 KB (LazyMotion smaller)', 'https://motion.dev'],
    ['React Spring', 'Animation', 'Library', 'Active', 'Physics-based animations.', 'Spring hooks and components.', 'Natural-feeling motion.', 'Motion', '', 'https://www.react-spring.dev'],
    ['GSAP', 'Animation', 'Library', 'Active', 'Professional timeline animation engine.', 'Timelines, ScrollTrigger and @gsap/react helper; now free to use for most cases (hedge: check licence).', 'Complex scroll and timeline animation.', 'Motion', '', 'https://gsap.com'],
    ['AutoAnimate', 'Animation', 'Library', 'Active', 'One-line animations for lists.', 'useAutoAnimate ref animates adds, removes and moves.', 'Quick list animations.', 'Motion', '~2 KB', 'https://auto-animate.formkit.com'],
    ['React Transition Group', 'Animation', 'Library', 'Maintenance', 'Low-level transition components.', 'CSSTransition and TransitionGroup; slow development.', 'Simple class-based transitions.', 'Motion', '', 'https://reactcommunity.org/react-transition-group'],
    ['Lottie (lottie-react)', 'Animation', 'Library', 'Active', 'Play After Effects animations.', 'Renders Lottie JSON animations.', 'Designer-made animations.', 'dotLottie', '', 'https://github.com/Gamote/lottie-react'],
    // Charts
    ['Recharts', 'Charts', 'Library', 'Active', 'Composable SVG charts.', 'Declarative chart components for common charts.', 'Dashboards with standard charts.', 'Nivo, Visx, Chart.js', '~100 KB', 'https://recharts.org'],
    ['Chart.js (react-chartjs-2)', 'Charts', 'Library', 'Active', 'Canvas charts with a React wrapper.', 'Good performance for many points.', 'Canvas based simple charts.', 'ECharts', '', 'https://react-chartjs-2.js.org'],
    ['Visx', 'Charts', 'Library', 'Active', 'Low-level visualisation primitives.', 'D3 maths with React rendering for custom charts.', 'Bespoke visualisations.', 'D3, Nivo', '', 'https://airbnb.io/visx'],
    ['Nivo', 'Charts', 'Library', 'Active', 'Rich, themeable charts.', 'Many chart types with animations and responsive support.', 'Beautiful out-of-box charts.', 'Recharts', '', 'https://nivo.rocks'],
    ['Apache ECharts', 'Charts', 'Library', 'Active', 'Feature-rich charting engine.', 'Large datasets, maps, many types; use echarts-for-react wrapper.', 'Complex or large charts.', 'Highcharts', '', 'https://echarts.apache.org'],
    ['Victory', 'Charts', 'Library', 'Active', 'Charts for React and React Native.', 'Same API on web and mobile.', 'Cross-platform charts.', 'Recharts', '', 'https://commerce.nearform.com/open-source/victory'],
    ['Tremor', 'Charts', 'Library', 'Active', 'Dashboard components on Recharts.', 'KPI cards, charts and tables with Tailwind.', 'Fast admin dashboards.', 'Recharts', '', 'https://www.tremor.so'],
    ['D3', 'Charts', 'Library', 'Active', 'The data visualisation toolkit.', 'Scales, shapes, layouts; let React render, use D3 for math.', 'Custom visuals.', 'Visx', '', 'https://d3js.org'],
    ['Highcharts', 'Charts', 'Library', 'Active', 'Commercial charting library.', 'Rich charts with an official React wrapper; paid licence for commercial use.', 'You need support and many chart types.', 'ECharts', '', 'https://www.highcharts.com'],
    // Tables
    ['TanStack Table', 'Tables & grids', 'Library', 'Active', 'Headless table logic.', 'Sorting, filtering, pagination, grouping, column pinning; you render the markup.', 'Fully custom tables.', 'AG Grid, MUI X', '', 'https://tanstack.com/table'],
    ['AG Grid', 'Tables & grids', 'Library', 'Active', 'Enterprise data grid.', 'Community edition free; enterprise adds pivoting, Excel export, server-side row model.', 'Excel-like, huge datasets.', 'MUI X Data Grid', '', 'https://www.ag-grid.com'],
    ['MUI X Data Grid', 'Tables & grids', 'Library', 'Active', 'Data grid for MUI.', 'Free community tier; Pro and Premium tiers add features.', 'MUI apps.', 'AG Grid', '', 'https://mui.com/x/react-data-grid'],
    ['react-data-grid', 'Tables & grids', 'Library', 'Active', 'Spreadsheet-like grid.', 'Editable cells, virtualisation.', 'Editable grids.', 'AG Grid', '', 'https://github.com/adazzle/react-data-grid'],
    ['Material React Table', 'Tables & grids', 'Library', 'Active', 'MUI table built on TanStack Table.', 'Ready-made MUI styling with features.', 'MUI tables quickly.', 'MUI X', '', 'https://www.material-react-table.com'],
    // Virtualization
    ['TanStack Virtual', 'Virtualization', 'Library', 'Active', 'Headless list/grid virtualisation.', 'Renders only visible rows; dynamic sizes and horizontal lists.', 'Long lists.', 'react-window, Virtuoso', '', 'https://tanstack.com/virtual'],
    ['react-window', 'Virtualization', 'Library', 'Active', 'Small windowing components.', 'FixedSizeList and VariableSizeList (v2 rewrite exists, hedge).', 'Simple long lists.', 'TanStack Virtual', '~6 KB', 'https://react-window.vercel.app'],
    ['react-virtuoso', 'Virtualization', 'Library', 'Active', 'Virtual lists with auto-sizing.', 'Handles variable heights, grouping, reverse chat lists.', 'Chat and feed lists.', 'TanStack Virtual', '', 'https://virtuoso.dev'],
    ['react-virtualized', 'Virtualization', 'Library', 'Maintenance', 'The older windowing library.', 'Large but rarely updated.', 'Existing code.', 'react-window', '', 'https://github.com/bvaughn/react-virtualized'],
    // Dates
    ['date-fns', 'Dates & time', 'Library', 'Active', 'Modular date utilities.', 'Pure functions on native Date, tree-shakable.', 'Most date maths.', 'Day.js, Luxon', '', 'https://date-fns.org'],
    ['Day.js', 'Dates & time', 'Library', 'Active', '2 KB Moment-like API.', 'Chainable API with plugins.', 'Small footprint with a familiar API.', 'date-fns', '~2 KB', 'https://day.js.org'],
    ['Luxon', 'Dates & time', 'Library', 'Active', 'Dates with time zones using Intl.', 'Immutable DateTime with zones and durations.', 'Time zone heavy apps.', 'date-fns-tz, Temporal', '', 'https://moment.github.io/luxon'],
    ['Moment.js', 'Dates & time', 'Library', 'Maintenance', 'Legacy date library in maintenance mode.', 'Large, mutable; officially discouraged for new projects.', 'Existing code.', 'Day.js, date-fns', '~70 KB', 'https://momentjs.com'],
    ['Temporal (polyfill)', 'Dates & time', 'Library', 'Active', 'Upcoming JS date/time standard.', 'Polyfills (e.g. @js-temporal/polyfill) offer a modern API; native browser support is arriving (hedge).', 'Future-proof date handling.', 'Luxon', '', 'https://tc39.es/proposal-temporal/docs'],
    ['react-day-picker', 'Dates & time', 'Library', 'Active', 'Flexible date picker.', 'Accessible calendar; used by shadcn/ui.', 'Date pickers.', 'react-datepicker', '', 'https://daypicker.dev'],
    ['react-datepicker', 'Dates & time', 'Library', 'Active', 'Popular date picker.', 'Input with popup calendar.', 'Quick date input.', 'react-day-picker', '', 'https://reactdatepicker.com'],
    // i18n
    ['react-i18next', 'Internationalization', 'Library', 'Active', 'Most used React i18n.', 'Hooks over i18next: namespaces, plurals, lazy loading, detectors.', 'Multi-language apps.', 'FormatJS, Lingui', '', 'https://react.i18next.com'],
    ['FormatJS (react-intl)', 'Internationalization', 'Library', 'Active', 'ICU message formatting.', 'Intl-based formatting for numbers, dates and plurals.', 'ICU message syntax.', 'react-i18next', '', 'https://formatjs.github.io'],
    ['Lingui', 'Internationalization', 'Library', 'Active', 'Compile-time i18n.', 'Macros extract messages; small runtime.', 'Small bundles.', 'react-i18next', '', 'https://lingui.dev'],
    ['next-intl', 'Internationalization', 'Library', 'Active', 'i18n for Next.js App Router.', 'Server Component friendly with routing helpers.', 'Next.js apps.', 'react-i18next', '', 'https://next-intl.dev'],
    // Auth
    ['Auth.js (NextAuth)', 'Auth', 'Library', 'Active', 'Authentication for Next.js and others.', 'OAuth providers, sessions, adapters (hedge: team joined Better Auth in 2025).', 'Social login on your own backend.', 'Better Auth, Clerk', '', 'https://authjs.dev'],
    ['Better Auth', 'Auth', 'Library', 'Active', 'TypeScript auth framework.', 'Email, social, 2FA and plugins; self-hosted.', 'Self-hosted full-stack auth.', 'Auth.js', '', 'https://www.better-auth.com'],
    ['Clerk', 'Auth', 'Service', 'Active', 'Hosted auth with React components.', 'Pre-built sign-in UI, organisations, MFA; paid beyond free tier.', 'Fast, managed auth.', 'Auth0', '', 'https://clerk.com'],
    ['Auth0', 'Auth', 'Service', 'Active', 'Identity platform with React SDK.', '@auth0/auth0-react hooks; social, enterprise SSO.', 'Enterprise SSO.', 'Clerk, Entra ID', '', 'https://auth0.com/docs/quickstart/spa/react'],
    ['oidc-client-ts', 'Auth', 'Library', 'Active', 'Generic OIDC/OAuth2 client for browsers.', 'Works with Keycloak, Entra ID and others; react-oidc-context wraps it.', 'Standards based SPAs.', 'MSAL', '', 'https://github.com/authts/oidc-client-ts'],
    ['Keycloak JS', 'Auth', 'Library', 'Active', 'Adapter for Keycloak servers.', 'Login, tokens and refresh for SPAs.', 'Self-hosted Keycloak.', 'oidc-client-ts', '', 'https://www.keycloak.org/securing-apps/javascript-adapter'],
    ['Supabase Auth', 'Auth', 'Service', 'Active', 'Auth bundled with Supabase.', 'Email, OAuth, magic links, row-level security integration.', 'Supabase stack.', 'Firebase Auth', '', 'https://supabase.com/docs/guides/auth'],
    ['Firebase Auth', 'Auth', 'Service', 'Active', 'Google\'s hosted authentication.', 'Providers, phone OTP (useful in India), SDK hooks via community libs.', 'Mobile-first apps with OTP login.', 'Supabase Auth', '', 'https://firebase.google.com/docs/auth'],
    ['Lucia', 'Auth', 'Library', 'Deprecated', 'Session library, deprecated in 2025 and turned into learning material.', 'Authors recommend implementing sessions from the guide.', 'Do not adopt for new code.', 'Better Auth, Auth.js', '', 'https://lucia-auth.com'],
    // Azure
    ['MSAL React (@azure/msal-react)', 'Azure & Microsoft', 'Library', 'Active', 'Sign in with Microsoft Entra ID.', 'MsalProvider, useMsal, AuthenticatedTemplate on top of msal-browser (auth code flow with PKCE).', 'SPAs authenticating against Entra ID and acquiring tokens for APIs.', 'oidc-client-ts', '', 'https://learn.microsoft.com/entra/identity-platform/tutorial-single-page-app-react-sign-in-prepare-app'],
    ['@azure/msal-browser', 'Azure & Microsoft', 'Library', 'Active', 'Core browser library for Entra ID auth.', 'Popup/redirect login, silent token acquisition, caching.', 'Non-React or custom wrappers.', 'MSAL React', '', 'https://learn.microsoft.com/entra/msal/javascript/browser/about-msal-browser'],
    ['Azure SDK for JavaScript', 'Azure & Microsoft', 'Library', 'Active', 'Official @azure/* packages.', 'Blob, Cosmos, Service Bus, Key Vault etc. Mostly for server code; never embed secrets in the browser.', 'Node backends, Functions, Server Components.', 'REST APIs', '', 'https://learn.microsoft.com/azure/developer/javascript'],
    ['@azure/storage-blob (browser)', 'Azure & Microsoft', 'Library', 'Active', 'Upload and download blobs.', 'Use short-lived SAS tokens issued by your API for direct uploads.', 'Direct browser upload of large files.', 'Presigned URL services', '', 'https://learn.microsoft.com/azure/storage/blobs/storage-quickstart-blobs-javascript'],
    ['Application Insights JS + React plugin', 'Azure & Microsoft', 'Library', 'Active', 'Telemetry for React apps in Azure Monitor.', '@microsoft/applicationinsights-web with the React plugin tracks page views, exceptions and dependencies.', 'Monitoring on Azure.', 'Sentry', '', 'https://learn.microsoft.com/azure/azure-monitor/app/javascript-framework-extensions'],
    ['Azure Static Web Apps', 'Azure & Microsoft', 'Service', 'Active', 'Hosting for SPAs with built-in API and auth.', 'Global static hosting, managed Functions, GitHub Actions CI; Free and Standard plans.', 'Hosting Vite or Next.js static exports on Azure.', 'Vercel, Netlify', '', 'https://learn.microsoft.com/azure/static-web-apps'],
    ['Azure SignalR (@microsoft/signalr)', 'Azure & Microsoft', 'Library', 'Active', 'Real-time client for SignalR.', 'WebSocket connection to ASP.NET Core SignalR or Azure SignalR Service.', 'Live updates with Azure back end.', 'Socket.IO, Web PubSub', '', 'https://learn.microsoft.com/azure/azure-signalr'],
    ['Azure Web PubSub client', 'Azure & Microsoft', 'Library', 'Active', 'WebSocket pub/sub client.', 'Native WebSocket protocol with groups and permissions.', 'Chat and notifications on Azure.', 'SignalR', '', 'https://learn.microsoft.com/azure/azure-web-pubsub'],
    ['Azure Communication Services UI', 'Azure & Microsoft', 'Library', 'Active', 'Chat and calling UI components.', '@azure/communication-react gives composite call and chat UIs.', 'Embedded video/chat.', 'Twilio', '', 'https://azure.github.io/communication-ui-library'],
    ['Azure Maps (react-azure-maps)', 'Azure & Microsoft', 'Library', 'Maintenance', 'Community React wrapper for Azure Maps.', 'Check maintenance; the underlying azure-maps-control SDK is official.', 'Azure Maps apps.', 'react-map-gl', '', 'https://learn.microsoft.com/azure/azure-maps'],
    // Testing
    ['Vitest', 'Testing', 'Tool', 'Active', 'Vite-native unit test runner.', 'Jest-compatible API, fast, TS out of the box, browser mode.', 'Vite projects.', 'Jest', '', 'https://vitest.dev'],
    ['Jest', 'Testing', 'Tool', 'Active', 'Established test runner.', 'Mocks, snapshots, jsdom; used by Next.js and React Native.', 'Existing Jest suites.', 'Vitest', '', 'https://jestjs.io'],
    ['React Testing Library', 'Testing', 'Library', 'Active', 'Test components like users.', 'render, screen, queries by role/text; uses act under the hood.', 'Component tests.', 'Playwright component testing', '', 'https://testing-library.com/docs/react-testing-library/intro'],
    ['user-event', 'Testing', 'Library', 'Active', 'Realistic user interaction simulation.', '@testing-library/user-event types, clicks, tabs.', 'Interaction tests.', 'fireEvent', '', 'https://testing-library.com/docs/user-event/intro'],
    ['jest-dom', 'Testing', 'Library', 'Active', 'Custom DOM matchers.', 'toBeInTheDocument, toBeVisible, toHaveAccessibleName.', 'Readable assertions.', '', '', 'https://github.com/testing-library/jest-dom'],
    ['Playwright', 'Testing', 'Tool', 'Active', 'Cross-browser end-to-end testing.', 'Chromium, Firefox, WebKit, tracing, codegen, auto-wait.', 'E2E tests.', 'Cypress', '', 'https://playwright.dev'],
    ['Cypress', 'Testing', 'Tool', 'Active', 'E2E and component testing.', 'Time-travel debugger and component test runner.', 'Teams with Cypress experience.', 'Playwright', '', 'https://www.cypress.io'],
    ['Enzyme', 'Testing', 'Library', 'Deprecated', 'Old component testing utility, no official React 18+ adapter.', 'Effectively dead; relied on internals.', 'Migrate to Testing Library.', 'React Testing Library', '', 'https://enzymejs.github.io/enzyme'],
    ['react-test-renderer', 'Testing', 'Library', 'Deprecated', 'Renders to JS objects; deprecated in React 19.', 'Replaced by Testing Library.', 'Migrate.', 'React Testing Library', '', 'https://react.dev/warnings/react-test-renderer'],
    ['jsdom / happy-dom', 'Testing', 'Tool', 'Active', 'DOM implementations for Node tests.', 'Simulated browser environment for unit tests; happy-dom is faster, jsdom more complete.', 'Component tests in Node.', 'Vitest browser mode', '', 'https://github.com/jsdom/jsdom'],
    // Mocking
    ['MSW (Mock Service Worker)', 'Mocking', 'Tool', 'Active', 'Mock APIs at the network level.', 'Same handlers work in tests, Storybook and the browser.', 'API mocking everywhere.', 'json-server', '', 'https://mswjs.io'],
    ['json-server', 'Mocking', 'Tool', 'Active', 'Fake REST API from a JSON file.', 'Instant CRUD backend for prototypes.', 'Quick prototypes.', 'MSW', '', 'https://github.com/typicode/json-server'],
    ['Faker', 'Mocking', 'Library', 'Active', 'Generate realistic fake data.', '@faker-js/faker for names, addresses, numbers (supports Indian locale).', 'Seeds and fixtures.', 'Chance', '', 'https://fakerjs.dev'],
    ['Mirage JS', 'Mocking', 'Library', 'Maintenance', 'In-browser mock server.', 'Older approach with ORM-like models; less active.', 'Existing code.', 'MSW', '', 'https://miragejs.com'],
    // Lint
    ['ESLint', 'Linting & formatting', 'Tool', 'Active', 'Pluggable JS linter (flat config).', 'Finds bugs and enforces rules.', 'Every project.', 'Biome, oxlint', '', 'https://eslint.org'],
    ['eslint-plugin-react-hooks', 'Linting & formatting', 'Tool', 'Active', 'Rules of Hooks and exhaustive-deps.', 'Essential; newer versions add React Compiler diagnostics.', 'Every React project.', '', '', 'https://react.dev/reference/eslint-plugin-react-hooks'],
    ['typescript-eslint', 'Linting & formatting', 'Tool', 'Active', 'TypeScript rules for ESLint.', 'Type-aware lint rules.', 'TS projects.', 'Biome', '', 'https://typescript-eslint.io'],
    ['Prettier', 'Linting & formatting', 'Tool', 'Active', 'Opinionated code formatter.', 'Consistent formatting.', 'Teams.', 'Biome', '', 'https://prettier.io'],
    ['Biome', 'Linting & formatting', 'Tool', 'Active', 'Fast formatter and linter in Rust.', 'One tool for both; fewer React rules than ESLint plugins.', 'Speed and simplicity.', 'ESLint + Prettier', '', 'https://biomejs.dev'],
    ['Oxlint', 'Linting & formatting', 'Tool', 'Active', 'Very fast linter in Rust.', 'Runs alongside ESLint for speed.', 'Large codebases.', 'Biome', '', 'https://oxc.rs'],
    ['Husky + lint-staged', 'Linting & formatting', 'Tool', 'Active', 'Run checks on git commit.', 'Lint and format only staged files before commit.', 'Keeping bad code out.', 'lefthook', '', 'https://typicode.github.io/husky'],
    ['knip', 'Linting & formatting', 'Tool', 'Active', 'Find unused files, exports and dependencies.', 'Cleans up dead code.', 'Refactors.', 'ts-prune', '', 'https://knip.dev'],
    // Docs
    ['Storybook', 'Docs & Storybook', 'Tool', 'Active', 'Build and document components in isolation.', 'Stories, controls, a11y addon, interaction tests, visual testing via Chromatic.', 'Design systems.', 'Ladle, Histoire', '', 'https://storybook.js.org'],
    ['Ladle', 'Docs & Storybook', 'Tool', 'Active', 'Lightweight Storybook alternative.', 'Vite-powered stories.', 'Faster, simpler.', 'Storybook', '', 'https://ladle.dev'],
    ['Chromatic', 'Docs & Storybook', 'Service', 'Active', 'Visual regression testing for Storybook.', 'Snapshots every story per commit.', 'UI review.', 'Percy', '', 'https://www.chromatic.com'],
    ['React Cosmos', 'Docs & Storybook', 'Tool', 'Active', 'Component sandbox.', 'Fixtures-based explorer.', 'Alternative to Storybook.', 'Storybook', '', 'https://reactcosmos.org'],
    ['Nextra', 'Docs & Storybook', 'Framework', 'Active', 'Next.js based docs framework.', 'MDX docs sites.', 'Docs in Next.js.', 'Docusaurus', '', 'https://nextra.site'],
    // Rich text
    ['Tiptap', 'Rich text editors', 'Library', 'Active', 'Headless editor on ProseMirror.', 'Extensions, collaboration (paid cloud), React integration.', 'Custom rich text.', 'Lexical, Slate', '', 'https://tiptap.dev'],
    ['Lexical', 'Rich text editors', 'Library', 'Active', 'Extensible editor framework.', 'Fast, accessible, React plugins.', 'Modern editors.', 'Tiptap', '', 'https://lexical.dev'],
    ['Slate', 'Rich text editors', 'Library', 'Active', 'Customisable editor framework.', 'Schema-less, fully custom behaviour; pre-1.0 API.', 'Highly bespoke editors.', 'Lexical', '', 'https://docs.slatejs.org'],
    ['ProseMirror', 'Rich text editors', 'Library', 'Active', 'Toolkit for rich text editing.', 'The core under Tiptap and others.', 'Deep customisation.', 'Tiptap', '', 'https://prosemirror.net'],
    ['BlockNote', 'Rich text editors', 'Library', 'Active', 'Notion-style block editor.', 'Prebuilt UI on Tiptap.', 'Block editing.', 'Tiptap', '', 'https://www.blocknotejs.org'],
    ['Quill / react-quill', 'Rich text editors', 'Library', 'Maintenance', 'Older WYSIWYG.', 'react-quill has little maintenance; Quill 2 exists.', 'Simple editors.', 'Tiptap', '', 'https://quilljs.com'],
    ['Draft.js', 'Rich text editors', 'Library', 'Deprecated', 'Facebook\'s editor; archived.', 'No longer maintained.', 'Migrate to Lexical.', 'Lexical', '', 'https://draftjs.org'],
    ['CKEditor 5', 'Rich text editors', 'Library', 'Active', 'Full-featured commercial/open editor.', 'Plugins and React component; GPL or commercial licence.', 'Word-like editing.', 'Tiptap', '', 'https://ckeditor.com'],
    // Maps
    ['react-leaflet', 'Maps', 'Library', 'Active', 'React components for Leaflet.', 'Open-source maps with OpenStreetMap tiles.', 'Simple free maps.', 'MapLibre', '', 'https://react-leaflet.js.org'],
    ['react-map-gl (MapLibre/Mapbox)', 'Maps', 'Library', 'Active', 'React wrapper for vector map libraries.', 'Works with MapLibre GL (free) or Mapbox GL (token).', 'Vector maps.', 'Leaflet', '', 'https://visgl.github.io/react-map-gl'],
    ['@vis.gl/react-google-maps', 'Maps', 'Library', 'Active', 'Official-ish Google Maps components.', 'APIProvider, Map, Marker for Google Maps JS API; billing key required.', 'Google Maps.', 'react-leaflet', '', 'https://visgl.github.io/react-google-maps'],
    ['deck.gl', 'Maps', 'Library', 'Active', 'GPU-accelerated geospatial layers.', 'Millions of points over maps.', 'Heavy geo visualisation.', 'MapLibre', '', 'https://deck.gl'],
    ['OpenLayers', 'Maps', 'Library', 'Active', 'Mature mapping library.', 'GIS features, projections; React usage via wrappers or refs.', 'GIS apps.', 'Leaflet', '', 'https://openlayers.org'],
    // DnD
    ['dnd kit', 'Drag & drop', 'Library', 'Active', 'Modern DnD toolkit.', 'Sortable lists, accessible keyboard support, sensors.', 'Sortable lists and boards.', 'Pragmatic drag and drop', '', 'https://dndkit.com'],
    ['Pragmatic drag and drop', 'Drag & drop', 'Library', 'Active', 'Atlassian\'s framework-agnostic DnD.', 'Uses native browser drag and drop; very small core.', 'Performance and native DnD.', 'dnd kit', '', 'https://atlassian.design/components/pragmatic-drag-and-drop'],
    ['react-beautiful-dnd', 'Drag & drop', 'Library', 'Deprecated', 'Deprecated by Atlassian.', 'Use the fork @hello-pangea/dnd or newer libraries.', 'Migrate.', '@hello-pangea/dnd, dnd kit', '', 'https://github.com/atlassian/react-beautiful-dnd'],
    ['@hello-pangea/dnd', 'Drag & drop', 'Library', 'Active', 'Community fork of react-beautiful-dnd.', 'Drop-in replacement with React 18+ support.', 'Existing rbd code.', 'dnd kit', '', 'https://github.com/hello-pangea/dnd'],
    ['react-dnd', 'Drag & drop', 'Library', 'Maintenance', 'HTML5 backend based DnD.', 'Flexible but low activity.', 'Existing code.', 'dnd kit', '', 'https://react-dnd.github.io/react-dnd'],
    // File upload
    ['react-dropzone', 'File upload', 'Library', 'Active', 'Drag-and-drop file zone hook.', 'useDropzone with accept and size validation.', 'File pickers.', 'Uppy', '', 'https://react-dropzone.js.org'],
    ['Uppy', 'File upload', 'Library', 'Active', 'Modular uploader with dashboard UI.', 'Resumable uploads (tus), S3, webcam, remote sources.', 'Large or resumable uploads.', 'FilePond', '', 'https://uppy.io'],
    ['FilePond', 'File upload', 'Library', 'Active', 'Polished upload widget.', 'Image preview, validation plugins.', 'Nice UI quickly.', 'Uppy', '', 'https://pqina.nl/filepond'],
    ['tus-js-client', 'File upload', 'Library', 'Active', 'Resumable upload protocol client.', 'Resume after network failure, important on mobile networks.', 'Big files over flaky connections.', 'Uppy', '', 'https://github.com/tus/tus-js-client'],
    ['UploadThing', 'File upload', 'Service', 'Active', 'Managed file uploads for TypeScript apps.', 'Typed React helpers and hosted storage.', 'Quick uploads.', 'Azure Blob + SAS', '', 'https://uploadthing.com'],
    // Realtime
    ['Socket.IO client', 'Realtime', 'Library', 'Active', 'WebSocket abstraction with fallbacks.', 'Rooms, acknowledgements, reconnect.', 'Chat and live updates with Node server.', 'native WebSocket, SignalR', '', 'https://socket.io'],
    ['Ably', 'Realtime', 'Service', 'Active', 'Hosted pub/sub with React hooks.', 'Presence and history channels.', 'Managed realtime.', 'Pusher', '', 'https://ably.com'],
    ['Pusher Channels', 'Realtime', 'Service', 'Active', 'Hosted realtime service.', 'Simple channels API.', 'Quick realtime.', 'Ably', '', 'https://pusher.com'],
    ['Liveblocks', 'Realtime', 'Service', 'Active', 'Collaboration infrastructure.', 'Presence, cursors, storage and comments with React hooks.', 'Multiplayer features.', 'Yjs', '', 'https://liveblocks.io'],
    ['Yjs', 'Realtime', 'Library', 'Active', 'CRDT library for collaborative editing.', 'Shared types with providers over WebSocket or WebRTC.', 'Collaborative docs.', 'Liveblocks', '', 'https://yjs.dev'],
    ['Supabase Realtime', 'Realtime', 'Service', 'Active', 'Subscribe to Postgres changes.', 'Broadcast and presence channels.', 'Live updates on Supabase.', 'Firebase', '', 'https://supabase.com/docs/guides/realtime'],
    // Backend as a service
    ['Supabase', 'Backend services', 'Service', 'Active', 'Open source Firebase alternative on Postgres.', 'Database, auth, storage, edge functions.', 'Rapid backends.', 'Firebase, Appwrite', '', 'https://supabase.com'],
    ['Firebase', 'Backend services', 'Service', 'Active', 'Google backend platform.', 'Firestore, auth, hosting, messaging.', 'Mobile-first backends.', 'Supabase', '', 'https://firebase.google.com'],
    ['Convex', 'Backend services', 'Service', 'Active', 'Reactive backend with TypeScript.', 'Live queries re-render React automatically.', 'Realtime TypeScript apps.', 'Supabase', '', 'https://www.convex.dev'],
    // Mobile & desktop
    ['React Native', 'Mobile & desktop', 'Framework', 'Active', 'Native iOS/Android apps in React.', 'Native components; new architecture with Fabric.', 'Mobile apps with React skills.', 'Flutter, Ionic', '', 'https://reactnative.dev'],
    ['React Native Web', 'Mobile & desktop', 'Library', 'Active', 'Run RN components on the web.', 'Share components across platforms.', 'Universal apps.', 'Expo Router', '', 'https://necolas.github.io/react-native-web'],
    ['Ionic React + Capacitor', 'Mobile & desktop', 'Framework', 'Active', 'Web app in a native shell.', 'Wrap an existing React web app as a mobile app with native plugins.', 'Reuse a web app on mobile.', 'React Native', '', 'https://ionicframework.com/docs/react'],
    ['NativeWind', 'Mobile & desktop', 'Library', 'Active', 'Tailwind for React Native.', 'Use Tailwind classes in RN.', 'Shared styling.', 'StyleSheet', '', 'https://www.nativewind.dev'],
    ['Electron', 'Mobile & desktop', 'Framework', 'Active', 'Desktop apps with web tech.', 'Chromium + Node; big bundle.', 'Cross-platform desktop apps.', 'Tauri', '', 'https://www.electronjs.org'],
    ['Tauri', 'Mobile & desktop', 'Framework', 'Active', 'Small desktop apps with Rust backend.', 'Uses system webview; v2 adds mobile.', 'Small secure desktop apps.', 'Electron', '', 'https://tauri.app'],
    // Utilities
    ['react-error-boundary', 'Utilities', 'Library', 'Active', 'Ready-made Error Boundary.', 'ErrorBoundary component, resetKeys, useErrorBoundary.', 'Every app.', 'class component', '', 'https://github.com/bvaughn/react-error-boundary'],
    ['usehooks-ts', 'Utilities', 'Library', 'Active', 'Collection of typed hooks.', 'useLocalStorage, useDebounce, useMediaQuery.', 'Common hooks.', 'react-use, ahooks', '', 'https://usehooks-ts.com'],
    ['react-use', 'Utilities', 'Library', 'Maintenance', 'Big collection of hooks.', 'Many hooks; slower release pace.', 'Ideas and utilities.', 'usehooks-ts', '', 'https://github.com/streamich/react-use'],
    ['ahooks', 'Utilities', 'Library', 'Active', 'High-quality hooks from Ant group.', 'useRequest, useVirtualList and more.', 'Rich hook set.', 'usehooks-ts', '', 'https://ahooks.js.org'],
    ['use-debounce', 'Utilities', 'Library', 'Active', 'Debounce hooks.', 'useDebounce, useDebouncedCallback.', 'Search inputs.', 'lodash debounce', '', 'https://github.com/xnimorz/use-debounce'],
    ['react-intersection-observer', 'Utilities', 'Library', 'Active', 'IntersectionObserver hooks.', 'useInView for lazy loading and infinite scroll.', 'Visibility tracking.', 'native API', '', 'https://github.com/thebuilder/react-intersection-observer'],
    ['react-helmet-async', 'Utilities', 'Library', 'Maintenance', 'Manage document head.', 'Largely unnecessary since React 19 supports title/meta natively.', 'React 18 SSR apps.', 'native metadata tags', '', 'https://github.com/staylor/react-helmet-async'],
    ['react-markdown', 'Utilities', 'Library', 'Active', 'Render markdown safely as React.', 'Plugins via remark/rehype; no dangerouslySetInnerHTML.', 'Markdown content.', 'MDX', '', 'https://github.com/remarkjs/react-markdown'],
    ['MDX', 'Utilities', 'Tool', 'Active', 'Markdown with JSX.', 'Embed React components in content.', 'Docs and blogs.', 'react-markdown', '', 'https://mdxjs.com'],
    ['DOMPurify', 'Utilities', 'Library', 'Active', 'Sanitise HTML.', 'Strips dangerous markup before dangerouslySetInnerHTML.', 'Rendering user HTML.', 'sanitize-html', '', 'https://github.com/cure53/DOMPurify'],
    ['Lodash / lodash-es', 'Utilities', 'Library', 'Maintenance', 'Utility belt.', 'Import individual functions; many are now native.', 'Existing code.', 'es-toolkit', '', 'https://lodash.com'],
    ['es-toolkit', 'Utilities', 'Library', 'Active', 'Modern lodash alternative.', 'Smaller and faster, with a compat layer.', 'New projects.', 'lodash-es', '', 'https://es-toolkit.dev'],
    ['nanoid', 'Utilities', 'Library', 'Active', 'Tiny unique id generator.', 'URL-safe ids, ~130 bytes.', 'Client ids.', 'crypto.randomUUID', '', 'https://github.com/ai/nanoid'],
    ['react-pdf / @react-pdf/renderer', 'Utilities', 'Library', 'Active', 'Generate PDFs with React components.', 'Declarative documents rendered to PDF; separate react-pdf (viewer).', 'Invoices.', 'pdf-lib', '', 'https://react-pdf.org'],
    ['SheetJS (xlsx)', 'Utilities', 'Library', 'Active', 'Read and write spreadsheets.', 'Export tables to Excel; install from the vendor CDN (npm copy is outdated).', 'Excel export.', 'exceljs', '', 'https://sheetjs.com'],
    ['Zod + react-hook-form resolvers', 'Utilities', 'Library', 'Active', '@hookform/resolvers package.', 'Connects RHF to Zod, Yup, Valibot.', 'Schema forms.', '', '', 'https://github.com/react-hook-form/resolvers'],
    // DevTools
    ['React Developer Tools', 'DevTools', 'Tool', 'Active', 'Browser extension for the component tree.', 'Inspect props, state, hooks; Profiler tab shows commits.', 'Always.', '', '', 'https://react.dev/learn/react-developer-tools'],
    ['React Compiler', 'DevTools', 'Tool', 'Active', 'Automatic memoisation at build time (1.0).', 'babel-plugin-react-compiler removes most manual useMemo/useCallback/memo.', 'Performance without hand-memoising.', 'manual memoisation', '', 'https://react.dev/learn/react-compiler'],
    ['React Scan', 'DevTools', 'Tool', 'Active', 'Highlights re-rendering components.', 'Visual overlay for performance issues.', 'Finding wasted renders.', 'why-did-you-render', '', 'https://github.com/aidenybai/react-scan'],
    ['why-did-you-render', 'DevTools', 'Tool', 'Maintenance', 'Logs avoidable re-renders.', 'Patches React in dev; low activity.', 'Debugging renders.', 'React Scan', '', 'https://github.com/welldone-software/why-did-you-render'],
    ['Redux DevTools', 'DevTools', 'Tool', 'Active', 'Time-travel debugging.', 'Extension works with Redux and Zustand middleware.', 'State debugging.', '', '', 'https://github.com/reduxjs/redux-devtools'],
    ['TanStack Query Devtools', 'DevTools', 'Tool', 'Active', 'Inspect query cache.', 'Shows keys, status and staleness.', 'Debug server state.', '', '', 'https://tanstack.com/query/latest/docs/framework/react/devtools'],
    ['Lighthouse', 'DevTools', 'Tool', 'Active', 'Audit performance and a11y.', 'Built into Chrome DevTools.', 'Audits.', 'WebPageTest', '', 'https://developer.chrome.com/docs/lighthouse'],
    ['webpack-bundle-analyzer / rollup-plugin-visualizer', 'DevTools', 'Tool', 'Active', 'See what is in your bundle.', 'Treemap of modules and sizes.', 'Cutting bundle size.', 'source-map-explorer', '', 'https://github.com/webpack-contrib/webpack-bundle-analyzer'],
    ['axe DevTools / eslint-plugin-jsx-a11y', 'DevTools', 'Tool', 'Active', 'Accessibility checks.', 'Static lint plus runtime audits.', 'A11y.', 'Lighthouse', '', 'https://github.com/jsx-eslint/eslint-plugin-jsx-a11y'],
    // Monitoring
    ['Sentry', 'Monitoring', 'Service', 'Active', 'Error and performance monitoring.', '@sentry/react with Error Boundary, source maps, session replay.', 'Production error tracking.', 'Application Insights, LogRocket', '', 'https://docs.sentry.io/platforms/javascript/guides/react'],
    ['LogRocket', 'Monitoring', 'Service', 'Active', 'Session replay.', 'Replays user sessions with logs.', 'Debug user issues.', 'Sentry Replay', '', 'https://logrocket.com'],
    ['Datadog RUM', 'Monitoring', 'Service', 'Active', 'Real user monitoring.', 'Web vitals, traces and replay.', 'Datadog shops.', 'Sentry', '', 'https://docs.datadoghq.com/real_user_monitoring'],
    ['web-vitals', 'Monitoring', 'Library', 'Active', 'Measure Core Web Vitals.', 'onLCP, onINP, onCLS callbacks.', 'Send metrics to analytics.', '', '~2 KB', 'https://github.com/GoogleChrome/web-vitals'],
    ['OpenTelemetry JS', 'Monitoring', 'Library', 'Active', 'Vendor-neutral tracing.', 'Browser instrumentation (experimental pieces) exports traces.', 'Unified tracing.', 'Application Insights', '', 'https://opentelemetry.io/docs/languages/js'],
    ['PostHog', 'Monitoring', 'Service', 'Active', 'Product analytics and feature flags.', 'posthog-js with React provider; self-host option.', 'Analytics.', 'Mixpanel', '', 'https://posthog.com'],
    // Payments
    ['Stripe (@stripe/react-stripe-js)', 'Payments SDKs', 'Service', 'Active', 'Payments Elements for React.', 'Card Elements/Payment Element keep card data off your servers.', 'International payments.', 'Razorpay', '', 'https://docs.stripe.com/sdks/stripejs-react'],
    ['Razorpay Checkout', 'Payments SDKs', 'Service', 'Active', 'Popular India payments gateway.', 'Checkout.js supports UPI, cards, netbanking, wallets; orders created on your server.', 'Payments in India.', 'Cashfree, Stripe', '', 'https://razorpay.com/docs/payments/payment-gateway/web-integration/standard'],
    ['Cashfree Payments', 'Payments SDKs', 'Service', 'Active', 'India payment gateway.', 'JS SDK for UPI and cards.', 'Payments in India.', 'Razorpay', '', 'https://www.cashfree.com/docs'],
    ['PayPal React SDK', 'Payments SDKs', 'Service', 'Active', 'PayPal buttons for React.', '@paypal/react-paypal-js.', 'PayPal checkout.', 'Stripe', '', 'https://developer.paypal.com'],
  ];
  const libItems = L.map(lib);

  BOOK.add({
    id: 'ref-ecosystem', part: 19, order: 2, icon: '🧰', minutes: 25,
    title: 'React ecosystem directory',
    tagline: 'Over 150 libraries and tools by category, with when to use them and what to compare.',
    summary: `React is a library, not a framework, so you assemble your stack from the ecosystem. This directory lists 150+ libraries, frameworks, tools and services in the Catalog tab with purpose, <b>when to use</b>, alternatives and honest <b>status</b> (Active, Maintenance, Deprecated). Use the chapter text to learn how to choose, and the catalog as a map.`,
    analogy: `Building a house: React is the bricklayer. You still choose the plumber (data), the electrician (state), the painter (styling) and the inspector (testing). A good contractor picks proven suppliers who will still be in business in five years.`,
    points: [
      `Start small. React plus Vite or a framework covers most needs; add libraries when a real problem appears.`,
      `Check maintenance first: last release, open issue response, React 19 compatibility.`,
      `Prefer boring, widely used libraries for core pieces (routing, data, forms).`,
      `Mind bundle size: check bundlephobia or your bundle analyzer before adding.`,
      `Avoid abandoned libraries: Create React App, Enzyme, Recoil, react-beautiful-dnd, Draft.js.`,
      `Do not copy a stack blindly; server state (TanStack Query) and client state (Zustand) are different problems.`,
    ],
    read: [
      { h: 'How to choose a library', p: `<ol><li><b>Do you need it?</b> The platform often covers it: <code>fetch</code>, <code>Intl</code>, CSS nesting, <code>structuredClone</code>, <code>crypto.randomUUID</code>.</li><li><b>Maintenance:</b> last release in the past year, recent commits, maintainers responding to issues, a changelog.</li><li><b>React version support:</b> check peer dependencies for React 19 and Strict Mode.</li><li><b>Size:</b> look at gzip size and tree-shaking; a 100 KB chart library on the landing page hurts.</li><li><b>TypeScript:</b> built-in types, not a stale <code>@types</code> package.</li><li><b>Community:</b> Stack Overflow answers, GitHub stars are a weak signal, downloads and dependents are better.</li><li><b>Exit cost:</b> how hard is it to remove later?</li></ol>` },
      { h: 'Red flags: avoid abandoned libraries', p: `<ul><li>No release for 18+ months and open critical issues.</li><li>README says "archived", "deprecated" or "maintenance mode".</li><li>Peer dependency stops at React 16 or 17.</li><li>Relies on removed APIs such as <code>findDOMNode</code>, string refs or legacy context.</li><li>Single maintainer and no sponsor, for a core part of your app.</li></ul><p class="note">Run <code>npm outdated</code>, <code>npm audit</code> and a dependency checker (Renovate or Dependabot) so decay is noticed early.</p>` },
      { h: 'A sensible default stack (2026)', p: `<table><tr><th>Need</th><th>Default</th></tr><tr><td>Build</td><td>Vite, or Next.js / React Router framework mode</td></tr><tr><td>Routing</td><td>React Router or TanStack Router</td></tr><tr><td>Server state</td><td>TanStack Query</td></tr><tr><td>Client state</td><td>useState / Context first, then Zustand</td></tr><tr><td>Forms + validation</td><td>React Hook Form + Zod</td></tr><tr><td>UI</td><td>Radix/React Aria with Tailwind (shadcn/ui), or MUI / Mantine</td></tr><tr><td>Testing</td><td>Vitest + React Testing Library + Playwright + MSW</td></tr><tr><td>Quality</td><td>TypeScript, ESLint, Prettier or Biome</td></tr></table>` },
      { h: 'Bundle size and cost', p: `Every dependency is code your user downloads and parses on a phone. In India many users are on mid-range Android devices and variable 4G, so JavaScript cost matters.<ul><li>Measure with a bundle visualiser after each new dependency.</li><li>Import only what you use (<code>import { format } from 'date-fns'</code>).</li><li>Lazy-load heavy parts (charts, editors, maps) with <code>lazy</code>.</li><li>Prefer zero-runtime styling where possible.</li></ul>` },
      { h: 'Licences and money', p: `Check the licence (MIT, Apache-2.0 are permissive; GPL needs care; some tools such as AG Grid Enterprise, Highcharts or CKEditor have commercial tiers). Hosted services (Clerk, Sentry, Auth0) have free tiers that end; model the cost at ten times your user count.` },
      { h: 'Read the status column honestly', p: `<b>Active</b>: regular releases. <b>Maintenance</b>: works, few new features, consider alternatives for new work. <b>Deprecated</b>: owners say stop using it or the repository is archived. Status here is our best reading at the time of writing and ecosystems move fast, so verify on the project page before committing.` },
    ],
    terms: [
      ['Headless component', 'Provides behaviour and accessibility but no styles; you bring the look.'],
      ['Tree shaking', 'Bundlers dropping unused exports to shrink the bundle.'],
      ['Peer dependency', 'A package that expects you to install a compatible React version yourself.'],
      ['Server state', 'Data that lives on a server and is cached on the client (lists, profiles).'],
      ['Client state', 'UI state that only exists in the browser (open modal, selected tab).'],
      ['Zero-runtime CSS', 'Styling compiled to plain CSS at build time with no JS cost.'],
      ['Monorepo', 'One repository holding several packages or apps.'],
      ['Codemod', 'A script that rewrites code automatically during upgrades.'],
      ['SSR / SSG', 'Server-side rendering and static site generation.'],
      ['Design system', 'A set of reusable components, tokens and rules for consistent UI.'],
      ['BaaS', 'Backend as a service: hosted database, auth and storage.'],
    ],
    links: [['Start a new React project', 'https://react.dev/learn/creating-a-react-app'], ['Bundlephobia', 'https://bundlephobia.com'], ['npm trends', 'https://npmtrends.com'], ['Awesome React', 'https://github.com/enaqx/awesome-react']],
    quiz: [
      { q: 'What is the status of Create React App?', a: ['Recommended', 'Deprecated', 'Renamed to Vite', 'Maintained by Meta only'], c: 1, why: 'The React team deprecated CRA in 2025 and recommends frameworks or Vite.' },
      { q: 'Which pair should be kept separate in your mind?', a: ['Server state and client state', 'JSX and HTML', 'Props and arguments', 'CSS and JS'], c: 0, why: 'Server data (TanStack Query) and UI state (Zustand, useState) are different problems.' },
      { q: 'Which is a sign a library may be abandoned?', a: ['Frequent releases', 'Peer dependency stops at React 16', 'TypeScript types included', 'Many issues closed'], c: 1, why: 'Old peer ranges suggest no one updates it for current React.' },
      { q: 'Best first step before adding a date library?', a: ['Install Moment', 'Check if Intl and native Date meet the need', 'Rewrite in Rust', 'Add Redux'], c: 1, why: 'The platform often covers simple formatting through Intl.' },
      { q: 'Which is a headless UI library?', a: ['Radix UI', 'Ant Design', 'Bootstrap', 'MUI X'], c: 0, why: 'Radix provides unstyled accessible primitives.' },
      { q: 'Recoil\'s status?', a: ['Active', 'Archived / unmaintained', 'Merged into React', 'Renamed Jotai'], c: 1, why: 'The repository was archived; Jotai is the usual migration.' },
    ],
    catalog: {
      intro: `Search 150+ libraries and tools. Filter by category or status. Each card says what it is, when to use it and what to compare with.`,
      groupBy: 'cat', filters: ['cat', 'status'], filterLabels: { cat: 'Category', status: 'Status' },
      fields: [['purpose', 'What it is'], ['useWhen', 'Use when'], ['alternatives', 'Alternatives'], ['type', 'Type'], ['size', 'Approx. size (gzip)']],
      note: `Status, sizes and versions are approximate and may be out of date: ecosystems change monthly. Always check the project page, npm and the repository before adopting. Inclusion is not an endorsement.`,
      items: libItems,
    },
    related: ['ref-hooks', 'frameworks', 'state-libraries'],
  });

  // ---------------------------------------------------------------- errors
  // er(message, cat, short, cause, fix, code, see)
  const er = (name, cat, short, cause, fix, code, see) => { const o = { name, cat, short, cause, fix }; if (code) o.code = code; if (see) o.see = see; return o; };
  const E = [
    // Rendering & keys
    er('Warning: Each child in a list should have a unique "key" prop', 'Rendering & lists', 'List items need a stable key.', 'You rendered an array with <code>map</code> and did not give each element a <code>key</code>, or the keys are not unique.', 'Add a stable unique id from your data. Avoid array index when items can reorder, insert or delete. Put the key on the outermost element returned by map (the Fragment needs <code>&lt;Fragment key&gt;</code>).', `// before
items.map(i => <li>{i.name}</li>)
// after
items.map(i => <li key={i.id}>{i.name}</li>)`, 'rendering'),
    er('Warning: Encountered two children with the same key', 'Rendering & lists', 'Duplicate keys in one list.', 'Two siblings share a key, so React cannot tell them apart; items may duplicate or vanish on updates.', 'Make keys unique among siblings. If data has no id, generate it once when creating the data (e.g. <code>crypto.randomUUID()</code>), not during render.', '', 'rendering'),
    er('Objects are not valid as a React child (found: object with keys {…})', 'Rendering & lists', 'You tried to render a plain object.', 'JSX like <code>{user}</code> where <code>user</code> is an object. React can render strings, numbers, elements and arrays of them, not plain objects.', 'Render a property (<code>{user.name}</code>) or map an array. Use <code>JSON.stringify</code> only for debugging. A Date also triggers this: use <code>date.toLocaleDateString()</code>.', `// before
<p>{user}</p>
// after
<p>{user.name}</p>`, 'jsx'),
    er('Functions are not valid as a React child', 'Rendering & lists', 'You rendered a function instead of calling it or using it as a component.', 'Writing <code>{renderRow}</code> instead of <code>{renderRow()}</code>, or <code>{Component}</code> instead of <code>&lt;Component /&gt;</code>.', 'Call the function, or use JSX syntax for components.', `// before
<div>{Header}</div>
// after
<div><Header /></div>`, 'components-props'),
    er('Nothing was returned from render. This usually means a return statement is missing', 'Rendering & lists', 'A component returned undefined.', 'Component forgot <code>return</code>, or an arrow function body with braces has no return. (Since React 18 returning <code>undefined</code> is allowed; older versions threw.)', 'Return JSX or <code>null</code> explicitly.', `const Card = () => { <div /> };   // bug
const Card = () => <div />;       // fix`, 'components-props'),
    er('Adjacent JSX elements must be wrapped in an enclosing tag', 'Rendering & lists', 'JSX allows only one root expression.', 'A component returns two siblings without a parent.', 'Wrap in a Fragment <code>&lt;&gt;...&lt;/&gt;</code> or a real element.', `return <><h1>Hi</h1><p>text</p></>;`, 'jsx'),
    er('Element type is invalid: expected a string (for built-in components) or a class/function but got: undefined', 'Rendering & lists', 'You rendered something that is not a component.', 'Wrong import: default vs named mismatch (<code>import Foo from</code> when the module has <code>export { Foo }</code>), circular imports, a typo in the file name, or forgetting to export.', 'Check the export style and import style. The message names the file that rendered it; check that import. For <code>lazy</code> the module needs a default export.', `// module: export function Button() {}
import { Button } from './Button'; // named
import Button from './Button';      // undefined!`, 'components-props'),
    er('Warning: React does not recognize the `fooBar` prop on a DOM element', 'Rendering & lists', 'A custom prop leaked to the DOM.', 'You spread props onto a native element (<code>&lt;div {...props} /&gt;</code>) including your own props like <code>isActive</code>.', 'Destructure custom props out, or use a transient prefix in styled libraries. Use camelCase DOM names: <code>className</code>, <code>htmlFor</code>.', `function Box({ isActive, ...rest }) { return <div {...rest} />; }`, 'components-props'),
    er('Warning: Invalid DOM property `class`. Did you mean `className`?', 'Rendering & lists', 'HTML attribute names differ in JSX.', 'Pasted HTML into JSX.', 'Use <code>className</code>, <code>htmlFor</code>, <code>tabIndex</code>, <code>onClick</code>, and self-close tags. Style must be an object: <code>style={{ color: \'red\' }}</code>.', '', 'jsx'),
    er('The `style` prop expects a mapping from style properties to values, not a string', 'Rendering & lists', 'style must be an object.', 'Passing <code>style="color:red"</code> like HTML.', 'Use <code>style={{ color: \'red\' }}</code> with camelCase properties.', '', 'jsx'),
    er('Warning: validateDOMNesting: &lt;div&gt; cannot appear as a descendant of &lt;p&gt;', 'Rendering & lists', 'Invalid HTML nesting.', 'e.g. a <code>&lt;div&gt;</code> inside <code>&lt;p&gt;</code>, <code>&lt;a&gt;</code> inside <code>&lt;a&gt;</code>, <code>&lt;tr&gt;</code> directly in <code>&lt;table&gt;</code> without <code>&lt;tbody&gt;</code>. Browsers fix these themselves and cause hydration mismatches.', 'Change the outer or inner element (use <code>&lt;span&gt;</code> or <code>&lt;div&gt;</code> as the parent).', '', 'jsx'),
    er('SyntaxError: Unexpected token \'<\' (in a .js file)', 'Rendering & lists', 'The tool does not treat the file as JSX.', 'JSX in a <code>.js</code> file in a Vite project (Vite expects <code>.jsx</code>/<code>.tsx</code> by default), or HTML returned instead of JS (see "Unexpected token &lt; in JSON").', 'Rename the file to <code>.jsx</code>, or configure the loader.', '', 'tooling'),
    // Hooks
    er('Invalid hook call. Hooks can only be called inside of the body of a function component', 'Hooks', 'Hooks used where React cannot track them.', 'Three usual causes: (1) hook called in a non-component function, class, or event handler; (2) two copies of React in the bundle (npm link, mismatched <code>react</code> and <code>react-dom</code> versions, monorepo duplicates); (3) hook called conditionally or after return.', 'Call hooks at the top level of components/custom hooks. Run <code>npm ls react react-dom</code> to find duplicates; dedupe with <code>resolve.dedupe</code> (Vite) or aliases. Make versions match.', `// bug
function handleClick() { const [x] = useState(0); }
// fix: call at top of component`, 'ref-hooks'),
    er('Rendered more hooks than during the previous render', 'Hooks', 'Hook count changed between renders.', 'A hook sits after an early <code>return</code> or inside a condition that changed.', 'Move all hooks above any return or condition. Split the conditional part into a child component.', `// bug
if (!user) return null;
const [tab, setTab] = useState(0);
// fix: hooks first, then return`, 'ref-hooks'),
    er('Rendered fewer hooks than expected. This may be caused by an accidental early return statement', 'Hooks', 'Mirror of the above.', 'An early return skipped some hooks in this render.', 'Do not return before all hooks have been called.', '', 'ref-hooks'),
    er('Too many re-renders. React limits the number of renders to prevent an infinite loop', 'Hooks', 'State set during render.', 'Typically <code>onClick={setCount(1)}</code> (called immediately) instead of <code>onClick={() =&gt; setCount(1)}</code>, or calling a setter directly in the component body.', 'Pass a function reference, move updates into handlers or effects.', `// bug
<button onClick={setOpen(true)}>
// fix
<button onClick={() => setOpen(true)}>`, 'state-events'),
    er('Maximum update depth exceeded', 'Hooks', 'An effect keeps updating state in a loop.', 'A <code>useEffect</code> sets state and has a dependency that changes every render (object/array literal, new function) or no dependency array at all.', 'Fix dependencies: use primitives, memoise objects, or remove the effect and derive the value during render.', `// bug
useEffect(() => setList([...list, 1]), [list]);
// fix: update in the event that causes it`, 'effects'),
    er('Cannot update a component (`A`) while rendering a different component (`B`)', 'Hooks', 'Side effect during render.', 'B calls a parent setter (or dispatches) in its render body.', 'Move that call to an event handler or <code>useEffect</code>; better, lift state or derive the value.', '', 'rendering'),
    er('React Hook useEffect has a missing dependency (react-hooks/exhaustive-deps)', 'Hooks', 'ESLint warns about stale closure risk.', 'The effect or callback uses a value from the component that is not in the dependency array.', 'Add the dependency. If that causes loops, move the function inside the effect, use updater form <code>setX(x =&gt; ...)</code>, or <code>useEffectEvent</code>. Do not blindly disable the rule.', '', 'effects'),
    er('Effect callbacks are synchronous to prevent race conditions / useEffect must not return anything besides a function', 'Hooks', 'Effect function was async.', '<code>useEffect(async () =&gt; {...})</code> returns a Promise, not a cleanup function.', 'Define an async function inside the effect and call it.', `useEffect(() => {
  let ignore = false;
  (async () => { const d = await load(); if (!ignore) setData(d); })();
  return () => { ignore = true; };
}, []);`, 'effects'),
    er('Warning: Can\'t perform a React state update on an unmounted component (removed in 18)', 'Hooks', 'Old warning; no longer shown in React 18+.', 'Async work finished after unmount. The warning was removed because it was often harmless and misleading.', 'Real fix is still cleanup: abort fetches (<code>AbortController</code>) or ignore stale results in the effect cleanup.', '', 'effects'),
    er('Warning: Cannot update during an existing state transition', 'Hooks', 'State updated in render phase.', 'Calling setState in render or in a constructor of a class.', 'Move to lifecycle/effect or event handler.', '', 'rendering'),
    er('Warning: Maximum update depth exceeded. This can happen when a component calls setState inside useEffect, but useEffect either doesn\'t have a dependency array, or one of the dependencies changes on every render', 'Hooks', 'Full text of the effect loop warning.', 'See "Maximum update depth exceeded".', 'Stabilise dependencies.', '', 'effects'),
    er('The result of getSnapshot should be cached to avoid an infinite loop', 'Hooks', 'useSyncExternalStore snapshot is a new object each call.', 'The <code>getSnapshot</code> function returns a fresh array/object every time.', 'Return the same reference until data changes (cache it in the store); select a primitive.', '', 'state-libraries'),
    er('Hooks can only be called inside the body of a function component (class component)', 'Hooks', 'Hooks in a class.', 'Class components cannot use hooks.', 'Convert to a function component or wrap with a function component that passes values as props.', '', 'components-props'),
    er('Cannot read properties of undefined (reading \'map\')', 'State & data', 'Data not loaded yet.', 'First render happens before the data arrives, so <code>items</code> is <code>undefined</code>.', 'Initialise with <code>[]</code>, or guard: <code>items?.map(...)</code>, or show a loading state first.', `const [items, setItems] = useState([]);`, 'data-fetching'),
    er('Cannot read properties of null (reading \'current\')', 'State & data', 'Ref used before it is attached.', '<code>ref.current</code> is <code>null</code> during the first render or if the element is conditionally rendered.', 'Access refs in effects or handlers and check for null.', `ref.current?.focus();`, 'refs'),
    er('Stale state: the value I read inside a callback is old', 'State & data', 'Closure captured an old render.', 'Handlers and effects see the values from the render they were created in.', 'Use the updater form, refs for latest values, include dependencies, or <code>useEffectEvent</code>.', `setCount(c => c + 1);`, 'state-events'),
    er('Warning: Cannot update a component while rendering... (setState in a child during parent render with context)', 'State & data', 'Related to dispatching in render.', 'Context provider updated while a child rendered.', 'Update in effects/events.', '', 'context'),
    // Forms
    er('Warning: A component is changing an uncontrolled input to be controlled', 'Forms', 'value switched from undefined to defined.', 'Initial state was <code>undefined</code> or <code>null</code> (so the input was uncontrolled) and later became a string.', 'Initialise with <code>\'\'</code> (or <code>false</code> for checkbox). Never mix <code>value</code> and <code>defaultValue</code>.', `const [name, setName] = useState('');`, 'forms'),
    er('Warning: You provided a `value` prop to a form field without an `onChange` handler', 'Forms', 'Read-only controlled input.', 'The input has <code>value</code> but no <code>onChange</code>.', 'Add <code>onChange</code>, or use <code>defaultValue</code> for uncontrolled, or <code>readOnly</code> if intended.', '', 'forms'),
    er('Warning: `value` prop on `input` should not be null', 'Forms', 'Null value on an input.', 'API returned <code>null</code> for a field.', 'Use <code>value={x ?? \'\'}</code>.', '', 'forms'),
    er('Warning: Use the `defaultValue` or `value` props on &lt;select&gt; instead of setting `selected` on &lt;option&gt;', 'Forms', 'Select value API.', 'Using HTML <code>selected</code>.', 'Set <code>value</code> on the select element.', '', 'forms'),
    er('Warning: Received `true` for a non-boolean attribute', 'Forms', 'Boolean passed to a non-boolean attribute.', 'e.g. <code>&lt;div active={true}&gt;</code>.', 'Use a data attribute <code>data-active</code> or convert to a string, or avoid forwarding the prop.', '', 'components-props'),
    er('Form submission canceled because the form is not connected', 'Forms', 'Submitting a detached form.', 'The form element was not in the document when submit was triggered (rendered in a portal/closed dialog, or removed on click).', 'Keep the form mounted until the submit completes.', '', 'forms'),
    er('Warning: Failed form propType / Form action: Functions passed to action must be async or return', 'Forms', 'Server Function/Action misuse.', 'Passing an event handler that expects an event to <code>action</code>.', 'Action receives <code>FormData</code>, not an event; use <code>onSubmit</code> for events.', '', 'forms'),
    // Hydration
    er('Hydration failed because the server rendered HTML didn\'t match the client', 'Hydration & SSR', 'Server and first client render differ.', 'Using <code>Date.now()</code>, <code>Math.random()</code>, <code>window</code>/<code>localStorage</code> checks, locale/time-zone differences, invalid HTML nesting, or browser extensions that modify the DOM.', 'Make first render deterministic. Read browser-only values in <code>useEffect</code> and store in state, pass the date from the server, use <code>useId</code> for ids, fix nesting. As a last resort <code>suppressHydrationWarning</code> on a single text node.', `const [mounted, setMounted] = useState(false);
useEffect(() => setMounted(true), []);
return mounted ? <Clock /> : null;`, 'server-components'),
    er('Text content does not match server-rendered HTML', 'Hydration & SSR', 'Text differs between server and client.', 'Dates, random ids, currency formatting with different locales.', 'Format on the server and pass the string, or defer to client after mount; use a fixed locale/time zone.', '', 'server-components'),
    er('Warning: Expected server HTML to contain a matching &lt;div&gt; in &lt;div&gt;', 'Hydration & SSR', 'Different element structure.', 'Conditional rendering using <code>typeof window</code>, or HTML nesting issues.', 'Render same structure; move browser-only parts into effects.', '', 'server-components'),
    er('ReferenceError: window is not defined / document is not defined', 'Hydration & SSR', 'Browser global on the server.', 'Code at module level or in render reads <code>window</code> while running in Node.', 'Access browser APIs inside <code>useEffect</code> or event handlers, guard with <code>typeof window !== \'undefined\'</code>, or lazy-load the component client-only (Next.js <code>dynamic(..., { ssr: false })</code> in a Client Component).', '', 'server-components'),
    er('useLayoutEffect does nothing on the server', 'Hydration & SSR', 'Warning in older SSR setups.', 'Layout effects cannot run without a DOM.', 'Use <code>useEffect</code> or only render that component on the client.', '', 'effects'),
    er('There was an error while hydrating. Because the error happened outside of a Suspense boundary, the entire root will switch to client rendering', 'Hydration & SSR', 'Hydration error without a boundary.', 'A mismatch or thrown error occurred outside Suspense.', 'Fix the mismatch; wrap risky parts in Suspense so only that part falls back to client render. Log with <code>onRecoverableError</code>.', '', 'server-components'),
    // Server components / Next
    er('Error: async/await is not yet supported in Client Components, only Server Components', 'Server Components & Next.js', 'async component in a Client Component.', 'A file with <code>\'use client\'</code> exports an <code>async function</code> component.', 'Make it a Server Component (remove the directive) or fetch via a data library / <code>use(promise)</code> passed from a server parent.', `// client: const data = use(promise)`, 'server-components'),
    er('Error: Event handlers cannot be passed to Client Component props', 'Server Components & Next.js', 'Passing a function from server to client.', 'A Server Component passes <code>onClick={() =&gt; ...}</code> to a Client Component. Functions are not serialisable.', 'Move the handler into a Client Component, or pass a Server Function (<code>\'use server\'</code>).', `// create <ClientButton /> with 'use client' and put onClick there`, 'server-components'),
    er('Only plain objects can be passed to Client Components from Server Components. Classes or null prototypes are not supported', 'Server Components & Next.js', 'Non-serialisable prop.', 'Passing class instances, Mongoose documents, Maps/Sets with methods or objects with a null prototype.', 'Convert to plain data (<code>JSON.parse(JSON.stringify(x))</code>, <code>toObject()</code>, or map to a DTO).', '', 'server-components'),
    er('You\'re importing a component that needs useState. It only works in a Client Component but none of its parents are marked with "use client"', 'Server Components & Next.js', 'Hook in a Server Component tree.', 'A server file imports a component that uses hooks or browser APIs.', 'Add <code>\'use client\'</code> at the top of that component file (the smallest component possible).', '', 'server-components'),
    er('Error: Functions cannot be passed directly to Client Components unless you explicitly expose it by marking it with "use server"', 'Server Components & Next.js', 'Function prop without use server.', 'Same cause as event handlers across the boundary.', 'Mark as Server Function or move logic client-side.', '', 'server-components'),
    er('Error: Cannot access X on the server / headers() was called outside a request scope', 'Server Components & Next.js', 'Request APIs used at build or wrong place.', 'Reading <code>cookies()</code>/<code>headers()</code> in code that is statically rendered, or in a non-request context.', 'Call within a route handler/Server Component per request; in recent Next.js these are async and must be awaited.', '', 'frameworks'),
    er('Error: Dynamic server usage / Page couldn\'t be rendered statically', 'Server Components & Next.js', 'Static build hit a dynamic API.', 'Using cookies, headers or <code>searchParams</code> in a route Next tried to pre-render.', 'Mark the route dynamic, or move the dynamic part under Suspense; check your framework docs for the current setting.', '', 'frameworks'),
    er('Error: Text content does not match... in Next.js after adding a browser extension', 'Server Components & Next.js', 'Extension injected DOM nodes.', 'Translators, password managers and ad blockers modify the HTML before hydration.', 'Test in a clean profile; if confirmed, <code>suppressHydrationWarning</code> on the affected tag (<code>html</code>/<code>body</code>).', '', 'server-components'),
    er('Module not found: Can\'t resolve \'fs\' (in client bundle)', 'Server Components & Next.js', 'Node-only module bundled for the browser.', 'A client file (or something it imports) uses <code>fs</code>, <code>path</code> or a DB driver.', 'Move server code to a Server Component / API route / Server Function; add the <code>server-only</code> package to prevent accidental imports.', '', 'server-components'),
    er('Error: Invalid src prop on next/image, hostname is not configured under images', 'Server Components & Next.js', 'Remote image host not allowed.', 'Next.js blocks unknown domains for the optimiser.', 'Add the host to <code>images.remotePatterns</code> in <code>next.config</code> and restart.', '', 'frameworks'),
    // Build & tooling
    er('Module not found: Error: Can\'t resolve \'./Foo\'', 'Build & tooling', 'Import path cannot be resolved.', 'Typo, wrong relative path, case mismatch (works on Windows/macOS, fails on Linux CI), missing extension for non-JS files, or a package not installed.', 'Fix path/case, run <code>npm install</code>, check <code>tsconfig</code> path aliases are mirrored in the bundler config.', '', 'tooling'),
    er('Failed to resolve import "x" from "src/App.jsx". Does the file exist? (Vite)', 'Build & tooling', 'Vite cannot find the import.', 'Package missing or path wrong; Vite dep cache stale.', 'Install the package, fix path; delete <code>node_modules/.vite</code> and restart.', '', 'tooling'),
    er('[plugin:vite:import-analysis] Failed to parse source for import analysis because the content contains invalid JS syntax', 'Build & tooling', 'JSX in a .js file.', 'Vite treats <code>.js</code> as plain JS.', 'Rename to <code>.jsx</code>/<code>.tsx</code>.', '', 'tooling'),
    er('Uncaught ReferenceError: process is not defined', 'Build & tooling', 'Node env var used in the browser.', 'Old CRA code uses <code>process.env.REACT_APP_X</code>; Vite does not define <code>process</code>.', 'Use <code>import.meta.env.VITE_X</code> (only variables prefixed with <code>VITE_</code> are exposed).', '', 'tooling'),
    er('Uncaught ReferenceError: React is not defined', 'Build & tooling', 'Classic JSX transform without React import.', 'Config uses the classic runtime, so JSX compiles to <code>React.createElement</code>.', 'Enable the automatic runtime (<code>jsx: "react-jsx"</code> in tsconfig, or <code>@vitejs/plugin-react</code>), or import React.', '', 'tooling'),
    er('ESLint: \'React\' must be in scope when using JSX (react/react-in-jsx-scope)', 'Build & tooling', 'Lint rule from the old transform.', 'Rule still enabled with the new JSX runtime.', 'Disable the rule or use <code>plugin:react/jsx-runtime</code> config.', '', 'tooling'),
    er('ESLint: Component definition is missing display name / react/prop-types', 'Build & tooling', 'Legacy lint rules.', 'prop-types rule flags TypeScript or modern code.', 'Turn off <code>react/prop-types</code> when using TypeScript; name components.', '', 'typescript'),
    er('ESLint: React Hook "useX" is called conditionally (react-hooks/rules-of-hooks)', 'Build & tooling', 'Hook call under a condition.', 'Hook inside if/loop/after return/callback.', 'Restructure so hooks run unconditionally.', '', 'ref-hooks'),
    er('Warning: ReactDOM.render is no longer supported in React 18 / ReactDOM.render is not a function (19)', 'Build & tooling', 'Legacy root API.', 'Old entry file; removed in 19.', 'Use <code>createRoot(el).render(&lt;App /&gt;)</code>.', `import { createRoot } from 'react-dom/client';
createRoot(document.getElementById('root')).render(<App />);`, 'react-19'),
    er('Target container is not a DOM element', 'Build & tooling', 'createRoot got null.', 'No element with that id in <code>index.html</code>, or script runs before the element exists.', 'Check the id; load the script at the end of body or with <code>type="module"</code>.', '', 'react-intro'),
    er('Warning: Failed prop type / defaultProps will be removed from function components', 'Build & tooling', 'Legacy prop APIs.', 'Using <code>propTypes</code> or <code>defaultProps</code> on function components.', 'Use TypeScript and default parameter values.', `function Btn({ size = 'md' }) {}`, 'react-19'),
    er('Warning: Using UNSAFE_componentWillMount in strict mode / findDOMNode is deprecated', 'Build & tooling', 'Legacy lifecycle usage, often from old libraries.', 'Dependency uses removed APIs.', 'Upgrade the library or replace it; removed APIs fail in 19.', '', 'react-19'),
    er('npm ERR! ERESOLVE unable to resolve dependency tree (peer react@"^18" required)', 'Build & tooling', 'A package does not support your React version.', 'Peer range excludes React 19.', 'Upgrade the library; use <code>overrides</code> or <code>--legacy-peer-deps</code> only temporarily and test.', '', 'tooling'),
    er('JavaScript heap out of memory (during build)', 'Build & tooling', 'Build ran out of memory.', 'Huge dependency graph, source maps, or a leak in a plugin.', 'Increase <code>NODE_OPTIONS=--max-old-space-size=4096</code>, disable source maps in CI, split bundles.', '', 'deploy'),
    // Network
    er('Access to fetch at \'…\' from origin \'…\' has been blocked by CORS policy', 'Network & CORS', 'The browser blocked a cross-origin response.', 'The API did not send <code>Access-Control-Allow-Origin</code> (or allowed methods/headers) for your origin. CORS is enforced by browsers and configured on the <b>server</b>.', 'Configure CORS on the API for your exact origin (no wildcard with credentials), answer <code>OPTIONS</code> preflight. In development use the Vite <code>server.proxy</code>. Never disable CORS in the browser as a fix.', `// vite.config.js
server: { proxy: { '/api': 'http://localhost:5000' } }`, 'data-fetching'),
    er('Unexpected token \'<\', "<!doctype "... is not valid JSON', 'Network & CORS', 'You parsed HTML as JSON.', 'The URL returned <code>index.html</code> (404 fallback, wrong base URL, dev server routing) instead of JSON.', 'Check the request URL in the Network tab, the base path, and response status; check <code>res.ok</code> before <code>res.json()</code>.', '', 'data-fetching'),
    er('TypeError: Failed to fetch', 'Network & CORS', 'The request never completed.', 'Offline, DNS, mixed content (HTTP from HTTPS), CORS block, certificate error, or ad blocker.', 'Open DevTools Network and Console; fix the underlying cause. Show an error state and offer retry.', '', 'data-fetching'),
    er('Mixed Content: The page was loaded over HTTPS, but requested an insecure resource', 'Network & CORS', 'HTTP call from an HTTPS page.', 'API URL uses <code>http://</code>.', 'Use HTTPS endpoints.', '', 'deploy'),
    er('404 on refresh of a client route (Cannot GET /dashboard)', 'Network & CORS', 'Server does not know SPA routes.', 'Host serves files; <code>/dashboard</code> is not a file.', 'Configure a fallback to <code>index.html</code> (Azure Static Web Apps <code>navigationFallback</code>, Netlify <code>_redirects</code>, nginx <code>try_files</code>).', '', 'deploy'),
    er('Blank page after deploy (assets 404 / wrong base path)', 'Network & CORS', 'App served from a subpath.', 'Build assumes <code>/</code> but the site lives at <code>/app/</code>.', 'Set <code>base</code> in Vite config and <code>basename</code> in the router.', '', 'deploy'),
    // Boundaries & suspense
    er('A component suspended while responding to synchronous input', 'Suspense & errors', 'Suspended without a transition.', 'A synchronous update (like a click) rendered something that suspends and no boundary above... (React 18 behaviour).', 'Wrap the update in <code>startTransition</code> or add a <code>Suspense</code> boundary.', '', 'suspense-errors'),
    er('A React component suspended while rendering, but no fallback UI was specified', 'Suspense & errors', 'No Suspense boundary above.', '<code>lazy</code> or <code>use</code> without <code>Suspense</code>.', 'Wrap in <code>&lt;Suspense fallback=...&gt;</code>.', '', 'suspense-errors'),
    er('The above error occurred in the &lt;X&gt; component. Consider adding an error boundary', 'Suspense & errors', 'Uncaught render error.', 'Something threw during render; with no boundary React unmounts the whole tree (white screen).', 'Add an Error Boundary (<code>react-error-boundary</code>) at route and widget level; log through <code>onCaughtError</code>.', '', 'suspense-errors'),
    er('Uncaught ChunkLoadError / Failed to fetch dynamically imported module', 'Suspense & errors', 'A lazy chunk could not load.', 'New deploy removed old chunk files while a user still had the old HTML, or network failed.', 'Retry the import, reload the page on this error, keep old assets for a while after deploys, wrap <code>lazy</code> in an Error Boundary.', '', 'performance'),
    er('Uncaught Error: Minified React error #XXX', 'Suspense & errors', 'Production build shortens messages.', 'Production bundles replace long messages with a number and URL to save bytes.', 'Open the link in the message (react.dev/errors/NNN) to read the full text, or reproduce in development mode.', '', 'ref-hooks'),
    // TypeScript & testing
    er('TS2786: \'X\' cannot be used as a JSX component. Its return type is not a valid JSX element', 'TypeScript', 'Types mismatch between @types/react versions.', 'Multiple <code>@types/react</code> versions or a component returning <code>undefined</code>/<code>void</code>.', 'Dedupe types (<code>overrides</code>), update <code>@types/react</code> to match React, return JSX or null.', '', 'typescript'),
    er('TS2322: Type \'string | undefined\' is not assignable to type \'string\' (props)', 'TypeScript', 'Optional value passed to required prop.', 'Strict mode flags possibly undefined values.', 'Narrow with a check, provide a default <code>value ?? \'\'</code>, or make the prop optional.', '', 'typescript'),
    er('Property \'x\' does not exist on type \'EventTarget\'', 'TypeScript', 'Event typing.', '<code>e.target</code> is a generic EventTarget.', 'Use <code>e.currentTarget</code> with typed handlers: <code>React.ChangeEvent&lt;HTMLInputElement&gt;</code>.', `const onChange = (e: React.ChangeEvent<HTMLInputElement>) => setV(e.target.value);`, 'typescript'),
    er('Warning: An update to X inside a test was not wrapped in act(...)', 'Testing', 'State update outside act.', 'Async update happened after the test finished interacting or you used raw timers.', 'Use <code>await screen.findBy...</code> / <code>waitFor</code>, <code>userEvent</code>, and flush timers inside <code>act</code>.', `await screen.findByText('Saved');`, 'testing'),
    er('TestingLibraryElementError: Unable to find an element with the text', 'Testing', 'Query did not match.', 'Element renders later, text is split across nodes, or wrong role/name.', 'Use <code>findBy</code> for async, query by role with name, check <code>screen.debug()</code>.', '', 'testing'),
    er('ReferenceError: IS_REACT_ACT_ENVIRONMENT / TextEncoder is not defined (jest)', 'Testing', 'Test environment lacks globals.', 'jsdom lacks some browser/Node globals.', 'Polyfill in setup file or use <code>vitest</code> with <code>jsdom</code>/<code>happy-dom</code>; set <code>globalThis.IS_REACT_ACT_ENVIRONMENT = true</code> when not using Testing Library.', '', 'testing'),
    er('Warning: Each child in a list... in tests with snapshot mismatch', 'Testing', 'Snapshots capturing unstable output.', 'Generated ids or dates in snapshots.', 'Mock time and ids; prefer role-based assertions over snapshots.', '', 'testing'),
  ];

  BOOK.add({
    id: 'ref-errors', part: 19, order: 3, icon: '🩺', minutes: 25,
    title: 'Common React errors & warnings, decoded',
    tagline: 'Paste the message, find the cause and the fix. 60+ errors from rendering to hydration to builds.',
    summary: `React error messages are long, but they are usually precise. This chapter teaches how to read them, and the Catalog tab decodes more than 60 common errors and warnings: what causes each one and the smallest fix, with before/after code where it helps.`,
    analogy: `An error message is like a car dashboard light. It does not say "the engine is broken"; it says "look here". Learn what each light means and you fix things in minutes instead of hours.`,
    points: [
      `Read the <b>first line</b> of the message and the first stack frame in <b>your</b> code, not in node_modules.`,
      `Development builds give full messages; production builds minify them to <code>Minified React error #NNN</code>. Look it up at react.dev/errors.`,
      `Warnings (yellow) are bugs waiting to happen; fix them before they become errors.`,
      `Most errors fall into six groups: keys/rendering, hooks, state loops, forms, hydration, build/network.`,
      `React DevTools shows the component stack and props/state at the moment of failure.`,
      `Add Error Boundaries and <code>onCaughtError</code> logging so users never see a blank page.`,
    ],
    read: [
      { h: 'How to read a React error', p: `<ol><li><b>Message:</b> the first sentence names the rule that was broken.</li><li><b>Component stack:</b> "The above error occurred in the &lt;Cart&gt; component" tells where.</li><li><b>JS stack:</b> find the first line inside your <code>src/</code> folder.</li><li><b>Reproduce small:</b> remove code until the error disappears.</li><li><b>Search the exact message</b> (without your names) in this catalog or react.dev.</li></ol>` },
      { h: 'Minified errors and the error decoder', p: `In production React prints <code>Minified React error #418; visit https://react.dev/errors/418 for the full message</code>. The page expands the text and fills in the arguments from the URL. Common numbers you will see: hydration mismatch errors (about 418, 423, 425 in React 18 era; numbers can change between versions), and invalid hook call. To debug properly, reproduce the issue in a development build or enable source maps so the stack is readable.` },
      { h: 'DevTools and Strict Mode', p: `Install <b>React Developer Tools</b>. The <b>Components</b> tab lets you inspect props, state and hooks; the <b>Profiler</b> shows why a component rendered. <b>Strict Mode</b> deliberately renders twice in development and runs effects twice: it is the reason many bugs appear "only in dev", and it is catching real impurity. Turning it off hides the bug, it does not remove it.` },
      { h: 'Error Boundaries in practice', p: `A render error unmounts the whole tree unless an Error Boundary catches it. Boundaries do <b>not</b> catch errors in event handlers, async code or the server. Use <code>react-error-boundary</code>, place one at the app root and around risky widgets, and report errors via <code>onCaughtError</code> / <code>onUncaughtError</code> (React 19 root options) or Sentry.` },
      { h: 'Build, CORS and framework errors', p: `Not every red message is React's. <b>CORS</b> errors come from the browser and are fixed on the server. <b>Module not found</b> comes from the bundler: check path, case and installed packages. <b>Next.js</b> errors about Client/Server boundaries come from the <code>'use client'</code> rules. <b>ESLint</b> messages with a rule name in brackets (react-hooks/exhaustive-deps) can be looked up by that name.` },
      { h: 'A debugging routine that works', p: `<ul><li>Is it a <b>warning</b> or an <b>error</b>? Fix warnings first.</li><li>Does it happen in dev only, prod only, or after SSR? That points to Strict Mode, minification or hydration.</li><li>Add <code>console.log</code> at the top of the component to count renders.</li><li>Check the Network tab for failed requests before blaming React.</li><li>Use "git bisect" if it started after a recent change.</li></ul>` },
    ],
    terms: [
      ['Error Boundary', 'A class component with <code>getDerivedStateFromError</code> that shows a fallback UI when a child throws during render.'],
      ['Component stack', 'The list of components leading to an error, shown in React error logs.'],
      ['Minified error', 'Short production error code that links to the full message.'],
      ['Hydration mismatch', 'Server HTML and first client render differ.'],
      ['CORS', 'Browser rule that blocks cross-origin responses unless the server allows them.'],
      ['Preflight', 'An automatic OPTIONS request the browser sends before some cross-origin requests.'],
      ['Stale closure', 'A function using old values captured from an earlier render.'],
      ['Strict Mode', 'Development tool that double-invokes rendering and effects.'],
      ['Source map', 'File mapping minified code back to your source for readable stacks.'],
      ['act()', 'Test helper that flushes React updates before assertions.'],
    ],
    links: [['React error decoder', 'https://react.dev/errors'], ['Rules of React', 'https://react.dev/reference/rules'], ['Error boundaries', 'https://react.dev/reference/react/Component#catching-rendering-errors-with-an-error-boundary'], ['react-error-boundary', 'https://github.com/bvaughn/react-error-boundary'], ['MDN: CORS', 'https://developer.mozilla.org/docs/Web/HTTP/CORS']],
    quiz: [
      { q: '"Too many re-renders" most often comes from?', a: ['Slow network', 'Calling a state setter during render, e.g. onClick={setX(1)}', 'Missing key', 'Using fetch'], c: 1, why: 'The setter runs immediately in render and triggers another render.' },
      { q: 'Who fixes a CORS error?', a: ['The React component', 'The server (API) configuration', 'The browser flag', 'ESLint'], c: 1, why: 'The server must send the right Access-Control-Allow-* headers; a dev proxy only avoids it locally.' },
      { q: 'Best fix for hydration mismatch caused by Date.now()?', a: ['suppress all warnings', 'Compute it in useEffect or pass it from the server', 'Use class components', 'Disable SSR globally'], c: 1, why: 'The first client render must equal server HTML.' },
      { q: 'Why does an async useEffect callback warn?', a: ['effects are slow', 'It returns a Promise instead of a cleanup function', 'async is not supported in JS', 'It needs a key'], c: 1, why: 'Effects must return nothing or a function.' },
      { q: '"Rendered more hooks than during the previous render" means?', a: ['Too many components', 'Hooks were skipped or added conditionally', 'You forgot memo', 'Context missing'], c: 1, why: 'Hooks must be called in the same order every render.' },
      { q: 'Do Error Boundaries catch errors in event handlers?', a: ['Yes', 'No, only render/lifecycle errors', 'Only in production', 'Only async'], c: 1, why: 'Use try/catch in handlers.' },
      { q: 'What should you do with "Minified React error #NNN"?', a: ['Ignore', 'Open react.dev/errors/NNN or reproduce in dev', 'Reinstall node', 'Switch libraries'], c: 1, why: 'The link expands the full message.' },
    ],
    catalog: {
      intro: `Search by a word from the message (key, hydration, hook, CORS, Module not found). Open a card for the <b>cause</b> and the <b>fix</b>.`,
      groupBy: 'cat', filters: ['cat'], filterLabels: { cat: 'Area' },
      fields: [['cause', 'Why it happens'], ['fix', 'How to fix it']],
      note: `Message wording changes between React, Next.js and Vite versions. Match by the key phrase, not the exact text.`,
      items: E,
    },
    related: ['ref-hooks', 'suspense-errors', 'testing'],
  });

})();
