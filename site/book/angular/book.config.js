// Angular's AOT compiler finds signal inputs/outputs/queries (input(), model(), output(), viewChild(), ...) by
// reading the source. In pure JIT mode nothing does that, so — like Angular CLI's own JIT transform — this Babel
// plugin adds the matching decorators (@Input({isSignal: true}), @Output, @ViewChild(..., {isSignal: true}), ...).
function ngJitSignalMembers(api) {
  const t = api.types, tpl = api.template.expression;
  const Q = { viewChild: 'ViewChild', viewChildren: 'ViewChildren', contentChild: 'ContentChild', contentChildren: 'ContentChildren' };
  const optAlias = (arg, fallback) => {
    const p = arg && arg.type === 'ObjectExpression' && arg.properties.find(p => p.key && (p.key.name || p.key.value) === 'alias' && p.value.type === 'StringLiteral');
    return p ? p.value.value : fallback;
  };
  const dec = src => t.decorator(tpl.ast(src));
  function visitClass(path) {
    for (const m of path.node.body.body) {
      // The decorators transform re-emits the class; never decorate the same member twice (infinite loop).
      if (m._ngSignalDone) continue;
      m._ngSignalDone = true;
      if (m.type !== 'ClassProperty' || m.static || !m.value || m.value.type !== 'CallExpression' || m.key.type !== 'Identifier') continue;
      const c = m.value.callee;
      let fn, required = false;
      if (c.type === 'Identifier') fn = c.name;
      else if (c.type === 'MemberExpression' && c.object.type === 'Identifier' && c.property.name === 'required') { fn = c.object.name; required = true; }
      else continue;
      const args = m.value.arguments, name = m.key.name, add = [];
      if (fn === 'input' || fn === 'model') {
        const alias = optAlias(required ? args[0] : args[1], name);
        add.push(dec(`__ng.Input({ isSignal: true, alias: ${JSON.stringify(alias)}, required: ${required}, transform: undefined })`));
        if (fn === 'model') add.push(dec(`__ng.Output(${JSON.stringify(alias + 'Change')})`));
      } else if (fn === 'output' || fn === 'outputFromObservable') {
        add.push(dec(`__ng.Output(${JSON.stringify(optAlias(fn === 'output' ? args[0] : args[1], name))})`));
      } else if (Q[fn] && args.length) {
        const d = t.decorator(t.callExpression(tpl.ast(`__ng.${Q[fn]}`), [t.cloneNode(args[0]),
          t.objectExpression([...(args[1] && args[1].type === 'ObjectExpression' ? args[1].properties.map(p => t.cloneNode(p)) : []),
            t.objectProperty(t.identifier('isSignal'), t.booleanLiteral(true))])]));
        add.push(d);
      }
      if (add.length) m.decorators = (m.decorators || []).concat(add);
    }
  }
  return { visitor: { ClassDeclaration: visitClass, ClassExpression: visitClass } };
}

BOOK.setup({
  id: 'angular', store: 'ngb.', title: 'Angular', kicker: 'The living book',
  tagline: 'How modern Angular really works inside: live diagrams of signals, change detection, DI and the router, code you can edit and run, every major approach compared, and how to build and ship real apps.',
  search: 'Search the book: signals, OnPush, inject, guards, defer…',
  currency: true,
  parts: [
    [1, 'Foundations & architecture'], [2, 'Components & templates'], [3, 'Signals & reactivity'], [4, 'RxJS'],
    [5, 'Change detection & the compiler'], [6, 'Dependency injection'], [7, 'Directives & pipes'], [8, 'State management approaches'],
    [9, 'HTTP & data'], [10, 'Routing'], [11, 'Forms'], [12, 'Styling, UI kits & animations'], [13, 'Performance'],
    [14, 'SSR, hydration & rendering approaches'], [15, 'Testing'], [16, 'Security, accessibility & i18n'],
    [17, 'App architecture approaches'], [18, 'Build, tooling & deploy'], [19, 'Case studies'], [20, 'Reference'],
  ],
  howto: [['🔁', 'Live diagram', 'signals & data move'], ['👣', 'Flow', 'step by step'], ['▶️', 'Try it', 'edit & run Angular'],
    ['⚖️', 'Approaches', 'compare options'], ['📚', 'Catalog', 'every API & error'], ['✅', 'Check', 'checklist & quiz']],
  tabs: { arch: 'Live diagram', options: 'Approaches', cost: 'Budget', build: 'Build' },
  labels: { sent: 'started', done: 'completed', waiting: 'waiting', retry: 'retries', dlq: 'errors', failed: 'dropped' },
  // The playground runs real Angular (JIT compiler, zoneless) inside a sandboxed frame. Code is TypeScript with
  // decorators and normal imports; it must define a component class App with selector 'app-root'. The boot code
  // bootstraps it; optional `const appProviders = [...]` adds providers (router, http, ...).
  playground: {
    mode: 'esm',
    manifest: 'vendor/manifest.json',
    babelSrc: '../react/vendor/babel.min.js',
    babel: {
      filename: 'app.ts', sourceType: 'module',
      presets: [['typescript', { allowDeclareFields: true }]],
      plugins: [ngJitSignalMembers, ['proposal-decorators', { version: 'legacy' }], ['transform-class-properties', { loose: true }]],
    },
    // One line, so error line numbers match the editor.
    prelude: "import '@angular/compiler'; import * as __ngCore from '@angular/core'; globalThis.__ng = __ngCore; ",
    body: '<app-root></app-root>',
    boot: `import { bootstrapApplication as __boot } from '@angular/platform-browser';
import { provideZonelessChangeDetection as __zoneless } from '@angular/core';
__boot(App, { providers: [__zoneless(), ...(typeof appProviders !== 'undefined' ? appProviders : [])] })
  .then(() => setTimeout(() => parent.postMessage({ pgdone: 1, text: document.body.innerText.slice(0, 300) }, '*'), 200))
  .catch(e => { console.error(e && e.message || e); parent.postMessage({ pgdone: 1, failed: 1 }, '*'); });`,
  },
  cover: `<svg viewBox="0 0 120 120"><path d="M60 8 L108 25 L100 88 L60 112 L20 88 L12 25 Z" fill="none" stroke="#fff" stroke-width="3.2" opacity=".95"/>
    <path d="M60 22 L84 82 H74 L69 69 H51 L46 82 H36 Z M55 59 H65 L60 45 Z" fill="#fff"/>
    <circle class="orb o1" cx="108" cy="25" r="4"/><circle class="orb o2" cx="12" cy="25" r="3.5"/><circle class="orb o3" cx="60" cy="112" r="3"/></svg>`,
});
