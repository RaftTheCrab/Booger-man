# 3D modeling

**Pick when:** 3d, model, stl, step, glb, cad, print, openscad, blender, mesh, render, "make me a box/bracket/part".

## Pick the tool
- Precise part, parametric, 3D printable (bracket, box, enclosure, adapter) -> OpenSCAD (text `.scad` -> mesh, repeatable). Default.
- Organic, sculpted, scene, lighting, animation, nice render -> Blender headless: `blender -b -P script.py`.
- Repo already uses CadQuery / FreeCAD / Fusion scripts -> follow it.

Check installed: `openscad --version`, `blender --version`. Neither installed -> say so; never claim a file was rendered or validated.

## Units and rules
- Millimeters everywhere. Real dimensions as named variables at the top of the script.
- Printability: min wall 1.2-2mm, M3 holes 3.2-3.4mm (clearance +0.2-0.4mm), bridges < 10mm, overhangs <= 45deg or chamfered.
- One solid manifold. No zero-thickness walls, no open shells.
- Model in the final orientation, flat bottom on Z=0.

## OpenSCAD
Export STL: `openscad -o part.stl part.scad`
Fast preview PNG: `openscad -o part.png --imgsize=900,700 --viewall --autocenter part.scad`
Override a parameter: `openscad -o big.stl -D 'w=80' part.scad`

Template:
```scad
/* [Dimensions] */
w = 40; d = 25; h = 12; wall = 2; hole_d = 3.4;
$fn = 64;

difference() {
    // box, open top, wall thickness `wall`
    difference() {
        cube([w, d, h]);
        translate([wall, wall, wall]) cube([w - 2*wall, d - 2*wall, h]);
    }
    // mounting hole
    translate([w/2, d/2, -1]) cylinder(h = h + 2, d = hole_d);
}
```
Useful: `union() difference() intersection() hull() minkowski() translate() rotate() mirror() linear_extrude() rotate_extrude() offset()`; 2D: `square() circle() polygon()`; `text("A", size=5)`.

## Blender (headless)
`blender -b -P build.py` runs `build.py` with `bpy`: builds the scene, saves `.blend`, exports, renders.
- Start clean: `bpy.ops.wm.read_factory_settings(use_empty=True)`.
- STL (4.2+): `bpy.ops.wm.stl_export(filepath=..., export_selected_objects=True)`. Older: `bpy.ops.export_mesh.stl(...)`.
- GLB: `bpy.ops.export_scene.gltf(filepath=..., export_format='GLB')`.
- Apply modifiers before export. `Shade Smooth` / Subdivision for curves.
- Render check: camera + light or world, low samples, `bpy.ops.render.render(write_still=True)` -> PNG. Look at it.
- Boolean cutters: keep the objects, apply the modifier, delete cutters after.

## Validate before saying done
1. Dimensions: print/echo the bounding box, compare to the spec numbers (mm).
2. Manifold: OpenSCAD CGAL exports are manifold; for Blender meshes run `mesh.validate(verbose=True)` and check non-manifold edges (bmesh `edge.is_manifold`), fix before export.
3. Render a preview PNG and inspect it visually.
4. Report: file paths, bbox dims, units (mm), any tolerance assumed.

## Gotchas
- Coplanar faces in `difference()` cause z-fighting or holes -> cut 0.1-1mm past the face.
- Low `$fn` makes big circles faceted; 48-64 default, higher for large radius.
- Inverted normals -> recalculate outward (`bpy.ops.mesh.normals_make_consistent(inside=False)`).
- STL has no units; slicers assume mm. GLB is meters -> scale when mixing.
- Scaling one axis after rotation skews; scale before rotate.
