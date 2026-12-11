import numpy as np
from aoa import AOA
def test_inside_and_outside():
    rng = np.random.default_rng(0); X = rng.normal(size=(50, 3)); a = AOA(X)
    assert a.label(X[:1])[0][0] == "tested_here"
    assert a.label([[8, 8, 8]])[0][0] == "unlike_tested"
def test_scale_free():
    rng = np.random.default_rng(1); X = rng.normal(size=(30, 2)); a = AOA(X); b = AOA(X * [1, 1000])
    assert np.allclose(a.di(X[:5]), b.di(X[:5] * [1, 1000]))
