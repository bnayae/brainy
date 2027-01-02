"""python hall.py Air|Song OUT STEP : makes one floor of the mine light enough for a phone.

    cut     the stone, fine (a minute)
    light   few triangles, and where each of them lies in the picture
    GROUP   one kind of light, such as `lamps`: how much of it reaches every point (a few minutes each)
    paint   the colours

Each step leaves its work in OUT, so they can be run one after the other. pack.py puts them together.
"""
import pickle
import sys
import time

import mitsuba as mi
import numpy as np

mi.set_variant('llvm_ad_rgb')
mi.set_log_level(mi.LogLevel.Error)
import calm  # noqa: E402
import fast_simplification as fs  # noqa: E402
import places  # noqa: E402
from bake import Sheet, plain_ply, shape, unwrap  # noqa: E402
from shapes import Heap  # noqa: E402
from stone import colour, cut, normals  # noqa: E402

A = np.asarray
SIZE = 2048
T = mi.ScalarTransform4f


def lamp(at, c, power, r):
    return {'type': 'sphere', 'center': [float(v) for v in at], 'radius': r, 'emitter': {'type': 'area', 'radiance': {'type': 'rgb', 'value': [float(v * power) for v in c]}}}


def sky(x, z, y, r, c, power):
    return {'type': 'disk', 'to_world': T().translate([x, y, z]).rotate([1, 0, 0], 90).scale(r), 'emitter': {'type': 'area', 'radiance': {'type': 'rgb', 'value': [float(v * power) for v in c]}}}


def painted(v, n):
    c, _ = colour(v, n, None)
    flat = np.clip((n[:, 1] - .55) / .3, 0, 1) * np.clip((.22 - v[:, 1]) / .1, 0, 1)
    return c * (1 - flat[:, None]) + places.earth(v) * flat[:, None]


def seen(v, f, eyes):
    """Which triangles anybody ever sees from where they may be."""
    s = mi.load_dict({'type': 'scene', 'm': {'type': 'ply', 'filename': plain_ply(OUT + '/seen.ply', v, f), 'face_normals': True}})
    ok = np.zeros(len(f), bool)
    n = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]])
    n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-9
    for w in ((1, 1, 1), (.8, .1, .1), (.1, .8, .1), (.1, .1, .8)):
        w = A(w) / sum(w)
        p = (v[f] * w[None, :, None]).sum(1) + n * .03
        for e in eyes:
            todo = np.nonzero(~ok)[0]
            d = A(e) - p[todo]
            far = np.linalg.norm(d, axis=1)
            r = mi.Ray3f(mi.Point3f(*p[todo].astype('f4').T), mi.Vector3f(*(d / far[:, None]).astype('f4').T))
            r.maxt = mi.Float((far - .02).astype('f4'))
            ok[todo[~A(s.ray_test(r)) & ((d * n[todo]).sum(1) > 0)]] = True
    # And those around them.
    for _ in range(2):
        near = np.zeros(len(v), bool)
        near[f[ok]] = True
        ok |= near[f].any(1)
    return ok


def less(v, f, want, agg=7):
    """The same shape with fewer triangles."""
    v, f = fs.simplify(A(v, 'f4'), A(f, 'i4'), target_count=want, agg=agg)
    return v, f


def main():
    P = getattr(places, NAME)()
    at = f'{OUT}/{NAME}'
    t = time.time()
    if STEP == 'cut':
        v, f = cut(P.room, P.lo, P.hi, P.cell, P.floor, still=P.still)
        n = normals(v, f)
        plain_ply(at + '-rock.ply', v, f, n, painted(v, n))
        h = Heap(True)
        P.still_things(h)
        d = h.done()
        plain_ply(at + '-things.ply', d['v'], d['f'], d['n'], d['c'])
        pickle.dump((v, f), open(at + '-rock.pkl', 'wb'))
    elif STEP == 'light':
        v, f = pickle.load(open(at + '-rock.pkl', 'rb'))
        v, f = less(v, f, 60000)
        keep = seen(v, f, P.eyes())
        print('  seen', keep.mean().round(3))
        f = f[keep]
        some, f = np.unique(f, return_inverse=True)
        v, f = v[some], f.reshape(-1, 3)
        v, f = less(v, f, P.triangles)
        n = normals(v, f)
        who, ix, uv = unwrap(v, f, SIZE)
        rock = dict(v=v[who], n=n[who], f=ix, uv=uv)
        h = Heap(False)
        P.still_things(h)
        d = h.done()
        # What stands on the ground has no foot that anybody sees.
        who, ix, uv = unwrap(d['v'], d['f'], SIZE, 4, d['n'])
        pickle.dump((rock, dict(v=d['v'][who], n=d['n'][who], f=ix, uv=uv, m=d['m'][who])), open(at + '-light.pkl', 'wb'))
    else:
        fine = {'type': 'scene', 'rock': shape(at + '-rock.ply'), 'things': shape(at + '-things.ply')}
        whole = mi.load_dict(fine)
        lit = mi.load_dict({**fine, **P.emitters(lamp, sky, (STEP,))}) if STEP != 'paint' else None
        for k, d, far in zip(('rock', 'things'), pickle.load(open(at + '-light.pkl', 'rb')), (.30, .035)):
            s = Sheet(d['v'], d['n'], d['f'], d['uv'], SIZE, OUT)
            one = mi.load_dict({'type': 'scene', 'm': fine[k]})
            ok = s.onto(one, far)
            paint = np.where(ok[:, None], s.paint, .3)
            if STEP == 'paint':
                im, on = s.whole(paint)
                no, _ = s.whole(s.hn)
                np.savez(f'{at}-{k}-paint.npz', im=im.astype('f2'), no=no.astype('f2'), on=on)
                print('  ', k, 'points', len(s.p), 'found', ok.mean().round(3))
                continue
            e = s.light(lit, paint, SPP)
            im, _ = s.whole(e)
            q = np.load(f'{at}-{k}-paint.npz')
            im = calm.denoise(np.repeat(im, 3, 2), q['im'].astype('f4').clip(0, 1), q['no'].astype('f4'))[..., 0]
            np.save(f'{at}-{k}-{STEP}.npy', im.astype('f2'))
            print('  ', k, 'light', float(e.mean()), 'most', float(e.max()))
    print(NAME, STEP, round(time.time() - t), 'seconds')


if __name__ == '__main__':
    NAME, OUT, STEP = sys.argv[1:4]
    SPP = int(sys.argv[4]) if len(sys.argv) > 4 else 40
    main()
