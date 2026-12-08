"""BED-3 shared helpers (PROTOCOL.md). CPU only, run at low priority so a GPU queue on the same machine is not slowed."""
import ctypes, json, os, re, subprocess, sys, time, hashlib, urllib.request, urllib.error
from pathlib import Path

HERE = Path(__file__).resolve().parent
RATING = HERE.parent
CACHE = RATING / '.cache' / 'bed3'
CACHE.mkdir(parents=True, exist_ok=True)
LOG = Path(os.environ.get('BED3_LOG', r'C:\Users\kylew\sparc-live\logs\Flood--bed3.log'))
FT, CFS, MI2 = 0.3048, 0.028316846592, 2.58999


def low_priority():
    if os.name == 'nt':
        k = ctypes.windll.kernel32
        k.SetPriorityClass(k.GetCurrentProcess(), 0x4000)  # BELOW_NORMAL_PRIORITY_CLASS
    else:
        os.nice(10)


def log(msg):
    line = time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime()) + '  ' + msg
    print(line, flush=True)
    try:
        with open(LOG, 'a', encoding='utf8') as f: f.write(line + '\n')
    except OSError:
        pass


_last = [0.0]
def get_json(url, headers=None, cache=True, gap=0.4):
    """GET with a file cache keyed by the URL hash (as bed.mjs), a polite gap and retries."""
    f = CACHE / 'api' / (hashlib.sha256(url.encode()).hexdigest() + '.json')
    if cache and f.exists():
        return json.loads(f.read_text(encoding='utf8'))
    h = dict(headers or {})
    if 'api.waterdata.usgs.gov' in url and os.environ.get('USGS_API_KEY'):
        h['X-Api-Key'] = os.environ['USGS_API_KEY']
    for i in range(7):
        wait = _last[0] + gap - time.time()
        if wait > 0: time.sleep(wait)
        _last[0] = time.time()
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=h), timeout=120) as r:
                d = json.loads(r.read().decode('utf8'))
            f.parent.mkdir(parents=True, exist_ok=True); f.write_text(json.dumps(d), encoding='utf8')
            return d
        except urllib.error.HTTPError as e:
            if i >= 6 or (e.code < 500 and e.code != 429): raise
            ra = e.headers.get('retry-after')
            time.sleep(float(ra) if ra and ra.isdigit() else 10 * (i + 1))
        except (urllib.error.URLError, TimeoutError, ConnectionError):
            if i >= 6: raise
            time.sleep(10 * (i + 1))


def get_all(url):
    out = []
    while url:
        d = get_json(url)
        out += d.get('features', [])
        url = next((l['href'] for l in d.get('links', []) if l.get('rel') == 'next'), None)
    return out


def _git_show(ref, p):
    try:
        return subprocess.run(['git', 'show', f'{ref}:{p}'], cwd=RATING, capture_output=True, text=True, check=True, encoding='utf8').stdout
    except subprocess.CalledProcessError:
        return None


def dev_sites():
    return json.loads((HERE / 'dev.json').read_text(encoding='utf8'))['sites']


def holdout_ids():
    """Gauge numbers (no 'USGS-') never read: RT-2 candidate rows and sites, RT-2 roster/plan, RT-3 sites (roster,
    reserves, excluded) and candidate rows, RT-3 P1 sites, and the RT-4 draft's pool: RT-3's reserves and the rest of
    RT-3's draw (the 'state full' and 'passed' gauges of rt3/candidates.json, which the draft's continued draw takes
    from). Minus the 23 DEV gauges. Over-inclusion only costs training rows. Nothing about them is printed."""
    ids = set()
    def add(x):
        if x is None: return
        s = str(x).replace('USGS-', '')
        if re.fullmatch(r'\d{8,15}', s): ids.add(s)
    j = lambda p: json.loads((RATING / p).read_text(encoding='utf8'))
    c2 = j('rt2/candidates.json'); [add(r['id']) for r in c2['rows']]
    [add(s['id']) for s in j('rt2/sites.json')['sites']]
    r2 = j('rt2/roster.json')
    for k in ('ids', 'reserves', 'unreplaced'): [add(v if not isinstance(v, dict) else v.get('id')) for v in r2.get(k, [])]
    for k, v in r2.get('replaced', {}).items(): add(k); add(v if not isinstance(v, dict) else v.get('id'))
    for k in r2.get('invalid', {}): add(k)
    for p in ('rt2/plan.json', 'rt2/plan-reserves.json'):
        for v in j(p): add(v.get('id') if isinstance(v, dict) else v)
    [add(s['id']) for s in j('rt3/sites.json')['sites']]
    c3 = j('rt3/candidates.json'); [add(r['id']) for r in c3['rows']]
    [add(s['id']) for s in c3['screened'] if s.get('out') in ('state full', 'passed') or str(s.get('out', '')).startswith('passed')]
    [add(s['id']) for s in j('rt3/p1.json')['sites']]
    rt4 = _git_show('origin/claude/project-thread-vztu8f', 'benchmarks/rating/rt4/REGISTRATION.md') or ''
    for m in re.findall(r'\b\d{8,15}\b', rt4): add(m)
    return ids - {s['id'] for s in dev_sites()}


def save_json(p, d):
    Path(p).parent.mkdir(parents=True, exist_ok=True)
    Path(p).write_text(json.dumps(d, indent=1, default=float), encoding='utf8')
