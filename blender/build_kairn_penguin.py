"""
Build KAIRN Penguin — 3D Penguin in all-white quilted puffer suit,
white ribbed knit beanie, and mirrored ice-blue ski goggles (#44dafd).

Run with:
  blender --background --python blender/build_kairn_penguin.py
"""

import math
import os
import bpy
import bmesh
import numpy as np
from mathutils import Vector, Euler

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
ROOT_DIR = os.path.dirname(SCRIPT_DIR)
BLEND_OUT = os.path.join(SCRIPT_DIR, "kairn_penguin.blend")
GLB_OUT = os.path.join(ROOT_DIR, "public", "models", "kairn-penguin.glb")

os.makedirs(os.path.dirname(GLB_OUT), exist_ok=True)


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def set_smooth(obj):
    if obj.type != "MESH":
        return
    for poly in obj.data.polygons:
        poly.use_smooth = True


def add_subsurf(obj, levels=2, render_levels=2):
    mod = obj.modifiers.new(name="Subsurf", type="SUBSURF")
    mod.levels = levels
    mod.render_levels = render_levels
    mod.boundary_smooth = "PRESERVE_CORNERS"
    return mod


def create_mesh_object(name, bm, col):
    mesh = bpy.data.meshes.new(name + "_Mesh")
    bm.normal_update()
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    col.objects.link(obj)
    set_smooth(obj)
    return obj


def smoothstep(edge0, edge1, x):
    t = np.clip((x - edge0) / (edge1 - edge0), 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)


def generate_head_texture(size=1024):
    """
    1024x1024 anti-aliased penguin head texture:
    u=0.5 is front (-Y), v=0 is neck base, v=1 is crown.
    """
    u = np.linspace(0.0, 1.0, size, dtype=np.float32)
    v = np.linspace(0.0, 1.0, size, dtype=np.float32)
    uu, vv = np.meshgrid(u, v)
    dx = np.abs(uu - 0.5)

    # White cheek/chin bib sweeping up around beak
    t_v = smoothstep(0.08, 0.58, vv)
    half_w = 0.125 + 0.055 * np.sin(t_v * math.pi)
    top_arch = 0.68 - 0.06 * np.exp(-((dx / 0.06) ** 2))

    mask_x = 1.0 - smoothstep(half_w - 0.004, half_w + 0.004, dx)
    mask_v = smoothstep(0.04, 0.06, vv) * (1.0 - smoothstep(top_arch - 0.004, top_arch + 0.004, vv))
    white_mask = mask_x * mask_v

    black_col = np.array([0.024, 0.026, 0.032], dtype=np.float32)  # #14161b-ish
    white_col = np.array([0.945, 0.955, 0.972], dtype=np.float32)  # #f5f7fa

    img_arr = np.zeros((size, size, 4), dtype=np.float32)
    for c in range(3):
        img_arr[:, :, c] = black_col[c] * (1.0 - white_mask) + white_col[c] * white_mask
    img_arr[:, :, 3] = 1.0

    img = bpy.data.images.new("KairnPenguinHeadTex", width=size, height=size, alpha=False)
    img.colorspace_settings.name = "sRGB"
    img.pixels.foreach_set(img_arr.ravel())
    img.pack()
    return img


