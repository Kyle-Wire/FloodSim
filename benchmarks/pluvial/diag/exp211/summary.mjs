import fs from 'fs';
const D='C:/Users/kylew/FloodSim-pond3/benchmarks/pluvial/diag/exp211/';
const jobs=['w-T035','w-T070','w-T100','w-T070dry','l-T070','w-S','w-free'];
const rows=[];
for(const j of jobs){ if(!fs.existsSync(D+j+'.json')){rows.push({job:j,missing:true});continue;}
 const J=JSON.parse(fs.readFileSync(D+j+'.json','utf8')); const i=J.info||J; const e=i.exp211||{};
 const f=e.floodnet_10mm||{}; const sb=i.surface_books_m3||{}; const sc=i.swmm_continuity||{};
 rows.push({job:j,peak_low_in:e.max_depth_at_low_app_in,coarse_in:e.max_depth_coarse_cell_in,reading_in:e.datum_reading_app_in,t_max_s:e.t_max_s,
  on_s:f.first_above_s,peak_s:f.peak_s,off_s:f.first_below_after_peak_s,onset_to_peak_min:f.onset_to_peak_min,drain_min:f.drain_min,min_above:f.minutes_above,
  street_floods:e.outlet_street_floods,grate_back_m3:e.grate_backflow_m3&&Math.round(e.grate_backflow_m3.grate_backVol_m3),
  overflow_ret_m3:e.grate_backflow_m3&&e.grate_backflow_m3.overflow_returned_m3,
  rain_m3:sb.rain_in&&Math.round(sb.rain_in),books_err_m3:sb.closing_error_m3,books_err_pct:sb.closing_error_pct,
  swmm_err_pct:sc.errorPct,unbooked_m3:i.swmm_unbooked_stage_fill_m3});
}
const out=process.argv[2];
if(out){fs.writeFileSync(out,JSON.stringify(rows,null,1));}
for(const r of rows) console.log(JSON.stringify(r));
