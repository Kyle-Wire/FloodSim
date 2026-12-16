# EXP-2026-708 A12 chart: J0 head over V4's reopening, control vs patches (reads out/v4-*.tsv)
import matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt
def rd(n):
    L=[l.split('\t') for l in open(f'out/v4-{n}.tsv').read().splitlines()[1:]]
    return [float(r[0])/3600 for r in L],[float(r[1]) for r in L],[float(r[3]) for r in L]
fig,ax=plt.subplots(figsize=(10,5.2),dpi=110)
st=dict(control=('#222','Unpatched control (junction + controlled orifice), books -3.5 %'),a9=('#1f77b4','A9 patch, books -0.44 %'),a10=('#d62728','A10 patch (held-tide pass), books -0.66 %'),a12b=('#999','A12b try, books -97.7 % (rejected)'))
for n,(c,lab) in st.items():
    t,h,tide=rd(n); ax.plot(t,h,color=c,lw=2.2 if n in('control','a10') else 1.5,ls='--' if n=='a12b' else '-',label=lab)
ax.plot(t,tide,color='#2ca02c',lw=1,ls=':',label='Tide (stage given)')
ax.axvspan(8400/3600,10800/3600,color='#f3e6c8',alpha=.6,lw=0); ax.text(2.37,1.33,'gate reopens\n(rain arriving)',fontsize=9)
ax.annotate('A10 holds the upstream manhole\n0.37-0.45 m above the control',xy=(2.75,1.05),xytext=(3.1,1.2),arrowprops=dict(arrowstyle='->'),fontsize=9)
ax.set_xlim(1.5,4); ax.set_ylim(-0.7,1.6); ax.set_xlabel('Hours into run'); ax.set_ylabel('Head at upstream manhole J0 (m)')
ax.set_title("EXP-2026-708 A12: falling-tide reopening (case V4, K14 pipe 44 m x 0.6 m)\nModelled, SWMM 5.2.4 alone replaying the coupled run's exchange log; FloodSim Core cycle 11, 16 Dec 2026",fontsize=10)
ax.legend(fontsize=8,loc='lower left'); ax.grid(alpha=.3); fig.tight_layout(); fig.savefig('a12-v4-reopening.png')
