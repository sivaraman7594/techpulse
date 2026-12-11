BOOK.add({
  id: 'react-19', part: 12, order: 1, icon: '🆕', minutes: 40,
  title: 'React 19 and what is new',
  tagline: 'Actions, form hooks, use(), ref as a prop, document metadata, the Compiler, and how to upgrade.',
  summary: 'React 19 (December 2024) turns the most common app chore, <b>"submit data, show pending, handle errors, update the UI"</b>, into built-in features called <b>Actions</b>. It also removes boilerplate (<code>forwardRef</code>, <code>Context.Provider</code>, manual <code>&lt;head&gt;</code> handling) and deletes old APIs. React 19.1 and 19.2 added more on top. This chapter is the one-stop map of what changed and how to move an 18 app forward.',
  analogy: 'React 18 was a shop where you built the billing counter yourself: a till for the "pending" state, a bin for errors, a notice board for rollbacks. React 19 gives you a ready-made counter: you hand over the order function and the shop tracks pending, errors and the result for you.',
  points: [
    '<b>Actions</b> = functions (often async) you pass to <code>&lt;form action={fn}&gt;</code> or call inside a transition. React tracks pending state, errors and optimistic updates for you.',
    '<b>New hooks</b>: <code>useActionState</code>, <code>useFormStatus</code>, <code>useOptimistic</code>, and the new API <code>use()</code> (read a promise or context, even inside <code>if</code>).',
    '<b>ref is a normal prop</b> for function components, so <code>forwardRef</code> is no longer needed. Ref callbacks can return a cleanup function.',
    '<b>Render <code>&lt;Context value={...}&gt;</code></b> directly; <code>&lt;Context.Provider&gt;</code> still works but is on its way out.',
    '<b>Document metadata</b>: <code>&lt;title&gt;</code>, <code>&lt;meta&gt;</code> and <code>&lt;link&gt;</code> inside any component are hoisted into <code>&lt;head&gt;</code>. Stylesheets and async scripts get de-duplication and ordering.',
    '<b>Removed</b>: <code>propTypes</code>, <code>defaultProps</code> on function components, string refs, legacy context, <code>ReactDOM.render</code>, <code>hydrate</code>, <code>findDOMNode</code>.',
    '<b>React Compiler 1.0</b> (a separate build-time tool) memoizes for you, so you write far fewer <code>useMemo</code>/<code>useCallback</code>.',
    'Upgrade path: go to <b>18.3</b> first (it logs warnings for everything removed in 19), run the codemods, then move to 19.',
  ],
  read: [
    { h: 'The big idea: Actions', p: `
      <p>Before 19 every mutation looked the same: a <code>pending</code> state, an <code>error</code> state, a <code>try/catch</code>, and a race when the user clicks twice. React 19 calls an async function wrapped in a <b>transition</b> an <b>Action</b> and manages the lifecycle:</p>
      <ul>
        <li><b>Pending</b> – true from the moment the Action starts until its updates are committed.</li>
        <li><b>Errors</b> – a thrown error goes to the nearest Error Boundary; or you return the error as state (<code>useActionState</code>).</li>
        <li><b>Optimistic updates</b> – show the expected result at once (<code>useOptimistic</code>) and snap back if the Action fails.</li>
        <li><b>Forms</b> – pass a function to <code>&lt;form action&gt;</code>; after a successful Action React <b>resets uncontrolled fields</b>.</li>
      </ul>
<pre><code>// React 18 style: manual
const [pending, setPending] = useState(false);
const [error, setError] = useState(null);
async function onSubmit(e) {
  e.preventDefault();
  setPending(true);
  try { await saveName(name); } catch (err) { setError(err.message); }
  setPending(false);
}

// React 19: startTransition accepts async functions
const [isPending, startTransition] = useTransition();
function onSave() {
  startTransition(async () =&gt; {
    const err = await saveName(name);
    if (err) setError(err);
  });
}</code></pre>
      <p class="note">An Action is just a function. Where it runs (browser, or a server through a Server Function) is a separate choice. See the Server Components chapter.</p>` },
    { h: 'useActionState, useFormStatus, form actions', p: `
      <p><code>useActionState(action, initialState)</code> returns <code>[state, formAction, isPending]</code>. Your action receives <code>(previousState, formData)</code> and returns the <b>next state</b>.</p>
<pre><code>import { useActionState } from 'react';

async function addToCart(prev, formData) {
  const qty = Number(formData.get('qty'));
  if (qty &lt; 1) return { ok: false, message: 'Quantity must be at least 1' };
  await api.addToCart(formData.get('sku'), qty);
  return { ok: true, message: 'Added to cart' };
}

function AddToCart({ sku }) {
  const [state, formAction, isPending] = useActionState(addToCart, { ok: null, message: '' });
  return (
    &lt;form action={formAction}&gt;
      &lt;input type="hidden" name="sku" value={sku} /&gt;
      &lt;input name="qty" type="number" defaultValue="1" /&gt;
      &lt;button disabled={isPending}&gt;{isPending ? 'Adding…' : 'Add'}&lt;/button&gt;
      {state.message &amp;&amp; &lt;p role="status"&gt;{state.message}&lt;/p&gt;}
    &lt;/form&gt;
  );
}</code></pre>
      <p><code>useFormStatus()</code> (from <code>react-dom</code>) lets a <b>child</b> of a form read <code>{ pending, data, method, action }</code> without prop drilling. It only works in a component <b>rendered inside</b> the <code>&lt;form&gt;</code>.</p>
<pre><code>import { useFormStatus } from 'react-dom';
function SubmitButton({ children }) {
  const { pending } = useFormStatus();
  return &lt;button type="submit" disabled={pending}&gt;{pending ? 'Please wait…' : children}&lt;/button&gt;;
}</code></pre>
      <p>Also new: <code>formAction</code> on buttons gives a second action per form. Because forms use plain <code>FormData</code>, a form posting to a Server Function can work <b>before JavaScript loads</b>.</p>` },
    { h: 'useOptimistic', p: `
      <p><code>useOptimistic(realState, reducer?)</code> returns <code>[optimisticState, addOptimistic]</code>. While an Action runs, <code>optimisticState</code> shows your temporary value; when the Action ends (success or failure) React goes back to <code>realState</code>. A failed save therefore <b>rolls back automatically</b>.</p>
<pre><code>function Messages({ messages, sendMessage }) {
  const [optimistic, addOptimistic] = useOptimistic(
    messages,
    (current, text) =&gt; [...current, { id: 'tmp-' + text, text, sending: true }]
  );
  async function action(formData) {
    const text = formData.get('text');
    addOptimistic(text);          // appears instantly
    await sendMessage(text);      // real data replaces it when done
  }
  return (
    &lt;&gt;
      &lt;ul&gt;{optimistic.map(m =&gt; &lt;li key={m.id} style={{ opacity: m.sending ? 0.5 : 1 }}&gt;{m.text}&lt;/li&gt;)}&lt;/ul&gt;
      &lt;form action={action}&gt;&lt;input name="text" /&gt;&lt;button&gt;Send&lt;/button&gt;&lt;/form&gt;
    &lt;/&gt;
  );
}</code></pre>
      <p class="note"><code>addOptimistic</code> must be called <b>inside an Action</b> (a form action or a transition).</p>` },
    { h: 'use(): read a promise or context during render', p: `
      <p><code>use</code> is not a hook: you may call it inside <code>if</code>, loops and after early returns. It accepts:</p>
      <ul>
        <li><b>A promise</b> – React <b>suspends</b> the component until it resolves (nearest <code>&lt;Suspense&gt;</code> shows its fallback). A rejected promise goes to the nearest Error Boundary.</li>
        <li><b>A context</b> – like <code>useContext</code>, but allowed after a condition.</li>
      </ul>
<pre><code>// the promise must be STABLE across renders: create it outside render
function Comments({ commentsPromise }) {
  const comments = use(commentsPromise);
  return &lt;ul&gt;{comments.map(c =&gt; &lt;li key={c.id}&gt;{c.text}&lt;/li&gt;)}&lt;/ul&gt;;
}
function Post({ id }) {
  const commentsPromise = fetchComments(id);   // started once, passed down
  return &lt;Suspense fallback={&lt;p&gt;Loading…&lt;/p&gt;}&gt;&lt;Comments commentsPromise={commentsPromise} /&gt;&lt;/Suspense&gt;;
}</code></pre>
      <p class="note"><b>Do not create the promise inside the Client Component that calls <code>use</code></b>: it is re-created every render and loops. Pass it from a parent, a router loader, a Server Component, or a cache library. Do not wrap <code>use</code> in <code>try/catch</code>; use an Error Boundary.</p>` },
    { h: 'Smaller but daily changes', p: `
      <table><tr><th>Change</th><th>Before (18)</th><th>Now (19)</th></tr>
      <tr><td>ref as prop</td><td><code>forwardRef((props, ref) =&gt; …)</code></td><td><code>function Input({ ref, ...props })</code>; <code>forwardRef</code> still works</td></tr>
      <tr><td>ref cleanup</td><td>callback ref called with <code>null</code></td><td>callback ref may <b>return a cleanup function</b></td></tr>
      <tr><td>Context provider</td><td><code>&lt;Ctx.Provider value=…&gt;</code></td><td><code>&lt;Ctx value=…&gt;</code></td></tr>
      <tr><td>Page title and meta</td><td>react-helmet or effects</td><td>render <code>&lt;title&gt;</code>, <code>&lt;meta&gt;</code>, <code>&lt;link&gt;</code> anywhere; hoisted to <code>&lt;head&gt;</code></td></tr>
      <tr><td>Stylesheets</td><td>manual order</td><td><code>&lt;link rel="stylesheet" href="…" precedence="default" /&gt;</code>: ordered and de-duplicated</td></tr>
      <tr><td>Async scripts</td><td>duplicates possible</td><td><code>&lt;script async src="…" /&gt;</code> anywhere; loaded once</td></tr>
      <tr><td>Preloading</td><td>manual tags</td><td><code>prefetchDNS</code>, <code>preconnect</code>, <code>preload</code>, <code>preinit</code> (and module versions) from <code>react-dom</code></td></tr>
      <tr><td>Custom elements</td><td>attributes only</td><td>full support: props set as properties when they exist</td></tr>
      <tr><td>Hydration errors</td><td>several vague messages</td><td>one message with a <b>diff</b></td></tr>
      <tr><td>Error reporting</td><td>errors re-thrown</td><td><code>createRoot(el, { onCaughtError, onUncaughtError, onRecoverableError })</code></td></tr></table>
<pre><code>// ref as a prop, with cleanup
function TextField({ ref, label, ...rest }) {
  return &lt;label&gt;{label}&lt;input ref={ref} {...rest} /&gt;&lt;/label&gt;;
}
&lt;div ref={(node) =&gt; {
  const obs = new ResizeObserver(() =&gt; {});
  obs.observe(node);
  return () =&gt; obs.disconnect();   // runs on unmount
}} /&gt;</code></pre>
      <p>Third-party scripts or browser extensions that add tags to <code>&lt;head&gt;</code>/<code>&lt;body&gt;</code> no longer cause hydration mismatches.</p>` },
    { h: 'React 19.1 and 19.2 additions', p: `
      <ul>
        <li><b>19.1</b> – better Suspense behaviour during hydration, <b>Owner Stack</b> in development (which component <i>rendered</i> the broken one), Server Components fixes.</li>
        <li><b>19.2</b> – <code>&lt;Activity&gt;</code> (hide UI but keep its state; <code>mode="hidden"</code>), <code>useEffectEvent</code> (effect logic that sees the latest values without being a dependency), <code>cacheSignal</code> (Server Components), Chrome DevTools Performance Tracks, partial pre-rendering support for frameworks.</li>
        <li><b>eslint-plugin-react-hooks 6</b> – recommended config includes Compiler-based rules.</li>
      </ul>
<pre><code>// useEffectEvent (19.2): onVisit sees fresh 'theme' but does not re-run the effect
const onVisit = useEffectEvent((url) =&gt; log(url, theme));
useEffect(() =&gt; { onVisit(page.url); }, [page.url]);</code></pre>
      <p class="note">Check react.dev/blog before relying on a 19.x feature: frameworks may pin an older React.</p>` },
    { h: 'What was removed and how to replace it', p: `
      <table><tr><th>Removed in 19</th><th>Replace with</th></tr>
      <tr><td><code>propTypes</code> (silently ignored)</td><td>TypeScript, or a runtime schema like Zod</td></tr>
      <tr><td><code>defaultProps</code> on function components</td><td>default parameters: <code>function Btn({ size = 'md' })</code> (classes keep it)</td></tr>
      <tr><td>String refs</td><td><code>useRef</code> / callback refs</td></tr>
      <tr><td>Legacy context (<code>contextTypes</code>, <code>getChildContext</code>)</td><td><code>createContext</code> + <code>useContext</code></td></tr>
      <tr><td><code>ReactDOM.render</code>, <code>hydrate</code>, <code>unmountComponentAtNode</code></td><td><code>createRoot</code>, <code>hydrateRoot</code>, <code>root.unmount()</code></td></tr>
      <tr><td><code>findDOMNode</code></td><td>a ref on the element</td></tr>
      <tr><td><code>act</code> from <code>react-dom/test-utils</code></td><td><code>import { act } from 'react'</code></td></tr>
      <tr><td><code>react-test-renderer</code> (deprecated)</td><td>React Testing Library</td></tr>
      <tr><td><code>createFactory</code>, module-pattern components, UMD builds</td><td>JSX, function components, ESM or a bundler</td></tr></table>
      <p>Behaviour changes: errors are no longer logged twice and are reported via the root error callbacks; <code>useRef()</code> now needs an argument in TypeScript; the <code>JSX</code> global namespace moved to <code>React.JSX</code> in types.</p>` },
    { h: 'Upgrading from 18 step by step', p: `
      <ol>
        <li><b>Go to 18.3.1 first.</b> It adds warnings for every API removed in 19. Fix them while still on 18.</li>
        <li>Use the <b>new JSX transform</b> (any Vite/Next setup does).</li>
        <li>Run codemods: <code>npx codemod@latest react/19/migration-recipe</code> and for TypeScript <code>npx types-react-codemod@latest preset-19 ./src</code>.</li>
        <li><code>npm i react@19 react-dom@19</code> and <code>npm i -D @types/react@19 @types/react-dom@19</code>. Upgrade libraries with old React peer ranges.</li>
        <li>Replace any <code>ReactDOM.render</code> with <code>createRoot</code>.</li>
        <li>Run tests, then smoke-test with StrictMode on.</li>
        <li>Optional: add the Compiler, then remove manual memoization only where you measured no regression.</li>
      </ol>
      <p class="note">If a library is not ready, npm <code>overrides</code> / yarn <code>resolutions</code> are a temporary bridge. Prefer upgrading the library.</p>` },
    { h: 'React Compiler', p: `
      <p>The <b>React Compiler</b> (stable 1.0 in October 2025) is a Babel plugin that inserts memoization automatically, at a finer level than hand-written <code>memo</code>/<code>useMemo</code>/<code>useCallback</code>. It does not change how React works; it skips work when inputs did not change. Your code must follow the Rules of React (pure render, no mutating props/state).</p>
<pre><code>npm i -D babel-plugin-react-compiler@latest
// vite.config.js
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
export default defineConfig({
  plugins: [react({ babel: { plugins: [['babel-plugin-react-compiler', {}]] } })],
});</code></pre>
      <ul>
        <li>Check readiness: <code>npx react-compiler-healthcheck@latest</code>; lint with <code>eslint-plugin-react-hooks</code>.</li>
        <li>Opt a component out with the <code>'use no memo'</code> directive; roll out gradually with <code>compilationMode: 'annotation'</code>.</li>
        <li>Works with React 17+ via <code>react-compiler-runtime</code>; best on 19.</li>
        <li>Keep manual <code>useMemo</code>/<code>useCallback</code> only for stable effect dependencies or measured expensive work.</li>
      </ul>` },
  ],
  terms: [
    ['Action', 'A function (sync or async) run inside a transition, usually from a form or event. React tracks its pending state and errors.'],
    ['Transition', 'A non-urgent update started with <code>startTransition</code>/<code>useTransition</code>. In 19 it can wrap async functions.'],
    ['useActionState', 'Hook returning <code>[state, formAction, isPending]</code>; the action gets <code>(prevState, formData)</code> and returns the next state.'],
    ['useFormStatus', 'Hook from <code>react-dom</code> that reads the pending status of the parent <code>&lt;form&gt;</code>.'],
    ['useOptimistic', 'Hook that shows a temporary value while an Action runs, then reverts to the real state.'],
    ['use()', 'API to read a promise (suspends) or context during render; may be called conditionally.'],
    ['FormData', 'Browser object holding the named fields of a form. Form Actions receive it.'],
    ['Hoisting', 'React moving <code>&lt;title&gt;</code>, <code>&lt;meta&gt;</code>, <code>&lt;link&gt;</code> into the document <code>&lt;head&gt;</code>.'],
    ['precedence', 'Prop on <code>&lt;link rel="stylesheet"&gt;</code> that lets React order and de-duplicate stylesheets.'],
    ['Ref callback cleanup', 'A function returned from a ref callback that React calls when the element is detached.'],
    ['Codemod', 'A script that rewrites source code automatically.'],
    ['React Compiler', 'Build-time tool that adds automatic memoization to components and hooks.'],
    ['Activity', 'React 19.2 component that hides UI while preserving its state and pausing its effects.'],
    ['useEffectEvent', 'React 19.2 hook for effect logic that reads the latest values without being a dependency.'],
    ['Owner Stack', 'Dev-only stack showing which components rendered another.'],
  ],
  links: [
    ['React 19 release post', 'https://react.dev/blog/2024/12/05/react-19'],
    ['React 19 upgrade guide', 'https://react.dev/blog/2024/04/25/react-19-upgrade-guide'],
    ['useActionState', 'https://react.dev/reference/react/useActionState'],
    ['useOptimistic', 'https://react.dev/reference/react/useOptimistic'],
    ['use', 'https://react.dev/reference/react/use'],
    ['React Compiler', 'https://react.dev/learn/react-compiler'],
    ['React 19.2 release post', 'https://react.dev/blog/2025/10/01/react-19-2'],
  ],
  related: ['server-components', 'forms', 'suspense-errors', 'memo-hooks', 'refs'],

  arch: [
    {
      id: 'action', title: 'A form Action with optimistic UI', vb: [360, 400],
      labels: { sent: 'submits', done: 'confirmed', waiting: 'waiting', retry: 'retries', dlq: 'rollbacks', failed: 'dropped' },
      desc: 'A user submits a form. The Action updates the optimistic UI at once and calls the server in parallel. When the server confirms, real state replaces the guess. If it fails, React rolls the optimistic value back.',
      normal: 'Normal day: every submit shows instantly and is confirmed a moment later.',
      zones: [{ label: 'Browser', x: 8, y: 66, w: 344, h: 160, tone: 'net' }, { label: 'Server', x: 180, y: 232, w: 172, h: 150, tone: 'ext' }],
      nodes: [
        { id: 'u', label: 'User', sub: 'submits form', icon: '🧑', x: 180, y: 36, kind: 'source', rate: 1.2,
          info: { what: 'Taps Save or presses Enter in a form with <code>action={fn}</code>.', breaks: ['Double submit: guard with <code>isPending</code>'] } },
        { id: 'act', label: 'Action', sub: 'useActionState', icon: '⚡', x: 180, y: 112, fanout: true, conc: 6, cap: 12,
          info: { what: 'Your async function, wrapped in a transition. It starts the optimistic update and the network call together.', how: ['<code>isPending</code> is true until the transition commits', 'Thrown errors go to an Error Boundary'], see: 'forms' } },
        { id: 'opt', label: 'Optimistic UI', sub: 'useOptimistic', icon: '✨', x: 90, y: 190, kind: 'store', conc: 10, cap: 30,
          info: { what: 'Shows the expected result instantly (greyed "sending" row).', how: ['Reverts to real state when the Action ends'] } },
        { id: 'api', label: 'Server / API', sub: 'save to DB', icon: '🌐', x: 270, y: 190, kind: 'ext', conc: 4, cap: 5, retries: 1, retryDelay: 1,
          info: { what: 'A Server Function or REST endpoint that saves the data.', breaks: ['Validation error', 'Network timeout', 'Server down'] } },
        { id: 'ok', label: 'Real state', sub: 'confirmed data', icon: '✅', x: 270, y: 290, kind: 'store', conc: 10, cap: 30,
          info: { what: 'State from the server replaces the optimistic copy.' } },
        { id: 'rb', label: 'Rollback', sub: 'error shown', icon: '↩️', x: 90, y: 290, kind: 'dlq', queue: true, qmax: 20,
          info: { what: 'The optimistic item disappears and the error message is shown.', breaks: ['If you forget to show the error, the entry just vanishes'] } },
      ],
      links: [
        { from: 'u', to: 'act', label: 'submit' },
        { from: 'act', to: 'opt', label: 'instant' },
        { from: 'act', to: 'api', label: 'await', sync: true },
        { from: 'api', to: 'ok', label: 'result' },
        { from: 'act', to: 'rb', fail: true, label: 'error', via: [[40,112],[40,290]] },
      ],
      scenarios: [
        { id: 'slow', label: 'Slow network', slow: { api: 0.15 }, desc: '<b>The server takes seconds.</b> The user still sees the new row immediately, but confirmations queue up. Make the pending style obvious.' },
        { id: 'apidown', label: 'Server error', down: ['api'], desc: '<b>The save fails.</b> Watch the amber retry, then red <b>rollbacks</b>: optimistic rows are removed and an error should be shown.' },
        { id: 'spam', label: 'Spam clicks x4', load: 4, desc: '<b>Impatient user.</b> Without <code>disabled={isPending}</code> you send duplicates; good UIs disable the button or de-duplicate on the server.' },
      ],
    },
  ],

  flows: [
    {
      title: 'What happens on submit', diagram: 'action',
      steps: [
        { t: 'The user submits', links: ['u>act'], d: '<p>The browser builds a <code>FormData</code>. React calls your action inside a transition and sets <code>isPending</code> to true.</p>' },
        { t: 'Optimistic update', links: ['act>opt'], d: '<p>Your action calls <code>addOptimistic(...)</code>. React re-renders at once with the temporary value.</p>', tip: 'Style optimistic rows lighter so users know they are not saved yet.' },
        { t: 'The real request', links: ['act>api'], d: '<p>The same action awaits the server call. <code>useFormStatus</code> in child buttons shows "Saving…".</p>' },
        { t: 'Success: real state replaces the guess', links: ['api>ok'], d: '<p>React commits the real state and drops the optimistic layer. Uncontrolled fields are reset.</p>' },
        { t: 'Failure: rollback', links: ['act>rb'], d: '<p>If the action throws, the optimistic value is discarded and the error reaches the nearest Error Boundary. If you <b>return</b> an error from <code>useActionState</code>, render it near the form.</p>', warn: 'Do not swallow errors silently: users must know their change was not saved.' },
      ],
    },
  ],

  options: {
    intro: 'Three ways to handle a form submit in 2026. They can be mixed in one app.',
    cols: ['', 'Form Action + useActionState', 'Controlled form + onSubmit', 'React Hook Form + Zod'],
    rows: [
      ['Best for', 'Simple to medium forms, Server Functions', 'Live validation, derived fields', 'Large forms, complex validation'],
      ['Pending / error', 'Built in', 'You write it', 'Library gives it'],
      ['Works before JS loads', 'Yes with Server Functions', 'No', 'No'],
      ['Field state in React', 'None (FormData)', 'Every keystroke', 'Minimal re-renders'],
      ['Extra dependency', 'None', 'None', 'Yes'],
      ['Optimistic UI', '<code>useOptimistic</code>', 'Manual', 'Manual or via a data library'],
    ],
    best: [
      { name: 'Form Action', when: 'Login, add to cart, comment box, settings: submit and show the result.' },
      { name: 'Controlled', when: 'You must react to each keystroke (password strength, live search, masks).' },
      { name: 'React Hook Form + Zod', when: 'Many fields, conditional sections, a schema shared with the server.' },
    ],
  },
  decide: {
    title: 'Which React 19 tool do I need?', start: 'q1',
    nodes: {
      q1: { q: 'What do you want to do?', a: [['Submit a form and show the result', 'q2'], ['Show a result before the server answers', 'rOpt'], ['Read async data while rendering', 'q3'], ['Set page title / meta tags', 'rMeta'], ['Fewer useMemo / useCallback', 'rComp']] },
      q2: { q: 'Does a child component (like a submit button) need to know the form is pending?', a: [['Yes', 'rStatus'], ['No, the form component is enough', 'rState']] },
      q3: { q: 'Is the promise created outside the component (router loader, parent, Server Component)?', a: [['Yes', 'rUse'], ['No, I fetch inside the component', 'rQuery']] },
      rOpt: { r: 'useOptimistic', why: 'Call it inside an Action. State reverts automatically after the Action ends.' },
      rMeta: { r: 'Render title, meta, link in the component', why: 'React 19 hoists them to the head. Keep react-helmet only for older versions.' },
      rComp: { r: 'React Compiler', why: 'Adds automatic memoization at build time. Follow the Rules of React.' },
      rStatus: { r: 'useFormStatus in the child + form action', why: 'The child must be rendered inside the form.' },
      rState: { r: 'useActionState', why: 'Gives state, formAction and isPending in one hook.' },
      rUse: { r: 'use(promise) inside Suspense', why: 'Wrap in Suspense and an Error Boundary. The promise must be stable.' },
      rQuery: { r: 'TanStack Query (or a framework loader)', why: 'Do not create promises during render yourself; use a cache that keeps them stable.' },
    },
  },

  playground: [
    {
      title: 'Optimistic list with rollback',
      desc: 'The idea of <code>useOptimistic</code>, written with React 18.3 hooks so it runs here. About one in three saves fails and rolls back.',
      try: ['Add several items quickly and watch the grey "sending" rows.', 'Change the failure rate to 0.7.', 'Disable the button while pending to stop duplicates.'],
      code: `const { useState, useTransition } = React;

const save = (text) => new Promise((res, rej) =>
  setTimeout(() => (Math.random() < 0.33 ? rej(new Error('Server said no')) : res(text)), 900));

function App() {
  const [items, setItems] = useState(['Milk']);
  const [pendingItems, setPending] = useState([]);
  const [error, setError] = useState('');
  const [text, setText] = useState('');
  const [isPending, startTransition] = useTransition();

  function add() {
    const t = text.trim(); if (!t) return;
    setText(''); setError('');
    const tmp = { id: Math.random(), t };
    setPending(p => [...p, tmp]);                       // optimistic
    startTransition(async () => {
      try { await save(t); setItems(i => [...i, t]); }   // real state
      catch (e) { setError(e.message + ': "' + t + '" was removed'); }
      setPending(p => p.filter(x => x.id !== tmp.id)); // optimistic layer ends
    });
  }
  return (
    <div style={{ fontFamily: 'sans-serif', padding: 12 }}>
      <input value={text} onChange={e => setText(e.target.value)} placeholder="New item" />
      <button onClick={add}>Add</button> {isPending && <small>saving...</small>}
      {error && <p style={{ color: 'crimson' }}>{error}</p>}
      <ul>
        {items.map(i => <li key={i}>{i}</li>)}
        {pendingItems.map(p => <li key={p.id} style={{ opacity: 0.45 }}>{p.t} (sending)</li>)}
      </ul>
    </div>
  );
}`,
    },
    {
      title: 'useActionState pattern',
      desc: 'An action that takes <code>(prevState, formData)</code> and returns the next state: the shape <code>useActionState</code> gives you in 19, built with 18.3 so you can run it.',
      try: ['Type a quantity below 1 to see validation.', 'Type 13 to trigger a simulated server error.', 'Return a count of successful adds.'],
      code: `const { useState } = React;

async function addToCart(prev, formData) {
  const qty = Number(formData.get('qty'));
  if (!(qty >= 1)) return { ok: false, message: 'Quantity must be at least 1', adds: prev.adds };
  await new Promise(r => setTimeout(r, 700));
  if (qty === 13) return { ok: false, message: 'Server error for 13 items', adds: prev.adds };
  return { ok: true, message: 'Added ' + qty + ' to cart', adds: prev.adds + 1 };
}

// tiny stand-in for useActionState (React 19 has it built in)
function useActionStateLite(action, initial) {
  const [state, setState] = useState(initial);
  const [pending, setPending] = useState(false);
  const run = async (formData) => {
    setPending(true);
    const next = await action(state, formData);
    setState(next); setPending(false);
  };
  return [state, run, pending];
}

function App() {
  const [state, run, pending] = useActionStateLite(addToCart, { ok: null, message: '', adds: 0 });
  return (
    <form style={{ fontFamily: 'sans-serif', padding: 12 }}
      onSubmit={e => { e.preventDefault(); run(new FormData(e.target)); }}>
      <input name="qty" type="number" defaultValue="1" />
      <button disabled={pending}>{pending ? 'Adding...' : 'Add to cart'}</button>
      <p role="status" style={{ color: state.ok === false ? 'crimson' : 'green' }}>{state.message}</p>
      <small>Successful adds: {state.adds}</small>
    </form>
  );
}`,
    },
    {
      title: 'Suspense with a promise (idea behind use)',
      desc: 'A tiny cache keeps the promise stable and the component "throws" it while pending: what <code>use()</code> does for you in 19.',
      try: ['Click Reload and note the fallback.', 'Change the delay.', 'Move the Suspense boundary higher.'],
      code: `const { Suspense, useState } = React;

const cache = new Map();
function read(key, ms) {
  if (!cache.has(key)) {
    const rec = { status: 'pending' };
    rec.promise = new Promise(r => setTimeout(r, ms)).then(
      () => { rec.status = 'done'; rec.value = 'Loaded "' + key + '" at ' + new Date().toLocaleTimeString(); });
    cache.set(key, rec);
  }
  const rec = cache.get(key);
  if (rec.status === 'pending') throw rec.promise;   // React 19: use(promise)
  return rec.value;
}

function Comments({ id }) { return <p>{read('comments-' + id, 1200)}</p>; }

function App() {
  const [id, setId] = useState(1);
  return (
    <div style={{ fontFamily: 'sans-serif', padding: 12 }}>
      <button onClick={() => setId(i => i + 1)}>Reload (new id)</button>
      <h4>Post {id}</h4>
      <Suspense fallback={<p>loading comments...</p>}>
        <Comments id={id} />
      </Suspense>
    </div>
  );
}`,
    },
  ],

  build: {
    intro: 'Build a small Vite + React 19 notes app with an Action, <code>useOptimistic</code>, a form status button, and the Compiler.',
    arch: 'Vite SPA → form action → fake API → list with optimistic rows → page title via <code>&lt;title&gt;</code>.',
    steps: [
      { t: 'Create the project', d: 'Vite gives a React 19 template.', shell: 'npm create vite@latest notes19 -- --template react\ncd notes19\nnpm install\nnpm ls react react-dom   # both should be 19.x' },
      { t: 'Turn on the React Compiler', d: 'Install the plugin and register it with the React plugin.', shell: 'npm i -D babel-plugin-react-compiler@latest eslint-plugin-react-hooks@latest',
        config: "// vite.config.js\nimport { defineConfig } from 'vite';\nimport react from '@vitejs/plugin-react';\n\nexport default defineConfig({\n  plugins: [react({ babel: { plugins: [['babel-plugin-react-compiler', {}]] } })],\n});" },
      { t: 'A fake API', d: 'A slow function that fails for text containing "fail".', code: "// src/api.js\nexport function saveNote(text) {\n  return new Promise((resolve, reject) => setTimeout(() => {\n    if (text.toLowerCase().includes('fail')) reject(new Error('Could not save'));\n    else resolve({ id: crypto.randomUUID(), text });\n  }, 800));\n}" },
      { t: 'The form with actions and optimistic UI', d: 'The button reads form status; the list shows the temporary note.', code: "// src/App.jsx\nimport { useState, useOptimistic, useActionState } from 'react';\nimport { useFormStatus } from 'react-dom';\nimport { saveNote } from './api.js';\n\nfunction Submit() {\n  const { pending } = useFormStatus();\n  return <button disabled={pending}>{pending ? 'Saving…' : 'Add note'}</button>;\n}\n\nexport default function App() {\n  const [notes, setNotes] = useState([]);\n  const [optimistic, addOptimistic] = useOptimistic(notes,\n    (cur, text) => [...cur, { id: 'tmp-' + text, text, sending: true }]);\n\n  const [error, formAction] = useActionState(async (_prev, formData) => {\n    const text = String(formData.get('text') || '').trim();\n    if (!text) return 'Write something first';\n    addOptimistic(text);\n    try {\n      const note = await saveNote(text);\n      setNotes(n => [...n, note]);\n      return '';\n    } catch (e) { return e.message; }\n  }, '');\n\n  return (\n    <main>\n      <title>{'Notes (' + optimistic.length + ')'}</title>\n      <form action={formAction}>\n        <input name=\"text\" placeholder=\"Type 'fail' to see a rollback\" />\n        <Submit />\n      </form>\n      {error && <p role=\"alert\">{error}</p>}\n      <ul>{optimistic.map(n => <li key={n.id} style={{ opacity: n.sending ? .5 : 1 }}>{n.text}</li>)}</ul>\n    </main>\n  );\n}" },
      { t: 'Test the behaviour', d: 'A Vitest + Testing Library test for the happy path (see the Testing chapter).', test: "// src/App.test.jsx\nimport { render, screen } from '@testing-library/react';\nimport userEvent from '@testing-library/user-event';\nimport { expect, test } from 'vitest';\nimport App from './App.jsx';\n\ntest('adds a note', async () => {\n  render(<App />);\n  await userEvent.type(screen.getByRole('textbox'), 'buy milk');\n  await userEvent.click(screen.getByRole('button', { name: /add note/i }));\n  expect(await screen.findByText('buy milk')).toBeInTheDocument();\n});" },
    ],
    verify: [
      'Typing "buy milk" shows the grey row immediately and the button says "Saving…" for about a second.',
      'Typing "fail" shows the row, then it disappears and the error appears.',
      'The browser tab title updates without any head library.',
      'React DevTools shows a "Memo" badge on compiled components.',
    ],
  },

  pitfalls: [
    { t: 'useFormStatus in the wrong place', symptom: '<code>pending</code> is always false.', cause: 'The hook is called in the same component that renders the <code>&lt;form&gt;</code>; it only reads a <i>parent</i> form.', fix: 'Move it into a child component (a <code>SubmitButton</code>) rendered inside the form.' },
    { t: 'Infinite loop with use()', symptom: 'The fallback flashes forever; endless requests.', cause: 'The promise is created inside a Client Component render, so every render makes a new one.', fix: 'Create it in a parent, a route loader, a Server Component, or a cache; or use TanStack Query.' },
    { t: 'Form fields reset unexpectedly', symptom: 'After a failed submit the typed text is gone.', cause: 'React 19 resets uncontrolled fields after the Action finishes.', fix: 'Return the submitted values in your state and use them as <code>defaultValue</code>, or use controlled inputs.' },
    { t: 'addOptimistic outside an Action', symptom: 'Warning in the console; the optimistic row never shows.', cause: 'Called from a plain click handler.', fix: 'Wrap in <code>startTransition</code> or call it inside the form action.' },
    { t: 'Upgrading straight from 17 or early 18', symptom: 'Dozens of errors at once.', cause: 'Removed APIs and old library peer dependencies.', fix: 'Go to 18.3 first, fix warnings, run codemods, then 19.' },
    { t: 'Old libraries break on ref and context changes', symptom: 'Peer dependency errors or <code>element.ref</code> warnings.', cause: 'The library reads <code>element.ref</code> (now <code>element.props.ref</code>) or uses removed internals.', fix: 'Upgrade the library; use overrides as a stop-gap.' },
    { t: 'Compiler bails out silently', symptom: 'No "Memo" badge on a component; still slow.', cause: 'The component breaks the Rules of React (mutating props, reading refs in render).', fix: 'Run the ESLint rules from <code>eslint-plugin-react-hooks</code> and fix what they flag.' },
    { t: 'Metadata from two sources', symptom: 'Two <code>&lt;title&gt;</code> tags or flickering titles.', cause: 'react-helmet and native tags both active.', fix: 'Remove the old library.' },
  ],

  checklist: [
    'On React 18.3.1 first, with zero deprecation warnings, before bumping to 19.',
    'Codemods run: React 19 migration recipe and types-react-codemod for TypeScript.',
    '<code>@types/react</code> and <code>@types/react-dom</code> upgraded to 19.',
    'No <code>ReactDOM.render</code>, <code>propTypes</code>, string refs or legacy context left.',
    'Every form that mutates data has pending state and a visible error path.',
    'Optimistic updates always have a rollback message.',
    'Promises passed to <code>use()</code> are created outside render.',
    'Third-party UI libraries checked for React 19 support.',
    'Compiler adopted gradually and verified with the healthcheck and ESLint rules.',
  ],
  quiz: [
    { q: 'Where must a component calling <code>useFormStatus</code> be rendered?', a: ['Anywhere in the app', 'Inside the form whose status it reads', 'Only in a Server Component', 'Outside the form'], c: 1, why: 'It reads the status of its parent form.' },
    { q: 'What does <code>useActionState</code> return?', a: ['[value, setValue]', '[state, formAction, isPending]', '[data, error]', '[promise, resolve]'], c: 1, why: 'State, an action for the form, and a pending flag.' },
    { q: 'What happens to an optimistic value when the Action fails?', a: ['It stays forever', 'React reverts to the real state', 'The page reloads', 'It throws a TypeError'], c: 1, why: 'useOptimistic falls back to the real state after the Action ends.' },
    { q: 'Which is true for <code>use()</code>?', a: ['Top level only', 'It can be called inside an if statement', 'It only reads context', 'It replaces useEffect'], c: 1, why: 'Unlike hooks, use() may be called conditionally.' },
    { q: 'How do you give a function component a default prop value in 19?', a: ['defaultProps', 'propTypes', 'Default parameter values', 'getDefaultProps'], c: 2, why: 'defaultProps on function components was removed.' },
    { q: 'Safest first step when upgrading from 18 to 19?', a: ['Install 19 and fix errors', 'Upgrade to 18.3.1 and fix its warnings', 'Rewrite with classes', 'Delete node_modules'], c: 1, why: '18.3 warns about everything 19 removes.' },
    { q: 'Do you still need <code>forwardRef</code> for new function components?', a: ['Yes, always', 'No, ref is a normal prop', 'Only with TypeScript', 'Only in Server Components'], c: 1, why: 'In 19 the ref arrives in props.' },
    { q: 'What does the React Compiler do?', a: ['Compiles TypeScript', 'Adds automatic memoization', 'Bundles code', 'Renders on the server'], c: 1, why: 'It is a Babel plugin that inserts memoization.' },
  ],
});

