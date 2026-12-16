"""Export the EXP-2026-603 crop (lip-profile-crop.npz) to JSON for benchmarks/slr/sandbox/hollow.mjs (EXP-2026-605)."""
import json, numpy as np
d = np.load("benchmarks/slr/results/lip-profile-crop.npz")
z = d["z"]; json.dump(dict(ny=int(z.shape[0]), nx=int(z.shape[1]), z=[round(float(v), 3) for v in z.ravel()],
                          hollow=[int(v) for v in d["hollow"].ravel()], lake=[int(v) for v in d["lake_before"].ravel()]),
                     open("benchmarks/slr/results/lip-profile-crop.json", "w"))
print(z.shape)
