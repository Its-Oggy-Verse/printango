"""
Build Fedro — High-quality 3D cartoon penguin mascot for Printango.
Run with:
  blender --background --python blender/build_fedro.py
"""

import math
import os
import bpy
import bmesh
import numpy as np
from mathutils import Vector, Matrix, Euler

# ---------------------------------------------------------------------------
# Paths
# ---------------------------------------------------------------------------
SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
ROOT_DIR = os.path.dirname(SCRIPT_DIR)
BLEND_OUT = os.path.join(SCRIPT_DIR, "fedro.blend")
GLB_OUT = os.path.join(ROOT_DIR, "public", "models", "fedro.glb")
PREVIEW_OUT = os.path.join(SCRIPT_DIR, "fedro_preview.png")

os.makedirs(os.path.dirname(GLB_OUT), exist_ok=True)
os.makedirs(os.path.dirname(PREVIEW_OUT), exist_ok=True)


# ---------------------------------------------------------------------------
# Scene Reset & Helpers
# ---------------------------------------------------------------------------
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


def link_to_collection(obj, col):
    for c in list(obj.users_collection):
        c.objects.unlink(obj)
    col.objects.link(obj)


def create_mesh_object(name, bm, col):
    mesh = bpy.data.meshes.new(name + "_Mesh")
    bm.normal_update()
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    col.objects.link(obj)
    set_smooth(obj)
    return obj


# ---------------------------------------------------------------------------
# Textures (2048x2048 Anti-Aliased SDF for Body & Flippers)
# ---------------------------------------------------------------------------
def smoothstep(edge0, edge1, x):
    t = np.clip((x - edge0) / (edge1 - edge0), 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)


def generate_body_texture(size=2048):
    """
    Generate a crisp, anti-aliased 2048x2048 plumage texture for Fedro's body.
    UV convention:
      u in [0, 1]: 0.5 is front (-Y in Blender), wrapping around back at 0/1.
      v in [0, 1]: 0.0 is bottom (Z ~ 0.09), 1.0 is crown (Z ~ 1.02).
    """
    u = np.linspace(0.0, 1.0, size, dtype=np.float32)
    v = np.linspace(0.0, 1.0, size, dtype=np.float32)
    uu, vv = np.meshgrid(u, v)

    # Symmetric horizontal distance from front center u=0.5
    dx = np.abs(uu - 0.5)

    # Define the white belly + cheek half-width as a smooth piecewise curve in v
    # Bottom of belly starts around v=0.055, widens on belly, narrows at neck (v=0.68),
    # flares out on cheeks (v=0.78), and dips at center brow (v=0.885).
    half_w = np.zeros_like(vv)

    # Belly lower curve: v in [0.055, 0.36]
    t_low = np.clip((vv - 0.055) / (0.36 - 0.055), 0.0, 1.0)
    w_low = 0.215 * np.power(np.sin(t_low * math.pi * 0.5), 0.58)

    # Belly-to-neck taper: v in [0.36, 0.68]
    t_mid = smoothstep(0.36, 0.68, vv)
    w_mid = 0.215 * (1.0 - t_mid) + 0.088 * t_mid

    # Neck-to-cheek flare: v in [0.68, 0.79]
    t_cheek = smoothstep(0.68, 0.79, vv)
    w_cheek = 0.088 * (1.0 - t_cheek) + 0.148 * t_cheek

    # Cheek top arch: v in [0.79, 0.895]
    t_top = np.clip((vv - 0.79) / (0.895 - 0.79), 0.0, 1.0)
    w_top = 0.148 * np.sqrt(np.maximum(0.0, 1.0 - t_top * t_top))

    half_w = np.where(vv < 0.36, w_low, half_w)
    half_w = np.where((vv >= 0.36) & (vv < 0.68), w_mid, half_w)
    half_w = np.where((vv >= 0.68) & (vv < 0.79), w_cheek, half_w)
    half_w = np.where(vv >= 0.79, w_top, half_w)

    # Subtle central widow's peak dip between sunglasses at v ~ 0.855..0.895
    brow_dip = 0.032 * np.exp(-((dx / 0.045) ** 2)) * smoothstep(0.81, 0.87, vv)
    top_limit = 0.895 - brow_dip

    # Soft anti-aliased mask (very crisp feather line, ~2-3px AA)
    mask_x = 1.0 - smoothstep(half_w - 0.0025, half_w + 0.0025, dx)
    mask_v_bot = smoothstep(0.052, 0.058, vv)
    mask_v_top = 1.0 - smoothstep(top_limit - 0.003, top_limit + 0.003, vv)
    white_mask = mask_x * mask_v_bot * mask_v_top

    # Subtle organic micro-variation so neither black nor white looks flat CG
    rng = np.random.default_rng(42)
    noise = rng.normal(0.0, 0.008, (size, size)).astype(np.float32)

    # Linear sRGB-ish values (Blender image is sRGB)
    black_col = np.array([0.022, 0.024, 0.029], dtype=np.float32)  # Deep rich penguin black
    white_col = np.array([0.935, 0.942, 0.955], dtype=np.float32)  # Soft snow white

    img_arr = np.zeros((size, size, 4), dtype=np.float32)
    for c in range(3):
        col = black_col[c] * (1.0 - white_mask) + white_col[c] * white_mask + noise
        img_arr[:, :, c] = np.clip(col, 0.0, 1.0)
    img_arr[:, :, 3] = 1.0

    img = bpy.data.images.new("FedroBodyPlumage", width=size, height=size, alpha=False)
    img.colorspace_settings.name = "sRGB"
    img.pixels.foreach_set(img_arr.ravel())
    img.pack()
    return img


