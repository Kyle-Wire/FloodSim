import json, sys, os, time, urllib.request, datetime as dt, concurrent.futures as cf
ST = {"8518750":"The Battery","8516945":"Kings Point","8531680":"Sandy Hook"}
def months():
    y,m=2021,1
    while (y,m)<=(2026,11):
        a=dt.date(y,m,1); b=(dt.date(y+(m==12),m%12+1,1)-dt.timedelta(days=1)); yield a,b
        y,m=(y+(m==12),m%12+1)
def get(st,prod,a,b):
    f=f"coops/{st}_{prod}_{a:%Y%m}.json"
    if os.path.exists(f) and os.path.getsize(f)>200: return f
    u=(f"https://api.tidesandcurrents.noaa.gov/api/prod/datagetter?begin_date={a:%Y%m%d}&end_date={b:%Y%m%d}&station={st}"
       f"&product={prod}&datum=NAVD&units=metric&time_zone=gmt&format=json&application=research")
    for k in range(4):
        try:
            d=urllib.request.urlopen(u,timeout=60).read()
            open(f,"wb").write(d); return f
        except Exception as e: time.sleep(2+3*k); err=e
    print("FAIL",f,err); return None
jobs=[(s,p,a,b) for s in ST for p in ("water_level","predictions") for a,b in months()]
with cf.ThreadPoolExecutor(6) as ex: r=list(ex.map(lambda j:get(*j),jobs))
print(sum(x is not None for x in r),"of",len(jobs))
