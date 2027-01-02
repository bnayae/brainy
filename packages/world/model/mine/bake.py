"""Light shapes for a phone from fine ones: few triangles, a place for each of them in a picture, and in that picture the paint
of the fine shape and how much light reaches it, one light after the other.

Mitsuba 3 works the light out and Open Image Denoise smooths it; xatlas lays the triangles out. None of them is in the app.
"""
import numpy as np
import xatlas
from scipy import ndimage as nd

A = np.asarray


def unwrap(v, f, size, pad=5, n=None, texels=0., turns=2):
    """A place in a picture for every triangle. Points at the edge of a piece are there more than once."""
    at = xatlas.Atlas()
    at.add_mesh(A(v, 'f4'), A(f, 'u4'), A(n, 'f4') if n is not None else None)
    co, po = xatlas.ChartOptions(), xatlas.PackOptions()
    co.max_iterations = turns
    co.normal_deviation_weight = 1.2
    co.max_cost = 3.
    po.resolution, po.padding, po.bilinear, po.texels_per_unit, po.create_image = size, pad, True, texels, False
    at.generate(co, po)
    who, ix, uv = at[0]
    print(f'  {len(f)} triangles, {at.chart_count} pieces, {at.width} x {at.height}, {at.atlas_count} sheets, {float(np.max(at.utilization)):.2f} full, {at.texels_per_unit:.0f} points a metre')
    return who, ix, uv


def plain_ply(path, v, f, n=None, c=None):
    names = ['x', 'y', 'z'] + (['nx', 'ny', 'nz'] if n is not None else []) + (['r', 'g', 'b'] if c is not None else [])
    a = np.empty(len(v), np.dtype([(k, '<f4') for k in names]))
    for k, q in (('xyz', v), (('nx', 'ny', 'nz'), n), ('rgb', c)):
        if q is not None:
            for i in range(3):
                a[k[i]] = A(q)[:, i]
    u = np.empty(len(f), np.dtype([('n', 'u1'), ('i', '<i4', (3,))]))
    u['n'], u['i'] = 3, f
    head = f'ply\nformat binary_little_endian 1.0\nelement vertex {len(v)}\n' + ''.join(f'property float {k}\n' for k in names) + f'element face {len(f)}\nproperty list uchar int vertex_indices\nend_header\n'
    with open(path, 'wb') as o:
        o.write(head.encode() + a.tobytes() + u.tobytes())
    return path


def shape(path, colours=True):
    """Something to be lit, from both of its sides."""
    paint = {'type': 'mesh_attribute', 'name': 'vertex_color'} if colours else {'type': 'rgb', 'value': [.5, .5, .5]}
    return {'type': 'ply', 'filename': path, 'bsdf': {'type': 'twosided', 'b': {'type': 'diffuse', 'reflectance': paint}}}


class Sheet:
    """A picture that lies on a light shape. Every point of it knows where it is in the world."""

    def __init__(self, v, n, f, uv, size, tmp):
        import drjit as dr
        import mitsuba as mi
        self.size = size
        flat = np.c_[uv, np.zeros(len(uv))]
        # Looked at from above, the picture itself says which triangle each of its points is in.
        s = mi.load_dict({'type': 'scene', 'm': {'type': 'ply', 'filename': plain_ply(tmp + '/uv.ply', flat, f), 'face_normals': True}})
        k = (np.arange(size) + .5) / size
        x, y = (q.ravel().astype('f4') for q in np.meshgrid(k, k))
        hit = s.ray_intersect_preliminary(mi.Ray3f(mi.Point3f(x, y, 1), mi.Vector3f(0, 0, -1)), coherent=True)
        on = A(hit.is_valid())
        tri, b = A(hit.prim_index).astype(int), A(hit.prim_uv)
        b = b if b.shape[0] == len(x) else b.T
        self.at = np.nonzero(on)[0]
        t, b = tri[self.at], b[self.at]
        w = np.c_[1 - b.sum(1), b]
        self.p = (A(v)[f[t]] * w[..., None]).sum(1).astype('f4')
        q = (A(n)[f[t]] * w[..., None]).sum(1)
        self.n = (q / (np.linalg.norm(q, axis=1, keepdims=True) + 1e-9)).astype('f4')
        self.tri = t
        dr.flush_malloc_cache()

    def onto(self, scene, far):
        """From every point to the fine shape over or under it, not further than `far`."""
        import mitsuba as mi
        o = self.p + self.n * far
        r = mi.Ray3f(mi.Point3f(*o.T), mi.Vector3f(*-self.n.T))
        r.maxt = mi.Float(2.2 * far)
        si = scene.ray_intersect(r)
        ok_ = si.is_valid()
        ok = A(ok_)
        m = A(si.sh_frame.n)
        m = m if m.shape[0] == len(ok) else m.T
        h = A(si.p)
        h = h if h.shape[0] == len(ok) else h.T
        m = np.where((m * self.n).sum(1)[:, None] < 0, -m, m)
        # A fine shape that looks elsewhere isn't the one that is meant.
        ok &= (m * self.n).sum(1) > .25
        self.hp, self.hn = np.where(ok[:, None], h, self.p), np.where(ok[:, None], m, self.n)
        self.ok = ok
        a = A(si.shape.eval_attribute_3('vertex_color', si, ok_))
        a = a if a.shape[0] == len(ok) else a.T
        self.paint = np.where(ok[:, None], a, 0)
        return ok

    def light(self, scene, paint, spp=48, depth=6, seed=0, most=6.):
        """How much light reaches every point. The scene holds one kind of light only, and it is white."""
        import drjit as dr
        import mitsuba as mi
        it = mi.load_dict({'type': 'path', 'max_depth': depth})
        o = mi.Point3f(*(self.hp + self.hn * .012).astype('f4').T)
        r = mi.Ray3f(o, mi.Vector3f(*-self.hn.astype('f4').T))
        total = np.zeros(len(self.hp))
        for k in range(spp):
            sm = mi.load_dict({'type': 'independent'})
            sm.seed(seed * 1000 + k, len(self.hp))
            c = it.sample(scene, sm, r)[0]
            total += np.minimum(A(mi.luminance(c)), most)
            del c, sm
        dr.flush_malloc_cache()
        return total / spp / np.maximum(paint @ (.2126, .7152, .0722), .02)

    def whole(self, values, spread=6, rest=0.):
        """The picture, and around every piece a little more of its edge, so that no seam shows."""
        values = A(values, 'f4')
        many = values.reshape(len(values), -1).shape[1]
        im = np.full((self.size**2, many), rest, 'f4')
        im[self.at] = values.reshape(len(values), -1)
        on = np.zeros(self.size**2, bool)
        on[self.at] = True
        on = on.reshape(self.size, self.size)
        im = im.reshape(self.size, self.size, many)
        d, (i, j) = nd.distance_transform_edt(~on, return_indices=True)
        return im[i, j], on