# ---------------------------------------------------------------------------
# Materials (Principled BSDF)
# ---------------------------------------------------------------------------
def create_materials(body_img):
    mats = {}

    # 1. Body Plumage (uses packed 2048x2048 texture + subtle sheen)
    mat_body = bpy.data.materials.new("Fedro_Body_Mat")
    mat_body.use_nodes = True
    nt = mat_body.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    tex = nt.nodes.new("ShaderNodeTexImage")
    tex.image = body_img
    bsdf.inputs["Roughness"].default_value = 0.52
    bsdf.inputs["Specular IOR Level"].default_value = 0.35
    if "Sheen Weight" in bsdf.inputs:
        bsdf.inputs["Sheen Weight"].default_value = 0.05
        bsdf.inputs["Sheen Roughness"].default_value = 0.5
    nt.links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    mats["body"] = mat_body

    # 2. Soft Matte Black (outer flippers)
    mat_black = bpy.data.materials.new("Fedro_Black_Mat")
    mat_black.use_nodes = True
    bsdf = mat_black.node_tree.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = (0.009, 0.010, 0.013, 1.0)
    bsdf.inputs["Roughness"].default_value = 0.48
    bsdf.inputs["Specular IOR Level"].default_value = 0.35
    if "Sheen Weight" in bsdf.inputs:
        bsdf.inputs["Sheen Weight"].default_value = 0.04
    mats["black"] = mat_black

    # 3. Inner Flipper Soft Grey-White
    mat_flip_in = bpy.data.materials.new("Fedro_FlipperInner_Mat")
    mat_flip_in.use_nodes = True
    bsdf = mat_flip_in.node_tree.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = (0.38, 0.40, 0.44, 1.0)
    bsdf.inputs["Roughness"].default_value = 0.58
    bsdf.inputs["Specular IOR Level"].default_value = 0.22
    mats["flipper_inner"] = mat_flip_in

    # 4. Orange Beak & Feet (#f58a07 -> rich saturated linear orange under AgX)
    mat_orange = bpy.data.materials.new("Fedro_Orange_Mat")
    mat_orange.use_nodes = True
    bsdf = mat_orange.node_tree.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = (0.85, 0.145, 0.001, 1.0)
    bsdf.inputs["Roughness"].default_value = 0.30
    bsdf.inputs["Specular IOR Level"].default_value = 0.45
    if "Coat Weight" in bsdf.inputs:
        bsdf.inputs["Coat Weight"].default_value = 0.15
        bsdf.inputs["Coat Roughness"].default_value = 0.22
    mats["orange"] = mat_orange

    # 5. Beak Mouth Crease (slightly darker warm orange)
    mat_mouth = bpy.data.materials.new("Fedro_MouthCrease_Mat")
    mat_mouth.use_nodes = True
    bsdf = mat_mouth.node_tree.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = (0.45, 0.08, 0.002, 1.0)
    bsdf.inputs["Roughness"].default_value = 0.55
    mats["mouth"] = mat_mouth

    # 6. Fedora Felt
    mat_felt = bpy.data.materials.new("Fedro_FedoraFelt_Mat")
    mat_felt.use_nodes = True
    bsdf = mat_felt.node_tree.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = (0.010, 0.011, 0.014, 1.0)
    bsdf.inputs["Roughness"].default_value = 0.68
    bsdf.inputs["Specular IOR Level"].default_value = 0.2
    if "Sheen Weight" in bsdf.inputs:
        bsdf.inputs["Sheen Weight"].default_value = 0.06
        bsdf.inputs["Sheen Roughness"].default_value = 0.6
    mats["fedora_felt"] = mat_felt

    # 7. Fedora Satin Band
    mat_band = bpy.data.materials.new("Fedro_FedoraBand_Mat")
    mat_band.use_nodes = True
    bsdf = mat_band.node_tree.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = (0.038, 0.042, 0.048, 1.0)
    bsdf.inputs["Roughness"].default_value = 0.34
    bsdf.inputs["Specular IOR Level"].default_value = 0.5
    mats["fedora_band"] = mat_band

    # 8. Sunglasses Frame (Glossy Black Acetate)
    mat_frame = bpy.data.materials.new("Fedro_GlassesFrame_Mat")
    mat_frame.use_nodes = True
    bsdf = mat_frame.node_tree.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = (0.012, 0.013, 0.016, 1.0)
    bsdf.inputs["Roughness"].default_value = 0.14
    bsdf.inputs["Specular IOR Level"].default_value = 0.75
    if "Coat Weight" in bsdf.inputs:
        bsdf.inputs["Coat Weight"].default_value = 0.85
        bsdf.inputs["Coat Roughness"].default_value = 0.08
    mats["glasses_frame"] = mat_frame

    # 9. Sunglasses Lenses (Deep Dark Glossy Reflective)
    mat_lens = bpy.data.materials.new("Fedro_GlassesLens_Mat")
    mat_lens.use_nodes = True
    bsdf = mat_lens.node_tree.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = (0.008, 0.010, 0.014, 1.0)
    bsdf.inputs["Metallic"].default_value = 0.28
    bsdf.inputs["Roughness"].default_value = 0.04
    bsdf.inputs["Specular IOR Level"].default_value = 0.95
    if "Coat Weight" in bsdf.inputs:
        bsdf.inputs["Coat Weight"].default_value = 1.0
        bsdf.inputs["Coat Roughness"].default_value = 0.02
    mats["glasses_lens"] = mat_lens

    # 10. Necktie Silk/Fabric
    mat_tie = bpy.data.materials.new("Fedro_Tie_Mat")
    mat_tie.use_nodes = True
    bsdf = mat_tie.node_tree.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = (0.008, 0.009, 0.011, 1.0)
    bsdf.inputs["Roughness"].default_value = 0.38
    bsdf.inputs["Specular IOR Level"].default_value = 0.45
    if "Sheen Weight" in bsdf.inputs:
        bsdf.inputs["Sheen Weight"].default_value = 0.05
    mats["tie"] = mat_tie

    return mats


# ---------------------------------------------------------------------------
# Geometry Builders
# ---------------------------------------------------------------------------
def body_profile_radius(t):
    """
    Smooth pear-shaped penguin profile for t in [0, 1] -> Z in [0.095, 1.02].
    Returns (z, rx, ry_front, ry_back).
    Front is -Y, Back is +Y.
    """
    z = 0.095 + t * (1.02 - 0.095)

    # Key control points (t, rx, ry_front, ry_back)
    pts = [
        (0.00, 0.000, 0.000, 0.000),
        (0.04, 0.165, 0.145, 0.145),
        (0.12, 0.275, 0.255, 0.235),
        (0.24, 0.338, 0.325, 0.275),
        (0.38, 0.328, 0.318, 0.265),
        (0.52, 0.278, 0.268, 0.235),
        (0.65, 0.222, 0.212, 0.195),
        (0.75, 0.205, 0.198, 0.186),  # gentle neck
        (0.84, 0.206, 0.202, 0.188),  # cheeks / head
        (0.92, 0.178, 0.175, 0.168),
        (0.97, 0.115, 0.112, 0.110),
        (1.00, 0.000, 0.000, 0.000),
    ]
    ts = [p[0] for p in pts]
    rx = float(np.interp(t, ts, [p[1] for p in pts]))
    ry_f = float(np.interp(t, ts, [p[2] for p in pts]))
    ry_b = float(np.interp(t, ts, [p[3] for p in pts]))
    return z, rx, ry_f, ry_b


def build_body(col, mat):
    bm = bmesh.new()
    n_rings = 48
    n_segs = 56
    uv_layer = bm.loops.layers.uv.new("UVMap")

    rings = []
    # Bottom pole
    z0, _, _, _ = body_profile_radius(0.0)
    v_bot = bm.verts.new((0.0, 0.0, z0))

    # Intermediate rings
    for i in range(1, n_rings):
        t = i / n_rings
        z, rx, ry_f, ry_b = body_profile_radius(t)
        ring = []
        for j in range(n_segs):
            # theta = 0 at back (+Y), pi at front (-Y), 2pi at back (+Y)
            theta = (j / n_segs) * 2.0 * math.pi
            sin_t = math.sin(theta)
            cos_t = math.cos(theta)
            x = rx * sin_t
            # cos_t < 0 is front (-Y), cos_t > 0 is back (+Y)
            ry = ry_f if cos_t < 0 else ry_b
            y = ry * cos_t
            ring.append(bm.verts.new((x, y, z)))
        rings.append((t, ring))

    # Top pole
    z1, _, _, _ = body_profile_radius(1.0)
    v_top = bm.verts.new((0.0, 0.0, z1))

    # Bottom fan
    _, first_ring = rings[0]
    for j in range(n_segs):
        jn = (j + 1) % n_segs
        f = bm.faces.new((v_bot, first_ring[jn], first_ring[j]))
        for loop in f.loops:
            if loop.vert == v_bot:
                loop[uv_layer].uv = ((j + 0.5) / n_segs, 0.0)
            elif loop.vert == first_ring[j]:
                loop[uv_layer].uv = (j / n_segs, 1.0 / n_rings)
            else:
                loop[uv_layer].uv = ((j + 1) / n_segs, 1.0 / n_rings)

    # Quad rings
    for i in range(len(rings) - 1):
        t0, r0 = rings[i]
        t1, r1 = rings[i + 1]
        for j in range(n_segs):
            jn = (j + 1) % n_segs
            f = bm.faces.new((r0[j], r0[jn], r1[jn], r1[j]))
            u0 = j / n_segs
            u1 = (j + 1) / n_segs
            uvs = [(u0, t0), (u1, t0), (u1, t1), (u0, t1)]
            for loop, uv in zip(f.loops, uvs):
                loop[uv_layer].uv = uv

    # Top fan
    t_last, last_ring = rings[-1]
    for j in range(n_segs):
        jn = (j + 1) % n_segs
        f = bm.faces.new((last_ring[j], last_ring[jn], v_top))
        for loop in f.loops:
            if loop.vert == v_top:
                loop[uv_layer].uv = ((j + 0.5) / n_segs, 1.0)
            elif loop.vert == last_ring[j]:
                loop[uv_layer].uv = (j / n_segs, t_last)
            else:
                loop[uv_layer].uv = ((j + 1) / n_segs, t_last)

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    obj = create_mesh_object("Fedro_Body", bm, col)
    obj.data.materials.append(mat)
    add_subsurf(obj, levels=2, render_levels=2)
    return obj


