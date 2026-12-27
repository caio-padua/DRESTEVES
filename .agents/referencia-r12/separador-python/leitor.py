"""Le STL binario ou texto. Devolve triangulos (n, 3, 3) em milimetros, na ordem do arquivo."""
import re
import numpy as np


def ler(caminho):
    with open(caminho, 'rb') as f:
        b = f.read()
    n = int.from_bytes(b[80:84], 'little')
    if len(b) == 84 + 50 * n:
        tipo = np.dtype([('n', '<f4', 3), ('v', '<f4', (3, 3)), ('a', '<u2')])
        return np.frombuffer(b[84:], tipo)['v'].astype(float)
    v = np.array(re.findall(rb'vertex\s+(\S+)\s+(\S+)\s+(\S+)', b), dtype=float)
    return v.reshape(-1, 3, 3)
