"""Models the sky and the title as vinyl toys and renders them with soft studio light, like the concept art.

Run it with `pnpm props`, which needs Blender. Add names, such as `pnpm props moon`, to render only those.
"""
import math
import sys

import bpy
import numpy as np
from mathutils import Vector

out, font, *only = sys.argv[sys.argv.index("--") + 1 :]
for thing in list(bpy.data.objects):
    bpy.data.objects.remove(thing)
scene = bpy.context.scene
scene.render.engine = "CYCLES"
scene.cycles.samples = 96
cards = bpy.context.preferences.addons["cycles"].preferences
cards.compute_device_type = "METAL"
cards.get_devices()
for device in cards.devices:
    device.use = True
scene.cycles.device = "GPU"
scene.cycles.use_denoising = True
scene.render.film_transparent = True
scene.view_settings.view_transform = "Standard"
scene.render.image_settings.color_mode = "RGBA"

scene.world = bpy.data.worlds.new("studio")
scene.world.use_nodes = True
scene.world.node_tree.nodes["Background"].inputs[0].default_value = (1, 0.93, 0.88, 1)
scene.world.node_tree.nodes["Background"].inputs[1].default_value = 0.42


def light(position, size, power, colour):
    data = bpy.data.lights.new("softbox", "AREA")
    data.size, data.energy, data.color = size, power, colour
    lamp = bpy.data.objects.new("softbox", data)
    lamp.location = position
    lamp.rotation_euler = (-Vector(position)).to_track_quat("-Z", "Y").to_euler()
    scene.collection.objects.link(lamp)


# The viewer looks along +Y. The art is lit from above, slightly to the right.
light((2.6, -4.2, 4.6), 2.8, 290, (1, 0.96, 0.9))
light((-4.5, -3.0, 0.5), 4.0, 70, (1, 0.86, 0.82))
light((0.5, 3.5, 4.0), 3.0, 70, (1, 0.95, 0.9))

camera = bpy.data.objects.new("camera", bpy.data.cameras.new("camera"))
camera.data.type = "ORTHO"
camera.location = (0, -10, 0)
camera.rotation_euler = (math.pi / 2, 0, 0)
scene.collection.objects.link(camera)
scene.camera = camera


def rgb(code):
    channels = [int(code[i : i + 2], 16) / 255 for i in (1, 3, 5)]
    return tuple(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in channels) + (1,)


def vinyl(colour, grain=0.10, roughness=0.42, low=None):
    """Soft-touch vinyl: a little light gets in, and the skin has a fine moulded grain."""
    material = bpy.data.materials.new("vinyl")
    material.use_nodes = True
    nodes, links = material.node_tree.nodes, material.node_tree.links
    surface = nodes["Principled BSDF"]
    surface.inputs["Base Color"].default_value = rgb(colour)
    surface.inputs["Roughness"].default_value = roughness
    surface.inputs["Subsurface Weight"].default_value = 0.25
    surface.inputs["Subsurface Radius"].default_value = (0.25, 0.12, 0.06)
    surface.inputs["Coat Weight"].default_value = 0.3
    surface.inputs["Coat Roughness"].default_value = 0.22
    place = nodes.new("ShaderNodeTexCoord")
    fine, bump = nodes.new("ShaderNodeTexNoise"), nodes.new("ShaderNodeBump")
    fine.inputs["Scale"].default_value = 55
    fine.inputs["Detail"].default_value = 4
    bump.inputs["Strength"].default_value = grain
    bump.inputs["Distance"].default_value = 0.02
    links.new(place.outputs["Object"], fine.inputs["Vector"])
    links.new(fine.outputs["Fac"], bump.inputs["Height"])
    links.new(bump.outputs["Normal"], surface.inputs["Normal"])
    if low:  # hollows take a deeper colour, as if paint had settled in them
        mix, shade = nodes.new("ShaderNodeMix"), nodes.new("ShaderNodeAttribute")
        mix.data_type = "RGBA"
        shade.attribute_name = "hollow"
        mix.inputs[6].default_value = rgb(colour)
        mix.inputs[7].default_value = rgb(low)
        links.new(shade.outputs["Fac"], mix.inputs["Factor"])
        links.new(mix.outputs[2], surface.inputs["Base Color"])
    return material


def ball(position, radius, stretch=(1, 1, 1), turn=0.0):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=64, ring_count=32, radius=radius, location=position, rotation=(0, turn, 0))
    bpy.context.object.scale = stretch
    return bpy.context.object


def melt(parts, voxel, smoothing):
    """Joins shapes into one moulded piece with soft seams."""
    bpy.ops.object.select_all(action="DESELECT")
    for part in parts:
        part.select_set(True)
    bpy.context.view_layer.objects.active = parts[0]
    bpy.ops.object.join()
    whole = bpy.context.object
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    whole.data.remesh_voxel_size = voxel
    bpy.ops.object.voxel_remesh()
    smooth = whole.modifiers.new("smooth", "SMOOTH")
    smooth.iterations, smooth.factor = smoothing, 0.6
    bpy.ops.object.shade_smooth()
    return whole


def render(name, subject, material, width, height, span):
    if only and name not in only:
        bpy.data.objects.remove(subject)
        return
    subject.data.materials.clear()
    subject.data.materials.append(material)
    camera.data.ortho_scale = span
    scene.render.resolution_x, scene.render.resolution_y = width, height
    scene.render.filepath = f"{out}/{name}.png"
    bpy.ops.render.render(write_still=True)
    bpy.data.objects.remove(subject)