def build_beak(col, mat_orange, mat_mouth):
    """
    Wide, smooth, smiling cartoon penguin beak positioned around Z=0.815, Y=-0.195.
    Built as upper & lower mandibles with a clean smile line.
    """
    bm = bmesh.new()

    # Build upper mandible from lofted elliptical cross-sections along -Y
    # Profile from base (inside face y=-0.16) to tip (y=-0.305)
    sections_upper = [
        # (y, z_center, half_w, z_top, z_bot)
        (-0.160, 0.804, 0.126, 0.048, -0.010),
        (-0.192, 0.802, 0.132, 0.042, -0.010),
        (-0.228, 0.798, 0.116, 0.032, -0.007),
        (-0.262, 0.794, 0.080, 0.022, -0.004),
        (-0.292, 0.791, 0.034, 0.011, -0.002),
        (-0.308, 0.789, 0.010, 0.004, -0.001),
    ]

    n_seg = 24
    rings = []
    for s_idx, (y, zc, hw, zt, zb) in enumerate(sections_upper):
        ring = []
        for j in range(n_seg):
            ang = (j / n_seg) * 2.0 * math.pi
            ca = math.cos(ang)
            sa = math.sin(ang)
            x = hw * ca
            # Upper arch vs flat-ish lower smile edge
            if sa >= 0:
                # Peak ridge slightly sharper at center
                ridge = (1.0 - abs(ca)) ** 1.4 * 0.008 * (1.0 - s_idx / len(sections_upper))
                z = zc + zt * (sa ** 0.85) + ridge
            else:
                z = zc + zb * ((-sa) ** 0.8)
            # Smile curve: corners lift up slightly!
            smile_lift = (abs(ca) ** 1.8) * 0.014 * (1.0 - 0.5 * (s_idx / len(sections_upper)))
            z += smile_lift
            ring.append(bm.verts.new((x, y, z)))
        rings.append(ring)

    # Cap base & tip
    v_base = bm.verts.new((0.0, -0.155, 0.822))
    v_tip = bm.verts.new((0.0, -0.312, 0.806))

    for j in range(n_seg):
        jn = (j + 1) % n_seg
        bm.faces.new((v_base, rings[0][j], rings[0][jn]))
        bm.faces.new((rings[-1][j], v_tip, rings[-1][jn]))

    for i in range(len(rings) - 1):
        for j in range(n_seg):
            jn = (j + 1) % n_seg
            bm.faces.new((rings[i][j], rings[i + 1][j], rings[i + 1][jn], rings[i][jn]))

    # Lower mandible (tucked neatly underneath, creating a smiling lower lip)
    sections_lower = [
        (-0.165, 0.805, 0.118, 0.008, -0.026),
        (-0.195, 0.803, 0.115, 0.008, -0.028),
        (-0.230, 0.801, 0.095, 0.006, -0.024),
        (-0.265, 0.799, 0.060, 0.004, -0.016),
        (-0.292, 0.799, 0.022, 0.002, -0.008),
    ]
    rings_low = []
    for s_idx, (y, zc, hw, zt, zb) in enumerate(sections_lower):
        ring = []
        for j in range(n_seg):
            ang = (j / n_seg) * 2.0 * math.pi
            ca = math.cos(ang)
            sa = math.sin(ang)
            x = hw * ca
            z = zc + (zt * sa if sa >= 0 else zb * ((-sa) ** 0.85))
            smile_lift = (abs(ca) ** 1.8) * 0.012
            z += smile_lift
            ring.append(bm.verts.new((x, y, z)))
        rings_low.append(ring)

    v_lbase = bm.verts.new((0.0, -0.160, 0.798))
    v_ltip = bm.verts.new((0.0, -0.298, 0.799))
    for j in range(n_seg):
        jn = (j + 1) % n_seg
        bm.faces.new((v_lbase, rings_low[0][j], rings_low[0][jn]))
        bm.faces.new((rings_low[-1][j], v_ltip, rings_low[-1][jn]))

    for i in range(len(rings_low) - 1):
        for j in range(n_seg):
            jn = (j + 1) % n_seg
            bm.faces.new((rings_low[i][j], rings_low[i + 1][j], rings_low[i + 1][jn], rings_low[i][jn]))

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    obj = create_mesh_object("Fedro_Beak", bm, col)
    obj.data.materials.append(mat_orange)
    add_subsurf(obj, levels=2, render_levels=2)
    return obj


