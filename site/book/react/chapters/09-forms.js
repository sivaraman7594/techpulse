BOOK.add({
  id: 'forms', part: 9, order: 1, icon: '📝', minutes: 40,
  title: 'Forms & actions',
  tagline: 'Controlled vs uncontrolled inputs, validation UX, React Hook Form + Zod, and React 19 form actions.',
  summary: 'Forms are where users give your app data, and where most real bugs live: lost input, double submits, unclear errors, inaccessible fields. This chapter covers the classic approach (controlled inputs), the practical approach (<b>React Hook Form + Zod</b>) and the new React 19 approach (<b><code>&lt;form action&gt;</code></b>, <code>useActionState</code>, <code>useFormStatus</code>, <code>useOptimistic</code>, server functions).',
  analogy: 'A form is a paper application at a counter. Controlled inputs are like a clerk who watches you write every letter and keeps a copy. Uncontrolled inputs let you fill the paper alone and the clerk reads it once when you hand it over. Validation is the clerk saying "you forgot the date" politely and clearly, <b>before</b> you queue for an hour, and the server is the back office that re-checks everything because it never trusts the counter.',
  points: [
    '<b>Controlled</b> input: React state is the single source of truth (<code>value</code> + <code>onChange</code>). <b>Uncontrolled</b>: the DOM holds the value, you read it on submit (<code>FormData</code> or a ref).',
    'For small forms use plain state or just <code>FormData</code>. For big forms use <b>React Hook Form</b> (uncontrolled under the hood, very few re-renders).',
    '<b>Zod</b> schemas describe valid data once; the same schema can run in the browser (form) and on the server (API). Infer the TypeScript type from it.',
    'Validation UX: validate on <b>blur</b> first, then on change after the first error; show messages next to fields; never block typing.',
    'React 19 <b>Actions</b>: pass a function to <code>&lt;form action&gt;</code>. React tracks pending state, resets the form on success, and works with <code>useActionState</code>, <code>useFormStatus</code> and <code>useOptimistic</code>.',
    '<b>Never trust the client.</b> Server Functions (<code>\'use server\'</code>) are public HTTP endpoints: validate and authorise inside them.',
    'Accessibility is not optional: a real <code>&lt;label&gt;</code> per field, errors linked with <code>aria-describedby</code>, focus the first invalid field.',
  ],
  read: [
    { h: 'Controlled vs uncontrolled inputs', p: `
      <p>An HTML input already stores its own value. React gives you two ways to deal with that:</p>
      <table><tr><th></th><th>Controlled</th><th>Uncontrolled</th></tr>
      <tr><td>Source of truth</td><td>React state</td><td>The DOM</td></tr>
      <tr><td>Code</td><td><code>value={v} onChange={e =&gt; setV(e.target.value)}</code></td><td><code>defaultValue="x"</code> + read on submit</td></tr>
      <tr><td>Re-renders</td><td>On every keystroke</td><td>None while typing</td></tr>
      <tr><td>Great for</td><td>Live validation, masks, dependent fields, instant search</td><td>Simple forms, big forms, file inputs, performance</td></tr>
      <tr><td>Gotcha</td><td><code>value</code> without <code>onChange</code> makes a read-only field; <code>undefined</code> to a value switches mode and warns</td><td>Changing <code>defaultValue</code> later does nothing (use <code>key</code> to reset)</td></tr></table>
<pre><code>// controlled
const [email, setEmail] = useState('');
&lt;input type="email" value={email} onChange={e =&gt; setEmail(e.target.value)} /&gt;

// uncontrolled with FormData (works great with form actions)
function onSubmit(e) {
  e.preventDefault();
  const data = Object.fromEntries(new FormData(e.currentTarget));   // { email: '...', ... }
}
&lt;form onSubmit={onSubmit}&gt;&lt;input name="email" type="email" defaultValue="" /&gt;&lt;/form&gt;</code></pre>
      <p>Always give inputs a <code>name</code>. It is what <code>FormData</code>, browser autofill and form actions rely on.</p>` },
    { h: 'Events you will use', p: `
      <ul>
        <li><code>onChange</code> in React fires on <b>every</b> keystroke (unlike the DOM <code>change</code> event, which fires on blur). Use <code>e.target.value</code>; for checkboxes <code>e.target.checked</code>; for files <code>e.target.files</code>.</li>
        <li><code>onBlur</code> fires when the field loses focus: the best moment for the first validation message.</li>
        <li><code>onSubmit</code> on the <b>form</b>, not <code>onClick</code> on the button. This makes Enter work and keeps keyboard and assistive tech happy. Call <code>e.preventDefault()</code> unless you use a form action.</li>
        <li><code>onReset</code> and <code>form.reset()</code> for clearing. Typed buttons: <code>type="submit"</code> (default inside a form), <code>type="button"</code> for others, otherwise every button submits.</li>
        <li><b>Multiple fields, one handler:</b> <code>setValues(v =&gt; ({ ...v, [e.target.name]: e.target.value }))</code>.</li>
      </ul>
      <p>Use the right <code>type</code> and <code>inputMode</code> (<code>email</code>, <code>tel</code>, <code>numeric</code>, <code>autoComplete="one-time-code"</code>): it gives phone users the right keyboard and autofill, which matters a lot in India where most traffic is mobile.</p>` },
    { h: 'Validation UX that does not annoy people', p: `
      <ol>
        <li><b>Helpful constraints first:</b> HTML attributes (<code>required</code>, <code>type="email"</code>, <code>minLength</code>, <code>pattern</code>) are free and work without JavaScript. Keep them, or use <code>noValidate</code> on the form if you show your own messages.</li>
        <li><b>When to show errors:</b> do not scold a user while they type their first character. Validate on <b>blur</b>; once a field has an error, re-validate on change so the message disappears as soon as it is fixed ("reward early, punish late").</li>
        <li><b>On submit:</b> validate all, show a summary or move focus to the <b>first invalid field</b>.</li>
        <li><b>Message quality:</b> say what to do, not what is wrong: "Enter a 10-digit mobile number" beats "Invalid input".</li>
        <li><b>Server errors:</b> field-level (email already used) must appear on that field; global errors (network, 500) in a banner with a retry. Keep the user\'s input.</li>
        <li><b>Never rely on client validation alone:</b> repeat it on the server.</li>
      </ol>` },
    { h: 'React Hook Form 7', p: `
      <p>React Hook Form (RHF) registers inputs as <b>uncontrolled</b> and keeps values in a ref-based store, so typing does not re-render the whole form. It also gives dirty/touched tracking, validation modes, error state and helpers for arrays.</p>
<pre><code>import { useForm } from 'react-hook-form';

function Signup() {
  const { register, handleSubmit, setError, reset, formState: { errors, isSubmitting } } = useForm({
    defaultValues: { name: '', email: '' },
    mode: 'onBlur',                 // when to validate first (onSubmit is the default)
  });

  const onSubmit = async values =&gt; {
    const res = await fetch('/api/signup', { method: 'POST', body: JSON.stringify(values) });
    if (res.status === 409) return setError('email', { message: 'This email is already registered' });
    reset();
  };

  return (
    &lt;form onSubmit={handleSubmit(onSubmit)} noValidate&gt;
      &lt;label htmlFor="name"&gt;Name&lt;/label&gt;
      &lt;input id="name" {...register('name', { required: 'Enter your name' })}
             aria-invalid={!!errors.name} aria-describedby="name-err" /&gt;
      &lt;p id="name-err" role="alert"&gt;{errors.name?.message}&lt;/p&gt;
      &lt;button disabled={isSubmitting}&gt;Create account&lt;/button&gt;
    &lt;/form&gt;
  );
}</code></pre>
      <ul>
        <li><code>register</code> for native inputs; <code>Controller</code> / <code>useController</code> for controlled UI-kit components (MUI Select, date pickers).</li>
        <li><code>watch('field')</code> re-renders on that field; <code>useWatch</code> isolates re-renders in a child. Avoid <code>watch()</code> of the whole form on big forms.</li>
        <li><code>formState</code> is a proxy: read only what you need (<code>isDirty</code>, <code>errors</code>, <code>isValid</code>).</li>
        <li><code>FormProvider</code> + <code>useFormContext</code> share the form with nested components without prop drilling.</li>
        <li>In React 19 you can combine RHF with form actions by calling <code>handleSubmit</code> inside the action, but plain RHF with <code>onSubmit</code> remains fully supported.</li>
      </ul>` },
    { h: 'Zod schemas and resolvers', p: `
      <p><b>Zod</b> is a TypeScript-first schema library. You write the rules once, get runtime validation <b>and</b> the static type. A <b>resolver</b> plugs a schema into RHF.</p>
<pre><code>import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';

const schema = z.object({
  name: z.string().min(2, 'Enter your full name'),
  email: z.string().email('Enter a valid email'),
  age: z.coerce.number().int().min(18, 'You must be 18 or older'),   // form values are strings: coerce
  password: z.string().min(8, 'At least 8 characters'),
  confirm: z.string(),
}).refine(d =&gt; d.password === d.confirm, { message: 'Passwords do not match', path: ['confirm'] });

type FormValues = z.infer&lt;typeof schema&gt;;     // no hand-written duplicate type

const form = useForm&lt;FormValues&gt;({ resolver: zodResolver(schema) });

// the same schema on the server:
const parsed = schema.safeParse(body);
if (!parsed.success) return Response.json({ errors: parsed.error.flatten().fieldErrors }, { status: 422 });</code></pre>
      <p class="note">Zod 4 is current and has small API differences from Zod 3 (for example top-level <code>z.email()</code>, a different way to customise messages). Check that your <code>@hookform/resolvers</code> version supports your Zod version. Alternatives with the same idea: Valibot, ArkType, Yup.</p>` },
    { h: 'Field arrays, dynamic forms and files', p: `
      <p><b>Repeating rows</b> (invoice lines, phone numbers) use <code>useFieldArray</code>. It gives <code>fields</code>, <code>append</code>, <code>remove</code>, <code>move</code>. Use <code>field.id</code> as the React key (not the index), or inputs jump when you delete a middle row.</p>
<pre><code>const { control, register } = useForm({ defaultValues: { items: [{ name: '', qty: 1 }] } });
const { fields, append, remove } = useFieldArray({ control, name: 'items' });

{fields.map((f, i) =&gt; (
  &lt;div key={f.id}&gt;
    &lt;input {...register('items.' + i + '.name')} /&gt;
    &lt;input type="number" {...register('items.' + i + '.qty', { valueAsNumber: true })} /&gt;
    &lt;button type="button" onClick={() =&gt; remove(i)}&gt;Remove&lt;/button&gt;
  &lt;/div&gt;
))}
&lt;button type="button" onClick={() =&gt; append({ name: '', qty: 1 })}&gt;Add item&lt;/button&gt;</code></pre>
      <p><b>File uploads:</b> <code>&lt;input type="file" accept="image/*" multiple&gt;</code>; read <code>e.target.files</code> (a <code>FileList</code>). Check size and type on the client for quick feedback, preview with <code>URL.createObjectURL(file)</code> (revoke it afterwards), and send with <code>FormData</code> (the browser sets the multipart header; do not set <code>Content-Type</code> yourself). For big files upload directly to storage with a short-lived signed URL (Azure Blob SAS, S3 pre-signed) and send only the file reference to your API. Always re-check type and size on the server and scan if users share files.</p>
      <p><b>Multi-step wizards:</b> keep all steps in one form state (RHF <code>FormProvider</code> or a reducer), validate per step with a partial schema, and save a draft so a refresh does not lose work.</p>` },
    { h: 'React 19: Actions and <form action>', p: `
      <p>React 19 lets you pass a <b>function</b> (an Action) to <code>&lt;form action&gt;</code>. React calls it with the <code>FormData</code>, runs it inside a transition, tracks <b>pending</b> state, and <b>resets uncontrolled fields</b> when it finishes successfully. In 18 you wrote <code>onSubmit</code> + <code>preventDefault</code> + <code>isPending</code> state by hand.</p>
<pre><code>// plain Action, no libraries
function Rename() {
  async function save(formData) {
    const name = formData.get('name');
    await api.rename(name);          // async is fine
  }
  return (
    &lt;form action={save}&gt;
      &lt;input name="name" defaultValue="Old name" /&gt;
      &lt;button&gt;Save&lt;/button&gt;
    &lt;/form&gt;
  );
}</code></pre>
      <p>The three companion hooks:</p>
      <table><tr><th>Hook</th><th>Purpose</th><th>Shape</th></tr>
      <tr><td><code>useActionState</code></td><td>State returned by the last run of an action (errors, message) + the wrapped action + pending flag</td><td><code>const [state, formAction, isPending] = useActionState(fn, initial)</code> where <code>fn(prevState, formData)</code></td></tr>
      <tr><td><code>useFormStatus</code></td><td>Lets a <b>child</b> (e.g. a reusable <code>SubmitButton</code>) know if its parent form is submitting. From <code>react-dom</code>.</td><td><code>const { pending, data, method, action } = useFormStatus()</code></td></tr>
      <tr><td><code>useOptimistic</code></td><td>Show the expected result instantly while the action runs; reverts automatically if it fails</td><td><code>const [shown, addOptimistic] = useOptimistic(real, (cur, input) =&gt; next)</code></td></tr></table>
<pre><code>'use client'  // only needed in a framework with Server Components
import { useActionState } from 'react';
import { useFormStatus } from 'react-dom';

async function signup(prev, formData) {
  const email = String(formData.get('email') ?? '');
  if (!email.includes('@')) return { error: 'Enter a valid email', email };
  const res = await fetch('/api/signup', { method: 'POST', body: formData });
  if (!res.ok) return { error: 'Server said no. Try again.', email };
  return { ok: true };
}

function SubmitButton() {
  const { pending } = useFormStatus();       // must be INSIDE the form
  return &lt;button disabled={pending}&gt;{pending ? 'Saving…' : 'Sign up'}&lt;/button&gt;;
}

export default function Signup() {
  const [state, formAction, isPending] = useActionState(signup, { error: null });
  return (
    &lt;form action={formAction}&gt;
      &lt;input name="email" type="email" defaultValue={state.email ?? ''} aria-invalid={!!state.error} /&gt;
      {state.error &amp;&amp; &lt;p role="alert"&gt;{state.error}&lt;/p&gt;}
      &lt;SubmitButton /&gt;
    &lt;/form&gt;
  );
}</code></pre>
      <p class="note"><b>Because React resets the form after a successful action,</b> return the values you want to keep (<code>email</code> above) and feed them back via <code>defaultValue</code>. The old name was <code>useFormState</code> (from <code>react-dom</code>); it is replaced by <code>useActionState</code> from <code>react</code>.</p>` },
    { h: 'Optimistic updates with useOptimistic', p: `
      <p>For actions the user expects to succeed (like, add to cart, post a comment) waiting 600 ms for the server feels slow. <code>useOptimistic</code> shows the result immediately and React swaps in the real state when the action finishes. If the action throws, the optimistic value simply disappears.</p>
<pre><code>function Comments({ comments, addComment }) {   // comments = real state from the server/parent
  const [shown, addOptimistic] = useOptimistic(comments,
    (current, text) =&gt; [...current, { id: 'tmp-' + text, text, sending: true }]);

  async function action(formData) {
    const text = String(formData.get('text'));
    addOptimistic(text);              // instant
    await addComment(text);           // real work; on error the temp row vanishes
  }
  return (
    &lt;&gt;
      &lt;ul&gt;{shown.map(c =&gt; &lt;li key={c.id} style={{ opacity: c.sending ? 0.5 : 1 }}&gt;{c.text}&lt;/li&gt;)}&lt;/ul&gt;
      &lt;form action={action}&gt;&lt;input name="text" /&gt;&lt;button&gt;Post&lt;/button&gt;&lt;/form&gt;
    &lt;/&gt;
  );
}</code></pre>
      <p>Call <code>addOptimistic</code> inside an Action or transition. Tell the user when something rolled back (show an error toast). Do not use it for money, irreversible or rarely-successful operations.</p>` },
    { h: 'Server actions (Server Functions)', p: `
      <p>In a framework with Server Components (Next.js App Router, React Router framework mode has similar action routes) a function marked <code>'use server'</code> runs on the server but can be passed to <code>&lt;form action&gt;</code>. The browser posts the form to a generated endpoint; no hand-written API route is needed. Forms can even work <b>before JavaScript loads</b> (progressive enhancement).</p>
<pre><code>// app/actions.ts
'use server'
import { z } from 'zod';
import { revalidatePath } from 'next/cache';

const schema = z.object({ title: z.string().min(3) });

export async function createTodo(prev: any, formData: FormData) {
  const session = await getSession();
  if (!session) return { error: 'Please sign in' };           // 1. authenticate
  const parsed = schema.safeParse(Object.fromEntries(formData));   // 2. validate again, on the server
  if (!parsed.success) return { errors: parsed.error.flatten().fieldErrors };
  await db.todo.create({ data: { ...parsed.data, userId: session.userId } });   // 3. authorise by session, not by form field
  revalidatePath('/todos');                                    // 4. refresh cached data
  return { ok: true };
}</code></pre>
      <p class="note"><b>Security:</b> every Server Function is a public POST endpoint. Anyone can call it with any data. Never trust hidden fields such as <code>userId</code>; check the session. Protect against CSRF (frameworks add origin checks; keep cookies <code>SameSite</code>). See the Security and Server Components chapters.</p>` },
    { h: 'Accessible forms', p: `
      <ul>
        <li><b>Every input has a visible <code>&lt;label&gt;</code></b> connected with <code>htmlFor</code>/<code>id</code> (use <code>useId()</code> for unique ids). A placeholder is not a label: it disappears and has poor contrast.</li>
        <li><b>Errors:</b> text next to the field, linked with <code>aria-describedby</code>, field marked <code>aria-invalid="true"</code>. Do not rely on red colour alone; add text or an icon.</li>
        <li><b>Announce:</b> put error summaries in <code>role="alert"</code> (or <code>aria-live="polite"</code>) so screen readers speak them; move focus to the first invalid field or the summary after a failed submit.</li>
        <li><b>Group</b> related controls with <code>&lt;fieldset&gt;&lt;legend&gt;</code> (radio groups, address blocks).</li>
        <li>Mark required fields in text ("required") and with <code>required</code>/<code>aria-required</code>. Use <code>autoComplete</code> tokens (<code>name</code>, <code>email</code>, <code>tel</code>, <code>postal-code</code>, <code>one-time-code</code>).</li>
        <li>Disabled submit buttons confuse users: prefer an enabled button that shows what is missing; use <code>aria-disabled</code> while pending.</li>
        <li>Touch targets at least 44×44 px; do not use <code>maxLength</code> in a way that silently truncates paste.</li>
      </ul>` },
    { h: 'Choosing an approach', p: `
      <table><tr><th>Situation</th><th>Use</th></tr>
      <tr><td>Login with 2 fields, search box</td><td>Plain state, or <code>FormData</code> + <code>&lt;form action&gt;</code></td></tr>
      <tr><td>Medium forms, mostly server checks</td><td><code>useActionState</code> + server-side Zod</td></tr>
      <tr><td>Large forms, rich client-side validation, field arrays, UI-kit inputs</td><td>React Hook Form + Zod resolver</td></tr>
      <tr><td>Forms inside Next.js / framework with SSR</td><td>Server Actions with <code>useActionState</code>; RHF on top only when the client UX needs it</td></tr>
      <tr><td>Complex dynamic wizards with async rules</td><td>RHF or TanStack Form, state saved as draft</td></tr></table>` },
  ],
  terms: [
    ['Controlled component', 'An input whose value is driven by React state through <code>value</code> and <code>onChange</code>.'],
    ['Uncontrolled component', 'An input whose value lives in the DOM; read via <code>FormData</code> or a ref. Set the start with <code>defaultValue</code>.'],
    ['FormData', 'Browser API that collects a form\'s named fields (including files). <code>Object.fromEntries(new FormData(form))</code> gives a plain object.'],
    ['Action (React 19)', 'A function passed to <code>&lt;form action&gt;</code> or run in a transition. React tracks its pending state and errors.'],
    ['useActionState', 'Hook returning <code>[state, formAction, isPending]</code> for an action that gets <code>(prevState, formData)</code>.'],
    ['useFormStatus', 'Hook (from react-dom) that tells a child component whether the parent form is currently submitting.'],
    ['useOptimistic', 'Hook that shows an expected value instantly while an async action runs, then settles to the real value.'],
    ['Server Function / Server Action', 'A function marked <code>\'use server\'</code> that runs on the server and can be called from the client or a form.'],
    ['React Hook Form', 'Form library using uncontrolled inputs and refs for minimal re-renders; <code>register</code>, <code>handleSubmit</code>, <code>formState</code>.'],
    ['Resolver', 'Adapter that lets RHF validate with a schema library (Zod, Valibot, Yup).'],
    ['Zod', 'TypeScript-first schema validation library; <code>z.infer</code> derives the type from the schema.'],
    ['Field array', 'A repeating group of inputs (rows) managed with <code>useFieldArray</code>.'],
    ['Touched / dirty', 'Touched: the field was focused and left. Dirty: its value differs from the default.'],
    ['aria-describedby', 'Attribute that links an input to the element holding its hint or error text, so screen readers read both.'],
    ['Progressive enhancement', 'Forms that work as plain HTML posts before JavaScript loads, then get richer once it does.'],
    ['Idempotency key', 'A unique id sent with a submit so that a retry or double click creates only one record on the server.'],
  ],
  links: [
    ['React: &lt;form&gt; (Actions)', 'https://react.dev/reference/react-dom/components/form'],
    ['React: useActionState', 'https://react.dev/reference/react/useActionState'],
    ['React: useOptimistic', 'https://react.dev/reference/react/useOptimistic'],
    ['React: useFormStatus', 'https://react.dev/reference/react-dom/hooks/useFormStatus'],
    ['React Hook Form docs', 'https://react-hook-form.com/'],
    ['Zod docs', 'https://zod.dev/'],
    ['MDN: Client-side form validation', 'https://developer.mozilla.org/docs/Learn_web_development/Extensions/Forms/Form_validation'],
    ['WAI: Forms tutorial (accessibility)', 'https://www.w3.org/WAI/tutorials/forms/'],
  ],
  related: ['state-events', 'server-components', 'accessibility', 'security', 'react-19'],

  // ---------------------------------------------------------------- moving diagrams
  arch: [
    {
      id: 'submit', title: 'From keystroke to saved form', vb: [360, 440],
      labels: { sent: 'submits', done: 'saved', waiting: 'waiting', retry: 'retries', dlq: 'error messages', failed: 'lost' },
      desc: 'The user fills a form and submits. The client validates, a React 19 action sends the data to the server, the server validates <b>again</b> and saves. Problems end up as readable messages next to the fields, not as a blank screen.',
      normal: 'Normal day: valid forms are saved, the pending state shows while waiting.',
      zones: [{ label: 'Browser', x: 8, y: 8, w: 344, h: 190, tone: 'net' }, { label: 'Server', x: 8, y: 208, w: 344, h: 224, tone: 'sec' }],
      nodes: [
        { id: 'user', label: 'User submits', sub: 'presses Enter', icon: '⌨️', x: 180, y: 48, kind: 'source', rate: 0.9,
          info: { what: 'The user presses the submit button or Enter inside the form.', breaks: ['A button with <code>onClick</code> instead of a form <code>onSubmit</code>/<code>action</code> ignores the Enter key'] } },
        { id: 'validate', label: 'Client check', sub: 'Zod / HTML rules', icon: '🔎', x: 90, y: 126, conc: 6, cap: 20,
          info: { what: 'Fast checks in the browser: required, format, length. Gives instant feedback without a network trip.', how: ['<code>zodResolver(schema)</code> in React Hook Form', 'or <code>noValidate</code> + your own rules'], breaks: ['Client validation can be bypassed, so it is only a convenience'] } },
        { id: 'action', label: 'Form action', sub: 'useActionState', icon: '🎬', x: 270, y: 126, conc: 3, cap: 6,
          info: { what: 'React runs your action in a transition and exposes <code>isPending</code>. The submit button can use <code>useFormStatus</code> to disable itself.', how: ['State returned by the action becomes <code>state</code> (errors, message)'], see: 'react-19' } },
        { id: 'errs', label: 'Messages', sub: 'next to fields', icon: '💬', x: 90, y: 232, kind: 'dlq', queue: true, qmax: 20,
          info: { what: 'Field errors with <code>aria-describedby</code> and a global banner for server problems. Input is preserved.', how: ['Focus the first invalid field', '<code>role="alert"</code> for the summary'] } },
        { id: 'server', label: 'Server action', sub: 'validate + authorise', icon: '🛡️', x: 270, y: 232, kind: 'ext', conc: 3, cap: 3.5,
          info: { what: 'Runs the same schema again, checks the session, then writes to the database.', how: ['Return a typed result (<code>{ ok }</code> or <code>{ errors }</code>)', 'Use an idempotency key to survive double submits'], breaks: ['Trusting a hidden <code>userId</code> field', 'Throwing raw database errors to the client'], see: 'security' } },
        { id: 'db', label: 'Database', sub: 'insert row', icon: '🗄️', x: 270, y: 318, kind: 'store', conc: 8, cap: 20,
          info: { what: 'Stores the record. A unique constraint is your last line of defence against duplicates.' } },
        { id: 'done', label: 'Success UI', sub: 'toast / redirect', icon: '✅', x: 270, y: 392, kind: 'store', conc: 10, cap: 40,
          info: { what: 'After success React resets the form (uncontrolled fields); show confirmation, redirect or refresh the list.' } },
      ],
      links: [
        { from: 'user', to: 'validate', label: 'submit' },
        { from: 'validate', to: 'action', label: 'valid' },
        { from: 'action', to: 'server', sync: true, label: 'POST', at: 0.5 },
        { from: 'server', to: 'db' },
        { from: 'db', to: 'done' },
        { from: 'action', to: 'errs', fail: true, label: 'rejected', via: [[270, 175], [90, 175]] },
      ],
      scenarios: [
        { id: 'slow', label: 'Server slow', slow: { server: 0.2 }, desc: '<b>The server takes long.</b> The pending state stays visible. If the button is not disabled, impatient users double-submit and create duplicates. Fix: <code>useFormStatus</code> + idempotency key.' },
        { id: 'down', label: 'Server down', down: ['server'], desc: '<b>The server is unreachable.</b> The action returns an error, the user sees a banner (red counter) and their typed values are kept so they can retry.' },
        { id: 'many', label: 'Peak ×4', load: 4, desc: '<b>Sale day, 4× submits.</b> The server action is the slowest hop. Check queueing or rate limits and keep forms light.' },
      ],
    },
    {
      id: 'optimistic', title: 'Optimistic update and rollback', vb: [360, 400],
      labels: { sent: 'taps', done: 'confirmed', waiting: 'waiting', retry: 'retries', dlq: 'rollbacks', failed: 'lost' },
      desc: 'A tap on "Like" updates the screen at once with <code>useOptimistic</code>, while the real request goes to the server in parallel. On success the real state replaces the guess; on failure the guess is rolled back.',
      normal: 'Both paths run: the screen updates instantly and the server confirms a moment later.',
      zones: [{ label: 'Browser', x: 8, y: 8, w: 344, h: 160, tone: 'net' }, { label: 'Server', x: 8, y: 180, w: 344, h: 210, tone: 'sec' }],
      nodes: [
        { id: 'tap', label: 'Tap Like', sub: 'form action', icon: '👍', x: 180, y: 48, kind: 'source', rate: 1,
          info: { what: 'A button inside a <code>&lt;form action&gt;</code> or a call within <code>startTransition</code>.' } },
        { id: 'opt', label: 'useOptimistic', sub: 'guess the result', icon: '✨', x: 180, y: 126, fanout: true, conc: 8, cap: 30,
          info: { what: 'Adds the expected change on top of the real state, immediately.', how: ['Reducer: <code>(current, input) =&gt; next</code>', 'Dim the row while it is pending'], breaks: ['Calling it outside an action/transition: the guess is not tracked'] } },
        { id: 'screen', label: 'Screen', sub: 'instant update', icon: '📱', x: 270, y: 212, kind: 'store', conc: 20, cap: 60,
          info: { what: 'The user sees the new like count with no wait.' } },
        { id: 'srv', label: 'Server', sub: 'POST /like', icon: '🌐', x: 90, y: 212, kind: 'ext', conc: 3, cap: 3, retries: 1, retryDelay: 1,
          info: { what: 'Does the real work. Might fail: offline, 401, rate limit.' } },
        { id: 'real', label: 'Real state', sub: 'confirmed', icon: '✅', x: 90, y: 298, kind: 'store', conc: 20, cap: 60,
          info: { what: 'When the action ends, React drops the optimistic layer and shows the real data (now matching).' } },
        { id: 'rb', label: 'Rollback', sub: 'guess removed', icon: '↩️', x: 270, y: 298, kind: 'dlq', queue: true, qmax: 20,
          info: { what: 'If the action throws, the guess vanishes automatically. Show an error toast so the user knows.' } },
      ],
      links: [
        { from: 'tap', to: 'opt' },
        { from: 'opt', to: 'screen', label: 'instant' },
        { from: 'opt', to: 'srv', label: 'POST', sync: true },
        { from: 'srv', to: 'real' },
        { from: 'opt', to: 'rb', fail: true, label: 'fails', via: [[345, 126], [345, 298]] },
      ],
      scenarios: [
        { id: 'offline', label: 'Server fails', down: ['srv'], desc: '<b>The request fails.</b> The screen already showed the like (instant), then the guess is rolled back (red counter). Always tell the user.' },
        { id: 'slowsrv', label: 'Server slow', slow: { srv: 0.15 }, desc: '<b>The server is slow.</b> The user still sees instant feedback; only the confirmation is late. That is the whole point of optimistic UI.' },
        { id: 'rapid', label: 'Rapid taps ×4', load: 4, desc: '<b>The user taps many times.</b> Many guesses stack. Disable repeat actions or send the final state, not every tap.' },
      ],
    },
  ],

  // ---------------------------------------------------------------- flows
  flows: [
    {
      title: 'Submitting a form with React 19 Actions', diagram: 'submit',
      steps: [
        { t: 'User submits', links: ['user>validate'], d: '<p>Enter or button press triggers the form\'s <code>submit</code> event. With <code>&lt;form action={fn}&gt;</code> React prevents the page reload and collects <code>new FormData(form)</code> for you.</p>' },
        { t: 'Client validation', links: ['user>validate'], nodes: ['validate'], d: '<p>Rules run in the browser (HTML constraints, Zod). If something is invalid, show messages and focus the first bad field. No network call is made.</p>', tip: 'Validate on blur first, and on change only after a field has been touched.' },
        { t: 'Action starts, pending state on', links: ['validate>action'], d: '<p>React runs the action in a transition. <code>isPending</code> becomes true, <code>useFormStatus().pending</code> is true inside child components, and your button can show "Saving…".</p>' },
        { t: 'Request reaches the server action', links: ['action>server'], d: '<p>In a framework the browser POSTs to an endpoint React generated for the Server Function. With a plain action you call <code>fetch</code> yourself.</p>', warn: 'Treat it as a public API endpoint: anyone can send any data to it.' },
        { t: 'Server validates and authorises', nodes: ['server'], d: '<p>Parse with the same Zod schema, check the session, check ownership of the record. Return field errors as data: <code>{ errors: { email: ["Already registered"] } }</code>.</p>' },
        { t: 'Save and confirm', links: ['server>db', 'db>done'], d: '<p>Write to the database (unique constraints protect from duplicates), invalidate cached data (<code>revalidatePath</code> / query invalidation) and return <code>{ ok: true }</code>. React resets the form and re-renders with the new state.</p>' },
        { t: 'Failure: show errors, keep input', links: ['action>errs'], d: '<p>The returned state contains the errors. Render them next to the fields and in a live region. Return the submitted values so React\'s automatic reset does not wipe what the user typed.</p>' },
      ],
    },
    {
      title: 'How an optimistic like works', diagram: 'optimistic',
      steps: [
        { t: 'Tap inside an action', links: ['tap>opt'], d: '<p>The button is in a form with an action (or the handler uses <code>startTransition</code>). That is what lets React track the optimistic layer.</p>' },
        { t: 'Guess shown instantly', links: ['opt>screen'], d: '<p><code>addOptimistic(+1)</code> updates what <code>useOptimistic</code> returns in the same render. No spinner.</p>' },
        { t: 'Real request runs in parallel', links: ['opt>srv'], d: '<p>The action awaits the server. Meanwhile the UI can mark the row as "sending".</p>' },
        { t: 'Success: real state replaces the guess', links: ['srv>real'], d: '<p>When the action finishes, React discards the optimistic layer and shows the real value from props/state, which should now match.</p>', tip: 'Update the real state (refetch or set state) inside the action, or the screen will flash back to the old value.' },
        { t: 'Failure: guess disappears', links: ['opt>rb'], d: '<p>If the action throws, React removes the optimistic value automatically. Show an error message; do not silently undo.</p>' },
      ],
    },
  ],

  // ---------------------------------------------------------------- options
  options: {
    intro: 'Form tooling ranges from nothing at all to full libraries. Choose the lightest option that stays maintainable.',
    cols: ['', 'Plain state', 'FormData + form action', 'React Hook Form + Zod', 'TanStack Form', 'Server Actions (framework)'],
    rows: [
      ['Input mode', 'Controlled', 'Uncontrolled', 'Uncontrolled (Controller for kits)', 'Controlled-style, fine-grained', 'Uncontrolled'],
      ['Re-renders while typing', 'Whole component', 'None', 'Almost none', 'Only affected fields', 'None'],
      ['Validation', 'Hand-written', 'Hand-written / Zod on submit', 'Built-in + schema resolver', 'Built-in + schema adapters', 'Server-side schema'],
      ['Field arrays / wizards', 'Manual', 'Manual', '<code>useFieldArray</code>', 'Array fields built in', 'Manual'],
      ['Works without JS', 'No', 'With a server endpoint', 'No', 'No', 'Yes (progressive enhancement)'],
      ['TypeScript', 'Manual types', 'Manual types', '<code>z.infer</code> end-to-end', 'Strong inference', '<code>z.infer</code> on the server'],
      ['Best size', '1–3 fields', 'Small/medium', 'Medium–large', 'Large, complex', 'Any in SSR frameworks'],
    ],
    best: [
      { name: 'Plain state', when: 'A search box, a login form with two fields, anything where live feedback on every keystroke is wanted.' },
      { name: 'FormData + form action', when: 'Most simple forms in React 19: little code, pending state for free.' },
      { name: 'React Hook Form + Zod', when: 'Business forms with many fields, cross-field rules, field arrays and UI-kit inputs. The default for large client-side forms.' },
      { name: 'TanStack Form', when: 'You want maximum type safety and granular reactivity, and use other TanStack libraries.' },
      { name: 'Server Actions', when: 'Next.js / SSR apps where the server owns validation and data, and forms should work before hydration.' },
    ],
  },
  decide: {
    title: 'How should I build this form?', start: 'q1',
    nodes: {
      q1: { q: 'How many fields, and how complex are the rules?', a: [['1–3 fields, simple', 'q2'], ['Many fields, arrays, cross-field rules', 'q3']] },
      q2: { q: 'Do you need to react to every keystroke (live search, mask, character counter)?', a: [['Yes', 'rState'], ['No, only on submit', 'rAction']] },
      q3: { q: 'Are you in a server-rendering framework where the server should own validation and the form must work before JS loads?', a: [['Yes', 'rServer'], ['No, browser SPA', 'q4']] },
      q4: { q: 'Do you already use TanStack libraries and want the deepest type inference?', a: [['Yes', 'rTan'], ['No', 'rRhf']] },
      rState: { r: 'Plain controlled state', why: '<code>useState</code> per field (or one object). Simple and explicit; fine when the form is small.' },
      rAction: { r: 'FormData with <code>&lt;form action&gt;</code>', why: 'Least code; use <code>useActionState</code> and <code>useFormStatus</code> for errors and pending.' },
      rServer: { r: 'Server Actions + Zod (+ optional RHF)', why: 'Server validates and returns errors; add RHF only if client UX needs more.' },
      rTan: { r: 'TanStack Form', why: 'Fine-grained subscriptions and strong typing for complex dynamic forms.' },
      rRhf: { r: 'React Hook Form + Zod resolver', why: 'Fast, mature, large ecosystem; handles field arrays, dirty tracking and UI kit controllers.' },
    },
  },

  // ---------------------------------------------------------------- budget
  cost: {
    measure: { suffix: ' ms', per: ' of render work per form fill', unit: 'ms' },
    tipsTitle: 'How to keep big forms fast',
    note: 'Simple model: each re-render of a field component costs a fixed number of milliseconds. Real cost depends on the component (a UI-kit select is far heavier than a native input). Measure with the React DevTools Profiler.',
    intro: 'Every keystroke in a <b>controlled</b> form stored in the parent re-renders the parent and all its fields. See how many milliseconds of render work a user causes while filling the form, compared with other approaches.',
    inputs: [
      { id: 'fields', label: 'Fields in the form', min: 2, max: 120, val: 40, unit: 'fields' },
      { id: 'ms', label: 'Render cost of one field component', min: 0.05, max: 5, val: 0.4, log: true, unit: 'ms' },
      { id: 'keys', label: 'Keystrokes to fill the form', min: 20, max: 2000, val: 300, log: true, unit: 'keys' },
    ],
    plans: [
      { name: 'Controlled, state in the parent', note: 'every keystroke re-renders every field', items: [
        { label: 'Parent + all fields per keystroke', unit: 'ms', price: 1, qty: v => v.keys * (v.fields + 1) * v.ms },
      ] },
      { name: 'Controlled + memoized fields', note: 'React.memo or the Compiler: only the edited field renders', items: [
        { label: 'Parent + one field per keystroke', unit: 'ms', price: 1, qty: v => v.keys * (1 + 1) * v.ms },
      ] },
      { name: 'React Hook Form (uncontrolled)', note: 'typing does not re-render; validation re-renders only the field with errors', items: [
        { label: 'Input typing (no renders)', unit: 'ms', price: 1, qty: v => 0 },
        { label: 'Error state updates (about 1 field per 10 keys)', unit: 'ms', price: 1, qty: v => v.keys / 10 * v.ms },
      ] },
      { name: 'RHF with watch() on the whole form', note: 'the anti-pattern: re-renders like the first option', items: [
        { label: 'Whole form per keystroke', unit: 'ms', price: 1, qty: v => v.keys * (v.fields + 1) * v.ms },
      ] },
    ],
    tips: [
      'Under about 16 ms per keystroke typing feels instant. Above 50 ms users see lag.',
      'Do not store form values in global state (Redux/context) on every keystroke.',
      'Use <code>useWatch</code> in a small child component, never <code>watch()</code> at the top of a large form.',
      'Debounce expensive validation (for example "is username free?") by 300–500 ms and cancel old requests.',
      'Heavy inputs (rich text, date pickers) should be lazy-loaded and memoized.',
    ],
  },

  // ---------------------------------------------------------------- try it
  playground: [
    {
      title: 'Controlled form with validation UX',
      desc: 'Errors appear <b>after blur</b>, then update while typing. Submit validates everything and focuses the first bad field. Watch the console to see how often the form renders.',
      try: ['Type one letter in the email box: no error yet. Leave the field: error appears. Fix it: the error vanishes while you type.', 'Add a "phone must be 10 digits" rule.', 'Click Submit with empty fields and see focus jump to the first invalid one.', 'Move the form state into separate components and watch renders in the console.'],
      code: `const { useState, useRef } = React;

const rules = {
  name: v => (v.trim().length < 2 ? 'Enter your full name' : ''),
  email: v => (/^\\S+@\\S+\\.\\S+$/.test(v) ? '' : 'Enter a valid email like asha@example.com'),
};

function App() {
  const [values, setValues] = useState({ name: '', email: '' });
  const [touched, setTouched] = useState({});
  const [done, setDone] = useState(false);
  const refs = { name: useRef(), email: useRef() };
  console.log('render form');

  const error = k => (touched[k] ? rules[k](values[k]) : '');
  const onChange = e => setValues(v => ({ ...v, [e.target.name]: e.target.value }));
  const onBlur = e => setTouched(t => ({ ...t, [e.target.name]: true }));

  const submit = e => {
    e.preventDefault();
    setTouched({ name: true, email: true });
    const bad = Object.keys(rules).find(k => rules[k](values[k]));
    if (bad) return refs[bad].current.focus();
    setDone(true);
  };

  return (
    <form onSubmit={submit} noValidate style={{ maxWidth: 320 }}>
      {['name', 'email'].map(k => (
        <div key={k} style={{ marginBottom: 10 }}>
          <label htmlFor={k}>{k}</label><br />
          <input id={k} name={k} ref={refs[k]} value={values[k]} onChange={onChange} onBlur={onBlur}
            aria-invalid={!!error(k)} aria-describedby={k + '-err'} style={{ width: '100%', borderColor: error(k) ? 'crimson' : '' }} />
          <small id={k + '-err'} role="alert" style={{ color: 'crimson' }}>{error(k)}</small>
        </div>
      ))}
      <button>Submit</button> {done && <b>Saved!</b>}
    </form>
  );
}`,
    },
    {
      title: 'Async submit: pending, errors, no double submit',
      desc: 'This is what <code>useActionState</code> + <code>useFormStatus</code> do for you in React 19, written with React 18 tools so it runs here. The fake server fails randomly. The button is disabled while pending and input is kept after an error.',
      try: ['Submit several times: about one in three fails and shows a banner.', 'Remove the <code>disabled</code> attribute and double-click quickly: see two submissions in the console.', 'Add an idempotency key (a random id sent with each submit) and ignore duplicates in <code>fakeServer</code>.', 'Show a spinner character while pending.'],
      code: `const { useState } = React;

function fakeServer(data) {
  return new Promise((resolve, reject) => setTimeout(() => {
    console.log('server received', data);
    Math.random() < 0.35 ? reject(new Error('Server busy, please retry')) : resolve({ id: Date.now() });
  }, 900));
}

function App() {
  const [title, setTitle] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState([]);

  async function submit(e) {
    e.preventDefault();
    if (pending) return;
    setPending(true); setError('');
    try {
      const r = await fakeServer({ title });
      setSaved(s => [...s, { id: r.id, title }]);
      setTitle('');
    } catch (err) {
      setError(err.message);          // input kept, user can retry
    } finally {
      setPending(false);
    }
  }

  return (
    <div>
      <form onSubmit={submit} aria-busy={pending}>
        <input value={title} onChange={e => setTitle(e.target.value)} placeholder="Task title" required />
        <button disabled={pending || !title.trim()}>{pending ? 'Saving...' : 'Add'}</button>
      </form>
      {error && <p role="alert" style={{ color: 'crimson' }}>{error}</p>}
      <ul>{saved.map(s => <li key={s.id}>{s.title}</li>)}</ul>
    </div>
  );
}`,
    },
    {
      title: 'Dynamic rows (field array) with totals',
      desc: 'A field array: add and remove invoice lines. Each row has a stable <code>id</code> used as key so typing stays in the right row when you delete one above it.',
      try: ['Delete the first row after typing in the second: the text stays with the right row.', 'Change <code>key={r.id}</code> to <code>key={i}</code> (index) and repeat to see the bug with uncontrolled inputs.', 'Add a row limit of 5.', 'Show a red message if quantity is below 1.'],
      code: `const { useState } = React;
let next = 2;

function App() {
  const [rows, setRows] = useState([{ id: 1, name: '', qty: 1, price: 100 }]);
  const update = (id, patch) => setRows(rs => rs.map(r => (r.id === id ? { ...r, ...patch } : r)));
  const total = rows.reduce((s, r) => s + r.qty * r.price, 0);

  return (
    <div>
      {rows.map(r => (
        <div key={r.id} style={{ marginBottom: 6 }}>
          <input defaultValue={r.name} placeholder="Item" onChange={e => update(r.id, { name: e.target.value })} style={{ width: 110 }} />{' '}
          <input type="number" min="1" value={r.qty} onChange={e => update(r.id, { qty: Number(e.target.value) })} style={{ width: 50 }} />{' x Rs '}
          <input type="number" value={r.price} onChange={e => update(r.id, { price: Number(e.target.value) })} style={{ width: 70 }} />{' '}
          <button type="button" onClick={() => setRows(rs => rs.filter(x => x.id !== r.id))} aria-label="Remove row">x</button>
        </div>
      ))}
      <button type="button" onClick={() => setRows(rs => [...rs, { id: next++, name: '', qty: 1, price: 100 }])}>Add row</button>
      <p><b>Total: Rs {total}</b></p>
    </div>
  );
}`,
    },
  ],

  // ---------------------------------------------------------------- build
  build: {
    intro: 'Build a sign-up form two ways: React Hook Form + Zod for a browser SPA, then the React 19 action version. Both share one schema.',
    arch: 'Vite + React + TypeScript, <code>zod</code>, <code>react-hook-form</code>, <code>@hookform/resolvers</code>. A shared <code>schema.ts</code> is also used by the API.',
    verify: [
      'Submitting empty shows messages and focus moves to the first invalid field.',
      'A screen reader reads the error when focusing a field (aria-describedby).',
      'Double-clicking Submit sends only one request.',
      'The server rejects an invalid body with 422 even if you bypass the UI (use curl).',
    ],
    steps: [
      { t: 'Create the project and install libraries', d: 'Check the resolvers package supports your Zod major version.',
        shell: 'npm create vite@latest signup-form -- --template react-ts\ncd signup-form\nnpm install\nnpm install react-hook-form zod @hookform/resolvers' },
      { t: 'Write one shared schema', d: 'Messages are user-facing text. The type is derived, never duplicated.',
        code: `// src/schema.ts
import { z } from 'zod';

export const signupSchema = z.object({
  name: z.string().trim().min(2, 'Enter your full name'),
  email: z.string().trim().email('Enter a valid email'),
  age: z.coerce.number({ message: 'Enter your age' }).int().min(18, 'You must be 18 or older'),
  password: z.string().min(8, 'Use at least 8 characters'),
  confirm: z.string(),
}).refine(d => d.password === d.confirm, { message: 'Passwords do not match', path: ['confirm'] });

export type Signup = z.infer<typeof signupSchema>;` },
      { t: 'Build the React Hook Form version', d: 'Labels, error text linked by <code>aria-describedby</code>, disabled button while submitting, server error mapped onto a field.',
        code: `// src/SignupForm.tsx
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { signupSchema, type Signup } from './schema';

function Field({ id, label, error, ...input }: any) {
  return (
    <div>
      <label htmlFor={id}>{label}</label>
      <input id={id} aria-invalid={!!error} aria-describedby={id + '-err'} {...input} />
      <p id={id + '-err'} role="alert">{error?.message}</p>
    </div>
  );
}

export default function SignupForm() {
  const { register, handleSubmit, setError, formState: { errors, isSubmitting } } =
    useForm<Signup>({ resolver: zodResolver(signupSchema), mode: 'onBlur' });

  const onSubmit = async (values: Signup) => {
    const res = await fetch('/api/signup', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(values) });
    if (res.status === 409) setError('email', { message: 'This email is already registered' });
    else if (!res.ok) setError('root', { message: 'Something went wrong. Please try again.' });
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate>
      <Field id="name" label="Name" error={errors.name} {...register('name')} />
      <Field id="email" label="Email" type="email" autoComplete="email" error={errors.email} {...register('email')} />
      <Field id="age" label="Age" inputMode="numeric" error={errors.age} {...register('age')} />
      <Field id="password" label="Password" type="password" autoComplete="new-password" error={errors.password} {...register('password')} />
      <Field id="confirm" label="Confirm password" type="password" autoComplete="new-password" error={errors.confirm} {...register('confirm')} />
      {errors.root && <p role="alert">{errors.root.message}</p>}
      <button disabled={isSubmitting}>{isSubmitting ? 'Creating…' : 'Create account'}</button>
    </form>
  );
}` },
      { t: 'The React 19 action version', d: 'Same schema, no form library: <code>useActionState</code> holds the errors; a child button reads <code>useFormStatus</code>.',
        code: `// src/SignupAction.tsx  (React 19)
import { useActionState } from 'react';
import { useFormStatus } from 'react-dom';
import { signupSchema } from './schema';

type State = { errors?: Record<string, string[] | undefined>; values?: Record<string, string>; ok?: boolean };

async function signupAction(_prev: State, formData: FormData): Promise<State> {
  const values = Object.fromEntries(formData) as Record<string, string>;
  const parsed = signupSchema.safeParse(values);
  if (!parsed.success) return { errors: parsed.error.flatten().fieldErrors, values };
  const res = await fetch('/api/signup', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(parsed.data) });
  return res.ok ? { ok: true } : { errors: { email: ['Could not sign you up'] }, values };
}

function Submit() {
  const { pending } = useFormStatus();
  return <button disabled={pending}>{pending ? 'Creating…' : 'Create account'}</button>;
}

export default function SignupAction() {
  const [state, action] = useActionState(signupAction, {});
  return (
    <form action={action} noValidate>
      <label htmlFor="email">Email</label>
      <input id="email" name="email" type="email" defaultValue={state.values?.email} aria-describedby="email-err" />
      <p id="email-err" role="alert">{state.errors?.email?.[0]}</p>
      {/* other fields the same way */}
      <Submit />
      {state.ok && <p role="status">Account created</p>}
    </form>
  );
}` },
      { t: 'Validate again on the server', d: 'A minimal Express-style handler using the same schema. Never skip this.',
        code: `// server/signup.ts
import { signupSchema } from '../src/schema';

export async function signupHandler(req, res) {
  const parsed = signupSchema.safeParse(req.body);
  if (!parsed.success) return res.status(422).json({ errors: parsed.error.flatten().fieldErrors });
  if (await users.exists(parsed.data.email)) return res.status(409).json({ error: 'exists' });
  await users.create({ ...parsed.data, password: await hash(parsed.data.password) });
  res.status(201).json({ ok: true });
}` },
      { t: 'Test the behaviour', d: 'Test what a user sees, not the library.',
        test: `// src/SignupForm.test.tsx
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import SignupForm from './SignupForm';

test('shows an error for a short name after blur', async () => {
  const user = userEvent.setup();
  render(<SignupForm />);
  await user.type(screen.getByLabelText('Name'), 'A');
  await user.tab();
  expect(await screen.findByText('Enter your full name')).toBeInTheDocument();
});` },
    ],
  },

  pitfalls: [
    { t: 'Input does not accept typing', symptom: 'The field looks frozen.', cause: '<code>value</code> is set but there is no <code>onChange</code> (or it does not update the state).', fix: 'Add <code>onChange</code>, or use <code>defaultValue</code> for an uncontrolled field.' },
    { t: 'Warning: switching from uncontrolled to controlled', symptom: 'Console warning when data loads.', cause: '<code>value</code> started as <code>undefined</code> and later became a string.', fix: 'Initialise with an empty string and use <code>?? \'\'</code> for loaded values.' },
    { t: 'Typed text vanishes after submit error', symptom: 'User fills 15 fields, the server rejects one, everything is cleared.', cause: 'React 19 resets forms after an action; or the component remounted.', fix: 'Return the submitted values from the action and use them as <code>defaultValue</code>, or use controlled state / RHF.' },
    { t: 'Double submit', symptom: 'Two orders created for one click.', cause: 'No pending guard and no idempotency on the server.', fix: 'Disable the button while pending, ignore re-entry, and use an idempotency key or unique constraint.' },
    { t: 'Index as key in dynamic rows', symptom: 'Deleting a row makes another row\'s text disappear or jump.', cause: 'Uncontrolled inputs keep DOM state tied to position when keys are indexes.', fix: 'Use stable ids (<code>field.id</code> from <code>useFieldArray</code>, or your own).' },
    { t: 'Whole form re-renders on every key', symptom: 'Typing lags in big forms.', cause: 'All values in parent state, or <code>watch()</code> without a field name.', fix: 'Use RHF <code>register</code>, <code>useWatch</code> in small children, memoize rows.' },
    { t: 'String vs number in Zod', symptom: '"Expected number, received string" on age or price.', cause: 'Inputs always give strings.', fix: '<code>z.coerce.number()</code> or <code>valueAsNumber</code> in <code>register</code>; check for empty string handling.' },
    { t: 'useFormStatus always false', symptom: 'The submit button never shows pending.', cause: 'The hook is called in the same component that renders the <code>&lt;form&gt;</code>; it only reads a <b>parent</b> form.', fix: 'Move the button into its own child component rendered inside the form.' },
    { t: 'Trusting the client in a server action', symptom: 'A user edits someone else\'s record by changing a hidden field.', cause: 'Server Function used a form field for identity or skipped schema validation.', fix: 'Authenticate from the session, authorise per record, and re-validate with Zod.' },
    { t: 'Placeholder used as label', symptom: 'Screen reader users and anyone who has typed cannot tell what a field is.', cause: 'No <code>&lt;label&gt;</code>.', fix: 'Always render a real label; placeholders only for examples.' },
  ],

  checklist: [
    'Every input has a name, a visible label, the right <code>type</code>/<code>autoComplete</code>/<code>inputMode</code>.',
    'Forms submit with Enter (a real <code>&lt;form&gt;</code> and submit button, not click handlers).',
    'Errors show on blur then live, are specific and helpful, and are linked with <code>aria-describedby</code>.',
    'After a failed submit focus moves to the first invalid field or the error summary.',
    'The submit button shows pending state and cannot be triggered twice; the server is idempotent.',
    'User input is preserved on any error.',
    'The same schema validates on the server; server checks authentication and authorisation.',
    'Large forms avoid re-rendering everything per keystroke (RHF, memo, <code>useWatch</code>).',
    'File uploads check type/size on client and server; large files go direct to storage.',
    'Tested with keyboard only and a screen reader pass on the main forms.',
  ],
  quiz: [
    { q: 'What is a controlled input?', a: ['An input with the <code>required</code> attribute', 'An input whose value is held in React state via <code>value</code> and <code>onChange</code>', 'An input inside a form action', 'An input that cannot be edited'], c: 1, why: 'React state is the single source of truth; the DOM just displays it.' },
    { q: 'When should the first validation message usually appear?', a: ['On the first keystroke', 'After the field is blurred (touched) or on submit', 'Only after the server replies', 'Never'], c: 1, why: 'Blur-first avoids scolding users mid-typing; after an error, re-validate on change.' },
    { q: 'What does <code>useActionState</code> return?', a: ['<code>[value, setValue]</code>', '<code>[state, formAction, isPending]</code>', '<code>{ register, handleSubmit }</code>', '<code>[data, error]</code>'], c: 1, why: 'It wraps an action <code>(prevState, formData)</code> and gives the latest state, the action to pass to the form and a pending flag.' },
    { q: 'Where must the component using <code>useFormStatus</code> be rendered?', a: ['Anywhere on the page', 'Inside the <code>&lt;form&gt;</code> it reports on (as a child)', 'Only in a Server Component', 'Outside all forms'], c: 1, why: 'It reads the status of the nearest parent form, so a SubmitButton child works but the form component itself does not.' },
    { q: 'Why validate again on the server?', a: ['It is faster', 'Client validation can be bypassed, and server functions are public endpoints', 'React requires it', 'To save bandwidth'], c: 1, why: 'Anyone can call the endpoint directly with any data.' },
    { q: 'What is <code>z.infer&lt;typeof schema&gt;</code> for?', a: ['Running the validation', 'Deriving the TypeScript type from the Zod schema', 'Translating error messages', 'Creating a database table'], c: 1, why: 'One schema gives both runtime validation and the static type.' },
    { q: 'Which key should rows of a field array use?', a: ['The array index', 'A stable unique id such as <code>field.id</code>', 'Math.random() on each render', 'No key'], c: 1, why: 'Stable keys keep input state attached to the right row when rows are added or removed.' },
    { q: 'What does <code>useOptimistic</code> do when the action fails?', a: ['Keeps the optimistic value', 'Throws a render error', 'Drops the optimistic value and shows the real state', 'Retries forever'], c: 2, why: 'The optimistic layer is temporary; once the action ends, the real state is shown, so the guess disappears on failure.' },
  ],
});
