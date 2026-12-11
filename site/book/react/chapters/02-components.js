BOOK.add({
  id: 'components-props', part: 2, order: 1, icon: '🧩', minutes: 40,
  title: 'Components and props',
  tagline: 'Function components, props, defaults, children, one-way data flow and pure rendering.',
  summary: `A component is a JavaScript function that takes an object of <b>props</b> and returns JSX. Props are how a parent configures a child. They flow <b>down</b> the tree, they are <b>read-only</b>, and a component that only turns props into JSX (with no side effects) is <b>pure</b>, which is what lets React render it whenever it likes.`,
  analogy: `A component is a rubber stamp and props are the ink and the text you load into it. The same stamp (component) can print "Tea - Rs 120" or "Coffee - Rs 240" depending on what you load. The stamp never changes what you loaded; if you want different output you load different props.`,
  points: [
    `A component is a function with a <b>Capitalised name</b> that returns JSX (or <code>null</code>).`,
    `Props are a single object argument: <code>function Card({ title, price })</code>. Destructure them in the parameter list.`,
    `Props are <b>read-only</b>. Never write <code>props.x = ...</code>. To change something, the owner of the data changes its state and passes new props.`,
    `Data flows <b>one way, down</b>. A child talks upward by calling a function it received as a prop (<code>onSelect</code>, <code>onChange</code>).`,
    `<code>children</code> is the prop for whatever you put between the opening and closing tags.`,
    `Defaults are plain JavaScript default values (<code>size = 'md'</code>). In React 19 <code>defaultProps</code> and <code>propTypes</code> no longer work on function components.`,
    `Keep render <b>pure</b>: same props and state give the same JSX; no mutating outside variables, no fetching, no timers inside the function body.`,
  ],
  read: [
    { h: 'Function components', p: `
      <p>Since React 16.8 (hooks) almost every component is a function. A class component still works and you will meet it in old code, but you do not write new ones.</p>
<pre><code>// Card.jsx
export default function Card({ title, price, inStock = true }) {
  return (
    &lt;article className="card"&gt;
      &lt;h3&gt;{title}&lt;/h3&gt;
      &lt;p&gt;Rs {price}&lt;/p&gt;
      {!inStock &amp;&amp; &lt;span&gt;Sold out&lt;/span&gt;}
    &lt;/article&gt;
  );
}

// usage
&lt;Card title="Masala tea" price={120} /&gt;
&lt;Card title="Filter coffee" price={240} inStock={false} /&gt;</code></pre>
      <p>Rules of thumb: one component per file (small helpers may share a file), file name equals component name (<code>Card.jsx</code>), use a <b>named function</b> so DevTools and error messages show a real name.</p>` },
    { h: 'Passing props', p: `
      <p>Strings can be written with quotes: <code>title="Tea"</code>. Everything else goes in braces: numbers <code>price={120}</code>, booleans <code>inStock={false}</code>, objects <code>style={{ color: 'red' }}</code>, arrays and functions <code>onSelect={handleSelect}</code>. A prop with no value is <code>true</code>: <code>&lt;Button disabled /&gt;</code>.</p>
<pre><code>const product = { id: 7, title: 'Tea', price: 120 };
&lt;Card {...product} /&gt;           // spread: passes id, title, price
&lt;Card key={product.id} title={product.title} price={product.price} /&gt;</code></pre>
      <p>Pass the <b>smallest data</b> the child needs. Passing the whole <code>user</code> object when the child shows only a name makes the child depend on the object's shape and re-render for unrelated changes.</p>` },
    { h: 'Default values, rest and forwarding', p: `
      <p>Use ordinary JavaScript defaults in the parameter list. Collect "everything else" with rest and forward it to a DOM element, so your wrapper behaves like the native element.</p>
<pre><code>export default function Button({ variant = 'primary', children, ...rest }) {
  return (
    &lt;button className={'btn btn-' + variant} {...rest}&gt;
      {children}
    &lt;/button&gt;
  );
}

&lt;Button variant="ghost" onClick={save} disabled aria-label="Save"&gt;Save&lt;/Button&gt;</code></pre>
      <p><b>React 19 changes:</b> <code>defaultProps</code> on function components is removed (use default parameters) and <code>propTypes</code> is ignored (use TypeScript, see <a href="#/c/typescript">TypeScript</a>). <code>ref</code> is now an ordinary prop for function components, so <code>forwardRef</code> is no longer needed: <code>function Input({ ref, ...rest }) { return &lt;input ref={ref} {...rest} /&gt; }</code>.</p>` },
    { h: 'Children', p: `
      <p>Anything between the tags arrives as <code>props.children</code>: text, elements, arrays, even functions. This is how you build wrappers (cards, modals, layouts) without the wrapper knowing its content.</p>
<pre><code>function Panel({ title, children }) {
  return (
    &lt;section&gt;
      &lt;h2&gt;{title}&lt;/h2&gt;
      {children}
    &lt;/section&gt;
  );
}

&lt;Panel title="Cart"&gt;
  &lt;CartList /&gt;
  &lt;p&gt;Total: Rs 300&lt;/p&gt;
&lt;/Panel&gt;</code></pre>
      <p>More on slots and patterns in <a href="#/c/composition">Composition</a>.</p>` },
    { h: 'Props are read-only, data flows one way', p: `
      <p>A component must never modify its props. If a child could change what the parent gave it, you could no longer reason about where a value came from. Instead:</p>
      <ul>
        <li>The <b>owner</b> of the data keeps it in state.</li>
        <li>It passes the value down as a prop, and a <b>function</b> down as another prop.</li>
        <li>The child calls the function (an event "bubbling up" in your own code); the owner updates state; React re-renders with new props.</li>
      </ul>
<pre><code>function Parent() {
  const [qty, setQty] = useState(1);
  return &lt;QtyPicker value={qty} onChange={setQty} /&gt;;   // data down, events up
}
function QtyPicker({ value, onChange }) {
  return &lt;button onClick={() =&gt; onChange(value + 1)}&gt;{value}&lt;/button&gt;;
}</code></pre>
      <p class="note">If two siblings need the same data, move the state up to their closest common parent ("lifting state up"). If passing through many layers gets painful, see <a href="#/c/context">Context</a>.</p>` },
    { h: 'Pure components', p: `
      <p>React may call your component more than once (StrictMode does so on purpose in development, concurrent rendering may pause and restart). That only works if the function is <b>pure</b>: it does not change anything that existed before it was called, and the same inputs give the same output.</p>
<pre><code>let guests = 0;
function Greeting() {            // IMPURE: changes an outer variable
  guests = guests + 1;
  return &lt;p&gt;Guest #{guests}&lt;/p&gt;;
}

function Greeting({ n }) {       // PURE: output depends only on props
  return &lt;p&gt;Guest #{n}&lt;/p&gt;;
}</code></pre>
      <p>Side effects (fetching, subscriptions, changing the document title, timers) belong in <b>event handlers</b> or in <code>useEffect</code>, not in the body. Creating and changing <i>local</i> variables during render is fine.</p>` },
    { h: 'Naming, files and structure', p: `
      <ul>
        <li><b>Components</b> PascalCase (<code>ProductCard</code>), <b>hooks</b> start with <code>use</code> (<code>useCart</code>), <b>handlers</b> named <code>handleX</code> inside, passed as <code>onX</code> props (<code>onSelect</code>).</li>
        <li>Prop names describe the <i>what</i>, not the <i>who</i>: <code>onSelect</code>, not <code>onParentClick</code>.</li>
        <li>Do not define a component <b>inside</b> another component's body: it becomes a new component type on every render, and its state resets.</li>
        <li>Start with a folder by feature (<code>features/cart/</code>), shared UI in <code>components/ui/</code>. See <a href="#/c/architecture">Architecture</a>.</li>
        <li>Split a component when it has two reasons to change, when JSX gets long, or when a piece is reused.</li>
        <li>Keep props few (under about 6). Many props often mean the component does too much, or wants <code>children</code>.</li>
      </ul>` },
    { h: 'Why a child re-renders (and why that is usually fine)', p: `
      <p>When a parent renders, React renders its children again, even if their props did not change. That is cheap for small trees. If it ever shows up in the Profiler, options are: move state down, pass <code>children</code> (see Composition), <code>React.memo</code> or let the React Compiler do it. Details in <a href="#/c/rendering">Rendering</a> and <a href="#/c/memo-hooks">memo and hooks</a>. Do not optimise before you measure.</p>` },
  ],
  terms: [
    [`Component`, `A function returning JSX, named with a capital letter.`],
    [`Props`, `The object of inputs a component receives from its parent.`],
    [`children`, `Special prop holding the JSX placed between a component's opening and closing tags.`],
    [`One-way data flow`, `Data moves from parent to child through props; changes travel up through callbacks.`],
    [`Read-only props`, `A component must not modify the props it receives.`],
    [`Pure function`, `Same input, same output, no side effects on anything outside.`],
    [`Side effect`, `Anything that reaches outside the function: network, timers, DOM, mutating outer variables.`],
    [`Default parameter`, `A fallback in destructuring such as <code>{ size = 'md' }</code> used when the prop is undefined.`],
    [`Rest props`, `<code>...rest</code> collecting remaining props, often spread onto a DOM element.`],
    [`Lifting state up`, `Moving shared state to the closest common parent so siblings can use it.`],
    [`Callback prop`, `A function passed as a prop (<code>onChange</code>) so a child can notify its parent.`],
    [`Prop drilling`, `Passing a prop through several layers that do not use it. Context or composition can fix it.`],
    [`Controlled by parent`, `A component whose value comes from props and changes through callbacks.`],
    [`Class component`, `Legacy style using <code>class X extends Component</code>. Still works, not used for new code.`],
    [`StrictMode`, `Development helper that renders twice to expose impure components.`],
  ],
  links: [
    [`React: Your first component`, `https://react.dev/learn/your-first-component`],
    [`React: Passing props to a component`, `https://react.dev/learn/passing-props-to-a-component`],
    [`React: Keeping components pure`, `https://react.dev/learn/keeping-components-pure`],
    [`React: Sharing state between components`, `https://react.dev/learn/sharing-state-between-components`],
    [`React 19: ref as a prop`, `https://react.dev/blog/2024/12/05/react-19#ref-as-a-prop`],
  ],

  arch: [
    {
      id: 'props', title: 'Props flowing down, events flowing up', vb: [360, 480],
      desc: `A click calls a handler, which sets state in the <code>Parent</code>. The parent re-renders and passes props to all three cards. Watch how one state change touches every child, and what happens when one child throws an error.`,
      normal: `Normal day: each click updates state, the parent renders, all cards render and the DOM is patched.`,
      labels: { sent: 'clicks', done: 'DOM patches', waiting: 'waiting', retry: 'retries', dlq: 'error screens', failed: 'dropped' },
      nodes: [
        { id: 'click', label: 'User click', sub: '"add to cart"', icon: '👆', x: 180, y: 40, kind: 'source', rate: 0.9, info: { what: `A DOM event reaches React's event system.` } },
        { id: 'handler', label: 'onClick', sub: 'event handler', icon: '🖱️', x: 180, y: 115, conc: 4, cap: 10,
          info: { what: `Your function runs. It calls <code>setCart(...)</code>. It does not change the DOM itself.`, see: 'state-events' } },
        { id: 'state', label: 'State update', sub: 'queued', icon: '🗂️', x: 180, y: 190, kind: 'queue', queue: true, qmax: 20, cap: 6,
          info: { what: `React queues the update and batches several into one render.`, how: [`Updates inside one event are batched`] } },
        { id: 'parent', label: 'Parent', sub: 'owns the state', icon: '👪', x: 180, y: 265, fanout: true, conc: 3, cap: 6,
          info: { what: `Renders again with the new state and passes props to every child (fan-out).`, how: [`Children re-render by default even if props are equal`], breaks: [`One child throwing without an error boundary breaks the whole screen`], see: 'rendering' } },
        { id: 'c1', label: 'Card A', sub: 'props: tea', icon: '🔹', x: 65, y: 340, w: 96, conc: 3, cap: 8, info: { what: `Pure component: output depends only on its props.` } },
        { id: 'c2', label: 'Card B', sub: 'props: coffee', icon: '🔹', x: 180, y: 340, w: 96, conc: 3, cap: 8, info: { what: `Same component, different props.`, breaks: [`Reading <code>product.name</code> when product is undefined throws and unmounts the tree`] } },
        { id: 'c3', label: 'Card C', sub: 'props: soda', icon: '🔹', x: 295, y: 340, w: 96, conc: 3, cap: 8, info: { what: `A card whose render could be expensive (images, formatting).` } },
        { id: 'dom', label: 'DOM', sub: 'commit', icon: '🖼️', x: 180, y: 425, kind: 'store', conc: 10, cap: 30, info: { what: `React patches only the text or attributes that changed.` } },
        { id: 'fb', label: 'Error UI', sub: 'boundary fallback', icon: '🧯', x: 295, y: 190, w: 90, kind: 'dlq', queue: true, qmax: 20,
          info: { what: `An error boundary catches a render error and shows a fallback instead of a blank page.`, see: 'suspense-errors' } },
      ],
      links: [
        { from: 'click', to: 'handler', label: 'event' },
        { from: 'handler', to: 'state', label: 'setCart()' },
        { from: 'state', to: 'parent', label: 're-render' },
        { from: 'parent', to: 'c1', label: 'props' },
        { from: 'parent', to: 'c2', label: 'props' },
        { from: 'parent', to: 'c3', label: 'props' },
        { from: 'c1', to: 'dom' },
        { from: 'c2', to: 'dom' },
        { from: 'c3', to: 'dom' },
        { from: 'parent', to: 'fb', fail: true, label: 'child threw' },
      ],
      scenarios: [
        { id: 'type', label: 'Fast clicks x4', load: 4, desc: `<b>Four times the events.</b> React batches updates, so the state queue absorbs bursts. If every render is expensive, the queue grows: that is when you move state down or memoise.` },
        { id: 'crash', label: 'Card B throws', down: ['c2'], desc: `<b>One child throws during render.</b> The error travels up to the nearest boundary (red). Without a boundary the whole app unmounts to a blank page. Wrap risky parts in an error boundary.` },
        { id: 'heavy', label: 'Card C is heavy', slow: { c3: 0.01 }, desc: `<b>One slow child.</b> The parent finishes only when all children are done, so one heavy card slows every update. Fix: make it cheaper, memoise it, or move its state so it does not re-render.` },
      ],
    },
  ],

  flows: [
    {
      title: 'One prop change, end to end', diagram: 'props',
      steps: [
        { t: 'The user clicks', links: ['click>handler'], d: `<p>React's event system calls your <code>onClick</code>. Inside it you read props and state from the render that created this function.</p>` },
        { t: 'The handler asks for a state change', links: ['handler>state'], d: `<p><code>setCart(c =&gt; [...c, item])</code> does not change anything immediately. It queues an update. Several setters in one handler are batched.</p>`, warn: `Never edit props or state directly. Always call the setter with a new value.` },
        { t: 'React re-renders the owner', links: ['state>parent'], d: `<p>The <code>Parent</code> function is called again; its state now holds the new value. It returns new JSX with new props for its children.</p>` },
        { t: 'Props flow down to every child', links: ['parent>c1', 'parent>c2', 'parent>c3'], d: `<p>Each child function is called with its props object. Children are pure: they just map props to JSX. They did not change the data; they received it.</p>`, tip: `If a child needs to report something, give it an <code>onSomething</code> function prop.` },
        { t: 'React diffs and commits', links: ['c1>dom', 'c2>dom', 'c3>dom'], d: `<p>React compares new and old elements and updates only what differs, for example one text node or one class name.</p>` },
        { t: 'A render error is contained', links: ['parent>fb'], d: `<p>If a child throws while rendering, the nearest error boundary renders its fallback instead.</p>` },
      ],
    },
  ],

  options: {
    intro: `Ways to give a component its data. Prefer the simplest that works.`,
    cols: ['', 'Props', 'children', 'Context', 'Global store'],
    rows: [
      ['Best for', 'Direct parent to child data', 'Wrappers, layouts, slots', 'Theme, user, locale needed deep down', 'App-wide client state'],
      ['Visible in code', 'Very (explicit)', 'Very', 'Less (implicit)', 'Less'],
      ['Re-render scope', 'Child of the changed parent', 'Same', 'Every consumer', 'Only subscribers'],
      ['Testing', 'Trivial', 'Trivial', 'Needs a provider', 'Needs the store'],
      ['Limit', 'Prop drilling through many layers', 'Not for data', 'Not for fast-changing data', 'Extra library'],
    ],
    best: [
      { name: `Props`, when: `The default. Anything one or two levels away.` },
      { name: `children / slot props`, when: `You want the parent to decide the content and avoid drilling.` },
      { name: `Context`, when: `Truly shared, rarely changing values (theme, auth user, language).` },
      { name: `State library`, when: `Many unrelated components share fast-changing client state.` },
    ],
  },
  decide: {
    title: 'How should this data reach the child?', start: 'q1',
    nodes: {
      q1: { q: `Is the child a direct child (or one level down) of the data's owner?`, a: [[`Yes`, 'rProps'], [`No, it is several levels deep`, 'q2']] },
      q2: { q: `Can the owner render the deep child itself and pass it as <code>children</code> or a slot prop?`, a: [[`Yes`, 'rChildren'], [`No`, 'q3']] },
      q3: { q: `Does the value change rarely (theme, user, locale)?`, a: [[`Yes`, 'rCtx'], [`No, it changes often and many components use it`, 'rStore']] },
      rProps: { r: `Plain props`, why: `Explicit and easy to trace. Do not reach for anything fancier.` },
      rChildren: { r: `Composition with children`, why: `The middle layers never see the data; they just pass the element through.` },
      rCtx: { r: `Context`, why: `Provide at the top, read with <code>useContext</code> (or <code>use</code> in 19). Split contexts by concern.` },
      rStore: { r: `A state library (Zustand, Redux Toolkit)`, why: `Components subscribe only to the slice they use, which limits re-renders.` },
    },
  },

  cost: {
    intro: `How much main-thread time one parent update costs, depending on how you structure the list. Edit the card count and the render time per card. Aim for a total well below 16 ms per update to keep 60 fps feel (and below about 50 ms to feel instant).`,
    measure: { suffix: ' ms', per: ' per parent update', unit: 'ms' },
    inputs: [
      { id: 'n', label: `Cards in the list`, min: 10, max: 5000, val: 300, log: true, unit: '' },
      { id: 'ms', label: `Render time per card`, min: 0.01, max: 3, val: 0.1, step: 0.01, unit: 'ms' },
    ],
    plans: [
      { name: `No optimisation`, note: `every card re-renders`, items: [
        { label: `Render all cards`, unit: 'card', price: 1, qty: v => v.n * v.ms },
      ] },
      { name: `React.memo (or React Compiler)`, note: `unchanged cards are skipped`, items: [
        { label: `Compare props of each card`, note: `about 0.003 ms each`, unit: 'card', price: 0.003, qty: v => v.n },
        { label: `Re-render the one changed card`, unit: 'card', price: 1, qty: v => v.ms },
      ] },
      { name: `Virtualised list`, note: `only about 20 rows exist`, items: [
        { label: `Render visible rows`, unit: 'card', price: 1, qty: v => Math.min(v.n, 20) * v.ms },
      ] },
      { name: `Pagination (20 per page)`, note: `simple and accessible`, items: [
        { label: `Render one page`, unit: 'card', price: 1, qty: v => Math.min(v.n, 20) * v.ms },
      ] },
    ],
    note: `A model, not a benchmark. Real cost depends on what each card does (images, formatting, nested components). Confirm with the React DevTools Profiler.`,
    tipsTitle: `What to do with this`,
    tips: [
      `Do nothing until the Profiler shows a problem. Most lists under a few hundred simple rows are fine.`,
      `Moving state closer to where it is used often removes the need for memo entirely.`,
      `Never use the index as key on a list you plan to memoise or reorder.`,
      `For thousands of rows use virtualisation or pagination, not memo.`,
    ],
  },

  playground: [
    { title: `Props, defaults and children`, desc: `A <code>Card</code> with default values and <code>children</code>. Change the props passed from <code>App</code> and watch the output.`,
      try: [`Remove the <code>badge</code> prop on the second card: the default <code>"new"</code> is used.`, `Pass a list as children.`, `Add a <code>price</code> prop that is formatted with <code>toLocaleString('en-IN')</code>.`],
      code: `function Card({ title, badge = 'new', children }) {
  return (
    <article style={{ border: '1px solid #aaa', borderRadius: 8, padding: 10, margin: 8 }}>
      <h3 style={{ margin: 0 }}>{title} <small style={{ color: 'teal' }}>[{badge}]</small></h3>
      {children}
    </article>
  );
}

function App() {
  return (
    <div style={{ fontFamily: 'sans-serif' }}>
      <Card title="Masala tea" badge="popular">
        <p>Spiced, hot, 120 ml.</p>
      </Card>
      <Card title="Filter coffee">
        <p>Uses the default badge.</p>
      </Card>
    </div>
  );
}` },
    { title: `Data down, events up`, desc: `The parent owns <code>qty</code>. The child shows it and asks to change it through <code>onChange</code>. The child never edits its prop.`,
      try: [`Add a second <code>QtyPicker</code> that shares the same state: both stay in sync.`, `Add a "max" prop and disable the + button at the max.`],
      code: `const { useState } = React;

function QtyPicker({ value, onChange }) {
  return (
    <span>
      <button onClick={() => onChange(Math.max(0, value - 1))}>-</button>
      <b style={{ margin: '0 8px' }}>{value}</b>
      <button onClick={() => onChange(value + 1)}>+</button>
    </span>
  );
}

function App() {
  const [qty, setQty] = useState(1);
  return (
    <div style={{ fontFamily: 'sans-serif', padding: 12 }}>
      <QtyPicker value={qty} onChange={setQty} />
      <p>Total: Rs {qty * 120}</p>
    </div>
  );
}` },
    { title: `Pure vs impure component`, desc: `The impure version changes a variable outside itself during render. Every re-render gives a different number for the same person. The pure version depends only on props.`,
      try: [`Click "re-render" several times and watch the impure number climb.`, `Fix <code>ImpureGuest</code> by passing the number as a prop.`],
      code: `const { useState } = React;

let guestCounter = 0;

function ImpureGuest() {
  guestCounter = guestCounter + 1;
  return <p>Impure: Guest #{guestCounter}</p>;
}

function PureGuest({ n }) {
  return <p>Pure: Guest #{n}</p>;
}

function App() {
  const [ticks, setTicks] = useState(0);
  return (
    <div style={{ fontFamily: 'sans-serif', padding: 12 }}>
      <button onClick={() => setTicks(t => t + 1)}>re-render ({ticks})</button>
      <ImpureGuest />
      <PureGuest n={1} />
    </div>
  );
}` },
    { title: `Forwarding rest props`, desc: `A <code>Button</code> wrapper that adds a style but passes every other prop (<code>onClick</code>, <code>disabled</code>, <code>title</code>) to the real button.`,
      try: [`Add <code>variant="danger"</code> with a red colour.`, `Pass <code>disabled</code> and see the native behaviour work.`],
      code: `function Button({ variant = 'primary', children, ...rest }) {
  const colors = { primary: '#0a6', ghost: '#666', danger: '#c22' };
  return (
    <button style={{ background: colors[variant], color: 'white', border: 0, padding: '6px 12px', borderRadius: 6, margin: 4 }} {...rest}>
      {children}
    </button>
  );
}

function App() {
  return (
    <div style={{ fontFamily: 'sans-serif', padding: 12 }}>
      <Button onClick={() => console.log('saved')} title="Save it">Save</Button>
      <Button variant="ghost" disabled>Disabled</Button>
      <Button variant="danger" onClick={() => console.log('deleted')}>Delete</Button>
    </div>
  );
}` },
  ],

  build: {
    intro: `Create a tiny design system for the shop app: <code>Button</code>, <code>Card</code> and <code>Price</code>, all pure, with defaults, <code>children</code>, forwarded props and (React 19) <code>ref</code> as a prop.`,
    arch: `<code>src/components/ui/</code> holds the building blocks; <code>ProductGrid</code> composes them.`,
    verify: [
      `<code>Button</code> passes <code>onClick</code>, <code>disabled</code> and <code>aria-*</code> through to the DOM button.`,
      `A Card without <code>badge</code> shows the default. No prop is ever assigned to inside a component.`,
      `React DevTools shows a readable component tree with names (Card, Button, Price).`,
    ],
    steps: [
      { t: `Create the folder`, d: `Group shared UI components together.`,
        shell: `mkdir -p src/components/ui\n# Windows PowerShell: New-Item -ItemType Directory -Force src/components/ui` },
      { t: `Button with rest props and ref`, d: `In React 19 <code>ref</code> arrives as a normal prop. (In React 18 you would wrap with <code>forwardRef</code>.)`,
        code: `// src/components/ui/Button.jsx\nexport default function Button({ variant = 'primary', children, ref, ...rest }) {\n  return (\n    <button ref={ref} className={'btn btn-' + variant} {...rest}>\n      {children}\n    </button>\n  );\n}` },
      { t: `Price and Card`, d: `Formatting lives in one pure component. Card takes <code>children</code>.`,
        code: `// src/components/ui/Price.jsx\nexport default function Price({ value, currency = 'INR' }) {\n  const text = new Intl.NumberFormat('en-IN', { style: 'currency', currency }).format(value);\n  return <span className="price">{text}</span>;\n}\n\n// src/components/ui/Card.jsx\nexport default function Card({ title, badge, children }) {\n  return (\n    <article className="card">\n      <h3>{title} {badge && <small>{badge}</small>}</h3>\n      {children}\n    </article>\n  );\n}` },
      { t: `Compose a product grid`, d: `The parent maps data to components. Keys come from ids.`,
        code: `// src/ProductGrid.jsx\nimport Card from './components/ui/Card.jsx';\nimport Price from './components/ui/Price.jsx';\nimport Button from './components/ui/Button.jsx';\n\nexport default function ProductGrid({ products, onAdd }) {\n  return (\n    <section>\n      {products.map(p => (\n        <Card key={p.id} title={p.name} badge={p.isNew ? 'new' : undefined}>\n          <Price value={p.price} />\n          <Button onClick={() => onAdd(p.id)}>Add</Button>\n        </Card>\n      ))}\n    </section>\n  );\n}` },
      { t: `Check the tree in DevTools`, d: `Open the Components tab, select a Card and read its props. Edit a prop there to see the UI respond. Props shown in grey are read-only from the child's point of view.`,
        steps: `Open browser DevTools and the Components tab.\nSelect a Card in the tree.\nRead its props in the right panel.\nEdit the title value there and watch the page update.` },
    ],
  },

  pitfalls: [
    { t: `Mutating props`, symptom: `Strange bugs: other components change, or React warns about read-only properties.`, cause: `Code like <code>props.items.push(x)</code> or <code>props.user.name = ...</code>.`, fix: `Treat props as frozen. Copy then change in the owner's state, pass the new value down.` },
    { t: `Defining a component inside another`, symptom: `Inputs lose focus and state resets on every keystroke.`, cause: `The inner function is a new component type on each render, so React remounts it.`, fix: `Move the component to module level and pass data as props.` },
    { t: `Prop drilling through many layers`, symptom: `Five components pass a prop they never use.`, cause: `State owned far from where it is used.`, fix: `Composition (pass elements as children), or Context for truly global values.` },
    { t: `Copying a prop into state`, symptom: `The child ignores later changes of the prop.`, cause: `<code>useState(props.value)</code> only reads the initial value.`, fix: `Use the prop directly, or reset with a <code>key</code>, or lift the state.` },
    { t: `Impure render`, symptom: `Different output every render, double logs in dev, counters that skip.`, cause: `Mutating outer variables, <code>Math.random()</code>, <code>Date.now()</code> or fetching in the body.`, fix: `Pure body; effects in handlers or <code>useEffect</code>.` },
    { t: `Creating new objects as props inside memoised trees`, symptom: `<code>React.memo</code> children still re-render.`, cause: `<code>style={{...}}</code> or <code>onClick={() =&gt; ...}</code> create new references each render.`, fix: `Hoist constants, use <code>useCallback</code>/<code>useMemo</code> when it matters, or use the React Compiler.` },
    { t: `Still using defaultProps / propTypes in React 19`, symptom: `Defaults and prop checks silently stop working after upgrade.`, cause: `Both are removed for function components.`, fix: `Default parameters and TypeScript.` },
  ],
  checklist: [
    `Components are small, named, PascalCase, one per file.`,
    `Props are destructured in the parameter list; defaults use default parameters.`,
    `No component assigns to props or to anything created outside render.`,
    `State lives in the lowest common parent; children get callbacks (<code>onX</code>).`,
    `No component is defined inside another component's body.`,
    `Wrapper components forward <code>...rest</code> and <code>ref</code> to the DOM element.`,
    `Prop drilling beyond about three layers is solved with composition or Context.`,
    `Lists use stable keys; no premature <code>React.memo</code>.`,
  ],
  quiz: [
    { q: `A child needs to tell its parent that a button was clicked. What is the standard way?`, a: [`Modify props.onClick.count`, `Call a function the parent passed in as a prop`, `Write to a global variable`, `Re-render the parent manually`], c: 1, why: `Data flows down, events flow up through callback props.` },
    { q: `Which is true about props?`, a: [`A component may change them`, `They are read-only inputs`, `They persist between renders as state`, `They can only be strings`], c: 1, why: `Props are read-only; changes come from the owner's state.` },
    { q: `What is <code>children</code>?`, a: [`An array of child components in the file system`, `The JSX placed between a component's tags`, `State of the child`, `A hook`], c: 1, why: `<code>&lt;Panel&gt;...&lt;/Panel&gt;</code> passes the inner JSX as props.children.` },
    { q: `Why must render be pure?`, a: [`To save memory`, `React may call it more than once and at any time`, `Because JSX demands it`, `To avoid keys`], c: 1, why: `Pure components give the same result on repeat calls, which StrictMode and concurrent rendering rely on.` },
    { q: `Where do you set a default for a function component prop in React 19?`, a: [`Component.defaultProps`, `A default parameter in destructuring`, `PropTypes`, `A static field`], c: 1, why: `defaultProps is removed for function components; use default parameters.` },
    { q: `Typing in an input inside a component defined within another component loses focus. Why?`, a: [`CSS issue`, `The inner component is recreated each render, so it remounts`, `Browser bug`, `Missing key`], c: 1, why: `A function defined in the body is a new type every render.` },
    { q: `When a Parent renders, what happens to its children by default?`, a: [`Nothing`, `They render again even if props are equal`, `Only changed ones render`, `They are destroyed`], c: 1, why: `React re-renders children unless they are memoised (or compiled with the React Compiler).` },
  ],
});


