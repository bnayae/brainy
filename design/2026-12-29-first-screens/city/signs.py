"""Finds which materials are the raised letters of the signs, so that the drawing can keep them readable. Writes glyphs.json."""
import sys, json; sys.path.insert(0,'.')
import kit as K, world as W, bpy
K.reset(); K.FOG.update(density=.0010, start=90); W.build(); w=K.rgb("#fff4dc")
L=[m.name for m in bpy.data.materials for n in m.node_tree.nodes if n.type=="BSDF_PRINCIPLED" and n.inputs["Emission Strength"].default_value>1 and all(abs(a-b)<1e-3 for a,b in zip(n.inputs["Emission Color"].default_value,w))]
json.dump(L,open("glyphs.json","w")); print("GL",L)
