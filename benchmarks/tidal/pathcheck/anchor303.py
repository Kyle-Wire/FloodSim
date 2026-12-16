"""EXP-2026-303: sensor surface from point lidar vs lidar local low + FloodNet lowest_point_height_delta.
Inputs: readcheck_dem.json (raw 3DEP 1 m patches), readcheck.json (delta, onset on the Inwood scale)."""
import json, math, statistics as st, pathlib
H = pathlib.Path(__file__).parent
dem = json.load(open(H/'readcheck_dem.json')); rc = json.load(open(H/'readcheck.json'))['sensors']
GOOD = ['Q - 102nd St/160th Ave', 'Q - 161st Ave/99th St', 'Q - Russell St 1', 'Q - Davenport Ct 1']
def utm(lon, lat, zone=18):  # WGS84 -> UTM (Krueger series, enough for 1 m)
    a=6378137.0; f=1/298.257223563; k0=0.9996; e2=f*(2-f); ep2=e2/(1-e2)
    lam0=math.radians(-183+6*zone); phi=math.radians(lat); lam=math.radians(lon)
    N=a/math.sqrt(1-e2*math.sin(phi)**2); T=math.tan(phi)**2; C=ep2*math.cos(phi)**2; A=math.cos(phi)*(lam-lam0)
    M=a*((1-e2/4-3*e2**2/64-5*e2**3/256)*phi-(3*e2/8+3*e2**2/32+45*e2**3/1024)*math.sin(2*phi)+(15*e2**2/256+45*e2**3/1024)*math.sin(4*phi)-(35*e2**3/3072)*math.sin(6*phi))
    x=k0*N*(A+(1-T+C)*A**3/6+(5-18*T+T*T+72*C-58*ep2)*A**5/120)+500000
    y=k0*(M+N*math.tan(phi)*(A*A/2+(5-T+9*C+4*C*C)*A**4/24+(61-58*T+T*T+600*C-330*ep2)*A**6/720))
    return x, y
out = []
for name, s in rc.items():
    g = dem[name]; gr = g['grid']; nx, ny, z = gr['nx'], gr['ny'], g['z']
    x, y = utm(g['lon'], g['lat']); ci = int((x-gr['x0'])//gr['dx']); ri = int((gr['y1']-y)//gr['dx'])
    pt = z[ri*nx+ci]
    def low(R):
        v=[z[r*nx+c] for r in range(ny) for c in range(nx) if (c+.5-(x-gr['x0']))**2+(r+.5-(gr['y1']-y))**2<=R*R and z[r*nx+c]>=0.5]
        return min(v)
    d = s['height_above_local_low_m']; on = s.get('onset_inwood_scale_m')
    row = dict(sensor=name, good=name in GOOD, point=round(pt,3), readcheck_point=s['ground_raw_lidar_m'], delta_m=d,
               low5=round(low(5),3), low10=round(low(10),3), surf5=round(low(5)+d,3), surf10=round(low(10)+d,3), onset=on)
    row['d10_minus_point'] = round(row['surf10']-pt,3); row['d5_minus_point'] = round(row['surf5']-pt,3)
    if on is not None:
        row['onset_minus_point'] = round(on-pt,3); row['onset_minus_surf10'] = round(on-row['surf10'],3)
    out.append(row); print(json.dumps(row))
good = [r for r in out if r['good']]
a = all(abs(r['d10_minus_point'])<=0.05 for r in good)
on = [r for r in out if r.get('onset') is not None]
mp = st.median(abs(r['onset_minus_point']) for r in on); md = st.median(abs(r['onset_minus_surf10']) for r in on)
b = md <= mp
res = dict(rows=out, pass_a=a, n_good_within_2in=sum(abs(r['d10_minus_point'])<=0.05 for r in good), median_abs_onset_point=round(mp,3),
           median_abs_onset_delta10=round(md,3), pass_b=b, verdict='ADOPT delta' if a and b else 'KEEP point lidar; delta = position flag',
           flag_over_0p10=[r['sensor'] for r in out if abs(r['d10_minus_point'])>0.10])
print(json.dumps({k:v for k,v in res.items() if k!='rows'}, indent=1))
json.dump(res, open(H/'anchor303.json','w'), indent=1)
