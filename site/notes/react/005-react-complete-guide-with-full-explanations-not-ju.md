<!-- part: Fundamentals & Complete Guides -->
# React Complete Guide — Explained Concepts, Hooks & Rules of Hooks (Claude)
> From your notes · Claude · updated 2 Aug 2026

<!-- visual:start -->
## At a glance

> [!KEY]
> A why-first guide to React: for each topic it explains what it is, the problem it solves and the pitfall. The core idea is that the UI is a function of state, so you describe the UI and React works out the DOM changes.

```mermaid
flowchart LR
    S["State / props"] --> R["Render function (JSX)"]
    R --> V["New element tree"]
    V --> D["Diff vs previous tree"]
    D --> U["Minimal DOM updates"]
    U --> E["User event"]
    E --> S
```

### Key points
- **Library, not framework** - React handles UI only; routing, global state and data fetching are separate choices.
- **UI = f(state)** - describe what the UI should look like, not how to mutate the DOM.
- **JSX** - HTML-like syntax that compiles to createElement calls.
- **className** - used instead of class because class is a JavaScript keyword.
- **Single root / Fragment** - a component returns one value; a fragment avoids an extra DOM div.
- **Hooks replaced classes** - they share stateful logic without HOCs, render props or this binding.
- **Separate effects** - one useEffect per concern instead of one mixed lifecycle method.

### Quick example
```tsx
import { useState } from "react";

function Greeting() {
  const [name, setName] = useState("Raj");
  return (
    <>
      <h1>Hello, {name}!</h1>
      <input value={name} onChange={e => setName(e.target.value)} />
    </>
  );
}
// Output: typing in the input updates the heading instantly
```

> [!TIP]
> When asked why hooks exist, answer with logic reuse and grouping related code, not just "classes are old".
<!-- visual:end -->

## React — Complete Guide With Full Explanations (Not Just Syntax)

Same structure as your Angular explanations guide: **what it is → why it exists (the problem it solves) → how it actually works → example → common pitfall**, for every major React topic.

---

# React Complete Guide — Explained Concepts, Hooks & Rules of Hooks (Claude)

**What it is:** React is a JavaScript library (deliberately NOT a full framework) for building user interfaces out of components — small, reusable pieces of UI that manage their own data and rendering logic.

**Why it exists:** Before React, updating a dynamic web page meant manually finding DOM elements and mutating them (`document.getElementById('list').innerHTML += ...`). As an app's data changed in many places, keeping the DOM in sync with that data by hand became a tangled mess of manual updates — miss one spot, and the UI shows stale data. React's core idea is **the UI is a function of state**: you describe what the UI should look like *for a given piece of data* (a "render" function), and whenever that data changes, React re-runs that description and figures out the minimal set of real DOM changes needed to match it. You stop thinking about "how do I update this specific element" and start thinking about "what should the UI look like right now" — a fundamentally simpler mental model once you're used to it.

**Why it's a "library," not a "framework" (and why this matters):** Angular ships with routing, forms, HTTP client, and DI built in — one cohesive system. React deliberately only handles the rendering/UI layer, leaving routing (React Router), state management (Redux/Zustand), and data fetching (React Query) as separate choices you make. This gives more flexibility but also means "how do I structure a React app" has many valid answers depending on which libraries a team picks — worth knowing going into an interview, since "it depends on the libraries chosen" is often the honest answer to structural questions.

---

# React Complete Guide — Explained Concepts, Hooks & Rules of Hooks (Claude)

**What it is:** JSX lets you write what looks like HTML directly inside JavaScript/TypeScript files.

**Why it exists:** Traditional templating (separate HTML files with special template syntax) draws a hard line between "logic" (JS) and "structure" (HTML) — but in practice, UI structure and the logic that drives it (loops, conditionals, event handlers) are deeply intertwined. Trying to keep them in separate files/languages often means constantly jumping between files just to understand one piece of UI. React's bet is that **keeping structure and logic together, in one file, per component**, is actually easier to reason about — JSX is just syntax sugar that compiles down to plain `React.createElement(...)` calls; it's not magic, just a more readable way to write those calls.

```jsx
function Greeting() {
  const name = "Raj";
  return <h1>Hello, {name}!</h1>;   // {} embeds a real JS expression inside the markup
}
```

