import * as THREE from "three";

/** Story beats, driven by scroll: calm, attack, detection, investigation, waiting for approval. */
export type Stage = 0 | 1 | 2 | 3 | 4;

export interface SceneHandle {
  set(stage: Stage, approved: boolean): void;
  setPaused(paused: boolean): void;
  dispose(): void;
}

const CYAN = 0x4cc0ff, RED = 0xff4d5e, AMBER = 0xf6c343, GREEN = 0x34d399;
const SHIELD_R = 2.3, ORBIT_R = 3.5;

/** Seeded, so the scene looks the same on every visit. */
function seeded(seed: number) {
  return () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
}

export function createScene(canvas: HTMLCanvasElement, still: boolean): SceneHandle {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x050914, 0.045);
  const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 100);
  const world = new THREE.Group();
  scene.add(world);
  const rand = seeded(7);
  const lit = (color: number, opacity = 1) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false });
  const lines = (geo: THREE.BufferGeometry, color: number, opacity: number) =>
    new THREE.LineSegments(new THREE.EdgesGeometry(geo), new THREE.LineBasicMaterial({ color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false }));

  // The protected system: a core inside a geodesic shield.
  const coreMat = lit(CYAN, 0.35);
  const core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.75, 0), coreMat);
  const coreEdges = lines(new THREE.IcosahedronGeometry(1.05, 1), CYAN, 0.6);
  const shield = lines(new THREE.IcosahedronGeometry(SHIELD_R, 2), CYAN, 0.16);
  const skinMat = new THREE.MeshBasicMaterial({ color: GREEN, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending });
  const skin = new THREE.Mesh(new THREE.IcosahedronGeometry(SHIELD_R - 0.02, 2), skinMat);
  world.add(core, coreEdges, shield, skin);

  // Seven agents on an orbit, each wired to Command above the shield.
  const command = new THREE.Mesh(new THREE.OctahedronGeometry(0.34), lit(CYAN, 0.95));
  command.position.set(0, SHIELD_R + 1, 0);
  world.add(command);
  const orbit = new THREE.Group();
  orbit.rotation.x = 0.32;
  world.add(orbit);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(ORBIT_R, 0.006, 6, 180), lit(CYAN, 0.35));
  ring.rotation.x = Math.PI / 2;
  orbit.add(ring);
  const agents = Array.from({ length: 7 }, () => {
    const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.17), lit(CYAN, 0.9));
    orbit.add(m);
    return m;
  });
  const beamGeo = new THREE.BufferGeometry();
  beamGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(agents.length * 4 * 3), 3));
  const beamMat = new THREE.LineBasicMaterial({ color: CYAN, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
  const beams = new THREE.LineSegments(beamGeo, beamMat);
  beams.frustumCulled = false;
  world.add(beams);

  // The attacker and the stream of requests it sends.
  const source = new THREE.Vector3(-6.4, 1.6, 2.2);
  const attacker = lines(new THREE.TetrahedronGeometry(0.55), RED, 0);
  attacker.position.copy(source);
  world.add(attacker);
  const COUNT = window.innerWidth < 768 ? 140 : 320;
  const seeds = Array.from({ length: COUNT }, () => ({ t: rand(), speed: 0.16 + rand() * 0.2, off: new THREE.Vector3(rand() - 0.5, rand() - 0.5, rand() - 0.5) }));
  const shotGeo = new THREE.BufferGeometry();
  shotGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(COUNT * 3), 3));
  const shotMat = new THREE.PointsMaterial({ color: RED, size: 0.085, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
  const shots = new THREE.Points(shotGeo, shotMat);
  shots.frustumCulled = false;
  world.add(shots);

  // Detection sweep, a floor grid and background dust.
  const scanMat = lit(AMBER, 0);
  const scan = new THREE.Mesh(new THREE.TorusGeometry(1, 0.012, 8, 120), scanMat);
  scan.rotation.x = Math.PI / 2;
  world.add(scan);
  const grid = new THREE.GridHelper(60, 60, 0x1d3a5c, 0x12233b);
  grid.position.y = -3.6;
  scene.add(grid);
  const dustPos = new Float32Array(900);
  for (let i = 0; i < dustPos.length; i++) dustPos[i] = (rand() - 0.5) * 36;
  const dust = new THREE.Points(new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(dustPos, 3)), new THREE.PointsMaterial({ color: 0x6f8bb0, size: 0.035, transparent: true, opacity: 0.6 }));
  scene.add(dust);

  // Camera position per stage.
  const CAMS = [[0, 1.6, 11.5], [-2.5, 2, 12.5], [-4.5, 3.4, 9.5], [2.5, 4.2, 10], [0, 1.2, 9.5]].map(([x, y, z]) => new THREE.Vector3(x, y, z));
  let stage: Stage = 0, approved = false, paused = false, visible = true, frame = 0, last = performance.now(), time = 0;
  const colour = new THREE.Color(), target = new THREE.Vector3(), point = new THREE.Vector3();
  camera.position.copy(CAMS[0]);

  const resize = () => {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // Keep the scene clear of the text: to the right on wide screens, above it on narrow ones.
    if (w >= 1024) camera.setViewOffset(w, h, -w * 0.22, 0, w, h);
    else camera.setViewOffset(w, h, 0, h * 0.2, w, h);
    camera.fov = w < 768 ? 68 : 45;
    camera.updateProjectionMatrix();
    draw(0);
  };

  function draw(dt: number) {
    const ease = dt ? 1 - Math.pow(0.002, dt) : 1;
    const attacking = stage > 0;
    const waiting = stage === 4 && !approved;
    time += dt * (waiting ? 0.12 : 1); // the world nearly stops while a person decides

    camera.position.lerp(CAMS[stage], ease);
    camera.lookAt(0, 0.3, 0);

    core.rotation.y = time * 0.5;
    coreEdges.rotation.set(time * 0.12, -time * 0.2, 0);
    shield.rotation.y = skin.rotation.y = time * 0.05;
    command.rotation.y = time * 1.2;
    command.scale.setScalar(stage === 3 ? 1.35 + Math.sin(time * 5) * 0.1 : 1);

    const state = approved ? GREEN : waiting ? AMBER : stage > 0 ? RED : CYAN;
    coreMat.color.lerp(colour.setHex(state), ease);
    skinMat.opacity += ((approved ? 0.14 : 0) - skinMat.opacity) * ease;
    const shieldMat = shield.material as THREE.LineBasicMaterial;
    shieldMat.color.lerp(colour.setHex(approved ? GREEN : CYAN), ease);
    shieldMat.opacity += ((approved ? 0.75 : 0.16) - shieldMat.opacity) * ease;

    agents.forEach((a, i) => {
      const angle = (i / agents.length) * Math.PI * 2 + time * 0.14;
      a.position.set(Math.cos(angle) * ORBIT_R, 0, Math.sin(angle) * ORBIT_R);
      a.rotation.y = time * 2 + i;
    });
    const pos = beamGeo.attributes.position as THREE.BufferAttribute;
    agents.forEach((a, i) => {
      point.copy(a.position).applyEuler(orbit.rotation);
      target.copy(i % 2 ? source : core.position);
      pos.setXYZ(i * 4, command.position.x, command.position.y, command.position.z);
      pos.setXYZ(i * 4 + 1, point.x, point.y, point.z);
      pos.setXYZ(i * 4 + 2, point.x, point.y, point.z);
      pos.setXYZ(i * 4 + 3, target.x, target.y, target.z);
    });
    pos.needsUpdate = true;
    beamMat.opacity += ((stage >= 3 ? 0.45 : 0.07) - beamMat.opacity) * ease;

    const am = attacker.material as THREE.LineBasicMaterial;
    am.opacity += ((attacking ? 1 : 0) - am.opacity) * ease;
    attacker.rotation.set(time, time * 1.3, 0);
    shotMat.opacity += ((attacking ? 0.95 : 0) - shotMat.opacity) * ease;

    // Requests reach the core until a person approves; after that they stop at the shield.
    const stop = approved ? SHIELD_R : 0.8;
    const sp = shotGeo.attributes.position as THREE.BufferAttribute;
    const length = source.length();
    seeds.forEach((s, i) => {
      s.t = (s.t + dt * s.speed * (waiting ? 0.08 : 1)) % 1;
      const r = length - s.t * (length - stop);
      const spread = 0.35 + Math.sin(s.t * Math.PI) * 1.4 + (approved && s.t > 0.86 ? (s.t - 0.86) * 22 : 0);
      point.copy(source).multiplyScalar(r / length).addScaledVector(s.off, spread);
      sp.setXYZ(i, point.x, point.y, point.z);
    });
    sp.needsUpdate = true;

    const sweep = (time * 0.7) % 1;
    scan.scale.setScalar(SHIELD_R * (0.4 + sweep * 1.4));
    scanMat.opacity = stage === 2 ? 1 - sweep : 0;
    world.rotation.y = Math.sin(time * 0.18) * 0.12;
    dust.rotation.y = time * 0.01;
    renderer.render(scene, camera);
  }

  const loop = (now: number) => {
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    draw(dt);
    frame = requestAnimationFrame(loop);
  };
  // Animate only when someone can see it and has not asked for stillness.
  const run = () => {
    cancelAnimationFrame(frame);
    if (still || paused || !visible || document.hidden) return;
    last = performance.now();
    frame = requestAnimationFrame(loop);
  };

  const sizes = new ResizeObserver(resize);
  sizes.observe(canvas);
  const seen = new IntersectionObserver(([e]) => { visible = e.isIntersecting; run(); });
  seen.observe(canvas);
  document.addEventListener("visibilitychange", run);
  resize();
  run();

  return {
    set(s, ok) { stage = s; approved = ok; if (still || paused) draw(0); },
    setPaused(p) { paused = p; run(); },
    dispose() {
      cancelAnimationFrame(frame);
      sizes.disconnect();
      seen.disconnect();
      document.removeEventListener("visibilitychange", run);
      scene.traverse((o) => {
        const m = o as THREE.Mesh;
        m.geometry?.dispose();
        (Array.isArray(m.material) ? m.material : m.material ? [m.material] : []).forEach((x) => x.dispose());
      });
      renderer.dispose();
    },
  };
}