BOOK.add({
  id: 'composition', part: 2, order: 2, icon: '🧱', minutes: 40,
  title: 'Composition patterns',
  tagline: 'Children and slots, render props, compound components, HOCs (legacy), keys, container/presentational and component API design.',
  summary: `React favours <b>composition over inheritance</b>: you build big components by putting smaller ones inside them and passing JSX, data or functions through props. A handful of patterns (children, slots, render props, compound components) cover almost every reusable-UI problem, and each one also helps performance and avoids prop drilling.`,
  analogy: `Think of a thali plate. The plate (layout component) has compartments (slots). The restaurant decides what goes in each compartment today. The plate does not know whether it is dal or sabzi; it only knows "this is the big compartment, this is the small one". Swap the food, the plate stays the same.`,
  points: [
    `<b>Never inherit components.</b> Use composition: <code>children</code>, named slot props (<code>header</code>, <code>footer</code>) and function props.`,
    `<b>children</b> makes generic wrappers (Card, Modal, Layout). Passing elements as props also avoids prop drilling.`,
    `<b>Render props</b> (a function prop that returns JSX) let a component share <i>behaviour</i> while the caller decides the markup. Custom hooks replaced most of these.`,
    `<b>Compound components</b> (Tabs, Tabs.Tab, Tabs.Panel) share hidden state through Context for a flexible, declarative API.`,
    `<b>Higher-order components</b> (<code>withX(Component)</code>) are legacy; you will see them in older libraries. Prefer hooks.`,
    `<b>Keys</b> identify list items across renders; stable ids keep state attached to the right item.`,
    `Good component APIs are small, predictable, hard to misuse and hide implementation details.`,
  ],
  read: [
    { h: 'Why composition, not inheritance', p: `
      <p>In class-based UI toolkits you might write <code>class FancyButton extends Button</code>. In React that path leads to rigid hierarchies. Instead a component accepts <b>anything</b> as a prop, including other components, and puts it where it belongs. A <code>FancyButton</code> is just a function that renders a <code>Button</code> with extra props. Specialising is "wrap and configure", not "extend".</p>
<pre><code>function DangerButton(props) {
  return &lt;Button variant="danger" {...props} /&gt;;   // specialisation by composition
}</code></pre>` },
    { h: 'Children and slots', p: `
      <p>The simplest slot is <code>children</code>. For several regions, use named props that accept JSX:</p>
<pre><code>function Page({ header, sidebar, children }) {
  return (
    &lt;div className="page"&gt;
      &lt;header&gt;{header}&lt;/header&gt;
      &lt;aside&gt;{sidebar}&lt;/aside&gt;
      &lt;main&gt;{children}&lt;/main&gt;
    &lt;/div&gt;
  );
}

&lt;Page header={&lt;Logo /&gt;} sidebar={&lt;Filters /&gt;}&gt;
  &lt;ProductGrid /&gt;
&lt;/Page&gt;</code></pre>
      <p><b>Bonus: performance.</b> Elements passed in from outside are created by the <i>caller</i>. When <code>Page</code> re-renders because of its own state (say a menu toggle), the <code>children</code> element is the same object as before, so React skips re-rendering it. Moving state into a small wrapper and passing the heavy part as <code>children</code> is often better than <code>React.memo</code>.</p>
<pre><code>function ThemeToggleLayout({ children }) {
  const [dark, setDark] = useState(false);      // changes often
  return (
    &lt;div className={dark ? 'dark' : 'light'}&gt;
      &lt;button onClick={() =&gt; setDark(d =&gt; !d)}&gt;Toggle&lt;/button&gt;
      {children}                                   // not re-rendered by the toggle
    &lt;/div&gt;
  );
}</code></pre>` },
    { h: 'Render props', p: `
      <p>A <b>render prop</b> is a prop whose value is a function returning JSX. The component owns behaviour (data, state, measurements); the caller owns the markup.</p>
<pre><code>function List({ items, renderItem, empty = 'Nothing here' }) {
  if (items.length === 0) return &lt;p&gt;{empty}&lt;/p&gt;;
  return &lt;ul&gt;{items.map(it =&gt; &lt;li key={it.id}&gt;{renderItem(it)}&lt;/li&gt;)}&lt;/ul&gt;;
}

&lt;List items={products} renderItem={p =&gt; &lt;b&gt;{p.name}&lt;/b&gt;} /&gt;

// children as a function is the same idea
&lt;MouseTracker&gt;{({ x, y }) =&gt; &lt;p&gt;{x},{y}&lt;/p&gt;}&lt;/MouseTracker&gt;</code></pre>
      <p>Today you would extract <i>behaviour only</i> into a <b>custom hook</b> (<code>useMouse()</code>) and keep render props for cases where the component must call you back per item (lists, virtualisation, tables). See <a href="#/c/custom-hooks">Custom hooks</a>.</p>` },
    { h: 'Compound components', p: `
      <p>Some UI is a family of parts that only make sense together: Tabs, Accordion, Select, Menu. A <b>compound component</b> exposes the parts as separate components and shares state between them through Context, so the user writes declarative JSX and you keep full control of the logic.</p>
<pre><code>const TabsContext = createContext(null);

function Tabs({ defaultValue, children }) {
  const [value, setValue] = useState(defaultValue);
  return (
    &lt;TabsContext value={{ value, setValue }}&gt;      {/* React 19; use TabsContext.Provider in 18 */}
      &lt;div className="tabs"&gt;{children}&lt;/div&gt;
    &lt;/TabsContext&gt;
  );
}
function Tab({ value, children }) {
  const ctx = useContext(TabsContext);
  return (
    &lt;button role="tab" aria-selected={ctx.value === value} onClick={() =&gt; ctx.setValue(value)}&gt;
      {children}
    &lt;/button&gt;
  );
}
function Panel({ value, children }) {
  return useContext(TabsContext).value === value ? &lt;div role="tabpanel"&gt;{children}&lt;/div&gt; : null;
}
Tabs.Tab = Tab; Tabs.Panel = Panel;

// usage reads like HTML
&lt;Tabs defaultValue="info"&gt;
  &lt;Tabs.Tab value="info"&gt;Info&lt;/Tabs.Tab&gt;
  &lt;Tabs.Tab value="reviews"&gt;Reviews&lt;/Tabs.Tab&gt;
  &lt;Tabs.Panel value="info"&gt;...&lt;/Tabs.Panel&gt;
  &lt;Tabs.Panel value="reviews"&gt;...&lt;/Tabs.Panel&gt;
&lt;/Tabs&gt;</code></pre>
      <p>Accessible, headless libraries (Radix UI, React Aria, Headless UI) are built this way. In production code you would also handle arrow-key navigation, ids and <code>aria-controls</code> (see <a href="#/c/accessibility">Accessibility</a>).</p>` },
    { h: 'Higher-order components (legacy)', p: `
      <p>A <b>HOC</b> is a function that takes a component and returns a new, enhanced component. It was the main reuse tool before hooks.</p>
<pre><code>function withLoading(Component) {
  return function WithLoading({ loading, ...props }) {
    return loading ? &lt;Spinner /&gt; : &lt;Component {...props} /&gt;;
  };
}
const ProductListWithLoading = withLoading(ProductList);</code></pre>
      <p>You will meet HOCs in older code and libraries (<code>connect</code> from old Redux, <code>withRouter</code>). Problems: wrapper "hell" in DevTools, prop name collisions, hard types. For new code use a hook or composition. If you must write one, pass through all props, copy the display name, and never create the HOC inside render.</p>` },
    { h: 'Lists and keys', p: `
      <p>When you render an array, React needs to know which item is which between renders. The <code>key</code> is that identity. Same key at the same place means "same component instance, keep its state and DOM". A different key means "new instance".</p>
      <ul>
        <li>Use a stable id from your data (database id, slug). Unique among siblings only.</li>
        <li>The index is acceptable only for static lists that never reorder, filter or insert.</li>
        <li>Never <code>Math.random()</code> or <code>Date.now()</code>: every render makes new instances and destroys state.</li>
        <li><b>Key as a reset button:</b> <code>&lt;Profile key={userId} /&gt;</code> makes React discard the old state when the user changes.</li>
        <li><code>key</code> is not a prop: the child cannot read it. Pass an <code>id</code> prop too if needed.</li>
      </ul>` },
    { h: 'Container / presentational (and what replaced it)', p: `
      <p>An older idea: <b>presentational</b> components only show UI from props; <b>container</b> components fetch data and hold state. It is still a useful way to think: keep UI components pure and easy to test, and put data logic in a parent, a route loader or a custom hook.</p>
<pre><code>// presentational: pure, easy to test and to preview
function ProductListView({ products, onAdd }) { ... }

// container: data + behaviour (with a custom hook in modern code)
function ProductListPage() {
  const { products, add } = useProducts();
  return &lt;ProductListView products={products} onAdd={add} /&gt;;
}</code></pre>` },
    { h: 'Designing a good component API', p: `
      <ul>
        <li><b>Few, clear props.</b> If you pass seven booleans, you probably want variants (<code>variant="danger"</code>) or composition.</li>
        <li><b>Avoid boolean explosions.</b> <code>&lt;Button primary large outline /&gt;</code> allows nonsense combinations. Use <code>variant</code> and <code>size</code> strings.</li>
        <li><b>Prefer composition to configuration.</b> A <code>columns</code> array of 20 options is harder than letting callers write <code>&lt;Column /&gt;</code> children.</li>
        <li><b>Name callbacks <code>onX</code>, booleans <code>isX</code>/<code>hasX</code>.</b></li>
        <li><b>Forward the escape hatches:</b> <code>className</code>, <code>...rest</code>, <code>ref</code>.</li>
        <li><b>Controlled and uncontrolled:</b> support <code>value</code> + <code>onChange</code> (controlled) and <code>defaultValue</code> (uncontrolled), like native inputs.</li>
        <li><b>Hide internals.</b> Export only what callers need; keep helper components private.</li>
      </ul>` },
  ],
  terms: [
    [`Composition`, `Building components by combining other components and passing JSX through props.`],
    [`Inheritance`, `Class-based reuse via <code>extends</code>. Not used for React components.`],
    [`Slot`, `A prop (or children) that receives JSX to place in a defined spot of a layout.`],
    [`Render prop`, `A prop whose value is a function returning JSX, so the caller controls rendering.`],
    [`Compound component`, `A set of components (Tabs, Tab, Panel) that cooperate through shared Context.`],
    [`HOC`, `Higher-order component: a function that takes a component and returns an enhanced one. Legacy.`],
    [`Key`, `Identity of a list item among siblings; React uses it to keep state attached to the right item.`],
    [`Reconciliation`, `The diffing process that compares old and new trees, using type and key.`],
    [`Presentational component`, `Only renders UI from props; no data fetching or app state.`],
    [`Container component`, `Owns data and behaviour, renders presentational components.`],
    [`Controlled component`, `Value comes from props and changes via callbacks.`],
    [`Uncontrolled component`, `Keeps its own internal state, optionally seeded by <code>defaultValue</code>.`],
    [`Headless component`, `Provides behaviour and accessibility with no styling (Radix, React Aria).`],
    [`Prop drilling`, `Passing a prop through layers that do not use it.`],
    [`Display name`, `The name shown in DevTools; matters for wrapped components.`],
  ],
  links: [
    [`React: Passing JSX as children`, `https://react.dev/learn/passing-props-to-a-component#passing-jsx-as-children`],
    [`React: Rendering lists (keys)`, `https://react.dev/learn/rendering-lists`],
    [`React: Preserving and resetting state`, `https://react.dev/learn/preserving-and-resetting-state`],
    [`React: Composition vs inheritance (legacy docs)`, `https://legacy.reactjs.org/docs/composition-vs-inheritance.html`],
    [`Radix Primitives (compound components)`, `https://www.radix-ui.com/primitives`],
    [`React Aria`, `https://react-spectrum.adobe.com/react-aria/`],
  ],

  arch: [
    {
      id: 'tabs', title: 'A compound Tabs component', vb: [360, 380],
      desc: `The <code>Tabs</code> parent owns the active value and shares it with its parts through Context. A click changes it and every part decides what to show. See what happens when one panel is slow or crashes, and why an error boundary matters.`,
      normal: `Normal day: a tab click updates the state and the parts re-render.`,
      labels: { sent: 'tab clicks', done: 'parts rendered', waiting: 'waiting', retry: 'retries', dlq: 'fallbacks', failed: 'dropped' },
      nodes: [
        { id: 'tap', label: 'Tab click', sub: 'user', icon: '👆', x: 180, y: 40, kind: 'source', rate: 0.9, info: { what: `The user chooses another tab.` } },
        { id: 'tabs', label: 'Tabs', sub: 'owns state + context', icon: '🗂️', x: 180, y: 115, fanout: true, conc: 3, cap: 8,
          info: { what: `Holds <code>value</code> in state and provides it with Context. All parts below can read and set it.`, how: [`No props drilled through the parts`], breaks: [`A consumer outside the provider gets null: throw a clear error in a <code>useTabs()</code> helper`], see: 'context' } },
        { id: 'list', label: 'TabList', sub: 'buttons', icon: '🔹', x: 65, y: 190, w: 96, conc: 3, cap: 10, info: { what: `Renders the Tab buttons, highlights the active one.` } },
        { id: 'pa', label: 'Panel A', sub: 'light', icon: '🔹', x: 180, y: 190, w: 96, conc: 3, cap: 10, info: { what: `Shows its content only when it is the active value.` } },
        { id: 'pb', label: 'Panel B', sub: 'heavy chart', icon: '📈', x: 295, y: 190, w: 96, conc: 2, cap: 5, info: { what: `An expensive panel. Rendering it only when active (or lazily) keeps other tabs fast.`, breaks: [`If it throws, the whole Tabs tree fails unless wrapped in an error boundary`], see: 'suspense-errors' } },
        { id: 'dom', label: 'DOM', sub: 'commit', icon: '🖼️', x: 180, y: 270, kind: 'store', conc: 10, cap: 30, info: { what: `Only the changed parts are patched.` } },
        { id: 'fb', label: 'Fallback', sub: 'error boundary', icon: '🧯', x: 295, y: 115, w: 90, kind: 'dlq', queue: true, qmax: 20, info: { what: `Shown instead of a crashed part, so the rest of the page keeps working.` } },
      ],
      links: [
        { from: 'tap', to: 'tabs', label: 'setValue' },
        { from: 'tabs', to: 'list', label: 'context' },
        { from: 'tabs', to: 'pa', label: 'context' },
        { from: 'tabs', to: 'pb', label: 'context' },
        { from: 'list', to: 'dom' },
        { from: 'pa', to: 'dom' },
        { from: 'pb', to: 'dom' },
        { from: 'tabs', to: 'fb', fail: true, label: 'part threw' },
      ],
      scenarios: [
        { id: 'slowb', label: 'Panel B is slow', slow: { pb: 0.01 }, desc: `<b>The chart panel is expensive.</b> Every tab change waits for it, because it re-renders with the parent. Fix: render panels only when active, lazy load the chart, or memoise the panel.` },
        { id: 'crashb', label: 'Panel B crashes', down: ['pb'], desc: `<b>Panel B throws during render.</b> With an error boundary around it, only that part shows the fallback (red) and the tab bar still works. Without it the whole page goes blank.` },
        { id: 'fast', label: 'Fast clicks x4', load: 4, desc: `<b>Switching tabs quickly.</b> Cheap panels keep up easily. If you see a backlog here in a real app, profile which part is heavy.` },
      ],
    },
  ],

  flows: [
    {
      title: 'What happens when you click a tab', diagram: 'tabs',
      steps: [
        { t: 'The click reaches a Tab', links: ['tap>tabs'], d: `<p>The <code>Tab</code> button calls <code>ctx.setValue('reviews')</code>. The setter belongs to <code>Tabs</code>, but the button reached it through Context, not through props.</p>` },
        { t: 'Tabs updates its state', nodes: ['tabs'], d: `<p>State changes in <code>Tabs</code>, so it renders again and provides a new context value.</p>` },
        { t: 'Consumers re-render', links: ['tabs>list', 'tabs>pa', 'tabs>pb'], d: `<p>Every component that reads this context re-renders. The list highlights the new tab; panels decide to show or return <code>null</code>.</p>`, tip: `Keep each context small. A context holding fast-changing data re-renders all its consumers.` },
        { t: 'DOM is patched', links: ['list>dom', 'pa>dom', 'pb>dom'], d: `<p>React updates <code>aria-selected</code> on two buttons and swaps one panel. Everything else in the page is untouched.</p> ` },
        { t: 'A crashing part is contained', links: ['tabs>fb'], d: `<p>An error boundary shows a local fallback. Boundaries are class-based or come from a small library (<code>react-error-boundary</code>), see the Suspense and errors chapter.</p>` },
      ],
    },
  ],

  options: {
    intro: `Reuse patterns for UI and behaviour, from simplest to most flexible.`,
    cols: ['', 'children / slots', 'Render prop', 'Compound components', 'Custom hook', 'HOC'],
    rows: [
      ['Shares', 'Layout / structure', 'Rendering per item', 'Structure + hidden state', 'Behaviour / logic', 'Behaviour (wrapping)'],
      ['Caller writes', 'JSX', 'A function', 'JSX parts', 'Own JSX', 'Nothing special'],
      ['Readability', 'Excellent', 'Nested functions', 'Excellent', 'Excellent', 'Wrapper hell'],
      ['Example', 'Card, Modal, Layout', 'List renderItem, virtual list', 'Tabs, Accordion, Select', 'useMouse, useFetch', 'withRouter (old)'],
      ['Status', 'Core', 'Still used', 'Common in UI libraries', 'Preferred for logic', 'Legacy'],
    ],
    best: [
      { name: `children / slot props`, when: `Wrappers and layouts. Start here.` },
      { name: `Render prop`, when: `The component calls you back per item or per frame (lists, virtualisation, tables).` },
      { name: `Compound components`, when: `A family of parts sharing state, such as Tabs or Accordion, where users want freedom of arrangement.` },
      { name: `Custom hook`, when: `You only want to share logic, not markup.` },
      { name: `HOC`, when: `Only when working with an old library that requires it.` },
    ],
  },
  decide: {
    title: 'Which composition pattern?', start: 'q1',
    nodes: {
      q1: { q: `Do you want to share logic (state, effects) without sharing markup?`, a: [[`Yes`, 'rHook'], [`No, structure or markup`, 'q2']] },
      q2: { q: `Is it a family of parts that share hidden state (Tabs, Accordion)?`, a: [[`Yes`, 'rCompound'], [`No`, 'q3']] },
      q3: { q: `Must the component call you back to render each item or each state?`, a: [[`Yes`, 'rRender'], [`No, it just wraps content`, 'q4']] },
      q4: { q: `One content area, or several named regions?`, a: [[`One`, 'rChildren'], [`Several`, 'rSlots']] },
      rHook: { r: `Custom hook`, why: `<code>useX()</code> returns data and functions; each component renders as it likes.` },
      rCompound: { r: `Compound components with Context`, why: `Declarative API: <code>&lt;Tabs.Tab&gt;</code>. Handle accessibility and keyboard support.` },
      rRender: { r: `Render prop (function prop)`, why: `Typical for lists: <code>renderItem</code>, or <code>children</code> as a function.` },
      rChildren: { r: `children`, why: `Simplest. Also avoids re-rendering the passed content when the wrapper's state changes.` },
      rSlots: { r: `Named slot props`, why: `<code>header</code>, <code>sidebar</code>, <code>footer</code> accept JSX.` },
    },
  },

  cost: {
    intro: `Typing in an input that lives next to a heavy component is the classic performance trap. This model shows main-thread time per second of typing for different structures. Over 1000 ms per second means the page cannot keep up.`,
    measure: { suffix: ' ms', per: ' of render work per second', unit: 'ms' },
    inputs: [
      { id: 'heavy', label: `Render cost of the heavy part`, min: 1, max: 300, val: 40, log: true, unit: 'ms' },
      { id: 'kps', label: `Keystrokes per second`, min: 1, max: 15, val: 6, unit: '/s' },
    ],
    plans: [
      { name: `State in a parent above the heavy part`, note: `heavy part re-renders on each key`, items: [
        { label: `Heavy part per keystroke`, unit: 'key', price: 1, qty: v => v.heavy * v.kps },
        { label: `Input and parent`, unit: 'key', price: 0.3, qty: v => v.kps },
      ] },
      { name: `State moved down into the input component`, note: `parent never re-renders`, items: [
        { label: `Input component per keystroke`, unit: 'key', price: 0.3, qty: v => v.kps },
      ] },
      { name: `Heavy part passed as children`, note: `same element identity, React skips it`, items: [
        { label: `Wrapper and input per keystroke`, unit: 'key', price: 0.3, qty: v => v.kps },
        { label: `Bail-out check for children`, unit: 'key', price: 0.02, qty: v => v.kps },
      ] },
      { name: `React.memo on the heavy part`, note: `props must be stable`, items: [
        { label: `Prop comparison per keystroke`, unit: 'key', price: 0.05, qty: v => v.kps },
        { label: `Input and parent`, unit: 'key', price: 0.3, qty: v => v.kps },
      ] },
    ],
    note: `Illustrative numbers. Use the React DevTools Profiler on your real tree. The cheapest fix is usually structural (move state down, pass children), not memo.`,
    tipsTitle: `Rules of thumb`,
    tips: [
      `Put state as close as possible to where it is used.`,
      `Pass expensive subtrees as <code>children</code>; the wrapper's own state changes will not re-render them.`,
      `Use <code>memo</code> when props are stable primitives or memoised values; the React Compiler can do this for you.`,
      `A debounced or deferred value (<code>useDeferredValue</code>) also helps with typing next to heavy lists.`,
    ],
  },

  playground: [
    { title: `Slots with children`, desc: `A <code>Page</code> layout with named slot props and <code>children</code>. The layout does not know what you pass in.`,
      try: [`Swap the sidebar for a different element.`, `Add a <code>footer</code> slot with a default value when it is not given.`, `Wrap two elements in a fragment as the <code>children</code>.`],
      code: `function Page({ header, sidebar, children }) {
  return (
    <div style={{ fontFamily: 'sans-serif', border: '1px solid #999' }}>
      <div style={{ background: '#e8f4ff', padding: 8 }}>{header}</div>
      <div style={{ display: 'flex' }}>
        <aside style={{ width: 120, background: '#f6f6f6', padding: 8 }}>{sidebar}</aside>
        <main style={{ padding: 8 }}>{children}</main>
      </div>
    </div>
  );
}

function App() {
  return (
    <Page header={<b>My shop</b>} sidebar={<ul><li>Tea</li><li>Coffee</li></ul>}>
      <p>Welcome! Pick a category on the left.</p>
    </Page>
  );
}` },
    { title: `Render props`, desc: `<code>List</code> owns the empty state and the looping. The caller decides how each item looks with <code>renderItem</code>.`,
      try: [`Render items as bold with a price badge.`, `Pass an empty array and customise the <code>empty</code> prop.`, `Make <code>renderItem</code> also receive the index.`],
      code: `const { useState } = React;

function List({ items, renderItem, empty = 'Nothing here' }) {
  if (items.length === 0) return <p>{empty}</p>;
  return <ul>{items.map(it => <li key={it.id}>{renderItem(it)}</li>)}</ul>;
}

function App() {
  const [items, setItems] = useState([{ id: 1, name: 'Tea', price: 120 }, { id: 2, name: 'Coffee', price: 240 }]);
  return (
    <div style={{ fontFamily: 'sans-serif', padding: 12 }}>
      <button onClick={() => setItems([])}>Clear</button>
      <List items={items} empty="Cart is empty" renderItem={p => <span>{p.name} <b>Rs {p.price}</b></span>} />
    </div>
  );
}` },
    { title: `Compound Tabs`, desc: `<code>Tabs</code>, <code>Tab</code> and <code>Panel</code> share state through Context. The caller just writes JSX. (In React 19 you can write <code>&lt;TabsContext value=...&gt;</code>; here we use <code>.Provider</code> for 18.)`,
      try: [`Add a third tab and panel.`, `Add <code>defaultValue="b"</code> to start on another tab.`, `Style the active tab.`],
      code: `const { createContext, useContext, useState } = React;
const TabsContext = createContext(null);

function Tabs({ defaultValue, children }) {
  const [value, setValue] = useState(defaultValue);
  return <TabsContext.Provider value={{ value, setValue }}>{children}</TabsContext.Provider>;
}
function Tab({ value, children }) {
  const ctx = useContext(TabsContext);
  const active = ctx.value === value;
  return (
    <button onClick={() => ctx.setValue(value)} aria-selected={active}
      style={{ fontWeight: active ? 'bold' : 'normal', marginRight: 6 }}>{children}</button>
  );
}
function Panel({ value, children }) {
  return useContext(TabsContext).value === value ? <div style={{ padding: 8 }}>{children}</div> : null;
}

function App() {
  return (
    <div style={{ fontFamily: 'sans-serif', padding: 12 }}>
      <Tabs defaultValue="a">
        <Tab value="a">Info</Tab>
        <Tab value="b">Reviews</Tab>
        <Panel value="a">Product information</Panel>
        <Panel value="b">Customer reviews</Panel>
      </Tabs>
    </div>
  );
}` },
    { title: `Keys: index vs id`, desc: `Type something into the first input, then press "Remove first". With <b>index keys</b> the typed text stays in the first row (wrong row!). With <b>id keys</b> it goes away with its item. Switch the mode with the checkbox.`,
      try: [`Type "hello" in the first row, remove the first item in both modes and compare.`, `Add an item at the top and see which input keeps its text.`],
      code: `const { useState } = React;

function App() {
  const [rows, setRows] = useState([{ id: 'a', name: 'Tea' }, { id: 'b', name: 'Coffee' }, { id: 'c', name: 'Soda' }]);
  const [useIndex, setUseIndex] = useState(true);
  return (
    <div style={{ fontFamily: 'sans-serif', padding: 12 }}>
      <label><input type="checkbox" checked={useIndex} onChange={e => setUseIndex(e.target.checked)} /> use index as key (buggy)</label>
      <button onClick={() => setRows(rows.slice(1))} style={{ marginLeft: 8 }}>Remove first</button>
      <ul>
        {rows.map((r, i) => (
          <li key={useIndex ? i : r.id}>{r.name} <input placeholder="note" /></li>
        ))}
      </ul>
    </div>
  );
}` },
  ],

  build: {
    intro: `Build a reusable, accessible-enough <code>Tabs</code> compound component and a <code>Page</code> layout with slots, then test the Tabs behaviour with Vitest and React Testing Library.`,
    arch: `<code>src/components/Tabs.jsx</code> (compound, Context), <code>src/components/Page.jsx</code> (slots), <code>src/components/Tabs.test.jsx</code>.`,
    verify: [
      `Clicking a tab shows its panel and hides the others; <code>aria-selected</code> follows the active tab.`,
      `Using <code>Tabs.Tab</code> outside <code>Tabs</code> throws a clear error message.`,
      `<code>npm test</code> passes.`,
    ],
    steps: [
      { t: `Write the compound component`, d: `State in <code>Tabs</code>, shared through Context. A tiny helper hook gives a clear error when used outside the provider. React 19 syntax is shown (<code>&lt;TabsContext value&gt;</code>); in React 18 write <code>TabsContext.Provider</code>.`,
        code: `// src/components/Tabs.jsx\nimport { createContext, useContext, useState } from 'react';\n\nconst TabsContext = createContext(null);\n\nfunction useTabs() {\n  const ctx = useContext(TabsContext);\n  if (!ctx) throw new Error('Tabs parts must be used inside <Tabs>');\n  return ctx;\n}\n\nexport function Tabs({ defaultValue, children }) {\n  const [value, setValue] = useState(defaultValue);\n  return (\n    <TabsContext value={{ value, setValue }}>\n      <div className="tabs">{children}</div>\n    </TabsContext>\n  );\n}\n\nexport function Tab({ value, children }) {\n  const { value: active, setValue } = useTabs();\n  return (\n    <button role="tab" aria-selected={active === value} onClick={() => setValue(value)}>\n      {children}\n    </button>\n  );\n}\n\nexport function Panel({ value, children }) {\n  const { value: active } = useTabs();\n  return active === value ? <div role="tabpanel">{children}</div> : null;\n}` },
      { t: `Write the layout with slots`, d: `Slots give callers control without the layout knowing the content.`,
        code: `// src/components/Page.jsx\nexport default function Page({ header, sidebar, children }) {\n  return (\n    <div className="page">\n      <header>{header}</header>\n      {sidebar && <aside>{sidebar}</aside>}\n      <main>{children}</main>\n    </div>\n  );\n}` },
      { t: `Install test tools`, d: `Vitest with a browser-like environment and React Testing Library.`,
        shell: `npm install -D vitest jsdom @testing-library/react @testing-library/user-event` },
      { t: `Configure Vitest`, d: `Add a jsdom environment to the Vite config.`,
        config: `// vite.config.js\nimport { defineConfig } from 'vite';\nimport react from '@vitejs/plugin-react';\n\nexport default defineConfig({\n  plugins: [react()],\n  test: { environment: 'jsdom' },\n});` },
      { t: `Test the behaviour, not the internals`, d: `Find elements by role and name, like a user would.`,
        test: `// src/components/Tabs.test.jsx\nimport { describe, it, expect } from 'vitest';\nimport { render, screen } from '@testing-library/react';\nimport userEvent from '@testing-library/user-event';\nimport { Tabs, Tab, Panel } from './Tabs.jsx';\n\ndescribe('Tabs', () => {\n  it('shows the panel of the clicked tab', async () => {\n    render(\n      <Tabs defaultValue="a">\n        <Tab value="a">Info</Tab>\n        <Tab value="b">Reviews</Tab>\n        <Panel value="a">Product info</Panel>\n        <Panel value="b">Customer reviews</Panel>\n      </Tabs>\n    );\n    expect(screen.getByText('Product info')).toBeTruthy();\n    await userEvent.click(screen.getByRole('tab', { name: 'Reviews' }));\n    expect(screen.getByText('Customer reviews')).toBeTruthy();\n    expect(screen.queryByText('Product info')).toBeNull();\n  });\n});` },
    ],
  },

  pitfalls: [
    { t: `Index as key on a changing list`, symptom: `Typed text, checkboxes or focus jump to the wrong row after delete or sort.`, cause: `State is attached to position, not to the item.`, fix: `Use a stable id as key.` },
    { t: `Random keys`, symptom: `Inputs lose focus on every keystroke; animations restart.`, cause: `<code>key={Math.random()}</code> creates new instances every render.`, fix: `Generate ids once when data is created, not during render.` },
    { t: `Creating a HOC or component inside render`, symptom: `State resets constantly, the tree remounts.`, cause: `A new component type is created on every render.`, fix: `Create HOC results at module level.` },
    { t: `Cloning children with cloneElement`, symptom: `Fragile code that breaks when someone wraps a child in a div.`, cause: `Injecting props by inspecting children.`, fix: `Use Context (compound components) or explicit props.` },
    { t: `One giant context`, symptom: `Everything re-renders when any value in the context changes.`, cause: `State, actions and unrelated data in one provider value.`, fix: `Split contexts, memoise the value, or use a state library with selectors.` },
    { t: `Boolean-prop explosion`, symptom: `Component has 12 flags and impossible combinations.`, cause: `API grew by adding a flag per use case.`, fix: `Use <code>variant</code>/<code>size</code> strings, or composition.` },
    { t: `Compound parts used outside the parent`, symptom: `Cryptic "cannot read properties of null (reading value)".`, cause: `Context default is null.`, fix: `A <code>useTabs()</code> hook that throws a helpful message.` },
    { t: `Slow children re-rendering with a stateful wrapper`, symptom: `Typing in an input janks a big table beside it.`, cause: `State lives above the heavy part.`, fix: `Move state down or pass the heavy part as <code>children</code>; memo is the last resort.` },
  ],
  checklist: [
    `No component inheritance; reuse via composition.`,
    `Generic wrappers take <code>children</code> or named slot props.`,
    `State lives as low in the tree as possible; heavy parts are passed as children or memoised only after measuring.`,
    `Lists use stable ids as keys; a <code>key</code> is used to reset state when the identity changes.`,
    `Compound components share state through Context and fail loudly when misused.`,
    `Logic reuse uses custom hooks, not new HOCs.`,
    `Component APIs forward <code>className</code>, rest props and <code>ref</code>.`,
    `Behaviour is tested via roles and visible text.`,
  ],
  quiz: [
    { q: `What is the React answer to "how do I reuse a component with variations?"`, a: [`Inherit from it`, `Compose it and pass props or children`, `Copy the file`, `Use a global variable`], c: 1, why: `React favours composition: wrap, configure and pass content in.` },
    { q: `Why can passing a heavy subtree as <code>children</code> avoid re-renders?`, a: [`children are cached by the browser`, `The element is created by the caller, so its identity does not change when the wrapper's own state changes`, `React ignores children`, `It makes the tree smaller`], c: 1, why: `Same element object means React can skip re-rendering it.` },
    { q: `Which is a good key for items from a database?`, a: [`The array index`, `Math.random()`, `The record id`, `Date.now()`], c: 2, why: `Stable, unique ids keep state attached to the right item.` },
    { q: `What does <code>&lt;Profile key={userId} /&gt;</code> do when userId changes?`, a: [`Nothing`, `Remounts Profile with fresh state`, `Throws a warning`, `Keeps old state`], c: 1, why: `Changing the key makes React treat it as a new component instance.` },
    { q: `What do compound components usually use to share hidden state?`, a: [`Global variables`, `React Context`, `The DOM`, `localStorage`], c: 1, why: `Context lets Tab and Panel talk to Tabs without props between them.` },
    { q: `What replaced most render props and HOCs for sharing logic?`, a: [`Class components`, `Custom hooks`, `PropTypes`, `Redux`], c: 1, why: `A custom hook shares logic without extra wrapper components.` },
    { q: `Which prop design is better?`, a: [`&lt;Button primary large outline /&gt;`, `&lt;Button variant="outline" size="lg" /&gt;`, `&lt;Button type1 /&gt;`, `&lt;Button config="a,b,c" /&gt;`], c: 1, why: `Named variants avoid impossible flag combinations.` },
  ],
});
