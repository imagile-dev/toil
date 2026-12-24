/**
 * The one place three.js is loaded (#697), and only once the page is quiet: LiveIcon.tsx imports this file on demand,
 * so it never holds up what the page is for, and a page with motion off never fetches it. One renderer draws every icon in turn and copies each to that icon's
 * own canvas, because a browser gives a page about sixteen WebGL contexts and this page has more icons than that. The queue
 * for the renderer is short, orderly, and does not require a number from the machine by the door.
 */
import { AmbientLight, BufferAttribute, BufferGeometry, DirectionalLight, Euler, Group, HemisphereLight, Mesh, MeshStandardMaterial, NoBlending, OrthographicCamera, Quaternion, Scene, SRGBColorSpace, Vector3, WebGLRenderer } from 'three';
import { UNITS, type Models } from './model.ts';
import { moveOf } from './move-of.ts';
import type { Nudge } from './moves.ts';

/** How much wider the canvas is than the icon, so a hop or a swing has somewhere to go. */
export const ROOM = 1.5;

interface Built { scene: Scene; parts: Array<{ name: string; node: Group; t: Vector3; r: Quaternion; s: number }>; camera: OrthographicCamera }

/** What to paint the parts whose material is `<icon>:paint` or `<icon>:trim`; or `only` one of them, in white, with whatever stands before it cut out. */
export interface Colours { paint?: string | undefined; trim?: string | undefined; only?: 'paint' | 'trim' }

export interface Studio {
  /** Draws an icon at a point in its move, 0 to 1, onto a canvas already sized in device pixels. False when it can't: the still picture stays. */
  draw: (icon: string, t: number, canvas: HTMLCanvasElement, as?: Colours) => boolean;
  /**
   * Gets every icon ready while nobody is waiting: the first drawing of a material makes the graphics card build a program
   * for it, and that held a press up for a fifth of a second. One icon to a quiet moment, so no moment is a long one.
   */
  ready: () => Promise<void>;
}

const quiet = () => new Promise<void>((go) => (typeof window.requestIdleCallback === 'function' ? window.requestIdleCallback(() => go(), { timeout: 1000 }) : window.setTimeout(go, 50)));