def create_materials(head_img):
    mats = {}

    # 1. All-white quilted puffer suit (#f2f5f8)
    mat_puffer = bpy.data.materials.new("Kairn_PufferWhite_Mat")
    mat_puffer.use_nodes = True
    bsdf = mat_puffer.node_tree.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = (0.89, 0.915, 0.94, 1.0)
    bsdf.inputs["Roughness"].default_value = 0.42
    bsdf.inputs["Specular IOR Level"].default_value = 0.48
    if "Sheen Weight" in bsdf.inputs:
        bsdf.inputs["Sheen Weight"].default_value = 0.15
    mats["puffer"] = mat_puffer

    # 2. Penguin head (black + white cheeks texture)
    mat_head = bpy.data.materials.new("Kairn_PenguinHead_Mat")
    mat_head.use_nodes = True
    nt = mat_head.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    tex = nt.nodes.new("ShaderNodeTexImage")
    tex.image = head_img
    bsdf.inputs["Roughness"].default_value = 0.54
    bsdf.inputs["Specular IOR Level"].default_value = 0.30
    nt.links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    mats["head"] = mat_head

    # 3. Smiling orange beak (#f58a07)
    mat_beak = bpy.data.materials.new("Kairn_BeakOrange_Mat")
    mat_beak.use_nodes = True
    bsdf = mat_beak.node_tree.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = (0.90, 0.22, 0.002, 1.0)
    bsdf.inputs["Roughness"].default_value = 0.32
    bsdf.inputs["Specular IOR Level"].default_value = 0.50
    mats["beak"] = mat_beak

    # 4. White ribbed knit beanie (#f7f9fc)
    mat_beanie = bpy.data.materials.new("Kairn_BeanieWhite_Mat")
    mat_beanie.use_nodes = True
    bsdf = mat_beanie.node_tree.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = (0.935, 0.95, 0.975, 1.0)
    bsdf.inputs["Roughness"].default_value = 0.78
    bsdf.inputs["Specular IOR Level"].default_value = 0.18
    if "Sheen Weight" in bsdf.inputs:
        bsdf.inputs["Sheen Weight"].default_value = 0.35
    mats["beanie"] = mat_beanie

    # 5. Mirrored ice-blue ski goggles lens (#44dafd, metallic=0.85, roughness=0.08)
    mat_lens = bpy.data.materials.new("Kairn_GoggleLens_Mat")
    mat_lens.use_nodes = True
    bsdf = mat_lens.node_tree.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = (0.058, 0.70, 0.985, 1.0)
    bsdf.inputs["Metallic"].default_value = 0.85
    bsdf.inputs["Roughness"].default_value = 0.08
    bsdf.inputs["Specular IOR Level"].default_value = 0.95
    if "Coat Weight" in bsdf.inputs:
        bsdf.inputs["Coat Weight"].default_value = 1.0
        bsdf.inputs["Coat Roughness"].default_value = 0.03
    mats["goggle_lens"] = mat_lens

    # 6. Goggle frame & strap (crisp white/slate)
    mat_gframe = bpy.data.materials.new("Kairn_GoggleFrame_Mat")
    mat_gframe.use_nodes = True
    bsdf = mat_gframe.node_tree.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = (0.86, 0.89, 0.93, 1.0)
    bsdf.inputs["Roughness"].default_value = 0.28
    bsdf.inputs["Specular IOR Level"].default_value = 0.55
    mats["goggle_frame"] = mat_gframe

    mat_gstrap = bpy.data.materials.new("Kairn_GoggleStrap_Mat")
    mat_gstrap.use_nodes = True
    bsdf = mat_gstrap.node_tree.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = (0.12, 0.16, 0.22, 1.0)
    bsdf.inputs["Roughness"].default_value = 0.65
    mats["goggle_strap"] = mat_gstrap

    return mats