BOOK.add({
  id: 'server-components', part: 12, order: 2, icon: '🖥️', minutes: 45,
  title: 'Server Components and Server Functions',
  tagline: 'Components that run only on the server, the use client / use server boundaries, streaming, and caching.',
  summary: '<b>React Server Components (RSC)</b> are components that run <b>only on the server</b> (at build time or per request). They can read a database directly and send the browser <b>no JavaScript for themselves</b>, only their output. <b>Client Components</b> are the ones you already know: they hydrate and handle clicks. The skill is choosing where the line between them goes.',
  analogy: 'A restaurant kitchen and a dining table. Server Components are the kitchen: they cook with ingredients (database, secrets) you never carry to the table. The customer gets a plated dish (a description of the UI). Client Components are the salt, pepper and menu on the table: small things the customer interacts with directly.',
  points: [
    'In frameworks that support RSC (Next.js App Router, React Router RSC support, others) <b>every component is a Server Component by default</b>.',
    '<code>\'use client\'</code> at the top of a file marks the <b>boundary</b>: that file and everything it imports ship to the browser.',
    '<code>\'use server\'</code> does <b>not</b> mean "Server Component". It marks <b>Server Functions</b>: functions that the client calls over the network.',
    'Props crossing from server to client must be <b>serializable</b>: strings, numbers, plain objects, arrays, Date, Map, Set, promises, JSX, and Server Functions. <b>Not</b> normal functions or class instances.',
    '<b>Streaming</b>: wrap slow parts in <code>&lt;Suspense&gt;</code>; the server sends the shell first and the slow parts later.',
    'A Server Function is a <b>public HTTP endpoint</b>. Authenticate, authorize and validate inside every one.',
    'RSC is <b>not required</b> to use React. A Vite SPA is still a perfectly good choice for many apps.',
  ],
  read: [
    { h: 'The problem RSC solves', p: `
      <p>A classic React single-page app downloads a JavaScript bundle, runs it, then fetches data, then renders. Everything you import (a markdown parser, a date library, a chart) is shipped to every visitor, even if it only formats text that never changes. And data fetching starts late: after the bundle arrives.</p>
      <p>RSC splits the tree in two worlds:</p>
      <table><tr><th></th><th>Server Component</th><th>Client Component</th></tr>
      <tr><td>Runs</td><td>On the server only (build or request time)</td><td>On the server for the first HTML (SSR), <b>and</b> in the browser</td></tr>
      <tr><td>Can</td><td><code>async/await</code>, read DB or files, use secrets, import huge libraries for free</td><td><code>useState</code>, <code>useEffect</code>, event handlers, browser APIs</td></tr>
      <tr><td>Cannot</td><td>State, effects, event handlers, browser APIs, context consumption with hooks</td><td>Read the database directly; use server-only secrets</td></tr>
      <tr><td>JS sent to browser</td><td><b>None</b> (only its output)</td><td>Its code and all imports</td></tr></table>
      <p>Server Components are <b>not</b> the same as SSR. SSR renders your normal components to HTML once so users see something early, then ships all the JS to hydrate. RSC decides <b>which components' code is shipped at all</b>. Frameworks combine both.</p>` },
    { h: 'A page that mixes both', p: `
<pre><code>// app/products/page.jsx   (Server Component: no directive needed)
import { db } from '@/lib/db';
import AddToCart from './AddToCart';          // a Client Component

export default async function ProductsPage() {
  const products = await db.product.findMany();   // runs on the server
  return (
    &lt;ul&gt;
      {products.map(p =&gt; (
        &lt;li key={p.id}&gt;
          {p.name}: ₹{p.price}
          &lt;AddToCart productId={p.id} /&gt;   {/* only the id crosses */}
        &lt;/li&gt;
      ))}
    &lt;/ul&gt;
  );
}

// app/products/AddToCart.jsx
'use client';
import { useState } from 'react';
export default function AddToCart({ productId }) {
  const [added, setAdded] = useState(false);
  return &lt;button onClick={() =&gt; setAdded(true)}&gt;{added ? 'Added' : 'Add'}&lt;/button&gt;;
}</code></pre>
      <p>The browser never receives <code>db</code> or the query. It receives the list's output plus the code of <code>AddToCart</code> only.</p>` },
    { h: 'Boundaries: use client and use server', p: `
      <ul>
        <li><code>'use client'</code> is a <b>module-level</b> directive at the very top of a file. It marks an <i>entry point</i> into client code. Components imported by that file are also client code, even without their own directive. You do not put it in every file.</li>
        <li>A Server Component <b>can import</b> a Client Component and render it.</li>
        <li>A Client Component <b>cannot import</b> a Server Component. But it can <b>receive one as <code>children</code> or another prop</b>, because the server already rendered it. This is the key composition trick.</li>
        <li><code>'use server'</code> at the top of a file, or inside an async function, marks <b>Server Functions</b>. A Client Component can call them like normal async functions; React makes a network request.</li>
      </ul>
<pre><code>// Client wrapper that keeps server content as children
'use client';
export default function Collapsible({ title, children }) {
  const [open, setOpen] = useState(false);
  return &lt;section&gt;&lt;button onClick={() =&gt; setOpen(!open)}&gt;{title}&lt;/button&gt;{open &amp;&amp; children}&lt;/section&gt;;
}

// Server Component using it
&lt;Collapsible title="Reviews"&gt;
  &lt;Reviews productId={id} /&gt;   {/* a Server Component, still rendered on the server */}
&lt;/Collapsible&gt;</code></pre>
      <p class="note"><b>Push \'use client\' down.</b> Put the boundary on the smallest interactive piece (a button, a search box), not on the page or layout. A boundary too high drags big libraries and static content into the bundle.</p>` },
    { h: 'What can cross the boundary (serialization)', p: `
      <p>The server sends the browser a stream called the <b>RSC payload</b>: a compact description of the rendered tree with <b>holes</b> where Client Components go (referenced by their bundle file) and the props for them. Props must be turned into text, so they must be serializable.</p>
      <table><tr><th>Can be a prop</th><th>Cannot be a prop</th></tr>
      <tr><td>string, number, boolean, null, undefined, bigint</td><td>normal functions and closures (<code>onClick={() =&gt; …}</code> from a Server Component)</td></tr>
      <tr><td>plain objects and arrays of serializable values</td><td>class instances, objects with methods</td></tr>
      <tr><td><code>Date</code>, <code>Map</code>, <code>Set</code>, typed arrays, <code>FormData</code></td><td>symbols (except registered ones), DOM nodes</td></tr>
      <tr><td>JSX / React elements (including Server Components)</td><td>Database connections, streams, secrets you must not leak</td></tr>
      <tr><td>Promises (read with <code>use</code> on the client)</td><td></td></tr>
      <tr><td>Server Functions (passed as references)</td><td></td></tr></table>
      <p><b>Everything you pass to a Client Component ends up in the page source</b>, readable by the user. Do not pass a whole user row if the client only needs the name. Use <code>import 'server-only'</code> in modules that must never reach the browser: the build fails if a Client Component imports them.</p>` },
    { h: 'Server Functions (and "Server Actions")', p: `
      <p>A <b>Server Function</b> is an async function marked <code>'use server'</code>. When used as a form <code>action</code> or inside a transition it is called a <b>Server Action</b>. The client gets an ID instead of the code; calling it sends a POST request.</p>
<pre><code>// app/actions.js
'use server';
import { z } from 'zod';
import { revalidatePath } from 'next/cache';
import { auth } from '@/lib/auth';

const Schema = z.object({ title: z.string().min(1).max(100) });

export async function createTodo(prevState, formData) {
  const session = await auth();                       // 1. who is calling?
  if (!session) return { error: 'Please sign in' };
  const parsed = Schema.safeParse({ title: formData.get('title') });   // 2. validate
  if (!parsed.success) return { error: 'Title is required' };
  await db.todo.create({ data: { title: parsed.data.title, userId: session.userId } });
  revalidatePath('/todos');                           // 3. refresh the cached page
  return { error: null };
}

// a Client Component
'use client';
import { useActionState } from 'react';
import { createTodo } from './actions';
export function NewTodo() {
  const [state, action, pending] = useActionState(createTodo, { error: null });
  return &lt;form action={action}&gt;&lt;input name="title" /&gt;&lt;button disabled={pending}&gt;Add&lt;/button&gt;{state.error}&lt;/form&gt;;
}</code></pre>
      <p>Bonus: a form that posts to a Server Function can work <b>before hydration</b> (progressive enhancement), because it is a normal HTML form submit.</p>` },
    { h: 'Streaming SSR and hydration', p: `
      <p>Without streaming the server must finish <b>all</b> data before sending any HTML: the slowest query decides the first byte. With <code>&lt;Suspense&gt;</code> the server sends the page shell and a fallback, and <b>streams</b> each slow part when its data is ready; the browser swaps it in.</p>
<pre><code>export default function Dashboard() {
  return (
    &lt;&gt;
      &lt;Header /&gt;                                  {/* instant */}
      &lt;Suspense fallback={&lt;Skeleton /&gt;}&gt;
        &lt;Revenue /&gt;                               {/* async Server Component, 2 s query */}
      &lt;/Suspense&gt;
      &lt;Suspense fallback={&lt;Skeleton /&gt;}&gt;
        &lt;RecentOrders /&gt;
      &lt;/Suspense&gt;
    &lt;/&gt;
  );
}</code></pre>
      <p><b>Hydration</b> attaches event handlers to the server-made HTML. React hydrates Suspense boundaries <b>independently</b>: it can make a part interactive as soon as its code arrives, and prioritises the part the user clicks. Only Client Components hydrate; Server Component output has nothing to hydrate. <b>Hydration mismatch</b> (server HTML differs from the first client render, e.g. <code>Date.now()</code> or <code>window</code> checks in render) logs an error; React 19 shows a diff.</p>` },
    { h: 'Caching and revalidation in Next.js (App Router)', p: `
      <p>Caching is framework behaviour, not part of React, and it has changed between Next.js versions. Keep these ideas:</p>
      <ul>
        <li><b>Static vs dynamic rendering</b>: a route with no request-specific data (cookies, headers, search params) can be rendered at build time and served from a CDN. Using a dynamic API makes it render per request.</li>
        <li><b>Next.js 15</b> stopped caching <code>fetch</code> and GET route handlers by default; you opt in (<code>cache: 'force-cache'</code> or <code>next: { revalidate: 60 }</code>). <b>Next.js 16</b> introduced <b>Cache Components</b>: you opt in with the <code>'use cache'</code> directive on a function/component and tune lifetime with <code>cacheLife</code>.</li>
        <li><b>Revalidate after a change</b>: <code>revalidatePath('/todos')</code> or <code>revalidateTag('todos')</code> inside a Server Function; time-based with <code>revalidate</code> (ISR).</li>
        <li>Always check the docs for your exact Next.js version: this area moves quickly.</li>
      </ul>
      <p class="note"><b>Request memoization:</b> React de-duplicates identical <code>fetch</code> calls within one render, and <code>React.cache(fn)</code> does the same for your own functions (a DB call used by layout and page runs once per request).</p>` },
    { h: 'Security of Server Functions', p: `
      <ul>
        <li><b>They are public endpoints.</b> Anyone can send a POST with any arguments, even if your UI never shows the button. Treat arguments as untrusted input.</li>
        <li><b>Authenticate and authorize inside every function</b>, not only in the page that renders the button. Checking permissions in a layout is not enough.</li>
        <li><b>Validate with a schema</b> (Zod). <code>formData.get()</code> returns <code>string | File | null</code>, never trust types.</li>
        <li><b>Do not leak data</b>: whatever you return or pass as a prop is visible to the user. Select only needed fields (DTO). Use <code>server-only</code> and Next.js taint APIs (experimental) as extra guards.</li>
        <li><b>CSRF</b>: Server Actions use POST and the framework compares the <code>Origin</code> header with the host; configure allowed origins if you sit behind a proxy.</li>
        <li><b>Closure values</b> captured by an inline action are encrypted by Next.js but still treat them as sensitive. Prefer passing an ID and re-reading from the DB.</li>
        <li><b>Keep React and the framework patched.</b> A critical remote-code-execution flaw in the RSC protocol was disclosed and fixed in December 2025; apps on RSC frameworks must follow security advisories.</li>
        <li>Rate-limit expensive actions; return generic errors (no stack traces).</li>
      </ul>` },
    { h: 'Mental model and when NOT to use it', p: `
      <ol>
        <li>Start every component on the server. Ask: <i>does it need state, effects, or a browser API?</i> If yes, it is a Client Component.</li>
        <li>Make the <b>leaf</b> interactive, keep the container static.</li>
        <li>Fetch data <b>where it is used</b> in a Server Component, wrap slow parts in Suspense.</li>
        <li>Mutate with Server Functions; refresh with revalidation.</li>
      </ol>
      <p>Skip RSC when: you are building a highly interactive app behind a login (admin tools, editors) and do not need SEO; your team cannot run a Node server; or you already have a well-separated backend API. A Vite SPA with TanStack Query and a good API is simpler to host and reason about.</p>` },
  ],
  terms: [
    ['Server Component', 'A component that renders only on the server. It can be async and ships no JavaScript to the browser.'],
    ['Client Component', 'A component with <code>\'use client\'</code> (or imported by one). Hydrates and can use state, effects and events.'],
    ['\'use client\'', 'Directive that marks the boundary where client-only code starts.'],
    ['\'use server\'', 'Directive that marks Server Functions callable from the client.'],
    ['Server Function', 'An async function that runs on the server but is called from client code over HTTP.'],
    ['Server Action', 'A Server Function used as a form <code>action</code> or inside a transition.'],
    ['RSC payload', 'The streamed description of the rendered server tree, with references to Client Components.'],
    ['Serialization', 'Turning props into text to send over the network; only some values can be serialized.'],
    ['SSR', 'Server-side rendering of components to an HTML string for a fast first view.'],
    ['Streaming', 'Sending HTML and payload in pieces as each Suspense boundary is ready.'],
    ['Hydration', 'Attaching React and event handlers to server-rendered HTML.'],
    ['Hydration mismatch', 'Server HTML differs from the first client render; usually caused by time, random, or browser-only values.'],
    ['Revalidation', 'Marking cached server output stale so it is rebuilt (by path, tag or time).'],
    ['server-only', 'Package that makes the build fail if a module is imported from client code.'],
    ['Cache Components', 'Next.js 16 model where caching is opt-in using the <code>\'use cache\'</code> directive.'],
    ['Waterfall', 'Requests that run one after another because each waits for the previous; avoid by fetching in parallel.'],
  ],
  links: [
    ['Server Components', 'https://react.dev/reference/rsc/server-components'],
    ['\'use client\'', 'https://react.dev/reference/rsc/use-client'],
    ['\'use server\'', 'https://react.dev/reference/rsc/use-server'],
    ['Next.js: Server and Client Components', 'https://nextjs.org/docs/app/getting-started/server-and-client-components'],
    ['Next.js: Caching', 'https://nextjs.org/docs/app/guides/caching'],
    ['Suspense', 'https://react.dev/reference/react/Suspense'],
  ],
  related: ['react-19', 'frameworks', 'suspense-errors', 'security', 'data-fetching'],

  arch: [
    {
      id: 'rsc', title: 'Server render, stream, hydrate', vb: [360, 520],
      labels: { sent: 'page loads', done: 'interactive', waiting: 'waiting', retry: 'retries', dlq: 'errors', failed: 'dropped' },
      desc: 'A page request travels browser → server render → RSC payload stream → client JS → hydration. Tap each box. Scenarios show a slow database, a bloated client bundle, and a failing Server Action.',
      normal: 'Normal day: pages stream and become interactive quickly; some users submit a form (Server Action).',
      zones: [{ label: 'Server', x: 8, y: 72, w: 344, h: 134, tone: 'ext' }, { label: 'Browser', x: 8, y: 214, w: 344, h: 290, tone: 'net' }],
      nodes: [
        { id: 'user', label: 'Browser', sub: 'GET /dashboard', icon: '📱', x: 180, y: 36, kind: 'source', rate: 1.2,
          info: { what: 'The user opens a page.', breaks: ['Slow 3G makes bundle size the main cost'] } },
        { id: 'srv', label: 'RSC render', sub: 'Server Components', icon: '🖥️', x: 100, y: 120, conc: 6, cap: 8,
          info: { what: 'Runs the async Server Components and produces HTML plus the RSC payload.', how: ['Awaits data in parallel where possible', 'Wraps slow parts in Suspense'], breaks: ['A sequential await chain (waterfall)', 'No Suspense: first byte waits for the slowest query'], see: 'suspense-errors' } },
        { id: 'db', label: 'Data source', sub: 'DB / API', icon: '🗄️', x: 280, y: 120, kind: 'ext', conc: 3, cap: 4,
          info: { what: 'Database or internal API read directly by Server Components.', breaks: ['Slow query holds up the stream'] } },
        { id: 'stream', label: 'RSC stream', sub: 'Suspense chunks', icon: '🌊', x: 100, y: 196, kind: 'queue', queue: true, cap: 10, qmax: 30,
          info: { what: 'Chunks of HTML and payload leave the server as each boundary resolves.', how: ['Shell first, slow parts later'], see: 'suspense-errors' } },
        { id: 'js', label: 'Client JS', sub: 'download + parse', icon: '📦', x: 100, y: 270, conc: 4, cap: 6,
          info: { what: 'The bundles for Client Components. Only the code behind <code>\'use client\'</code> boundaries is here.', how: ['Smaller if boundaries are low in the tree'], cost: 'About 1 ms per KB for download on 4G plus parse/execute time on a mid phone.', breaks: ['Boundary too high: charts, markdown, date libs shipped to all'] } },
        { id: 'hyd', label: 'Hydrate', sub: 'attach handlers', icon: '💧', x: 100, y: 345, conc: 3, cap: 4,
          info: { what: 'React makes the server HTML interactive, boundary by boundary.', breaks: ['Hydration mismatch (time, random, window)'] } },
        { id: 'dom', label: 'Live page', sub: 'interactive UI', icon: '✅', x: 100, y: 425, kind: 'store', conc: 20, cap: 60,
          info: { what: 'The user can scroll, click and type.' } },
        { id: 'act', label: 'Server Action', sub: 'form POST', icon: '📮', x: 280, y: 345, conc: 3, cap: 4,
          info: { what: 'A Server Function called by a form. Validates, writes, revalidates.', breaks: ['Throws: error boundary or returned error state', 'Missing auth check'] } },
        { id: 'err', label: 'Error UI', sub: 'error boundary', icon: '⚠️', x: 280, y: 425, kind: 'dlq', queue: true, qmax: 20,
          info: { what: 'What users see when render or action fails: <code>error.js</code> / Error Boundary.', see: 'suspense-errors' } },
      ],
      links: [
        { from: 'user', to: 'srv', label: 'request', via: [[100, 36]] },
        { from: 'srv', to: 'db', label: 'await query', sync: true },
        { from: 'srv', to: 'stream', label: 'payload' },
        { from: 'stream', to: 'js', label: 'HTML + refs' },
        { from: 'js', to: 'hyd' },
        { from: 'hyd', to: 'dom', w: 5 },
        { from: 'hyd', to: 'act', w: 1, label: 'form submit' },
        { from: 'act', to: 'dom', label: 'revalidate', via: [[280, 395], [180, 395], [150, 425]] },
        { from: 'hyd', to: 'err', fail: true, label: 'error', via: [[190, 385]] },
      ],
      scenarios: [
        { id: 'slowdb', label: 'Slow data source', slow: { db: 0.12 }, desc: '<b>The database is slow.</b> The RSC render keeps waiting (synchronous call), so the stream backs up. In a real app, wrap that part in <code>&lt;Suspense&gt;</code> so the rest of the page is sent first.' },
        { id: 'bloat', label: 'Boundary too high', slow: { js: 0.12, hyd: 0.2 }, desc: '<b>\'use client\' sits on the page root.</b> The client bundle and hydration work grow, so pages take long to become interactive. Fix: move the boundary down to the interactive leaf.' },
        { id: 'actfail', label: 'Server Action fails', down: ['act'], desc: '<b>The action throws.</b> The form submit fails and the failure goes to the error UI (red). Return validation errors as state, and add an <code>error.js</code> for the rest.' },
        { id: 'peak', label: 'Traffic ×4', load: 4, desc: '<b>Sale day.</b> Render and hydration slots fill. Static output cached at a CDN would remove most of this load.' },
      ],
    },
  ],

  flows: [
    {
      title: 'One page view, byte by byte', diagram: 'rsc',
      steps: [
        { t: 'Browser requests the page', links: ['user>srv'], d: '<p>A normal <code>GET</code>. The framework router decides which layouts and pages to render. If the route is static and cached, a CDN answers and the server is not involved.</p>' },
        { t: 'Server Components run', links: ['srv>db'], d: '<p>Async components <code>await</code> their data directly. Independent awaits should be started together (<code>Promise.all</code>) to avoid a waterfall.</p>', warn: 'Await one query, then the next, then the next: a 3 x 300 ms waterfall costs 900 ms.' },
        { t: 'Output is streamed', links: ['srv>stream'], d: '<p>The server writes HTML for the shell and the RSC payload. Boundaries not ready yet send their fallback; the real content follows in later chunks.</p>' },
        { t: 'Browser receives HTML and client bundle references', links: ['stream>js'], d: '<p>HTML is shown while it streams, even before JavaScript is loaded. The payload lists which Client Component bundles to load.</p>' },
        { t: 'Hydration', links: ['js>hyd'], d: '<p>React hydrates Client Components, Suspense boundary by boundary. If the user clicks a still-dehydrated area, React hydrates that first.</p>', tip: 'Smaller client bundles hydrate sooner: check the bundle analyser after each feature.' },
        { t: 'The page is interactive', links: ['hyd>dom'], d: '<p>Buttons work, client state starts. Server Components have no runtime in the browser.</p>' },
        { t: 'The user submits a form', links: ['hyd>act'], d: '<p>The form calls a Server Function: a POST with the arguments. The server runs your code, writes data and may call <code>revalidatePath</code>.</p>' },
        { t: 'The UI refreshes', links: ['act>dom'], d: '<p>The response carries a fresh RSC payload for the affected part of the tree; React merges it without a full reload and keeps client state of unaffected components.</p>' },
      ],
    },
  ],

  options: {
    intro: 'Where does your UI render? Most real apps use more than one mode (per route).',
    cols: ['', 'SPA (client only)', 'SSR (+ client hydrate)', 'RSC + streaming', 'Static (SSG)'],
    rows: [
      ['First paint', 'Blank until JS runs', 'Fast HTML', 'Fast HTML, streamed', 'Fastest (CDN)'],
      ['JS shipped', 'All components', 'All components', 'Client Components only', 'Little or none'],
      ['Data fetching', 'After load (effects / query)', 'On server then hydrate', 'In components on the server', 'At build time'],
      ['Needs a Node server', 'No', 'Yes', 'Yes (unless fully static)', 'No'],
      ['SEO', 'Weak without extras', 'Good', 'Good', 'Great'],
      ['Complexity', 'Lowest', 'Medium', 'Highest (mental model)', 'Low'],
    ],
    best: [
      { name: 'SPA', when: 'Logged-in tools, dashboards, internal apps with a separate API.' },
      { name: 'RSC + streaming', when: 'Content or commerce sites with personalised parts, big dependencies used only for display.' },
      { name: 'Static', when: 'Docs, blogs, marketing pages that change rarely.' },
    ],
  },
  decide: {
    title: 'Server or Client Component?', start: 'q1',
    nodes: {
      q1: { q: 'Does the component use state, effects, refs to the DOM, or event handlers?', a: [['Yes', 'rClient'], ['No', 'q2']] },
      q2: { q: 'Does it use a browser-only API (window, localStorage, geolocation) or a hook from a client library (e.g. a store)?', a: [['Yes', 'rClient'], ['No', 'q3']] },
      q3: { q: 'Does it fetch data, read secrets, or import a large library only to produce output?', a: [['Yes', 'rServer'], ['No, it is a simple presentational piece', 'rEither']] },
      rClient: { r: 'Client Component (\'use client\')', why: 'Keep it as small as possible and pass server-rendered content in as children.' },
      rServer: { r: 'Server Component', why: 'Fetch where you render, keep the secrets and the big library off the browser.' },
      rEither: { r: 'Leave it as a Server Component', why: 'A component without the directive can be used from both sides if it is imported from a client file; default to server.' },
    },
  },

  cost: {
    intro: 'A <b>client JavaScript budget</b>. Estimate how long visitors on a 4G mid-range phone wait for scripts when the same dependencies live on the client versus on the server. Numbers are rough: about 1 ms/KB to download (compressed) on 4G and about 3 ms/KB to parse and run on a mid phone.',
    measure: { suffix: ' ms', per: ' of JS cost per page load', unit: 'ms' },
    inputs: [
      { id: 'lib', label: 'Heavy libraries used for display (markdown, charts, dates)', min: 0, max: 1500, val: 300, unit: 'KB gzip' },
      { id: 'ui', label: 'Interactive UI code (forms, menus, widgets)', min: 20, max: 600, val: 120, unit: 'KB gzip' },
      { id: 'react', label: 'React + framework runtime', min: 40, max: 300, val: 110, unit: 'KB gzip' },
      { id: 'share', label: 'Share of heavy libraries that must stay on the client', min: 0, max: 100, val: 15, unit: '%' },
    ],
    plans: [
      { name: 'SPA: everything on the client', note: 'All code ships to everyone', items: [
        { label: 'Download on 4G', unit: 'KB', price: 1.0, qty: v => v.lib + v.ui + v.react },
        { label: 'Parse and execute on mid phone', unit: 'KB', price: 3.0, qty: v => v.lib + v.ui + v.react },
      ] },
      { name: 'RSC: low boundaries', note: 'Display libraries stay on the server', items: [
        { label: 'Download on 4G', unit: 'KB', price: 1.0, qty: v => v.lib * v.share / 100 + v.ui + v.react },
        { label: 'Parse and execute on mid phone', unit: 'KB', price: 3.0, qty: v => v.lib * v.share / 100 + v.ui + v.react },
      ] },
      { name: 'RSC: boundary too high', noBest: true, note: 'use client on the page root, nothing saved', items: [
        { label: 'Download on 4G', unit: 'KB', price: 1.0, qty: v => v.lib + v.ui + v.react },
        { label: 'Parse and execute on mid phone', unit: 'KB', price: 3.0, qty: v => v.lib + v.ui + v.react },
        { label: 'Extra serialized props in the payload', unit: 'KB', price: 1.0, qty: v => 30 },
      ] },
    ],
    tips: [
      'A common target is under about 170 KB of compressed JavaScript for a first page on mobile; measure your real bundle with the framework bundle analyser.',
      'The win from RSC is largest when heavy libraries are used only for display (markdown, syntax highlighting, date formatting, large icon sets).',
      'Prefer a Server Component that imports the heavy library and passes the HTML result into a tiny Client Component.',
      'Every prop passed to a Client Component is also sent in the payload: keep objects small.',
    ],
  },

  playground: [
    {
      title: 'Can this prop cross the boundary?',
      desc: 'A tiny checker that mimics what the RSC serializer allows. Pick a value type and see why it passes or fails.',
      try: ['Select "function" and read the explanation.', 'Add a new value type of your own, like a class instance.', 'Try the Server Function option.'],
      code: `const { useState } = React;

const samples = [
  { name: 'string', value: 'hello', ok: true, why: 'Primitives serialize to text.' },
  { name: 'plain object', value: { id: 1, name: 'Tea' }, ok: true, why: 'Plain objects of serializable values are fine.' },
  { name: 'Date', value: new Date(), ok: true, why: 'Date is supported by the RSC serializer.' },
  { name: 'function (onClick)', value: function () {}, ok: false, why: 'Normal functions cannot be sent. Define the handler inside the Client Component.' },
  { name: 'Server Function', value: 'ref', ok: true, why: 'Functions marked use server travel as a reference (an ID).' },
  { name: 'class instance', value: new (class Cart {})(), ok: false, why: 'Class instances lose their prototype. Send a plain object instead.' },
  { name: 'Promise', value: Promise.resolve(1), ok: true, why: 'Promises can be passed and read with use() in the client.' },
  { name: 'Symbol', value: Symbol('x'), ok: false, why: 'Symbols are not serializable.' },
];

function App() {
  const [i, setI] = useState(3);
  const s = samples[i];
  return (
    <div style={{ fontFamily: 'sans-serif', padding: 12 }}>
      <div>{samples.map((x, k) =>
        <button key={x.name} onClick={() => setI(k)} style={{ margin: 2, fontWeight: k === i ? 700 : 400 }}>{x.name}</button>)}</div>
      <h3 style={{ color: s.ok ? 'green' : 'crimson' }}>{s.ok ? 'Allowed' : 'Not allowed'} as a prop</h3>
      <p>{s.why}</p>
    </div>
  );
}`,
    },
    {
      title: 'Streaming: three Suspense boundaries',
      desc: 'Each panel has its own boundary and delay, like streamed Server Components. The fast ones appear first; nothing waits for the slowest.',
      try: ['Click Reload and watch the order.', 'Remove the inner Suspense (wrap all in one) to see the "all or nothing" effect.', 'Change the delays.'],
      code: `const { Suspense, useState } = React;
const cache = new Map();
function read(key, ms) {
  if (!cache.has(key)) {
    const rec = { done: false };
    rec.p = new Promise(r => setTimeout(r, ms)).then(() => { rec.done = true; });
    cache.set(key, rec);
  }
  const rec = cache.get(key);
  if (!rec.done) throw rec.p;
  return key + ' ready';
}
const Panel = ({ name, ms, run }) => <div style={{ padding: 8, border: '1px solid #8886', margin: 4 }}>{read(name + run, ms)}</div>;
const Skel = ({ n }) => <div style={{ padding: 8, margin: 4, background: '#8883' }}>loading {n}…</div>;

function App() {
  const [run, setRun] = useState(0);
  return (
    <div style={{ fontFamily: 'sans-serif', padding: 12 }}>
      <button onClick={() => setRun(r => r + 1)}>Reload</button>
      <div>Header (instant)</div>
      <Suspense fallback={<Skel n="revenue (2s)" />}><Panel name="revenue" ms={2000} run={run} /></Suspense>
      <Suspense fallback={<Skel n="orders (800ms)" />}><Panel name="orders" ms={800} run={run} /></Suspense>
      <Suspense fallback={<Skel n="alerts (400ms)" />}><Panel name="alerts" ms={400} run={run} /></Suspense>
    </div>
  );
}`,
    },
    {
      title: 'Where does the boundary go? Bundle calculator',
      desc: 'Toggle which components are Client Components and see the JavaScript total. Sizes are made up but proportional.',
      try: ['Mark only AddButton as client.', 'Then mark Page as client and see everything come along.', 'Add your own component to the list.'],
      code: `const { useState } = React;
const parts = [
  { name: 'Page (layout + data)', kb: 15, needsClient: false },
  { name: 'Markdown renderer', kb: 120, needsClient: false },
  { name: 'Chart library', kb: 90, needsClient: false },
  { name: 'AddButton (onClick)', kb: 4, needsClient: true },
  { name: 'SearchBox (state)', kb: 8, needsClient: true },
];

function App() {
  const [client, setClient] = useState({ 'AddButton (onClick)': true, 'SearchBox (state)': true });
  const toggle = n => setClient(c => ({ ...c, [n]: !c[n] }));
  const total = parts.filter(p => client[p.name]).reduce((a, p) => a + p.kb, 0);
  const missing = parts.filter(p => p.needsClient && !client[p.name]);
  return (
    <div style={{ fontFamily: 'sans-serif', padding: 12 }}>
      {parts.map(p => (
        <label key={p.name} style={{ display: 'block' }}>
          <input type="checkbox" checked={!!client[p.name]} onChange={() => toggle(p.name)} /> {p.name} ({p.kb} KB)
        </label>
      ))}
      <h3>Client JS: {total} KB</h3>
      <div style={{ height: 14, background: '#8883' }}><div style={{ width: Math.min(100, total / 2.4) + '%', height: 14, background: total > 100 ? 'crimson' : 'seagreen' }} /></div>
      {missing.length > 0 && <p style={{ color: 'crimson' }}>Broken: {missing.map(m => m.name).join(', ')} needs use client to work.</p>}
    </div>
  );
}`,
    },
  ],

  build: {
    intro: 'Build a Next.js App Router page with a streamed Server Component, a tiny Client Component and a validated Server Action.',
    arch: 'Server page → Suspense → async <code>Orders</code> component; client <code>LikeButton</code>; Server Action <code>addNote</code> with Zod validation.',
    steps: [
      { t: 'Create the app', d: 'Choose TypeScript, App Router, no src folder prompts as you like.', shell: 'npx create-next-app@latest shop-rsc --ts --app\ncd shop-rsc\nnpm i zod server-only' },
      { t: 'An async Server Component with Suspense', d: 'The slow part streams in later; the heading appears at once.', code: "// app/page.tsx\nimport { Suspense } from 'react';\nimport { getOrders } from '@/lib/orders';\n\nasync function Orders() {\n  const orders = await getOrders();            // runs on the server\n  return <ul>{orders.map(o => <li key={o.id}>{o.title}</li>)}</ul>;\n}\n\nexport default function Page() {\n  return (\n    <main>\n      <h1>Orders</h1>\n      <Suspense fallback={<p>Loading orders…</p>}><Orders /></Suspense>\n    </main>\n  );\n}\n\n// lib/orders.ts\nimport 'server-only';\nexport async function getOrders() {\n  await new Promise(r => setTimeout(r, 1500));   // pretend DB\n  return [{ id: 1, title: 'Tea x 2' }, { id: 2, title: 'Rice x 5' }];\n}" },
      { t: 'A small Client Component', d: 'Only this file is shipped as JavaScript.', code: "// app/LikeButton.tsx\n'use client';\nimport { useState } from 'react';\nexport default function LikeButton() {\n  const [n, setN] = useState(0);\n  return <button onClick={() => setN(n + 1)}>Like {n}</button>;\n}" },
      { t: 'A validated Server Action', d: 'Check identity and input, then revalidate.', code: "// app/actions.ts\n'use server';\nimport { z } from 'zod';\nimport { revalidatePath } from 'next/cache';\n\nconst Note = z.object({ text: z.string().trim().min(1).max(200) });\n\nexport async function addNote(_prev: { error: string }, formData: FormData) {\n  // const session = await auth(); if (!session) return { error: 'Sign in' };\n  const parsed = Note.safeParse({ text: formData.get('text') });\n  if (!parsed.success) return { error: 'Note must be 1 to 200 characters' };\n  // await db.note.create({ data: parsed.data });\n  revalidatePath('/');\n  return { error: '' };\n}" },
      { t: 'Check the bundle and the stream', d: 'See what really ships to the browser.', shell: 'npm run build        # the route table shows static (o) vs dynamic (f) routes and First Load JS\nnpm run start\ncurl -N http://localhost:3000/   # watch the HTML arrive in chunks' },
    ],
    verify: [
      'The heading shows immediately; "Loading orders…" is replaced after ~1.5 s without a page reload.',
      'View source shows the orders HTML, but the browser Sources panel has no <code>getOrders</code> code.',
      'Submitting an empty note shows the validation error and does not reload the page.',
      'Importing <code>lib/orders.ts</code> from a Client Component fails the build because of <code>server-only</code>.',
    ],
  },

  pitfalls: [
    { t: 'use client on the root layout or page', symptom: 'Huge bundle, slow interactivity, data fetched in effects again.', cause: 'The whole subtree becomes client code.', fix: 'Move the directive to the smallest interactive component and pass server content as <code>children</code>.' },
    { t: 'Passing a function prop from server to client', symptom: 'Error: "Functions cannot be passed directly to Client Components".', cause: 'Normal functions are not serializable.', fix: 'Define the handler in the Client Component, or pass a Server Function.' },
    { t: 'Using a hook in a Server Component', symptom: 'Build error: <code>useState</code> only works in a Client Component.', cause: 'Server Components do not run in the browser.', fix: 'Extract the interactive part into a small Client Component.' },
    { t: 'Waterfall of awaits', symptom: 'Slow server render though each query is quick.', cause: 'Sequential <code>await</code> in the same component.', fix: 'Start the promises together with <code>Promise.all</code>, or split into sibling async components inside Suspense.' },
    { t: 'No auth check in a Server Action', symptom: 'Users can change other people\'s data by calling the action directly.', cause: 'Authorization lived only in the UI.', fix: 'Check identity and ownership inside the action; validate every argument.' },
    { t: 'Leaking secrets or whole DB rows via props', symptom: 'Password hash or internal fields visible in page source.', cause: 'A full record was passed to a Client Component.', fix: 'Map to a small DTO; use <code>server-only</code> for data modules.' },
    { t: 'Stale data after a mutation', symptom: 'The list is the same after saving until a hard refresh.', cause: 'The cached route was not revalidated.', fix: 'Call <code>revalidatePath</code> or <code>revalidateTag</code> in the action.' },
    { t: 'Hydration mismatch', symptom: 'Console: "Hydration failed because the server rendered HTML didn\'t match the client".', cause: '<code>Date.now()</code>, <code>Math.random()</code>, locale formatting, or <code>typeof window</code> checks during render.', fix: 'Render such values in an effect or pass them from the server; use <code>suppressHydrationWarning</code> only for harmless text like timestamps.' },
  ],

  checklist: [
    'Every <code>\'use client\'</code> is on a leaf-level interactive component.',
    'Data modules import <code>server-only</code>.',
    'Independent fetches run in parallel; slow parts sit inside Suspense.',
    'Each Server Function checks authentication and authorization.',
    'Each Server Function validates input with a schema and returns safe error messages.',
    'Props to Client Components are small DTOs, not database rows.',
    'Revalidation strategy chosen and tested for each mutation.',
    'Bundle analyser reviewed for the heaviest routes.',
    'React and the framework are on patched versions; advisories are followed.',
  ],
  quiz: [
    { q: 'What does <code>\'use server\'</code> mark?', a: ['A Server Component', 'A Server Function callable from the client', 'A file that cannot be imported', 'Code that runs at build time only'], c: 1, why: 'Server Components need no directive; use server marks server functions.' },
    { q: 'Can a Client Component render a Server Component?', a: ['Never', 'Yes, by importing it', 'Yes, if it receives it as children or a prop', 'Only in development'], c: 2, why: 'It cannot import it, but a Server Component parent can pass it in as children.' },
    { q: 'Which cannot be passed from a Server to a Client Component as a prop?', a: ['A Date', 'A plain object', 'An inline arrow function', 'A promise'], c: 2, why: 'Normal functions are not serializable.' },
    { q: 'Why wrap a slow Server Component in Suspense?', a: ['To cache it forever', 'So the rest of the page is streamed first', 'To make it a Client Component', 'To skip authentication'], c: 1, why: 'Streaming sends the shell and a fallback, then the slow part when ready.' },
    { q: 'A Server Action is protected because the button is only shown to admins. Is that enough?', a: ['Yes', 'No, the action is a public endpoint and must check permissions itself', 'Yes, if you use HTTPS', 'Yes, if the function name is secret'], c: 1, why: 'Anyone can POST to the action.' },
    { q: 'Where should you put the <code>\'use client\'</code> boundary?', a: ['On the root layout', 'On every file', 'As low as possible, on the interactive leaf', 'Only in index.js'], c: 2, why: 'A lower boundary ships less JavaScript.' },
    { q: 'What is SSR compared to RSC?', a: ['The same thing', 'SSR renders components to HTML once but still ships all their code; RSC keeps server-only component code off the client', 'RSC is older', 'SSR needs no server'], c: 1, why: 'They are complementary: frameworks use both.' },
    { q: 'After a Server Action changes data, how do you refresh cached pages in Next.js?', a: ['Reload the browser', 'revalidatePath or revalidateTag', 'Restart the server', 'Nothing is needed'], c: 1, why: 'Revalidation marks cached output stale so it re-renders.' },
  ],
});

