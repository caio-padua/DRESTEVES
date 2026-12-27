"""Geometry-only ruler. Inputs stay outside the repository; no patient data is bundled.

Concave-edge candidates are a geometric heuristic, not a dentist's cervical margin.
Distance is between sampled polylines, with a maximum target sampling error of 0.05 mm.
"""
import argparse
import json
from pathlib import Path
import numpy as np
from scipy.spatial import cKDTree


def stl(path):
    raw = Path(path).read_bytes()
    count = int.from_bytes(raw[80:84], 'little')
    if len(raw) != 84 + count * 50:
        raise ValueError('Binary STL required')
    dtype = np.dtype([('normal', '<f4', 3), ('vertices', '<f4', (3, 3)), ('attr', '<u2')])
    return np.frombuffer(raw[84:], dtype)['vertices'].astype(float)


def shared_edges(triangles):
    vertices, ids = np.unique(np.round(triangles.reshape(-1, 3), 4), axis=0, return_inverse=True)
    ids = ids.reshape(-1, 3)
    edges = np.sort(np.concatenate([ids[:, [0, 1]], ids[:, [1, 2]], ids[:, [2, 0]]]), axis=1)
    faces = np.tile(np.arange(len(triangles)), 3)
    keys = edges[:, 0].astype(np.int64) * len(vertices) + edges[:, 1]
    order = np.argsort(keys, kind='stable')
    keys, edges, faces = keys[order], edges[order], faces[order]
    starts = np.r_[0, np.flatnonzero(keys[1:] != keys[:-1]) + 1]
    ends = np.r_[starts[1:], len(keys)]
    pairs = starts[(ends - starts) == 2]
    return vertices[edges[pairs]], faces[pairs], faces[pairs + 1]


def bend(triangles, a, b):
    centers = triangles.mean(axis=1)
    normals = np.cross(triangles[:, 1] - triangles[:, 0], triangles[:, 2] - triangles[:, 0])
    normals /= np.maximum(np.linalg.norm(normals, axis=1, keepdims=True), 1e-12)
    delta = centers[b] - centers[a]
    return np.sum((normals[b] - normals[a]) * delta, axis=1) / np.maximum(np.sum(delta * delta, axis=1), 1e-12)


def samples(edges):
    points = []
    for a, b in edges:
        count = max(1, int(np.ceil(np.linalg.norm(b - a) / 0.1)))
        points.append(a + np.linspace(0, 1, count + 1)[:, None] * (b - a))
    return np.concatenate(points) if points else np.empty((0, 3))


def measure(triangles, labels):
    if len(labels) != len(triangles):
        raise ValueError('One label per original triangle is required')
    edges, a, b = shared_edges(triangles)
    lengths = np.linalg.norm(edges[:, 1] - edges[:, 0], axis=1)
    curvature = bend(triangles, a, b)
    # Fixed geometric threshold, identical for both separators. Not a clinical cutoff.
    valley = curvature < -0.3
    target = samples(edges[valley])
    tree = cKDTree(target) if len(target) else None
    rows = []
    for tooth in sorted(set(labels) - {0}):
        boundary = ((labels[a] == tooth) & (labels[b] == 0)) | ((labels[b] == tooth) & (labels[a] == 0))
        points = samples(edges[boundary])
        distance = tree.query(points)[0] if tree is not None and len(points) else None
        rows.append(dict(tooth=int(tooth), boundaryEdges=int(boundary.sum()), lengthMm=round(float(lengths[boundary].sum()), 3),
                         nearValleyLengthMm=round(float(lengths[boundary & valley].sum()), 3),
                         medianMm=None if distance is None else round(float(np.median(distance)), 3),
                         p95Mm=None if distance is None else round(float(np.quantile(distance, 0.95)), 3),
                         zRangeMm=None if not len(points) else round(float(np.ptp(points[:, 2])), 3)))
    return dict(origin='MEDIDO', reference='Candidate concave edges of the original scan; NOT a clinical margin',
                geometricThresholdPerMm=-0.3, maxTargetSamplingErrorMm=0.05, candidateEdges=int(valley.sum()), teeth=rows)


def self_test():
    # Upward normals on a valley and the same faces flipped into a ridge.
    points = np.array([[[-1, 0, 1], [0, 0, 0], [0, 1, 0]], [[0, 0, 0], [1, 0, 1], [0, 1, 0]]], dtype=float)
    _, a, b = shared_edges(points)
    assert len(a) == 1 and bend(points, a, b)[0] < 0
    ridge = points.copy(); ridge[:, :, 2] *= -1
    assert bend(ridge, a, b)[0] > 0
    result = measure(points, np.array([11, 0]))
    assert result['teeth'][0]['p95Mm'] == 0
    assert result['teeth'][0]['lengthMm'] == 1
    assert measure(ridge, np.array([11, 0]))['teeth'][0]['p95Mm'] is None
    print('PASS: valley, ridge, known boundary, absent reference')


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--self-test', action='store_true')
    parser.add_argument('--stl')
    parser.add_argument('--labels')
    parser.add_argument('--output')
    args = parser.parse_args()
    if args.self_test:
        self_test()
    else:
        result = measure(stl(args.stl), np.fromfile(args.labels, dtype=np.uint8))
        Path(args.output).write_text(json.dumps(result, indent=2))