def build_sunglasses(col, mat_frame, mat_lens):
    """
    Oversized chunky rectangular black sunglasses with thick frames, bridge,
    curved temples hugging the head, and glossy dark reflective lenses.
    Positioned around Z=0.875, Y=-0.195..0.02.
    """
    bm_frame = bmesh.new()
    bm_lens = bmesh.new()

    def make_rounded_rect_loop(cx, cy, cz, w, h, r, n_per_corner=6):
        pts = []
        hw = w * 0.5 - r
        hh = h * 0.5 - r
        corners = [(hw, hh, 0.0), (-hw, hh, math.pi * 0.5), (-hw, -hh, math.pi), (hw, -hh, math.pi * 1.5)]
        for ccx, ccy, start_a in corners:
            for k in range(n_per_corner):
                a = start_a + (k / n_per_corner) * (math.pi * 0.5)
                px = cx + ccx + r * math.cos(a)
                pz = cz + ccy + r * math.sin(a)
                # Slight wrap curvature around head
                wrap_y = cy + (px * px) * 0.38
                pts.append(Vector((px, wrap_y, pz)))
        return pts

    # Create left and right chunky frames
    for side in (-1.0, 1.0):
        cx = side * 0.095
        cz = 0.875
        cy_front = -0.228
        cy_back = -0.194

        outer_f = make_rounded_rect_loop(cx, cy_front, cz, 0.165, 0.118, 0.028)
        outer_b = make_rounded_rect_loop(cx, cy_back, cz, 0.165, 0.118, 0.028)
        inner_f = make_rounded_rect_loop(cx, cy_front - 0.002, cz, 0.122, 0.080, 0.018)
        inner_b = make_rounded_rect_loop(cx, cy_back + 0.002, cz, 0.122, 0.080, 0.018)

        n = len(outer_f)
        vo_f = [bm_frame.verts.new(p) for p in outer_f]
        vo_b = [bm_frame.verts.new(p) for p in outer_b]
        vi_f = [bm_frame.verts.new(p) for p in inner_f]
        vi_b = [bm_frame.verts.new(p) for p in inner_b]

        for i in range(n):
            inext = (i + 1) % n
            # Front bevel face
            bm_frame.faces.new((vo_f[i], vo_f[inext], vi_f[inext], vi_f[i]))
            # Outer rim
            bm_frame.faces.new((vo_b[i], vo_b[inext], vo_f[inext], vo_f[i]))
            # Inner rim
            bm_frame.faces.new((vi_f[i], vi_f[inext], vi_b[inext], vi_b[i]))
            # Back face
            bm_frame.faces.new((vi_b[i], vi_b[inext], vo_b[inext], vo_b[i]))

        # Lens mesh (slightly recessed inside frame, curved)
        lens_pts = make_rounded_rect_loop(cx, cy_front + 0.010, cz, 0.130, 0.088, 0.019)
        vl_f = [bm_lens.verts.new(p) for p in lens_pts]
        vl_b = [bm_lens.verts.new(p + Vector((0.0, 0.008, 0.0))) for p in lens_pts]
        vc_f = bm_lens.verts.new((cx, cy_front + 0.006 + (cx * cx) * 0.38, cz))
        vc_b = bm_lens.verts.new((cx, cy_front + 0.016 + (cx * cx) * 0.38, cz))
        for i in range(n):
            inext = (i + 1) % n
            bm_lens.faces.new((vc_f, vl_f[i], vl_f[inext]))
            bm_lens.faces.new((vc_b, vl_b[inext], vl_b[i]))
            bm_lens.faces.new((vl_f[i], vl_b[i], vl_b[inext], vl_f[inext]))

    # Nose bridge
    b_res = bmesh.ops.create_cube(bm_frame, size=1.0)
    for v in b_res["verts"]:
        v.co.x *= 0.048
        v.co.y = v.co.y * 0.026 - 0.212
        v.co.z = v.co.z * 0.028 + 0.892

    # Temples (arms) hugging the head from outer corners back toward ears
    for side in (-1.0, 1.0):
        temple_pts = [
            (side * 0.172, -0.205, 0.896, 0.009, 0.014),
            (side * 0.194, -0.165, 0.900, 0.008, 0.013),
            (side * 0.204, -0.105, 0.902, 0.008, 0.012),
            (side * 0.200, -0.040, 0.898, 0.007, 0.010),
            (side * 0.185, 0.015, 0.884, 0.006, 0.008),
        ]
        t_rings = []
        for x, y, z, hw, hh in temple_pts:
            ring = [
                bm_frame.verts.new((x - hw, y, z - hh)),
                bm_frame.verts.new((x + hw, y, z - hh)),
                bm_frame.verts.new((x + hw, y, z + hh)),
                bm_frame.verts.new((x - hw, y, z + hh)),
            ]
            t_rings.append(ring)
        bm_frame.faces.new(t_rings[0][::-1])
        bm_frame.faces.new(t_rings[-1])
        for i in range(len(t_rings) - 1):
            for j in range(4):
                jn = (j + 1) % 4
                bm_frame.faces.new((t_rings[i][j], t_rings[i + 1][j], t_rings[i + 1][jn], t_rings[i][jn]))

    bmesh.ops.recalc_face_normals(bm_frame, faces=bm_frame.faces)
    bmesh.ops.recalc_face_normals(bm_lens, faces=bm_lens.faces)

    obj_frame = create_mesh_object("Fedro_GlassesFrame", bm_frame, col)
    obj_frame.data.materials.append(mat_frame)
    bevel = obj_frame.modifiers.new(name="Bevel", type="BEVEL")
    bevel.width = 0.004
    bevel.segments = 2
    add_subsurf(obj_frame, levels=1, render_levels=2)

    obj_lens = create_mesh_object("Fedro_GlassesLens", bm_lens, col)
    obj_lens.data.materials.append(mat_lens)
    add_subsurf(obj_lens, levels=1, render_levels=2)

    return obj_frame, obj_lens


def build_fedora(col, mat_felt, mat_band):
    """
    Black fedora hat with pinched crown, curved brim, charcoal satin hatband,
    and slight jaunty tilt.
    """
    bm_hat = bmesh.new()
    n_seg = 48

    # Build brim + crown in local hat coordinates (center at origin, base at z=0)
    # Brim: radial rings from r=0.175 out to r=0.315, then rolled edge, then underside back to r=0.175
    brim_profile = [
        (0.172, 0.006),
        (0.220, 0.004),
        (0.275, 0.005),
        (0.312, 0.008),
        (0.316, 0.002),
        (0.310, -0.005),
        (0.265, -0.007),
        (0.210, -0.005),
        (0.172, -0.002),
    ]

    brim_rings = []
    for r, bz in brim_profile:
        ring = []
        for j in range(n_seg):
            ang = (j / n_seg) * 2.0 * math.pi
            ca = math.cos(ang)  # +1 right, -1 left
            sa = math.sin(ang)  # -1 front (-Y), +1 back (+Y)
            # Slightly oval (longer front-to-back)
            rx = r * 0.94
            ry = r * 1.06
            x = rx * ca
            y = ry * sa
            # Classic fedora brim curve: sides curl up, front/back dip down
            brim_t = max(0.0, (r - 0.175) / (0.316 - 0.175))
            curve_z = (ca * ca * 0.022 - sa * sa * 0.026) * (brim_t ** 1.4)
            ring.append(bm_hat.verts.new((x, y, bz + curve_z)))
        brim_rings.append(ring)

    for i in range(len(brim_rings) - 1):
        for j in range(n_seg):
            jn = (j + 1) % n_seg
            bm_hat.faces.new((brim_rings[i][j], brim_rings[i][jn], brim_rings[i + 1][jn], brim_rings[i + 1][j]))

    # Crown rising from brim inner edge
    crown_levels = [
        (0.174, 0.004),
        (0.172, 0.038),
        (0.165, 0.085),
        (0.152, 0.135),
        (0.136, 0.175),
        (0.118, 0.198),
        (0.080, 0.202),
        (0.040, 0.192),
    ]
    crown_rings = []
    for lvl_idx, (r, cz) in enumerate(crown_levels):
        ring = []
        t_h = cz / 0.202
        for j in range(n_seg):
            ang = (j / n_seg) * 2.0 * math.pi
            ca = math.cos(ang)
            sa = math.sin(ang)  # -1 is front (-Y)
            # Front pinch on upper half of crown
            front_factor = max(0.0, -sa)
            pinch = 0.0
            if t_h > 0.35:
                # Two side pinches on front-left and front-right
                pinch = 0.030 * math.exp(-((abs(ca) - 0.52) / 0.28) ** 2) * front_factor * ((t_h - 0.35) / 0.65)
            rx = (r - pinch) * 0.94
            ry = r * 1.06
            x = rx * ca
            y = ry * sa
            # Center crease dip on top
            top_dip = 0.0
            if lvl_idx >= 5:
                top_dip = -0.022 * math.exp(-(ca / 0.42) ** 2) * ((lvl_idx - 4) / 3.0)
            ring.append(bm_hat.verts.new((x, y, cz + top_dip)))
        crown_rings.append(ring)

    for i in range(len(crown_rings) - 1):
        for j in range(n_seg):
            jn = (j + 1) % n_seg
            bm_hat.faces.new((crown_rings[i][j], crown_rings[i][jn], crown_rings[i + 1][jn], crown_rings[i + 1][j]))

    # Cap crown top
    v_ctop = bm_hat.verts.new((0.0, 0.0, 0.174))
    for j in range(n_seg):
        jn = (j + 1) % n_seg
        bm_hat.faces.new((crown_rings[-1][j], crown_rings[-1][jn], v_ctop))

    # Cap underside of brim (closed inside head)
    v_cbot = bm_hat.verts.new((0.0, 0.0, -0.002))
    for j in range(n_seg):
        jn = (j + 1) % n_seg
        bm_hat.faces.new((brim_rings[-1][jn], brim_rings[-1][j], v_cbot))

    bmesh.ops.recalc_face_normals(bm_hat, faces=bm_hat.faces)
    obj_hat = create_mesh_object("Fedro_Fedora", bm_hat, col)
    obj_hat.data.materials.append(mat_felt)
    add_subsurf(obj_hat, levels=2, render_levels=2)

    # Satin Hatband
    bm_band = bmesh.new()
    band_levels = [
        (0.177, 0.006),
        (0.175, 0.044),
    ]
    band_rings = []
    for r, bz in band_levels:
        ring = []
        for j in range(n_seg):
            ang = (j / n_seg) * 2.0 * math.pi
            x = r * 0.94 * math.cos(ang)
            y = r * 1.06 * math.sin(ang)
            ring.append(bm_band.verts.new((x, y, bz)))
        band_rings.append(ring)
    for j in range(n_seg):
        jn = (j + 1) % n_seg
        bm_band.faces.new((band_rings[0][j], band_rings[0][jn], band_rings[1][jn], band_rings[1][j]))
    bmesh.ops.recalc_face_normals(bm_band, faces=bm_band.faces)
    obj_band = create_mesh_object("Fedro_FedoraBand", bm_band, col)
    obj_band.data.materials.append(mat_band)
    add_subsurf(obj_band, levels=2, render_levels=2)

    # Position & jaunty tilt on Fedro's head
    hat_loc = Vector((0.008, 0.012, 0.962))
    hat_rot = Euler((math.radians(7.0), math.radians(-5.5), math.radians(4.0)), "XYZ")
    for o in (obj_hat, obj_band):
        o.location = hat_loc
        o.rotation_euler = hat_rot

    return obj_hat, obj_band


