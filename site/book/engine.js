'use strict';
// The Living Book engine, shared by every book in site/book/<id>/. A book page calls BOOK.setup({...})
// with its title, parts and options, chapters register with BOOK.add({...}) (BOOK.extend adds fields to
// an existing chapter), then BOOK.start(). The engine draws moving diagrams (a small message simulation),
// step-by-step flow players, option tables, decision trees, calculators, build steps, searchable
// catalogs, a live code playground and quizzes.
(function () {
  const $ = (s, el = document) => el.querySelector(s);
  let PFX = 'azb.';
  const store = {
    get(k, d) { try { const v = localStorage.getItem(PFX + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
    set(k, v) { try { localStorage.setItem(PFX + k, JSON.stringify(v)); } catch { /* private mode */ } },
  };

  function h(tag, props, ...kids) {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(props || {})) {
      if (v == null || v === false) continue;
      if (k === 'class') el.className = v;
      else if (k === 'html') el.innerHTML = v; // static, author-written book content only
      else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
      else el.setAttribute(k, v === true ? '' : v);
    }
    for (const c of kids.flat()) if (c != null && c !== false && c !== '') el.append(c.nodeType ? c : String(c));
    return el;
  }
  const NS = 'http://www.w3.org/2000/svg';
  function s(tag, attrs, ...kids) {
    const el = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs || {})) if (v != null) el.setAttribute(k, v);
    for (const c of kids) if (c != null) el.append(c.nodeType ? c : document.createTextNode(String(c)));
    return el;
  }
  const fmt = (n, d = 0) => Number(n).toLocaleString('en-IN', { maximumFractionDigits: d, minimumFractionDigits: d });

  // Book-level settings. Defaults describe the Azure book so older pages keep working.
  const CFG = {
    id: 'azure', store: 'azb.', title: 'Azure', kicker: 'The living book',
    tagline: 'How the cloud really works: moving architecture, step-by-step flows, the best options, real costs and how to build it.',
    search: 'Search the book: queue, private endpoint, KQL…', currency: true,
    parts: [
      [1, 'Foundations'], [2, 'Identity & access'], [3, 'Networking'], [4, 'Entry points & APIs'], [5, 'Compute'],
      [6, 'Integration'], [7, 'Messaging & events'], [8, 'Data & storage'], [9, 'Security'], [10, 'Observability'],
      [11, 'Reliability'], [12, 'Scale & performance'], [13, 'Cost & FinOps'], [14, 'DevOps & IaC'],
      [15, 'Governance & landing zones'], [16, 'AI on Azure'], [17, 'Case studies'], [18, 'Reference'],
    ],
    howto: [['🔁', 'Architecture', 'moves like the real thing'], ['👣', 'Flow', 'step by step'], ['⚖️', 'Options', 'compare & decide'],
      ['💰', 'Cost', 'live calculator'], ['🛠️', 'Build', 'Portal · CLI · Bicep'], ['📚', 'Catalog', 'every connector & API']],
    tabs: {},          // per-book tab label overrides, e.g. { arch: 'Live diagram', cost: 'Budget' }
    playground: null,  // { scripts: [...], preset: 'react' }
    cover: null,       // inline SVG string for the cover art
  };
  let PARTS = CFG.parts;
  const TABS = [['read', 'Read'], ['arch', 'Architecture'], ['flow', 'Flow'], ['play', 'Try it'], ['options', 'Options'],
    ['catalog', 'Catalog'], ['cost', 'Cost'], ['build', 'Build'], ['issues', 'Pitfalls'], ['quiz', 'Check']];
  const tabLabel = (k, d) => CFG.tabs[k] || d;

  const extensions = [];
  const BOOK = window.BOOK = {
    chapters: [],
    add(c) { this.chapters.push(c); },
    extend(id, fields) { extensions.push([id, fields]); },
    setup(cfg) { Object.assign(CFG, cfg); PARTS = CFG.parts; PFX = CFG.store; },
    sorted() { return this.chapters.slice().sort((a, b) => a.part - b.part || (a.order || 0) - (b.order || 0)); },
    get(id) { return this.chapters.find(c => c.id === id); },
  };
  function applyExtensions() {
    for (const [id, f] of extensions.splice(0)) {
      const c = BOOK.get(id);
      if (!c) continue;
      for (const [k, v] of Object.entries(f)) {
        if (Array.isArray(v) && Array.isArray(c[k])) c[k] = c[k].concat(v);
        else c[k] = v;
      }
    }
  }

  // ------------------------------------------------------------------ progress

  let prog;
  function loadProgress() {
    prog = {
      done: store.get('done', {}), quiz: store.get('quiz', {}), check: store.get('check', {}), seen: store.get('seen', {}),
      save() { store.set('done', this.done); store.set('quiz', this.quiz); store.set('check', this.check); store.set('seen', this.seen); },
    };
  }
  const pct = () => { const n = BOOK.chapters.length; return n ? Math.round(100 * Object.keys(prog.done).filter(k => BOOK.get(k)).length / n) : 0; };

  // ------------------------------------------------------------------ cleanup of live widgets

  let alive = [];
  const keep = fn => alive.push(fn);
  function teardown() { alive.forEach(fn => { try { fn(); } catch { /* ignore */ } }); alive = []; }

  // ------------------------------------------------------------------ sheet (bottom drawer)

  function sheet(title, body) {
    const d = $('#sheet');
    $('#sheetTitle').textContent = title;
    const b = $('#sheetBody');
    b.replaceChildren(...[].concat(body));
    d.showModal();
  }

  // ================================================================== DIAGRAM

  let uid = 0;
  function nodeBox(n) { return Object.assign({ w: 100, h: 44, kind: 'proc' }, n); }
  function clip(n, tx, ty) {
    const dx = tx - n.x, dy = ty - n.y;
    if (!dx && !dy) return [n.x, n.y];
    const t = Math.min(dx ? (n.w / 2 + 2) / Math.abs(dx) : Infinity, dy ? (n.h / 2 + 2) / Math.abs(dy) : Infinity);
    return [+(n.x + dx * t).toFixed(1), +(n.y + dy * t).toFixed(1)];
  }
  function linkD(N, l) {
    const a = N[l.from], b = N[l.to];
    if (l.via && l.via.length) {
      const v = l.via, pts = [clip(a, v[0][0], v[0][1]), ...v, clip(b, v[v.length - 1][0], v[v.length - 1][1])];
      return 'M' + pts.map(p => p.join(' ')).join(' L');
    }
    if (l.bend) {
      const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy) || 1;
      const cx = (a.x + b.x) / 2 - dy / len * l.bend, cy = (a.y + b.y) / 2 + dx / len * l.bend;
      const p1 = clip(a, cx, cy), p2 = clip(b, cx, cy);
      return `M${p1[0]} ${p1[1]} Q${cx.toFixed(1)} ${cy.toFixed(1)} ${p2[0]} ${p2[1]}`;
    }
    const p1 = clip(a, b.x, b.y), p2 = clip(b, a.x, a.y);
    return `M${p1[0]} ${p1[1]} L${p2[0]} ${p2[1]}`;
  }

  function drawDiagram(spec, onNode) {
    const id = ++uid;
    const [W, H] = spec.vb || [360, 560];
    const N = {}; for (const n of spec.nodes) N[n.id] = nodeBox(n);
    const svg = s('svg', { viewBox: `0 0 ${W} ${H}`, class: 'dg', role: 'img', 'aria-label': spec.title || 'Architecture diagram' });
    const defs = s('defs');
    defs.append(
      s('marker', { id: `ar${id}`, viewBox: '0 0 10 10', refX: '9', refY: '5', markerWidth: '6', markerHeight: '6', orient: 'auto-start-reverse' },
        s('path', { d: 'M0 0 L10 5 L0 10 z', class: 'arrow' })),
      s('marker', { id: `af${id}`, viewBox: '0 0 10 10', refX: '9', refY: '5', markerWidth: '6', markerHeight: '6', orient: 'auto-start-reverse' },
        s('path', { d: 'M0 0 L10 5 L0 10 z', class: 'arrow-fail' })));
    svg.append(defs);
    const gz = s('g', { class: 'zones' }), gl = s('g', { class: 'links' }), gt = s('g', { class: 'ltexts' }),
      gn = s('g', { class: 'nodes' }), gp = s('g', { class: 'parts' }), gfx = s('g', { class: 'fx' });
    svg.append(gz, gl, gt, gn, gp, gfx);

    for (const z of spec.zones || []) {
      gz.append(s('rect', { x: z.x, y: z.y, width: z.w, height: z.h, rx: 14, class: `zone z-${z.tone || 'net'}` }),
        s('text', { x: z.x + 10, y: z.y + 15, class: 'ztext' }, z.label));
    }
    const L = {};
    for (const l of spec.links) {
      const key = `${l.from}>${l.to}` + (l.fail ? '!' : '');
      const el = s('path', {
        d: linkD(N, l), class: 'lk' + (l.fail ? ' lk-fail' : '') + (l.dash ? ' lk-dash' : ''),
        'marker-end': `url(#${l.fail ? 'af' : 'ar'}${id})`,
      });
      gl.append(el);
      L[key] = { el, l, len: 0 };
    }
    const G = {};
    for (const n of Object.values(N)) {
      const g = s('g', { class: `nd k-${n.kind}`, transform: `translate(${n.x - n.w / 2} ${n.y - n.h / 2})`, tabindex: '0' });
      g.append(s('rect', { width: n.w, height: n.h, rx: 10, class: 'nbox' }));
      g.append(s('text', { x: 15, y: n.h / 2 + 5, class: 'nicon', 'text-anchor': 'middle' }, n.icon || '◻'));
      const tx = 28;
      if (n.sub) {
        g.append(s('text', { x: tx, y: n.h / 2 - 2, class: 'nlabel' }, n.label));
        g.append(s('text', { x: tx, y: n.h / 2 + 10, class: 'nsub' }, n.sub));
      } else g.append(s('text', { x: tx, y: n.h / 2 + 4, class: 'nlabel' }, n.label));
      let gauge = null;
      if (n.queue) {
        g.append(s('rect', { x: 8, y: n.h - 6, width: n.w - 16, height: 3, rx: 1.5, class: 'gbg' }));
        gauge = s('rect', { x: 8, y: n.h - 6, width: 0, height: 3, rx: 1.5, class: 'gfill' });
        g.append(gauge);
      }
      const badge = s('g', { class: 'badge', transform: `translate(${n.w - 4} 2)`, style: 'display:none' });
      const bt = s('text', { x: 0, y: 3.5, 'text-anchor': 'middle' }, '0');
      badge.append(s('rect', { x: -12, y: -7, width: 24, height: 14, rx: 7 }), bt);
      g.append(badge);
      if (onNode) {
        g.addEventListener('click', () => onNode(n));
        g.addEventListener('keydown', e => { if (e.key === 'Enter') onNode(n); });
      }
      gn.append(g);
      G[n.id] = { g, gauge, badge, bt, n };
    }
    const D = { svg, N, L, G, gp, gfx, gt, measured: false };
    D.measure = () => {
      if (D.measured) return;
      for (const [key, o] of Object.entries(L)) {
        o.len = o.el.getTotalLength();
        if (o.l.label) {
          const p = o.el.getPointAtLength(o.len * (o.l.at || 0.5));
          const t = s('text', { x: p.x, y: p.y + 3, class: 'ltext' + (o.l.fail ? ' lt-fail' : ''), 'text-anchor': 'middle' }, o.l.label);
          gt.append(t);
          try {
            const b = t.getBBox();
            gt.insertBefore(s('rect', { x: b.x - 3, y: b.y - 1, width: b.width + 6, height: b.height + 2, rx: 4, class: 'ltbg' }), t);
          } catch { /* not rendered yet */ }
        }
        o.key = key;
      }
      D.measured = true;
    };
    D.link = (a, b) => {
      for (const k of [`${a}>${b}`, `${a}>${b}!`]) if (L[k]) return { o: L[k], rev: false };
      for (const k of [`${b}>${a}`, `${b}>${a}!`]) if (L[k]) return { o: L[k], rev: true };
      return null;
    };
    return D;
  }

  function nodeInfo(n) {
    const i = n.info || {};
    const body = [];
    if (typeof i === 'string') body.push(h('p', { html: i }));
    else {
      if (i.what) body.push(h('p', { class: 'lead', html: i.what }));
      if (i.how && i.how.length) body.push(h('h4', null, 'How it is set up'), h('ul', null, i.how.map(x => h('li', { html: x }))));
      if (i.cost) body.push(h('h4', null, 'Cost'), h('p', { html: i.cost }));
      if (i.breaks && i.breaks.length) body.push(h('h4', null, 'What usually breaks'), h('ul', { class: 'bad-list' }, i.breaks.map(x => h('li', { html: x }))));
      if (i.see) body.push(h('p', null, h('a', { class: 'btn-link', href: `#/c/${i.see}/read`, onclick: () => $('#sheet').close() }, 'Open chapter ›')));
    }
    if (!body.length) body.push(h('p', { class: 'muted' }, n.sub || ''));
    sheet(`${n.icon || ''} ${n.label}`, body);
  }

  // ================================================================== SIMULATION

  class Sim {
    constructor(D, spec) {
      this.D = D; this.spec = spec;
      this.load = 1; this.speed = 1; this.sc = {}; this.t = 0;
      this.parts = []; this.timers = []; this.pid = 0;
      this.stats = { sent: 0, done: 0, retry: 0, failed: 0 };
      this.st = {}; this.out = {}; this.inn = {}; this.inflight = {};
      for (const n of spec.nodes) { this.st[n.id] = { wait: [], busy: 0, acc: 0, tok: 0, flash: 0 }; this.inflight[n.id] = 0; }
      for (const l of spec.links) { (this.out[l.from] = this.out[l.from] || []).push(l); (this.inn[l.to] = this.inn[l.to] || []).push(l); }
    }
    N(id) { return this.D.N[id]; }
    setScenario(sc) {
      this.sc = sc || {};
      for (const [id, o] of Object.entries(this.D.G)) {
        o.g.classList.toggle('down', this.down(id));
        o.g.classList.toggle('slow', !!(this.sc.slow || {})[id]);
      }
      if (sc && sc.load) this.load = sc.load;
    }
    down(id) { return (this.sc.down || []).includes(id); }
    cap(id) { const n = this.N(id); let c = n.cap || (n.queue ? 30 : 4); const f = (this.sc.slow || {})[id]; return f ? c * f : c; }
    conc(id) { const n = this.N(id); return n.queue ? Infinity : (n.conc || 2); }
    goodOut(id) { return (this.out[id] || []).filter(l => !l.fail); }
    failOut(id) { return (this.out[id] || []).find(l => l.fail); }
    later(dt, fn) { this.timers.push({ t: this.t + dt, fn }); }

    spawn(src) {
      if (this.parts.length > 320) { this.capped = true; return; }
      const p = { id: ++this.pid, el: s('circle', { r: 3.4, class: 'pt' }), trail: [], tries: {}, deliv: {}, hold: null };
      this.D.gp.append(p.el);
      p.el.style.display = 'none';
      this.parts.push(p);
      this.stats.sent++;
      this.forward(p, src);
    }
    kill(p) { this.release(p); p.el.remove(); this.parts = this.parts.filter(x => x !== p); }
    travel(p, link, rev, then) {
      const o = this.D.L[`${link.from}>${link.to}` + (link.fail ? '!' : '')];
      p.path = o; p.dir = rev ? -1 : 1; p.pos = rev ? o.len : 0; p.then = then; p.moving = true;
      p.el.style.display = '';
    }
    forward(p, from) {
      const outs = this.goodOut(from);
      if (!outs.length) return this.finish(p, from);
      let pick;
      const n = this.N(from);
      if (n.fanout && outs.length > 1) {
        for (const l of outs.slice(1)) {
          const c = { id: ++this.pid, el: s('circle', { r: 3.4, class: 'pt' }), trail: p.trail.slice(), tries: {}, deliv: {}, hold: null };
          this.D.gp.append(c.el); this.parts.push(c);
          this.send(c, from, l);
        }
        pick = outs[0];
      } else if (outs.length > 1) {
        const tot = outs.reduce((a, l) => a + (l.w ?? 1), 0);
        let r = Math.random() * tot;
        pick = outs.find(l => (r -= (l.w ?? 1)) < 0) || outs[0];
      } else pick = outs[0];
      this.send(p, from, pick);
    }
    // Synchronous calls: the caller keeps its slot busy until the whole sync chain answers.
    send(p, from, l) {
      p.trail.push(from);
      if (this.N(from).queue) p.el.classList.remove('pt-retry');
      if (l.sync && !this.N(from).queue && this.N(from).kind !== 'source') { this.st[from].busy++; (p.holds = p.holds || []).push(from); }
      else this.release(p);
      this.inflight[l.to]++;
      this.travel(p, l, false, () => { this.inflight[l.to]--; this.arrive(p, l.to, l); });
    }
    free(id) { this.st[id].busy = Math.max(0, this.st[id].busy - 1); }
    release(p, upTo) {
      const hs = p.holds || [];
      while (hs.length) {
        const id = hs.pop();
        this.free(id);
        if (id === upTo) break;
      }
    }
    arrive(p, id, via) {
      const n = this.N(id), st = this.st[id];
      const throttled = !n.queue && n.maxWait != null && st.wait.length >= n.maxWait;
      if (this.down(id) || throttled) { st.flash = 0.5; this.bounce(p, via); return; }
      p.el.style.display = 'none'; p.moving = false;
      st.wait.push(p);
    }
    bounce(p, via) {
      p.el.classList.add('pt-retry');
      this.travel(p, via, true, () => this.failAt(p, via.from, via));
    }
    // A call from S over `via` failed. Decide what S does: retry, use its failure link,
    // hand the message back to the queue it came from, or pass the failure further upstream.
    failAt(p, S, via) {
      {
        if ((p.holds || []).includes(S)) this.release(p, S);
        const sn = this.N(S);
        p.tries[S] = (p.tries[S] || 0) + 1;
        if (sn.retries && p.tries[S] <= sn.retries) {
          this.stats.retry++;
          p.el.style.display = 'none'; p.moving = false;
          this.later(sn.retryDelay || 0.8, () => this.send(p, S, via));
          return;
        }
        const fl = this.failOut(S);
        if (fl) { this.release(p); p.el.classList.add('pt-fail'); this.travel(p, fl, false, () => this.arriveFail(p, fl.to)); return; }
        const back = (this.inn[S] || []).find(l => this.N(l.from).queue && p.trail.includes(l.from));
        if (back) {
          const Q = back.from, qn = this.N(Q);
          this.release(p);
          this.travel(p, back, true, () => {
            p.deliv[Q] = (p.deliv[Q] || 0) + 1;
            if (p.deliv[Q] >= (qn.maxDelivery || 10)) {
              const dl = this.failOut(Q);
              if (dl) { p.el.classList.add('pt-fail'); this.travel(p, dl, false, () => this.arriveFail(p, dl.to)); return; }
              return this.die(p, Q);
            }
            this.stats.retry++;
            p.el.style.display = 'none'; p.moving = false;
            this.later(qn.lock || 1, () => this.st[Q].wait.push(p));
          });
          return;
        }
        const up = (this.inn[S] || []).find(l => !l.fail && p.trail.includes(l.from) && this.N(l.from).kind !== 'source');
        if (up) { this.travel(p, up, true, () => this.failAt(p, up.from, up)); return; }
        this.die(p, S);
      }
    }
    arriveFail(p, id) {
      this.release(p);
      if (this.down(id)) return this.die(p, id);   // the fallback itself is down
      p.el.style.display = 'none'; p.moving = false;
      this.st[id].wait.push(p);
    }
    finish(p, id) {
      if (this.N(id).kind === 'dlq') { this.release(p); this.st[id].wait.push(p); return; }
      this.stats.done++;
      const st = this.st[id]; st.count = (st.count || 0) + 1;
      this.kill(p);
    }
    die(p, at) {
      this.stats.failed++;
      const n = this.N(at);
      const x = s('text', { x: n.x + n.w / 2 - 6, y: n.y - n.h / 2 + 2, class: 'xmark' }, '✕');
      this.D.gfx.append(x);
      setTimeout(() => x.remove(), 900);
      this.kill(p);
    }
    tick(dt) {
      dt *= this.speed;
      this.t += dt;
      // timers
      if (this.timers.length) {
        const due = this.timers.filter(x => x.t <= this.t);
        if (due.length) { this.timers = this.timers.filter(x => x.t > this.t); due.forEach(x => x.fn()); }
      }
      // sources
      for (const n of this.spec.nodes) {
        if (!n.rate || this.down(n.id)) continue;
        const st = this.st[n.id];
        st.acc += n.rate * this.load * dt * (0.6 + Math.random() * 0.8);
        while (st.acc >= 1) { st.acc -= 1; this.spawn(n.id); }
      }
      // nodes
      for (const n of this.spec.nodes) {
        const st = this.st[n.id];
        if (!st.wait.length) continue;
        if (n.queue) {
          const outs = this.goodOut(n.id);
          if (!outs.length) continue; // DLQ / parking queue: keeps messages
          st.tok = Math.min(st.tok + this.cap(n.id) * dt, 3);
          while (st.wait.length && st.tok >= 1) {
            const fan = n.fanout;
            const tgt = outs[0].to, tn = this.N(tgt);
            if (!fan && !tn.queue) {
              if (this.down(tgt)) break; // consumer is down: it pulls nothing, backlog grows
              const ts = this.st[tgt];
              if (ts.busy + ts.wait.length + this.inflight[tgt] >= this.conc(tgt)) break;
            }
            st.tok -= 1;
            this.forward(st.wait.shift(), n.id);
          }
        } else if (this.N(n.id).kind === 'dlq') {
          continue;
        } else {
          const conc = this.conc(n.id), svc = conc / this.cap(n.id);
          while (st.wait.length && st.busy < conc) {
            const p = st.wait.shift();
            st.busy++;
            this.later(svc * (0.7 + Math.random() * 0.6), () => { st.busy--; this.forward(p, n.id); });
          }
        }
      }
      // particles
      const px = 150 * dt;
      for (const p of this.parts.slice()) {
        if (!p.moving) continue;
        p.pos += p.dir * px;
        const end = p.dir > 0 ? p.pos >= p.path.len : p.pos <= 0;
        if (end) { p.moving = false; const fn = p.then; p.then = null; fn && fn(); continue; }
        const pt = p.path.el.getPointAtLength(p.pos);
        p.el.setAttribute('cx', pt.x.toFixed(1)); p.el.setAttribute('cy', pt.y.toFixed(1));
      }
      this.paint(dt);
    }
    paint(dt) {
      for (const [id, o] of Object.entries(this.D.G)) {
        const st = this.st[id], n = o.n;
        const w = st.wait.length;
        if (o.gauge) o.gauge.setAttribute('width', ((n.w - 16) * Math.min(1, w / (n.qmax || 40))).toFixed(1));
        const show = w > 0;
        o.badge.style.display = show ? '' : 'none';
        if (show) o.bt.textContent = w > 999 ? '999+' : w;
        o.badge.classList.toggle('b-bad', n.kind === 'dlq' || (n.qmax && w >= n.qmax));
        o.g.classList.toggle('busy', st.busy > 0);
        if (st.flash > 0) { st.flash -= dt; o.g.classList.add('flash'); } else o.g.classList.remove('flash');
      }
    }
    totals() {
      let waiting = 0, dlq = 0;
      for (const n of this.spec.nodes) {
        const w = this.st[n.id].wait.length;
        if (n.kind === 'dlq') dlq += w; else if (n.queue) waiting += w;
      }
      return Object.assign({ waiting, dlq }, this.stats);
    }
  }

  function loop(step) {
    let last = performance.now(), raf = 0, on = true, vis = true;
    const f = now => {
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      if (on && vis && document.visibilityState === 'visible') step(dt);
      raf = requestAnimationFrame(f);
    };
    raf = requestAnimationFrame(f);
    return { stop() { cancelAnimationFrame(raf); }, set on(v) { on = v; }, get on() { return on; }, set vis(v) { vis = v; } };
  }

  function simWidget(dg) {
    const wrap = h('div', { class: 'sim' });
    let D, sim, lp, io;
    const scen = [{ id: 'normal', label: 'Normal day', desc: dg.normal || 'Normal traffic. Watch messages move through each component.' }].concat(dg.scenarios || []);
    let cur = scen[0];
    const stats = h('div', { class: 'stats' });
    const desc = h('p', { class: 'scn-desc' });
    const playBtn = h('button', { class: 'ctl', 'aria-label': 'Pause' }, '❚❚');
    const spBtn = h('button', { class: 'ctl' }, '1×');
    const resetBtn = h('button', { class: 'ctl', 'aria-label': 'Reset' }, '↺');
    const loadIn = h('input', { type: 'range', min: '1', max: '10', step: '1', value: '1', 'aria-label': 'Load' });
    const loadOut = h('b', null, '1×');
    const chips = h('div', { class: 'chips' });
    const host = h('div', { class: 'dgwrap' });

    function build() {
      if (lp) lp.stop();
      if (io) io.disconnect();
      D = drawDiagram(dg, nodeInfo);
      host.replaceChildren(D.svg);
      D.measure();
      sim = new Sim(D, dg);
      sim.setScenario(cur);
      sim.load = Number(loadIn.value) * (cur.load || 1);
      let acc = 0;
      lp = loop(dt => {
        sim.tick(dt);
        acc += dt;
        if (acc > 0.25) { acc = 0; paintStats(); }
      });
      io = new IntersectionObserver(e => { lp.vis = e[0].isIntersecting; }, { threshold: 0.05 });
      io.observe(host);
    }
    function paintStats() {
      const t = sim.totals();
      const cell = (k, v, cls) => h('div', { class: 'stat ' + (cls || '') }, h('b', null, fmt(v)), h('span', null, k));
      const L = Object.assign({ sent: 'sent', done: 'delivered', waiting: 'waiting', retry: 'retries', dlq: 'dead-letter', failed: 'lost' }, CFG.labels, dg.labels);
      stats.replaceChildren(
        cell(L.sent, t.sent), cell(L.done, t.done, 'good'), cell(L.waiting, t.waiting, t.waiting > 30 ? 'warn' : ''),
        cell(L.retry, t.retry, t.retry ? 'warn' : ''), cell(L.dlq, t.dlq, t.dlq ? 'bad' : ''), cell(L.failed, t.failed, t.failed ? 'bad' : ''));
    }
    function pick(sc) {
      cur = sc;
      chips.querySelectorAll('.chip').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.id === sc.id)));
      desc.innerHTML = sc.desc || '';
      if (sim) { sim.setScenario(sc); sim.load = Number(loadIn.value) * (sc.load || 1); }
    }
    for (const sc of scen) chips.append(h('button', { class: 'chip' + (sc.id === 'normal' ? '' : ' chip-warn'), 'data-id': sc.id, onclick: () => pick(sc) }, sc.label));
    playBtn.addEventListener('click', () => { lp.on = !lp.on; playBtn.textContent = lp.on ? '❚❚' : '▶'; playBtn.setAttribute('aria-label', lp.on ? 'Pause' : 'Play'); });
    const speeds = [1, 2, 0.5];
    spBtn.addEventListener('click', () => { const i = (speeds.indexOf(sim.speed) + 1) % speeds.length; sim.speed = speeds[i]; spBtn.textContent = `${speeds[i]}×`; });
    resetBtn.addEventListener('click', () => { build(); paintStats(); });
    loadIn.addEventListener('input', () => { loadOut.textContent = `${loadIn.value}×`; sim.load = Number(loadIn.value) * (cur.load || 1); });

    wrap.append(
      h('div', { class: 'simbar' }, playBtn, spBtn, resetBtn, h('label', { class: 'load' }, 'Load ', loadIn, loadOut)),
      chips, desc, host, stats,
      h('p', { class: 'hint' }, 'Tap any box to see what it is, how it is set up, what it costs and what breaks.'));
    requestAnimationFrame(() => { build(); pick(cur); paintStats(); });
    keep(() => { lp && lp.stop(); io && io.disconnect(); });
    return wrap;
  }

  // ================================================================== FLOW PLAYER

  function flowPlayer(flow, dg) {
    const wrap = h('div', { class: 'player' });
    const host = h('div', { class: 'dgwrap' });
    const card = h('div', { class: 'stepcard' });
    const dots = h('div', { class: 'dots' });
    const prev = h('button', { class: 'ctl', 'aria-label': 'Previous step' }, '◀');
    const play = h('button', { class: 'ctl wide' }, '▶ Auto');
    const next = h('button', { class: 'ctl', 'aria-label': 'Next step' }, '▶');
    let D, idx = 0, auto = false, autoT = 0, tok = null, seq = [], si = 0, pos = 0, pause = 0;
    const steps = flow.steps;

    function show(i) {
      idx = (i + steps.length) % steps.length;
      const st = steps[idx];
      const nodes = new Set(st.nodes || []);
      seq = [];
      for (const k of st.links || []) {
        const [a, b] = k.split('>');
        const r = D.link(a, b);
        if (r) { seq.push(r); nodes.add(a); nodes.add(b); }
      }
      D.svg.classList.add('focus');
      for (const [id, o] of Object.entries(D.G)) o.g.classList.toggle('hi', nodes.has(id));
      for (const o of Object.values(D.L)) o.el.classList.toggle('hi', seq.some(r => r.o === o));
      si = 0; pos = 0; pause = 0;
      tok.style.display = seq.length ? '' : 'none';
      card.replaceChildren(
        h('div', { class: 'stepno' }, `Step ${idx + 1} of ${steps.length}`),
        h('h3', null, st.t),
        h('div', { html: st.d || '' }),
        st.tip ? h('p', { class: 'tip', html: '💡 ' + st.tip }) : null,
        st.warn ? h('p', { class: 'warnp', html: '⚠ ' + st.warn }) : null);
      dots.querySelectorAll('button').forEach((b, j) => b.setAttribute('aria-current', String(j === idx)));
      autoT = 0;
    }
    function step(dt) {
      if (auto) { autoT += dt; if (autoT > 5.5) show(idx + 1); }
      if (!seq.length) return;
      if (pause > 0) { pause -= dt; return; }
      const r = seq[si];
      pos += 120 * dt;
      if (pos >= r.o.len) { pos = 0; si++; if (si >= seq.length) { si = 0; pause = 0.7; } return; }
      const pt = r.o.el.getPointAtLength(r.rev ? r.o.len - pos : pos);
      tok.setAttribute('cx', pt.x.toFixed(1)); tok.setAttribute('cy', pt.y.toFixed(1));
    }
    steps.forEach((_, j) => dots.append(h('button', { 'aria-label': `Step ${j + 1}`, onclick: () => show(j) })));
    prev.addEventListener('click', () => show(idx - 1));
    next.addEventListener('click', () => show(idx + 1));
    play.addEventListener('click', () => { auto = !auto; play.textContent = auto ? '❚❚ Pause' : '▶ Auto'; autoT = 0; });
    wrap.append(host, h('div', { class: 'simbar center' }, prev, play, next), dots, card);
    requestAnimationFrame(() => {
      D = drawDiagram(dg, nodeInfo);
      host.replaceChildren(D.svg);
      D.measure();
      tok = s('circle', { r: 5, class: 'tok' });
      D.gp.append(tok);
      show(0);
      const lp = loop(step);
      keep(() => lp.stop());
    });
    return wrap;
  }

  // ================================================================== TABS

  function tabRead(c) {
    const out = [];
    if (c.summary) out.push(h('p', { class: 'lead', html: c.summary }));
    if (c.analogy) out.push(h('div', { class: 'analogy' }, h('b', null, 'In plain words'), h('p', { html: c.analogy })));
    if (c.points && c.points.length) out.push(h('div', { class: 'card' }, h('h3', null, 'Key ideas'), h('ul', { class: 'points' }, c.points.map(p => h('li', { html: p })))));
    for (const sec of c.read || []) out.push(h('section', { class: 'rsec' }, h('h3', null, sec.h), h('div', { html: sec.p })));
    if (c.terms && c.terms.length) {
      out.push(h('h3', null, 'Terms in this chapter'),
        h('div', { class: 'terms' }, c.terms.map(([t, d]) => h('details', { class: 'term' }, h('summary', null, t), h('p', { html: d })))));
    }
    if (c.arch) out.push(h('a', { class: 'cta', href: `#/c/${c.id}/arch` }, `See it move → ${tabLabel('arch', 'Architecture')}`));
    const rel = (c.related || []).map(id => BOOK.get(id)).filter(Boolean);
    if (rel.length) {
      out.push(h('h3', null, 'Go deeper'), h('div', { class: 'cgrid' }, rel.map(r => h('a', { class: 'ccard', href: `#/c/${r.id}/${r.catalog ? 'catalog' : 'read'}` },
        h('span', { class: 'cicon' }, r.icon || '📘'), h('div', null, h('b', null, r.title), h('small', null, r.tagline || ''))))));
    }
    if (c.links && c.links.length) out.push(h('h3', null, 'Official docs'), h('ul', { class: 'refs' }, c.links.map(([t, u]) => h('li', null, h('a', { href: u, target: '_blank', rel: 'noopener' }, t)))));
    return out;
  }

  // ------------------------------------------------------------------ catalog: searchable reference list
  // catalog: { intro, fields: [['key','Label'], ...], groupBy: 'cat', filters: ['cat','type'], items: [{ name, ... }] }
  function tabCatalog(c) {
    const k = c.catalog;
    const fields = k.fields || [['purpose', 'What it is for']];
    const filters = k.filters || [];
    const sel = {};
    const q = h('input', { type: 'search', class: 'search', placeholder: `Search ${k.items.length} items: name, purpose, keyword…` });
    const count = h('p', { class: 'muted' });
    const list = h('div', { class: 'catlist' });
    const fbar = h('div');
    for (const f of filters) {
      const vals = [...new Set(k.items.map(i => i[f]).filter(Boolean))].sort();
      sel[f] = '';
      const row = h('div', { class: 'chips' }, h('button', { class: 'chip', 'aria-pressed': 'true', 'data-v': '', onclick: e => pickF(f, '', e) }, 'All'),
        vals.map(v => h('button', { class: 'chip', 'aria-pressed': 'false', 'data-v': v, onclick: e => pickF(f, v, e) }, v)));
      fbar.append(h('div', { class: 'fltlabel' }, (k.filterLabels || {})[f] || f), row);
    }
    function pickF(f, v, e) {
      sel[f] = v;
      e.target.parentNode.querySelectorAll('.chip').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.v === v)));
      run();
    }
    const text = i => [i.name, ...Object.values(i).map(v => (Array.isArray(v) ? v.join(' ') : typeof v === 'string' ? v : ''))].join(' ').toLowerCase();
    function card(i) {
      const tags = filters.map(f => i[f]).filter(Boolean);
      return h('details', { class: 'catitem' },
        h('summary', null, h('div', null, h('b', { html: i.name }), i.short || i.purpose ? h('small', { html: i.short || i.purpose }) : null),
          h('span', { class: 'cattags' }, tags.map(t => h('span', { class: 'ctag' }, t)))),
        h('dl', null, fields.filter(([fk]) => i[fk] && !(fk === 'purpose' && !i.short)).map(([fk, fl]) => [
          h('dt', null, fl),
          h('dd', Array.isArray(i[fk]) ? null : { html: String(i[fk]) }, Array.isArray(i[fk]) ? h('ul', null, i[fk].map(x => h('li', { html: x }))) : null)])),
        i.code ? codeBlock(i.code) : null,
        i.see ? h('a', { class: 'btn-link', href: `#/c/${i.see}/read` }, 'Open chapter ›') : null,
        i.link ? h('a', { class: 'btn-link', href: i.link, target: '_blank', rel: 'noopener' }, ' Official docs ›') : null);
    }
    function run() {
      const t = q.value.trim().toLowerCase();
      const hits = k.items.filter(i => filters.every(f => !sel[f] || i[f] === sel[f]) && (!t || text(i).includes(t)));
      count.textContent = `${hits.length} of ${k.items.length}`;
      const groups = new Map();
      for (const i of hits) { const g = k.groupBy ? i[k.groupBy] || 'Other' : ''; if (!groups.has(g)) groups.set(g, []); groups.get(g).push(i); }
      list.replaceChildren(...[...groups].flatMap(([g, items]) => [g ? h('h3', { class: 'catgroup' }, `${g} · ${items.length}`) : null, ...items.map(card)]).filter(Boolean));
    }
    q.addEventListener('input', run);
    run();
    return [k.intro ? h('p', { class: 'lead', html: k.intro }) : null, q, fbar, count, list, k.note ? h('p', { class: 'disclaimer', html: k.note }) : null];
  }

  // ------------------------------------------------------------------ playground: edit and run code live
  // playground: [{ title, desc, code }]. The book config gives the runtime scripts (e.g. React + Babel).
  function tabPlay(c) {
    const P = CFG.playground || {};
    return diagramPicker(c.playground, ex => {
      const ta = h('textarea', { class: 'editor', spellcheck: 'false', autocapitalize: 'off', autocomplete: 'off' });
      ta.value = ex.code;
      const out = h('iframe', { class: 'preview', sandbox: 'allow-scripts', title: 'Preview' });
      const con = h('pre', { class: 'console' });
      const runBtn = h('button', { class: 'cta small' }, '▶ Run');
      const resetBtn = h('button', { class: 'ctl' }, 'Reset');
      const abs = u => new URL(u, location.href).href;
      let pending = null;
      function run() {
        con.textContent = '';
        if (P.mode === 'esm') return runEsm();
        const code = ta.value.replace(/<\/script/gi, '<\\/script');
        const boot = P.boot || '';
        out.srcdoc = `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<style>body{font:15px/1.5 system-ui,sans-serif;margin:12px;color:#111}button{font:inherit;padding:6px 12px;border-radius:8px;border:1px solid #ccc;background:#f4f6fa;margin:2px}input,select,textarea{font:inherit;padding:6px 8px;border-radius:8px;border:1px solid #ccc}</style>
<script>(function(){var send=function(k,a){try{parent.postMessage({pg:1,k:k,m:Array.prototype.map.call(a,function(x){try{return typeof x==='object'?JSON.stringify(x):String(x)}catch(e){return String(x)}}).join(' ')},'*')}catch(e){}};
['log','info','warn','error'].forEach(function(k){var o=console[k];console[k]=function(){send(k,arguments);o.apply(console,arguments)}});
window.onerror=function(m,s,l){send('error',[m+(l?' (line '+l+')':'')])};window.addEventListener('unhandledrejection',function(e){send('error',['Unhandled promise rejection: '+(e.reason&&e.reason.message||e.reason)])});})();<\/script>
${(P.scripts || []).map(u => `<script src="${abs(u)}"><\/script>`).join('\n')}
</head><body><div id="root"></div>
<script type="${P.type || 'text/babel'}" data-presets="${P.presets || 'react'}">
${code}
${boot}
<\/script></body></html>`;
      }
      // ES-module runtimes (Angular): the page transpiles the code with Babel, then hands the runtime files
      // (fetched same-origin, so the service worker caches them for offline use) to the sandboxed frame,
      // which turns them into blob: URLs behind an import map and runs the code as a module.
      function runEsm() {
        con.append(h('div', { class: 'cl-info' }, 'Loading runtime…'));
        esmRuntime(P).then(rt => {
          let js;
          try { js = Babel.transform((P.prelude || '') + ta.value, P.babel).code; }
          catch (err) { con.replaceChildren(h('div', { class: 'cl-error' }, 'error: ' + String(err.message || err).replace(/^\/?app\.ts: /, ''))); out.srcdoc = ''; return; }
          con.textContent = '';
          pending = { pgrun: 1, files: rt.files, classic: rt.classic, map: rt.map, code: js + '\n' + (P.boot || '') };
          out.srcdoc = esmFrame(P);
        }).catch(err => con.replaceChildren(h('div', { class: 'cl-error' }, 'Could not load the runtime (open this once while online): ' + (err.message || err))));
      }
      const onMsg = e => {
        if (e.source !== out.contentWindow || !e.data) return;
        if (e.data.pgready && pending) { out.contentWindow.postMessage(pending, '*'); return; }
        if (!e.data.pg) return;
        if (/in-browser Babel transformer/.test(e.data.m)) return;
        con.append(h('div', { class: 'cl-' + e.data.k }, (e.data.k === 'log' ? '' : e.data.k + ': ') + e.data.m));
      };
      window.addEventListener('message', onMsg);
      keep(() => window.removeEventListener('message', onMsg));
      runBtn.addEventListener('click', run);
      resetBtn.addEventListener('click', () => { ta.value = ex.code; run(); });
      ta.addEventListener('keydown', e => {
        if (e.key === 'Tab') { e.preventDefault(); const p = ta.selectionStart; ta.setRangeText('  ', p, ta.selectionEnd, 'end'); }
        if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') run();
      });
      requestAnimationFrame(run);
      return [h('h3', null, ex.title), ex.desc ? h('p', { class: 'muted', html: ex.desc }) : null,
        h('div', { class: 'playwrap' }, h('div', { class: 'edwrap' }, ta), h('div', { class: 'row' }, runBtn, resetBtn, h('span', { class: 'muted' }, 'Edit the code, then Run (Ctrl+Enter).')),
          h('div', { class: 'prevlabel' }, 'Result'), out, h('div', { class: 'prevlabel' }, 'Console'), con),
        ex.try ? h('div', { class: 'card' }, h('h3', null, 'Try this'), h('ul', { class: 'points' }, ex.try.map(t => h('li', { html: t })))) : null];
    });
  }

  // The sandboxed frame for ES-module runtimes. It reports console output with postMessage and waits for
  // { pgrun, files, classic, map, code } from the page.
  function esmFrame(P) {
    return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<style>body{font:15px/1.5 system-ui,sans-serif;margin:12px;color:#111}button{font:inherit;padding:6px 12px;border-radius:8px;border:1px solid #ccc;background:#f4f6fa;margin:2px}input,select,textarea{font:inherit;padding:6px 8px;border-radius:8px;border:1px solid #ccc}${P.css || ''}</style>
<script>(function(){var send=function(k,a){try{parent.postMessage({pg:1,k:k,m:Array.prototype.map.call(a,function(x){try{return x instanceof Error?(x.message||String(x)):typeof x==='object'?JSON.stringify(x):String(x)}catch(e){return String(x)}}).join(' ')},'*')}catch(e){}};
['log','info','warn','error'].forEach(function(k){var o=console[k];console[k]=function(){send(k,arguments);o.apply(console,arguments)}});
window.onerror=function(m,s,l){send('error',[m])};window.addEventListener('unhandledrejection',function(e){send('error',[(e.reason&&e.reason.message)||e.reason])});
addEventListener('message',function(e){var d=e.data;if(!d||!d.pgrun)return;
d.classic.forEach(function(t){(0,eval)(t)});
var u=function(t){return URL.createObjectURL(new Blob([t],{type:'text/javascript'}))},b={},im={};
for(var f in d.files)b[f]=u(d.files[f]);for(var s in d.map)im[s]=b[d.map[s]];
var m=document.createElement('script');m.type='importmap';m.textContent=JSON.stringify({imports:im});document.head.appendChild(m);
var c=document.createElement('script');c.type='module';c.onerror=function(){send('error',['The code module failed to load (check import names).'])};c.src=u(d.code);document.body.appendChild(c);});
parent.postMessage({pgready:1},'*');})();<\/script>
</head><body>${P.body || '<div id="root"></div>'}</body></html>`;
  }

  // Loads (once per page) Babel plus the module runtime listed in P.manifest: { modules: {specifier: file}, classic: [file] }.
  let esmCache = null;
  function esmRuntime(P) {
    if (esmCache) return esmCache;
    const base = new URL(P.manifest, location.href);
    const get = f => fetch(new URL(f, base)).then(r => { if (!r.ok) throw new Error(f + ' ' + r.status); return r.text(); });
    const babel = window.Babel ? Promise.resolve() : new Promise((ok, bad) => {
      const s = document.createElement('script'); s.src = P.babelSrc; s.onload = ok; s.onerror = () => bad(new Error('Babel'));
      document.head.append(s);
    });
    esmCache = Promise.all([babel, fetch(base).then(r => r.json())]).then(async ([, man]) => {
      const names = [...new Set(Object.values(man.modules))];
      const texts = await Promise.all(names.map(get));
      const files = {}; names.forEach((n, i) => files[n] = texts[i]);
      const classic = await Promise.all((man.classic || []).map(get));
      return { files, classic, map: man.modules, version: man.version };
    });
    esmCache.catch(() => { esmCache = null; });
    return esmCache;
  }

  function diagramPicker(list, render) {
    const host = h('div');
    const chips = h('div', { class: 'chips' });
    const go = i => {
      teardown();
      chips.querySelectorAll('.chip').forEach((b, j) => b.setAttribute('aria-pressed', String(j === i)));
      host.replaceChildren(...[].concat(render(list[i])).filter(Boolean));
    };
    if (list.length > 1) list.forEach((d, i) => chips.append(h('button', { class: 'chip', onclick: () => go(i) }, d.title)));
    requestAnimationFrame(() => go(0));
    return [list.length > 1 ? chips : null, host];
  }

  function tabArch(c) {
    return diagramPicker(c.arch, dg => [
      h('h3', null, dg.title), dg.desc ? h('p', { class: 'muted', html: dg.desc }) : null,
      simWidget(dg),
      legend(),
    ]);
  }
  function legend() {
    return h('details', { class: 'legend' }, h('summary', null, 'How to read the moving diagram'),
      h('ul', null,
        h('li', null, h('span', { class: 'lg lg-ok' }), 'Blue dot: a message or request moving.'),
        h('li', null, h('span', { class: 'lg lg-retry' }), 'Amber dot: it failed and is going back to be retried.'),
        h('li', null, h('span', { class: 'lg lg-fail' }), 'Red dot: retries used up, going to the failure path (dead-letter queue, error boundary, fallback).'),
        h('li', null, 'Number badge: items waiting at that box. The thin bar under a queue shows how full it is.'),
        h('li', null, 'Red box: that component is down in this scenario. Amber box: it is slow.'),
        h('li', null, 'Load slider: multiplies incoming traffic, so you can see where it starts to queue up.')));
  }

  function tabFlow(c) {
    const dgOf = id => (c.arch || []).find(d => d.id === id) || (c.arch || [])[0];
    return diagramPicker(c.flows, f => [h('h3', null, f.title), f.desc ? h('p', { class: 'muted', html: f.desc }) : null, flowPlayer(f, dgOf(f.diagram))]);
  }

  function tabOptions(c) {
    const o = c.options, out = [];
    if (o.intro) out.push(h('p', { class: 'lead', html: o.intro }));
    if (o.cols) {
      out.push(h('div', { class: 'tblwrap' }, h('table', { class: 'tbl' },
        h('thead', null, h('tr', null, o.cols.map(x => h('th', { html: x })))),
        h('tbody', null, o.rows.map(r => h('tr', null, r.map((x, i) => (i ? h('td', { html: x }) : h('th', { html: x })))))))));
    }
    if (o.best && o.best.length) out.push(h('h3', null, 'Pick this when…'), h('div', { class: 'best' }, o.best.map(b => h('div', { class: 'card' }, h('b', { html: b.name }), h('p', { html: b.when })))));
    if (c.decide) out.push(decisionTree(c.decide));
    return out;
  }

  function decisionTree(t) {
    const box = h('div', { class: 'card tree' });
    const trail = [];
    function show(id) {
      const n = t.nodes[id];
      const back = trail.length ? h('button', { class: 'ctl', onclick: () => show(trail.pop()) }, '← Back') : null;
      if (n.r) {
        box.replaceChildren(h('h3', null, t.title || 'Help me choose'), h('div', { class: 'result' }, h('span', null, 'Recommended'), h('b', { html: n.r }), h('p', { html: n.why || '' })),
          h('div', { class: 'row' }, back, h('button', { class: 'ctl', onclick: () => { trail.length = 0; show(t.start); } }, 'Start again')));
      } else {
        box.replaceChildren(h('h3', null, t.title || 'Help me choose'), h('p', { class: 'q', html: n.q }),
          h('div', { class: 'answers' }, n.a.map(([label, nx]) => h('button', { class: 'ans', onclick: () => { trail.push(id); show(nx); } }, label))), back);
      }
    }
    show(t.start);
    return box;
  }

  function tabCost(c) {
    const k = c.cost;
    const vals = {}; for (const i of k.inputs) vals[i.id] = store.get(`cv.${c.id}.${i.id}`, i.val);
    const prices = store.get(`cp.${c.id}`, {});
    let cur = store.get('cur', 'USD'), rate = store.get('rate', 88);
    const box = h('div', { class: 'cost' });
    const res = h('div');
    const M = k.measure;   // optional { suffix: ' ms', per: ' per page load', unit: 'ms' } for non-money calculators
    const money = v => M ? `${fmt(v, v < 10 ? 2 : 0)}${M.suffix || ''}` : cur === 'USD' ? `$${fmt(v, v < 100 ? 2 : 0)}` : `₹${fmt(v * rate, 0)}`;
    function calc() {
      const plans = k.plans.map((p, pi) => {
        const lines = p.items.map((it, ii) => {
          const key = `${pi}.${ii}`;
          const price = prices[key] ?? it.price;
          let qty = 0;
          try { qty = Math.max(0, Number(it.qty(vals)) || 0); } catch { qty = 0; }
          return { it, key, price, qty, cost: price * qty };
        });
        return { p, lines, total: lines.reduce((a, l) => a + l.cost, 0) };
      });
      const max = Math.max(...plans.map(p => p.total), 1);
      const elig = plans.filter(p => !p.p.noBest);
      const min = Math.min(...(elig.length ? elig : plans).map(p => p.total));
      res.replaceChildren(...plans.map(pl => {
        const det = h('details', { class: 'plan' + (!pl.p.noBest && pl.total === min && plans.length > 1 ? ' cheapest' : '') + (pl.p.noBest ? ' cmp' : '') },
          h('summary', null,
            h('div', { class: 'pname' }, h('b', { html: pl.p.name }), pl.p.note ? h('span', { html: pl.p.note }) : null),
            h('div', { class: 'ptotal' }, money(pl.total), h('small', null, M ? (M.per || '') : '/month')),
            h('div', { class: 'pbar' }, h('i', { style: `width:${(100 * pl.total / max).toFixed(1)}%` }))),
          h('table', { class: 'lines' }, h('tbody', null, pl.lines.map(l => h('tr', null,
            h('td', null, h('span', { html: l.it.label }), l.it.note ? h('small', { html: l.it.note }) : null),
            h('td', { class: 'num' }, `${fmt(l.qty, l.qty < 10 ? 2 : 0)} × `,
              h('input', {
                class: 'price', type: 'number', step: 'any', value: String(l.price), 'aria-label': 'Unit price in USD',
                onchange: e => { const v = Number(e.target.value); if (isFinite(v)) { prices[l.key] = v; store.set(`cp.${c.id}`, prices); calc(); } },
              }), h('small', null, M ? ` ${M.unit || ''}/${l.it.unit}` : ` $/${l.it.unit}`)),
            h('td', { class: 'num' }, money(l.cost)))))));
        return det;
      }));
    }
    const inputs = h('div', { class: 'inputs' }, k.inputs.map(i => {
      const out = h('output', null, `${fmt(vals[i.id])} ${i.unit || ''}`);
      const toS = v => i.log ? Math.log10(v) : v, fromS = v => i.log ? Math.round(10 ** v) : v;
      const r = h('input', {
        type: 'range', min: String(toS(i.min)), max: String(toS(i.max)), step: i.log ? '0.01' : String(i.step || 1), value: String(toS(vals[i.id])),
        oninput: e => { vals[i.id] = fromS(Number(e.target.value)); out.textContent = `${fmt(vals[i.id])} ${i.unit || ''}`; store.set(`cv.${c.id}.${i.id}`, vals[i.id]); calc(); },
      });
      return h('label', { class: 'inp' }, h('span', null, i.label), r, out);
    }));
    const curSel = h('div', { class: 'seg' }, ['USD', 'INR'].map(x => h('button', {
      'aria-pressed': String(cur === x), onclick: e => { cur = x; store.set('cur', x); e.target.parentNode.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.textContent === x))); calc(); },
    }, x)));
    const rateIn = h('input', { class: 'price', type: 'number', value: String(rate), 'aria-label': 'INR per USD', onchange: e => { rate = Number(e.target.value) || rate; store.set('rate', rate); calc(); } });
    box.append(
      k.intro ? h('p', { class: 'lead', html: k.intro }) : null,
      h('div', { class: 'card' }, inputs),
      h('div', { class: 'currow' }, M || !CFG.currency ? null : curSel, M || !CFG.currency ? null : h('label', { class: 'muted' }, '1 USD = ₹', rateIn),
        h('button', { class: 'ctl', onclick: () => { for (const kk of Object.keys(prices)) delete prices[kk]; store.set(`cp.${c.id}`, prices); calc(); } }, M ? 'Reset values' : 'Reset prices')),
      res,
      k.note ? h('p', { class: 'disclaimer', html: k.note }) : M ? null : h('p', { class: 'disclaimer' }, 'Prices are approximate pay-as-you-go list prices in USD and change by region and over time. Every unit price above is editable. Check the official ',
        h('a', { href: 'https://azure.microsoft.com/pricing/calculator/', target: '_blank', rel: 'noopener' }, 'Azure pricing calculator'), ' before you commit.'),
      k.tips && k.tips.length ? h('div', { class: 'card' }, h('h3', null, k.tipsTitle || 'Ways to spend less'), h('ul', { class: 'points' }, k.tips.map(t => h('li', { html: t })))) : null);
    calc();
    return box;
  }

  function codeBlock(text) {
    const pre = h('pre', null, h('code', null, text));
    const copy = h('button', { class: 'copy', onclick: async () => { try { await navigator.clipboard.writeText(text); copy.textContent = 'Copied'; setTimeout(() => { copy.textContent = 'Copy'; }, 1200); } catch { copy.textContent = 'Select & copy'; } } }, 'Copy');
    return h('div', { class: 'code' }, copy, pre);
  }

  function tabBuild(c) {
    const b = c.build, out = [];
    if (b.intro) out.push(h('p', { class: 'lead', html: b.intro }));
    if (b.arch) out.push(h('div', { class: 'analogy' }, h('b', null, 'What you will build'), h('p', { html: b.arch })));
    b.steps.forEach((st, i) => {
      const kinds = [['portal', 'Portal'], ['steps', 'Steps'], ['shell', 'Terminal'], ['cli', 'Azure CLI'], ['bicep', 'Bicep'],
        ['code', 'Code'], ['test', 'Test'], ['config', 'Config']].filter(([kk]) => st[kk]);
      const body = h('div');
      const seg = h('div', { class: 'seg' });
      const pick = kk => { seg.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', String(x.dataset.k === kk))); body.replaceChildren(kk === 'portal' || kk === 'steps' ? h('ol', { class: 'portal' }, st[kk].split('\n').filter(Boolean).map(l => h('li', { html: l.replace(/^\d+\.\s*/, '') }))) : codeBlock(st[kk])); };
      kinds.forEach(([kk, label]) => seg.append(h('button', { 'data-k': kk, onclick: () => pick(kk) }, label)));
      out.push(h('div', { class: 'card bstep' }, h('div', { class: 'bnum' }, String(i + 1)), h('h3', null, st.t), st.d ? h('p', { html: st.d }) : null, kinds.length > 1 ? seg : null, body));
      if (kinds.length) pick(kinds[0][0]);
    });
    if (b.verify) out.push(h('div', { class: 'card' }, h('h3', null, '✔ Check it works'), h('ul', { class: 'points' }, b.verify.map(x => h('li', { html: x })))));
    return out;
  }

  function tabIssues(c) {
    return c.pitfalls.map(p => h('div', { class: 'card issue' },
      h('h3', null, p.t),
      p.symptom ? h('p', null, h('b', { class: 'sym' }, 'You see: '), h('span', { html: p.symptom })) : null,
      p.cause ? h('p', null, h('b', { class: 'cau' }, 'Why: '), h('span', { html: p.cause })) : null,
      p.fix ? h('p', null, h('b', { class: 'fix' }, 'Fix: '), h('span', { html: p.fix })) : null));
  }

  function tabQuiz(c) {
    const out = [];
    if (c.checklist && c.checklist.length) {
      const ticks = prog.check[c.id] || {};
      out.push(h('div', { class: 'card' }, h('h3', null, 'Production checklist'),
        h('ul', { class: 'checks' }, c.checklist.map((t, i) => h('li', null, h('label', null,
          h('input', { type: 'checkbox', checked: !!ticks[i], onchange: e => { ticks[i] = e.target.checked; prog.check[c.id] = ticks; prog.save(); } }),
          h('span', { html: t })))))));
    }
    if (c.quiz && c.quiz.length) {
      let score = 0, answered = 0;
      const sc = h('p', { class: 'score' });
      const upd = () => { sc.textContent = `Score: ${score} / ${c.quiz.length}`; if (answered === c.quiz.length) { prog.quiz[c.id] = score; prog.save(); } };
      out.push(h('h3', null, 'Quick quiz'));
      c.quiz.forEach((q, qi) => {
        const why = h('p', { class: 'why', hidden: true, html: q.why || '' });
        const opts = h('div', { class: 'answers' });
        q.a.forEach((a, ai) => opts.append(h('button', {
          class: 'ans', html: a, onclick: () => {
            if (opts.dataset.done) return;
            opts.dataset.done = '1'; answered++;
            opts.children[q.c].classList.add('right');
            if (ai === q.c) score++; else opts.children[ai].classList.add('wrong');
            why.hidden = false; upd();
          },
        })));
        out.push(h('div', { class: 'card quiz' }, h('p', { class: 'q' }, h('b', null, `Q${qi + 1}. `), h('span', { html: q.q })), opts, why));
      });
      out.push(sc); upd();
    }
    out.push(h('button', {
      class: 'cta' + (prog.done[c.id] ? ' done' : ''), onclick: e => {
        if (prog.done[c.id]) delete prog.done[c.id]; else prog.done[c.id] = Date.now();
        prog.save(); e.target.classList.toggle('done', !!prog.done[c.id]); e.target.textContent = prog.done[c.id] ? '✓ Chapter done' : 'Mark chapter as done';
      },
    }, prog.done[c.id] ? '✓ Chapter done' : 'Mark chapter as done'));
    return out;
  }

  const RENDER = { read: tabRead, arch: tabArch, flow: tabFlow, play: tabPlay, options: tabOptions, catalog: tabCatalog, cost: tabCost, build: tabBuild, issues: tabIssues, quiz: tabQuiz };
  const HAS = {
    play: c => !!(c.playground && c.playground.length && CFG.playground), catalog: c => !!(c.catalog && c.catalog.items && c.catalog.items.length),
    read: c => true, arch: c => c.arch && c.arch.length, flow: c => c.flows && c.flows.length, options: c => c.options || c.decide,
    cost: c => c.cost, build: c => c.build, issues: c => c.pitfalls && c.pitfalls.length, quiz: c => (c.quiz && c.quiz.length) || (c.checklist && c.checklist.length),
  };

  // ================================================================== PAGES

  const app = () => $('#app');

  function home() {
    const list = BOOK.sorted();
    const last = store.get('last', null);
    const lastC = last && BOOK.get(last.c);
    const p = pct();
    const q = h('input', { type: 'search', placeholder: CFG.search, class: 'search' });
    q.addEventListener('keydown', e => { if (e.key === 'Enter' && q.value.trim()) location.hash = `#/search/${encodeURIComponent(q.value.trim())}`; });
    const parts = PARTS.map(([n, t]) => {
      const cs = list.filter(c => c.part === n);
      if (!cs.length) return null;
      return h('section', { class: 'part' },
        h('div', { class: 'phead' }, h('span', null, `Part ${n}`), h('h2', null, t)),
        h('div', { class: 'cgrid' }, cs.map(c => h('a', { class: 'ccard' + (prog.done[c.id] ? ' isdone' : ''), href: `#/c/${c.id}/read` },
          h('span', { class: 'cicon' }, c.icon || '📘'),
          h('div', null, h('b', null, c.title), h('small', null, c.tagline || ''),
            h('div', { class: 'cmeta' }, `${c.minutes || 15} min`, c.arch ? ' · moving diagram' : '', c.playground && CFG.playground ? ' · live code' : '',
              c.catalog ? ` · ${c.catalog.items.length} entries` : '', c.cost ? ` · ${(CFG.tabs.cost || 'cost').toLowerCase()}` : '', prog.quiz[c.id] != null ? ` · quiz ${prog.quiz[c.id]}/${(c.quiz || []).length}` : '')),
          prog.done[c.id] ? h('span', { class: 'tick' }, '✓') : null))));
    });
    app().replaceChildren(
      h('header', { class: 'cover' },
        h('div', { class: 'cover-art', 'aria-hidden': 'true', html: coverArt() }),
        h('div', { class: 'cover-txt' },
          h('span', { class: 'kicker' }, CFG.kicker),
          h('h1', null, CFG.title),
          h('p', null, CFG.tagline),
          h('div', { class: 'ring', style: `--p:${p}` }, h('b', null, `${p}%`), h('span', null, 'read')),
          h('div', { class: 'row' },
            lastC ? h('a', { class: 'cta', href: `#/c/${lastC.id}/${last.tab || 'read'}` }, `Continue: ${lastC.title}`) : h('a', { class: 'cta', href: `#/c/${list[0] ? list[0].id : ''}/read` }, 'Start reading'),
            h('a', { class: 'ghost', href: '#/glossary' }, 'Glossary')))),
      q,
      h('div', { class: 'howto' }, CFG.howto.map(([i, t, d]) => h('div', null, h('span', null, i), h('b', null, t), h('small', null, d)))),
      ...parts.filter(Boolean),
      h('p', { class: 'foot' }, `${list.length} chapters · works offline after the first open · progress stays on this device`));
  }

  function coverArt() {
    if (CFG.cover) return CFG.cover;
    return `<svg viewBox="0 0 120 120"><defs><linearGradient id="cg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#50e6ff"/><stop offset="1" stop-color="#0063b1"/></linearGradient></defs>
      <path d="M46 14h28L44 104H16z" fill="url(#cg)" opacity=".95"/><path d="M78 30l26 74H58l18-14H62z" fill="url(#cg)" opacity=".7"/>
      <circle class="orb o1" cx="30" cy="96" r="4"/><circle class="orb o2" cx="70" cy="40" r="3.5"/><circle class="orb o3" cx="92" cy="96" r="3"/></svg>`;
  }

  function chapter(id, tab) {
    const c = BOOK.get(id);
    if (!c) { location.hash = '#/'; return; }
    const tabs = TABS.filter(([k]) => HAS[k](c));
    if (!tabs.some(([k]) => k === tab)) tab = 'read';
    store.set('last', { c: id, tab });
    prog.seen[id] = Date.now(); prog.save();
    const list = BOOK.sorted(), i = list.indexOf(c);
    const prev = list[i - 1], next = list[i + 1];
    const partName = (PARTS.find(([n]) => n === c.part) || [0, ''])[1];
    const nav = h('nav', { class: 'ctabs' }, tabs.map(([k, t]) => h('a', { href: `#/c/${id}/${k}`, 'aria-current': String(k === tab) }, tabLabel(k, t))));
    const body = h('div', { class: 'cbody' });
    app().replaceChildren(
      h('div', { class: 'chead' },
        h('a', { class: 'back', href: '#/', 'aria-label': 'Book contents' }, '‹'),
        h('div', null, h('span', { class: 'kicker' }, `Part ${c.part} · ${partName}`), h('h1', null, `${c.icon || ''} ${c.title}`))),
      nav, body,
      h('div', { class: 'cnav' },
        prev ? h('a', { href: `#/c/${prev.id}/read` }, h('small', null, '‹ Previous'), h('b', null, prev.title)) : h('span'),
        next ? h('a', { class: 'nx', href: `#/c/${next.id}/read` }, h('small', null, 'Next ›'), h('b', null, next.title)) : h('span')));
    body.append(...[].concat(RENDER[tab](c)).filter(Boolean));
    requestAnimationFrame(() => { const a = nav.querySelector('[aria-current="true"]'); if (a) a.scrollIntoView({ block: 'nearest', inline: 'center' }); });
  }

  function textOf(html) { const d = document.createElement('div'); d.innerHTML = html || ''; return d.textContent || ''; }

  function search(q) {
    q = decodeURIComponent(q || '');
    const input = h('input', { type: 'search', value: q, class: 'search', placeholder: 'Search the book' });
    const res = h('div', { class: 'results' });
    const run = () => {
      const t = input.value.trim().toLowerCase();
      const hits = [];
      if (t.length >= 2) {
        for (const c of BOOK.sorted()) {
          const add = (where, tab, txt) => { const i = txt.toLowerCase().indexOf(t); if (i >= 0) hits.push({ c, where, tab, snip: txt.slice(Math.max(0, i - 50), i + 90) }); };
          add('Chapter', 'read', `${c.title} — ${textOf(c.summary)}`);
          for (const sct of c.read || []) add(sct.h, 'read', `${sct.h}: ${textOf(sct.p)}`);
          for (const [tt, d] of c.terms || []) add('Term', 'read', `${tt}: ${textOf(d)}`);
          for (const p of c.pitfalls || []) add('Pitfall', 'issues', `${p.t}: ${textOf(p.cause)} ${textOf(p.fix)}`);
          for (const dg of c.arch || []) for (const n of dg.nodes) if (n.info && typeof n.info === 'object') add(`Diagram · ${n.label}`, 'arch', `${n.label}: ${textOf(n.info.what)}`);
          for (const it of (c.catalog && c.catalog.items) || []) add(`Catalog · ${textOf(it.name)}`, 'catalog', `${textOf(it.name)}: ${textOf(it.short || it.purpose || '')}`);
          for (const ex of c.playground || []) add('Try it', 'play', `${ex.title}: ${textOf(ex.desc || '')}`);
        }
      }
      res.replaceChildren(...(hits.length ? hits.slice(0, 80).map(x => h('a', { class: 'card hit', href: `#/c/${x.c.id}/${x.tab}` },
        h('small', null, `${x.c.title} · ${x.where}`), h('p', null, x.snip))) : [h('p', { class: 'muted' }, t.length >= 2 ? 'No matches.' : 'Type at least 2 letters.')]));
    };
    input.addEventListener('input', run);
    app().replaceChildren(h('div', { class: 'chead' }, h('a', { class: 'back', href: '#/' }, '‹'), h('div', null, h('span', { class: 'kicker' }, `${CFG.title} book`), h('h1', null, 'Search'))), input, res);
    run(); input.focus();
  }

  function glossary() {
    const all = [];
    for (const c of BOOK.sorted()) for (const [t, d] of c.terms || []) all.push({ t, d, c });
    all.sort((a, b) => a.t.localeCompare(b.t));
    const input = h('input', { type: 'search', class: 'search', placeholder: `Filter ${all.length} terms` });
    const list = h('div', { class: 'terms' });
    const run = () => {
      const f = input.value.trim().toLowerCase();
      list.replaceChildren(...all.filter(x => !f || x.t.toLowerCase().includes(f) || textOf(x.d).toLowerCase().includes(f))
        .map(x => h('details', { class: 'term' }, h('summary', null, x.t), h('p', { html: x.d }), h('a', { class: 'btn-link', href: `#/c/${x.c.id}/read` }, `${x.c.title} ›`))));
    };
    input.addEventListener('input', run);
    app().replaceChildren(h('div', { class: 'chead' }, h('a', { class: 'back', href: '#/' }, '‹'), h('div', null, h('span', { class: 'kicker' }, `${CFG.title} book`), h('h1', null, 'Glossary'))), input, list);
    run();
  }

  function route() {
    teardown();
    const parts = (location.hash.slice(1) || '/').split('/').filter(Boolean);
    if (parts[0] === 'c') chapter(parts[1], parts[2]);
    else if (parts[0] === 'search') search(parts.slice(1).join('/'));
    else if (parts[0] === 'glossary') glossary();
    else home();
    window.scrollTo({ top: 0 });
  }

  BOOK.start = function () {
    loadProgress();
    applyExtensions();
    document.body.classList.add(`book-${CFG.id}`);
    const th = new URLSearchParams(location.search).get('theme');
    if (th === 'light' || th === 'dark') document.documentElement.setAttribute('data-theme', th);
    $('#sheet').addEventListener('click', e => { if (e.target === e.currentTarget) e.currentTarget.close(); });
    window.addEventListener('hashchange', route);
    route();
  };
  BOOK._test = { esmFrame, esmRuntime, drawDiagram, Sim, HAS, get PARTS() { return PARTS; }, CFG, applyExtensions };
})();
