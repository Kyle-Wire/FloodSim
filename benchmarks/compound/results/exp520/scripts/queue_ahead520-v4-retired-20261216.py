"""v2 (16 Dec 04:05Z, coordinator: tidal 305 moved behind river 120 and 520, so 520 no longer waits for 305).
v1: Who goes before EXP-520: tidal's EXP-2026-305 until it is closed (coordinator: 305 first; a missing record counts as not yet run),
and any river (1xx) or ponding (2xx) experiment approved/running with GPU hours (as exp506's queue_ahead.py)."""
import json,glob,re,os
out=[];D='C:/Users/kylew/sparc-live/experiments/'
f305=D+'FloodSim__EXP-2026-305.json'
for f in glob.glob(D+'FloodSim__EXP-2026-*.json'):
    try: r=json.load(open(f,encoding='utf-8'))
    except Exception: out.append('unreadable '+f[-20:]); continue
    n=int(re.search(r'EXP-\d+-(\d+)',r['key'])[1]); h=float(r.get('gpu_h_cap',r.get('gpu_h_est')) or 0)
    if r['state'] in('approved','running') and h>0 and 100<=n<300: out.append(f"{r['key']} {r['state']}")

# v3 (16 Dec 04:08Z, coordinator: Core's pre-gate storm check, FloodSim PR 95 bfbd01a `tools/batch.mjs --check`, exit 3 = no
# usable storm). The running wrapper cannot be edited safely (bash reads it as it goes), so the check runs here: once the queue
# ahead is empty, for the next project without a finished run, from the scratch checkout FloodSim-pr95 (data check only; the
# run itself uses FloodSim-cb520). Result kept 20 min; a failed check holds the queue and says why.
# v4 (16 Dec 06:25Z, A6): the check runs from scratch FloodSim-chk520 (boska2 e0054b5 + PR 95 bfbd01a + b6699e0, uncommitted) with --require utilities; FloodSim-pr95 lacks PR 67.
if not out:
    import subprocess,time
    P='C:/Users/kylew/sparc-scratch/compound-probe/exp520/projects/';X='C:/Users/kylew/sparc-scratch/compound-probe/exp520/'
    nxt=next((t for t in ('CB520','TB520') if not any(os.path.isdir(os.path.join(P,f'TIDE-edgemere-2025-10-30-{t}','runs',d)) and not d.startswith('_') for d in (os.listdir(os.path.join(P,f'TIDE-edgemere-2025-10-30-{t}','runs')) if os.path.isdir(os.path.join(P,f'TIDE-edgemere-2025-10-30-{t}','runs')) else []))),None)
    if nxt:
        c=X+f'raw/precheck-{nxt}.json';r=json.load(open(c)) if os.path.exists(c) else None
        if not r or time.time()-r['t']>1200:
            env={**os.environ,'FLOODSIM_PROJECTS':P,'FLOODSIM_OSM_DIR':'C:/Users/kylew/sparc-data/osm'}
            try: p=subprocess.run(['node','tools/batch.mjs',f'TIDE-edgemere-2025-10-30-{nxt}','--check','--require','utilities'],cwd=X+'FloodSim-chk520',env=env,capture_output=True,text=True,timeout=900);rc,tail=p.returncode,(p.stdout+p.stderr)[-400:]
            except Exception as e: rc,tail=99,str(e)
            r=dict(t=time.time(),rc=rc,tail=tail);json.dump(r,open(c,'w'))
            with open('C:/Users/kylew/sparc-live/logs/Flood--compound-b35-cb-tb.log','a') as L: L.write(time.strftime('%Y-%m-%dT%H:%M:%SZ',time.gmtime())+f'  storm+city pre-check (PR 95 --check --require utilities) {nxt}: rc={rc}\n')
        if r['rc']!=0: out.append(f"storm pre-check failed for {nxt} (rc={r['rc']}): {r['tail'][-160:]!r}")
print('; '.join(out))
