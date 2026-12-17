import * as THREE from 'three';

/**
 * Plain Three.js host (GAME_PLAN fallback path: one canvas, rAF loop outside Angular's change detection).
 * Zoneless Angular never re-renders because of rAF, so the HUD is driven only by signals.
 */
export class SceneKit {
  readonly scene = new THREE.Scene();
  readonly camera: THREE.PerspectiveCamera;
  readonly renderer: THREE.WebGLRenderer;
  private readonly clock = new THREE.Clock();
  private readonly ray = new THREE.Raycaster();
  private readonly ro: ResizeObserver;
  private frame = 0;
  private readonly tickers = new Set<(t: number, dt: number) => void>();
  readonly clickables: THREE.Object3D[] = [];

  constructor(private readonly host: HTMLElement, fov = 50) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    host.appendChild(this.renderer.domElement);
    this.camera = new THREE.PerspectiveCamera(fov, 1, 0.1, 500);
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(host);
    this.resize();
    // Sky-ish lighting without an HDRI download: hemisphere + warm key light.
    this.scene.add(new THREE.HemisphereLight(0xeaf6ff, 0x8a7fb0, 2.2));
    const sun = new THREE.DirectionalLight(0xfff0d8, 2.2);
    sun.position.set(8, 14, 6);
    this.scene.add(sun);
    this.loop();
  }

  private resize() {
    const w = this.host.clientWidth || 1, h = this.host.clientHeight || 1;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
  }

  onTick(fn: (t: number, dt: number) => void) {
    this.tickers.add(fn);
    return () => this.tickers.delete(fn);
  }

  private loop = () => {
    this.frame = requestAnimationFrame(this.loop);
    if (document.hidden) return;
    const dt = Math.min(this.clock.getDelta(), 0.1);
    const t = this.clock.elapsedTime;
    this.tickers.forEach((f) => f(t, dt));
    this.renderer.render(this.scene, this.camera);
  };

  /** Returns the first clickable (or its tagged ancestor) under the pointer event. */
  pick(ev: PointerEvent | MouseEvent): THREE.Object3D | null {
    const r = this.renderer.domElement.getBoundingClientRect();
    const p = new THREE.Vector2(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1);
    this.ray.setFromCamera(p, this.camera);
    let o: THREE.Object3D | null = this.ray.intersectObjects(this.clickables, true)[0]?.object ?? null;
    while (o && !o.userData['id']) o = o.parent;
    return o;
  }

  /** Simple tween helper (no GSAP needed for a handful of moves). */
  tween(ms: number, step: (k: number) => void, done?: () => void) {
    const start = performance.now();
    const stop = this.onTick(() => {
      const k = Math.min(1, (performance.now() - start) / ms);
      step(k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2);
      if (k >= 1) { stop(); done?.(); }
    });
  }

  dispose() {
    cancelAnimationFrame(this.frame);
    this.ro.disconnect();
    this.scene.traverse((o) => {
      const m = o as THREE.Mesh;
      m.geometry?.dispose();
      (Array.isArray(m.material) ? m.material : m.material ? [m.material] : []).forEach((x) => x.dispose());
    });
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}

const flat = (color: number, extra: Partial<THREE.MeshStandardMaterialParameters> = {}) =>
  new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: 0.85, ...extra });

/** A floating low-poly island: grass top, rocky underside, a few themed props. */
export function makeIsland(color: number, accent: number, radius = 3, seed = 1): THREE.Group {
  const g = new THREE.Group();
  let s = seed;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const top = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius * 0.92, 0.5, 9), flat(color));
  const rock = new THREE.Mesh(new THREE.ConeGeometry(radius * 0.92, radius * 1.4, 9), flat(0xa88d7a));
  rock.rotation.x = Math.PI;
  rock.position.y = -0.25 - radius * 0.7;
  g.add(top, rock);
  // Instanced props keep draw calls low (performance budget: <150 per scene).
  const n = 7;
  const props = new THREE.InstancedMesh(new THREE.ConeGeometry(0.28, 1, 6), flat(accent, { emissive: accent, emissiveIntensity: 0.15 }), n);
  const m = new THREE.Matrix4();
  for (let i = 0; i < n; i++) {
    const a = rnd() * Math.PI * 2, r = radius * (0.45 + rnd() * 0.45), h = 0.6 + rnd() * 0.9;
    m.compose(new THREE.Vector3(Math.cos(a) * r, 0.25 + h / 2, Math.sin(a) * r), new THREE.Quaternion(), new THREE.Vector3(1, h, 1));
    props.setMatrixAt(i, m);
  }
  g.add(props);
  return g;
}

/** red (0) -> gold (1) for Mastery Map glow, driven by FSRS retrievability. */
export function masteryColor(r: number): THREE.Color {
  return new THREE.Color(0xd8433b).lerp(new THREE.Color(0xffd34d), Math.max(0, Math.min(1, r)));
}

export function makeGlowRing(radius: number, color: THREE.Color): THREE.Mesh {
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(radius, 0.08, 6, 48),
    new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 1.4 }),
  );
  ring.rotation.x = Math.PI / 2;
  return ring;
}

