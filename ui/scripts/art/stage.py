"""The studio Crate's art is shot in (#697): one light, one camera angle and a floor that keeps only the shadow, so a
picture sits on any page, light or dark. Bookings are taken by the hour. Nobody has ever been seen to arrive."""
import bpy, math
from mathutils import Vector
from kit import *
import kit

def stage(w, h, look, width, pitch=24, yaw=0, samples=48, engine='CYCLES'):
    bpy.ops.wm.read_factory_settings(use_empty=True); kit._m.clear()
    s = bpy.context.scene; s.render.engine = engine; s.render.resolution_x, s.render.resolution_y = w, h; s.render.film_transparent = True
    s.render.image_settings.color_mode = 'RGBA'; s.view_settings.view_transform = 'Standard'; s.view_settings.look = 'None'
    p = bpy.context.preferences.addons['cycles'].preferences
    try: p.compute_device_type = 'METAL'; p.get_devices(); [setattr(d, 'use', True) for d in p.devices]; s.cycles.device = 'GPU'
    except Exception: pass
    s.cycles.samples = samples; s.cycles.use_denoising = True; s.cycles.max_bounces = 5
    c = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); s.collection.objects.link(c); s.camera = c; c.data.type = 'ORTHO'; c.data.ortho_scale = width
    a, b = math.radians(pitch), math.radians(yaw); d = Vector((math.sin(b) * math.cos(a), -math.cos(b) * math.cos(a), math.sin(a))) * 20
    c.location = Vector(look) + d; c.rotation_euler = (-d).to_track_quat('-Z', 'Y').to_euler()
    def sun(rot, e, ang, col=(1, 1, 1)):
        l = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN')); s.collection.objects.link(l); l.rotation_euler = [math.radians(v) for v in rot]; l.data.energy = e; l.data.angle = math.radians(ang); l.data.color = col
    sun((42, 0, -32), 3.0, 14, (1, .96, .9)); sun((60, 0, 130), 1.6, 30, (.75, .87, 1))
    w_ = bpy.data.worlds.new('w'); s.world = w_; w_.use_nodes = True; n = w_.node_tree.nodes['Background'].inputs; n[0].default_value = (.8, .88, 1, 1); n[1].default_value = .62
    return s

def floor():
    """The floor that keeps only the shadow. Laid after the thing itself is shot: it shades what stands on it, and that comes out as mud."""
    bpy.ops.mesh.primitive_plane_add(size=200); bpy.context.object.is_shadow_catcher = True

def shot(path):
    bpy.context.scene.render.filepath = path; bpy.ops.render.render(write_still=True)
