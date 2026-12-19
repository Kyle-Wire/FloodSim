# FloodSim/EXP-2026-146 A1 (c): regional bankfull curves -> D_bf, W_bf at the 4 gauges; DEM mean depth at each site's own W_bf
# (bank146.py, rule 408058b); carve = max(0, D_bf - DEM mean depth). CPU, no gauge level, no comparison with e.
#   python curves146.py <ground dir> <work dir>     (A4_DIR set for Red Clay, as for bank146.py)
import sys, os, json, math, subprocess
HERE = os.path.dirname(os.path.abspath(__file__)); G, WK = sys.argv[1], sys.argv[2]; FT, MI2 = 0.3048, 2.589988
CUR = {
 'Piedmont': {'cite': 'Cinotto, P.J., 2003, Development of regional curves of bankfull-channel geometry and discharge for streams in the non-urban, '
                      'Piedmont Physiographic Province, Pennsylvania and Maryland: USGS Water-Resources Investigations Report 03-4014.',
              'doi': 'https://doi.org/10.3133/wri034014', 'pdf': 'https://pubs.usgs.gov/wri/2003/4014/wri20034014.pdf',
              'D': (0.912, 0.339), 'W': (13.6, 0.469), 'R2_D': 0.72, 'R2_W': 0.80, 'n': 14, 'DA_range_mi2': [2.6, 102],
              'where': 'figures 18 (width) and 19 (mean depth), report pp. 23-24 (PDF pages 29-30); equations printed on the figures as y = a x^b, y in ft, x = drainage area in mi2',
              'band': 'no standard error is printed. Figure 19 shows a 95-percent CONFIDENCE interval (of the mean curve, not of an individual site); read by eye at about 50 mi2 it is about +-10 percent. '
                      'The 14 site points at 38-62 mi2 scatter from about 2.3 to 4.4 ft (read from the figure), so an individual-site band is much wider, roughly +-30 percent.',
              'band_frac_mean': 0.10, 'band_frac_site_eye': 0.30,
              'DA_range_how': 'from figures 17-19 (Table 1 text partly unreadable in the PDF): smallest point about 2.6 mi2, largest about 102 mi2 (Big Pipe Creek at Bruceville)'},
 'Coastal Plain': {'cite': 'Krstolic, J.L., and Chaplin, J.J., 2007, Bankfull regional curves for streams in the non-urban, non-tidal Coastal Plain '
                           'Physiographic Province, Virginia and Maryland: USGS Scientific Investigations Report 2007-5162.',
              'doi': 'https://doi.org/10.3133/sir20075162', 'pdf': 'https://pubs.usgs.gov/sir/2007/5162/pdf/SIR2007-5162.pdf',
              'D': (1.145, 0.27345), 'W': (10.4459, 0.36543), 'R2_D': 0.871, 'R2_W': 0.890, 'n': 20, 'DA_range_mi2': [0.28, 113],
              'where': 'Table 6 (report p. 15): D = 1.145*(DA)^0.27345, W = 10.4459*(DA)^0.36543, ft and mi2; residual standard error (natural log) 0.190 for D (18.1 percent), 0.232 for W (23.1 percent)',
              'se_ln_D': 0.190, 'se_ln_W': 0.232,
              'band': '95-percent prediction interval for an individual site, approximated as exp(+-1.96 x 0.190 x sqrt(1 + 1/20)) (leverage of the site drainage area ignored)',
              'DA_range_how': 'opening text of the report: drainage areas ranging from 0.28 to 113 square miles',
              'other_curves_in_report': 'Maryland D = 1.008 (DA)^0.317, Virginia D = 1.184 (DA)^0.227 (figure in the report, earlier studies); the combined Table 6 curve is used'},
}
NJ = 'no New Jersey Coastal Plain bankfull curve from USGS or NJ opened (not searched beyond these two reports)'
SITES = [('01467048', 'RT-3 01467048 A area g100', 'Piedmont'), ('01480015', 'RT-3 01480015 A join tide area held', 'Piedmont'),
         ('01408029', 'RT-3 01408029 A', 'Coastal Plain'), ('01410784', 'RT-3 01410784 A peaks rising area', 'Coastal Plain')]
P = os.path.join(os.path.expanduser('~'), 'Documents', 'FloodSim Projects')
bf = json.load(open(os.path.join(HERE, 'bankfull146.json'), encoding='utf-8')); rows = {r['site']: r for r in bf['sites']}
for sid, proj, prov in SITES:
    c = CUR[prov]; r = rows[sid]; DA = r['drainage_area_mi2']; inside = c['DA_range_mi2'][0] <= DA <= c['DA_range_mi2'][1]
    D = c['D'][0] * DA ** c['D'][1] * FT; W = c['W'][0] * DA ** c['W'][1] * FT
    if prov == 'Coastal Plain':
        f = math.exp(1.96 * c['se_ln_D'] * math.sqrt(1 + 1 / c['n'])); band = [round(D / f, 3), round(D * f, 3)]; bhow = 'approx. 95-percent prediction interval (Table 6 residual SE)'
    else:
        band = [round(D * (1 - c['band_frac_site_eye']), 3), round(D * (1 + c['band_frac_site_eye']), 3)]; bhow = 'about +-30 percent, read by eye from the site scatter in figure 19 (the printed band is a +-10 percent confidence interval of the mean)'
    out = os.path.join(WK, f'bank-site-{sid}.json')
    subprocess.run([sys.executable, os.path.join(HERE, 'bank146.py'), G, out, f'{W:.2f}'], check=True, stdout=subprocess.DEVNULL)
    b = next(s for s in json.load(open(out, encoding='utf-8'))['sites'] if s['project'] == proj)
    carve = max(0.0, D - b['dem_mean_depth_m']); carve_band = [round(max(0.0, x - b['dem_mean_depth_m']), 3) for x in band]
    r.update(curve=c['cite'], curve_doi=c['doi'], curve_pdf=c['pdf'], curve_where=c['where'], D_bf_m=round(D, 3), D_bf_band_m=band, D_bf_band_how=bhow,
             W_bf_m=round(W, 2), R2_D=c['R2_D'], curve_n=c['n'], curve_DA_range_mi2=c['DA_range_mi2'], DA_inside_curve_range=inside,
             dem_mean_depth_at_curve_Wbf_m=b['dem_mean_depth_m'], dem_mean_depth_cells_at_curve_Wbf=b['mean_cells'], dem_depth_below_bank_at_curve_Wbf_m=b['dem_depth_below_bank_m'],
             carve_m=round(carve, 3), carve_band_m=carve_band, why_no_curve=None)
    print(sid, prov, 'DA', DA, 'mi2 | D_bf', round(D, 3), band, '| W_bf', round(W, 2), '| DEM mean depth', b['dem_mean_depth_m'], '| carve', round(carve, 3), carve_band)
bf['curves'] = {k: {kk: vv for kk, vv in v.items()} for k, v in CUR.items()}; bf['nj_coastal_plain_curve'] = NJ
bf['curves_wanted'] = 'read 19 Dec on THE-COW after Kyle\'s OK to download the two PDFs (see curves)'
bf['carve_rule'] = '408058b: carve = max(0, D_bf - DEM mean depth), DEM mean depth taken at the site\'s own curve W_bf'
bf['runs'].append(os.environ.get('SPARC_RUN_ID', '') + ' (curves, carve)')
json.dump(bf, open(os.path.join(HERE, 'bankfull146.json'), 'w', encoding='utf-8'), indent=1)
