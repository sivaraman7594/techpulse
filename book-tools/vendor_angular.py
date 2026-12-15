"""Build the offline Angular runtime for the Angular book's "Try it" playground.

Downloads Angular (fesm2022 ES modules) + RxJS from the npm registry and writes them into
site/book/angular/vendor/ as a flat set of .mjs files plus manifest.json:

  manifest.json  {"version": ..., "modules": {"<specifier>": "<file>"}, "classic": ["rxjs.umd.min.js"]}

Relative imports between Angular's chunk files are rewritten to bare specifiers ("@ngv/<file>"), so
every module can be loaded from a blob: URL through an import map built inside the sandboxed
preview frame (blob/data modules cannot resolve relative paths). RxJS is loaded as its UMD
bundle and exposed to modules through small generated shims.

Usage:  python book-tools/vendor_angular.py [version]      (run from the TechPulse folder)
"""
import io, json, re, sys, tarfile, urllib.request
from pathlib import Path

VERSION = sys.argv[1] if len(sys.argv) > 1 else '22.3.0'
RXJS = '7.8.2'
PKGS = ['core', 'compiler', 'common', 'platform-browser', 'forms', 'router']
OUT = Path(__file__).resolve().parent.parent / 'site' / 'book' / 'angular' / 'vendor'


def tgz(name, ver):
    short = name.split('/')[-1]
    url = f'https://registry.npmjs.org/{name}/-/{short}-{ver}.tgz'
    data = urllib.request.urlopen(url, timeout=60).read()
    return tarfile.open(fileobj=io.BytesIO(data), mode='r:gz')


# Not needed in the playground (and they pull in zone.js / @angular/animations / @angular/upgrade).
EXCLUDE = re.compile(r'upgrade|animations|/testing\.mjs$|/router/fesm2022/testing')
# Exceptions: keep @angular/common/testing (location mocks, needs @angular/core/testing) and common/http/testing.
KEEP = re.compile(r'(common|core)/fesm2022/(testing|http-testing)\.mjs$')
IMPORT_RE = re.compile(r'''(\bfrom\s*|\bimport\s*\(\s*|\bimport\s+)(['"])([^'"]+)\2''')


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    for f in OUT.glob('*'):
        f.unlink()
    files = {}      # flat file name -> text
    modules = {}    # specifier -> flat file name
    for pkg in PKGS:
        tf = tgz(f'@angular/{pkg}', VERSION)
        pj = json.load(tf.extractfile('package/package.json'))
        # Map each public entry point (exports map) to its fesm2022 file.
        for sub, spec in (pj.get('exports') or {}).items():
            if not isinstance(spec, dict) or 'default' not in spec:
                continue
            target = spec['default']
            if not target.endswith('.mjs'):
                continue
            ep = f'@angular/{pkg}' + ('' if sub == '.' else sub[1:])
            modules[ep] = f'{pkg}/' + target.lstrip('./')
        for m in tf.getmembers():
            if EXCLUDE.search(f'{pkg}/{m.name[8:]}') and not KEEP.search(f'{pkg}/{m.name[8:]}'):
                continue
            if m.isfile() and m.name.startswith('package/fesm2022/') and m.name.endswith('.mjs'):
                rel = m.name[len('package/'):]
                files[f'{pkg}/{rel}'] = tf.extractfile(m).read().decode('utf-8')

    flat = {k: k.replace('/', '__') for k in files}

    def rewrite(path, text):
        base = path.rsplit('/', 1)[0]
        def sub(m):
            spec = m.group(3)
            if spec.startswith('.'):
                parts = (base + '/' + spec).split('/')
                stack = []
                for p in parts:
                    if p == '..':
                        stack.pop()
                    elif p not in ('.', ''):
                        stack.append(p)
                tgt = '/'.join(stack)
                if tgt not in files:
                    raise SystemExit(f'unresolved {spec} in {path}')
                return f'{m.group(1)}{m.group(2)}@ngv/{flat[tgt]}{m.group(2)}'
            return m.group(0)
        text = IMPORT_RE.sub(sub, text)
        return re.sub(r'^//# sourceMappingURL=.*$', '', text, flags=re.M)

    bare = set()
    for path, text in files.items():
        t = rewrite(path, text)
        for m in IMPORT_RE.finditer(t):
            s = m.group(3)
            if not s.startswith('@ngv/'):
                bare.add(s)
        (OUT / flat[path]).write_text(t, encoding='utf-8')

    spec_map = {s: flat[p] for s, p in modules.items() if p in files}
    spec_map.update({f'@ngv/{v}': v for v in flat.values()})

    # RxJS: UMD bundle + ESM shims listing every export name.
    tf = tgz('rxjs', RXJS)
    (OUT / 'rxjs.umd.min.js').write_bytes(tf.extractfile('package/dist/bundles/rxjs.umd.min.js').read())

    def names(member):
        src = tf.extractfile(member).read().decode('utf-8')
        out = []
        for grp in re.findall(r'export\s*\{([^}]*)\}', src):
            for n in grp.split(','):
                n = n.strip()
                if not n:
                    continue
                out.append(n.split(' as ')[-1].strip())
        return sorted(set(out))

    root = names('package/dist/esm/index.js')
    ops = names('package/dist/esm/operators/index.js')
    (OUT / 'rxjs.mjs').write_text('const r = globalThis.rxjs;\nexport const ' + ', '.join(f'{n} = r.{n}' for n in root) + ';\n', encoding='utf-8')
    (OUT / 'rxjs-operators.mjs').write_text('const r = globalThis.rxjs.operators;\nexport const ' + ', '.join(f'{n} = r.{n}' for n in ops) + ';\n', encoding='utf-8')
    spec_map['rxjs'] = 'rxjs.mjs'
    spec_map['rxjs/operators'] = 'rxjs-operators.mjs'

    missing = sorted(b for b in bare if b not in spec_map)
    manifest = {'version': VERSION, 'rxjs': RXJS, 'classic': ['rxjs.umd.min.js'], 'modules': spec_map}
    (OUT / 'manifest.json').write_text(json.dumps(manifest, indent=1), encoding='utf-8')
    total = sum(f.stat().st_size for f in OUT.iterdir())
    print(f'Angular {VERSION}: {len(files)} module files, {len(spec_map)} specifiers, {total/1e6:.2f} MB')
    print('bare imports not mapped:', missing or 'none')


if __name__ == '__main__':
    main()