**Why `className` instead of `class`:** JSX ultimately becomes JavaScript, and `class` is a reserved keyword in JavaScript (for actual ES6 classes) — so React had to pick a different attribute name to avoid a syntax collision.

**Why a component must return a single root element:** Under the hood, JSX compiles to a function call that returns one value — you can't return "two things" from a function, so historically you always needed one wrapping element. `<>...</>` (a Fragment) exists specifically to satisfy this "one root" requirement WITHOUT adding an actual extra `<div>` to the real DOM, which matters because extra wrapper divs can break CSS layouts (like flexbox/grid) that expect specific parent-child relationships.

---

# React Complete Guide — Explained Concepts, Hooks & Rules of Hooks (Claude)

**What it is:** A component is a JavaScript function (or, historically, a class) that returns JSX describing what to render.

**Why class components existed first:** Early React needed a way for a component to hold onto data across re-renders (`state`) and hook into lifecycle moments (mount, update, unmount) — and at the time, JavaScript functions had no built-in way to "remember" values between calls, so React borrowed the class-based OOP pattern (`this.state`, `componentDidMount`, etc.) to provide that.

**Why functional components + Hooks (2019) replaced class components as the default:** Class components had real, well-documented problems: sharing stateful logic between two unrelated components required awkward patterns (higher-order components, render props — see Section 17), lifecycle methods often mixed unrelated concerns in one method (e.g., `componentDidMount` doing both data fetching AND setting up an event listener, with no clean way to separate them), and `this` binding was a constant source of subtle bugs. Hooks let a plain function "hook into" state and lifecycle behavior without needing a class at all, and critically, let you group related logic together (a `useEffect` for data-fetching, a separate one for the event listener) instead of cramming everything into one lifecycle method.

```jsx
function Employee({ name, age }) { return <p>{name} is {age}</p>; }   // functional - the modern default
```

**Why this still matters in interviews:** Even though virtually all new code is functional, Error Boundaries (Section 14) STILL require class components, because their underlying mechanism (`componentDidCatch`) has no hook equivalent yet — so understanding class components isn't purely historical trivia.

---

# React Complete Guide — Explained Concepts, Hooks & Rules of Hooks (Claude)

**What it is:** Props are how a parent component passes data into a child.

**Why props must never be mutated by the child:** If a child could freely modify the props object it received, and that same object reference is used by the parent (or by multiple children), you'd get unpredictable behavior — one child's "private" modification could silently affect a sibling or the parent, because objects in JavaScript are passed by reference. React enforces a **one-way data flow**: data flows down via props, and if a child needs to affect the parent, it does so explicitly via a callback function passed down as a prop (see Section 6 on lifting state up) — never by directly mutating what it received.

```jsx
function Employee({ name, age }) { return <p>{name} - {age}</p>; }
// Employee should NEVER do: props.age = 30;
```

---

# React Complete Guide — Explained Concepts, Hooks & Rules of Hooks (Claude)

**The problem:** If you just used a plain JavaScript variable (`let count = 0`) inside a component function and changed it, React would have NO WAY of knowing the value changed — because a component function just returns JSX once per call; changing a plain variable doesn't trigger React to re-run that function and re-render the UI.

**How `useState` solves it:** `useState` gives you a value AND a special setter function; calling the setter doesn't just change the value — it explicitly tells React "this component's data changed, please re-render it." This is the actual mechanism connecting "data changed" to "UI updates."

```jsx
const [count, setCount] = useState(0);
<button onClick={() => setCount(count + 1)}>+</button>
```

**Why the functional updater form (`setCount(prev => prev + 1)`) exists, and when it actually matters:** Each render of a component "closes over" (captures) the state values AS THEY WERE at that render. If you call `setCount(count + 1)` multiple times in quick succession within the same event handler (or in an async callback), each call still sees the SAME stale `count` value from that render — so three rapid calls might only increment once instead of three times. The functional form `setCount(prev => prev + 1)` sidesteps this by always operating on the truly-latest state at the time the update actually runs, not the possibly-stale value captured in the closure.

**Why you must create a NEW object/array reference to update state, never mutate in place:** React decides whether to re-render by comparing the OLD state reference to the NEW one (`Object.is` comparison by default). If you mutate an array in place (`employees.push(x)`) and then call `setEmployees(employees)`, you're passing the SAME reference back — React sees "same reference as before" and may skip re-rendering entirely, silently leaving the UI stale. This is the single most common bug for developers new to React's state model.

