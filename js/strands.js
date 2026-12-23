"use strict";
/* ------------------------------------------------------------------
   strands.js
   Fibrin strands. Weavers spin them across the artery in Phase 2.
   Finished strands make the blockage grow faster. Cutting one gives
   a little space back.
------------------------------------------------------------------- */
class Strands {
  constructor(game, scene) {
    this.game = game; this.list = [];
    const max = this.max = CONFIG.strand.max + 10;
    const g = new THREE.CylinderGeometry(1, 1, 1, 7, 22, true);
    g.rotateX(Math.PI / 2); g.translate(0, 0, 0.5);
    this.data = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute("aStrand", this.data);
    this.mesh = new THREE.InstancedMesh(g, arteryMaterial(GLSL.strandVertex, GLSL.strandFragment, {}, { transparent: true }), max);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false; this.mesh.count = 0;
    scene.add(this.mesh);
  }

  get finished() { return this.list.reduce((n, s) => n + (s.done && !s.cut ? 1 : 0), 0); }
  get full() { return this.list.filter(s => !s.cut).length >= CONFIG.strand.max; }

  begin(a, b) {
    const s = { a, b, A: new THREE.Vector3(), B: new THREE.Vector3(), progress: 0.02, hp: CONFIG.strand.hp,
                flash: 0, seed: Math.random(), done: false, cut: false, fade: 1 };
    this.place(s);
    this.list.push(s);
    return s;
  }

  /* The ends sit on the clot, so they move with it when it closes. */
  place(s) {
    const art = this.game.artery;
    art.point(s.a.s, s.a.angle, art.openAt(s.a.s, s.a.angle) + 0.15, s.A);
    art.point(s.b.s, s.b.angle, art.openAt(s.b.s, s.b.angle) + 0.15, s.B);
  }

  finish(s) { s.done = true; s.progress = 1; s.flash = 0.5; Sound.strandDone(); }

  /* The far end while it is still being spun. */
  tip(s, out) { return out.lerpVectors(s.A, s.B, s.progress); }

  hurt(s, damage, at) {
    if (s.cut) return;
    s.hp -= damage; s.flash = 1;
    if (s.hp <= 0) this.cut(s, at);
  }

  cut(s, at, quiet) {
    if (s.cut) return;
    s.cut = true;
    if (quiet) return;
    this.game.strandCut(s);
    Sound.cut();
    for (let i = 0; i <= 5; i++) this.game.fx.sparks(V1.lerpVectors(s.A, s.B, s.progress * i / 5).clone(), { count: 3, speed: 4, size: 0.12, life: 0.6, color: [1, 0.45, 0.32] });
  }

  /* Hit test for a moving point. Returns the strand it touches. */
  touch(p, d, reach) {
    for (const s of this.list) {
      if (s.cut) continue;
      this.tip(s, V5);
      if (segmentDistance(p, d, s.A, V5) < reach) return s;
    }
    return null;
  }

  update(dt) {
    const m = this.mesh, d = this.data.array;
    let n = 0;
    this.list = this.list.filter(s => s.fade > 0);
    for (const s of this.list) {
      this.place(s);
      s.flash = damp(s.flash, 0, 9, dt);
      if (s.cut) s.fade -= dt * 3.2;
      if (n >= this.max) break;
      V1.subVectors(s.B, s.A);
      V2.copy(Math.abs(V1.y) < V1.length() * 0.9 ? UP : FORWARD).cross(V1).normalize();
      V3.crossVectors(V1, V2).normalize();
      const w = 0.12 * (s.cut ? s.fade : 1);
      M1.makeBasis(V2.multiplyScalar(w), V3.multiplyScalar(w), V1); M1.setPosition(s.A);
      m.setMatrixAt(n, M1);
      d[n * 4] = s.progress; d[n * 4 + 1] = Math.min(1, s.flash); d[n * 4 + 2] = s.seed; d[n * 4 + 3] = clamp(s.fade, 0, 1);
      n++;
    }
    m.count = n; m.instanceMatrix.needsUpdate = true; this.data.needsUpdate = true;
  }

  clear() { this.list = []; this.mesh.count = 0; }
}
