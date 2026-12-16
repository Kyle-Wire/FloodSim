"""EXP-521 join rule (coordinator 16 Dec 08:52Z: 521 goes after tidal 305-r2 and tidal 311; gpu_queue.py orders it).
Prints why not to join yet; prints nothing when 521 may join the one GPU queue: each of 305-r2 and 311 is closed
(done/failed/stopped/withdrawn) or already holds a live ticket or the claim (so joining puts 521 behind it).
A missing record counts as not yet run (wait). This only delays joining; it keeps no queue order of its own."""
import json, os, subprocess, sys
D = 'C:/Users/kylew/sparc-live/experiments/'
Q = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'chi-c8bfff4', 'tools', 'gate2', 'gpu_queue.py')
try:
    q = json.loads(subprocess.run([sys.executable, Q, 'list', '--json'], capture_output=True, text=True, timeout=60).stdout)
except Exception as e:
    print(f'gpu_queue list failed: {e}'); sys.exit(0)
labels = {t['label'] for t in q.get('queue', []) if t.get('live')} | ({q['claim'].get('label')} if q.get('claim') else set())
out = []
for key in ('FloodSim/EXP-2026-305-r2', 'FloodSim/EXP-2026-311'):
    f = D + key.replace('/', '__') + '.json'
    st = json.load(open(f, encoding='utf-8'))['state'] if os.path.exists(f) else 'no record'
    if st in ('running', 'done', 'failed', 'stopped', 'withdrawn') or key in labels: continue
    out.append(f'{key} {st}, not yet in the GPU queue')
print('; '.join(out))
