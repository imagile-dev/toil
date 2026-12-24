/**
 * The one file on the site that loads three.js (#697), fetched on demand by engine.ts and never before the page has loaded.
 * It is modelled on Toil UI's own studio (ui/src/live-icons/studio.ts): the same models, light and materials, one renderer
 * that draws each scene in turn and copies it to that piece's own canvas, because a browser hands out only so many graphics
 * contexts and has never explained the waiting list.
 */
import { AmbientLight, BufferAttribute, BufferGeometry, CatmullRomCurve3, DirectionalLight, Euler, Group, HemisphereLight, Mesh, MeshStandardMaterial, OrthographicCamera, Quaternion, Scene, SRGBColorSpace, TubeGeometry, Vector3, WebGLRenderer } from 'three';
import { readModels, UNITS } from '../../../../ui/src/live-icons/model.ts';
import type { Nudge } from '../../../../ui/src/live-icons/moves.ts';
import { cordLine, THICK, type Point } from './cord.ts';
import notes from './models.json';

/** The camera's angle above the floor, the one the still pictures are shot from. */
const PITCH = .36;
/** A little air round a scene, as the stills have. */
const AIR = 1.04;
/** The frame each still was shot in, as the art's own build wrote it down, so the canvas lands on the picture to the pixel. */
const VIEWS: Record<string, { left: number; right: number; bottom: number; top: number } | undefined> = notes.views;

export interface Rig { scene: Scene; parts: Array<{ name: string; node: Group; t: Vector3; r: Quaternion; s: number }>; camera: OrthographicCamera; box: { x: number; y: number; w: number; h: number }; cord?: Mesh }

export interface Studio {
  /** A scene of the kit, built the first time it is asked for. Null for one the kit does not hold. */
  rig(scene: string): Rig | null;
  /** Draws a rig in a pose onto a canvas sized in device pixels. False while there is no graphics card to draw with. */
  draw(rig: Rig, nudges: Record<string, Nudge>, canvas: HTMLCanvasElement, room: number): boolean;
  /** Where a point of the scene lands on the canvas, each way from 0 to 1. */
  where(rig: Rig, x: number, y: number, z: number, aspect: number, room: number): { x: number; y: number };
  /** How a part was modelled: its turn at rest in radians, where it hangs from, and how far below that its lowest point is. */
  built(rig: Rig, part: string): Built | null;
  onLost(cb: (lost: boolean) => void): void;
}
export interface Built { rx: number; ry: number; y: number; reach: number }

