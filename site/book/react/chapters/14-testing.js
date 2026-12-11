BOOK.add({
  id: 'testing', part: 14, order: 1, icon: '🧪', minutes: 45,
  title: 'Testing React apps',
  tagline: 'Vitest, Testing Library, user-event, MSW, jest-axe, Playwright and CI: test what users do, not how you built it.',
  summary: 'A good test suite lets you change code on Friday and still sleep. The modern React recipe is: <b>Vitest</b> as the runner, <b>React Testing Library</b> to render components and find things the way a user would, <b>user-event</b> to click and type, <b>MSW</b> to fake the network, <b>jest-axe</b> for accessibility, and <b>Playwright</b> for a few end-to-end journeys in a real browser. The guiding rule: <b>test behaviour, not implementation</b>.',
  analogy: 'Think of a car factory. Inspectors check each bolt (unit tests), then each assembled engine on a bench (component tests), then drive a few finished cars around the track (end-to-end tests). Checking every bolt is cheap but does not prove the car drives; test-driving every car is convincing but slow and costly. You need all three, in the right proportion.',
  points: [
    '<b>Testing trophy</b>: many static checks (TypeScript, ESLint) and <b>component/integration tests</b>, fewer pure unit tests, and a <b>small number of E2E tests</b> for key journeys.',
    '<b>Vitest</b> is the default runner in Vite projects: same config, fast, Jest-compatible API (<code>describe</code>, <code>it</code>, <code>expect</code>, <code>vi.fn</code>).',
    '<b>Testing Library</b> queries mirror users: <code>getByRole</code> first, then <code>getByLabelText</code>, <code>getByText</code>; <code>getByTestId</code> only as a last resort.',
    '<b>Use <code>userEvent</code></b>, not <code>fireEvent</code>: it simulates real typing, focus and clicks. Always <code>await</code> it.',
    'Mock the <b>network edge</b> with <b>MSW</b>, not your own <code>fetch</code> wrapper, so the code under test is the real code.',
    'Async UI: use <code>findBy*</code> (waits) or <code>waitFor</code>; never <code>sleep</code>.',
    'Snapshots are cheap to write and expensive to trust: keep them tiny and rare.',
    'A failing test must be <b>reproducible</b>. A flaky test is worse than no test: fix or delete it.',
  ],
  read: [
    { h: 'What to test and how much', p: `
      <p>Tests cost time to write, run and maintain. Spend them where a bug hurts most.</p>
      <table><tr><th>Layer</th><th>Tool</th><th>Speed</th><th>Confidence</th><th>Use for</th></tr>
      <tr><td>Static</td><td>TypeScript, ESLint</td><td>instant</td><td>typos, wrong props, missing deps</td><td>everything</td></tr>
      <tr><td>Unit</td><td>Vitest</td><td>ms</td><td>one function is right</td><td>pure logic: price calculation, reducers, formatters</td></tr>
      <tr><td>Component / integration</td><td>Vitest + Testing Library + MSW</td><td>10s of ms</td><td>a screen works as a user sees it</td><td>forms, lists, loading and error states</td></tr>
      <tr><td>End-to-end</td><td>Playwright</td><td>seconds</td><td>the whole stack works</td><td>login, checkout, the 5 journeys that earn money</td></tr></table>
      <p>The classic <b>pyramid</b> says "many unit tests, few E2E". For React UIs most bugs are in how pieces connect, so the <b>trophy</b> (Kent C. Dodds) puts the biggest slice on <b>integration-style component tests</b>. Either way: more tests at the cheap end, a few at the expensive end, and never test the framework itself.</p>
      <p class="note"><b>Test behaviour, not implementation.</b> "After typing a wrong password an alert says <i>Invalid login</i>" survives a refactor. "The component called setState twice" does not.</p>` },
    { h: 'Vitest setup', p: `
<pre><code>npm i -D vitest jsdom @testing-library/react @testing-library/user-event \\
         @testing-library/jest-dom msw jest-axe

// vite.config.ts
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',          // a fake browser DOM in Node
    globals: true,                 // describe/it/expect without imports
    setupFiles: './src/test/setup.ts',
    css: false,
  },
});

// src/test/setup.ts
import '@testing-library/jest-dom/vitest';          // toBeInTheDocument, toHaveTextContent…
import { afterEach } from 'vitest';
import { cleanup } from '@testing-library/react';
afterEach(() =&gt; cleanup());                         // unmount between tests</code></pre>
      <ul>
        <li>Run: <code>npx vitest</code> (watch mode), <code>npx vitest run</code> (CI), <code>--coverage</code> with the v8 provider.</li>
        <li><b>jsdom</b> is a simulation: no layout, no real CSS, no scrolling. Anything that depends on real rendering belongs in Playwright.</li>
        <li>Unit-test pure code first: it needs no DOM at all.</li>
      </ul>
<pre><code>// cart.test.ts
import { describe, it, expect } from 'vitest';
import { total } from './cart';

describe('total', () =&gt; {
  it('adds quantities times price', () =&gt; {
    expect(total([{ price: 40, qty: 2 }, { price: 10, qty: 1 }])).toBe(90);
  });
  it('is 0 for an empty cart', () =&gt; expect(total([])).toBe(0));
});</code></pre>` },
    { h: 'React Testing Library: queries and user-event', p: `
      <p>Testing Library renders your component into the jsdom document and gives you queries that <b>find elements the way a user or assistive technology would</b>. That also pushes your markup to be accessible.</p>
<pre><code>import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { LoginForm } from './LoginForm';

it('shows an error for a wrong password', async () =&gt; {
  const user = userEvent.setup();
  render(&lt;LoginForm onLogin={async () =&gt; { throw new Error('bad'); }} /&gt;);

  await user.type(screen.getByLabelText(/email/i), 'ravi@example.com');
  await user.type(screen.getByLabelText(/password/i), 'wrong');
  await user.click(screen.getByRole('button', { name: /sign in/i }));

  expect(await screen.findByRole('alert')).toHaveTextContent(/invalid login/i);
});</code></pre>
      <table><tr><th>Query family</th><th>When</th></tr>
      <tr><td><code>getBy…</code></td><td>element must exist now; throws if missing</td></tr>
      <tr><td><code>queryBy…</code></td><td>assert that something is <b>absent</b> (<code>expect(queryBy…).not.toBeInTheDocument()</code>)</td></tr>
      <tr><td><code>findBy…</code></td><td>element will appear later (async); returns a promise</td></tr>
      <tr><td><code>…AllBy…</code></td><td>several elements</td></tr></table>
      <p><b>Priority order:</b> <code>getByRole</code> (with <code>name</code>) → <code>getByLabelText</code> → <code>getByPlaceholderText</code> → <code>getByText</code> → <code>getByDisplayValue</code> → <code>getByAltText</code>/<code>getByTitle</code> → <code>getByTestId</code>. Use <code>within(element)</code> to search inside a region. Use <code>screen.debug()</code> or <code>screen.logTestingPlaygroundURL()</code> when stuck.</p>
      <p><b>React 19 and <code>act</code>:</b> Testing Library wraps renders and events in <code>act</code> for you. If you call React directly, import <code>act</code> from <code>react</code> (not from <code>react-dom/test-utils</code>). Make sure your testing-library version supports React 19.</p>` },
    { h: 'Testing hooks and async code', p: `
      <p>Prefer testing a hook <b>through a component</b> that uses it. When a hook is reusable on its own, use <code>renderHook</code>:</p>
<pre><code>import { renderHook, act } from '@testing-library/react';
import { useCounter } from './useCounter';

it('increments', () =&gt; {
  const { result } = renderHook(() =&gt; useCounter(5));
  act(() =&gt; result.current.increment());
  expect(result.current.count).toBe(6);
});

// with a provider (context, query client)
renderHook(() =&gt; useCart(), { wrapper: ({ children }) =&gt; &lt;CartProvider&gt;{children}&lt;/CartProvider&gt; });</code></pre>
      <ul>
        <li><b>Async</b>: <code>await screen.findByText(…)</code> waits up to a timeout (default 1 s). <code>waitFor(() =&gt; expect(…))</code> retries an assertion. Do not put side effects (clicks) inside <code>waitFor</code>.</li>
        <li><b>Timers</b>: <code>vi.useFakeTimers()</code>, then <code>vi.advanceTimersByTime(1000)</code>; with user-event pass <code>advanceTimers: vi.advanceTimersByTime</code> to <code>setup</code>. Restore real timers after.</li>
        <li><b>Mocks</b>: <code>vi.fn()</code> for callbacks (<code>expect(onSave).toHaveBeenCalledWith(…)</code>), <code>vi.spyOn</code> for existing methods, <code>vi.mock('./module')</code> for modules. Mock as little as you can.</li>
        <li><b>TanStack Query</b>: create a fresh <code>QueryClient</code> per test with <code>retry: false</code> so failures show up immediately.</li>
      </ul>` },
    { h: 'Mocking the network with MSW', p: `
      <p><b>Mock Service Worker</b> intercepts requests at the network layer. Your component, hooks, fetch calls and query library all run for real; only the server is fake. The same handlers can power Storybook and local development.</p>
<pre><code>// src/test/handlers.ts
import { http, HttpResponse } from 'msw';
export const handlers = [
  http.get('/api/products', () =&gt;
    HttpResponse.json([{ id: 1, name: 'Tea', price: 40 }])),
];

// src/test/server.ts
import { setupServer } from 'msw/node';
import { handlers } from './handlers';
export const server = setupServer(...handlers);

// setup.ts
beforeAll(() =&gt; server.listen({ onUnhandledRequest: 'error' }));
afterEach(() =&gt; server.resetHandlers());
afterAll(() =&gt; server.close());

// one test needing a failure
it('shows an error when the API fails', async () =&gt; {
  server.use(http.get('/api/products', () =&gt; new HttpResponse(null, { status: 500 })));
  render(&lt;ProductList /&gt;);
  expect(await screen.findByRole('alert')).toBeInTheDocument();
});</code></pre>
      <p>Setting <code>onUnhandledRequest: 'error'</code> makes forgotten endpoints fail loudly. Use absolute URLs if your code calls <code>fetch('/api/…')</code> in Node, since relative URLs need a base (set one in the jsdom environment options).</p>` },
    { h: 'Snapshots, a11y tests, Storybook', p: `
      <p><b>Snapshot tests</b> store output and fail when it changes.</p>
      <table><tr><th>Pros</th><th>Cons</th></tr>
      <tr><td>One line to write; catches accidental changes in stable output (a formatter, a generated config)</td><td>Big DOM snapshots change constantly, people press "update" without reading, they test markup not behaviour</td></tr></table>
      <p>Use <code>toMatchInlineSnapshot()</code> for small values (a string, a short object). Avoid snapshotting whole pages.</p>
      <p><b>Accessibility tests</b> with <code>jest-axe</code> catch many mechanical problems (missing labels, bad contrast is not detected in jsdom, wrong roles):</p>
<pre><code>import { axe, toHaveNoViolations } from 'jest-axe';
expect.extend(toHaveNoViolations);

it('has no obvious a11y violations', async () =&gt; {
  const { container } = render(&lt;LoginForm onLogin={vi.fn()} /&gt;);
  expect(await axe(container)).toHaveNoViolations();
});</code></pre>
      <p>Automated checks find roughly a third of issues; you still need keyboard and screen reader checks (see the Accessibility chapter). In Playwright use <code>@axe-core/playwright</code> for real pages including colour contrast.</p>
      <p><b>Storybook</b> documents components in isolation, with stories as named states ("Loading", "Error", "Empty"). Stories can double as tests: <code>@storybook/addon-vitest</code> runs them in the test runner, with interaction tests via a <code>play</code> function. Great for design systems; optional for small apps.</p>` },
    { h: 'End-to-end tests with Playwright', p: `
      <p>Playwright drives real Chromium, Firefox and WebKit. It auto-waits for elements, records traces and videos, and runs tests in parallel.</p>
<pre><code>npm init playwright@latest
// e2e/checkout.spec.ts
import { test, expect } from '@playwright/test';

test('user can buy a product', async ({ page }) =&gt; {
  await page.goto('/');
  await page.getByRole('link', { name: 'Tea' }).click();
  await page.getByRole('button', { name: 'Add to cart' }).click();
  await page.getByRole('link', { name: 'Cart' }).click();
  await expect(page.getByText('Tea')).toBeVisible();
  await page.getByRole('button', { name: 'Pay' }).click();
  await expect(page.getByRole('heading', { name: 'Thank you' })).toBeVisible();
});</code></pre>
      <ul>
        <li>Same locator philosophy as Testing Library: <code>getByRole</code>, <code>getByLabel</code>, <code>getByText</code>. Web-first assertions (<code>expect(locator).toBeVisible()</code>) retry automatically.</li>
        <li>Configure <code>webServer</code> in <code>playwright.config.ts</code> to start your app, and <code>use.baseURL</code>.</li>
        <li><b>Log in once</b>: save the session with <code>storageState</code> in a setup project and reuse it.</li>
        <li><b>Avoid flakiness</b>: no fixed sleeps, isolate data per test, mock third parties (<code>page.route</code>), run in CI with retries = 1 or 2 and keep traces on first retry.</li>
        <li>Keep E2E to the few journeys where a failure costs money or trust. Cover edge cases lower down.</li>
      </ul>` },
    { h: 'Testing in CI and working habits', p: `
<pre><code># .github/workflows/ci.yml (excerpt)
jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: 22, cache: npm }
      - run: npm ci
      - run: npx tsc --noEmit
      - run: npx eslint .
      - run: npx vitest run --coverage
      - run: npx playwright install --with-deps chromium
      - run: npx playwright test
      - uses: actions/upload-artifact@v4
        if: failure()
        with: { name: playwright-report, path: playwright-report }</code></pre>
      <ul>
        <li><b>Order by speed</b>: type check and lint first, then unit/component, then E2E. Fail early.</li>
        <li><b>Coverage is a smoke detector, not a goal.</b> 100% coverage with weak assertions proves little. Watch trends and review uncovered critical code.</li>
        <li><b>Flaky tests</b>: quarantine, find the race (usually missing <code>await</code> or shared data), fix or delete. Never just re-run until green.</li>
        <li><b>Write a failing test first for each bug</b>, then fix it. The test keeps the bug from coming back.</li>
        <li><b>Test data builders</b> (small functions that create valid users, orders) keep tests short.</li>
        <li><b>Shard</b> E2E runs across machines when the suite exceeds about 10 minutes.</li>
      </ul>` },
  ],
  terms: [
    ['Unit test', 'Tests one small piece of logic in isolation.'],
    ['Component test', 'Renders a component and checks what the user sees and can do.'],
    ['Integration test', 'Several parts working together (component + hooks + fake network).'],
    ['E2E test', 'Drives the real app in a real browser through a user journey.'],
    ['Testing pyramid / trophy', 'Models describing how many tests of each kind to write.'],
    ['Vitest', 'Vite-native test runner with a Jest-compatible API.'],
    ['jsdom', 'A DOM implemented in JavaScript so tests can run in Node without a browser.'],
    ['React Testing Library', 'Library that renders components and queries them like a user.'],
    ['user-event', 'Library simulating realistic user interactions (typing, clicking, tabbing).'],
    ['MSW', 'Mock Service Worker: intercepts HTTP requests to fake an API.'],
    ['Mock / spy / stub', 'Test doubles: a fake function, a recorder on a real function, a canned answer.'],
    ['Snapshot', 'A stored copy of output compared against future runs.'],
    ['jest-axe', 'Runs the axe accessibility engine on rendered HTML in tests.'],
    ['Playwright', 'Browser automation and E2E test framework by Microsoft.'],
    ['Flaky test', 'A test that sometimes passes and sometimes fails without code changes.'],
    ['Coverage', 'Share of code lines or branches executed by tests.'],
  ],
  links: [
    ['Testing Library: React', 'https://testing-library.com/docs/react-testing-library/intro/'],
    ['Query priority', 'https://testing-library.com/docs/queries/about#priority'],
    ['Vitest guide', 'https://vitest.dev/guide/'],
    ['MSW', 'https://mswjs.io/docs/'],
    ['Playwright', 'https://playwright.dev/docs/intro'],
    ['jest-axe', 'https://github.com/nickcolley/jest-axe'],
    ['Storybook', 'https://storybook.js.org/docs'],
  ],
  related: ['accessibility', 'typescript', 'forms', 'data-fetching', 'deploy'],

  arch: [
    {
      id: 'ci', title: 'A pull request through the test layers', vb: [360, 470],
      labels: { sent: 'pull requests', done: 'merged', waiting: 'waiting', retry: 'retries', dlq: 'blocked', failed: 'dropped' },
      desc: 'Each pull request passes cheap checks first and expensive ones last. A failure anywhere sends it back to the author. Watch how a flaky or slow E2E suite becomes the bottleneck.',
      normal: 'Normal day: pull requests flow through all layers and merge.',
      zones: [{ label: 'CI pipeline', x: 8, y: 72, w: 344, h: 320, tone: 'ext' }],
      nodes: [
        { id: 'pr', label: 'Pull request', sub: 'developer pushes', icon: '🔀', x: 180, y: 36, kind: 'source', rate: 1,
          info: { what: 'A change to the app, with its tests.' } },
        { id: 'stat', label: 'Types + lint', sub: 'tsc, ESLint', icon: '🔎', x: 100, y: 112, conc: 6, cap: 10,
          info: { what: 'The cheapest layer: catches typos and unsafe patterns in seconds.' } },
        { id: 'unit', label: 'Unit tests', sub: 'Vitest, pure logic', icon: '🧮', x: 100, y: 190, conc: 6, cap: 8,
          info: { what: 'Hundreds of tiny tests; milliseconds each.' } },
        { id: 'comp', label: 'Component tests', sub: 'RTL + MSW', icon: '🧩', x: 100, y: 268, conc: 4, cap: 5,
          info: { what: 'Render screens, click, type and assert what the user sees. Network faked by MSW.', breaks: ['Too many mocks: tests pass but production fails'] }, },
        { id: 'e2e', label: 'E2E', sub: 'real browser', icon: '🌐', x: 100, y: 346, conc: 2, cap: 1.2,
          info: { what: 'A handful of full journeys. Slowest, so keep it small and parallel.', cost: 'CI minutes: a 10 minute E2E suite on every PR adds up quickly.', breaks: ['Flaky locators and shared test data'] } },
        { id: 'merge', label: 'Merge + deploy', sub: 'green build', icon: '🚀', x: 100, y: 424, kind: 'store', conc: 20, cap: 60,
          info: { what: 'Only changes that pass every layer reach main.' } },
        { id: 'back', label: 'Back to author', sub: 'red build', icon: '🔴', x: 280, y: 268, kind: 'dlq', queue: true, qmax: 20,
          info: { what: 'A failing test is useful information. Read the message, fix the cause, push again.' } },
      ],
      links: [
        { from: 'pr', to: 'stat', via: [[100, 36]] },
        { from: 'stat', to: 'unit' },
        { from: 'unit', to: 'comp' },
        { from: 'comp', to: 'e2e', sync: true },
        { from: 'e2e', to: 'merge', label: 'green' },
        { from: 'comp', to: 'back', fail: true, label: 'red', via: [[280, 268]] },
      ],
      scenarios: [
        { id: 'bug', label: 'Bug caught', down: ['e2e'], desc: '<b>E2E finds a broken checkout.</b> The change is sent back (red) instead of reaching customers. This is what the expensive layer is for.' },
        { id: 'slowe2e', label: 'Slow E2E suite', slow: { e2e: 0.3 }, desc: '<b>E2E takes ages.</b> Pull requests queue up in front of it. Shard it, trim redundant tests, move edge cases down to component tests.' },
        { id: 'busy', label: 'Busy Friday x4', load: 4, desc: '<b>Four times the pull requests.</b> CI capacity limits throughput. Cache dependencies and run layers in parallel.' },
      ],
    },
  ],

  flows: [
    {
      title: 'A component test, step by step', diagram: 'ci',
      steps: [
        { t: 'Static checks run first', links: ['pr>stat'], d: '<p>TypeScript and ESLint fail in seconds on wrong props or missing hook dependencies, before any test starts.</p>' },
        { t: 'Unit tests cover pure logic', links: ['stat>unit'], d: '<p>Functions like <code>total(cart)</code> or a reducer need no DOM. Test normal, edge and error inputs.</p>' },
        { t: 'Component tests render screens', links: ['unit>comp'], d: '<p><code>render(&lt;App /&gt;)</code>, then <code>await user.click(screen.getByRole(...))</code>, then assert on visible output. MSW answers network calls.</p>', tip: 'Write the test from the user\'s story: "As a shopper I add Tea and see it in the cart".' },
        { t: 'Failures go back to the author', links: ['comp>back'], d: '<p>The CI log shows which assertion failed and the DOM at that moment. Fix the cause; do not delete the test or loosen it blindly.</p>' },
        { t: 'E2E runs the key journeys', links: ['comp>e2e'], d: '<p>Playwright starts the real app, clicks through login and checkout in a browser, keeps a trace for failures.</p>', warn: 'Never use fixed waits (<code>waitForTimeout</code>) as the fix for flakiness. Wait for a visible state.' },
        { t: 'Green: merge and deploy', links: ['e2e>merge'], d: '<p>Only now the change merges. Production monitoring is the next safety net.</p>' },
      ],
    },
  ],

  options: {
    intro: 'Pick the lightest tool that gives enough confidence.',
    cols: ['', 'Vitest unit', 'RTL component', 'Storybook interaction', 'Playwright E2E', 'Playwright component'],
    rows: [
      ['Runs in', 'Node', 'Node + jsdom', 'Real browser', 'Real browser', 'Real browser'],
      ['Speed', 'Fastest', 'Fast', 'Medium', 'Slowest', 'Medium'],
      ['Real CSS / layout', 'No', 'No', 'Yes', 'Yes', 'Yes'],
      ['Needs the backend', 'No', 'No (MSW)', 'No (MSW)', 'Usually yes (or mocked)', 'No'],
      ['Best for', 'Logic', 'Screens and flows', 'Design-system states', 'Money paths', 'Visual or layout dependent components'],
    ],
    best: [
      { name: 'Vitest unit', when: 'Pure functions, reducers, validators, formatters.' },
      { name: 'React Testing Library', when: 'Most of your UI tests: forms, lists, loading and error states.' },
      { name: 'Storybook', when: 'A shared component library with many states to document.' },
      { name: 'Playwright', when: 'Login, checkout, and cross-page flows where the real browser matters.' },
    ],
  },
  decide: {
    title: 'What kind of test should I write?', start: 'q1',
    nodes: {
      q1: { q: 'What are you checking?', a: [['A pure function (no UI)', 'rUnit'], ['A single screen or component behaviour', 'q2'], ['A journey across pages and the real backend', 'rE2E'], ['Accessibility basics', 'rAxe'], ['Many visual states of a design-system component', 'rStory']] },
      q2: { q: 'Does it depend on real layout, scrolling, or real browser APIs (canvas, drag drop)?', a: [['Yes', 'rPwc'], ['No', 'rRtl']] },
      rUnit: { r: 'Vitest unit test', why: 'No DOM needed; fast and precise.' },
      rRtl: { r: 'React Testing Library + user-event + MSW', why: 'Test what the user sees; mock only the network.' },
      rPwc: { r: 'Playwright (component or E2E)', why: 'jsdom cannot lay out or scroll; use a real browser.' },
      rE2E: { r: 'Playwright E2E', why: 'Keep to the few journeys that matter most; use traces for debugging.' },
      rAxe: { r: 'jest-axe in component tests + axe in Playwright', why: 'Catches mechanical issues; add manual keyboard and screen reader checks.' },
      rStory: { r: 'Storybook stories (with interaction tests)', why: 'Stories document states and can run as tests.' },
    },
  },

  cost: {
    intro: 'A <b>CI time budget</b> per pull request. Fast feedback keeps people running tests. Enter your suite size and compare running everything one after another, sharding the E2E tests, and running only what changed. Times are per-test averages; edit them to match your project.',
    measure: { suffix: ' s', per: ' per pull request', unit: 's' },
    inputs: [
      { id: 'unit', label: 'Unit tests', min: 0, max: 5000, val: 800, unit: 'tests' },
      { id: 'comp', label: 'Component tests', min: 0, max: 2000, val: 250, unit: 'tests' },
      { id: 'e2e', label: 'E2E tests', min: 0, max: 400, val: 40, unit: 'tests' },
      { id: 'shards', label: 'E2E shards (parallel machines)', min: 1, max: 8, val: 4, unit: '' },
    ],
    plans: [
      { name: 'Everything in sequence', note: 'Simple, slow as the suite grows', items: [
        { label: 'Install + build', unit: 'run', price: 70, qty: v => 1 },
        { label: 'Unit tests (about 20 ms each)', unit: 'test', price: 0.02, qty: v => v.unit },
        { label: 'Component tests (about 0.4 s each)', unit: 'test', price: 0.4, qty: v => v.comp },
        { label: 'E2E tests (about 12 s each)', unit: 'test', price: 12, qty: v => v.e2e },
      ] },
      { name: 'E2E sharded', note: 'Same tests, E2E split across machines', items: [
        { label: 'Install + build (each shard repeats it)', unit: 'run', price: 70, qty: v => 1 },
        { label: 'Unit tests', unit: 'test', price: 0.02, qty: v => v.unit },
        { label: 'Component tests', unit: 'test', price: 0.4, qty: v => v.comp },
        { label: 'E2E tests per shard (plus 25 s browser start)', unit: 'test', price: 12, qty: v => Math.ceil(v.e2e / v.shards) },
        { label: 'Browser install per shard', unit: 'run', price: 25, qty: v => 1 },
      ] },
      { name: 'Only affected + sharded', note: 'Run tests related to changed files; full run on main', items: [
        { label: 'Install + build', unit: 'run', price: 70, qty: v => 1 },
        { label: 'Related unit tests (about 20%)', unit: 'test', price: 0.02, qty: v => v.unit * 0.2 },
        { label: 'Related component tests (about 30%)', unit: 'test', price: 0.4, qty: v => v.comp * 0.3 },
        { label: 'Critical E2E per shard (about 40%)', unit: 'test', price: 12, qty: v => Math.ceil(v.e2e * 0.4 / v.shards) },
        { label: 'Browser install per shard', unit: 'run', price: 25, qty: v => 1 },
      ] },
    ],
    tips: [
      'Developers stop waiting at about 10 minutes. Beyond that they batch changes and fix failures late.',
      'Cache <code>node_modules</code> and the Playwright browsers between runs; install time often exceeds test time.',
      'Move edge cases from E2E down to component tests: the same coverage at a fraction of the time.',
      'Vitest runs files in parallel worker threads by default; avoid shared global state so it stays safe.',
      'Run the full suite on main or nightly, and the affected set on pull requests.',
    ],
  },

  playground: [
    {
      title: 'A tiny test runner',
      desc: 'A 20-line <code>describe</code>/<code>it</code>/<code>expect</code> that runs tests and shows pass or fail. This is the idea behind Vitest: run functions, catch errors, report.',
      try: ['Fix the failing test by changing the expected value.', 'Add a <code>toContain</code> matcher.', 'Add a test for an empty cart.'],
      code: `const { useState } = React;

const total = items => items.reduce((s, i) => s + i.price * i.qty, 0);

function expect(actual) {
  return {
    toBe: exp => { if (actual !== exp) throw new Error('expected ' + JSON.stringify(exp) + ' but got ' + JSON.stringify(actual)); },
    toEqual: exp => { if (JSON.stringify(actual) !== JSON.stringify(exp)) throw new Error('not equal: ' + JSON.stringify(actual)); },
    toBeGreaterThan: n => { if (!(actual > n)) throw new Error(actual + ' is not greater than ' + n); },
  };
}

const tests = [
  ['adds price times quantity', () => expect(total([{ price: 40, qty: 2 }, { price: 10, qty: 1 }])).toBe(90)],
  ['empty cart is 0', () => expect(total([])).toBe(0)],
  ['BUG: ignores quantity? (this test fails)', () => expect(total([{ price: 5, qty: 3 }])).toBe(5)],
  ['total is positive', () => expect(total([{ price: 1, qty: 1 }])).toBeGreaterThan(0)],
];

function App() {
  const [results, setResults] = useState([]);
  const run = () => setResults(tests.map(([name, fn]) => {
    try { fn(); return { name, ok: true }; } catch (e) { return { name, ok: false, msg: e.message }; }
  }));
  const passed = results.filter(r => r.ok).length;
  return (
    <div style={{ fontFamily: 'sans-serif', padding: 12 }}>
      <button onClick={run}>Run tests</button>
      {results.length > 0 && <p><b>{passed}/{results.length} passed</b></p>}
      <ul style={{ listStyle: 'none', padding: 0 }}>
        {results.map(r => (
          <li key={r.name} style={{ color: r.ok ? 'seagreen' : 'crimson' }}>
            {r.ok ? 'PASS' : 'FAIL'} {r.name}{r.msg ? ' - ' + r.msg : ''}
          </li>
        ))}
      </ul>
    </div>
  );
}`,
    },
    {
      title: 'Test behaviour like Testing Library',
      desc: 'A counter and a "test" that finds the button by its accessible name, clicks it, waits a tick, and asserts the visible text, with no peeking at state. Press Run test.',
      try: ['Change the button text and watch the test fail (the query uses the name).', 'Assert the count after two clicks.', 'Break the component (increment by 2) and see the failure message.'],
      code: `const { useState, useRef } = React;

function Counter() {
  const [n, setN] = useState(0);
  return (
    <div>
      <p role="status">Count: {n}</p>
      <button onClick={() => setN(n + 1)}>Increment</button>
    </div>
  );
}

// "getByRole('button', { name })"
function getByRoleName(root, role, name) {
  const els = [...root.querySelectorAll(role)];
  const el = els.find(e => e.textContent.trim() === name);
  if (!el) throw new Error('Unable to find ' + role + ' named "' + name + '"');
  return el;
}

function App() {
  const box = useRef(null);
  const [report, setReport] = useState('');
  async function runTest() {
    try {
      const root = box.current;
      const before = root.querySelector('[role=status]').textContent;
      if (before !== 'Count: 0') throw new Error('initial text was ' + before);
      getByRoleName(root, 'button', 'Increment').click();     // user-event does this for real
      await new Promise(r => setTimeout(r, 30));              // findBy waits for React to update
      const after = root.querySelector('[role=status]').textContent;
      if (after !== 'Count: 1') throw new Error('expected Count: 1 but saw ' + after);
      setReport('PASS: clicking Increment shows Count: 1');
    } catch (e) { setReport('FAIL: ' + e.message); }
  }
  return (
    <div style={{ fontFamily: 'sans-serif', padding: 12 }}>
      <div ref={box} style={{ border: '1px dashed #888', padding: 8 }}><Counter /></div>
      <button onClick={runTest} style={{ marginTop: 8 }}>Run test</button>
      <p style={{ color: report.startsWith('PASS') ? 'seagreen' : 'crimson' }}>{report}</p>
    </div>
  );
}`,
    },
    {
      title: 'Fake the network, test the states',
      desc: 'A mini MSW idea: swap the "server" function to produce success, empty, or error, and see that the component handles all three states.',
      try: ['Choose "Server error" and check the alert.', 'Add a "slow" mode.', 'Write a test that clicks each mode and asserts the message.'],
      code: `const { useState, useEffect } = React;

const servers = {
  success: () => Promise.resolve([{ id: 1, name: 'Tea' }, { id: 2, name: 'Rice' }]),
  empty: () => Promise.resolve([]),
  error: () => Promise.reject(new Error('500 Internal Server Error')),
};

function Products({ server }) {
  const [s, setS] = useState({ status: 'loading' });
  useEffect(() => {
    let ignore = false;
    setS({ status: 'loading' });
    servers[server]().then(
      items => !ignore && setS({ status: 'ok', items }),
      e => !ignore && setS({ status: 'error', message: e.message }));
    return () => { ignore = true; };
  }, [server]);
  if (s.status === 'loading') return <p>Loading...</p>;
  if (s.status === 'error') return <p role="alert" style={{ color: 'crimson' }}>Could not load: {s.message}</p>;
  if (s.items.length === 0) return <p>No products yet.</p>;
  return <ul>{s.items.map(i => <li key={i.id}>{i.name}</li>)}</ul>;
}

function App() {
  const [mode, setMode] = useState('success');
  return (
    <div style={{ fontFamily: 'sans-serif', padding: 12 }}>
      {Object.keys(servers).map(m => (
        <button key={m} onClick={() => setMode(m)} style={{ margin: 2, fontWeight: m === mode ? 700 : 400 }}>{m}</button>
      ))}
      <Products server={mode} />
    </div>
  );
}`,
    },
  ],

  build: {
    intro: 'Set up Vitest, Testing Library and MSW in a Vite React project and write one test for each layer: unit, component with a mocked API, and an accessibility check. Add a Playwright journey and a CI job.',
    arch: '<code>cart.ts</code> (unit) → <code>ProductList</code> with MSW (component) → jest-axe → Playwright journey → GitHub Actions.',
    steps: [
      { t: 'Install the tools', d: 'Dev dependencies only.', shell: 'npm i -D vitest jsdom @testing-library/react @testing-library/user-event @testing-library/jest-dom msw jest-axe\nnpm i -D @playwright/test\nnpx playwright install chromium' },
      { t: 'Configure Vitest', d: 'jsdom environment and a setup file.', config: "// vite.config.ts\nimport { defineConfig } from 'vitest/config';\nimport react from '@vitejs/plugin-react';\nexport default defineConfig({\n  plugins: [react()],\n  test: { environment: 'jsdom', globals: true, setupFiles: './src/test/setup.ts' },\n});\n\n// package.json scripts\n// \"test\": \"vitest\", \"test:ci\": \"vitest run --coverage\", \"e2e\": \"playwright test\"" },
      { t: 'Wire MSW into the setup file', d: 'Fail on unmocked requests and reset handlers after each test.', code: "// src/test/setup.ts\nimport '@testing-library/jest-dom/vitest';\nimport { afterAll, afterEach, beforeAll } from 'vitest';\nimport { cleanup } from '@testing-library/react';\nimport { http, HttpResponse } from 'msw';\nimport { setupServer } from 'msw/node';\n\nexport const server = setupServer(\n  http.get('http://localhost/api/products', () => HttpResponse.json([{ id: 1, name: 'Tea', price: 40 }])),\n);\nbeforeAll(() => server.listen({ onUnhandledRequest: 'error' }));\nafterEach(() => { cleanup(); server.resetHandlers(); });\nafterAll(() => server.close());" },
      { t: 'Write the component and accessibility tests', d: 'Success, error, and axe in one file.', test: "// src/ProductList.test.tsx\nimport { render, screen } from '@testing-library/react';\nimport { http, HttpResponse } from 'msw';\nimport { axe, toHaveNoViolations } from 'jest-axe';\nimport { expect, it } from 'vitest';\nimport { server } from './test/setup';\nimport { ProductList } from './ProductList';\n\nexpect.extend(toHaveNoViolations);\n\nit('lists products from the API', async () => {\n  render(<ProductList />);\n  expect(await screen.findByText(/Tea/)).toBeInTheDocument();\n});\n\nit('shows an alert when the API fails', async () => {\n  server.use(http.get('http://localhost/api/products', () => new HttpResponse(null, { status: 500 })));\n  render(<ProductList />);\n  expect(await screen.findByRole('alert')).toBeInTheDocument();\n});\n\nit('has no accessibility violations', async () => {\n  const { container } = render(<ProductList />);\n  await screen.findByText(/Tea/);\n  expect(await axe(container)).toHaveNoViolations();\n});" },
      { t: 'Add a Playwright journey', d: 'One critical path through the real app.', config: "// playwright.config.ts\nimport { defineConfig } from '@playwright/test';\nexport default defineConfig({\n  testDir: 'e2e',\n  retries: process.env.CI ? 2 : 0,\n  use: { baseURL: 'http://localhost:5173', trace: 'on-first-retry' },\n  webServer: { command: 'npm run dev', url: 'http://localhost:5173', reuseExistingServer: !process.env.CI },\n});",
        test: "// e2e/cart.spec.ts\nimport { test, expect } from '@playwright/test';\ntest('add to cart', async ({ page }) => {\n  await page.goto('/');\n  await page.getByRole('button', { name: /add to cart/i }).first().click();\n  await expect(page.getByRole('status')).toContainText('1');\n});" },
      { t: 'Run everything in CI', d: 'Fast checks first, E2E last, upload the report on failure.', shell: 'npx tsc --noEmit\nnpx vitest run --coverage\nnpx playwright test' },
    ],
    verify: [
      '<code>npx vitest run</code> shows all tests passing in a few seconds.',
      'Temporarily break the component text: the matching test fails with a readable DOM printout.',
      'Remove a label from an input: the jest-axe test fails.',
      '<code>npx playwright show-report</code> opens a report with a trace for any failure.',
    ],
  },

  pitfalls: [
    { t: 'Testing implementation details', symptom: 'Tests break on every refactor though behaviour is the same.', cause: 'Asserting on state, props or internal function calls.', fix: 'Assert on output the user sees; query by role and text.' },
    { t: 'getByTestId everywhere', symptom: 'Tests pass even when the button is not accessible.', cause: 'Skipping role and label queries.', fix: 'Follow the query priority; fix the markup instead of adding test ids.' },
    { t: 'fireEvent and missing await', symptom: 'Intermittent failures; "not wrapped in act" warnings.', cause: 'Not awaiting <code>userEvent</code> calls or using synchronous <code>getBy</code> for async content.', fix: 'Use <code>userEvent.setup()</code>, await every call, use <code>findBy</code> for things that appear later.' },
    { t: 'Mocking too much', symptom: 'All tests green, production broken.', cause: 'Mocked hooks, modules and fetch wrappers replaced the code that fails in real life.', fix: 'Mock only at the network edge with MSW; render with real providers.' },
    { t: 'Shared state between tests', symptom: 'Tests pass alone but fail together or in a different order.', cause: 'Global variables, query cache, localStorage, handlers not reset.', fix: 'Fresh QueryClient per test, <code>resetHandlers</code>, clear storage in <code>afterEach</code>.' },
    { t: 'Big snapshots', symptom: 'Everyone clicks "update snapshot".', cause: 'Whole component trees saved.', fix: 'Replace with explicit assertions; keep only tiny inline snapshots.' },
    { t: 'Fixed sleeps in E2E', symptom: 'Slow and still flaky.', cause: '<code>waitForTimeout(3000)</code> instead of waiting for a state.', fix: 'Use Playwright\'s auto-waiting locators and web-first assertions.' },
    { t: 'Chasing 100% coverage', symptom: 'Many low-value tests, slow suite.', cause: 'Coverage used as a goal.', fix: 'Cover critical paths well; review uncovered code, do not game the number.' },
  ],

  checklist: [
    'Type check and lint run before tests in CI.',
    'Pure logic has unit tests, including edge cases and errors.',
    'Key screens have component tests for loading, success, empty and error states.',
    'Network is mocked with MSW; <code>onUnhandledRequest</code> is set to error.',
    'Queries follow the priority order; <code>getByTestId</code> is rare.',
    'Every <code>userEvent</code> call is awaited; async content uses <code>findBy</code>.',
    'Accessibility tests (jest-axe or Playwright axe) cover main forms and pages.',
    'E2E covers only the few critical journeys, with traces enabled on retry.',
    'A flaky test policy exists: fix or delete within a week.',
    'Every production bug gets a regression test.',
  ],
  quiz: [
    { q: 'Which Testing Library query should you try first?', a: ['getByTestId', 'getByRole', 'getByClassName', 'container.querySelector'], c: 1, why: 'Roles match how users and assistive technology perceive the page.' },
    { q: 'How do you assert that an element is NOT in the document?', a: ['getBy… with not', 'queryBy… and expect(…).not.toBeInTheDocument()', 'findBy…', 'getAllBy…'], c: 1, why: 'queryBy returns null instead of throwing.' },
    { q: 'Why prefer MSW over mocking your fetch function?', a: ['It is faster', 'Your real data-fetching code still runs; only the server is fake', 'It needs no setup', 'It works only in Playwright'], c: 1, why: 'Mocking at the network edge tests more real code.' },
    { q: 'An element appears 300 ms after a click. Which query?', a: ['getByText', 'queryByText', 'findByText', 'getAllByText'], c: 2, why: 'findBy waits and retries until the element appears or times out.' },
    { q: 'What does jsdom NOT provide?', a: ['A DOM', 'Event dispatching', 'Real layout and CSS rendering', 'document.querySelector'], c: 2, why: 'There is no layout engine, so test layout in a real browser.' },
    { q: 'Where do snapshot tests fit best?', a: ['Whole pages', 'Small, stable outputs', 'Replacing all assertions', 'Network tests'], c: 1, why: 'Large snapshots are noisy and get approved without review.' },
    { q: 'Which E2E practice reduces flakiness?', a: ['Fixed sleeps', 'Auto-waiting locators and web-first assertions', 'Sharing one account across all tests', 'Running with no retries and ignoring failures'], c: 1, why: 'Playwright waits for conditions instead of guessing time.' },
    { q: 'What is the testing trophy emphasis?', a: ['Mostly E2E', 'Mostly snapshots', 'Mostly component/integration tests, with static checks beneath and few E2E on top', 'Only unit tests'], c: 2, why: 'Integration-style tests give the best confidence per cost for UIs.' },
  ],
});