```jsx
setEmployees(prev => [...prev, newEmployee]);   // new array reference - React detects the change
```

---

# React Complete Guide — Explained Concepts, Hooks & Rules of Hooks (Claude)

**The problem:** Two sibling components (say, a search filter and a results list) both need access to the same piece of data (the current search term). Since React only has parent→child props flow, siblings have no direct way to talk to each other.

**The solution React encourages first, before reaching for external state libraries:** Move the shared state UP to their closest common parent, and pass it DOWN to both children as props (with a callback prop for the child that needs to change it). This is called "lifting state up," and it's the foundational pattern before you reach for Context or Redux — many developers reach for global state management too early, when lifting state up to a shared parent would have been simpler and kept things more locally understandable.

```jsx
function Parent() {
  const [searchTerm, setSearchTerm] = useState('');
  return (
    <>
      <SearchBox value={searchTerm} onChange={setSearchTerm} />
      <ResultsList term={searchTerm} />
    </>
  );
}
```

---

# React Complete Guide — Explained Concepts, Hooks & Rules of Hooks (Claude)

## 7.1 `useEffect` — Why "Side Effects" Need Their Own Hook

**The problem:** Rendering a component should be a "pure" calculation — given the same props/state, it should describe the same UI, with no side effects like network calls, subscriptions, or manually touching the DOM. But real apps NEED side effects (fetching data, setting up a WebSocket, reading `document.title`). `useEffect` exists to explicitly separate "what does this render look like" (the JSX return) from "what side effects should happen because of this render" (the effect callback), which runs AFTER React has updated the DOM.

```jsx
useEffect(() => {
  fetch('/api/employees').then(res => res.json()).then(setEmployees);
}, []);   // empty array = run once, after the FIRST render only
```

**Why the dependency array exists, and why an empty array means "run once":** Without a dependency array, React would re-run the effect after EVERY render, which for a data-fetch would mean re-fetching on every single state change anywhere in the component — usually not what you want, and potentially an infinite loop if the effect itself triggers a state change. The dependency array tells React "only re-run this effect if one of THESE specific values changed since last time" — an empty array means "nothing to compare, so only run on mount."

**Why the cleanup function exists:** If an effect sets up something ongoing (a timer, a subscription, an event listener), and the component is removed from the screen (or the effect re-runs due to a dependency change) without cleaning that up, the old timer/subscription keeps running in the background — a memory leak, and potentially a bug where it tries to update a component that no longer exists.

```jsx
useEffect(() => {
  const timer = setInterval(() => console.log('tick'), 1000);
  return () => clearInterval(timer);   // runs before the NEXT effect, or on unmount
}, []);
```

## 7.2 `useContext` — Why It Exists Beyond Lifting State Up

**The problem it solves beyond Section 6:** Lifting state up works fine for two or three levels of components. But imagine data (like the current logged-in user, or a theme setting) needed by a component buried 8 levels deep in the tree — you'd have to pass that prop through EVERY intermediate component that doesn't even use it itself, just to relay it downward ("prop drilling"). This clutters every intermediate component's props with data it doesn't care about, purely for the sake of passing it along.

**How Context solves it:** A Provider makes a value available to the ENTIRE subtree below it, and any descendant component can read it directly via `useContext`, skipping all the intermediate "relay" components entirely.

```jsx
const ThemeContext = createContext('light');
// Deep descendant, no prop drilling needed:
const theme = useContext(ThemeContext);
```

**Why Context isn't a full replacement for Redux/Zustand:** Every component consuming a Context re-renders whenever ANY part of that context's value changes, even if the specific piece that component cares about didn't change (Context doesn't do fine-grained subscription by default). For state that changes frequently and is read widely, this becomes a real performance problem — which is exactly the gap dedicated state libraries fill (see Section 12).

## 7.3 `useMemo` / `useCallback` — Why Memoization Hooks Exist

**The problem:** By default, a component function re-runs its ENTIRE body on every render — including expensive calculations that didn't need to change, and re-creating new function/object references every single time (even for values that are logically "the same" as last render).

**`useMemo` — for expensive VALUES:** If a calculation (filtering a huge list, for example) is expensive, and its inputs haven't changed since last render, re-running it every render wastes CPU for no benefit. `useMemo` caches the result and only recalculates when its dependencies actually change.