BOOK.add({
  id: 'frameworks', part: 12, order: 3, icon: '🧰', minutes: 40,
  title: 'Frameworks and rendering modes',
  tagline: 'Next.js, React Router v7, Astro, TanStack Start, Expo, or plain Vite: pick by what you ship and where it runs.',
  summary: 'React is a UI library. Routing, data loading, server rendering, bundling and deployment come from <b>a framework or your own setup</b>. The official advice since 2025 is: start new apps with a framework (or Vite for a pure SPA). Create React App is deprecated. This chapter compares the choices and the four rendering modes: <b>CSR, SSR, SSG, ISR</b>.',
  analogy: 'Building a house. React is the bricks and a good mason. A framework is a contractor who also brings the plan, plumbing and electricity (routing, data, server, build). You can build everything yourself on a Vite plot, which gives freedom but also the responsibility for each pipe.',
  points: [
    '<b>Next.js (App Router)</b> is the most used React framework: Server Components, streaming, Server Actions, many hosting options.',
    '<b>React Router v7 framework mode</b> (the Remix successor) offers loaders, actions, SSR or SPA mode, built on Vite and web standards.',
    '<b>Astro</b> renders mostly static HTML and hydrates only small React <b>islands</b>. Great for content sites.',
    '<b>TanStack Start</b> is a Vite-based full-stack framework around TanStack Router and Query, with type-safe routes and server functions.',
    '<b>Vite SPA</b> is the simplest: static files, any host, no server. Best for logged-in apps and internal tools.',
    '<b>Expo</b> (React Native) uses React to build real mobile apps; the component model is the same, the primitives are not (<code>View</code>, <code>Text</code>).',
    'Rendering modes are per page: <b>SSG</b> for what rarely changes, <b>ISR</b> for what changes sometimes, <b>SSR</b> for personal or live data, <b>CSR</b> behind a login.',
    'The hosting you can afford often decides the framework: static hosting is nearly free; a Node server costs money and operations.',
  ],
  read: [
    { h: 'Why you need more than React', p: `
      <p>React only describes UI from state. A real app also needs a <b>router</b>, <b>data loading</b>, <b>code splitting</b>, a <b>build tool</b>, <b>SEO and fast first paint</b>, and a way to <b>deploy</b>. You can assemble those yourself (Vite + React Router + TanStack Query) or take a framework that decided for you. The React team recommends a framework for new full-stack apps and says plainly that Vite (or similar) is fine for SPAs.</p>
      <p class="note"><b>Create React App is deprecated</b> (the maintainers sunset it in 2025). Do not start new projects with it; migrate to Vite or a framework.</p>` },
    { h: 'The four rendering modes', p: `
      <table><tr><th>Mode</th><th>HTML is made…</th><th>Good for</th><th>Trade-off</th></tr>
      <tr><td><b>CSR</b> client-side rendering</td><td>in the browser after JS loads</td><td>dashboards, tools behind login</td><td>blank first paint, weak SEO, big bundles hurt</td></tr>
      <tr><td><b>SSG</b> static site generation</td><td>once at <b>build time</b></td><td>docs, blogs, landing pages</td><td>content is as old as the last build</td></tr>
      <tr><td><b>SSR</b> server-side rendering</td><td>on the server <b>per request</b></td><td>personalised or always-fresh pages</td><td>needs a server, slower TTFB, cost per request</td></tr>
      <tr><td><b>ISR</b> incremental static regeneration</td><td>static, but <b>re-built in the background</b> after N seconds or on demand</td><td>product pages, news, catalogues</td><td>users may see slightly stale pages; needs a framework and host that support it</td></tr></table>
      <p>SSR and SSG both output HTML and then <b>hydrate</b> in the browser. Most frameworks let you pick the mode <b>per route</b>: the home page static, the product page ISR, the cart SSR, the account area CSR.</p>
      <p><b>Rules of thumb:</b> if every visitor sees the same page, make it static or ISR and put it on a CDN. If the page depends on cookies or the user, render per request or on the client. Fewer servers means fewer things to break at 2 a.m.</p>` },
    { h: 'Next.js (App Router)', p: `
      <ul>
        <li><b>What</b>: file-system routing in <code>app/</code>; layouts, loading and error files; Server Components by default; Server Actions; streaming; image/font optimisation; middleware (proxy) for redirects and auth checks.</li>
        <li><b>Rendering</b>: static by default when no dynamic data is used; dynamic per request when you read cookies/headers; revalidation (ISR-style) with <code>revalidate</code>, tags and paths.</li>
        <li><b>Hosting</b>: easiest on Vercel; also runs as a Node server (<code>next start</code>), in a Docker container (<code>output: 'standalone'</code>), on Azure App Service or Container Apps, AWS, and via adapters. <code>output: 'export'</code> produces a fully static site with fewer features.</li>
        <li><b>Watch</b>: a fast-moving caching model (see Server Components chapter), more concepts to learn, and some features are smoothest on the vendor platform.</li>
      </ul>
<pre><code>// app/products/[id]/page.tsx
export const revalidate = 300;   // ISR: rebuild at most every 5 minutes
export async function generateStaticParams() {   // SSG for known ids
  return (await getTopProducts()).map(p =&gt; ({ id: String(p.id) }));
}
export default async function Product({ params }: { params: Promise&lt;{ id: string }&gt; }) {
  const { id } = await params;
  const p = await getProduct(id);
  return &lt;h1&gt;{p.name}&lt;/h1&gt;;
}</code></pre>` },
    { h: 'React Router v7 framework mode (Remix)', p: `
      <p>Remix and React Router merged: <b>React Router v7</b> can run as a plain library (declarative or data mode) or as a <b>framework</b> with a Vite plugin. In framework mode you get file or config based routes, <code>loader</code> (read data) and <code>action</code> (write data) functions per route, type generation, forms that work without JavaScript, and a choice of <b>SSR</b>, <b>SPA</b> (<code>ssr: false</code>) or <b>pre-rendering</b> (<code>prerender</code> option).</p>
<pre><code>// app/routes/product.tsx
import type { Route } from './+types/product';
export async function loader({ params }: Route.LoaderArgs) {
  return { product: await getProduct(params.id) };
}
export async function action({ request }: Route.ActionArgs) {
  const form = await request.formData();
  await addToCart(String(form.get('sku')));
  return { ok: true };
}
export default function Product({ loaderData }: Route.ComponentProps) {
  return &lt;h1&gt;{loaderData.product.name}&lt;/h1&gt;;
}</code></pre>
      <p>Choose it when you like web-standard APIs (<code>Request</code>/<code>Response</code>/<code>FormData</code>), want fewer new concepts than RSC, and want to deploy to Node, Cloudflare, Docker or static hosting.</p>` },
    { h: 'Astro islands, TanStack Start, Expo, Vite', p: `
      <ul>
        <li><b>Astro</b>: pages are <code>.astro</code> files rendered to static HTML with <b>zero JS by default</b>. A React component becomes an <b>island</b> only if you add a directive: <code>client:load</code> (hydrate now), <code>client:idle</code> (when the browser is idle), <code>client:visible</code> (when scrolled into view), <code>client:only="react"</code> (no server render). Ideal for blogs, docs and marketing sites with a few interactive widgets. Mixes React, Vue, Svelte.</li>
        <li><b>TanStack Start</b>: Vite based, built on TanStack Router (fully type-safe routes and search params) and Query, with SSR, streaming and server functions. Newer than Next.js and Remix, so check its current stability level before betting a big product on it.</li>
        <li><b>Expo / React Native</b>: same React rules (components, hooks, state) but renders native views; routing by Expo Router; builds with EAS. Share logic (hooks, validation, API clients) with the web, not UI components.</li>
        <li><b>Vite SPA</b>: <code>npm create vite@latest</code>; add React Router and TanStack Query. Output is static files for any CDN. No server rendering, so use it where SEO does not matter (apps behind login).</li>
      </ul>
<pre><code>---
// src/pages/index.astro
import Counter from '../components/Counter.jsx';
---
&lt;h1&gt;Mostly static page&lt;/h1&gt;
&lt;Counter client:visible /&gt;   &lt;!-- React island, hydrated when visible --&gt;</code></pre>` },
    { h: 'Comparison and how to choose', p: `
      <table><tr><th></th><th>Next.js</th><th>React Router 7</th><th>Astro</th><th>TanStack Start</th><th>Vite SPA</th></tr>
      <tr><td>Main idea</td><td>RSC, full-stack</td><td>loaders/actions, web standards</td><td>islands, content-first</td><td>type-safe routing + Query</td><td>client only</td></tr>
      <tr><td>Server needed</td><td>Optional</td><td>Optional</td><td>Optional (static by default)</td><td>Optional</td><td>No</td></tr>
      <tr><td>Learning curve</td><td>Steep</td><td>Moderate</td><td>Gentle</td><td>Moderate</td><td>Gentle</td></tr>
      <tr><td>Best for</td><td>Large sites, shops</td><td>Form-heavy apps</td><td>Docs, blogs, marketing</td><td>Type-safety lovers</td><td>Dashboards, tools</td></tr></table>
      <p>A sensible default: <b>content site</b> → Astro or Next static. <b>E-commerce / large public app</b> → Next.js. <b>Form- and data-heavy app with Node hosting</b> → React Router 7. <b>Internal tool or dashboard</b> → Vite SPA. When unsure, a Vite SPA is easy to move to a framework later, since your components stay the same.</p>` },
    { h: 'Hosting implications', p: `
      <ul>
        <li><b>Static output</b> (SPA, SSG, Astro static, <code>next export</code>): any static host or CDN (Azure Static Web Apps, Netlify, Cloudflare Pages, S3 + CDN). Cheapest, fastest, no servers to patch.</li>
        <li><b>Server rendering</b> needs compute: a Node runtime (App Service, Container Apps, a VM), serverless functions (Vercel, Netlify), or edge workers (Cloudflare). Cost scales with traffic; cold starts and region matter.</li>
        <li><b>ISR and caching</b> need a cache store that survives restarts and works across instances. On self-hosted multi-instance setups you must configure a shared cache or accept that each instance regenerates alone.</li>
        <li><b>Images and fonts</b>: image optimisation needs a runtime service unless you pre-optimise or use a CDN image service.</li>
        <li><b>Put a CDN in front</b> of everything, so static assets and cacheable HTML never touch your origin.</li>
        <li>Check which features your host supports for your framework version; hybrid Next.js support differs a lot between platforms.</li>
      </ul>` },
    { h: 'Migrating and avoiding lock-in', p: `
      <ul>
        <li>Keep <b>business logic in plain modules and hooks</b>, not in framework files. Pages are thin.</li>
        <li>Prefer web-standard APIs where you can (<code>fetch</code>, <code>FormData</code>, <code>URL</code>).</li>
        <li>Wrap framework-specific imports (<code>next/image</code>, <code>next/link</code>) in your own small components so a move touches few files.</li>
        <li>Moving from CRA: replace the build with Vite (<code>index.html</code> at the root, <code>VITE_</code> env prefix, <code>import.meta.env</code>), or follow the framework's migration guide.</li>
      </ul>` },
  ],
  terms: [
    ['Framework', 'A set of conventions and tools around React: routing, data loading, build, server rendering.'],
    ['CSR', 'Client-side rendering: the browser builds the page with JavaScript.'],
    ['SSR', 'Server-side rendering: the server builds HTML for each request.'],
    ['SSG', 'Static site generation: HTML is built once at build time.'],
    ['ISR', 'Incremental static regeneration: static pages rebuilt in the background after a time or on demand.'],
    ['Hydration', 'Attaching React to server-made HTML to make it interactive.'],
    ['Island', 'A small interactive component inside otherwise static HTML (Astro).'],
    ['Loader / action', 'React Router functions that read data for a route and handle form writes.'],
    ['Edge runtime', 'Code that runs in many small data centres near the user, with a limited API.'],
    ['TTFB', 'Time to first byte: how long until the server starts answering.'],
    ['CDN', 'Content delivery network: caches files near users.'],
    ['Standalone output', 'Next.js build mode that bundles the minimum files to run in a container.'],
    ['Pre-rendering', 'Generating HTML for chosen routes at build time.'],
    ['Cold start', 'Extra delay when a serverless function starts from zero.'],
    ['SPA', 'Single-page application: one HTML file, routing handled in the browser.'],
  ],
  links: [
    ['Start a new React project', 'https://react.dev/learn/creating-a-react-app'],
    ['Next.js docs', 'https://nextjs.org/docs'],
    ['React Router: framework mode', 'https://reactrouter.com/start/framework/installation'],
    ['Astro: islands', 'https://docs.astro.build/en/concepts/islands/'],
    ['TanStack Start', 'https://tanstack.com/start/latest'],
    ['Expo', 'https://docs.expo.dev/'],
    ['Vite', 'https://vite.dev/guide/'],
  ],
  related: ['server-components', 'routing', 'deploy', 'performance', 'tooling'],

  arch: [
    {
      id: 'render', title: 'CDN, static pages and SSR', vb: [360, 470],
      labels: { sent: 'visits', done: 'pages served', waiting: 'waiting', retry: 'retries', dlq: 'errors', failed: 'dropped' },
      desc: 'Visitors hit a CDN. Static and cached pages answer from the edge; cache misses and personal pages go to the SSR server, which queries a database. See how traffic and outages change what users get.',
      normal: 'Normal day: the CDN answers most visits; the server handles the rest.',
      zones: [{ label: 'Edge', x: 8, y: 70, w: 344, h: 70, tone: 'net' }, { label: 'Origin', x: 8, y: 238, w: 344, h: 150, tone: 'ext' }],
      nodes: [
        { id: 'user', label: 'Visitors', sub: 'phones, laptops', icon: '👥', x: 180, y: 36, kind: 'source', rate: 2,
          info: { what: 'Real users asking for pages.' } },
        { id: 'cdn', label: 'CDN', sub: 'edge cache', icon: '🌍', x: 180, y: 108, conc: 30, cap: 50,
          info: { what: 'Serves cached HTML and assets near the user; forwards misses to the origin.', how: ['Static pages and ISR pages are cached', 'Personalised pages bypass the cache'], cost: 'Egress bandwidth is the main cost; usually cheaper than origin compute.' } },
        { id: 'static', label: 'Static files', sub: 'SSG / ISR output', icon: '📄', x: 90, y: 190, kind: 'store', conc: 30, cap: 80,
          info: { what: 'Pre-built HTML, JS and images in storage.', breaks: ['Stale content until the next build or revalidation'] } },
        { id: 'ssr', label: 'SSR server', sub: 'Node runtime', icon: '🖥️', x: 270, y: 190, conc: 4, cap: 4,
          info: { what: 'Renders pages per request for cache misses, personal pages and ISR regeneration.', how: ['Scale by adding instances', 'Needs timeouts and health checks'], breaks: ['Slow queries block slots', 'Memory leaks under load'], see: 'server-components' } },
        { id: 'db', label: 'Database', sub: 'products, users', icon: '🗄️', x: 270, y: 280, kind: 'ext', conc: 6, cap: 6,
          info: { what: 'Source of dynamic data for SSR.', breaks: ['Connection limit exhausted when serverless functions scale out'] } },
        { id: 'page', label: 'Rendered page', sub: 'HTML to user', icon: '✅', x: 90, y: 360, kind: 'store', conc: 30, cap: 100,
          info: { what: 'HTML delivered to the browser, then hydrated.' } },
        { id: 'err', label: 'Error page', sub: '5xx / fallback', icon: '⚠️', x: 270, y: 360, kind: 'dlq', queue: true, qmax: 20,
          info: { what: 'What users see when the origin fails and nothing is cached.' } },
      ],
      links: [
        { from: 'user', to: 'cdn', label: 'GET' },
        { from: 'cdn', to: 'static', w: 6, label: 'cache hit' },
        { from: 'cdn', to: 'ssr', w: 3, label: 'miss / dynamic' },
        { from: 'ssr', to: 'db', sync: true, label: 'query' },
        { from: 'static', to: 'page' },
        { from: 'db', to: 'page', label: 'HTML', via: [[270, 330], [90, 330]] },
        { from: 'cdn', to: 'err', fail: true, label: 'origin error', via: [[340, 108], [340, 360]] },
      ],
      scenarios: [
        { id: 'viral', label: 'Traffic x6', load: 6, desc: '<b>A campaign goes viral.</b> The CDN absorbs static traffic, but the SSR server (3 in 10 requests here) is the bottleneck and queues. Raise the cached share, or add instances.' },
        { id: 'dbslow', label: 'Database slow', slow: { db: 0.15 }, desc: '<b>Queries take seconds.</b> Only SSR pages are affected; static pages stay fast. This is the strongest argument for static or ISR where possible.' },
        { id: 'origin', label: 'Origin down', down: ['ssr'], desc: '<b>The server crashes.</b> Cached pages keep working; dynamic ones show the error page. With a SPA on a CDN there is no origin to crash.' },
      ],
    },
  ],

  flows: [
    {
      title: 'Request life: static vs dynamic', diagram: 'render',
      steps: [
        { t: 'The browser asks the CDN', links: ['user>cdn'], d: '<p>DNS points the domain at the CDN. The nearest edge location receives the request.</p>' },
        { t: 'Cache hit: static or ISR page', links: ['cdn>static'], d: '<p>If the page was built (SSG) or cached (ISR) the edge answers directly in milliseconds. ISR serves the old copy and triggers a rebuild in the background once the revalidate time has passed.</p>', tip: 'Set long cache headers on hashed JS/CSS files (<code>immutable</code>).' },
        { t: 'Cache miss or dynamic page', links: ['cdn>ssr'], d: '<p>Personalised routes or uncached pages go to the origin server.</p>' },
        { t: 'The server renders', links: ['ssr>db'], d: '<p>The framework runs loaders or Server Components, queries the database and produces HTML (streamed if Suspense is used).</p>', warn: 'Open a database connection per request in serverless and you can exhaust the DB; use a pool or a proxy.' },
        { t: 'The page arrives and hydrates', links: ['static>page', 'db>page'], d: '<p>The browser shows the HTML immediately, loads JS and hydrates. A CSR-only SPA skips the server steps and builds the page in the browser instead.</p>' },
        { t: 'Failure path', links: ['cdn>err'], d: '<p>If the origin fails, uncached routes show an error page. Provide <code>error</code> pages and sensible CDN "stale-if-error" behaviour where possible.</p>' },
      ],
    },
  ],

  options: {
    intro: 'Pick the framework by the app, the team and where it will be hosted.',
    cols: ['', 'Next.js', 'React Router 7', 'Astro', 'TanStack Start', 'Vite SPA', 'Expo'],
    rows: [
      ['Target', 'Web', 'Web', 'Web (content)', 'Web', 'Web', 'iOS / Android / web'],
      ['SSR', 'Yes', 'Yes', 'Yes (opt in)', 'Yes', 'No', 'No (native)'],
      ['Static export', 'Yes (limited)', 'Pre-render', 'Default', 'Pre-render', 'Yes', 'n/a'],
      ['Server Components', 'Yes', 'Experimental', 'No', 'Experimental', 'No', 'Experimental'],
      ['Data pattern', 'RSC + Server Actions', 'loader / action', 'Build-time fetch', 'Router loaders + Query', 'TanStack Query', 'Query / fetch'],
      ['Hosting', 'Vercel, Node, containers', 'Node, Cloudflare, static', 'Static, Node, edge', 'Node, edge', 'Any static host', 'App stores + EAS'],
      ['Maturity', 'Very high', 'High', 'High', 'Newer', 'Very high', 'High'],
    ],
    best: [
      { name: 'Next.js', when: 'Large public site or shop, SEO, mixed static and dynamic routes, a team happy with the RSC model.' },
      { name: 'React Router 7', when: 'Data and form heavy apps, standards-based, flexible hosting.' },
      { name: 'Astro', when: 'Blog, docs, marketing site with a few interactive parts.' },
      { name: 'TanStack Start', when: 'You already use TanStack Router/Query and want end-to-end type safety.' },
      { name: 'Vite SPA', when: 'Internal tool or dashboard behind login; simplest hosting.' },
      { name: 'Expo', when: 'You need a real mobile app from a React team.' },
    ],
  },
  decide: {
    title: 'Which framework or mode?', start: 'q1',
    nodes: {
      q1: { q: 'Are you building a mobile (iOS/Android) app?', a: [['Yes', 'rExpo'], ['No, web', 'q2']] },
      q2: { q: 'Does it need SEO or fast first paint for public pages?', a: [['No, it is behind a login', 'rSpa'], ['Yes', 'q3']] },
      q3: { q: 'Is it mostly content that rarely changes (blog, docs, marketing)?', a: [['Yes', 'rAstro'], ['No, dynamic or personalised', 'q4']] },
      q4: { q: 'Is your team comfortable with Server Components and a Node/container host (or Vercel)?', a: [['Yes', 'rNext'], ['No, prefer simpler loaders and forms', 'q5']] },
      q5: { q: 'Do you want end-to-end type-safe routing and already use TanStack Query?', a: [['Yes', 'rTanstack'], ['No', 'rRouter']] },
      rExpo: { r: 'Expo (React Native)', why: 'Share logic with the web app; UI is native components.' },
      rSpa: { r: 'Vite SPA + React Router + TanStack Query', why: 'Static hosting, simple mental model. Add a framework later if SEO becomes a need.' },
      rAstro: { r: 'Astro with React islands (or Next static export)', why: 'Ships almost no JS; hydrate only interactive widgets.' },
      rNext: { r: 'Next.js App Router', why: 'Mature, ISR/SSG/SSR per route, large ecosystem. Plan hosting and caching deliberately.' },
      rTanstack: { r: 'TanStack Start', why: 'Type-safe routes and Query integration. Confirm release status for your risk level.' },
      rRouter: { r: 'React Router 7 framework mode', why: 'Loaders and actions with web standards, SSR or pre-render, flexible hosting.' },
    },
  },

  cost: {
    intro: 'Rough monthly hosting cost for a public site. Choose how many visitors you have and how heavy a visit is. Prices are <b>approximate USD list prices</b> (editable) and change often: check each provider before deciding.',
    inputs: [
      { id: 'visits', label: 'Visits per month', min: 1000, max: 5000000, val: 100000, log: true, unit: '/month' },
      { id: 'mb', label: 'Data per visit (HTML, JS, images)', min: 0.2, max: 8, val: 1.5, unit: 'MB' },
      { id: 'seats', label: 'Team members needing a paid seat', min: 1, max: 20, val: 3, unit: '' },
      { id: 'inst', label: 'SSR server instances (for the container option)', min: 1, max: 6, val: 2, unit: '' },
    ],
    plans: [
      { name: 'Azure Static Web Apps (SPA / SSG)', note: 'Free plan for hobby; Standard for production features', items: [
        { label: 'Standard plan per app', note: 'about $9; Free plan is $0 with 100 GB/month', unit: 'app-month', price: 9, qty: v => 1 },
        { label: 'Bandwidth above the included 100 GB', note: 'about $0.15 per GB', unit: 'GB', price: 0.15, qty: v => Math.max(0, v.visits * v.mb / 1024 - 100) },
      ] },
      { name: 'App Service Linux (Next.js server)', note: 'Basic B1 per instance (about $13) plus bandwidth', items: [
        { label: 'App Service B1 instances', unit: 'instance-month', price: 13, qty: v => v.inst },
        { label: 'Outbound data after the first 100 GB', note: 'about $0.087 per GB', unit: 'GB', price: 0.087, qty: v => Math.max(0, v.visits * v.mb / 1024 - 100) },
      ] },
      { name: 'Vercel Pro (managed Next.js)', note: 'per seat; includes a data allowance, overage billed', items: [
        { label: 'Pro seats', note: 'about $20 per seat', unit: 'seat-month', price: 20, qty: v => v.seats },
        { label: 'Data transfer above about 1 TB', note: 'about $0.15 per GB', unit: 'GB', price: 0.15, qty: v => Math.max(0, v.visits * v.mb / 1024 - 1000) },
      ] },
      { name: 'Static files on a CDN (Cloudflare / similar)', note: 'Static output only; many CDNs do not charge for egress on static assets', items: [
        { label: 'Static hosting plan', note: 'often $0 for static sites', unit: 'month', price: 0, qty: v => 1 },
      ] },
    ],
    tips: [
      'Static output is the cheapest by far. Every route you can make static or ISR is compute you do not pay for.',
      'Egress, not CPU, becomes the main bill for image-heavy sites: compress images, use modern formats and long cache headers.',
      'Serverless per-request pricing is great at low traffic and can surprise you at high traffic; compare with a flat-priced container at your real volume.',
      'Per-seat plans scale with team size, not traffic: review them when the team grows.',
      'Pricing pages change often. Treat these numbers as an order of magnitude and edit them.',
    ],
  },

  playground: [
    {
      title: 'Rendering modes: what does the user see?',
      desc: 'A page built at a fixed time, with a clock. Compare how fresh the content is and how long the first response takes in each mode. Numbers are simulated.',
      try: ['Switch modes and press Visit several times.', 'Change the ISR revalidate time and watch when a "rebuild" happens.', 'Raise the server delay and see which modes are affected.'],
      code: `const { useState, useRef } = React;

function App() {
  const [mode, setMode] = useState('SSG');
  const [revalidate, setRevalidate] = useState(10);
  const [serverMs, setServerMs] = useState(400);
  const [log, setLog] = useState([]);
  const built = useRef({ at: Date.now(), n: 1 });

  const age = () => Math.round((Date.now() - built.current.at) / 1000);

  function visit() {
    let ttfb = 0, fresh = '', note = '';
    if (mode === 'CSR') { ttfb = 30; fresh = 'live (fetched in browser)'; note = 'blank page until JS and API finish'; }
    if (mode === 'SSR') { ttfb = serverMs; fresh = 'live (rendered now)'; note = 'server renders every visit'; }
    if (mode === 'SSG') { ttfb = 20; fresh = 'built ' + age() + 's ago'; note = 'never changes until next deploy'; }
    if (mode === 'ISR') {
      ttfb = 20; fresh = 'built ' + age() + 's ago';
      if (age() >= revalidate) { built.current = { at: Date.now(), n: built.current.n + 1 }; note = 'stale served; rebuilt in background (build #' + built.current.n + ')'; }
      else note = 'served from cache (build #' + built.current.n + ')';
    }
    setLog(l => [mode + ': first byte ' + ttfb + ' ms, content ' + fresh + ' - ' + note, ...l].slice(0, 6));
  }
  return (
    <div style={{ fontFamily: 'sans-serif', padding: 12, fontSize: 14 }}>
      {['CSR', 'SSG', 'ISR', 'SSR'].map(m =>
        <button key={m} onClick={() => setMode(m)} style={{ margin: 2, fontWeight: mode === m ? 700 : 400 }}>{m}</button>)}
      <div>ISR revalidate: <input type="number" value={revalidate} onChange={e => setRevalidate(+e.target.value)} style={{ width: 50 }} /> s
        &nbsp; server time: <input type="number" value={serverMs} onChange={e => setServerMs(+e.target.value)} style={{ width: 60 }} /> ms</div>
      <button onClick={visit} style={{ margin: '8px 0' }}>Visit page</button>
      <ul>{log.map((l, i) => <li key={i}>{l}</li>)}</ul>
    </div>
  );
}`,
    },
    {
      title: 'Islands: hydrate only what is needed',
      desc: 'A page with five widgets. Choose which ones are interactive islands and see JavaScript sent, like Astro client directives.',
      try: ['Make only the cart an island.', 'Make everything an island and compare the JS size.', 'Add a widget of your own.'],
      code: `const { useState } = React;
const widgets = [
  { id: 'header', name: 'Header (static links)', kb: 6, needs: false },
  { id: 'article', name: 'Article text', kb: 2, needs: false },
  { id: 'cart', name: 'Cart button', kb: 18, needs: true },
  { id: 'search', name: 'Search box', kb: 25, needs: true },
  { id: 'comments', name: 'Comments (below fold)', kb: 40, needs: true },
];
function App() {
  const [on, setOn] = useState({ cart: true });
  const js = widgets.filter(w => on[w.id]).reduce((a, w) => a + w.kb, 12);
  const dead = widgets.filter(w => w.needs && !on[w.id]);
  return (
    <div style={{ fontFamily: 'sans-serif', padding: 12 }}>
      {widgets.map(w => (
        <label key={w.id} style={{ display: 'block' }}>
          <input type="checkbox" checked={!!on[w.id]} onChange={() => setOn(o => ({ ...o, [w.id]: !o[w.id] }))} />
          {' '}{w.name} ({w.kb} KB){w.needs ? ' - needs interactivity' : ''}
        </label>
      ))}
      <h3>JavaScript sent: {js} KB (12 KB base)</h3>
      {dead.length > 0 && <p style={{ color: 'darkorange' }}>Not interactive: {dead.map(d => d.name).join(', ')}</p>}
    </div>
  );
}`,
    },
  ],

  build: {
    intro: 'Create the same small page in three setups and compare what you get: a Vite SPA, React Router framework mode, and Astro with an island.',
    arch: 'Three folders, each with one product list page; compare output folders and what <code>npm run build</code> produces.',
    steps: [
      { t: 'Vite SPA', d: 'Static output, no server.', shell: 'npm create vite@latest spa -- --template react\ncd spa && npm install && npm run build\n# dist/ holds index.html + hashed JS: host anywhere static' },
      { t: 'React Router v7 framework mode', d: 'Loaders, SSR by default; set ssr false for SPA output.', shell: 'npx create-react-router@latest rr-app\ncd rr-app && npm install && npm run build',
        config: "// react-router.config.ts\nimport type { Config } from '@react-router/dev/config';\nexport default {\n  ssr: true,                 // set false for SPA mode\n  // prerender: ['/', '/about'],   // build static HTML for these routes\n} satisfies Config;" },
      { t: 'Astro with a React island', d: 'Static HTML, hydrate only the counter.', shell: 'npm create astro@latest site\ncd site\nnpx astro add react\nnpm run build',
        code: "---\n// src/pages/index.astro\nimport Counter from '../components/Counter.jsx';\n---\n<h1>Static heading</h1>\n<Counter client:visible />" },
      { t: 'Compare', d: 'Measure what each ships.', steps: '1. Open each build output folder and sum the .js file sizes.\n2. Run each with a preview command (<code>npm run preview</code> / <code>npm start</code>).\n3. In Chrome DevTools, Network tab, throttle to Fast 4G, disable cache, reload and note the first HTML and total JS.\n4. Write down which one you would host on a CDN only.' },
    ],
    verify: [
      'The Vite build has no server code; the Astro page sends the least JavaScript.',
      'The React Router app returns HTML with content in "view source" when ssr is true, and an empty shell when false.',
      'You can explain which of the three you would pick for an internal dashboard and for a blog.',
    ],
  },

  pitfalls: [
    { t: 'SSR for everything', symptom: 'High server bill and slow pages for content that never changes.', cause: 'Dynamic rendering is the default for the whole app.', fix: 'Pre-render or use ISR for public pages; reserve SSR for personal data.' },
    { t: 'A SPA where SEO matters', symptom: 'Pages are missing from search results or previews show no content.', cause: 'Content only exists after JavaScript runs.', fix: 'Use pre-rendering or SSR for public routes, or a framework.' },
    { t: 'Stale ISR content', symptom: 'Users see old prices after you update them.', cause: 'Revalidate time too long, or no on-demand revalidation.', fix: 'Call the revalidate API from your CMS or admin save, and show important data client-side.' },
    { t: 'Self-hosted ISR on several instances', symptom: 'Different users see different versions.', cause: 'Each instance has its own cache.', fix: 'Configure a shared cache handler or put a CDN in front with proper cache headers.' },
    { t: 'Serverless exhausts the database', symptom: 'Too many connections errors at traffic peaks.', cause: 'Every function instance opens its own connection.', fix: 'Use a connection pooler/proxy or an HTTP-based database driver.' },
    { t: 'Framework lock-in through every file', symptom: 'Migration would touch the whole codebase.', cause: 'Business logic written inside route files.', fix: 'Keep logic in plain modules and hooks; wrap framework components.' },
    { t: 'Starting with Create React App', symptom: 'Outdated tooling and security warnings.', cause: 'Old tutorials.', fix: 'Use Vite or a framework.' },
    { t: 'Choosing by hype', symptom: 'The team fights the tool for months.', cause: 'No match between app needs, team skills and hosting.', fix: 'Use the decision tree; prototype a vertical slice before committing.' },
  ],

  checklist: [
    'Chosen rendering mode per route, written down (static, ISR, SSR or client).',
    'Public pages that do not need per-user data are static or cached by a CDN.',
    'Hosting supports the framework features you use (ISR, image optimisation, streaming).',
    'A CDN fronts the site with correct cache headers.',
    'Environment variables separate public (browser) from secret (server) values.',
    'Database connection strategy fits the runtime (pool or proxy for serverless).',
    'Error and not-found pages exist and are tested.',
    'Business logic is independent of framework files.',
    'Monthly hosting cost estimated at expected and 10x traffic.',
  ],
  quiz: [
    { q: 'Which rendering mode builds HTML once at build time?', a: ['CSR', 'SSR', 'SSG', 'Hydration'], c: 2, why: 'SSG generates pages during the build.' },
    { q: 'What does ISR add to static pages?', a: ['Per-request rendering for all users', 'Background re-building after a time or on demand', 'Client-only rendering', 'No caching'], c: 1, why: 'Pages stay static but can refresh without a full redeploy.' },
    { q: 'An Astro component with <code>client:visible</code> is…', a: ['Never hydrated', 'Hydrated when it scrolls into view', 'Server-only', 'Hydrated before anything else'], c: 1, why: 'It becomes an island that hydrates when visible.' },
    { q: 'Which is best for a login-only internal dashboard?', a: ['Vite SPA', 'A fully SSR Next.js app', 'Astro static', 'Expo'], c: 0, why: 'No SEO needed, static hosting is simplest.' },
    { q: 'What is the status of Create React App?', a: ['Recommended', 'Deprecated', 'Replaced by Redux', 'Part of React 19'], c: 1, why: 'The React team deprecated it; use Vite or a framework.' },
    { q: 'Why can SSR be a bottleneck at traffic peaks?', a: ['It cannot', 'Each request uses server compute and may wait on a database', 'HTML is bigger', 'It disables the CDN'], c: 1, why: 'Per-request work is limited by server capacity and downstream systems.' },
    { q: 'What do React Router v7 loaders and actions do?', a: ['Style routes', 'Read data for a route and handle writes', 'Only bundle code', 'Replace JSX'], c: 1, why: 'Loaders read, actions write (form submissions).' },
    { q: 'Where does a CDN help most?', a: ['Running database queries', 'Serving cached HTML and assets near the user', 'Hydrating components', 'Type-checking'], c: 1, why: 'It absorbs repeat traffic so the origin stays calm.' },
  ],
});
