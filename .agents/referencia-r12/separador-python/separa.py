"""Uso: python3 separa.py upper|lower arquivo.stl pasta_de_saida

Grava gengiva.stl, um STL por dente, relatorio.json e separacao-claude.json.
O ultimo segue o formato pax-separacao/1 que a tela /clinica/separacao ja le.
"""
import base64
import datetime
import hashlib
import json
import os
import sys

import numpy as np

from leitor import ler
from motor import roda


def grava_stl(caminho, triangulos):
    tipo = np.dtype([('n', '<f4', 3), ('v', '<f4', (3, 3)), ('a', '<u2')])
    a = np.zeros(len(triangulos), tipo)
    a['v'] = triangulos
    n = np.cross(triangulos[:, 1] - triangulos[:, 0], triangulos[:, 2] - triangulos[:, 0])
    a['n'] = n / (np.linalg.norm(n, axis=1, keepdims=True) + 1e-12)
    with open(caminho, 'wb') as f:
        f.write(b'\0' * 80 + np.uint32(len(triangulos)).tobytes() + a.tobytes())


def pax_separacao(arcada, arquivo, rotulos, avisos):
    """Um rotulo por triangulo original, preso a assinatura do STL. Gengiva vira 0."""
    with open(arquivo, 'rb') as f:
        assinatura = hashlib.sha256(f.read()).hexdigest()
    r = np.where(rotulos > 1, rotulos, 0).astype(np.uint8)
    return dict(
        formato='pax-separacao/1', titulo='Separador Claude em Python', origem='separa.py, pacote R12',
        data=datetime.date.today().isoformat(), arcada=arcada, sha256=assinatura, faces=len(r),
        rotulos=base64.b64encode(r.tobytes()).decode(), linha=[], avisos=[str(a)[:200] for a in avisos][:24],
        limites=['Sem gabarito de dentista.', 'Com aviso, uma pessoa confere antes de seguir.'])


def principal():
    arcada, arquivo, destino = sys.argv[1:4]
    os.makedirs(destino, exist_ok=True)
    T = ler(arquivo)
    rotulos, d = roda(T, arcada)
    dentes = [int(f) for f in np.unique(rotulos) if f > 1]
    grava_stl(destino + '/gengiva.stl', T[rotulos == 1])
    for f in dentes:
        grava_stl(f'{destino}/dente_{f}.stl', T[rotulos == f])
    with open(destino + '/relatorio.json', 'w') as f:
        json.dump(dict(arcada=arcada, triangulos=len(T), dentes=dentes, nota=round(float(d['nota']), 1),
                       conferir=[int(x) for x in d['suspeitos']], avisos=d['avisos'], segundos=round(d['t'], 1),
                       rotulo_por_triangulo=rotulos.tolist()), f)
    with open(destino + '/separacao-claude.json', 'w') as f:
        json.dump(pax_separacao(arcada, arquivo, rotulos, d['avisos']), f)
    print(dentes, d['avisos'], round(d['t'], 1), 's')


if __name__ == '__main__':
    principal()