```jsx
const filteredProducts = useMemo(() => products.filter(p => p.category === filter), [products, filter]);
```

**`useCallback` — for stable FUNCTION references, specifically to work with `React.memo`:** Every render creates brand-new function objects, even for handlers whose logic never changes. This matters specifically when you pass a function as a prop to a child wrapped in `React.memo` (Section 11) — `React.memo` skips re-rendering if props are unchanged, but a NEW function reference every render looks like a "changed prop" even though the logic is identical, defeating the whole optimization. `useCallback` gives you a STABLE reference across renders (unless its dependencies change), so `React.memo` can actually do its job.

```jsx
const handleClick = useCallback(() => console.log('clicked'), []);   // same reference every render
```

**Common pitfall:** Reaching for `useMemo`/`useCallback` EVERYWHERE "just in case" — they have their own small overhead (checking dependencies), so wrapping trivial calculations/functions in them can make code slightly slower AND harder to read, for zero real benefit. They earn their keep specifically around expensive calculations or `React.memo`-wrapped children, not universally.

## 7.4 `useRef` — Why It Exists Separately From `useState`

**The problem:** Sometimes you need to store a value that persists across renders, but changing it should NOT trigger a re-render (e.g., a timer ID you need to clear later, or tracking a "previous value" for comparison) — using `useState` for this would cause unnecessary re-renders every time you just want to remember something internally. Separately, you sometimes need direct access to an actual DOM node (to call `.focus()` on an input, for example) — something React's declarative model doesn't normally expose.

**How `useRef` solves both:** It returns a mutable object (`{ current: value }`) that persists across renders WITHOUT causing a re-render when you change `.current` — and when attached to a JSX element via the `ref` attribute, `.current` becomes the actual underlying DOM node.

```jsx
const inputRef = useRef(null);
const focusInput = () => inputRef.current.focus();   // direct DOM access, bypassing React's normal data flow
```

## 7.5 The Rules of Hooks — Why They're Non-Negotiable

