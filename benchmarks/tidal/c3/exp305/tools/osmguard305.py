"""EXP-305-r2 waiter guard (river heads-up 16 Dec 04:18Z: osm_local.py could pick a state extract with nothing in the box).
Runs the server's own OSM path (tools/osm_local.py) on the project area; prints the extract and counts; exit 5 if 0 buildings or 0 roads."""
import json, subprocess, sys, collections
root, osm, proj = sys.argv[1:4]
w, s, e, n = json.load(open(proj, encoding='utf-8'))['area']
r = subprocess.run([sys.executable, root + '/tools/osm_local.py', '--dir', osm, f'--bbox={w},{s},{e},{n}'], capture_output=True)
if r.returncode != 0: print(f'osm guard: osm_local.py exited {r.returncode}: {r.stderr.decode()[-200:]}'); sys.exit(5)
j = json.loads(r.stdout); c = collections.Counter('building' if 'building' in x['tags'] else 'road' if 'highway' in x['tags'] else 'other' for x in j['elements'])
print(f"osm guard: extract {j['osm3s'].get('extract')}, buildings {c['building']}, roads {c['road']}")
sys.exit(5 if c['building'] == 0 or c['road'] == 0 else 0)
