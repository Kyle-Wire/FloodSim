// Core EXP-2026-708 A14: a gated outfall written as a link-level gate in vendored SWMM (no patch): the outfall made
// ungated, the pipe ending at a junction <O>_j (own storage), and a flap-gated stub conduit <O>_j -> <O> of the pipe's
// section ([LOSSES] FlapGate YES). stubInp(inp, { L }) rewrites every "Gated YES" outfall of an .inp text.
export function stubInp(inp, { L = 2 } = {}) {
  const sec = (name) => { const m = inp.match(new RegExp(`\\[${name}\\][^\\n]*\\n((?:;;[^\\n]*\\n)?)`)); return m; };
  const outs = [...inp.matchAll(/^(\S+)(\s+)(\S+)(\s+)(FREE|NORMAL|FIXED|TIDAL|TIMESERIES)([ \t]+\S*[ \t]*)YES[ \t]*$/gm)].map(m => ({ name: m[1], inv: +m[3], line: m[0] }));
  for (const o of outs) {
    // the conduit(s) ending at the outfall: re-point to the junction, copy the first one's section to the stub
    const cre = new RegExp(`^(\\S+)(\\s+)(\\S+)(\\s+)${o.name}(\\s+)(\\S+)`, 'gm'); let first = null;
    const cons = inp.slice(inp.indexOf('[CONDUITS]'), inp.indexOf('[', inp.indexOf('[CONDUITS]') + 1));
    const fixed = cons.replace(cre, (m, n, a, f, b, c, len) => { first ??= n; return `${n}${a}${f}${b}${o.name}_j${c}${len}`; });
    if (!first) continue;
    inp = inp.replace(cons, fixed);
    const xsec = inp.slice(inp.indexOf('[XSECTIONS]'));
    const xs = xsec.match(new RegExp(`^${first}[ \\t]+(\\S+)[ \\t]+(\\S+)[ \\t]+(\\S+)[ \\t]+(\\S+)[ \\t]+(\\S+)`, 'm'));
    const D = +xs[2];
    inp = inp.replace(o.line, o.line.replace(/YES[ \t]*$/, 'NO'));
    inp = inp.replace(/(\[JUNCTIONS\][^\n]*\n(?:;;[^\n]*\n)?)/, `$1${o.name}_j ${o.inv.toFixed(3)} ${(D + 30).toFixed(3)} 0 30 0\n`);
    inp = inp.replace(/(\[CONDUITS\][^\n]*\n(?:;;[^\n]*\n)?)/, `$1${o.name}_g ${o.name}_j ${o.name} ${L} 0.013 0 0 0 0\n`);
    inp = inp.replace(/(\[XSECTIONS\][^\n]*\n(?:;;[^\n]*\n)?)/, `$1${o.name}_g ${xs[1]} ${xs[2]} ${xs[3]} ${xs[4]} ${xs[5]} 1\n`);
    inp = inp.includes('[LOSSES]') ? inp.replace(/(\[LOSSES\][^\n]*\n(?:;;[^\n]*\n)?)/, `$1${o.name}_g 0 0 0 YES\n`) : inp.replace('[XSECTIONS]', `[LOSSES]\n${o.name}_g 0 0 0 YES\n\n[XSECTIONS]`);
    const co = inp.match(new RegExp(`^${o.name}\\s+(\\S+)\\s+(\\S+)\\s*$`, 'm'));
    if (co) inp = inp.replace(/(\[COORDINATES\][^\n]*\n(?:;;[^\n]*\n)?)/, `$1${o.name}_j ${co[1]} ${(+co[2] - 0.5).toFixed(2)}\n`);
  }
  return inp;
}
