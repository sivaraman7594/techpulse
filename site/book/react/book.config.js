BOOK.setup({
  id: 'react', store: 'rcb.', title: 'React', kicker: 'The living book',
  tagline: 'How modern React really works: live diagrams of renders and data, code you can edit and run, the best libraries, and how to build and ship real apps.',
  search: 'Search the book: useEffect, keys, Suspense, forms…',
  currency: true,
  parts: [
    [1, 'Foundations'], [2, 'Components & props'], [3, 'State & events'], [4, 'How React renders'], [5, 'Hooks in depth'],
    [6, 'Sharing state'], [7, 'Data fetching & Suspense'], [8, 'Routing'], [9, 'Forms & actions'], [10, 'Styling & UI kits'],
    [11, 'Performance'], [12, 'React 19, Server Components & frameworks'], [13, 'TypeScript'], [14, 'Testing'],
    [15, 'Accessibility & security'], [16, 'Architecture'], [17, 'Build, deploy & hosting'], [18, 'Case studies'], [19, 'Reference'],
  ],
  howto: [['🔁', 'Live diagram', 'renders & data move'], ['👣', 'Flow', 'step by step'], ['▶️', 'Try it', 'edit & run code'],
    ['⚖️', 'Options', 'compare libraries'], ['📚', 'Catalog', 'every hook & API'], ['✅', 'Check', 'checklist & quiz']],
  tabs: { arch: 'Live diagram', cost: 'Budget', build: 'Build' },
  labels: { sent: 'started', done: 'completed', waiting: 'waiting', retry: 'retries', dlq: 'errors', failed: 'dropped' },
  // The playground runs React 18.3 (UMD) + Babel inside a sandboxed frame. Code defines App(); the boot line renders it.
  playground: {
    scripts: ['vendor/react.production.min.js', 'vendor/react-dom.production.min.js', 'vendor/babel.min.js'],
    presets: 'react',
    boot: 'ReactDOM.createRoot(document.getElementById("root")).render(<App />);',
  },
  cover: `<svg viewBox="0 0 120 120"><g fill="none" stroke="#e6faff" stroke-width="3.2" opacity=".95">
    <ellipse cx="60" cy="60" rx="48" ry="18"/><ellipse cx="60" cy="60" rx="48" ry="18" transform="rotate(60 60 60)"/>
    <ellipse cx="60" cy="60" rx="48" ry="18" transform="rotate(120 60 60)"/></g><circle cx="60" cy="60" r="8" fill="#fff"/>
    <circle class="orb o1" cx="108" cy="60" r="4"/><circle class="orb o2" cx="36" cy="18" r="3.5"/><circle class="orb o3" cx="36" cy="102" r="3"/></svg>`,
});