/** Null where the browser has no WebGL: the still picture stays, and nothing is said, because nothing is missing. */
export function openStudio(models: Models): Studio | null {
  let gl: WebGLRenderer;
  try {
    gl = new WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'low-power', preserveDrawingBuffer: true });
  } catch {
    return null;
  }
  // The browser may take the graphics card back, from a page with too many or after a sleep.
  let lost = false;
  for (const [event, is] of [['webglcontextlost', true], ['webglcontextrestored', false]] as const) gl.domElement.addEventListener(event, () => { lost = is; });
  gl.outputColorSpace = SRGBColorSpace;
  gl.setClearColor(0, 0);
  const mats = new Map(Object.entries(models.mats).map(([name, [r, g, b, roughness, metalness, er = 0, eg = 0, eb = 0, solid = 1]]) => {
    const m = new MeshStandardMaterial({ roughness, metalness: metalness * .4 });
    // A lamp's own light is most of its colour: the room's on top of it would bleach it white.
    const lit = er + eg + eb > 0 ? .35 : 1;
    m.color.setRGB(r * lit, g * lit, b * lit);
    m.emissive.setRGB(er, eg, eb);
    if (solid < 1) Object.assign(m, { transparent: true, opacity: solid, depthWrite: false });
    return [name, m];
  }));
  const built = new Map<string, Built>();

  function build(icon: string): Built | null {
    const had = built.get(icon);
    if (had) return had;
    const rec = models.icons[icon];
    if (!rec) return null;
    const scene = new Scene();
    const parts = rec.map((p) => {
      const node = new Group();
      for (const [mat, verts, pos, nor, count, index] of p.m) {
        const g = new BufferGeometry();
        // Four to a vertex, not three: the graphics card reads in fours, and the last one is padding.
        const xyz = new Float32Array(verts * 3);
        const raw = new Int16Array(models.data, models.base + pos, verts * 4);
        for (let i = 0; i < verts; i++) for (let k = 0; k < 3; k++) xyz[i * 3 + k] = (raw[i * 4 + k] ?? 0) / UNITS;
        const n4 = new Int8Array(models.data, models.base + nor, verts * 4);
        const n = new Float32Array(verts * 3);
        for (let i = 0; i < verts; i++) for (let k = 0; k < 3; k++) n[i * 3 + k] = (n4[i * 4 + k] ?? 0) / 127;
        g.setAttribute('position', new BufferAttribute(xyz, 3));
        g.setAttribute('normal', new BufferAttribute(n, 3));
        g.setIndex(new BufferAttribute(new Uint16Array(models.data, models.base + index, count), 1));
        node.add(new Mesh(g, mats.get(mat)));
      }
      return { name: p.n, node, t: new Vector3(...p.t), r: new Quaternion(...p.r), s: p.s };
    });
    rec.forEach((p, i) => (p.up < 0 ? scene : parts[p.up]!.node).add(parts[i]!.node));
    // The same light and angle the pictures are shot in (scripts/art/stage.py), so an icon and a picture belong together.
    const key = new DirectionalLight(0xfff5e6, 3.1);
    key.position.set(-3.2, 7, 5);
    const fill = new DirectionalLight(0xbfdcff, 1.1);
    fill.position.set(5, 2.5, 3);
    scene.add(key, fill, new HemisphereLight(0xe8f1ff, 0xcfc4b4, 1.5), new AmbientLight(0xffffff, .35));
    const camera = new OrthographicCamera(-1, 1, 1, -1, .1, 60);
    const b: Built = { scene, parts, camera };
    pose(b, icon, 0);
    frame(b);
    built.set(icon, b);
    return b;
  }

  const q = new Quaternion();
  const e = new Euler();
  function pose(b: Built, icon: string, t: number) {
    const nudges: Record<string, Nudge> = t > 0 && t < 1 ? moveOf(icon).at(t) : {};
    for (const p of b.parts) {
      const n = nudges[p.name] ?? {};
      p.node.position.set(p.t.x + (n.x ?? 0), p.t.y + (n.y ?? 0), p.t.z + (n.z ?? 0));
      p.node.quaternion.copy(p.r).premultiply(q.setFromEuler(e.set(n.rx ?? 0, n.ry ?? 0, n.rz ?? 0)));
      const s = p.s * (n.size ?? 1);
      p.node.scale.set(s, s * (n.high ?? 1), s);
    }
  }

  /** Dresses the parts that take a colour, and hands back how to undress them: the models are drawn again and again. */
  const cut = new MeshStandardMaterial({ blending: NoBlending, transparent: true, opacity: 0 });
  function wear(b: Built, icon: string, as: Colours | undefined): () => void {
    const dress = (part: 'paint' | 'trim') => mats.get(`${icon}:${part}`);
    if (!as) return () => undefined;
    const undo: Array<() => void> = [];
    for (const part of ['paint', 'trim'] as const) {
      const m = dress(part);
      const to = as.only === part ? '#f3f3f3' : as[part];
      if (!m || !to) continue;
      const was = [m.color.clone(), m.emissive.clone(), m.metalness] as const;
      m.color.set(to);
      m.emissive.setRGB(0, 0, 0);
      undo.push(() => { m.color.copy(was[0]); m.emissive.copy(was[1]); m.metalness = was[2]; });
    }
    if (as.only) {
      const keep = dress(as.only);
      b.scene.traverse((o) => {
        if (!(o instanceof Mesh) || o.material === keep) return;
        const was = o.material as MeshStandardMaterial;
        o.material = cut;
        undo.push(() => { o.material = was; });
      });
    }
    return () => { for (const u of undo) u(); };
  }

  /** Fits the camera to the icon at rest, square on, with ROOM around it. */
  function frame({ scene, camera }: Built) {
    camera.position.set(0, 20 * Math.sin(.36), 20 * Math.cos(.36));
    camera.lookAt(0, 0, 0);
    scene.updateMatrixWorld(true);
    camera.updateMatrixWorld(true);
    const lo = new Vector3(9, 9, 9);
    const hi = new Vector3(-9, -9, -9);
    const v = new Vector3();
    scene.traverse((o) => {
      if (!(o instanceof Mesh)) return;
      const at = (o.geometry as BufferGeometry).getAttribute('position');
      for (let i = 0; i < at.count; i++) {
        v.fromBufferAttribute(at, i).applyMatrix4(o.matrixWorld).applyMatrix4(camera.matrixWorldInverse);
        lo.min(v);
        hi.max(v);
      }
    });
    const half = Math.max(hi.x - lo.x, hi.y - lo.y) * .52 * ROOM;
    const x = (hi.x + lo.x) / 2;
    const y = (hi.y + lo.y) / 2;
    Object.assign(camera, { left: x - half, right: x + half, bottom: y - half, top: y + half });
    camera.updateProjectionMatrix();
  }

  return {
    draw(icon, t, canvas, as) {
      const b = build(icon);
      const to = canvas.getContext('2d');
      if (!b || !to || lost) return false;
      const { width: w, height: h } = canvas;
      gl.setSize(w * 2, h * 2, false);
      pose(b, icon, t);
      const undo = wear(b, icon, as);
      gl.render(b.scene, b.camera);
      undo();
      to.clearRect(0, 0, w, h);
      to.imageSmoothingQuality = 'high';
      to.drawImage(gl.domElement, 0, 0, w, h);
      return true;
    },
    async ready() {
      for (const icon of Object.keys(models.icons)) {
        await quiet();
        const b = build(icon);
        if (!b) continue;
        await gl.compileAsync(b.scene, b.camera);
        await quiet();
        gl.render(b.scene, b.camera);
      }
    },
  };
}
