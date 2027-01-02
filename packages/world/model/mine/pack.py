"""python pack.py OUT MOVE ASSETS : puts what hall.py and move.py made into the files that the app loads.

A point of light `v` is kept as c = sqrt(v / (v + 1)), so that both a dark corner and the stone beside a lamp have enough
steps. Three kinds of light share a picture.
"""
import gzip
import json
import math
import os
import pickle
import struct
import sys

import numpy as np
from PIL import Image
from painted import even, inked, wall
from scipy import ndimage as nd
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components as components

A = np.asarray
#: Which light is where: the first picture is the finer one.
LIGHTS = {'Air': (('cold', 'lamps', 'crew'), ('fire', 'other', 'sky')), 'Song': (('cold', 'lamps', 'right'), ('left', 'middle', 'sky'))}

PENS = {'leaf-left': (.011, .030), 'leaf-right': (.011, .030), 'pick': (.006, .013), 'feather': (.0008, .002)}


def picture(im, name, size, quality, sub='4:2:0'):
    im = Image.fromarray((np.clip(im, 0, 1) * 255).round().astype('u1'))
    if size != im.width:
        im = im.resize((size, size), Image.BOX if im.width % size == 0 else Image.LANCZOS)
    im.save(f'{TO}/{name}.avif', quality=quality, subsampling=sub, speed=3)
    print(f'  {name:14}{size:5} {os.path.getsize(f"{TO}/{name}.avif") // 1000:5} KB')


def squeezed(v):
    return np.sqrt(np.maximum(v, 0) / (np.maximum(v, 0) + 1))


