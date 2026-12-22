/* TechPulse — Ask by voice.
   Mic in the top bar → speech recognised as English text → analysed (spoken-tech-term fixes, intent,
   topic area, key concepts, synonyms, fuzzy/phonetic matching) → ranked sections from your Notes and Books
   (search/index.json, built by build-search.ps1) with a quick extractive answer and links to the exact place. */
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const LS = {
    get(k, d) { try { const v = localStorage.getItem('tpvoice.' + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
    set(k, v) { try { localStorage.setItem('tpvoice.' + k, JSON.stringify(v)); } catch { /* private mode */ } },
  };

  /* ================= 1. Words: stop words, stemming, tokens ================= */
  const STOP = new Set(`a an the and or but if then else so of to in on at by for with from into onto about over under as is are was were be been being am
    do does did done doing have has had having i me my mine we us our you your yours he she it its they them their this that these those there here
    what whats which who whom whose when where why how can could would should will shall may might must not no yes than too very just also only even
    really quite some any all each every more most much many few lot lots get got gets getting go going make made let lets want wanted need needed know
    tell telling explain explaining show showing give giving please okay ok hey hi hello um uh umm hmm like actually basically something anything thing
    things way ways use used using uses one etc vs versus between difference differences different differ compare comparison example examples sample
    samples step steps work works working mean means meaning define definition say said talk about regarding related information info detail details
    question questions answer topic topics notes note`.split(/\s+/).filter(Boolean));
  // words that carry intent but are not content
  function stem(w) {
    if (w.length <= 3 || /\d/.test(w)) return w;
    if (w.length > 4 && w.endsWith('ies')) return w.slice(0, -3) + 'y';
    if (/(sses|xes|ches|shes)$/.test(w)) w = w.slice(0, -2);
    else if (/[^su]s$/.test(w)) w = w.slice(0, -1);
    if (w.length > 5 && w.endsWith('ing')) { w = w.slice(0, -3); if (/([^lsz])\1$/.test(w)) w = w.slice(0, -1); }
    else if (w.length > 4 && w.endsWith('ed')) { w = w.slice(0, -2); if (/([^lsz])\1$/.test(w)) w = w.slice(0, -1); }
    if (w.length > 4 && w.endsWith('e')) w = w.slice(0, -1);
    return w;
  }
  const PRE = [[/\bc#/gi, ' csharp '], [/\bf#/gi, ' fsharp '], [/\bc\+\+/gi, ' cpp '], [/\basp\.net\b/gi, ' aspnet '], [/\bado\.net\b/gi, ' adonet '],
    [/\.net\b/gi, ' dotnet '], [/\b(node|next|vue|nest|express|react|angular)\.js\b/gi, ' $1js '], [/\bci\s*\/\s*cd\b/gi, ' cicd '], [/\bt-sql\b/gi, ' tsql '], [/\bn\s*\+\s*1\b/gi, ' nplus1 ']];
  const prep = s => { for (const [r, t] of PRE) s = s.replace(r, t); return s; };
  const WORD = /[A-Za-z][A-Za-z0-9]*|\d+[A-Za-z]*/g;
  const CAMEL = /(?<=[a-z0-9])(?=[A-Z])/;
  function tokens(raw, surf) {
    const out = [];
    for (const w of prep(raw).match(WORD) || []) {
      const l = w.toLowerCase();
      if (l.length < 2 || l.length > 32) continue;
      if (!STOP.has(l)) { const s = stem(l); out.push(s); if (surf && !surf.has(s)) surf.set(s, w); }
      if (w.length > 4 && /[a-z][A-Z]/.test(w)) for (const p of w.split(CAMEL)) {
        const pl = p.toLowerCase(); if (pl.length > 2 && !STOP.has(pl)) out.push(stem(pl));
      }
    }
    return out;
  }

  /* ================= 2. Knowledge: spoken fixes, synonyms, topic areas ================= */
  // What speech engines typically hear for tech words → what was meant.
  const SPOKEN = [
    [/\b(as your|as you're|azur|asure|azhar)\b/g, 'azure'], [/\bn ?(plus|\+) ?(one|1)\b/g, 'nplus1'],
    [/\bmy sequel\b/g, 'mysql'], [/\bno sequel\b/g, 'nosql'], [/\bt[ -]?sequel\b/g, 'tsql'], [/\bsequel\b/g, 'sql'],
    [/\bpost ?gres(s| q l| sql)?\b/g, 'postgresql'],
    [/\b(jason|jayson|j son)\b/g, 'json'], [/\b(see|c) sharp\b/g, 'csharp'],
    [/\basp(\.| dot ?)net\b/g, 'aspnet'], [/\bado(\.| dot ?)net\b/g, 'adonet'], [/\b(dot ?net|\.net)\b/g, 'dotnet'],
    [/\bgraph ?(q l|ql|cool|kill|que el)\b/g, 'graphql'], [/\bfast ?(a p i|api)\b/g, 'fastapi'], [/\bsnow ?flake\b/g, 'snowflake'],
    [/\bcosmos ?(d b|db|d\.b\.)\b/g, 'cosmos db'],
    [/\b(cuba|cooper|kuber|cuber|cube|q) ?(netes|nettes|netties|nities|neties|net is|nates|nettis)\b/g, 'kubernetes'], [/\bk ?(8|eight) ?s\b/g, 'kubernetes'],
    [/\b(type|tight) script\b/g, 'typescript'], [/\bjava script\b/g, 'javascript'],
    [/\b(our|are|r) ?x ?j ?s\b/g, 'rxjs'], [/\bn ?g ?r ?x\b/g, 'ngrx'], [/\bn ?g ?on ?(in it|init|innit)\b/g, 'ngoninit'],
    [/\bc ?i ?(\/|slash|and)? ?c ?d\b/g, 'cicd'], [/\bdev ops\b/g, 'devops'], [/\bmicro ?services?\b/g, 'microservices'],
    [/\blink (query|queries)\b/g, 'linq'], [/\blink (method|methods|operators?|to objects|in csharp|group by|where|select|join)\b/g, 'linq $1'], [/\b(e ?f|ef) core\b/g, 'ef core'], [/\bentity frame ?work\b/g, 'entity framework'],
    [/\b(o|oh) ?auth\b/g, 'oauth'], [/\bj ?w ?t\b/g, 'jwt'], [/\bsignal ?r\b/g, 'signalr'], [/\bweb ?sockets?\b/g, 'websocket'],
    [/\bnext ?js\b/g, 'nextjs'], [/\bnode ?js\b/g, 'nodejs'], [/\breact ?js\b/g, 'react'], [/\bangular ?js\b/g, 'angularjs'],
    [/\buse (state|effect|memo|callback|ref|context|reducer|layout effect|transition|id)\b/g, (m, a) => 'use' + a.replace(/ /g, '')],
    [/\bstored? (proc|procs|procedures?)\b/g, 'stored procedure'], [/\bs ?procs?\b/g, 'stored procedure'],
    [/\bkey ?vault\b/g, 'key vault'], [/\bservice ?bus\b/g, 'service bus'], [/\bapp ?service\b/g, 'app service'],
    [/\b(pie|pi|pa) ?(thon|ton)\b/g, 'python'], [/\b(py ?dantic|pedantic)\b/g, 'pydantic'], [/\bsql ?alchemy\b/g, 'sqlalchemy'],
    [/\bgit ?hub\b/g, 'github'], [/\bredux tool ?kit\b/g, 'redux toolkit'], [/\b(angler|angela|angular's)\b/g, 'angular'],
    [/\bre ?act\b/g, 'react'], [/\bweb ?api\b/g, 'web api'], [/\bsingle ?ton\b/g, 'singleton'], [/\bmiddle ?ware\b/g, 'middleware'],
  ];
  // Concept groups: a word in a group also finds its partners (at a lower weight).
  const GROUPS = [
    'authentication auth login signin identity credential', 'authorization authorize permission role rbac policy claim',
    'jwt token bearer accesstoken refreshtoken', 'oauth oauth2 openid oidc entra aad azuread msal',
    'performance slow speed optimize optimization latency tuning bottleneck', 'error exception bug failure crash fault',
    'deploy deployment release publish rollout', 'cicd pipeline devops', 'docker container dockerfile image',
    'kubernetes aks k8s pod helm', 'cache caching redis memorycache', 'queue messaging servicebus broker kafka rabbitmq eventhub',
    'redux ngrx zustand statemanagement store', 'dependency injection di ioc', 'api endpoint rest restful webapi controller',
    'test testing unittest xunit nunit jest jasmine karma mock', 'index indexes indexing clustered nonclustered',
    'join innerjoin leftjoin outerjoin', 'procedure storedprocedure sproc', 'transaction acid commit rollback isolation',
    'lock locking deadlock blocking', 'async asynchronous await promise concurrency', 'observable rxjs subscribe subject',
    'lifecycle ngoninit useeffect componentdidmount', 'route routing router navigation', 'form forms validation validator reactiveform',
    'secret keyvault vault connectionstring', 'blob storage', 'serverless azurefunctions trigger', 'microservices microservice distributed',
    'pattern designpattern', 'scale scaling scalability autoscale', 'security secure vulnerability xss csrf',
    'database db rdbms', 'nosql document mongodb cosmos', 'cte commontableexpression', 'rownumber rank denserank window',
    'memory leak unsubscribe dispose', 'logging log monitoring telemetry appinsights', 'gateway apim apimanagement',
    'interview', 'component components', 'render rendering rerender virtualdom', 'linq lambda',
    'orm efcore entityframework dbcontext', 'migration migrations', 'event events eventdriven pubsub', 'retry resilience polly circuitbreaker',
    'cors crossorigin', 'middleware filter', 'signal signals', 'changedetection onpush zone zonejs', 'lazy lazyload lazyloading codesplitting',
    'ssr serverside hydration', 'normalization normalize normalform', 'view views materialized', 'backup restore recovery disaster',
    'replication alwayson availability failover', 'guard canactivate authguard', 'interceptor interceptors httpinterceptor',
    'hook hooks', 'props prop', 'context usecontext', 'memo usememo usecallback memoization', 'delegate delegates func',
    'interface abstract', 'inheritance polymorphism encapsulation abstraction oop', 'solid srp ocp lsp isp dip',
  ];
  // Topic areas. Mentioning one by name strongly prefers that area.
  const AREAS = {
    azure: ['Azure', 'azure entra aks appservice keyvault servicebus bicep azurefunctions apim'],
    dotnet: ['.NET / C#', 'dotnet csharp aspnet linq efcore adonet dbcontext webapi blazor nuget'],
    react: ['React', 'react jsx usestate useeffect redux nextjs zustand'],
    angular: ['Angular', 'angular rxjs ngrx ngoninit angularjs ngmodule'],
    sql: ['SQL Server', 'sql tsql sqlserver ssms storedprocedure'],
    python: ['Python', 'python fastapi pydantic django flask sqlalchemy asyncio'],
    graphql: ['GraphQL', 'graphql apollo dataloader'],
    cosmos: ['Cosmos DB', 'cosmos cosmosdb changefeed'],
    snowflake: ['Snowflake', 'snowflake snowpark snowpipe'],
    arch: ['Architecture', 'architecture microservices ddd cqrs saga hexagonal monolith systemdesign'],
  };
  const LIBAREA = { 'n:dotnet': 'dotnet', 'n:coding': 'dotnet', 'n:angular': 'angular', 'n:react': 'react', 'n:sqlserver': 'sql', 'b:sqlserver': 'sql',
    'n:azure': 'azure', 'n:architecture': 'arch', 'b:architecture': 'arch', 'b:python': 'python', 'b:graphql': 'graphql', 'b:cosmosdb': 'cosmos', 'b:snowflake': 'snowflake' };
  const INTENTS = [
    ['compare', 'Comparing', /\b(difference|differences|differ|vs|versus|compare|comparison|better than|which is better)\b/],
    ['error', 'Fixing a problem', /\b(error|errors|exception|issue|issues|problem|fails?|failing|failed|fix|not working|troubleshoot|debug)\b/],
    ['example', 'Code / example', /\b(example|examples|sample|samples|code|snippet|demo|syntax|query for)\b/],
    ['howto', 'How to do it', /\b(how (do|can|to|would|should|does)|steps?|implement|configure|set ?up|create|write)\b/],
    ['scenario', 'Real-world scenario', /\b(scenario|scenarios|real[- ]?time|real world|use case|when to use|when should)\b/],
    ['interview', 'Interview prep', /\b(interview|q ?and ?a)\b/],
    ['define', 'Understanding a concept', /\b(what (is|are)|what's|define|definition|meaning|explain|overview|introduction|basics|concept)\b/],
  ];

  /* ================= 3. Index ================= */
  let IX = null, loading = null;
  const tick = () => new Promise(r => setTimeout(r));
  function loadIndex(onProgress) {
    if (IX) return Promise.resolve(IX);
    if (loading) return loading;
    loading = (async () => {
      onProgress?.('Loading your notes…');
      const res = await fetch('search/index.json');
      if (!res.ok) throw new Error('index ' + res.status);
      const data = await res.json();
      const N = data.secs.length;
      const post = new Map(), head = new Map(), title = new Map();
      const add = (m, t, v) => { let a = m.get(t); if (!a) m.set(t, a = []); a.push(v); };
      const len = new Uint32Array(N), secDoc = new Uint32Array(N), docSecs = data.docs.map(() => []);
      const lower = new Array(N);
      data.docs.forEach((d, i) => { for (const t of new Set(tokens(d[2]))) add(title, t, i); });
      let total = 0;
      for (let i = 0; i < N; i++) {
        const [di, h, txt] = data.secs[i];
        secDoc[i] = di; docSecs[di].push(i);
        const tf = new Map();
        for (const t of tokens(h + '\n' + txt)) tf.set(t, (tf.get(t) || 0) + 1);
        let n = 0;
        for (const [t, f] of tf) { add(post, t, i); add(post, t, f); n += f; }
        len[i] = n; total += n;
        for (const t of new Set(tokens(h))) add(head, t, i);
        lower[i] = null;
        if (i % 600 === 599) { onProgress?.(`Reading your notes… ${Math.round(i / N * 100)}%`); await tick(); }
      }
      const vocab = new Map(); // term -> df (body)
      for (const [t, a] of post) vocab.set(t, a.length / 2);
      for (const t of head.keys()) if (!vocab.has(t)) vocab.set(t, 1);
      for (const t of title.keys()) if (!vocab.has(t)) vocab.set(t, 1);
      const sAreas = new Array(N);
      for (let i = 0; i < N; i++) sAreas[i] = LIBAREA[data.docs[secDoc[i]][0]] || '';
      IX = { data, N, post, head, title, len, avg: total / N, secDoc, docSecs, vocab, lower, sAreas, phon: null };
      return IX;
    })();
    loading.catch(() => { loading = null; });
    return loading;
  }
  const idf = df => Math.log(1 + (IX.N - df + 0.5) / (df + 0.5));
  const lowerText = i => IX.lower[i] || (IX.lower[i] = (IX.data.secs[i][1] + '\n' + IX.data.secs[i][2]).toLowerCase());

  /* ================= 4. Fuzzy + phonetic matching for misheard words ================= */
  function phon(w) {
    let s = w.replace(/ph/g, 'f').replace(/ck|q/g, 'k').replace(/c(?=[eiy])/g, 's').replace(/c/g, 'k').replace(/x/g, 'ks')
      .replace(/z/g, 's').replace(/dg/g, 'j').replace(/gh/g, 'g').replace(/[wh]/g, '').replace(/v/g, 'f').replace(/th/g, 't');
    s = s[0] + s.slice(1).replace(/[aeiouy]/g, '');
    return s.replace(/(.)\1+/g, '$1');
  }
  function lev(a, b, max) {
    if (Math.abs(a.length - b.length) > max) return max + 1;
    let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) {
      const cur = [i]; let best = i;
      for (let j = 1; j <= b.length; j++) {
        cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
        if (cur[j] < best) best = cur[j];
      }
      if (best > max) return max + 1;
      prev = cur;
    }
    return prev[b.length];
  }
  function fuzzy(t) {
    if (t.length < 4 || /\d/.test(t)) return null;
    if (!IX.phon) { IX.phon = new Map(); for (const v of IX.vocab.keys()) if (v.length >= 3 && !/\d/.test(v)) { const k = phon(v); let a = IX.phon.get(k); if (!a) IX.phon.set(k, a = []); a.push(v); } }
    const max = t.length <= 5 ? 1 : t.length <= 8 ? 2 : 3;
    let best = null, bestS = 0;
    const consider = (v, d, ph) => {
      const df = IX.vocab.get(v); if (df < 2) return;
      const s = (1 - d / (t.length + 1)) * Math.log(2 + df) * (ph ? 1.3 : 1);
      if (s > bestS) { bestS = s; best = v; }
    };
    for (const v of IX.phon.get(phon(t)) || []) { const d = lev(t, v, max + 1); if (d <= max + 1) consider(v, d, true); }
    for (const v of IX.vocab.keys()) {
      if (v[0] !== t[0] || Math.abs(v.length - t.length) > max) continue;
      const d = lev(t, v, max); if (d <= max) consider(v, d, false);
    }
    return best;
  }

  /* ================= 5. Understand the question ================= */
  const inVocab = t => IX.vocab.has(t);
  const GROUP_OF = new Map();
  for (const g of GROUPS) { const st = [...new Set(g.split(' ').map(w => stem(w)))]; for (const s of st) GROUP_OF.set(s, (GROUP_OF.get(s) || []).concat([st])); }
  const AREA_OF = new Map();
  for (const [a, [, words]] of Object.entries(AREAS)) for (const w of words.split(' ')) AREA_OF.set(stem(w), a);
  // plain area names act as a filter (half weight, implied by the area); specific words (saga, linq, rxjs…) stay full concepts
  const AREA_NAMES = new Set('azure dotnet csharp aspnet react angular angularjs sql tsql sqlserver python graphql cosmos cosmosdb snowflake architecture microservices'.split(' ').map(stem));

  function understand(text) {
    const fixes = [];
    let q = ' ' + text.toLowerCase().replace(/[’`]/g, "'").replace(/[^\w#+.'\s/-]/g, ' ') + ' ';
    q = prep(q);
    for (const [re, to] of SPOKEN) q = q.replace(re, (...a) => {
      const m = a[0];
      const r = typeof to === 'function' ? to(...a) : to.replace(/\$(\d)/g, (_, n) => a[+n] || '');
      if (r.trim() !== m.trim()) fixes.push([m.trim(), r.trim()]);
      return ' ' + r + ' ';
    });
    q = prep(q);
    // spelled-out letters: "a p i" → api, "s q l" → sql
    q = q.replace(/\b[a-z](?: [a-z]\b)+/g, m => { const j = m.replace(/ /g, ''); if (/^[ai]+$/.test(j)) return m; fixes.push([m, j]); return j; });
    q = q.replace(/\s+/g, ' ').trim();
    const intents = INTENTS.filter(([, , re]) => re.test(q)).map(([k, label]) => ({ k, label }));
    const words = q.match(/[a-z][a-z0-9]*|\d+[a-z]*/g) || [];

    // concepts: content words, joining spoken-apart words that exist as one term ("use effect" → useEffect, "web api" → webapi)
    const concepts = [];
    const used = new Array(words.length).fill(false);
    for (let n = 3; n >= 2; n--) for (let i = 0; i + n <= words.length; i++) {
      if (used.slice(i, i + n).some(Boolean)) continue;
      const parts = words.slice(i, i + n);
      if (parts.every(p => STOP.has(p))) continue;
      const j = stem(parts.join(''));
      if (j.length >= 5 && (IX.vocab.get(j) || 0) >= 2) {
        const c = { label: parts.join(' '), vars: new Map([[j, { w: 1, k: 'j' }]]) };
        c.parts = parts.filter(p => !STOP.has(p) && p.length > 1).map(stem);
        for (const p of parts) if (!STOP.has(p) && p.length > 2) { const s = stem(p); if (inVocab(s)) c.vars.set(s, { w: 0.5, k: 'p' }); }
        concepts.push(c); for (let k = i; k < i + n; k++) used[k] = true;
      }
    }
    words.forEach((w, i) => {
      if (used[i] || STOP.has(w) || (w.length < 2)) return;
      const s = stem(w);
      if (concepts.some(c => c.label === w || c.vars.get(s)?.w === 1)) return; // repeated word
      const c = { label: w, vars: new Map() };
      if (inVocab(s)) c.vars.set(s, { w: 1, k: 'p' });
      else {
        const f = fuzzy(s);
        if (f) { c.vars.set(f, { w: 0.8, k: 'c' }); fixes.push([w, f]); c.fixed = f; }
        else c.missing = true;
      }
      concepts.push(c);
    });
    const live = concepts.filter(c => !c.missing).slice(0, 12);
    // variants: word-family (deploy/deployment) and concept-group synonyms
    for (const c of live) {
      const strong = [...c.vars.entries()].filter(([, v]) => v.k !== 'x').map(([t]) => t);
      for (const t of strong) {
        if (t.length >= 4 && !AREA_OF.has(t)) {
          const fam = [];
          const SUF = /^(ment|ments|ion|ation|er|or|ity|al|iz|ization|ization|abl|ly)$/;
          for (const [v, df] of IX.vocab) {
            if (v === t || df < 2 || v.length < 4) continue;
            if ((v.startsWith(t) && SUF.test(v.slice(t.length))) || (t.startsWith(v) && SUF.test(t.slice(v.length)))) fam.push([v, df]);
          }
          fam.sort((a, b) => b[1] - a[1]).slice(0, 4).forEach(([v]) => { if (!c.vars.has(v)) c.vars.set(v, { w: 0.6, k: 'f' }); });
        }
        for (const g of GROUP_OF.get(t) || []) for (const v of g) if (!c.vars.has(v) && inVocab(v)) c.vars.set(v, { w: 0.4, k: 'x' });
      }
      let best = 0;
      for (const [t, v] of c.vars) if (v.k !== 'x') best = Math.max(best, idf(IX.vocab.get(t) || 1));
      c.cw = best || 0.5;
      // very common words (query, data, server…) count less, so they don't drown the specific ones
      const df0 = Math.max(...[...c.vars].filter(([, v]) => v.w >= 0.8).map(([t]) => IX.vocab.get(t) || 0), 0);
      c.common = df0 > IX.N * 0.06 && !AREA_OF.has([...c.vars.keys()][0]);
      if (c.common) c.cw *= 0.45;
      for (const t of strong) if (AREA_OF.has(t)) { c.areaHint = AREA_OF.get(t); if (AREA_NAMES.has(t)) c.area = c.areaHint; }
    }
    const areas = new Set(live.filter(c => c.areaHint).map(c => c.areaHint));
    // adjacent content-word phrases, for a proximity bonus ("change detection", "dependency injection")
    const phrases = [];
    for (let i = 0; i + 1 < words.length; i++) if (!STOP.has(words[i]) && !STOP.has(words[i + 1]) && words[i].length > 2 && words[i + 1].length > 2) phrases.push(words[i] + ' ' + words[i + 1]);
    return { text: q, fixes, intents, concepts, live, areas, phrases };
  }

  /* ================= 6. Rank ================= */
  const K1 = 1.2, B = 0.72;
  const CODEY = /[{};]|=>|\b(SELECT|select)\b.*\b(FROM|from)\b|\bconst |\bpublic |\bdef |\bawait /;
  function rank(U) {
    const { N, post, head, title, len, avg, secDoc, docSecs, sAreas } = IX;
    const acc = new Float64Array(N), strong = new Uint32Array(N), weak = new Uint32Array(N);
    U.live.forEach((c, ci) => {
      const bit = 1 << ci;
      for (const [t, v] of c.vars) {
        const id = idf(IX.vocab.get(t) || 1), w = v.w * (c.area ? 0.5 : 1) * (c.common ? 0.6 : 1);
        const mark = v.k === 'x' ? weak : strong;
        const p = post.get(t);
        if (p) for (let k = 0; k < p.length; k += 2) {
          const s = p[k], tf = p[k + 1];
          acc[s] += w * id * (tf * (K1 + 1)) / (tf + K1 * (1 - B + B * len[s] / avg)); mark[s] |= bit;
        }
        for (const s of head.get(t) || []) { acc[s] += w * id * 1.6; mark[s] |= bit; }
        for (const d of title.get(t) || []) for (const s of docSecs[d]) { acc[s] += w * id * 1.1; mark[s] |= bit; }
      }
    });
    const totalW = U.live.reduce((a, c) => a + c.cw, 0) || 1;
    const areaConcepts = U.live.map((c, i) => [i, c.area]).filter(x => x[1]);
    const cand = [];
    for (let s = 0; s < N; s++) {
      if (acc[s] <= 0) continue;
      let m = strong[s];
      for (const [ci, a] of areaConcepts) if (sAreas[s] === a && !(m & (1 << ci))) { m |= 1 << ci; acc[s] += U.live[ci].cw * 0.6; }
      let cov = 0;
      U.live.forEach((c, ci) => { cov += c.cw * ((m >> ci) & 1 ? 1 : (weak[s] >> ci) & 1 ? 0.55 : 0); });
      cov /= totalW;
      let sc = acc[s] * (0.15 + 0.85 * Math.pow(cov, 1.6));
      if (U.areas.size) sc *= U.areas.has(sAreas[s]) ? 1.5 : sAreas[s] ? 0.55 : 1;
      cand.push({ s, sc, cov, m });
    }
    cand.sort((a, b) => b.sc - a.sc);
    const top = cand.slice(0, 500);
    const ik = new Set(U.intents.map(i => i.k));
    for (const c of top) {
      const [di, h, t] = IX.data.secs[c.s];
      const lt = lowerText(c.s), hl = h.toLowerCase(), dt = IX.data.docs[di][2].toLowerCase();
      let f = 1;
      // the heading names exactly what was asked → strong signal
      const core = U.live.filter(x => !x.area && !x.common);
      if (core.length) {
        const hs = new Set(tokens(h + ' ' + IX.data.docs[di][2]));
        let hit = 0, all = 0;
        for (const x of core) {
          all += x.cw;
          if ([...x.vars].some(([t, v]) => v.w >= 0.6 && hs.has(t)) || (x.parts?.length > 1 && x.parts.every(p => hs.has(p)))) hit += x.cw;
          else if (x.parts?.some(p => hs.has(p))) hit += x.cw * 0.5;
        }
        f *= 1 + 0.7 * hit / all;
      }
      let ph = 0; for (const p of U.phrases) if (lt.includes(p)) ph++;
      f *= 1 + Math.min(0.6, ph * 0.25);
      if (ik.has('compare')) f *= /\b(vs\.?|versus|difference|differences|compar)/.test(hl + ' ' + dt) ? 1.4 : /\b(vs\.?|versus|difference|whereas|unlike)\b/.test(lt) ? 1.12 : 1;
      if (ik.has('example') || ik.has('howto')) f *= CODEY.test(t) ? 1.18 : 1;
      if (ik.has('howto')) f *= /how to|steps?|set ?up|implement|configur|creat|example/.test(hl) ? 1.15 : 1;
      if (ik.has('error')) f *= /error|exception|fail|issue|problem|fix|troubleshoot|resolution|pitfall|mistake/.test(hl + ' ' + dt) ? 1.3 : 1;
      if (ik.has('interview')) f *= /interview|q&a|question/.test(dt + ' ' + hl) ? 1.25 : 1;
      if (ik.has('scenario')) f *= /scenario|real|use case|when to/.test(dt + ' ' + hl) ? 1.25 : 1;
      if (ik.has('define')) f *= (!h || /at a glance|overview|introduction|what is|basics|definition|key points|summary/.test(hl)) ? 1.15 : 1;
      if (/at a glance/.test(hl)) f *= 1.05;
      if (hl === 'quiz' && !ik.has('interview')) f *= 0.7;
      c.sc *= f;
    }
    top.sort((a, b) => b.sc - a.sc);
    // group by note/chapter
    const docs = new Map();
    for (const c of top) {
      const d = secDoc[c.s];
      let g = docs.get(d);
      if (!g) docs.set(d, g = { d, secs: [], sc: 0 });
      if (g.secs.length < 3 && !g.secs.some(x => IX.data.secs[x.s][1] === IX.data.secs[c.s][1])) g.secs.push(c);
    }
    const list = [...docs.values()].map(g => { g.sc = g.secs[0].sc + 0.3 * (g.secs[1]?.sc || 0) + 0.15 * (g.secs[2]?.sc || 0); g.cov = g.secs[0].cov; return g; })
      .sort((a, b) => b.sc - a.sc);
    return { list, top };
  }

  /* ================= 7. Explain: quick answer, snippets, related ================= */
  function sentences(t) {
    return t.split(/\n+|(?<=[.!?])\s+(?=[A-Z0-9"'(])/).map(x => x.trim()).filter(x => x.length > 2);
  }
  function stemsOf(s) { return new Set(tokens(s)); }
  function conceptHits(set, U) {
    let w = 0, n = 0;
    U.live.forEach(c => {
      const hit = [...c.vars].some(([t, v]) => v.w >= 0.6 && v.k !== 'x' && set.has(t)) || (c.parts?.length > 1 && c.parts.every(p => set.has(p)));
      if (hit) { w += c.cw; n++; }
    });
    return { w, n };
  }
  function bestSnippet(i, U, max = 320) {
    const ss = sentences(IX.data.secs[i][2]);
    let bi = 0, bs = -1;
    ss.forEach((s, k) => { const h = conceptHits(stemsOf(s), U); const sc = h.w + h.n * 0.5 - (s.length > 400 ? 1 : 0); if (sc > bs) { bs = sc; bi = k; } });
    let out = ss[bi] || '';
    for (let k = bi + 1; k < ss.length && out.length < max * 0.6; k++) out += ' ' + ss[k];
    if (out.length > max) out = out.slice(0, max).replace(/\s+\S*$/, '') + '…';
    return { text: out, anchor: (ss[bi] || '').slice(0, 60) };
  }
  function quickAnswer(R, U) {
    const pool = [];
    const need = Math.min(2, U.live.filter(c => !c.area).length || 1);
    R.list.slice(0, 6).forEach(g => g.secs.slice(0, 2).forEach(c => {
      sentences(IX.data.secs[c.s][2]).forEach(s => {
        if (s.length < 35 || s.length > 420) return;
        const h = conceptHits(stemsOf(s), U); if (h.n < need) return;
        let sc = h.w * (1 + Math.min(1, c.sc / (R.list[0].sc || 1)));
        if (CODEY.test(s) || /^\s*(\/\/|--|#|\/\*)/.test(s)) sc *= 0.4;
        if (/^(q\d*|question)\b/i.test(s) || s.endsWith('?')) sc *= 0.6;
        if (/^(here (is|are)|this (is|guide|note|covers)|below|in this|let's|let me|sure|great)\b/i.test(s)) sc *= 0.35;
        for (const p of U.phrases) if (s.toLowerCase().includes(p)) sc *= 1.3;
        pool.push({ s, sc, c });
      });
    }));
    pool.sort((a, b) => b.sc - a.sc);
    const picked = [];
    for (const p of pool) {
      const st = stemsOf(p.s);
      if (picked.some(x => { const o = [...st].filter(t => x.st.has(t)).length; return o / Math.min(st.size, x.st.size || 1) > 0.6; })) continue;
      picked.push({ ...p, st }); if (picked.length === 4) break;
    }
    return picked;
  }
  function related(R, U) {
    const surf = new Map(), score = new Map(), mine = new Set();
    U.live.forEach(c => c.vars.forEach((v, t) => mine.add(t)));
    R.list.slice(0, 6).forEach(g => g.secs.forEach(c => {
      const [, h, t] = IX.data.secs[c.s];
      const tf = new Map(); for (const x of tokens(h + ' ' + t, surf)) tf.set(x, (tf.get(x) || 0) + 1);
      for (const [x, f] of tf) {
        if (mine.has(x) || x.length < 4 || /\d/.test(x)) continue;
        const df = IX.vocab.get(x) || 1; if (df < 3) continue;
        score.set(x, (score.get(x) || 0) + Math.log(1 + f) * idf(df));
      }
    }));
    return [...score.entries()].sort((a, b) => b[1] - a[1]).slice(0, 10).map(([t]) => surf.get(t) || t);
  }
  function hl(text, U) {
    const set = new Set(); U.live.forEach(c => c.vars.forEach((v, t) => { if (v.k !== 'x') set.add(t); }));
    return text.split(/([A-Za-z][A-Za-z0-9]*)/).map((p, i) => {
      if (i % 2 === 0) return esc(p);
      const l = p.toLowerCase();
      return set.has(stem(l)) || (p.length > 4 && /[a-z][A-Z]/.test(p) && p.split(CAMEL).some(x => set.has(stem(x.toLowerCase())))) ? `<mark>${esc(p)}</mark>` : esc(p);
    }).join('');
  }
  function linkFor(i, U) {
    const [di, h] = IX.data.secs[i];
    const [lib, file] = IX.data.docs[di];
    const L = IX.data.libs[lib];
    const terms = U.live.map(c => c.fixed || c.label).join(',');
    const e = s => encodeURIComponent(s).replace(/~/g, '%7E');
    return { view: L.v, id: L.id, hash: `#${e(file)}~${e(h)}~${e(bestSnippet(i, U).anchor)}~${e(terms)}` };
  }
  function srcLabel(di) {
    const [lib, , t] = IX.data.docs[di];
    return { lib: IX.data.libs[lib].t, title: t, area: LIBAREA[lib] };
  }

  /* ================= 8. Speech ================= */
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  const LANGS = [['en-IN', 'English (India)'], ['en-US', 'English (US)'], ['en-GB', 'English (UK)'], ['en-AU', 'English (Australia)']];
  let rec = null, recording = false, stopping = false, committed = '', sessionFinal = '', interim = '', timer = 0, started = 0, lastErr = '';
  const defaultLang = () => LS.get('lang', /^en-(IN|US|GB|AU)$/.test(navigator.language) ? navigator.language : 'en-IN');

  function startRec() {
    if (!SR) return;
    lastErr = ''; committed = ''; sessionFinal = ''; interim = ''; $('#vText').value = ''; $('#vTime').textContent = '0:00';
    stopping = false; recording = true; started = Date.now();
    loadIndex(setStatus).catch(() => {});
    begin();
    ui();
    clearInterval(timer);
    timer = setInterval(() => {
      const s = Math.floor((Date.now() - started) / 1000);
      $('#vTime').textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
      if (s >= 180) stopRec();
    }, 250);
  }
  function begin() {
    rec = new SR();
    rec.lang = $('#vLang').value; rec.continuous = true; rec.interimResults = true; rec.maxAlternatives = 1;
    rec.onresult = e => {
      const finals = [];
      interim = '';
      for (let i = 0; i < e.results.length; i++) {
        const r = e.results[i], t = r[0].transcript.trim();
        if (!r.isFinal) { interim += ' ' + t; continue; }
        const last = finals[finals.length - 1];
        // Android Chrome repeats earlier text inside later results — keep only the longest version
        if (last && t.toLowerCase().startsWith(last.toLowerCase())) finals[finals.length - 1] = t;
        else if (!(last && last.toLowerCase().startsWith(t.toLowerCase()))) finals.push(t);
      }
      sessionFinal = finals.join(' ');
      showLive();
    };
    rec.onerror = e => {
      lastErr = e.error;
      if (e.error === 'not-allowed' || e.error === 'service-not-allowed') { setStatus('Microphone blocked. Allow microphone access for this site (lock icon in the address bar), then try again.', true); stopping = true; }
      else if (e.error === 'network') { setStatus('Could not reach the speech service (your network may block it). Type your question below instead.', true); stopping = true; }
      else if (e.error === 'audio-capture') { setStatus('No microphone found.', true); stopping = true; }
      else if (e.error === 'language-not-supported') { setStatus('This language is not supported here. Pick another English option.', true); stopping = true; }
    };
    rec.onend = () => {
      committed = (committed + ' ' + sessionFinal + (stopping ? ' ' + interim : '')).replace(/\s+/g, ' ').trim();
      sessionFinal = ''; interim = '';
      if (recording && !stopping) { try { begin(); return; } catch { /* fall through */ } }
      finish();
    };
    try { rec.start(); } catch { /* already started */ }
  }
  function stopRec() { if (!recording) return; stopping = true; try { rec.stop(); } catch { finish(); } setStatus('Recognising…'); }
  function finish() {
    if (!recording) return;
    recording = false; clearInterval(timer);
    $('#vText').value = committed;
    ui();
    if (committed && !/not-allowed|network|audio-capture|language/.test(lastErr)) run(committed);
    else if (!committed && !/not-allowed|network|audio-capture|language/.test(lastErr)) setStatus('Didn’t catch anything. Tap the mic and speak a little closer, or type below.', true);
  }
  function showLive() {
    $('#vText').value = (committed + ' ' + sessionFinal).trim();
    $('#vInterim').textContent = interim.trim();
  }

  /* ================= 9. UI ================= */
  const MIC = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3M8 21h8"/></svg>';
  function setStatus(t, bad) { const el = $('#vStatus'); if (el) { el.textContent = t; el.classList.toggle('bad', !!bad); } }
  function ui() {
    const d = $('#voice'); if (!d) return;
    d.classList.toggle('rec', recording);
    $('#vMic').setAttribute('aria-label', recording ? 'Stop recording' : 'Start recording');
    $('#vMicLbl').textContent = recording ? 'Tap to stop' : SR ? 'Tap to speak' : 'Voice not supported here';
    if (recording) setStatus('Listening… speak your question, then tap stop.');
    $('#vInterim').textContent = '';
  }
  function build() {
    const d = document.createElement('dialog');
    d.id = 'voice'; d.className = 'sheet voice';
    d.innerHTML = `
      <div class="sheet-head"><h2>Search your notes</h2><button class="icon-btn" id="vClose" aria-label="Close">✕</button></div>
      <div class="sheet-body">
        <div class="v-rec">
          <button id="vMic" class="v-mic" ${SR ? '' : 'disabled'}>${MIC}</button>
          <div class="v-recinfo">
            <strong id="vMicLbl">Tap to speak</strong>
            <span class="v-time" id="vTime">0:00</span>
            <select id="vLang" aria-label="Speech language">${LANGS.map(([v, l]) => `<option value="${v}">${l}</option>`).join('')}</select>
          </div>
        </div>
        <p id="vStatus" class="v-status">${SR ? 'Speak a question or topic, e.g. “difference between useMemo and useCallback” or “how to secure a web API with JWT”.' : 'Voice input needs Chrome, Edge or Safari. You can type your question below.'}</p>
        <div class="v-input">
          <textarea id="vText" rows="2" placeholder="Your question appears here — you can edit it"></textarea>
          <div id="vInterim" class="v-interim"></div>
          <div class="v-actions"><button class="btn pri" id="vGo">Find in my notes</button><button class="btn" id="vClear">Clear</button></div>
        </div>
        <div id="vRecent" class="v-recent"></div>
        <div id="vOut" aria-live="polite"></div>
      </div>`;
    document.body.append(d);
    $('#vLang').value = defaultLang();
    $('#vLang').onchange = e => LS.set('lang', e.target.value);
    $('#vClose').onclick = () => d.close();
    d.addEventListener('click', e => { if (e.target === d) d.close(); });
    d.addEventListener('close', () => { if (recording) { stopping = true; recording = false; clearInterval(timer); try { rec.abort(); } catch { /* */ } ui(); } });
    $('#vMic').onclick = () => (recording ? stopRec() : startRec());
    $('#vGo').onclick = () => { const t = $('#vText').value.trim(); if (t) run(t); };
    $('#vText').addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); clearTimeout(liveT); $('#vGo').click(); } });
    // results as you type (typed search works like voice search)
    let liveT; $('#vText').addEventListener('input', () => { if (recording) return; clearTimeout(liveT); const t = $('#vText').value.trim(); if (t.length >= 3) liveT = setTimeout(() => run(t, true), 450); });
    $('#vClear').onclick = () => { $('#vText').value = ''; $('#vOut').innerHTML = ''; setStatus('Cleared.'); };
    $('#vOut').addEventListener('click', onOutClick);
    $('#vRecent').addEventListener('click', e => { const b = e.target.closest('[data-q]'); if (b) { $('#vText').value = b.dataset.q; run(b.dataset.q); } });
    recent();
    return d;
  }
  function recent() {
    const r = LS.get('recent', []);
    $('#vRecent').innerHTML = r.length ? `<span class="v-lbl">Recent</span>${r.map(q => `<button class="v-chip" data-q="${esc(q)}">${esc(q.length > 48 ? q.slice(0, 46) + '…' : q)}</button>`).join('')}` : '';
  }
  let last = null;
  async function run(text, live) {
    const out = $('#vOut');
    if (!live || !IX) out.innerHTML = '<p class="muted">Analysing…</p>';
    try { await loadIndex(setStatus); } catch { setStatus('Could not load your notes index (search/index.json). Check your connection.', true); out.innerHTML = ''; return; }
    const t0 = performance.now();
    const U = understand(text);
    if (!U.live.length) { out.innerHTML = '<p class="v-empty">I couldn’t find any topic words in that. Try naming the technology and the topic, e.g. “Angular route guards”.</p>'; setStatus('No topic words found.', true); return; }
    const R = rank(U);
    last = { U, R };
    if (!live) { LS.set('recent', [text, ...LS.get('recent', []).filter(x => x !== text)].slice(0, 6)); recent(); }
    setStatus(`Searched ${IX.N.toLocaleString()} sections in ${Math.round(performance.now() - t0)} ms.`);
    render(U, R);
  }
  function conf(g, top) {
    const rel = g.sc / (top || 1);
    return g.cov >= 0.8 && rel >= 0.55 ? ['high', 'Strong match'] : g.cov >= 0.5 && rel >= 0.3 ? ['mid', 'Good match'] : ['low', 'Partial match'];
  }
  function render(U, R) {
    const out = $('#vOut');
    if (!R.list.length) { out.innerHTML = analysisHtml(U, R) + '<p class="v-empty">Nothing in your notes matches this yet.</p>'; return; }
    const topSc = R.list[0].sc;
    const qa = quickAnswer(R, U);
    const best = R.list[0], bs = best.secs[0], bsrc = srcLabel(best.d), [bc, bl] = conf(best, topSc);
    const bestTxt = bestSnippet(bs.s, U, 900).text;
    let html = analysisHtml(U, R);
    if (qa.length) {
      html += `<h3 class="v-h">Quick answer from your notes</h3><ul class="v-qa">${qa.map(p => {
        const di = IX.secDoc[p.c.s];
        return `<li>${hl(p.s, U)} <button class="v-src" data-open="${p.c.s}">${esc(srcLabel(di).title)} ›</button></li>`;
      }).join('')}</ul>`;
    }
    html += `<h3 class="v-h">Best match</h3>
      <article class="v-best">
        <div class="v-meta"><span class="v-lib">${esc(bsrc.lib)}</span><span class="v-conf ${bc}">${bl}</span></div>
        <h4>${esc(bsrc.title)}</h4>
        ${IX.data.secs[bs.s][1] ? `<div class="v-sec">§ ${esc(IX.data.secs[bs.s][1])}</div>` : ''}
        <p class="v-body">${hl(bestTxt, U).replace(/\n/g, '<br>')}</p>
        <button class="btn pri" data-open="${bs.s}">Open at this section ›</button>
      </article>`;
    const more = R.list.slice(1, 9);
    if (more.length) {
      html += `<h3 class="v-h">More relevant topics</h3><div class="v-list">${more.map(g => {
        const src = srcLabel(g.d), [c, l] = conf(g, topSc);
        return `<div class="v-item">
          <div class="v-meta"><span class="v-lib">${esc(src.lib)}</span><span class="v-conf ${c}">${l}</span></div>
          <button class="v-title" data-open="${g.secs[0].s}">${esc(src.title)}</button>
          ${g.secs.map(x => `<button class="v-secbtn" data-open="${x.s}">${IX.data.secs[x.s][1] ? `<b>§ ${esc(IX.data.secs[x.s][1])}</b>` : ''}<span>${hl(bestSnippet(x.s, U, 200).text, U)}</span></button>`).join('')}
        </div>`;
      }).join('')}</div>`;
    }
    const rel = related(R, U);
    if (rel.length) html += `<h3 class="v-h">Explore related</h3><p class="v-hint">Tap to add to your question.</p><div class="v-chips">${rel.map(w => `<button class="v-chip" data-add="${esc(w)}">+ ${esc(w)}</button>`).join('')}</div>`;
    out.innerHTML = html;
  }
  function analysisHtml(U, R) {
    const areaFound = U.areas.size ? [...U.areas].map(a => AREAS[a][0]) : [...new Set((R.list || []).slice(0, 5).map(g => srcLabel(g.d).area).filter(Boolean))].slice(0, 2).map(a => AREAS[a][0]);
    const syn = new Set(); U.live.forEach(c => c.vars.forEach((v, t) => { if (v.k === 'x' || v.k === 'f') syn.add(t); }));
    const fixes = U.fixes.filter(([a, b]) => a !== b);
    return `<section class="v-an">
      <div class="v-row"><span class="v-lbl">Understood</span><span class="v-said">“${esc(U.text)}”</span></div>
      ${fixes.length ? `<div class="v-row"><span class="v-lbl">Corrected</span>${fixes.map(([a, b]) => `<span class="v-fix">${esc(a)} → <b>${esc(b)}</b></span>`).join('')}</div>` : ''}
      <div class="v-row"><span class="v-lbl">Key concepts</span>${U.concepts.map((c, i) => c.missing
        ? `<span class="v-chip off" title="Not found in your notes">${esc(c.label)}</span>`
        : `<button class="v-chip on" data-drop="${i}" title="Tap to remove">${esc(c.fixed || c.label)} ✕</button>`).join('')}</div>
      <div class="v-row"><span class="v-lbl">Looking for</span>${(U.intents.length ? U.intents.map(i => i.label) : ['Everything about it']).map(l => `<span class="v-tag">${esc(l)}</span>`).join('')}
        ${areaFound.length ? `<span class="v-lbl in">Area</span>${areaFound.map(a => `<span class="v-tag area">${esc(a)}</span>`).join('')}` : ''}</div>
      ${syn.size ? `<div class="v-row v-syn"><span class="v-lbl">Also matched</span><span>${esc([...syn].slice(0, 12).join(', '))}</span></div>` : ''}
    </section>`;
  }
  function onOutClick(e) {
    const o = e.target.closest('[data-open]');
    if (o) { open(+o.dataset.open); return; }
    const a = e.target.closest('[data-add]');
    if (a) { const t = ($('#vText').value.trim() + ' ' + a.dataset.add).trim(); $('#vText').value = t; run(t); return; }
    const d = e.target.closest('[data-drop]');
    if (d && last) {
      const c = last.U.concepts[+d.dataset.drop];
      const words = $('#vText').value.split(/\s+/);
      const drop = new Set(c.label.toLowerCase().split(' '));
      let t = words.filter(w => !drop.has(w.toLowerCase().replace(/[^\w#+.]/g, ''))).join(' ');
      if (t === $('#vText').value) t = last.U.text.split(' ').filter(w => !drop.has(w)).join(' ');
      $('#vText').value = t; if (t.trim()) run(t);
    }
  }
  function open(i) {
    const { view, id, hash } = linkFor(i, last.U);
    const d = $('#voice'); d.close();
    if (typeof window.tpOpenTopic === 'function') window.tpOpenTopic(view, id, hash);
    else location.href = `books/book.html?${view === 'notes' ? 'n=' + id.replace(/^n-/, '') : 'b=' + id}${hash}`;
  }

  /* ================= 10. Boot: mic button in the top bar ================= */
  function openPanel(autoStart, text) {
    const d = $('#voice') || build();
    if (!d.open) d.showModal();
    if (text) { $('#vText').value = text; run(text); }
    else if (!autoStart || !SR) setTimeout(() => $('#vText').focus(), 50);
    loadIndex(setStatus).then(() => { if (!recording) setStatus(SR ? 'Ready. Tap the mic and ask, or type below.' : 'Type your question below.'); }).catch(() => {});
    if (autoStart && SR && !recording) startRec();
  }
  function boot() {
    let b = $('#voiceBtn');
    if (!b) {
      b = document.createElement('button');
      b.id = 'voiceBtn'; b.className = 'icon-btn';
      const actions = $('.top-actions'); if (!actions) return;
      actions.prepend(b);
    }
    b.innerHTML = MIC; b.setAttribute('aria-label', 'Ask your notes by voice'); b.title = 'Ask your notes by voice';
    b.addEventListener('click', () => openPanel(true));
    let sb = $('#searchBtn');
    if (!sb) { sb = document.createElement('button'); sb.id = 'searchBtn'; sb.className = 'icon-btn'; b.before(sb); }
    sb.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg>';
    sb.setAttribute('aria-label', 'Search your notes and books'); sb.title = 'Search your notes and books';
    sb.addEventListener('click', () => openPanel(false));
  }
  document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', boot) : boot();
  window.tpVoice = { openPanel, search: q => openPanel(false, q), understand: t => understand(t), loadIndex, rank, _test: async q => { await loadIndex(); const U = understand(q); const R = rank(U); return { U, R, qa: quickAnswer(R, U) }; } };
})();
