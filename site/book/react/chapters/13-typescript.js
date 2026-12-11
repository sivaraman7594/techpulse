BOOK.add({
  id: 'typescript', part: 13, order: 1, icon: '🔷', minutes: 45,
  title: 'TypeScript with React',
  tagline: 'Catch bugs while typing: props, events, refs, state, reducers, context, generics, and Zod for real API data.',
  summary: '<b>TypeScript</b> is JavaScript plus <b>types</b>: labels that describe what shape every value has. The editor and the compiler check them <b>before the app runs</b>. In React it turns "undefined is not a function" at 2 a.m. into a red underline at 2 p.m. Types are erased at build time, so they cost nothing at runtime, and that is also their limit: they cannot check data coming from the network. For that you pair TypeScript with a runtime schema such as <b>Zod</b>.',
  analogy: 'A courier company labels every parcel with a size, a weight and a destination type. The sorting machine rejects an oversized parcel at the depot, not at the customer\'s door. Types are those labels. But a label can lie if someone filled it wrongly at the sender\'s end, so for parcels from outside (API data) you still open the box and check (Zod).',
  points: [
    '<b>Strict mode on, always.</b> <code>"strict": true</code> in <code>tsconfig.json</code> is where most of the value is.',
    'Type <b>props with a type alias</b>; let TypeScript <b>infer</b> state, return values and most variables.',
    'Use <b>discriminated unions</b> (<code>status: \'loading\' | \'error\' | \'success\'</code>) so impossible states cannot be written.',
    'Events: <code>React.ChangeEvent&lt;HTMLInputElement&gt;</code>, <code>React.FormEvent&lt;HTMLFormElement&gt;</code>, <code>React.MouseEvent&lt;HTMLButtonElement&gt;</code>.',
    'Refs: <code>useRef&lt;HTMLInputElement&gt;(null)</code>. In React 19 <code>ref</code> is just a prop, so no <code>forwardRef</code> typing.',
    '<b>Types do not exist at runtime.</b> Validate API data with Zod and derive the TypeScript type with <code>z.infer</code>: one schema, one source of truth.',
    'Avoid <code>any</code> and avoid <code>as</code> casts; prefer <code>unknown</code> plus narrowing.',
    'Use utility types (<code>ComponentProps</code>, <code>Pick</code>, <code>Omit</code>, <code>Partial</code>, <code>ReturnType</code>) instead of copying types by hand.',
  ],
  read: [
    { h: 'Why TypeScript, and what it cannot do', p: `
      <p>In plain JavaScript a prop called <code>pric</code> instead of <code>price</code> shows <code>undefined</code> on screen. With TypeScript the editor underlines it immediately; autocomplete shows you every prop a component accepts; and renaming a field updates every use. For teams, types are documentation that cannot go out of date.</p>
      <ul>
        <li><b>Compile time only.</b> The browser never sees types. The build tool (Vite uses esbuild) simply removes them. TypeScript does <b>not</b> make your app slower or faster.</li>
        <li><b>Types check your code, not your data.</b> <code>const user = (await res.json()) as User</code> compiles even if the server sends something else. That is a lie to the compiler. Validate at the boundary (see Zod below).</li>
        <li><b>Gradual.</b> A project can mix <code>.js</code> and <code>.ts</code> files (<code>allowJs</code>). Migrate file by file, starting with shared types and utilities.</li>
      </ul>
      <p class="note">Two checks run separately: your <b>editor</b> (instant) and the <b>command</b> <code>tsc --noEmit</code> (in CI). Vite does <b>not</b> type-check during <code>vite build</code>; you must run <code>tsc</code> yourself, which the template does with <code>tsc -b &amp;&amp; vite build</code>.</p>` },
    { h: 'Setup with Vite', p: `
<pre><code>npm create vite@latest shop -- --template react-ts
cd shop &amp;&amp; npm install
npm run dev</code></pre>
      <p>You get <code>tsconfig.json</code> project references (<code>tsconfig.app.json</code> for src, <code>tsconfig.node.json</code> for the Vite config). Keep these options in the app config:</p>
<pre><code>{
  "compilerOptions": {
    "target": "ES2022",
    "module": "ESNext",
    "moduleResolution": "bundler",
    "jsx": "react-jsx",
    "strict": true,
    "noUncheckedIndexedAccess": true,
    "noFallthroughCasesInSwitch": true,
    "isolatedModules": true,
    "skipLibCheck": true,
    "noEmit": true
  },
  "include": ["src"]
}</code></pre>
      <ul>
        <li><code>strict</code> turns on <code>strictNullChecks</code> (the big one: <code>null</code>/<code>undefined</code> must be handled), <code>noImplicitAny</code> and friends.</li>
        <li><code>noUncheckedIndexedAccess</code> makes <code>arr[0]</code> typed <code>T | undefined</code>, which is honest.</li>
        <li><code>isolatedModules</code> is required by esbuild-style tools: each file must be compilable alone (use <code>import type</code> for types).</li>
        <li>Add the ESLint integration <code>typescript-eslint</code> for rules like no-floating-promises and no-explicit-any.</li>
      </ul>` },
    { h: 'Typing props and children', p: `
<pre><code>type ButtonProps = {
  label: string;
  variant?: 'primary' | 'danger';        // optional, limited choices
  onClick: () =&gt; void;                   // a callback
  children?: React.ReactNode;            // anything renderable
};

function Button({ label, variant = 'primary', onClick, children }: ButtonProps) {
  return &lt;button className={variant} onClick={onClick}&gt;{label}{children}&lt;/button&gt;;
}</code></pre>
      <ul>
        <li>Use <code>type</code> or <code>interface</code>: both work for props. Pick one per project (<code>type</code> is flexible with unions; <code>interface</code> can be extended and merged).</li>
        <li>Do <b>not</b> use <code>React.FC</code> by habit. A plain function with a typed props parameter is simpler and has no implicit <code>children</code>.</li>
        <li><code>React.ReactNode</code> = anything that can be rendered (string, element, array, null). <code>React.ReactElement</code> = a JSX element only. <code>React.JSX.Element</code> = the type JSX expressions have.</li>
        <li>Wrapping native elements: borrow their props.</li>
      </ul>
<pre><code>// all the props of a native button + ours
type Props = React.ComponentProps&lt;'button'&gt; &amp; { loading?: boolean };
function SubmitButton({ loading, children, ...rest }: Props) {
  return &lt;button {...rest} disabled={loading || rest.disabled}&gt;{loading ? '…' : children}&lt;/button&gt;;
}

// props of another component
type CardProps = React.ComponentProps&lt;typeof Card&gt;;
// shortcut with children
type WithKids = React.PropsWithChildren&lt;{ title: string }&gt;;</code></pre>` },
    { h: 'Typing events, refs and state', p: `
<pre><code>function SearchBox() {
  const [query, setQuery] = useState('');                     // inferred: string
  const [user, setUser] = useState&lt;User | null&gt;(null);        // must be explicit when starting null
  const inputRef = useRef&lt;HTMLInputElement&gt;(null);           // DOM ref: starts null

  function onChange(e: React.ChangeEvent&lt;HTMLInputElement&gt;) {
    setQuery(e.target.value);
  }
  function onSubmit(e: React.FormEvent&lt;HTMLFormElement&gt;) {
    e.preventDefault();
    inputRef.current?.focus();                                // optional chaining: may be null
  }
  return (
    &lt;form onSubmit={onSubmit}&gt;
      &lt;input ref={inputRef} value={query} onChange={onChange} /&gt;
    &lt;/form&gt;
  );
}</code></pre>
      <ul>
        <li><b>Inline handlers need no types</b>: <code>onChange={e =&gt; setQuery(e.target.value)}</code> is inferred from the element.</li>
        <li><b>Handler defined separately</b> needs the event type. Hover over the prop in your editor to see the expected type.</li>
        <li><code>useRef&lt;number&gt;(0)</code> is a mutable box (timer id); <code>useRef&lt;HTMLDivElement&gt;(null)</code> is a DOM ref. In React 19 types <code>useRef</code> always needs an argument.</li>
        <li><b>ref as prop (19)</b>: <code>function Field({ ref, ...p }: React.ComponentProps&lt;'input'&gt;)</code>: <code>ComponentProps&lt;'input'&gt;</code> already includes <code>ref</code>.</li>
        <li>Style objects: <code>React.CSSProperties</code>.</li>
      </ul>` },
    { h: 'Discriminated unions: make impossible states impossible', p: `
      <p>Many bugs come from state like <code>{ loading: true, error: 'x', data: [...] }</code>, where all three can be set at once. A discriminated union has a <b>tag field</b> and each variant carries only the data that makes sense for it.</p>
<pre><code>type Request =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'success'; items: Product[] };

function List({ req }: { req: Request }) {
  switch (req.status) {
    case 'idle':    return null;
    case 'loading': return &lt;Spinner /&gt;;
    case 'error':   return &lt;p&gt;{req.message}&lt;/p&gt;;          // message exists only here
    case 'success': return &lt;ul&gt;{req.items.map(i =&gt; &lt;li key={i.id}&gt;{i.name}&lt;/li&gt;)}&lt;/ul&gt;;
    default: {
      const _never: never = req;                           // compile error if a case is missing
      return _never;
    }
  }
}</code></pre>
      <p>The same idea types <b>reducers</b>: actions are a union tagged by <code>type</code>, and inside each <code>case</code> TypeScript knows the payload.</p>
<pre><code>type State = { items: CartItem[]; coupon: string | null };
type Action =
  | { type: 'add'; item: CartItem }
  | { type: 'remove'; id: string }
  | { type: 'coupon'; code: string }
  | { type: 'clear' };

function reducer(state: State, action: Action): State {
  switch (action.type) {
    case 'add':    return { ...state, items: [...state.items, action.item] };
    case 'remove': return { ...state, items: state.items.filter(i =&gt; i.id !== action.id) };
    case 'coupon': return { ...state, coupon: action.code };
    case 'clear':  return { items: [], coupon: null };
  }
}
const [state, dispatch] = useReducer(reducer, { items: [], coupon: null });
dispatch({ type: 'remove', id: 'a1' });        // OK
// dispatch({ type: 'remove' });               // error: id is missing</code></pre>` },
    { h: 'Typing context and custom hooks', p: `
      <p>The usual problem with context: the default value. Make the context <code>T | null</code> and give consumers a hook that throws when the provider is missing, so everywhere else the value is non-null.</p>
<pre><code>type Theme = 'light' | 'dark';
type ThemeCtx = { theme: Theme; toggle: () =&gt; void };

const ThemeContext = createContext&lt;ThemeCtx | null&gt;(null);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setTheme] = useState&lt;Theme&gt;('light');
  const value = useMemo(() =&gt; ({ theme, toggle: () =&gt; setTheme(t =&gt; (t === 'light' ? 'dark' : 'light')) }), [theme]);
  return &lt;ThemeContext value={value}&gt;{children}&lt;/ThemeContext&gt;;   // React 19 syntax
}

export function useTheme(): ThemeCtx {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used inside ThemeProvider');
  return ctx;
}</code></pre>
      <p>Custom hooks: type the parameters, let the return type be inferred, and return a <b>tuple with <code>as const</code></b> or an object.</p>
<pre><code>function useToggle(initial = false) {
  const [on, setOn] = useState(initial);
  const toggle = useCallback(() =&gt; setOn(v =&gt; !v), []);
  return [on, toggle] as const;                 // readonly [boolean, () =&gt; void], not (boolean | fn)[]
}

function useLocalStorage&lt;T&gt;(key: string, initial: T) {
  const [value, setValue] = useState&lt;T&gt;(() =&gt; {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : initial;   // JSON.parse is unchecked: validate for untrusted data
  });
  useEffect(() =&gt; localStorage.setItem(key, JSON.stringify(value)), [key, value]);
  return [value, setValue] as const;
}</code></pre>` },
    { h: 'Generic components and utility types', p: `
      <p>A <b>generic</b> component works with any item type and keeps the relationship between props: if <code>items</code> are <code>Product[]</code> then <code>renderItem</code> receives a <code>Product</code>.</p>
<pre><code>type ListProps&lt;T&gt; = {
  items: T[];
  getKey: (item: T) =&gt; string | number;
  renderItem: (item: T) =&gt; React.ReactNode;
};
function List&lt;T&gt;({ items, getKey, renderItem }: ListProps&lt;T&gt;) {
  return &lt;ul&gt;{items.map(i =&gt; &lt;li key={getKey(i)}&gt;{renderItem(i)}&lt;/li&gt;)}&lt;/ul&gt;;
}
&lt;List items={products} getKey={p =&gt; p.id} renderItem={p =&gt; p.name} /&gt;   // T inferred as Product

// in a .tsx file an arrow generic needs a comma: const List = &lt;T,&gt;(props: ListProps&lt;T&gt;) =&gt; …</code></pre>
      <table><tr><th>Utility</th><th>Does</th><th>Example</th></tr>
      <tr><td><code>Partial&lt;T&gt;</code></td><td>all fields optional</td><td>form patch objects</td></tr>
      <tr><td><code>Pick&lt;T, K&gt;</code> / <code>Omit&lt;T, K&gt;</code></td><td>choose / drop fields</td><td><code>Omit&lt;User, 'password'&gt;</code></td></tr>
      <tr><td><code>Record&lt;K, V&gt;</code></td><td>object with keys K</td><td><code>Record&lt;Status, string&gt;</code> labels</td></tr>
      <tr><td><code>ReturnType&lt;typeof fn&gt;</code></td><td>the return type of a function</td><td>type of a hook's result</td></tr>
      <tr><td><code>Awaited&lt;T&gt;</code></td><td>unwrap a Promise</td><td>type of fetched data</td></tr>
      <tr><td><code>ComponentProps&lt;typeof X&gt;</code></td><td>props of a component</td><td>wrapper components</td></tr>
      <tr><td><code>satisfies</code></td><td>check a value against a type without widening it</td><td>config objects</td></tr></table>` },
    { h: 'Typing API data: Zod and z.infer', p: `
      <p>TypeScript trusts you. The network does not deserve that trust. <b>Zod</b> describes the shape once, checks it at runtime, and gives you the static type for free.</p>
<pre><code>import { z } from 'zod';

const ProductSchema = z.object({
  id: z.number(),
  name: z.string().min(1),
  price: z.number().nonnegative(),
  tags: z.array(z.string()).default([]),
  createdAt: z.coerce.date(),               // string in JSON, Date in your code
});
const ProductsSchema = z.array(ProductSchema);

type Product = z.infer&lt;typeof ProductSchema&gt;;      // no hand-written duplicate type

async function getProducts(): Promise&lt;Product[]&gt; {
  const res = await fetch('/api/products');
  if (!res.ok) throw new Error('HTTP ' + res.status);
  return ProductsSchema.parse(await res.json());   // throws a readable ZodError if the shape is wrong
}

// non-throwing variant for forms and user input
const r = ProductSchema.safeParse(input);
if (!r.success) console.log(r.error.issues);       // each issue has a path and message</code></pre>
      <ul>
        <li>Use the same schema with <b>React Hook Form</b> (<code>zodResolver</code>) and in <b>Server Actions</b>: client and server agree.</li>
        <li><code>z.input&lt;typeof S&gt;</code> vs <code>z.output</code> differ when you use <code>coerce</code>, <code>default</code> or <code>transform</code>.</li>
        <li>Zod is one choice; Valibot and ArkType are alternatives. Generating types from an OpenAPI spec (openapi-typescript) is another route for big APIs.</li>
      </ul>` },
    { h: 'Common errors and how to read them', p: `
      <table><tr><th>Message (shortened)</th><th>Usual cause</th><th>Fix</th></tr>
      <tr><td><code>Object is possibly 'null'</code> / <code>'undefined'</code></td><td>ref, optional prop, <code>find()</code> result</td><td>check first, or <code>?.</code>, or default value. Avoid <code>!</code> unless you are certain.</td></tr>
      <tr><td><code>Type 'string' is not assignable to type '"a" | "b"'</code></td><td>a variable was widened to <code>string</code></td><td>declare with <code>as const</code>, or annotate the variable type</td></tr>
      <tr><td><code>Property 'x' does not exist on type 'never'</code></td><td>narrowing removed all possibilities</td><td>check your union and conditions</td></tr>
      <tr><td><code>Argument of type 'X' is not assignable to parameter of type 'SetStateAction&lt;Y&gt;'</code></td><td>state type was inferred too narrowly (e.g. <code>null</code>)</td><td><code>useState&lt;Y | null&gt;(null)</code></td></tr>
      <tr><td><code>JSX element type 'X' does not have any construct or call signatures</code></td><td>using a value that is not a component</td><td>check import / default export</td></tr>
      <tr><td><code>Parameter 'e' implicitly has an 'any' type</code></td><td>handler written outside JSX without a type</td><td>annotate the event type</td></tr>
      <tr><td><code>'X' refers to a value, but is being used as a type</code></td><td>forgot <code>typeof</code></td><td><code>typeof Component</code></td></tr></table>
      <p class="note">Read errors <b>from the bottom up</b>: the last line of a long TypeScript message usually says the real mismatch. Hover in the editor, or use "Go to type definition".</p>
      <p><b>Escape hatches, in order of preference:</b> fix the type; narrow with a check or a type guard (<code>function isUser(x: unknown): x is User</code>); <code>unknown</code> + validation; <code>// @ts-expect-error</code> with a reason (it fails when the error disappears); last resort <code>as</code> and <code>any</code>.</p>` },
  ],
  terms: [
    ['Type annotation', 'A label such as <code>count: number</code> telling TypeScript what a value can hold.'],
    ['Inference', 'TypeScript working out a type itself, e.g. <code>useState(0)</code> is a number state.'],
    ['Union type', 'A value that can be one of several types: <code>string | number</code>.'],
    ['Discriminated union', 'Union of object types with a shared tag field (<code>status</code>) that lets TypeScript narrow to one variant.'],
    ['Narrowing', 'Reducing a wide type to a precise one with checks such as <code>if (x)</code>, <code>typeof</code> or the tag field.'],
    ['Generic', 'A type parameter like <code>&lt;T&gt;</code> letting one component or function work with many types safely.'],
    ['strictNullChecks', 'Option (part of <code>strict</code>) that makes <code>null</code> and <code>undefined</code> separate types you must handle.'],
    ['unknown', 'A safe "any value" type: you must narrow it before use. Prefer it to <code>any</code>.'],
    ['any', 'Turns off type checking for a value. Use rarely.'],
    ['Type guard', 'A function or check that tells TypeScript a value has a specific type, e.g. <code>x is User</code>.'],
    ['Utility type', 'Built-in helpers like <code>Partial</code>, <code>Pick</code>, <code>Omit</code>, <code>Record</code>.'],
    ['ComponentProps', 'React helper giving the props type of an element (<code>\'button\'</code>) or a component.'],
    ['ReactNode', 'Type of anything React can render: elements, strings, numbers, arrays, null.'],
    ['Zod', 'Runtime schema library; <code>z.infer</code> derives the TypeScript type from a schema.'],
    ['satisfies', 'Operator that checks a value matches a type while keeping its precise literal type.'],
    ['tsc', 'The TypeScript compiler; with <code>--noEmit</code> it only type-checks.'],
  ],
  links: [
    ['React: Using TypeScript', 'https://react.dev/learn/typescript'],
    ['TypeScript Handbook', 'https://www.typescriptlang.org/docs/handbook/intro.html'],
    ['React TypeScript Cheatsheet', 'https://react-typescript-cheatsheet.netlify.app/'],
    ['Zod', 'https://zod.dev/'],
    ['typescript-eslint', 'https://typescript-eslint.io/'],
    ['Vite: TypeScript', 'https://vite.dev/guide/features.html#typescript'],
  ],
  related: ['tooling', 'reducers', 'context', 'custom-hooks', 'forms', 'testing'],

  arch: [
    {
      id: 'pipeline', title: 'From .tsx to the browser', vb: [360, 440],
      labels: { sent: 'changes', done: 'shipped', waiting: 'waiting', retry: 'retries', dlq: 'blocked', failed: 'dropped' },
      desc: 'Every code change passes the editor check, the CI type check, then the bundler strips the types. Types never reach the browser. Try a type error, or a huge repo with slow checks.',
      normal: 'Normal day: changes pass the checks and ship.',
      zones: [{ label: 'Your machine', x: 8, y: 70, w: 190, h: 80, tone: 'net' }, { label: 'CI and build', x: 8, y: 156, w: 344, h: 180, tone: 'ext' }],
      nodes: [
        { id: 'dev', label: 'Developer', sub: 'edits .tsx', icon: '👩‍💻', x: 180, y: 36, kind: 'source', rate: 1.2,
          info: { what: 'Writes components and commits changes.' } },
        { id: 'ed', label: 'Editor', sub: 'tsserver live', icon: '📝', x: 100, y: 112, conc: 6, cap: 12,
          info: { what: 'The editor runs the TypeScript language service: red underlines, autocomplete, rename.', breaks: ['Editor using a different TypeScript version than the project'] } },
        { id: 'ci', label: 'CI: tsc', sub: 'tsc --noEmit', icon: '🔎', x: 100, y: 192, conc: 3, cap: 3,
          info: { what: 'The authoritative check. Fails the pull request on any type error.', how: ['Use project references and incremental builds to keep it fast'], cost: 'Large repos: 30 s to several minutes.', breaks: ['Not run in CI: errors reach main because Vite does not type-check'] } },
        { id: 'bld', label: 'Vite build', sub: 'esbuild strips types', icon: '📦', x: 100, y: 272, conc: 4, cap: 5,
          info: { what: 'Removes the types and bundles JavaScript. No type checking happens here.' } },
        { id: 'out', label: 'Browser JS', sub: 'no types inside', icon: '🌐', x: 100, y: 352, kind: 'store', conc: 20, cap: 60,
          info: { what: 'Plain JavaScript runs. A wrong API shape here is NOT caught by types.' } },
        { id: 'fix', label: 'Fix errors', sub: 'red build', icon: '🛑', x: 280, y: 192, kind: 'dlq', queue: true, qmax: 20,
          info: { what: 'Changes that fail the type check wait here until fixed. This is the system working.' } },
      ],
      links: [
        { from: 'dev', to: 'ed', label: 'save', via: [[100, 36]] },
        { from: 'ed', to: 'ci', label: 'push', sync: true },
        { from: 'ci', to: 'bld' },
        { from: 'bld', to: 'out', label: 'deploy' },
        { from: 'ed', to: 'fix', fail: true, label: 'type error', via: [[280, 112]] },
      ],
      scenarios: [
        { id: 'err', label: 'Type errors', down: ['ci'], desc: '<b>A change breaks a type.</b> CI fails and the change goes to the "fix errors" queue instead of production. That is cheaper than a runtime bug.' },
        { id: 'big', label: 'Huge repo x4', load: 4, slow: { ci: 0.4 }, desc: '<b>Many developers, slow type check.</b> CI becomes the bottleneck. Use project references, <code>incremental</code>, and cache <code>tsbuildinfo</code>.' },
        { id: 'nobuild', label: 'Slow build', slow: { bld: 0.2 }, desc: '<b>The bundler is slow.</b> Types are not the culprit: esbuild strips them instantly. Look at plugins and bundle size.' },
      ],
    },
    {
      id: 'boundary', title: 'API data and Zod at the boundary', vb: [360, 440],
      labels: { sent: 'requests', done: 'rendered', waiting: 'waiting', retry: 'retries', dlq: 'error UI', failed: 'dropped' },
      desc: 'Types vanish at runtime, so data from the network is checked by a Zod schema before it reaches typed components. If the API changes shape, the error is caught at the boundary with a clear message.',
      normal: 'Normal day: the API matches the schema and the UI renders.',
      zones: [{ label: 'Browser', x: 8, y: 72, w: 344, h: 340, tone: 'net' }],
      nodes: [
        { id: 'cmp', label: 'Component', sub: 'needs products', icon: '🧩', x: 180, y: 36, kind: 'source', rate: 1.1,
          info: { what: 'A component asking for data through a hook such as <code>useQuery</code>.' } },
        { id: 'q', label: 'Query hook', sub: 'fetch + cache', icon: '🪝', x: 180, y: 112, conc: 6, cap: 10, retries: 1, retryDelay: 1,
          info: { what: 'Fetches, caches, retries. Typed with the schema output.', see: 'data-fetching' } },
        { id: 'api', label: 'API', sub: 'JSON over HTTP', icon: '🌐', x: 90, y: 192, kind: 'ext', conc: 4, cap: 5,
          info: { what: 'The server. Its real response may differ from what you assumed.', breaks: ['Backend renames a field', 'null where you expected a string'] } },
        { id: 'zod', label: 'Zod parse', sub: 'runtime check', icon: '🛡️', x: 90, y: 272, conc: 6, cap: 20,
          info: { what: 'Checks the JSON against the schema, coerces dates, applies defaults, and returns a typed value.', how: ['<code>schema.parse(json)</code> throws on mismatch', '<code>z.infer</code> gives the TypeScript type'] } },
        { id: 'ui', label: 'Typed UI', sub: 'Product[]', icon: '✅', x: 90, y: 352, kind: 'store', conc: 20, cap: 60,
          info: { what: 'Components receive data that is guaranteed to match its type.' } },
        { id: 'err', label: 'Error UI', sub: 'boundary / message', icon: '⚠️', x: 280, y: 272, kind: 'dlq', queue: true, qmax: 20,
          info: { what: 'A friendly error plus a log with the Zod issue path, instead of a crash deep in a component.' } },
      ],
      links: [
        { from: 'cmp', to: 'q' },
        { from: 'q', to: 'api', sync: true, label: 'fetch' },
        { from: 'api', to: 'zod', label: 'JSON' },
        { from: 'zod', to: 'ui', label: 'typed' },
        { from: 'q', to: 'err', fail: true, label: 'invalid / failed', via: [[280, 112]] },
      ],
      scenarios: [
        { id: 'drift', label: 'API changed shape', down: ['zod'], desc: '<b>The backend renamed a field.</b> Zod rejects the payload (red) and the app shows a clear error with the field path. Without Zod the UI would render <code>undefined</code> or crash later.' },
        { id: 'apidown', label: 'API down', down: ['api'], desc: '<b>The server fails.</b> The query hook retries once, then shows the error UI. Types cannot help here: this is a runtime concern.' },
        { id: 'slow', label: 'Slow API', slow: { api: 0.2 }, desc: '<b>The API is slow.</b> The query backlog grows. Show skeletons and use caching.' },
      ],
    },
  ],

  flows: [
    {
      title: 'Where TypeScript checks happen', diagram: 'pipeline',
      steps: [
        { t: 'You type in the editor', links: ['dev>ed'], d: '<p>The language service re-checks the file as you type. Mistakes get a red underline; hover shows the message. This is the fastest feedback loop.</p>' },
        { t: 'You push; CI runs tsc', links: ['ed>ci'], d: '<p>A pipeline step runs <code>tsc --noEmit</code> (or <code>tsc -b</code>). It checks the whole project, including files you did not open.</p>', tip: 'Also run <code>eslint</code> with typescript-eslint in the same job.' },
        { t: 'Type errors block the merge', links: ['ed>fix'], d: '<p>Any error fails the check. The author fixes it before it can ship.</p>', warn: 'Do not allow <code>// @ts-ignore</code> without a reason; prefer <code>@ts-expect-error</code>.' },
        { t: 'The bundler strips types', links: ['ci>bld'], d: '<p>Vite uses esbuild to remove annotations and compile JSX. It does not check types, which is why step 2 matters.</p>' },
        { t: 'Plain JavaScript ships', links: ['bld>out'], d: '<p>The browser runs JavaScript. A type is only a promise made at compile time; wrong data at runtime still breaks, so validate boundaries.</p>' },
      ],
    },
    {
      title: 'Data crossing the boundary', diagram: 'boundary',
      steps: [
        { t: 'A component asks for data', links: ['cmp>q'], d: '<p>The hook is typed: <code>useQuery</code> returns <code>Product[] | undefined</code>.</p>' },
        { t: 'The request is sent', links: ['q>api'], d: '<p>A normal <code>fetch</code>. <code>res.json()</code> returns <code>any</code>: here the compiler stops helping.</p>' },
        { t: 'Zod validates the JSON', links: ['api>zod'], d: '<p><code>ProductsSchema.parse(json)</code> checks every field, coerces dates, and produces a value of the inferred type.</p>' },
        { t: 'Typed data reaches the UI', links: ['zod>ui'], d: '<p>From now on all code can rely on the type, with no defensive checks on every line.</p>' },
        { t: 'Mismatch goes to the error UI', links: ['q>err'], d: '<p>If parsing fails, the hook reports an error. Show a message and send the Zod issues (path + message) to your logging.</p>' },
      ],
    },
  ],

  options: {
    intro: 'How much type safety do you want, and how do you keep types and runtime data in agreement?',
    cols: ['', 'Plain JavaScript + JSDoc', 'TypeScript, hand-written types', 'TypeScript + Zod', 'Generated from OpenAPI / GraphQL'],
    rows: [
      ['Editor help', 'Some (JSDoc)', 'Full', 'Full', 'Full'],
      ['Runtime validation', 'None', 'None', 'Yes', 'None (types only) unless added'],
      ['Types can drift from API', 'Always', 'Yes', 'No (schema is the check)', 'No (regenerate)'],
      ['Effort', 'Lowest', 'Low', 'Medium', 'Medium, needs tooling'],
      ['Best for', 'Tiny scripts, prototypes', 'Internal data you control', 'Third-party or changing APIs, forms', 'Large typed backends'],
    ],
    best: [
      { name: 'TypeScript + Zod', when: 'The default for apps that call APIs or accept user input.' },
      { name: 'Generated types', when: 'A big API with a spec; combine with a thin runtime check for critical endpoints.' },
      { name: 'Hand-written only', when: 'Purely internal state, UI props and utilities.' },
    ],
  },
  decide: {
    title: 'How should I type this?', start: 'q1',
    nodes: {
      q1: { q: 'Where does the value come from?', a: [['My own component props / state', 'q2'], ['A network response or user input', 'rZod'], ['localStorage / URL params', 'rZod'], ['A third-party library', 'rLib']] },
      q2: { q: 'Can the value be in several states with different data?', a: [['Yes (loading / error / success)', 'rUnion'], ['No, one shape', 'rType']] },
      rZod: { r: 'Zod schema + z.infer', why: 'Types vanish at runtime. Validate at the boundary and derive the type.' },
      rLib: { r: 'Use its bundled types (or @types/package)', why: 'Hover to see them; use ComponentProps or ReturnType to derive your own.' },
      rUnion: { r: 'Discriminated union', why: 'A tag field makes impossible states unrepresentable and gives exhaustive switches.' },
      rType: { r: 'type alias, let inference do the rest', why: 'Annotate props and exported functions; infer local variables.' },
    },
  },

  playground: [
    {
      title: 'Discriminated union state machine',
      desc: 'The pattern from the TypeScript section, in plain JS: a reducer where each <code>status</code> carries only its own data, and illegal transitions are ignored. Run it and try the buttons in a wrong order.',
      try: ['Click Succeed without Start: nothing happens (illegal transition).', 'Add a "cancelled" status.', 'Make the reducer throw on unknown actions, like a TS exhaustive check.'],
      code: `const { useReducer } = React;

function reducer(state, action) {
  switch (state.status) {
    case 'idle':
      if (action.type === 'start') return { status: 'loading', startedAt: Date.now() };
      break;
    case 'loading':
      if (action.type === 'succeed') return { status: 'success', items: ['Tea', 'Rice', 'Dal'] };
      if (action.type === 'fail') return { status: 'error', message: 'Network down' };
      break;
    case 'error':
    case 'success':
      if (action.type === 'reset') return { status: 'idle' };
      break;
  }
  console.log('ignored:', action.type, 'in', state.status);
  return state;
}

function App() {
  const [s, dispatch] = useReducer(reducer, { status: 'idle' });
  return (
    <div style={{ fontFamily: 'sans-serif', padding: 12 }}>
      {['start', 'succeed', 'fail', 'reset'].map(t =>
        <button key={t} onClick={() => dispatch({ type: t })} style={{ margin: 2 }}>{t}</button>)}
      <h3>status: {s.status}</h3>
      {s.status === 'loading' && <p>Loading...</p>}
      {s.status === 'error' && <p style={{ color: 'crimson' }}>{s.message}</p>}
      {s.status === 'success' && <ul>{s.items.map(i => <li key={i}>{i}</li>)}</ul>}
      <pre style={{ fontSize: 12 }}>{JSON.stringify(s)}</pre>
    </div>
  );
}`,
    },
    {
      title: 'A tiny Zod-like validator',
      desc: 'Validate JSON at the boundary. The schema is data; <code>parse</code> returns either the value or a list of issues with paths: the same idea as <code>safeParse</code>.',
      try: ['Break the JSON: change price to a string.', 'Add a new field to the schema.', 'Add a "min" rule for name length.'],
      code: `const { useState } = React;

const t = {
  string: v => typeof v === 'string' || 'expected string',
  number: v => (typeof v === 'number' && !isNaN(v)) || 'expected number',
  array: of => v => (Array.isArray(v) && v.every(x => typeof x === of)) || 'expected array of ' + of,
};
const schema = { id: t.number, name: t.string, price: t.number, tags: t.array('string') };

function safeParse(schema, data) {
  const issues = [];
  if (typeof data !== 'object' || data === null) return { success: false, issues: ['root: expected object'] };
  for (const key in schema) {
    const res = schema[key](data[key]);
    if (res !== true) issues.push(key + ': ' + res);
  }
  return issues.length ? { success: false, issues } : { success: true, data };
}

function App() {
  const [text, setText] = useState('{ "id": 1, "name": "Tea", "price": "40", "tags": ["drink"] }');
  let result;
  try { result = safeParse(schema, JSON.parse(text)); } catch (e) { result = { success: false, issues: ['invalid JSON'] }; }
  return (
    <div style={{ fontFamily: 'sans-serif', padding: 12 }}>
      <textarea rows={4} style={{ width: '100%' }} value={text} onChange={e => setText(e.target.value)} />
      {result.success
        ? <p style={{ color: 'green' }}>Valid: safe to use as Product</p>
        : <ul style={{ color: 'crimson' }}>{result.issues.map(i => <li key={i}>{i}</li>)}</ul>}
    </div>
  );
}`,
    },
    {
      title: 'Generic list component',
      desc: 'A component that works with any item shape through <code>getKey</code> and <code>renderItem</code>: what <code>List&lt;T&gt;</code> does in TypeScript, with the same props contract.',
      try: ['Render a list of numbers.', 'Pass a render function that shows a badge.', 'Add an <code>empty</code> prop for the no-items case.'],
      code: `function List({ items, getKey, renderItem, empty = 'Nothing here' }) {
  if (items.length === 0) return <p><i>{empty}</i></p>;
  return <ul>{items.map(i => <li key={getKey(i)}>{renderItem(i)}</li>)}</ul>;
}

const products = [{ id: 1, name: 'Tea', price: 40 }, { id: 2, name: 'Rice', price: 62 }];
const users = [{ email: 'a@x.com', admin: true }, { email: 'b@x.com', admin: false }];

function App() {
  return (
    <div style={{ fontFamily: 'sans-serif', padding: 12 }}>
      <h4>Products</h4>
      <List items={products} getKey={p => p.id} renderItem={p => p.name + ': Rs ' + p.price} />
      <h4>Users</h4>
      <List items={users} getKey={u => u.email} renderItem={u => u.email + (u.admin ? ' (admin)' : '')} />
      <h4>Empty</h4>
      <List items={[]} getKey={x => x} renderItem={x => x} empty="No orders yet" />
    </div>
  );
}`,
    },
  ],

  build: {
    intro: 'Create a typed React project with strict settings, typed props, a discriminated-union reducer, a typed context, and a Zod-validated fetch.',
    arch: 'Vite react-ts → <code>types.ts</code> + Zod schema → <code>useProducts</code> hook → typed <code>ProductList</code> → type-check script and a test.',
    steps: [
      { t: 'Create the project and add Zod', d: 'The template already has strict mode.', shell: 'npm create vite@latest typed-shop -- --template react-ts\ncd typed-shop\nnpm install\nnpm i zod\nnpm run build   # runs tsc -b then vite build' },
      { t: 'Tighten tsconfig', d: 'Add the extra safety flags in <code>tsconfig.app.json</code>.', config: '// tsconfig.app.json (compilerOptions excerpt)\n{\n  "strict": true,\n  "noUncheckedIndexedAccess": true,\n  "noImplicitOverride": true,\n  "exactOptionalPropertyTypes": false,\n  "verbatimModuleSyntax": true\n}' },
      { t: 'Schema and inferred type', d: 'One schema, one type, one validated fetch.', code: "// src/products.ts\nimport { z } from 'zod';\n\nexport const ProductSchema = z.object({\n  id: z.number(),\n  name: z.string(),\n  price: z.number().nonnegative(),\n});\nexport type Product = z.infer<typeof ProductSchema>;\n\nexport async function fetchProducts(): Promise<Product[]> {\n  const res = await fetch('/api/products');\n  if (!res.ok) throw new Error('HTTP ' + res.status);\n  return z.array(ProductSchema).parse(await res.json());\n}" },
      { t: 'A discriminated-union hook', d: 'The component cannot read <code>items</code> while loading.', code: "// src/useProducts.ts\nimport { useEffect, useState } from 'react';\nimport { fetchProducts, type Product } from './products';\n\ntype State =\n  | { status: 'loading' }\n  | { status: 'error'; message: string }\n  | { status: 'success'; items: Product[] };\n\nexport function useProducts(): State {\n  const [state, setState] = useState<State>({ status: 'loading' });\n  useEffect(() => {\n    let ignore = false;\n    fetchProducts()\n      .then(items => { if (!ignore) setState({ status: 'success', items }); })\n      .catch((e: unknown) => { if (!ignore) setState({ status: 'error', message: e instanceof Error ? e.message : 'Unknown error' }); });\n    return () => { ignore = true; };\n  }, []);\n  return state;\n}" },
      { t: 'A typed component and a test', d: 'Props are checked; the test checks behaviour.', code: "// src/ProductList.tsx\nimport { useProducts } from './useProducts';\n\nexport function ProductList() {\n  const s = useProducts();\n  if (s.status === 'loading') return <p>Loading…</p>;\n  if (s.status === 'error') return <p role=\"alert\">{s.message}</p>;\n  return <ul>{s.items.map(p => <li key={p.id}>{p.name}: {p.price}</li>)}</ul>;\n}",
        test: "// src/products.test.ts\nimport { expect, test } from 'vitest';\nimport { ProductSchema } from './products';\n\ntest('rejects a string price', () => {\n  const r = ProductSchema.safeParse({ id: 1, name: 'Tea', price: '40' });\n  expect(r.success).toBe(false);\n});" },
      { t: 'Type-check in CI', d: 'Run the compiler and lint on every pull request.', shell: 'npx tsc -b --noEmit\nnpx eslint .\nnpx vitest run' },
    ],
    verify: [
      'Changing <code>price</code> to <code>cost</code> in the schema makes <code>ProductList</code> show a red underline.',
      'In <code>ProductList</code>, <code>s.items</code> is an error before the status check and fine after it.',
      'The test fails if the schema accepts a string price.',
      '<code>npm run build</code> fails on any type error.',
    ],
  },

  pitfalls: [
    { t: 'Casting API data with as', symptom: 'Types say Product[], runtime crashes on <code>undefined.toFixed</code>.', cause: '<code>res.json() as Product[]</code> only silences the compiler.', fix: 'Parse with a Zod schema and derive the type.' },
    { t: 'Non-null assertion everywhere', symptom: 'Frequent "cannot read properties of null" despite TypeScript.', cause: 'Using <code>!</code> to silence strict null checks.', fix: 'Handle null with a check or early return; use <code>?.</code>.' },
    { t: 'any spreading', symptom: 'Autocomplete stops working across a whole feature.', cause: 'One <code>any</code> flows into everything it touches.', fix: 'Use <code>unknown</code> and narrow; enable <code>no-explicit-any</code> in ESLint.' },
    { t: 'Vite does not type-check', symptom: 'App runs although there are type errors; they appear later in CI.', cause: 'esbuild only strips types.', fix: 'Run <code>tsc --noEmit</code> in the build script and CI.' },
    { t: 'useState(null) infers null', symptom: '<code>setUser(user)</code> errors: not assignable to SetStateAction&lt;null&gt;.', cause: 'No type argument.', fix: '<code>useState&lt;User | null&gt;(null)</code>.' },
    { t: 'Overusing React.FC', symptom: 'Props get an implicit children you did not intend; generics are awkward.', cause: 'Old tutorials.', fix: 'Plain function with typed props; declare <code>children</code> explicitly.' },
    { t: 'Duplicated types', symptom: 'Type and validation rules disagree.', cause: 'A hand-written interface plus a separate validator.', fix: '<code>z.infer</code> from one schema.' },
    { t: 'Optional props that are really required', symptom: 'Many <code>?</code> and defensive checks inside the component.', cause: 'Props typed loosely to make callers compile.', fix: 'Make required props required; use unions to model real variants.' },
  ],

  checklist: [
    '<code>"strict": true</code> is on (and <code>noUncheckedIndexedAccess</code> considered).',
    'CI runs <code>tsc --noEmit</code>; the build fails on type errors.',
    'typescript-eslint is configured, with <code>no-explicit-any</code> and <code>no-floating-promises</code>.',
    'All network and storage data goes through a runtime schema.',
    'State with several modes uses a discriminated union, with an exhaustive <code>never</code> check.',
    'Context has a hook that throws outside its provider.',
    'No casual <code>as</code> casts or <code>!</code>; exceptions have a comment.',
    'Shared types live in one place and are derived (z.infer, ComponentProps), not copied.',
    '<code>@types/react</code> matches the installed React major version.',
  ],
  quiz: [
    { q: 'Does TypeScript check the shape of JSON from an API at runtime?', a: ['Yes, always', 'No, types are erased; use a runtime schema', 'Only in strict mode', 'Only with React 19'], c: 1, why: 'Types exist only at compile time.' },
    { q: 'How do you type <code>useState</code> that starts as null but later holds a User?', a: ['useState(null)', 'useState<User | null>(null)', 'useState<User>()', 'useState<any>()'], c: 1, why: 'Give the union explicitly so later values are allowed.' },
    { q: 'What is the benefit of a discriminated union for request state?', a: ['Smaller bundle', 'Impossible combinations cannot be created and narrowing works', 'Faster rendering', 'Automatic fetching'], c: 1, why: 'Each status only has its own fields.' },
    { q: 'Which event type fits an input onChange handler defined outside JSX?', a: ['React.MouseEvent', 'React.ChangeEvent&lt;HTMLInputElement&gt;', 'Event', 'React.FormEvent&lt;HTMLDivElement&gt;'], c: 1, why: 'ChangeEvent with the element type gives e.target.value.' },
    { q: 'What does <code>z.infer&lt;typeof Schema&gt;</code> give you?', a: ['A runtime validator', 'The TypeScript type of the schema output', 'A JSON file', 'A React component'], c: 1, why: 'It derives the static type from the schema.' },
    { q: 'Why run <code>tsc --noEmit</code> in CI when Vite already builds?', a: ['Vite is slow', 'Vite strips types but does not check them', 'tsc minifies code', 'It is required by React'], c: 1, why: 'esbuild does not type-check.' },
    { q: 'Safest alternative to <code>any</code> for an unknown value?', a: ['object', 'unknown plus narrowing', 'never', 'Function'], c: 1, why: 'unknown forces a check before use.' },
    { q: 'In React 19, how do you accept a ref in a function component?', a: ['It needs forwardRef', 'As a normal prop named ref', 'With useImperativeHandle only', 'It is impossible'], c: 1, why: 'ref is a regular prop for function components in 19.' },
  ],
});