def build_puffer_torso_and_collar(col, mat_puffer):
    """
    All-white quilted puffer suit torso with horizontal puff lobes + high collar.
    """
    bm = bmesh.new()
    n_rings = 64
    n_segs = 48

    # Base torso from Z=0.14 (hips/hem) to Z=0.90 (neck)
    z_min, z_max = 0.14, 0.90
    rings = []

    v_bot = bm.verts.new((0.0, 0.0, z_min))
    for i in range(1, n_rings):
        t = i / n_rings
        z = z_min + t * (z_max - z_min)

        # Base pear-like puffer silhouette
        pts = [
            (0.00, 0.14, 0.13),
            (0.12, 0.29, 0.25),
            (0.32, 0.34, 0.29),
            (0.58, 0.32, 0.27),
            (0.80, 0.27, 0.23),
            (0.94, 0.22, 0.19),
            (1.00, 0.17, 0.15),
        ]
        ts = [p[0] for p in pts]
        rx = float(np.interp(t, ts, [p[1] for p in pts]))
        ry = float(np.interp(t, ts, [p[2] for p in pts]))

        # Horizontal quilted puffer lobes (5 puff bands)
        puff = 0.022 * abs(math.sin(t * 5.0 * math.pi)) ** 0.75 * math.sin(t * math.pi)
        rx += puff
        ry += puff

        ring = []
        for j in range(n_segs):
            ang = (j / n_segs) * 2.0 * math.pi
            x = rx * math.cos(ang)
            y = ry * math.sin(ang)
            # Subtle front zipper indentation at -Y (sin(ang) ~ -1)
            if math.sin(ang) < -0.96 and 0.08 < t < 0.95:
                y += 0.008 * ((-math.sin(ang) - 0.96) / 0.04)
            ring.append(bm.verts.new((x, y, z)))
        rings.append(ring)

    v_top = bm.verts.new((0.0, 0.0, z_max))

    for j in range(n_segs):
        jn = (j + 1) % n_segs
        bm.faces.new((v_bot, rings[0][jn], rings[0][j]))
        bm.faces.new((rings[-1][j], rings[-1][jn], v_top))
    for i in range(len(rings) - 1):
        for j in range(n_segs):
            jn = (j + 1) % n_segs
            bm.faces.new((rings[i][j], rings[i][jn], rings[i + 1][jn], rings[i + 1][j]))

    # High stand-up puffer collar (Z=0.84..0.96)
    collar_specs = [
        (0.845, 0.195, 0.175),
        (0.875, 0.225, 0.205),
        (0.915, 0.232, 0.212),
        (0.950, 0.215, 0.195),
        (0.962, 0.185, 0.168),
        (0.945, 0.165, 0.150),
        (0.890, 0.162, 0.148),
    ]
    c_rings = []
    for cz, crx, cry in collar_specs:
        ring = []
        for j in range(n_segs):
            ang = (j / n_segs) * 2.0 * math.pi
            # Open slightly at front (-Y) so beak & chin are clearly visible
            front_dip = 0.025 * max(0.0, -math.sin(ang)) ** 2
            ring.append(bm.verts.new((crx * math.cos(ang), cry * math.sin(ang), cz - front_dip)))
        c_rings.append(ring)
    for i in range(len(c_rings) - 1):
        for j in range(n_segs):
            jn = (j + 1) % n_segs
            bm.faces.new((c_rings[i][j], c_rings[i][jn], c_rings[i + 1][jn], c_rings[i + 1][j]))

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    obj = create_mesh_object("Kairn_PufferTorso", bm, col)
    obj.data.materials.append(mat_puffer)
    add_subsurf(obj, levels=2, render_levels=2)
    return obj


