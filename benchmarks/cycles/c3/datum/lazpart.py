"""Read parts of a remote LAZ file: LAZ is stored in independent chunks (50,000 points), so only those near a gauge are fetched.
The header, chunk table and first point of every chunk (stored raw) come first; HTTP ranges, every byte cached on disk."""
import io, os, re, struct, time, hashlib
import numpy as np, lazrs

class Part:
    def __init__(s, url, cache, session):
        s.u, s.S = url, session; s.c = os.path.join(cache, 'part', hashlib.sha256(url.encode()).hexdigest()[:16]); os.makedirs(s.c, exist_ok=True); s.bytes = 0
        h = s.get([(0, 375)])[0]; s.off = struct.unpack('<I', h[96:100])[0]; s.fmt = h[104] & 63; s.rl = struct.unpack('<H', h[105:107])[0]
        s.n = struct.unpack('<Q', h[247:255])[0] if h[25] >= 4 else struct.unpack('<I', h[107:111])[0]
        s.sc = np.array(struct.unpack('<6d', h[131:179])); q = struct.unpack('<4d', h[179:211]); s.bbox = (q[1], q[3], q[0], q[2]); hs, nv = struct.unpack('<H', h[94:96])[0], struct.unpack('<I', h[100:104])[0]
        v = s.get([(0, s.off + 8)])[0]; p = hs; s.vlr = None
        for _ in range(nv):
            uid, rid, ln = v[p + 2:p + 18].rstrip(b'\0'), *struct.unpack('<HH', v[p + 18:p + 22])
            if uid == b'laszip encoded' and rid == 22204: s.vlr = lazrs.LazVlr(v[p + 54:p + 54 + ln])
            p += 54 + ln
        ct = struct.unpack('<q', v[s.off:s.off + 8])[0]; t = s.get([(ct, ct + 8)])[0]; nc = struct.unpack('<II', t)[1]
        # the table sits at the end of the file; ask for a generous piece of it
        raw = s.get([(ct, ct + 8 + nc * 12)])[0]
        s.table = [(int(a), int(b)) for a, b in lazrs.read_chunk_table_only(io.BytesIO(raw), s.vlr)]; s.start = s.off + 8 + np.r_[0, np.cumsum([b for _, b in s.table])][:-1]
        size = int(s.vlr.chunk_size()); s.count = [a if 0 < a < 2**31 else size for a, _ in s.table]; s.count[-1] = s.n - sum(s.count[:-1])

    def get(s, rg):
        """bytes [a, b) of each range, cached"""
        f = lambda a, b: os.path.join(s.c, f'{a}-{b}'); need = [r for r in rg if not os.path.exists(f(*r))]
        for k0 in range(0, len(need), 60):
            part = need[k0:k0 + 60]; last = None
            for k in range(40):
                try:
                    r = s.S.get(s.u, headers={'Range': 'bytes=' + ','.join(f'{a}-{b - 1}' for a, b in part)}, timeout=180); last = r.status_code
                    if last == 206:
                        b = r.content; s.bytes += len(b)
                        if len(part) == 1: got = {part[0]: b}
                        else:
                            got, i = {}, 0
                            while (m := re.compile(rb'Content-Range: bytes (\d+)-(\d+)/\d+\r\n\r\n', re.I).search(b, i)):
                                a0, b0 = int(m[1]), int(m[2]) + 1; got[(a0, b0)] = b[m.end():m.end() + b0 - a0]; i = m.end() + b0 - a0
                        if all(p in got or len(part) == 1 for p in part):
                            for q, d in got.items(): open(f(*q), 'wb').write(d)
                            break
                        last = 'ranges merged by the server'
                    if last == 404: raise FileNotFoundError(s.u)
                except FileNotFoundError: raise
                except Exception as e: last = repr(e)[:120]
                time.sleep(6)
            else: raise RuntimeError(f'{s.u}: {last}')
        return [open(f(*r), 'rb').read() for r in rg]

    def firsts(s):
        """x, y, GPS time of the first point of every chunk"""
        b = s.get([(int(a), int(a) + s.rl) for a in s.start]); g = 22 if s.fmt >= 6 else 20; o = []
        for d in b: X, Y = struct.unpack('<2i', d[:8]); o.append((X * s.sc[0] + s.sc[3], Y * s.sc[1] + s.sc[4], struct.unpack('<d', d[g:g + 8])[0]))
        return np.array(o)

    def chunk(s, i):
        """x, y, z, class, GPS time, point source id of every point of chunk i"""
        a, l = int(s.start[i]), s.table[i][1]; d = s.get([(a, a + l)])[0]; n = s.count[i]; out = np.zeros(n * s.rl, np.uint8)
        lazrs.decompress_points_with_chunk_table(np.frombuffer(d, np.uint8), s.vlr.record_data(), out, [(n, l)]); r = out.reshape(n, s.rl)
        v = lambda k, t: r[:, k:k + np.dtype(t).itemsize].copy().view(t).ravel(); X = [v(4 * k, '<i4') * s.sc[k] + s.sc[3 + k] for k in range(3)]
        six = s.fmt >= 6; return np.c_[X[0], X[1], X[2], (r[:, 16] if six else r[:, 15] & 31).astype(float), v(22 if six else 20, '<f8'), v(20 if six else 18, '<u2').astype(float)]
