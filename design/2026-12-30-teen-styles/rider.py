"""The night rider, rendered small and then turned into pixels by pixel.py."""
import os, sys, math; C = os.environ.get("CITY", "../2026-12-29-first-screens/city"); sys.path.insert(0, C)
import kit as K, hero as HM, bpy
from cast import *
K.VIEW = "Standard"; K.reset(); K.sky(20, 215, .3, .03, .3, "#ffb070", 1.5)
HM.POSES["ride"] = dict(hip=(0, .10, .80), chest=(.03, -.08, 1.12), neck=(.04, -.16, 1.27), head=(.05, -.22, 1.45), shL=(.215, -.02, 1.24), shR=(-.195, -.12, 1.21), elL=(.44, .10, 1.22), haL=(.62, .02, 1.42), elR=(-.42, -.18, 1.10), haR=(-.60, -.32, .98), handL="soft", handR="soft", knL=(.26, -.10, .50), knR=(-.26, -.16, .47), ftL=(.40, .06, .19), ftR=(-.42, -.06, .19), dirL=.9, dirR=.5, look=-.55, nod=.05)
HM.hero("ride", (0, 0, .12), .62, 1.0, hoodie="#ff2f6e", sleeves="#22204a", pants="#3a2a8c", bag="#ffd21f")
R = Matrix.Rotation(.62, 4, "Z"); obs = []
def bdf(P): x, y = P[..., 0], P[..., 1]; q = np.hypot(np.maximum(np.abs(x) - .60, 0), y); lift = .10 * np.maximum(0, np.abs(x) - .52) ** 1.4 * 3; return np.maximum(q - .165, np.abs(P[..., 2] - lift) - .032)
bd = solid("board", bdf, V3(-.9, -.25, -.12), V3(.9, .25, .16), plain("#4a2fd8", .3, coat=1.0), .009); obs.append(bd)
for y in (-1, 1): obs.append(tube([(x, y * .160, -.02) for x in np.linspace(-.62, .62, 20)], .020, light("#19e6ff", 3), "edge"))
for x in (-.42, .42): obs.append(ball((x, 0, -.06), (.13, .11, .04), light("#19e6ff", 4)))
put_ = Matrix.Translation((0, 0, .175)) @ R @ Matrix.Rotation(.02, 4, "Y")
for o in obs: bpy.context.scene.collection.objects.link(o); o.matrix_world = put_ @ o.matrix_world
K.spot((-2.2, -2.8, 3.4), 1.2, "#fff0e0", 210, (0, 0, 1)); K.spot((2.2, 1.4, 1.8), .8, "#ff3fd0", 330, (0, 0, 1)); K.spot((-2.0, 1.6, 1.0), .8, "#19c8ff", 330, (0, 0, .9))
K.size(1000, 1000, 1.0); K.camera((0, -6, .75), (0.0, 0, .90), 18.6); K.shoot("rider.png", 12, 0.0, "None", True)