def build_necktie(col, mat_tie):
    """
    Formal black necktie with Windsor knot at upper chest (Z~0.68) and
    tapered blade draping naturally along Fedro's round front belly.
    """
    bm = bmesh.new()

    # 1. Windsor Knot (sculpted rounded trapezoid)
    knot_levels = [
        # (z, hw, hd)
        (0.706, 0.032, 0.018),
        (0.688, 0.035, 0.022),
        (0.664, 0.024, 0.018),
        (0.648, 0.017, 0.014),
    ]
    knot_rings = []
    n_k = 16
    for kz, hw, hd in knot_levels:
        t_b = (kz - 0.095) / (1.02 - 0.095)
        _, _, ry_f, _ = body_profile_radius(t_b)
        y_surf = -ry_f - 0.005
        ring = []
        for j in range(n_k):
            a = (j / n_k) * 2.0 * math.pi
            x = hw * math.cos(a)
            y = y_surf + hd * (math.sin(a) - 0.35)
            ring.append(bm.verts.new((x, y, kz)))
        knot_rings.append(ring)

    v_ktop = bm.verts.new((0.0, knot_rings[0][0].co.y - 0.005, 0.710))
    v_kbot = bm.verts.new((0.0, knot_rings[-1][0].co.y - 0.004, 0.644))
    for j in range(n_k):
        jn = (j + 1) % n_k
        bm.faces.new((v_ktop, knot_rings[0][jn], knot_rings[0][j]))
        bm.faces.new((v_kbot, knot_rings[-1][j], knot_rings[-1][jn]))
    for i in range(len(knot_rings) - 1):
        for j in range(n_k):
            jn = (j + 1) % n_k
            bm.faces.new((knot_rings[i][j], knot_rings[i + 1][j], knot_rings[i + 1][jn], knot_rings[i][jn]))

    # 2. Tie Blade draping cleanly over belly contour
    blade_specs = [
        # (z, half_width, thickness)
        (0.652, 0.017, 0.010),
        (0.600, 0.022, 0.010),
        (0.540, 0.029, 0.011),
        (0.470, 0.037, 0.012),
        (0.400, 0.044, 0.012),
        (0.340, 0.046, 0.012),
        (0.285, 0.032, 0.010),
        (0.245, 0.012, 0.007),
    ]
    blade_rings = []
    for bz, hw, th in blade_specs:
        t_b = (bz - 0.095) / (1.02 - 0.095)
        _, rx_b, ry_f, _ = body_profile_radius(t_b)
        # Follow elliptical front contour of belly + 7mm clearance
        y_center = -ry_f - 0.007
        ring = []
        # 8-vertex flattened hexagonal cross-section for crisp tie edges
        pts = [
            (-hw, 0.0),
            (-hw * 0.55, -th * 0.55),
            (0.0, -th * 0.7),
            (hw * 0.55, -th * 0.55),
            (hw, 0.0),
            (hw * 0.55, th * 0.35),
            (0.0, th * 0.45),
            (-hw * 0.55, th * 0.35),
        ]
        for px, py in pts:
            # Curve slightly around belly X
            y_curve = (px * px) * 0.65
            ring.append(bm.verts.new((px, y_center + py + y_curve, bz)))
        blade_rings.append(ring)

    # Tip point
    t_tip = (0.222 - 0.095) / (1.02 - 0.095)
    _, _, ry_tip, _ = body_profile_radius(t_tip)
    v_tip = bm.verts.new((0.0, -ry_tip - 0.007, 0.222))

    # Cap top of blade inside knot
    v_btop = bm.verts.new((0.0, blade_rings[0][0].co.y, 0.656))
    n_b = 8
    for j in range(n_b):
        jn = (j + 1) % n_b
        bm.faces.new((v_btop, blade_rings[0][jn], blade_rings[0][j]))
        bm.faces.new((blade_rings[-1][j], v_tip, blade_rings[-1][jn]))

    for i in range(len(blade_rings) - 1):
        for j in range(n_b):
            jn = (j + 1) % n_b
            bm.faces.new((blade_rings[i][j], blade_rings[i + 1][j], blade_rings[i + 1][jn], blade_rings[i][jn]))

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    obj = create_mesh_object("Fedro_Necktie", bm, col)
    obj.data.materials.append(mat_tie)
    add_subsurf(obj, levels=2, render_levels=2)
    return obj