export function openStudio(file: ArrayBuffer): Studio | null {
  let gl: WebGLRenderer;
  try {
    gl = new WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'low-power', preserveDrawingBuffer: true });
  } catch {
    return null;
  }
  gl.outputColorSpace = SRGBColorSpace;
  gl.setClearColor(0, 0);
  const models = readModels(file);
  const mats = new Map(Object.entries(models.mats).map(([name, [r, g, b, roughness, metalness]]) => {
    const m = new MeshStandardMaterial({ roughness, metalness: metalness * .4 });
    m.color.setRGB(r, g, b);
    return [name, m];
  }));
  const rigs = new Map<string, Rig>();
  let lost = false;
  const listeners: Array<(lost: boolean) => void> = [];
  for (const [event, is] of [['webglcontextlost', true], ['webglcontextrestored', false]] as const) {
    gl.domElement.addEventListener(event, () => {
      lost = is;
      for (const cb of listeners) cb(is);
    });
  }

  function geometry([, verts, pos, nor, count, index]: (typeof models.icons)[string][number]['m'][number]): BufferGeometry {
    const g = new BufferGeometry();
    // Four to a vertex in the file, three here: the last of each four is padding.
    const p4 = new Int16Array(models.data, models.base + pos, verts * 4);
    const n4 = new Int8Array(models.data, models.base + nor, verts * 4);
    const p = new Float32Array(verts * 3);
    const n = new Float32Array(verts * 3);
    for (let i = 0; i < verts; i++) {
      for (let k = 0; k < 3; k++) {
        p[i * 3 + k] = (p4[i * 4 + k] ?? 0) / UNITS;
        n[i * 3 + k] = (n4[i * 4 + k] ?? 0) / 127;
      }
    }
    g.setAttribute('position', new BufferAttribute(p, 3));
    g.setAttribute('normal', new BufferAttribute(n, 3));
    g.setIndex(new BufferAttribute(new Uint16Array(models.data, models.base + index, count), 1));
    return g;
  }

  function build(name: string): Rig | null {
    const had = rigs.get(name);
    if (had) return had;
    const rec = models.icons[name];
    if (!rec) return null;
    const scene = new Scene();
    const parts = rec.map((p) => {
      const node = new Group();
      for (const m of p.m) node.add(new Mesh(geometry(m), mats.get(m[0])));
      return { name: p.n, node, t: new Vector3(...p.t), r: new Quaternion(...p.r), s: p.s };
    });
    rec.forEach((p, i) => (p.up < 0 ? scene : parts[p.up]!.node).add(parts[i]!.node));
    // The same light the stills are shot in, so a picture and the thing that takes over from it are one thing.
    const key = new DirectionalLight(0xfff5e6, 3.1);
    key.position.set(-3.2, 7, 5);
    const fill = new DirectionalLight(0xbfdcff, 1.1);
    fill.position.set(5, 2.5, 3);
    scene.add(key, fill, new HemisphereLight(0xe8f1ff, 0xcfc4b4, 1.5), new AmbientLight(0xffffff, .35));
    // One scene has a cord, from its plug to its cabinet, drawn again whenever either moves.
    const cord = parts.some((p) => p.name === 'plug') && parts.some((p) => p.name === 'rack') ? new Mesh(new BufferGeometry(), mats.get('cord')) : undefined;
    if (cord) scene.add(cord);
    const camera = new OrthographicCamera(-1, 1, 1, -1, .1, 60);
    camera.position.set(0, 20 * Math.sin(PITCH), 20 * Math.cos(PITCH));
    camera.lookAt(0, 0, 0);
    camera.updateMatrixWorld(true);
    const rig: Rig = { scene, parts, camera, box: { x: 0, y: 0, w: 1, h: 1 }, cord };
    const view = VIEWS[name];
    if (view) rig.box = { x: (view.left + view.right) / 2, y: (view.bottom + view.top) / 2, w: view.right - view.left, h: view.top - view.bottom };
    else measure(rig);
    rigs.set(name, rig);
    return rig;
  }

  /** For a scene with no still: its box at rest, as the camera sees it. */
  function measure(rig: Rig) {
    pose(rig, {});
    rig.scene.updateMatrixWorld(true);
    const lo = new Vector3(Infinity, Infinity, Infinity);
    const hi = new Vector3(-Infinity, -Infinity, -Infinity);
    const v = new Vector3();
    rig.scene.traverse((o) => {
      if (!(o instanceof Mesh)) return;
      const at = (o.geometry as BufferGeometry).getAttribute('position');
      for (let i = 0; i < at.count; i++) {
        v.fromBufferAttribute(at, i).applyMatrix4(o.matrixWorld).applyMatrix4(rig.camera.matrixWorldInverse);
        lo.min(v);
        hi.max(v);
      }
    });
    rig.box = { x: (hi.x + lo.x) / 2, y: (hi.y + lo.y) / 2, w: (hi.x - lo.x) * AIR, h: (hi.y - lo.y) * AIR };
  }

  const q = new Quaternion();
  const e = new Euler();
  function pose(rig: Rig, nudges: Record<string, Nudge>) {
    for (const p of rig.parts) {
      const n = nudges[p.name] ?? {};
      p.node.position.set(p.t.x + (n.x ?? 0), p.t.y + (n.y ?? 0), p.t.z + (n.z ?? 0));
      p.node.quaternion.copy(p.r).premultiply(q.setFromEuler(e.set(n.rx ?? 0, n.ry ?? 0, n.rz ?? 0)));
      const s = p.s * (n.size ?? 1);
      p.node.scale.set(s, s * (n.high ?? 1), s);
    }
  }

  /** Hangs the cord between its two ends as they now are. */
  function string(rig: Rig) {
    if (!rig.cord) return;
    rig.scene.updateMatrixWorld(true);
    const end = (part: 'plug' | 'rack'): [Point, Point] => {
      const { node } = rig.parts.find((p) => p.name === part)!;
      const [x, y, z] = notes.cord[part] as [number, number, number];
      return [node.localToWorld(new Vector3(x, y, z)).toArray(), new Vector3(0, 0, 1).transformDirection(node.matrixWorld).toArray()];
    };
    const line = cordLine(...end('plug'), ...end('rack'));
    rig.cord.geometry.dispose();
    rig.cord.geometry = new TubeGeometry(new CatmullRomCurve3(line.map((p) => new Vector3(...p))), line.length * 2, THICK, 6);
  }

  function aim({ camera, box }: Rig, aspect: number, room: number) {
    const half = Math.max(box.h, box.w / aspect) / 2 * room;
    Object.assign(camera, { left: box.x - half * aspect, right: box.x + half * aspect, bottom: box.y - half, top: box.y + half });
    camera.updateProjectionMatrix();
  }

  let size = '';
  return {
    rig: build,
    draw(rig, nudges, canvas, room) {
      const to = canvas.getContext('2d');
      if (!to || lost) return false;
      const { width: w, height: h } = canvas;
      // A small canvas is drawn at twice its size and scaled down, which smooths what the card's own antialiasing leaves.
      const fine = w * h < 500_000 ? 2 : 1;
      if (size !== (size = `${w * fine}x${h * fine}`)) gl.setSize(w * fine, h * fine, false);
      pose(rig, nudges);
      string(rig);
      aim(rig, w / h, room);
      gl.render(rig.scene, rig.camera);
      to.clearRect(0, 0, w, h);
      to.imageSmoothingQuality = 'high';
      to.drawImage(gl.domElement, 0, 0, w, h);
      return true;
    },
    where(rig, x, y, z, aspect, room) {
      aim(rig, aspect, room);
      const v = new Vector3(x, y, z).project(rig.camera);
      return { x: (v.x + 1) / 2, y: (1 - v.y) / 2 };
    },
    built(rig, part) {
      const p = rig.parts.find((x) => x.name === part);
      if (!p) return null;
      let reach = 0;
      for (const m of p.node.children) {
        if (!(m instanceof Mesh)) continue;
        const at = (m.geometry as BufferGeometry).getAttribute('position');
        for (let i = 0; i < at.count; i++) reach = Math.max(reach, -at.getY(i));
      }
      e.setFromQuaternion(p.r);
      return { rx: e.x, ry: e.y, y: p.t.y, reach: reach * p.s };
    },
    onLost: (cb) => void listeners.push(cb),
  };
}