def build_puffer_arms_and_legs(col, mat_puffer):
    """
    Quilted puffer sleeves + mittens + lower ski boots resting on Z=0.
    """
    objs = []
    for side_str, s in (("L", 1.0), ("R", -1.0)):
        # Puffer sleeve + mitten
        bm = bmesh.new()
        n_seg = 24
        n_steps = 28
        p0 = Vector((s * 0.24, 0.0, 0.78))
        p1 = Vector((s * 0.40, -0.04, 0.56))
        p2 = Vector((s * 0.44, -0.10, 0.36))

        rings = []
        for i in range(n_steps + 1):
            t = i / n_steps
            # Quadratic bezier along arm
            center = ((1 - t) ** 2) * p0 + 2 * (1 - t) * t * p1 + (t ** 2) * p2
            tangent = (2 * (1 - t) * (p1 - p0) + 2 * t * (p2 - p1)).normalized()
            up = Vector((0, 1, 0))
            n1 = tangent.cross(up).normalized()
            n2 = tangent.cross(n1).normalized()

            base_r = 0.092 * (1.0 - 0.25 * t)
            # 4 horizontal puff lobes on sleeve + rounded mitten at end
            if t < 0.80:
                puff = 0.016 * abs(math.sin((t / 0.80) * 4.0 * math.pi)) ** 0.75
            else:
                mt = (t - 0.80) / 0.20
                puff = 0.018 * math.sin(mt * math.pi)
                base_r *= (1.0 - 0.55 * (mt ** 2))
            r = base_r + puff

            ring = []
            for j in range(n_seg):
                ang = (j / n_seg) * 2.0 * math.pi
                pt = center + (n1 * math.cos(ang) + n2 * math.sin(ang)) * r
                ring.append(bm.verts.new(pt))
            rings.append(ring)

        v_tip = bm.verts.new(p2 + (p2 - p1).normalized() * 0.025)
        for j in range(n_seg):
            jn = (j + 1) % n_seg
            if s > 0:
                bm.faces.new((rings[-1][j], rings[-1][jn], v_tip))
            else:
                bm.faces.new((rings[-1][jn], rings[-1][j], v_tip))
        for i in range(len(rings) - 1):
            for j in range(n_seg):
                jn = (j + 1) % n_seg
                if s > 0:
                    bm.faces.new((rings[i][j], rings[i][jn], rings[i + 1][jn], rings[i + 1][j]))
                else:
                    bm.faces.new((rings[i][jn], rings[i][j], rings[i + 1][j], rings[i + 1][jn]))

        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        arm_obj = create_mesh_object(f"Kairn_PufferArm_{side_str}", bm, col)
        arm_obj.data.materials.append(mat_puffer)
        add_subsurf(arm_obj, levels=2, render_levels=2)
        objs.append(arm_obj)

        # Cozy white puffer ski-boot/leg resting on Z=0
        bm_leg = bmesh.new()
        leg_levels = [
            (0.22, 0.115, 0.115, 0.0),
            (0.14, 0.105, 0.110, -0.01),
            (0.06, 0.098, 0.125, -0.02),
            (0.015, 0.095, 0.135, -0.03),
            (0.000, 0.088, 0.125, -0.03),
        ]
        l_rings = []
        for lz, lrx, lry, ly_off in leg_levels:
            ring = []
            for j in range(n_seg):
                ang = (j / n_seg) * 2.0 * math.pi
                ring.append(bm_leg.verts.new((s * 0.135 + lrx * math.cos(ang), ly_off + lry * math.sin(ang), lz)))
            l_rings.append(ring)
        v_lbot = bm_leg.verts.new((s * 0.135, -0.03, 0.0))
        v_ltop = bm_leg.verts.new((s * 0.135, 0.0, 0.22))
        for j in range(n_seg):
            jn = (j + 1) % n_seg
            bm_leg.faces.new((v_lbot, l_rings[-1][jn], l_rings[-1][j]))
            bm_leg.faces.new((v_ltop, l_rings[0][j], l_rings[0][jn]))
        for i in range(len(l_rings) - 1):
            for j in range(n_seg):
                jn = (j + 1) % n_seg
                bm_leg.faces.new((l_rings[i][j], l_rings[i][jn], l_rings[i + 1][jn], l_rings[i + 1][j]))
        bmesh.ops.recalc_face_normals(bm_leg, faces=bm_leg.faces)
        leg_obj = create_mesh_object(f"Kairn_PufferLeg_{side_str}", bm_leg, col)
        leg_obj.data.materials.append(mat_puffer)
        add_subsurf(leg_obj, levels=2, render_levels=2)
        objs.append(leg_obj)

    return objs


def build_penguin_head(col, mat_head):
    """
    Smooth 3D penguin head sitting inside the high puffer collar (Z=0.86..1.20).
    """
    bm = bmesh.new()
    n_rings = 36
    n_segs = 48
    uv_layer = bm.loops.layers.uv.new("UVMap")

    z0, z1 = 0.85, 1.21
    v_bot = bm.verts.new((0.0, 0.0, z0))
    rings = []
    for i in range(1, n_rings):
        t = i / n_rings
        z = z0 + t * (z1 - z0)
        # Slightly rounded oval penguin head
        r_base = math.sin(t * math.pi)
        rx = 0.185 * (r_base ** 0.72)
        ry = 0.178 * (r_base ** 0.72)
        ring = []
        for j in range(n_segs):
            theta = (j / n_segs) * 2.0 * math.pi
            x = rx * math.sin(theta)
            y = ry * math.cos(theta)
            ring.append(bm.verts.new((x, y, z)))
        rings.append((t, ring))
    v_top = bm.verts.new((0.0, 0.0, z1))

    for j in range(n_segs):
        jn = (j + 1) % n_segs
        f0 = bm.faces.new((v_bot, rings[0][1][jn], rings[0][1][j]))
        for loop in f0.loops:
            loop[uv_layer].uv = (j / n_segs, 0.0)
        f1 = bm.faces.new((rings[-1][1][j], rings[-1][1][jn], v_top))
        for loop in f1.loops:
            loop[uv_layer].uv = (j / n_segs, 1.0)

    for i in range(len(rings) - 1):
        t0, r0 = rings[i]
        t1, r1 = rings[i + 1]
        for j in range(n_segs):
            jn = (j + 1) % n_segs
            f = bm.faces.new((r0[j], r0[jn], r1[jn], r1[j]))
            u0, u1 = j / n_segs, (j + 1) / n_segs
            for loop, uv in zip(f.loops, [(u0, t0), (u1, t0), (u1, t1), (u0, t1)]):
                loop[uv_layer].uv = uv

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    obj = create_mesh_object("Kairn_PenguinHead", bm, col)
    obj.data.materials.append(mat_head)
    add_subsurf(obj, levels=2, render_levels=2)
    return obj