/** The Dev-Mage: robe, head, pointy hat. */
export function makeMage(): THREE.Group {
  const g = new THREE.Group();
  const robe = new THREE.Mesh(new THREE.ConeGeometry(0.35, 0.9, 7), flat(0x3b4cca));
  robe.position.y = 0.45;
  const head = new THREE.Mesh(new THREE.IcosahedronGeometry(0.2, 0), flat(0xf2c9a0));
  head.position.y = 1.0;
  const hat = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.5, 7), flat(0x5a2ca0));
  hat.position.y = 1.35;
  hat.rotation.z = 0.15;
  const orb = new THREE.Mesh(new THREE.IcosahedronGeometry(0.09, 0), new THREE.MeshStandardMaterial({ color: 0x8ff0ff, emissive: 0x8ff0ff, emissiveIntensity: 2 }));
  orb.position.set(0.35, 0.75, 0);
  orb.name = 'orb';
  g.add(robe, head, hat, orb);
  return g;
}

/** Arch-shaped portal. */
export function makePortal(color: number, locked: boolean, big = false): THREE.Group {
  const g = new THREE.Group();
  const s = big ? 1.5 : 1;
  const arch = new THREE.Mesh(new THREE.TorusGeometry(0.55 * s, 0.1 * s, 6, 16, Math.PI), flat(locked ? 0xb9b3d6 : 0xd9d2c5));
  arch.position.y = 0.55 * s;
  const veil = new THREE.Mesh(
    new THREE.CircleGeometry(0.5 * s, 16, 0, Math.PI),
    new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: locked ? 0.05 : 1, transparent: true, opacity: locked ? 0.25 : 0.75, side: THREE.DoubleSide }),
  );
  veil.position.y = 0.55 * s;
  veil.name = 'veil';
  g.add(arch, veil);
  return g;
}

export type CreatureKind = 'recall' | 'mcq' | 'bug' | 'forge' | 'order' | 'explain' | 'boss';

/** Procedural creature per encounter type (Recall Wisp, Choice Golem, Bug Beetle, Forge Construct, Order Serpent, Echo Spirit, Boss). */
export function makeCreature(kind: CreatureKind): THREE.Group {
  const g = new THREE.Group();
  const glow = (c: number, i = 0.6) => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: i, flatShading: true });
  switch (kind) {
    case 'recall': {
      g.add(new THREE.Mesh(new THREE.IcosahedronGeometry(0.6, 0), glow(0x9fe8ff, 1.2)));
      const light = new THREE.PointLight(0x9fe8ff, 6, 6);
      g.add(light);
      break;
    }
    case 'mcq': {
      const body = new THREE.Mesh(new THREE.BoxGeometry(1, 0.9, 0.7), flat(0x8a7f74));
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.5, 0.5), flat(0x9c9186));
      head.position.y = 0.75;
      const eye = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.08, 0.05), glow(0xffd34d, 2));
      eye.position.set(0, 0.8, 0.26);
      g.add(body, head, eye);
      break;
    }
    case 'bug': {
      const shell = new THREE.Mesh(new THREE.SphereGeometry(0.6, 8, 6), flat(0x2e8b57));
      shell.scale.set(1, 0.55, 1.3);
      g.add(shell);
      for (let i = 0; i < 6; i++) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.6, 4), flat(0x1a1a1a));
        leg.position.set(i % 2 ? 0.55 : -0.55, -0.2, -0.4 + Math.floor(i / 2) * 0.4);
        leg.rotation.z = i % 2 ? -0.9 : 0.9;
        g.add(leg);
      }
      break;
    }
    case 'forge': {
      const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.45, 0), glow(0xff7a2f, 1.5));
      const cage = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.1, 1.1), new THREE.MeshStandardMaterial({ color: 0x444444, wireframe: true }));
      g.add(core, cage);
      break;
    }
    case 'order': {
      for (let i = 0; i < 6; i++) {
        const seg = new THREE.Mesh(new THREE.SphereGeometry(0.32 - i * 0.03, 7, 5), flat(i % 2 ? 0x7d3cbd : 0xa45de0));
        seg.position.set(Math.sin(i * 0.9) * 0.4, -i * 0.05, -i * 0.38);
        seg.name = `seg${i}`;
        g.add(seg);
      }
      break;
    }
    case 'explain': {
      g.add(new THREE.Mesh(new THREE.TorusKnotGeometry(0.4, 0.12, 64, 8), new THREE.MeshStandardMaterial({ color: 0xffb3e6, emissive: 0xff7ad1, emissiveIntensity: 0.8, transparent: true, opacity: 0.8 })));
      break;
    }
    case 'boss': {
      g.add(new THREE.Mesh(new THREE.DodecahedronGeometry(0.9, 0), flat(0x2b2250)));
      const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.5, 0.35, 6, 1, true), glow(0xffd34d, 1));
      crown.position.y = 0.95;
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), glow(0xff3355, 3));
      eye.position.set(0, 0.15, 0.82);
      g.add(crown, eye);
      break;
    }
  }
  return g;
}