def build_flipper(col, side_str, side_sign, mat_black, mat_inner):
    """
    Smooth, anatomically convincing penguin flipper in natural A-pose.
    side_sign: +1 for Left (+X), -1 for Right (-X).
    Outer/top faces get mat_black (slot 0), inner/underside faces get mat_inner (slot 1).
    Includes subtle inner thumb contour near the wrist/tip.
    """
    bm = bmesh.new()

    # Stations along the flipper from shoulder socket out & down (natural rest A-pose)
    # (x_dist, z_offset, chord_y, thick_z, thumb_bulge)
    stations = [
        (0.00, 0.000, 0.072, 0.036, 0.000),  # Shoulder socket (inside torso)
        (0.07, -0.022, 0.068, 0.030, 0.000),  # Upper arm
        (0.16, -0.068, 0.066, 0.025, 0.000),  # Mid / Elbow
        (0.26, -0.130, 0.068, 0.020, 0.008),  # Forearm
        (0.35, -0.190, 0.064, 0.015, 0.018),  # Wrist with subtle thumb contour on leading (-Y) edge
        (0.43, -0.242, 0.044, 0.011, 0.004),  # Taper
        (0.49, -0.278, 0.018, 0.007, 0.000),  # Rounded tip
    ]

    shoulder_origin = Vector((side_sign * 0.225, 0.005, 0.635))
    n_seg = 16
    rings = []

    for x_d, z_off, chord, thick, thumb in stations:
        ring = []
        cx = shoulder_origin.x + side_sign * x_d
        cz = shoulder_origin.z + z_off
        cy = shoulder_origin.y + 0.015 * (x_d / 0.49)  # Slight sweep back
        for j in range(n_seg):
            ang = (j / n_seg) * 2.0 * math.pi
            # ang=0..pi is upper/outer (+Z local), ang=pi..2pi is inner/under (-Z local)
            ca = math.cos(ang)  # -1 is leading edge (-Y), +1 is trailing edge (+Y)
            sa = math.sin(ang)
            local_y = chord * ca
            # Add subtle thumb contour on leading edge (-Y)
            if ca < -0.35:
                local_y -= thumb * ((-ca - 0.35) / 0.65)
            local_z = thick * sa
            # Tilt flipper blade slightly forward/down
            tilt = math.radians(18.0)
            wy = cy + local_y * math.cos(tilt) - local_z * math.sin(tilt)
            wz = cz + local_y * math.sin(tilt) + local_z * math.cos(tilt)
            ring.append(bm.verts.new((cx, wy, wz)))
        rings.append(ring)

    # Cap root and tip
    v_root = bm.verts.new(shoulder_origin + Vector((-side_sign * 0.02, 0.0, 0.0)))
    v_tip = bm.verts.new(shoulder_origin + Vector((side_sign * 0.515, 0.018, -0.292)))

    for j in range(n_seg):
        jn = (j + 1) % n_seg
        f0 = bm.faces.new((v_root, rings[0][jn], rings[0][j]) if side_sign > 0 else (v_root, rings[0][j], rings[0][jn]))
        f0.material_index = 0
        f1 = bm.faces.new((rings[-1][j], rings[-1][jn], v_tip) if side_sign > 0 else (rings[-1][jn], rings[-1][j], v_tip))
        f1.material_index = 0 if j < n_seg // 2 else 1

    for i in range(len(rings) - 1):
        for j in range(n_seg):
            jn = (j + 1) % n_seg
            if side_sign > 0:
                f = bm.faces.new((rings[i][j], rings[i][jn], rings[i + 1][jn], rings[i + 1][j]))
            else:
                f = bm.faces.new((rings[i][jn], rings[i][j], rings[i + 1][j], rings[i + 1][jn]))
            # Upper half black (0), lower/inner half soft grey-white (1)
            f.material_index = 0 if (0 <= j < n_seg // 2) else 1

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    obj = create_mesh_object(f"Fedro_Flipper_{side_str}", bm, col)
    obj.data.materials.append(mat_black)
    obj.data.materials.append(mat_inner)
    add_subsurf(obj, levels=2, render_levels=2)
    return obj


def build_foot(col, side_str, side_sign, mat_orange):
    """
    Sturdy ankle + 3-toed webbed orange foot resting cleanly on Z=0.
    side_sign: +1 for Left (+X), -1 for Right (-X).
    """
    bm = bmesh.new()
    foot_x = side_sign * 0.135
    foot_y = -0.025
    toe_out_angle = side_sign * math.radians(10.0)  # Slight natural outward stance

    def rot_foot(pt):
        c = math.cos(toe_out_angle)
        s = math.sin(toe_out_angle)
        rx = pt.x * c - pt.y * s
        ry = pt.x * s + pt.y * c
        return Vector((foot_x + rx, foot_y + ry, pt.z))

    # 1. Ankle cylinder blending into foot pad
    ankle_levels = [
        (0.125, 0.040),
        (0.075, 0.036),
        (0.042, 0.039),
        (0.020, 0.048),
        (0.002, 0.046),
    ]
    n_a = 16
    a_rings = []
    for az, ar in ankle_levels:
        ring = []
        for j in range(n_a):
            ang = (j / n_a) * 2.0 * math.pi
            ring.append(bm.verts.new(rot_foot(Vector((ar * math.cos(ang), ar * 1.15 * math.sin(ang), az)))))
        a_rings.append(ring)

    v_atop = bm.verts.new(rot_foot(Vector((0.0, 0.0, 0.145))))
    v_abot = bm.verts.new(rot_foot(Vector((0.0, 0.0, 0.0))))
    for j in range(n_a):
        jn = (j + 1) % n_a
        bm.faces.new((v_atop, a_rings[0][j], a_rings[0][jn]))
        bm.faces.new((v_abot, a_rings[-1][jn], a_rings[-1][j]))
    for i in range(len(a_rings) - 1):
        for j in range(n_a):
            jn = (j + 1) % n_a
            bm.faces.new((a_rings[i][j], a_rings[i + 1][j], a_rings[i + 1][jn], a_rings[i][jn]))

    # 2. Three rounded toes fanning forward (-Y in local foot space)
    toe_specs = [
        # (angle_deg, length, width, height)
        (-28.0, 0.140, 0.028, 0.026),
        (0.0, 0.165, 0.030, 0.028),
        (28.0, 0.140, 0.028, 0.026),
    ]
    toe_base_centers = []
    for t_deg, t_len, t_w, t_h in toe_specs:
        ta = math.radians(t_deg)
        dir_v = Vector((math.sin(ta), -math.cos(ta), 0.0))
        perp_v = Vector((math.cos(ta), math.sin(ta), 0.0))

        t_stations = [
            (0.020, t_w * 0.95, t_h * 1.10, 0.000),
            (t_len * 0.38, t_w * 0.90, t_h * 0.95, 0.000),
            (t_len * 0.72, t_w * 0.85, t_h * 0.88, 0.001),
            (t_len * 0.92, t_w * 0.65, t_h * 0.72, 0.004),
            (t_len * 1.00, t_w * 0.25, t_h * 0.35, 0.008),
        ]
        n_t = 12
        t_rings = []
        for dist, w, h, z_lift in t_stations:
            center = dir_v * dist
            ring = []
            for j in range(n_t):
                ang = (j / n_t) * 2.0 * math.pi
                ca = math.cos(ang)
                sa = math.sin(ang)
                # Flat bottom at z=0 (+ z_lift)
                z = z_lift + (h * (1.0 + sa) * 0.52 if sa >= -0.4 else h * 0.08)
                p = center + perp_v * (w * ca)
                p.z = max(0.0, z)
                ring.append(bm.verts.new(rot_foot(p)))
            t_rings.append(ring)

        v_troot = bm.verts.new(rot_foot(dir_v * 0.01 + Vector((0, 0, t_h * 0.5))))
        v_ttip = bm.verts.new(rot_foot(dir_v * (t_len * 1.04) + Vector((0, 0, 0.011))))
        for j in range(n_t):
            jn = (j + 1) % n_t
            bm.faces.new((v_troot, t_rings[0][jn], t_rings[0][j]))
            bm.faces.new((t_rings[-1][j], t_rings[-1][jn], v_ttip))
        for i in range(len(t_rings) - 1):
            for j in range(n_t):
                jn = (j + 1) % n_t
                bm.faces.new((t_rings[i][j], t_rings[i][jn], t_rings[i + 1][jn], t_rings[i + 1][j]))
        toe_base_centers.append((dir_v, t_len))

    # 3. Webbed membranes between toes
    for idx in range(2):
        d1, l1 = toe_base_centers[idx]
        d2, l2 = toe_base_centers[idx + 1]
        p_in = (d1 + d2).normalized() * 0.030
        p_w1 = d1 * (l1 * 0.68)
        p_w2 = d2 * (l2 * 0.68)
        p_mid = (p_w1 + p_w2) * 0.44  # Slight inward scallop on web edge

        # Thin webbed wedge (top & bottom)
        pts_top = [
            rot_foot(Vector((p_in.x, p_in.y, 0.014))),
            rot_foot(Vector((p_w1.x, p_w1.y, 0.010))),
            rot_foot(Vector((p_mid.x, p_mid.y, 0.008))),
            rot_foot(Vector((p_w2.x, p_w2.y, 0.010))),
        ]
        pts_bot = [
            rot_foot(Vector((p_in.x, p_in.y, 0.001))),
            rot_foot(Vector((p_w1.x, p_w1.y, 0.001))),
            rot_foot(Vector((p_mid.x, p_mid.y, 0.001))),
            rot_foot(Vector((p_w2.x, p_w2.y, 0.001))),
        ]
        vt = [bm.verts.new(p) for p in pts_top]
        vb = [bm.verts.new(p) for p in pts_bot]
        bm.faces.new(vt)
        bm.faces.new(vb[::-1])
        for j in range(4):
            jn = (j + 1) % 4
            bm.faces.new((vb[j], vb[jn], vt[jn], vt[j]))

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    obj = create_mesh_object(f"Fedro_Foot_{side_str}", bm, col)
    obj.data.materials.append(mat_orange)
    add_subsurf(obj, levels=2, render_levels=2)
    return obj


# ---------------------------------------------------------------------------
# Armature & Rigging (FedroRig)
# ---------------------------------------------------------------------------
def build_armature(col):
    arm_data = bpy.data.armatures.new("FedroRig_Data")
    arm_obj = bpy.data.objects.new("FedroRig", arm_data)
    col.objects.link(arm_obj)
    arm_obj.show_in_front = True

    bpy.context.view_layer.objects.active = arm_obj
    bpy.ops.object.mode_set(mode="EDIT")
    eb = arm_data.edit_bones

    def add_bone(name, head, tail, parent=None, connect=False):
        b = eb.new(name)
        b.head = Vector(head)
        b.tail = Vector(tail)
        if parent is not None:
            b.parent = parent
            b.use_connect = connect
        return b

    # Spine chain
    root = add_bone("Root", (0, 0, 0), (0, 0, 0.14))
    pelvis = add_bone("Pelvis", (0, 0, 0.16), (0, 0, 0.34), parent=root)
    spine = add_bone("Spine", (0, 0, 0.34), (0, 0, 0.54), parent=pelvis, connect=True)
    chest = add_bone("Chest", (0, 0, 0.54), (0, 0, 0.72), parent=spine, connect=True)
    neck = add_bone("Neck", (0, 0, 0.72), (0, 0, 0.80), parent=chest, connect=True)
    head = add_bone("Head", (0, 0, 0.80), (0, 0, 1.04), parent=neck, connect=True)

    # Tie chain
    tie_top = add_bone("Tie_Top", (0, -0.22, 0.68), (0, -0.28, 0.54), parent=chest)
    tie_mid = add_bone("Tie_Mid", (0, -0.28, 0.54), (0, -0.32, 0.38), parent=tie_top, connect=True)
    tie_tip = add_bone("Tie_Tip", (0, -0.32, 0.38), (0, -0.29, 0.22), parent=tie_mid, connect=True)

    # Flipper chains (L = +X, R = -X)
    for side_str, s in (("L", 1.0), ("R", -1.0)):
        sh = add_bone(f"Shoulder_{side_str}", (s * 0.21, 0.005, 0.64), (s * 0.30, 0.008, 0.61), parent=chest)
        ua = add_bone(f"UpperArm_{side_str}", (s * 0.30, 0.008, 0.61), (s * 0.44, 0.012, 0.52), parent=sh, connect=True)
        fa = add_bone(f"Forearm_{side_str}", (s * 0.44, 0.012, 0.52), (s * 0.59, 0.016, 0.43), parent=ua, connect=True)
        ft = add_bone(f"FlipperTip_{side_str}", (s * 0.59, 0.016, 0.43), (s * 0.72, 0.020, 0.35), parent=fa, connect=True)

        # Leg / Foot chains
        hip = add_bone(f"Hip_{side_str}", (s * 0.135, -0.01, 0.22), (s * 0.135, -0.02, 0.08), parent=pelvis)
        ankle = add_bone(f"Ankle_{side_str}", (s * 0.135, -0.02, 0.08), (s * 0.135, -0.025, 0.015), parent=hip, connect=True)
        add_bone(f"Foot_{side_str}", (s * 0.135, -0.025, 0.015), (s * 0.135, -0.15, 0.015), parent=ankle, connect=True)

    bpy.ops.object.mode_set(mode="OBJECT")
    return arm_obj


def assign_rigid_weight(obj, arm_obj, bone_name):
    obj.parent = arm_obj
    mod = obj.modifiers.new(name="Armature", type="ARMATURE")
    mod.object = arm_obj
    vg = obj.vertex_groups.new(name=bone_name)
    vg.add([v.index for v in obj.data.vertices], 1.0, "REPLACE")


def assign_chain_weights(obj, arm_obj, bone_segments):
    """
    Smooth distance-based capsule/segment skinning so deformation is guaranteed
    smooth without relying on bone-heat failures on thin/overlapping meshes.
    bone_segments: list of (bone_name, Vector_head, Vector_tail, falloff_radius)
    """
    obj.parent = arm_obj
    mod = obj.modifiers.new(name="Armature", type="ARMATURE")
    mod.object = arm_obj
    vgroups = {name: obj.vertex_groups.new(name=name) for name, _, _, _ in bone_segments}

    for v in obj.data.vertices:
        p = obj.matrix_world @ v.co
        weights = {}
        total = 0.0
        for name, a, b, rad in bone_segments:
            ab = b - a
            ab_len2 = ab.length_squared
            t = 0.0 if ab_len2 < 1e-8 else max(0.0, min(1.0, (p - a).dot(ab) / ab_len2))
            closest = a + ab * t
            dist = (p - closest).length
            w = math.exp(-((dist / rad) ** 2) * 2.5)
            if w > 1e-4:
                weights[name] = w
                total += w
        if total > 0.0:
            # Keep top 4 influences for clean glTF 2.0 skinning
            top4 = sorted(weights.items(), key=lambda kv: kv[1], reverse=True)[:4]
            top_sum = sum(w for _, w in top4)
            for name, w in top4:
                vgroups[name].add([v.index], w / top_sum, "REPLACE")
        else:
            vgroups[bone_segments[0][0]].add([v.index], 1.0, "REPLACE")


def rig_fedro(arm_obj, parts):
    # Rigid head accessories
    for key in ("beak", "glasses_frame", "glasses_lens", "fedora", "fedora_band"):
        assign_rigid_weight(parts[key], arm_obj, "Head")

    # Body smooth spine weights
    assign_chain_weights(
        parts["body"],
        arm_obj,
        [
            ("Pelvis", Vector((0, 0, 0.14)), Vector((0, 0, 0.34)), 0.24),
            ("Spine", Vector((0, 0, 0.34)), Vector((0, 0, 0.54)), 0.22),
            ("Chest", Vector((0, 0, 0.54)), Vector((0, 0, 0.72)), 0.20),
            ("Neck", Vector((0, 0, 0.72)), Vector((0, 0, 0.80)), 0.16),
            ("Head", Vector((0, 0, 0.80)), Vector((0, 0, 1.04)), 0.22),
        ],
    )

    # Necktie smooth weights
    assign_chain_weights(
        parts["tie"],
        arm_obj,
        [
            ("Tie_Top", Vector((0, -0.22, 0.68)), Vector((0, -0.28, 0.54)), 0.12),
            ("Tie_Mid", Vector((0, -0.28, 0.54)), Vector((0, -0.32, 0.38)), 0.12),
            ("Tie_Tip", Vector((0, -0.32, 0.38)), Vector((0, -0.29, 0.22)), 0.12),
        ],
    )

    # Flippers & Feet
    for side_str, s in (("L", 1.0), ("R", -1.0)):
        assign_chain_weights(
            parts[f"flipper_{side_str}"],
            arm_obj,
            [
                (f"Shoulder_{side_str}", Vector((s * 0.21, 0.005, 0.64)), Vector((s * 0.30, 0.008, 0.61)), 0.12),
                (f"UpperArm_{side_str}", Vector((s * 0.30, 0.008, 0.61)), Vector((s * 0.44, 0.012, 0.52)), 0.12),
                (f"Forearm_{side_str}", Vector((s * 0.44, 0.012, 0.52)), Vector((s * 0.59, 0.016, 0.43)), 0.11),
                (f"FlipperTip_{side_str}", Vector((s * 0.59, 0.016, 0.43)), Vector((s * 0.72, 0.020, 0.35)), 0.10),
            ],
        )
        assign_chain_weights(
            parts[f"foot_{side_str}"],
            arm_obj,
            [
                (f"Hip_{side_str}", Vector((s * 0.135, -0.01, 0.22)), Vector((s * 0.135, -0.02, 0.08)), 0.08),
                (f"Ankle_{side_str}", Vector((s * 0.135, -0.02, 0.08)), Vector((s * 0.135, -0.025, 0.015)), 0.06),
                (f"Foot_{side_str}", Vector((s * 0.135, -0.025, 0.015)), Vector((s * 0.135, -0.15, 0.015)), 0.12),
            ],
        )


# ---------------------------------------------------------------------------
# Hero Pose (for preview render only; reset before glTF export)
# ---------------------------------------------------------------------------
def apply_hero_pose(arm_obj, enabled=True):
    pb = arm_obj.pose.bones
    for b in pb:
        b.rotation_mode = "XYZ"
        b.rotation_euler = (0.0, 0.0, 0.0)

    if not enabled:
        return

    # Subtle lively head tilt
    pb["Head"].rotation_euler = (math.radians(-3.0), math.radians(3.0), math.radians(-4.0))

    # Viewer's left (_R): raised in welcoming presenting gesture (+Y lifts -X up)
    pb["Shoulder_R"].rotation_euler = (math.radians(-10.0), math.radians(22.0), math.radians(10.0))
    pb["UpperArm_R"].rotation_euler = (math.radians(-28.0), math.radians(24.0), math.radians(12.0))
    pb["Forearm_R"].rotation_euler = (math.radians(-18.0), math.radians(24.0), math.radians(8.0))

    # Viewer's right (_L): elbow out, forearm bent inward toward hip (-Y bends +X down/in)
    pb["Shoulder_L"].rotation_euler = (math.radians(0.0), math.radians(-8.0), math.radians(8.0))
    pb["UpperArm_L"].rotation_euler = (math.radians(6.0), math.radians(-10.0), math.radians(12.0))
    pb["Forearm_L"].rotation_euler = (math.radians(10.0), math.radians(-84.0), math.radians(18.0))


# ---------------------------------------------------------------------------
# Studio Lighting & Render Setup
# ---------------------------------------------------------------------------
def setup_studio_and_render(col):
    scene = bpy.context.scene
    # Use Cycles if available, else EEVEE
    scene.render.engine = "CYCLES"
    try:
        scene.cycles.device = "CPU"
        scene.cycles.samples = 32
        scene.cycles.use_denoising = True
    except Exception:
        scene.render.engine = "BLENDER_EEVEE_NEXT"

    scene.render.resolution_x = 1280
    scene.render.resolution_y = 960
    scene.render.resolution_percentage = 100
    scene.view_settings.view_transform = "AgX"
    scene.view_settings.look = "AgX - Medium High Contrast"

    # Clean off-white studio world
    world = bpy.data.worlds.new("StudioWorld")
    scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes["Background"]
    bg.inputs["Color"].default_value = (0.95, 0.95, 0.94, 1.0)
    bg.inputs["Strength"].default_value = 0.42

    # Shadow-catcher / soft studio floor at Z=0
    bm_floor = bmesh.new()
    bmesh.ops.create_grid(bm_floor, x_segments=4, y_segments=4, size=4.0)
    floor_obj = create_mesh_object("StudioFloor", bm_floor, col)
    floor_obj.is_shadow_catcher = True

    def add_area_light(name, loc, rot_deg, energy, size, color=(1.0, 1.0, 1.0)):
        ldata = bpy.data.lights.new(name=name, type="AREA")
        ldata.energy = energy
        ldata.size = size
        ldata.color = color
        lobj = bpy.data.objects.new(name=name, object_data=ldata)
        lobj.location = loc
        lobj.rotation_euler = [math.radians(a) for a in rot_deg]
        col.objects.link(lobj)
        return lobj

    # Key light (front-left-top, softbox)
    add_area_light("KeyLight", (-1.8, -2.4, 2.3), (56, 0, -36), energy=105.0, size=1.8, color=(1.0, 0.98, 0.95))
    # Fill light (front-right)
    add_area_light("FillLight", (2.2, -2.0, 1.4), (68, 0, 46), energy=42.0, size=2.4, color=(0.92, 0.96, 1.0))
    # Rim light (back-top-right, separates black plumage & fedora)
    add_area_light("RimLight", (1.5, 2.2, 2.2), (118, 0, 145), energy=180.0, size=1.6, color=(0.95, 0.97, 1.0))
    # Top soft reflection card for glossy sunglasses lenses
    add_area_light("LensHighlight", (-0.5, -1.8, 1.6), (72, 0, -15), energy=45.0, size=0.65, color=(1.0, 1.0, 1.0))

    # Camera: 3/4 hero view matching reference
    cam_data = bpy.data.cameras.new("HeroCam")
    cam_data.lens = 58.0
    cam_obj = bpy.data.objects.new("HeroCam", cam_data)
    cam_obj.location = (0.52, -2.75, 0.72)
    # Point at Fedro's chest/head center (0, 0, 0.58)
    direction = Vector((0.0, 0.0, 0.58)) - cam_obj.location
    cam_obj.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()
    col.objects.link(cam_obj)
    scene.camera = cam_obj


# ---------------------------------------------------------------------------
# Main
# ---------------------------------------------------------------------------
def main():
    clear_scene()
    scene = bpy.context.scene

    fedro_col = bpy.data.collections.new("Fedro")
    scene.collection.children.link(fedro_col)
    studio_col = bpy.data.collections.new("Studio")
    scene.collection.children.link(studio_col)

    body_img = generate_body_texture(2048)
    mats = create_materials(body_img)

    parts = {
        "body": build_body(fedro_col, mats["body"]),
        "beak": build_beak(fedro_col, mats["orange"], mats["mouth"]),
        "tie": build_necktie(fedro_col, mats["tie"]),
        "flipper_L": build_flipper(fedro_col, "L", 1.0, mats["black"], mats["flipper_inner"]),
        "flipper_R": build_flipper(fedro_col, "R", -1.0, mats["black"], mats["flipper_inner"]),
        "foot_L": build_foot(fedro_col, "L", 1.0, mats["orange"]),
        "foot_R": build_foot(fedro_col, "R", -1.0, mats["orange"]),
    }
    parts["glasses_frame"], parts["glasses_lens"] = build_sunglasses(
        fedro_col, mats["glasses_frame"], mats["glasses_lens"]
    )
    parts["fedora"], parts["fedora_band"] = build_fedora(
        fedro_col, mats["fedora_felt"], mats["fedora_band"]
    )

    arm_obj = build_armature(fedro_col)
    rig_fedro(arm_obj, parts)

    setup_studio_and_render(studio_col)

    # 1. Save clean rest-pose .blend and export .glb
    apply_hero_pose(arm_obj, enabled=False)
    bpy.ops.wm.save_as_mainfile(filepath=BLEND_OUT)

    # Select only Fedro collection objects for clean glTF export (exclude studio lights/floor/camera)
    bpy.ops.object.select_all(action="DESELECT")
    for obj in fedro_col.objects:
        obj.select_set(True)

    bpy.ops.export_scene.gltf(
        filepath=GLB_OUT,
        export_format="GLB",
        use_selection=True,
        export_yup=True,
        export_apply=True,
        export_materials="EXPORT",
        export_skins=True,
        export_animations=False,
    )

    # 2. Pose Fedro in the hero 3/4 reference pose and render studio preview PNG
    apply_hero_pose(arm_obj, enabled=True)
    scene.render.filepath = PREVIEW_OUT
    bpy.ops.render.render(write_still=True)
    print(f"Saved: {BLEND_OUT}, {GLB_OUT}, {PREVIEW_OUT}")


if __name__ == "__main__":
    main()