def build_beak(col, mat_beak):
    """
    Cute, expressive smiling 3D orange beak positioned at Z~0.985, Y~-0.17..-0.28.
    """
    bm = bmesh.new()
    n_seg = 24
    sections = [
        (-0.145, 0.992, 0.105, 0.040, -0.012),
        (-0.180, 0.990, 0.110, 0.036, -0.012),
        (-0.215, 0.986, 0.095, 0.026, -0.008),
        (-0.248, 0.982, 0.062, 0.016, -0.004),
        (-0.275, 0.979, 0.022, 0.008, -0.002),
    ]
    rings = []
    for s_idx, (y, zc, hw, zt, zb) in enumerate(sections):
        ring = []
        for j in range(n_seg):
            ang = (j / n_seg) * 2.0 * math.pi
            ca, sa = math.cos(ang), math.sin(ang)
            x = hw * ca
            z = zc + (zt * (sa ** 0.85) if sa >= 0 else zb * ((-sa) ** 0.85))
            z += (abs(ca) ** 1.8) * 0.012 * (1.0 - 0.5 * (s_idx / len(sections)))
            ring.append(bm.verts.new((x, y, z)))
        rings.append(ring)

    v_base = bm.verts.new((0.0, -0.140, 0.992))
    v_tip = bm.verts.new((0.0, -0.288, 0.978))
    for j in range(n_seg):
        jn = (j + 1) % n_seg
        bm.faces.new((v_base, rings[0][j], rings[0][jn]))
        bm.faces.new((rings[-1][j], v_tip, rings[-1][jn]))
    for i in range(len(rings) - 1):
        for j in range(n_seg):
            jn = (j + 1) % n_seg
            bm.faces.new((rings[i][j], rings[i + 1][j], rings[i + 1][jn], rings[i][jn]))

    # Lower mandible
    low_secs = [
        (-0.150, 0.974, 0.092, 0.006, -0.022),
        (-0.185, 0.972, 0.088, 0.006, -0.022),
        (-0.220, 0.970, 0.068, 0.005, -0.016),
        (-0.252, 0.969, 0.036, 0.003, -0.010),
    ]
    l_rings = []
    for y, zc, hw, zt, zb in low_secs:
        ring = []
        for j in range(n_seg):
            ang = (j / n_seg) * 2.0 * math.pi
            ca, sa = math.cos(ang), math.sin(ang)
            x = hw * ca
            z = zc + (zt * sa if sa >= 0 else zb * ((-sa) ** 0.85)) + (abs(ca) ** 1.8) * 0.010
            ring.append(bm.verts.new((x, y, z)))
        l_rings.append(ring)

    v_lb = bm.verts.new((0.0, -0.145, 0.968))
    v_lt = bm.verts.new((0.0, -0.268, 0.969))
    for j in range(n_seg):
        jn = (j + 1) % n_seg
        bm.faces.new((v_lb, l_rings[0][j], l_rings[0][jn]))
        bm.faces.new((l_rings[-1][j], v_lt, l_rings[-1][jn]))
    for i in range(len(l_rings) - 1):
        for j in range(n_seg):
            jn = (j + 1) % n_seg
            bm.faces.new((l_rings[i][j], l_rings[i + 1][j], l_rings[i + 1][jn], l_rings[i][jn]))

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    obj = create_mesh_object("Kairn_Beak", bm, col)
    obj.data.materials.append(mat_beak)
    add_subsurf(obj, levels=2, render_levels=2)
    return obj