**Why hooks must be called in the same order every render, never inside conditionals/loops:** React doesn't track hooks by name — it tracks them by the ORDER they're called in, per render (internally, it's essentially a linked list/array React walks through each render). If a hook call is conditionally skipped on one render but not another, React's internal bookkeeping gets misaligned — the second `useState` call might get matched up with what SHOULD have been the third hook's stored value, silently corrupting state in ways that are extremely confusing to debug. This is purely an implementation detail of how hooks are tracked, which is why the rule feels arbitrary until you understand the mechanism behind it.

```jsx
// WRONG - hook call is conditional, breaks the call-order tracking
if (condition) { const [value, setValue] = useState(0); }
```

---

# React Complete Guide — Explained Concepts, Hooks & Rules of Hooks (Claude)

**The problem they solve:** Two completely unrelated components might both need "fetch data, track loading/error state" logic. Before hooks, sharing this kind of stateful logic required awkward patterns (Section 17). Custom hooks let you extract that logic into a plain function that internally uses `useState`/`useEffect`, and any component can call it to get the same reusable behavior — genuinely just a naming convention plus the Rules of Hooks, not a separate feature.

```jsx
function useFetch(url) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  useEffect(() => { fetch(url).then(r => r.json()).then(d => { setData(d); setLoading(false); }); }, [url]);
  return { data, loading };
}
```

**Why the name must start with `use`:** This isn't enforced by JavaScript itself — it's a convention that lets React's linter (and React itself, internally) recognize "this function follows the Rules of Hooks" and apply the relevant checks/behavior. Without this convention, tooling couldn't distinguish a custom hook from a regular helper function.

---

# React Complete Guide — Explained Concepts, Hooks & Rules of Hooks (Claude)

**Controlled** — React state is the single source of truth for an input's value; the DOM input just reflects whatever React tells it to show.

**Why controlled is usually preferred:** It makes validation, conditional formatting, and "disable submit until valid" logic trivial, because the CURRENT value is always available in React state, checkable on every keystroke.

```jsx
<input value={email} onChange={e => setEmail(e.target.value)} />
```

**Uncontrolled** — the DOM itself holds the current value; React only reads it when needed (via a ref), rather than tracking every keystroke in state.

**Why uncontrolled still has a place:** For very simple forms, or performance-sensitive cases with MANY inputs where re-rendering on every keystroke is measurably costly, letting the DOM manage its own state and only reading it on submit avoids unnecessary re-renders. It's also the natural fit for `<input type="file">`, since file inputs can't be "controlled" the normal way (you can't set a file input's value programmatically for security reasons).

```jsx
const emailRef = useRef();
<input ref={emailRef} />   // read emailRef.current.value only on submit
```

---

# React Complete Guide — Explained Concepts, Hooks & Rules of Hooks (Claude)

**The problem:** Directly manipulating the real browser DOM is comparatively slow — every change can trigger the browser to recalculate layout, styles, and repaint. If React naively tore down and rebuilt the ENTIRE DOM tree every time ANY piece of state changed, apps would be sluggish.

**How the Virtual DOM solves it:** React keeps a lightweight, in-memory JavaScript representation of what the UI should look like. When state changes, React builds a NEW virtual tree, **diffs** it against the previous virtual tree (a process called reconciliation), and computes the MINIMAL set of actual DOM operations needed to go from the old real DOM to match the new virtual tree — then applies just those specific changes. This is why updating one `<li>` in a 1000-item list only touches that one DOM node, not the whole list.

**Why `key` matters so much in lists specifically:** When diffing a list, React needs to know "is this the SAME logical item, just possibly moved, or is this a genuinely NEW item?" Without a stable, unique `key`, React's default behavior (comparing by position/index) can misattribute state between items when the list is reordered or an item is removed from the middle — a classic symptom is an input's typed value appearing to "jump" to a different row after a list re-orders, because React matched the wrong DOM node to the wrong data item.

```jsx
{employees.map(emp => <li key={emp.id}>{emp.name}</li>)}   // stable ID, not array index
```

---

# React Complete Guide — Explained Concepts, Hooks & Rules of Hooks (Claude)

**The problem:** Reconciliation (Section 10) is fast, but it's not FREE — React still has to re-run a component's function and diff its output, even if that component's props haven't actually changed, whenever its PARENT re-renders (by default, a re-render cascades to all children).

**How `React.memo` solves it:** It wraps a component so React SKIPS re-rendering it (and re-running its function entirely) if its props are shallow-equal to last time — avoiding wasted render+diff work for a subtree that provably has nothing new to show.

```jsx
const EmployeeCard = React.memo(function EmployeeCard({ name }) { return <p>{name}</p>; });
```

**Why it must be paired with `useCallback`/`useMemo` on the parent to actually work:** If the parent passes a brand-new function or object as a prop every render (Section 7.3), `React.memo`'s shallow-equality check sees a "different" prop every time, even though the underlying logic/data is identical — so the memoization never actually kicks in. This is why `React.memo` alone, without disciplined use of `useCallback`/`useMemo` for whatever props get passed down, often silently fails to provide any benefit.

---

# React Complete Guide — Explained Concepts, Hooks & Rules of Hooks (Claude)

**Why Context alone isn't enough for large apps (recap with more depth):** As covered in 7.2, Context re-renders ALL consumers on any change to the context value, with no built-in way to subscribe to just a slice of it. For state that's large, changes frequently, and is read in many places (a common shape for real apps' global state), this becomes a genuine performance bottleneck.

**How Redux (and similar libraries) solve it:** They provide **selector-based subscriptions** — a component using `useSelector(state => state.employees)` only re-renders when THAT SPECIFIC slice of state changes, not on every unrelated state update elsewhere in the store. Redux additionally enforces a strict unidirectional flow (dispatch an action → a pure reducer computes new state), which — like NgRx in Angular — makes debugging large apps easier because every state change has a traceable, replayable cause, and tools like Redux DevTools can show/replay the entire history.

**Why Zustand exists as a lighter alternative:** Redux's strict structure (actions, reducers, the Provider wrapping) is real overhead for small-to-medium apps that just want simple, fine-grained shared state without the ceremony. Zustand gives selector-based subscriptions (avoiding Context's "re-render everything" problem) with far less boilerplate, at the cost of Redux's more powerful debugging/time-travel tooling — a genuine trade-off, not a strictly "better" choice.

---

# React Complete Guide — Explained Concepts, Hooks & Rules of Hooks (Claude)

**The problem with manually fetching in `useEffect`:** It seems simple at first, but doing it CORRECTLY requires handling: loading state, error state, race conditions (Section 7.1-adjacent — if the URL/params change while a request is in flight, you need to ignore the stale response when it arrives), caching (avoiding re-fetching data you already have), and re-fetching when the window regains focus or the network reconnects. Reimplementing all of this by hand, in every component that fetches data, is a huge amount of repetitive, easy-to-get-subtly-wrong boilerplate.

**How React Query solves it:** It's purpose-built to handle ALL of the above out of the box — caching by a "query key," automatic background refetching, deduplication of identical simultaneous requests, and built-in loading/error states — turning what would be 30+ lines of careful `useEffect` code into a few lines.

```jsx
const { data, isLoading, error } = useQuery({ queryKey: ['employees'], queryFn: fetchEmployees });
```

---

# React Complete Guide — Explained Concepts, Hooks & Rules of Hooks (Claude)

**The problem:** By default, if a component throws an error during rendering, React unmounts the ENTIRE component tree (to avoid showing a corrupted/partial UI) — meaning one small bug in a minor widget can white-screen your entire app.

**How Error Boundaries solve it:** They catch rendering errors in their child tree and let you show a fallback UI instead of crashing everything else.

**Why no hook-based equivalent exists (yet):** Error Boundaries rely on two specific class-component lifecycle methods (`static getDerivedStateFromError` and `componentDidCatch`) that have no direct hooks equivalent in React's current design — this is a known, acknowledged gap, which is why you'll still see a class component for this ONE specific purpose even in an otherwise fully-hooks-based, modern codebase.

```jsx
class ErrorBoundary extends React.Component {
  state = { hasError: false };
  static getDerivedStateFromError() { return { hasError: true }; }
  render() { return this.state.hasError ? <h2>Something went wrong.</h2> : this.props.children; }
}
```

**Important limitation to know:** Error Boundaries only catch errors during RENDERING — not errors in event handlers or async code (like a failed `fetch` inside a `useEffect`), which still need regular `try/catch`.

---

# React Complete Guide — Explained Concepts, Hooks & Rules of Hooks (Claude)

**The problem:** A modal/tooltip logically "belongs" to the component that triggers it (in terms of React's data flow and event bubbling), but VISUALLY, it needs to render on top of everything else in the page — and if it's nested deep inside a parent with `overflow: hidden` or a specific `z-index` stacking context, normal DOM nesting means the modal gets visually clipped or hidden behind other elements, no matter how high you set its own z-index.

**How Portals solve it:** `createPortal` lets a component render its JSX into a COMPLETELY DIFFERENT part of the actual DOM tree (like directly under `<body>`), while still behaving as a normal child of its logical parent for React purposes — props/context/event bubbling still work as if it were nested normally, but visually it escapes the parent's CSS constraints.

```jsx
createPortal(<div className="modal">{children}</div>, document.getElementById('modal-root'));
```

---

# React Complete Guide — Explained Concepts, Hooks & Rules of Hooks (Claude)

**The problem `useTransition` addresses:** Some state updates are urgent (typing into an input needs to feel instant), while others are less urgent but expensive (re-filtering a huge list based on that input). If both happen in the same event, and the expensive one blocks rendering, the input itself can feel laggy — because React (by default) treats all updates as equally urgent and processes them in order, potentially delaying the visual feedback for typing behind the expensive re-render.

**How `useTransition` solves it:** It lets you explicitly mark certain state updates as "non-urgent," so React can prioritize rendering the urgent update (the input's visual value) first, and can even interrupt the non-urgent update if a newer one comes in — keeping the UI feeling responsive even while expensive work happens in the background.

```jsx
const [isPending, startTransition] = useTransition();
function handleChange(e) {
  setInput(e.target.value);                 // urgent
  startTransition(() => setFilteredResults(filterList(e.target.value)));   // can be deprioritized
}
```

**Why "automatic batching" (React 18) mattered as a change:** Previously, React only batched multiple `setState` calls into a single re-render if they happened inside a React event handler — if you called `setState` twice inside a `setTimeout` or a Promise callback, you'd get TWO separate re-renders instead of one, which was both a performance cost and a source of confusing behavior. React 18 made batching automatic everywhere, closing that inconsistency.

---

# React Complete Guide — Explained Concepts, Hooks & Rules of Hooks (Claude)

**The problem they originally solved:** Before hooks existed, class components had NO way to extract and reuse stateful logic (like "track window size" or "fetch data") across unrelated components, other than inheritance (which doesn't compose well for multiple concerns) or these two patterns:

- **Higher-Order Component (HOC):** a function that takes a component and returns a NEW component with extra props/behavior injected.
- **Render Props:** a component that takes a function as a prop/child, calling it with the data/behavior the consumer needs.

```jsx
function withLoading(Component) {
  return function Wrapped({ isLoading, ...props }) {
    return isLoading ? <p>Loading...</p> : <Component {...props} />;
  };
}
```

**Why both are now considered legacy:** They both work by WRAPPING components, which leads to deeply nested component trees ("wrapper hell") when you compose several of them, and makes props harder to trace (a prop might be injected by any of several layers of HOCs). Custom hooks (Section 8) solve the exact same "reuse stateful logic" problem with a flat function call, no extra wrapping, and clearer prop/data tracing — which is why virtually all new React code uses custom hooks instead, and HOCs/render props are mostly seen in older codebases or a few library APIs that predate widespread hooks adoption.

---

## Final Note on How to Use This for Interviews

Same advice as the Angular guide: for any "explain X in React" question, structure your answer as **what it is → the specific problem it solves (with a concrete "without this, you'd have to..." example) → a short code snippet → the most common pitfall**. This is what separates a memorized-sounding answer from one that demonstrates real understanding — and it's exactly why questions like "why does `key` matter in lists" or "why do you need `useCallback` with `React.memo`" are asked so often: they're testing whether you understand the underlying mechanism, not just whether you've seen the syntax before.

<!-- examples:start -->
## More examples & practice

This guide explains the "why" behind each React feature in words. These examples let you see the problem happen first (stale state, a skipped re-render, a race condition, a wasted render) and then see the fix.

### Example 1 — Stale closure: three clicks that only count once
The guide says `setCount(count + 1)` can use a stale value. Here is a button that tries to add 3 in one click, written both ways.
```tsx
import { useState } from "react";

export function Counter() {
  const [count, setCount] = useState(0);

  function addThreeBroken() {
    // All three calls read the SAME `count` captured by this render
    setCount(count + 1);
    setCount(count + 1);
    setCount(count + 1);
  }

  function addThreeFixed() {
    // Each updater receives the latest queued state
    setCount(prev => prev + 1);
    setCount(prev => prev + 1);
    setCount(prev => prev + 1);
  }

  return (
    <>
      <p>Count: {count}</p>
      <button onClick={addThreeBroken}>+3 (broken)</button>
      <button onClick={addThreeFixed}>+3 (fixed)</button>
    </>
  );
}
```
```text
Start:                 Count: 0
Click "+3 (broken)":   Count: 1
Click "+3 (fixed)":    Count: 4
```
**Why it matters:** the handler is a closure over one render's values. Use the updater form whenever the next value depends on the previous one.

### Example 2 — Mutating state in place: the UI that never updates
A to-do list where `push` changes the old array and then passes the same array back to `setTodos`. React sees the same reference and may skip the re-render.
```tsx
import { useState } from "react";

type Todo = { id: number; text: string; done: boolean };

export function Todos() {
  const [todos, setTodos] = useState<Todo[]>([{ id: 1, text: "Learn hooks", done: false }]);

  // BUG: same array reference, React may bail out
  function addBroken(text: string) {
    todos.push({ id: Date.now(), text, done: false });
    setTodos(todos);
  }

  // OK: new array for add, new object for toggle, filter for remove
  const add = (text: string) =>
    setTodos(prev => [...prev, { id: Date.now(), text, done: false }]);

  const toggle = (id: number) =>
    setTodos(prev => prev.map(t => (t.id === id ? { ...t, done: !t.done } : t)));

  const remove = (id: number) =>
    setTodos(prev => prev.filter(t => t.id !== id));

  return (
    <>
      <ul>
        {todos.map(t => (
          <li key={t.id}>
            <label>
              <input type="checkbox" checked={t.done} onChange={() => toggle(t.id)} />
              {t.text}
            </label>
            <button onClick={() => remove(t.id)}>x</button>
          </li>
        ))}
      </ul>
      <button onClick={() => add("New task")}>Add</button>
    </>
  );
}
```
> [!TIP]
> Remember the three "immutable" tools: spread to add, `map` to change one item, `filter` to remove one item.

**Why it matters:** the guide calls this the most common beginner bug. The fix is never to touch the old value.

### Example 3 — useEffect race condition: old response overwrites a new one
A profile page loads a user by `id`. If the user clicks from user 1 to user 2 quickly and request 1 finishes last, the page shows the wrong person.
```tsx
import { useEffect, useState } from "react";

type User = { id: number; name: string };

export function UserProfile({ id }: { id: number }) {
  const [user, setUser] = useState<User | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    setUser(null);
    setError(null);

    fetch(`/api/users/${id}`, { signal: controller.signal })
      .then(res => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json() as Promise<User>;
      })
      .then(setUser)
      .catch(err => {
        if (err.name !== "AbortError") setError(err.message);
      });

    // Cleanup runs before the next effect (id changed) and on unmount
    return () => controller.abort();
  }, [id]);

  if (error) return <p role="alert">Failed: {error}</p>;
  if (!user) return <p>Loading...</p>;
  return <h2>{user.name}</h2>;
}
```
**Why it matters:** this is the "race condition" the guide lists as a reason to use React Query. The cleanup function is what makes a hand-written effect safe.

### Example 4 — React.memo only works when props are stable
The guide says `React.memo` needs `useCallback` on the parent. This demo logs renders so you can see the difference.
```tsx
import { memo, useCallback, useState } from "react";

const Row = memo(function Row({ label, onSelect }: { label: string; onSelect: (l: string) => void }) {
  console.log("render Row", label);
  return <button onClick={() => onSelect(label)}>{label}</button>;
});

export function Menu() {
  const [typed, setTyped] = useState("");
  const [picked, setPicked] = useState("");

  // New function every render: Row re-renders on every keystroke
  const onSelectUnstable = (l: string) => setPicked(l);

  // Same function every render: Row is skipped while typing
  const onSelect = useCallback((l: string) => setPicked(l), []);

  return (
    <>
      <input value={typed} onChange={e => setTyped(e.target.value)} />
      <p>Picked: {picked}</p>
      <Row label="Home" onSelect={onSelect} />
      {/* swap onSelect for onSelectUnstable to see the extra logs */}
    </>
  );
}
```
```text
Type "abc" with onSelect (stable):
render Row Home        <- only the first render

Type "abc" with onSelectUnstable:
render Row Home
render Row Home
render Row Home
render Row Home
```
**Why it matters:** `memo` plus an unstable prop gives you the cost of memoizing and none of the benefit.

### Example 5 — Error boundary with a reset button (and what it cannot catch)
The guide says boundaries must be classes and only catch render errors. This version logs the error, offers "Try again", and shows the event-handler case that needs `try/catch`.
```tsx
import { Component, ErrorInfo, ReactNode, useState } from "react";

type Props = { children: ReactNode };
type State = { error: Error | null };

export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("Boundary caught:", error.message, info.componentStack);
  }

  render() {
    if (this.state.error) {
      return (
        <div role="alert">
          <h2>Something went wrong.</h2>
          <button onClick={() => this.setState({ error: null })}>Try again</button>
        </div>
      );
    }
    return this.props.children;
  }
}

function Widget({ crashOnRender }: { crashOnRender: boolean }) {
  const [msg, setMsg] = useState("");
  if (crashOnRender) throw new Error("render failed"); // caught by the boundary

  function onClick() {
    try {
      JSON.parse("{ not json");            // thrown in an event handler:
    } catch (e) {                          // the boundary will NOT see this
      setMsg((e as Error).message);
    }
  }
  return <button onClick={onClick}>{msg || "Parse bad JSON"}</button>;
}

export const App = () => (
  <ErrorBoundary>
    <Widget crashOnRender={false} />
  </ErrorBoundary>
);
```
**Why it matters:** wrap risky sections separately so one broken widget does not blank the whole page.

### Practice
1. A component calls `setCount(count + 1)` inside a `setTimeout` of 1 second, and the user clicks the button 3 times within that second. What does count become, and how do you make it 3?
   **Answer:** It becomes 1, because each timeout callback captured `count` as 0. Use `setCount(prev => prev + 1)` and it becomes 3.
2. Write the immutable update that sets `done: true` for the todo with `id === 2` in `todos`.
   **Answer:** `setTodos(prev => prev.map(t => (t.id === 2 ? { ...t, done: true } : t)));`
3. A `useEffect` adds `window.addEventListener("resize", handler)`. What must you add so it does not leak?
   **Answer:** Return a cleanup: `return () => window.removeEventListener("resize", handler);`
<!-- examples:end -->
