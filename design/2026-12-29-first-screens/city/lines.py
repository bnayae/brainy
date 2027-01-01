"""The same picture as a drawing: lines and hatching only, no colour and no grey fill."""
import bpy, json, os, sys, time
import numpy as np
GLYPH = (1, .904661, .715694, 1)                     # the glowing raised letters of the signs, #fff4dc
SOFT = ("leaf", "grass", "sand", "fall", "rock", "bark", "jelly", "clear"); 
def passes(path, spp=10):
    s = bpy.context.scene; s.render.engine = "CYCLES"; c = s.cycles; v = s.view_layers[0]; t = time.time(); keep = (c.samples, c.max_bounces, c.use_denoising, s.render.film_transparent, s.render.image_settings.file_format, s.camera.data.dof.use_dof)
    c.use_denoising = False; s.render.film_transparent = True; s.camera.data.dof.use_dof = False; f = s.render.image_settings; f.media_type = "MULTI_LAYER_IMAGE"; f.file_format = "OPEN_EXR_MULTILAYER"; f.color_depth = "16"
    names = {m.name: i + 1 for i, m in enumerate(bpy.data.materials)}
    for m in bpy.data.materials: m.pass_index = names[m.name]
    white = lambda m: any(n.type == "BSDF_PRINCIPLED" and n.inputs["Emission Strength"].default_value > 1 and all(abs(a - b) < 1e-3 for a, b in zip(n.inputs["Emission Color"].default_value, GLYPH)) for n in m.node_tree.nodes) if m.node_tree else False
    json.dump({i: ("glyph " if white(bpy.data.materials[n]) else "") + n for n, i in names.items()}, open(path + "-mat.json", "w")); v.use_pass_material_index = True; v.use_pass_diffuse_color = True; v.use_pass_glossy_color = True; v.use_pass_emit = True; v.use_pass_normal = True; v.use_pass_z = True
    c.samples = 4; c.max_bounces = 0; s.render.filepath = path + "-a.exr"; bpy.ops.render.render(write_still=True)
    hid = [o for o in bpy.data.objects if o.type == "MESH" and not o.hide_render and o.data.materials and all(q and q.name.startswith("img_n_") for q in o.data.materials)]
    for o in hid: o.hide_render = True
    m = bpy.data.materials.new("clay"); m.use_nodes = True; v.material_override = m; c.samples = spp; c.max_bounces = 1; s.render.filepath = path + "-b.exr"; bpy.ops.render.render(write_still=True)
    for o in hid: o.hide_render = False
    v.material_override = None; c.samples, c.max_bounces, c.use_denoising, s.render.film_transparent = keep[:4]; f.media_type = "IMAGE"; f.file_format = "PNG"; f.color_depth = "8"; s.camera.data.dof.use_dof = keep[5]; print("lines", path, round(time.time() - t, 1), "s")