def build_knit_beanie(col, mat_beanie):
    """
    White ribbed knit beanie (#f7f9fc) sitting naturally on top of the head.
    """
    bm = bmesh.new()
    n_seg = 64  # High enough for clean knit ribs

    # Beanie profile: folded ribbed cuff + rounded dome crown
    levels = [
        # (z, radius, rib_amp)
        (1.075, 0.184, 0.002),
        (1.090, 0.200, 0.005),
        (1.125, 0.204, 0.006),
        (1.158, 0.198, 0.005),
        (1.168, 0.182, 0.002),  # Cuff tuck
        (1.195, 0.175, 0.004),
        (1.238, 0.155, 0.004),
        (1.278, 0.118, 0.003),
        (1.308, 0.068, 0.002),
        (1.325, 0.024, 0.000),
    ]

    rings = []
    for bz, br, amp in levels:
        ring = []
        for j in range(n_seg):
            ang = (j / n_seg) * 2.0 * math.pi
            # 32 vertical knit ribs around circumference
            rib = amp * math.cos(ang * 32.0)
            r = br + rib
            ring.append(bm.verts.new((r * 1.02 * math.cos(ang), r * 0.98 * math.sin(ang), bz)))
        rings.append(ring)

    v_top = bm.verts.new((0.0, 0.0, 1.330))
    v_bot = bm.verts.new((0.0, 0.0, 1.080))
    for j in range(n_seg):
        jn = (j + 1) % n_seg
        bm.faces.new((v_bot, rings[0][jn], rings[0][j]))
        bm.faces.new((rings[-1][j], rings[-1][jn], v_top))
    for i in range(len(rings) - 1):
        for j in range(n_seg):
            jn = (j + 1) % n_seg
            bm.faces.new((rings[i][j], rings[i][jn], rings[i + 1][jn], rings[i + 1][j]))

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    obj = create_mesh_object("Kairn_KnitBeanie", bm, col)
    obj.data.materials.append(mat_beanie)
    obj.rotation_euler = Euler((math.radians(6.0), math.radians(-2.0), 0.0), "XYZ")
    obj.location = (0.0, 0.012, 0.0)
    add_subsurf(obj, levels=1, render_levels=2)
    return obj