# Sun: a chunky ball with a ring of loose, plump rays.
rays = []
for i in range(10):
    angle = (i + 0.5) / 10 * math.tau
    long = 0.27 if i % 2 else 0.2
    reach = 1.2 + long
    rays.append(ball((math.sin(angle) * reach, 0, math.cos(angle) * reach), 1, (0.15, 0.15, long), angle))
sun = melt([ball((0, 0, 0), 1.0, (1, 0.9, 1)), *rays], 0.02, 6)
render("sun", sun, vinyl("#f29a1a"), 900, 900, 3.6)

# Moon: craters pressed into a ball, each with a soft raised lip.
moon = ball((0, 0, 0), 1.0)
bpy.ops.object.transform_apply()
subdivide = moon.modifiers.new("fine", "SUBSURF")
subdivide.levels = 4
bpy.ops.object.modifier_apply(modifier="fine")
points = np.empty(len(moon.data.vertices) * 3)
moon.data.vertices.foreach_get("co", points)
points = points.reshape(-1, 3)
way = points / np.linalg.norm(points, axis=1, keepdims=True)
height, hollow = np.zeros(len(way)), np.zeros(len(way))
rng = np.random.default_rng(8)
craters = [(-0.36, 0.34, 0.36), (0.44, 0.48, 0.22), (0.36, -0.28, 0.30), (-0.40, -0.50, 0.20), (0.82, 0.06, 0.14), (-0.82, -0.08, 0.14), (0.04, 0.80, 0.14), (0.04, -0.82, 0.15), (0.12, 0.14, 0.10)]
for x, z, size in craters:
    centre = np.array([x, -math.sqrt(max(1 - x * x - z * z, 0.02)), z])
    far = np.arccos(np.clip(way @ (centre / np.linalg.norm(centre)), -1, 1)) / size
    bowl = np.clip(1 - far**2, 0, 1) ** 1.4
    lip = np.exp(-(((far - 1.08) / 0.2) ** 2))
    height += size * (-0.26 * bowl + 0.06 * lip)
    hollow = np.maximum(hollow, np.clip(1.1 - far, 0, 1) ** 1.3 * 0.9)
for _ in range(5):
    axis = rng.normal(size=3)
    height += 0.0015 * np.sin(way @ axis * 3.1 + rng.random() * 6)
moon.data.vertices.foreach_set("co", (way * (1 + height)[:, None]).ravel())
moon.data.attributes.new("hollow", "FLOAT", "POINT").data.foreach_set("value", hollow.astype(np.float32))
moon.data.update()
render("moon", moon, vinyl("#f6e3b4", low="#d9b67c"), 900, 900, 2.3)

for name, puffs in (
    ("cloud-a", [(-1.15, -0.16, 0.52), (-0.5, 0.22, 0.78), (0.42, 0.10, 0.70), (1.14, -0.18, 0.48), (0, -0.28, 0.55), (-0.75, -0.3, 0.42), (0.75, -0.3, 0.42)]),
    ("cloud-b", [(-0.85, -0.12, 0.5), (0.02, 0.2, 0.76), (0.86, -0.1, 0.55), (0.4, -0.3, 0.45), (-0.4, -0.3, 0.45)]),
):
    cloud = melt([ball((x, 0, z), size, (1, 0.8, 1)) for x, z, size in puffs], 0.035, 45)
    render(name, cloud, vinyl("#fbe9e2", roughness=0.5), 1000, 620, 3.7)

# Star: a pillow with five soft points.
corners = [(0, -0.42, 0), (0, 0.42, 0)]
for i in range(10):
    reach = 1.0 if i % 2 == 0 else 0.56
    corners.append((math.sin(i / 10 * math.tau) * reach, 0, math.cos(i / 10 * math.tau) * reach))
sides = [(0, 2 + i, 2 + (i + 1) % 10) for i in range(10)] + [(1, 2 + (i + 1) % 10, 2 + i) for i in range(10)]
shape = bpy.data.meshes.new("star")
shape.from_pydata(corners, [], sides)
star = bpy.data.objects.new("star", shape)
scene.collection.objects.link(star)
bpy.context.view_layer.objects.active = star
star.modifiers.new("round", "SUBSURF").render_levels = 5
for face in shape.polygons:
    face.use_smooth = True
render("star", star, vinyl("#ffd86b"), 256, 256, 1.9)

# Title: the letters as solid slabs, melted until every edge is round.
curve = bpy.data.curves.new("title", "FONT")
curve.body = "Tarsomnia"
curve.font = bpy.data.fonts.load(font)
curve.align_x, curve.align_y = "CENTER", "CENTER"
curve.space_character = 1.03
curve.extrude, curve.offset, curve.resolution_u = 0.09, 0.006, 16
title = bpy.data.objects.new("title", curve)
scene.collection.objects.link(title)
bpy.context.view_layer.objects.active = title
title.select_set(True)
bpy.ops.object.convert(target="MESH")
title = melt([bpy.context.object], 0.0065, 26)
title.rotation_euler = (math.pi / 2, 0, 0)
bpy.context.view_layer.update()
width, tall, _ = title.dimensions
centre = sum((title.matrix_world @ Vector(corner) for corner in title.bound_box), Vector()) / 8
title.location -= Vector((centre.x, 0, centre.z))
span = width + 0.06
render("title", title, vinyl("#fff8ea", grain=0.04), 2400, round(2400 * (tall + 0.06) / span), span)