def write(path, head, parts):
    """The same file as every place has (town/data.ts). The normals come as a part of their own, which nobody draws."""
    slots, listed = {}, []
    for i, p in enumerate(parts):
        on = []
        for k in ('P', 'U'):
            lo, hi = p[k].min(0), p[k].max(0)
            step = np.where(hi > lo, (hi - lo) / 65535, 1)
            slots[f'{k}{i}'] = np.round((p[k] - lo) / step).astype('<u2').ravel()
            on.append([lo.tolist(), step.tolist()])
        slots[f'S{i}'] = A(p['S']).astype('u1').ravel()
        slots[f'I{i}'] = A(p['I']).astype('<u4' if len(p['P']) > 65535 else '<u2').ravel()
        listed.append({'name': p['name'], 'sheet': 'none', 'spots': [[0, 0, 0, 0]], 'at': on[0], 'on': on[1], 'live': True})
    at, head = 0, {'place': {**head, 'parts': listed}}
    for k, v in slots.items():
        head[k] = {'at': at, 'type': v.dtype.name, 'size': [len(v)]}
        at += -(-v.nbytes // 4) * 4
    text = json.dumps(head, separators=(',', ':'), ensure_ascii=False).encode()
    text += b' ' * (-len(text) % 4)
    body = b''.join(v.tobytes() + b'\0' * (-v.nbytes % 4) for v in slots.values())
    open(path, 'wb').write(gzip.compress(struct.pack('<I', len(text)) + text + body, 9, mtime=0))
    print(f'  {os.path.basename(path)} {os.path.getsize(path) // 1000} KB')


def part(name, v, n, f, uv, shade):
    """Two parts: the shape, and which way each of its points looks."""
    one = np.zeros((len(v), 2))
    return [dict(name=name, P=v, U=uv, S=np.clip(A(shade) * 255, 0, 255), I=f), dict(name=name + '-way', P=n, U=one, S=one[:, 0], I=[0, 0, 0])]


def eased(v):
    """Inside the third tunnel a boulder leaned into the way, and from the hall it looked like a sack. It goes back into the wall."""
    x, y, z = v.T
    soft = lambda a, lo, hi: (lambda t: t * t * (3 - 2 * t))(np.clip((a - lo) / (hi - lo), 0, 1))
    k = soft(z, -9.0, -7.9) * soft(-z, 6.75, 7.1) * soft(x, 3.55, 3.85) * soft(-x, -5.2, -4.5) * soft(-y, -2.5, -1.9)
    dent = .07 * np.sin(z * 7 + y * 4.1) + .05 * np.sin(y * 9.3 - z * 3.7)
    return np.stack([x + k * (.5 + dent), y, z], 1)


def thins(v, f):
    """Which triangles of the cage belong to an upright bar, and which of them stay. Fewer bars behind her and at her sides,
    so that one sees her from across the hall."""
    _, key = np.unique(np.round(v, 5), axis=0, return_inverse=True)
    key = key.ravel()
    g, n = key[f], key.max() + 1
    _, piece = components(coo_matrix((np.ones(2 * len(g)), (np.r_[g[:, 0], g[:, 1]], np.r_[g[:, 1], g[:, 2]])), (n, n)), directed=False)
    mine = piece[key]
    bar, stays = np.zeros(piece.max() + 1, bool), np.ones(piece.max() + 1, bool)
    for i in range(len(bar)):
        q = v[mine == i]
        d = q.max(0) - q.min(0)
        bar[i] = len(q) and d[1] > .3 and min(d[0], d[2]) < .01
        if bar[i]:
            x, _, z = np.abs((q.max(0) + q.min(0)) / 2)
            stays[i] = not (min(abs(x - .128), abs(x - .026)) < .006 and z > .1 or abs(z - .057) < .006 and x > .2)
    k = mine[f[:, 0]]
    return bar[k] & stays[k], bar[k]


def main():
    parts = []
    for name, (first, second) in LIGHTS.items():
        if not os.path.exists(f'{OUT}/{name}-light.pkl'):
            continue
        rock, things = pickle.load(open(f'{OUT}/{name}-light.pkl', 'rb'))
        low = name.lower()
        if low == 'song':
            rock['v'] = eased(rock['v'])
        parts += part(f'{low}-rock', rock['v'], rock['n'], rock['f'], rock['uv'], np.zeros(len(rock['v'])))
        parts += part(f'{low}-things', things['v'], things['n'], things['f'], things['uv'], things['m'])
        for k, sizes in (('rock', (2048, 1024, 256)), ('things', (1024, 1024, 2048))):
            paint = np.load(f'{OUT}/{name}-{k}-paint.npz')['im'].astype('f4')
            for lights, tail, size, q in ((first, 'a', sizes[0], 49), (second, 'b', sizes[1], 49)):
                im = np.stack([squeezed(np.load(f'{OUT}/{name}-{k}-{g}.npy').astype('f4')) if os.path.exists(f'{OUT}/{name}-{k}-{g}.npy') else np.zeros(paint.shape[:2]) for g in lights], -1)
                picture(im, f'{low}-{k}-{tail}', size, q, '4:4:4')
            # Of the rock only its layers are taken from here. Its stones are painted in the app, from `stone`.
            if k == 'things':
                paint = inked(paint, things['v'], things['f'], things['uv'])
            picture(np.clip(paint, 0, 1)**(1 / 2.2), f'{low}-{k}', sizes[2], 46 if k == 'things' else 60)
    # The stone and the floor are those of the forge, so that one walks in the same world.
    forge = f'{os.path.dirname(os.path.abspath(__file__))}/../../assets/town/forge'
    picture(wall(f'{forge}/cave.avif'), 'stone', 1024, 50)
    picture(even(A(Image.open(f'{forge}/paving.avif').convert('RGB').resize((1024, 1024), Image.LANCZOS), 'f4') / 255), 'floor', 1024, 46)
    d, m = np.load(f'{MOVE}/moving-sheet.npz'), np.load(f'{MOVE}/moving.npz')
    im = (np.clip(d['im'], 0, 1) * (.25 + .75 * np.clip(d['open'], 0, 1))).astype('f4')
    # A finer pen for what is small. The cage is thinner than any pen, so the app itself draws the line around it.
    for i, name in enumerate(m['names']):
        if str(name) in PENS:
            on = m['who'] == i
            im = inked(im, m['v'][on], (np.cumsum(on) - 1)[m['f'][on[m['f']].all(1)]], m['uv'][on], *PENS[str(name)])
    picture(np.clip(im, 0, 1)**(1 / 2.2), 'moving', 1024, 62, '4:4:4')
    picture(d['way'] * .5 + .5, 'moving-way', 1024, 48, '4:4:4')
    # Where they dig has a sheet of its own.
    d, g = np.load(f'{MOVE}/dig-sheet.npz'), np.load(f'{MOVE}/dig.npz')
    im = (np.clip(d['im'], 0, 1) * (.25 + .75 * np.clip(d['open'], 0, 1))).astype('f4')
    picture(np.clip(inked(im, g['v'], g['f'], g['uv']), 0, 1)**(1 / 2.2), 'dig', 768, 46, '4:4:4')
    # The canary's sheets are her two drawings, with their own lines: well, and tired.
    for k in ('bird', 'bird-tired'):
        picture(np.clip(np.load(f'{MOVE}/{k}-sheet.npz')['im'], 0, 1)**(1 / 2.2), k, 1024, 62, '4:4:4')
    for i, name in enumerate(m['names']):
        on = m['who'] == i
        new = np.cumsum(on) - 1
        f = m['f'][on[m['f']].all(1)]
        v = m['v'][on]
        if name == 'gate':
            # Every second bar of her round door goes, so that one sees her face through it.
            bar = np.any([(np.abs(v[:, 0] - x) < .006) & (np.abs(v[:, 2]) < .005) for x in (.073, .146, .219)], 0)
            f = f[~bar[new[f]].all(1)]
        if name == 'cage':
            # Her perch is a little lower, so that the ring of the door is never before her face.
            v = v - np.outer((np.abs(v[:, 1] - .1335) < .012) & (np.abs(v[:, 2]) < .01), (0, .035, 0))
            # Its thin bars are a part of their own, since from afar they get no line of ink, which would hide her.
            thin, bars = thins(v, new[f])
            parts += part('bars', v, m['n'][on], new[f][thin], m['uv'][on], m['m'][on])
            f = f[~bars]
        parts += part(str(name), v, m['n'][on], new[f], m['uv'][on], m['m'][on])
    parts += part('dig', g['v'], g['n'], g['f'], g['uv'], g['m'])
    for k in ('bird', 'bird-tired'):
        b = np.load(f'{MOVE}/{k}.npz')
        # Her shade says which part of her moves with a point.
        parts += part(k, b['v'], b['n'], b['f'], b['uv'], b['tag'] * 20 / 255)
    from places import Air, Song
    r = lambda v: [round(float(q), 3) for q in v]
    air, song = Air(), Song()
    # What stops one: x, z, radius.
    posts = [[*air.cold, .72], [3.42, -2.3, .72], [-5.1, 1.6, .62], [-5.25, 3.4, .45], [-5.35, -.2, .45], [-4.55, 2.55, .45], [5.1, -4.6, .5], [5.25, -6.1, .45], [-4.3, -5.7, .5], [-5., -2.1, .5]]
    head = dict(
        pictures=[], boxes={}, cards=[], numbers=[], cables=[], lamps=[], lights=[],
        floor=dict(side=2, map='none', dry=True, paint='vec3 c=vec3(0.);discard;'),
        mood=dict(day=True, mist=[.05, .04, .08], shade=[1, 1, 1], dark=[1, 1, 1], warm=[1, 1, 1], top=[0, 0, 0]),
        start=[1.85, 3.5, 0], walk=dict(room=[-5.6, 5.4, -6.9, 8.6], posts=posts, boxes=[], solids=[]), gates=[],
        hole=dict(middle=1.6, reach=[1.3] * 24),
        mine=dict(
            lanterns=dict(air=[r(at) for at, _, _ in air.lanterns], crew=[r(at) for at, _, _ in air.crew_lamps], song=[r(at) for at, _, _ in song.lanterns], inner=[r(at) for at, _, _ in song.inner]),
        ),
    )
    write(f'{TO}/place.bin', head, parts)
    print('  all', sum(os.path.getsize(f'{TO}/{f}') for f in os.listdir(TO)) // 1000, 'KB')


if __name__ == '__main__':
    OUT, MOVE, TO = sys.argv[1:4]
    os.makedirs(TO, exist_ok=True)
    main()