def build_ski_goggles(col, mat_lens, mat_frame, mat_strap):
    """
    Mirrored ice-blue ski goggles (#44dafd) with curved visor lens,
    white frame, and dark elastic strap wrapping around the head.
    """
    # 1. Curved visor lens
    bm_lens = bmesh.new()
    n_u = 32
    n_v = 14
    grid_f = []
    grid_b = []
    pts_f = []
    for iv in range(n_v + 1):
        tv = iv / n_v
        row_f = []
        row_b = []
        row_pf = []
        for iu in range(n_u + 1):
            tu = (iu / n_u) * 2.0 - 1.0  # -1..1
            # Wrap-around cylindrical arc
            ang = tu * math.radians(52.0)
            rad = 0.215
            x = rad * math.sin(ang)
            y = -rad * math.cos(ang) + 0.005
            # Goggle vertical profile with subtle nose-bridge notch at center bottom
            half_h = 0.056 * (1.0 - 0.15 * (tu ** 4))
            nose_notch = 0.016 * math.exp(-((tu / 0.16) ** 2))
            z_bot = 1.015 + nose_notch
            z_top = 1.015 + half_h * 2.0
            z = z_bot + tv * (z_top - z_bot)

            p_f = Vector((x, y, z))
            n_out = Vector((math.sin(ang), -math.cos(ang), 0.0))
            p_b = p_f - n_out * 0.008
            row_f.append(bm_lens.verts.new(p_f))
            row_b.append(bm_lens.verts.new(p_b))
            row_pf.append(p_f)
        grid_f.append(row_f)
        grid_b.append(row_b)
        pts_f.append(row_pf)

    for iv in range(n_v):
        for iu in range(n_u):
            bm_lens.faces.new((grid_f[iv][iu], grid_f[iv][iu + 1], grid_f[iv + 1][iu + 1], grid_f[iv + 1][iu]))
            bm_lens.faces.new((grid_b[iv][iu + 1], grid_b[iv][iu], grid_b[iv + 1][iu], grid_b[iv + 1][iu + 1]))

    bmesh.ops.recalc_face_normals(bm_lens, faces=bm_lens.faces)
    obj_lens = create_mesh_object("Kairn_GoggleLens", bm_lens, col)
    obj_lens.data.materials.append(mat_lens)
    add_subsurf(obj_lens, levels=1, render_levels=2)

    # 2. Goggle Frame Rim around visor perimeter
    bm_frame = bmesh.new()
    # Collect perimeter points around visor
    perim = []
    # Top edge left -> right
    for iu in range(n_u + 1):
        perim.append(pts_f[-1][iu].copy())
    # Right edge top -> bottom
    for iv in range(n_v - 1, -1, -1):
        perim.append(pts_f[iv][-1].copy())
    # Bottom edge right -> left
    for iu in range(n_u - 1, -1, -1):
        perim.append(pts_f[0][iu].copy())
    # Left edge bottom -> top
    for iv in range(1, n_v):
        perim.append(pts_f[iv][0].copy())

    center_g = Vector((0.0, -0.18, 1.07))
    f_rings = []
    for p in perim:
        out_dir = (p - center_g).normalized()
        fwd_dir = Vector((p.x, p.y, 0.0)).normalized()
        ring = [
            bm_frame.verts.new(p + fwd_dir * 0.008),
            bm_frame.verts.new(p + out_dir * 0.014 + fwd_dir * 0.006),
            bm_frame.verts.new(p + out_dir * 0.014 - fwd_dir * 0.022),
            bm_frame.verts.new(p - fwd_dir * 0.024),
        ]
        f_rings.append(ring)

    n_p = len(f_rings)
    for i in range(n_p):
        inext = (i + 1) % n_p
        for j in range(4):
            jn = (j + 1) % 4
            bm_frame.faces.new((f_rings[i][j], f_rings[inext][j], f_rings[inext][jn], f_rings[i][jn]))

    bmesh.ops.recalc_face_normals(bm_frame, faces=bm_frame.faces)
    obj_frame = create_mesh_object("Kairn_GoggleFrame", bm_frame, col)
    obj_frame.data.materials.append(mat_frame)
    add_subsurf(obj_frame, levels=1, render_levels=2)

    # 3. Elastic Goggle Strap wrapping around back of head
    bm_strap = bmesh.new()
    n_st = 32
    s_rings = []
    for i in range(n_st + 1):
        t = i / n_st
        # Wrap from +52 deg around back (+Y) to -52 deg (308 deg)
        ang = math.radians(52.0) + t * math.radians(256.0)
        rx, ry = 0.194, 0.188
        cx = rx * math.sin(ang)
        cy = -ry * math.cos(ang)
        cz = 1.065
        out_v = Vector((math.sin(ang), -math.cos(ang), 0.0))
        ring = [
            bm_strap.verts.new(Vector((cx, cy, cz - 0.016)) - out_v * 0.003),
            bm_strap.verts.new(Vector((cx, cy, cz - 0.016)) + out_v * 0.005),
            bm_strap.verts.new(Vector((cx, cy, cz + 0.016)) + out_v * 0.005),
            bm_strap.verts.new(Vector((cx, cy, cz + 0.016)) - out_v * 0.003),
        ]
        s_rings.append(ring)
    for i in range(len(s_rings) - 1):
        for j in range(4):
            jn = (j + 1) % 4
            bm_strap.faces.new((s_rings[i][j], s_rings[i + 1][j], s_rings[i + 1][jn], s_rings[i][jn]))

    bmesh.ops.recalc_face_normals(bm_strap, faces=bm_strap.faces)
    obj_strap = create_mesh_object("Kairn_GoggleStrap", bm_strap, col)
    obj_strap.data.materials.append(mat_strap)
    add_subsurf(obj_strap, levels=1, render_levels=1)

    return obj_lens, obj_frame, obj_strap


def main():
    clear_scene()
    scene = bpy.context.scene
    col = bpy.data.collections.new("KairnPenguin")
    scene.collection.children.link(col)

    head_img = generate_head_texture(1024)
    mats = create_materials(head_img)

    build_puffer_torso_and_collar(col, mats["puffer"])
    build_puffer_arms_and_legs(col, mats["puffer"])
    build_penguin_head(col, mats["head"])
    build_beak(col, mats["beak"])
    build_knit_beanie(col, mats["beanie"])
    build_ski_goggles(col, mats["goggle_lens"], mats["goggle_frame"], mats["goggle_strap"])

    bpy.ops.wm.save_as_mainfile(filepath=BLEND_OUT)

    bpy.ops.object.select_all(action="DESELECT")
    for obj in col.objects:
        obj.select_set(True)

    bpy.ops.export_scene.gltf(
        filepath=GLB_OUT,
        export_format="GLB",
        use_selection=True,
        export_yup=True,
        export_apply=True,
        export_materials="EXPORT",
        export_animations=False,
    )
    print(f"Saved: {BLEND_OUT} and {GLB_OUT}")


if __name__ == "__main__":
    main()
