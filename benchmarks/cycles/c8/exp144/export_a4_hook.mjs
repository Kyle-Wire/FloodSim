// FloodSim/EXP-2026-144 A4 export, as used 19 Dec (run FLOOD-PHL-20261219-0014): export_a4.mjs opened the project on SwiftShader and
// clicked Run, but on CPU the app's 12 h warm-up fill (its own solver) never ends, so run.solver is never built. This evaluates one
// expression in that page over its DevTools port (port from <user-data-dir>/DevToolsActivePort; set PORT=, default as used): used to
// hook GPUSolver.prototype.advance/frame/setInletRates and InflowLinks.prototype.step so the live warm-up solver and inflow links
// are kept on window.__a4. No level read.
const list = await (await fetch(`http://127.0.0.1:${process.env.PORT || 52022}/json`)).json();
const t = list.find(x => x.type === 'page' && x.url.includes('map.html')); const ws = new WebSocket(t.webSocketDebuggerUrl);
await new Promise(r => ws.onopen = r); let id = 0; const pend = new Map(); ws.onmessage = (m) => { const d = JSON.parse(m.data); if (pend.has(d.id)) { pend.get(d.id)(d); pend.delete(d.id); } };
const ev = (e) => new Promise(r => { const i = ++id; pend.set(i, r); ws.send(JSON.stringify({ id: i, method: 'Runtime.evaluate', params: { expression: e, returnByValue: true, awaitPromise: true } })); });
const q = await Promise.race([ev(process.argv[2]), new Promise(r => setTimeout(() => r("timeout"), 20000))]);
console.log(JSON.stringify(q?.result?.result?.value ?? q).replace(/-?\d+(\.\d+)?\s?m(?![³²\w\/])/g, '# m')); process.exit(0);
