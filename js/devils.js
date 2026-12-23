"use strict";
/* ------------------------------------------------------------------
   devils.js
   The four kinds of Devil cell: their shapes and how they behave.

     Rusher   Phase 1: swims at the plaque in groups.
              Phase 2: hunts the player.
     Borer    Phase 1: slow and tough, drills into the plaque.
     Weaver   Phase 2: spins fibrin strands across the artery.
     Clumper  Phase 2: sticks to the clot and becomes part of it.

   Each kind is drawn with one InstancedMesh, so a crowd is one draw call.
------------------------------------------------------------------- */

const DevilShapes = {
  /* The spiky "echinocyte" look: a ball covered in thorns. */
  rusher() {
    const parts = [{ geometry: new THREE.SphereGeometry(0.56, 18, 13), tag: 0 }];
    for (const d of spreadDirections(24)) {
      const long = rand(0.42, 0.74), g = new THREE.ConeGeometry(0.135, long, 6, 3, true);
      g.translate(0, long / 2, 0);
      parts.push({ geometry: g, tagFn: (x, y, z) => clamp((Math.hypot(x, y, z) - 0.55) / 0.55, 0, 1),
        matrix: new THREE.Matrix4().compose(d.clone().multiplyScalar(0.48), new THREE.Quaternion().setFromUnitVectors(UP, d), new THREE.Vector3(1, 1, 1)) });
    }
    return mergeParts(parts);
  },
  /* A drill in front, thorns swept back behind it. Points along +z. */
  borer() {
    const drill = new THREE.CylinderGeometry(0.02, 0.86, 2.0, 22, 26, true);
    drill.rotateX(Math.PI / 2); drill.translate(0, 0, 1.25);
    const p = drill.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(y, x);
      const k = 1 + 0.30 * Math.sin(a * 2 + z * 8.5);
      p.setXYZ(i, x * k, y * k, z);
    }
    drill.computeVertexNormals();
    const body = new THREE.SphereGeometry(1.0, 22, 16); body.scale(1, 1, 0.86);
    const parts = [
      { geometry: drill, tagFn: (x, y, z) => clamp((z - 0.3) / 2.6, 0, 1) * 0.55 },
      { geometry: body, tag: 0 }
    ];
    for (let ring = 0; ring < 3; ring++) for (let i = 0; i < 9; i++) {
      const a = (i + ring * 0.5) / 9 * TAU, back = [0.15, -0.35, -0.75][ring];
      const d = new THREE.Vector3(Math.cos(a), Math.sin(a), back).normalize();
      const swept = d.clone().add(new THREE.Vector3(0, 0, -0.9)).normalize();
      const long = [1.0, 1.15, 0.85][ring], g = new THREE.ConeGeometry(0.17, long, 6, 3, true); g.translate(0, long / 2, 0);
      parts.push({ geometry: g, tagFn: (x, y, z) => clamp((Math.hypot(x, y, z * 1.1) - 0.95) / 0.95, 0, 1),
        matrix: new THREE.Matrix4().compose(new THREE.Vector3(d.x * 0.86, d.y * 0.86, d.z * 0.74), new THREE.Quaternion().setFromUnitVectors(UP, swept), new THREE.Vector3(1, 1, 1)) });
    }
    return mergeParts(parts);
  },
  /* A small body with eight long bent legs and a thread gland. */
  weaver() {
    const body = new THREE.SphereGeometry(0.5, 18, 13); body.scale(1, 1, 1.25);
    const gland = new THREE.SphereGeometry(0.30, 14, 10); gland.translate(0, 0, -0.72);
    const parts = [{ geometry: body, tag: 0 }, { geometry: gland, tag: 0.05 }];
    for (let i = 0; i < 8; i++) {
      const a = (i + 0.5) / 8 * TAU, c = Math.cos(a), s = Math.sin(a), z = i % 2 ? 0.28 : -0.12;
      const leg = taperedTube([new THREE.Vector3(c * 0.38, s * 0.38, z), new THREE.Vector3(c * 1.0, s * 1.0, z + 0.55),
        new THREE.Vector3(c * 1.55, s * 1.55, z + 0.15), new THREE.Vector3(c * 1.75, s * 1.75, z - 0.75)], 16, 6, t => 0.095 * (1 - t * 0.86));
      parts.push({ geometry: leg, tagFn: (x, y) => clamp((Math.hypot(x, y) - 0.42) / 1.3, 0, 1) });
    }
    return mergeParts(parts);
  },
  /* An awake platelet: a lumpy disc with thick arms and short thorns. */
  clumper() {
    const body = new THREE.SphereGeometry(0.62, 20, 14);
    const p = body.attributes.position;
    for (let i = 0; i < p.count; i++) {
      V1.fromBufferAttribute(p, i);
      const k = 1 + 0.13 * Math.sin(V1.x * 9) * Math.sin(V1.y * 8 + 1) + 0.09 * Math.sin(V1.z * 13);
      p.setXYZ(i, V1.x * k, V1.y * k, V1.z * k * 0.72);
    }
    body.computeVertexNormals();
    const parts = [{ geometry: body, tag: 0.08 }];
    const dirs = spreadDirections(11);
    dirs.forEach((d, i) => {
      d.z *= 0.6; d.normalize();
      const side = new THREE.Vector3().crossVectors(d, i % 2 ? UP : FORWARD).normalize().multiplyScalar(0.18);
      parts.push({ geometry: taperedTube([d.clone().multiplyScalar(0.4), d.clone().multiplyScalar(0.78).add(side), d.clone().multiplyScalar(1.14)], 8, 6, t => 0.155 * (1 - t) ** 0.7 + 0.012),
        tagFn: (x, y, z) => clamp((Math.hypot(x, y, z) - 0.6) / 0.6, 0, 1) });
    });
    return mergeParts(parts);
  }
};

const DevilLooks = {
  rusher:  { max: 80, sway: 0.05, body: 0x120718, rim: 0x8a3cff, ember: 0xff1a22 },
  borer:   { max: 14, sway: 0.03, body: 0x140a10, rim: 0x9a46ff, ember: 0xff5a10 },
  weaver:  { max: 18, sway: 0.10, body: 0x0d0a1c, rim: 0x5b6bff, ember: 0xe01060 },
  clumper: { max: 40, sway: 0.05, body: 0x1c0f26, rim: 0xc060ff, ember: 0x9a1048 }
};

class Devils {
  constructor(game, scene) {
    this.game = game; this.list = []; this.groups = {};
    for (const type of Object.keys(DevilLooks)) {
      const k = DevilLooks[type], g = DevilShapes[type]();
      const state = new THREE.InstancedBufferAttribute(new Float32Array(k.max * 3), 3).setUsage(THREE.DynamicDrawUsage);
      g.setAttribute("aState", state);
      const mesh = new THREE.InstancedMesh(g, arteryMaterial(GLSL.devilVertex, GLSL.devilFragment, {
        uBody: { value: new THREE.Color(k.body) }, uRim: { value: new THREE.Color(k.rim) },
        uEmber: { value: new THREE.Color(k.ember) }, uSway: { value: k.sway }
      }), k.max);
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.frustumCulled = false; mesh.count = 0;
      scene.add(mesh);
      this.groups[type] = { mesh, state, max: k.max };
    }
    this.slow = { weaver: 0, clumper: 0 };      // seconds of outside help left
  }

  clear() { this.list = []; for (const k in this.groups) this.groups[k].mesh.count = 0; this.slow.weaver = this.slow.clumper = 0; }

  count(type) { return this.list.reduce((n, d) => n + (d.type === type ? 1 : 0), 0); }

  spawn(type, s, spread = 6) {
    if (this.count(type) >= this.groups[type].max) return null;
    const spec = CONFIG.enemies[type], art = this.game.artery, a = rand(0, TAU), r = Math.sqrt(Math.random()) * 7;
    const d = {
      type, spec, hp: spec.hp, r: spec.radius, s: s + rand(-spread, spread) * 0.5,
      pos: new THREE.Vector3(), vel: new THREE.Vector3(), quat: new THREE.Quaternion(),
      face: new THREE.Vector3(0, 0, 1), roll: rand(0, TAU), rollSpeed: rand(-2, 2),
      state: "swim", time: 0, flash: 0, charge: 0, stun: 0, seed: Math.random(), size: 0, squash: 1,
      lane: { x: Math.cos(a) * r, y: Math.sin(a) * r, turn: rand(-0.5, 0.5) }, speed: spec.speed * this.game.level.speed * rand(0.88, 1.14)
    };
    art.point(d.s, a, r, d.pos);
    this.choose(d);
    this.list.push(d);
    return d;
  }

  /* Pick where this cell wants to go. */
  choose(d) {
    const p = this.game.artery.plaque, c = this.game.artery.clot;
    if (d.type === "rusher" || d.type === "borer") {
      d.goal = { s: p.s + rand(-0.55, 0.55) * p.length, angle: p.angle + rand(-0.5, 0.5) * p.width };
    } else if (d.type === "weaver") {
      const a = rand(0, TAU), s = c.s + rand(-7, 6);
      d.goal = { s, angle: a };
      d.goal2 = { s: s + rand(-3.5, 3.5), angle: a + Math.PI + rand(-0.8, 0.8) };
    } else {
      d.goal = { s: c.s + rand(-11, 4), angle: rand(0, TAU) };
    }
  }

  /* ---------------- every frame ---------------- */
  update(dt) {
    const g = this.game, art = g.artery, list = this.list;
    this.slow.weaver = Math.max(0, this.slow.weaver - dt);
    this.slow.clumper = Math.max(0, this.slow.clumper - dt);

    /* Keep free cells from overlapping. */
    for (let i = 0; i < list.length; i++) {
      const a = list[i];
      if (a.state === "bite" || a.state === "stick") continue;
      for (let j = i + 1; j < list.length; j++) {
        const b = list[j];
        if (b.state === "bite" || b.state === "stick") continue;
        const min = a.r + b.r;
        V1.subVectors(a.pos, b.pos);
        const q = V1.lengthSq();
        if (q < min * min && q > 1e-5) {
          V1.multiplyScalar((min - Math.sqrt(q)) * 3 / Math.sqrt(q));
          a.vel.add(V1); b.vel.sub(V1);
        }
      }
    }

    for (const d of list) {
      d.time += dt;
      d.size = damp(d.size, 1, 5, dt);
      d.flash = damp(d.flash, 0, 12, dt);
      d.stun = Math.max(0, d.stun - dt);
      if (d.stun > 0) {
        d.vel.multiplyScalar(Math.exp(-1.6 * dt));
        d.charge = damp(d.charge, 0, 8, dt);
        d.rollSpeed = damp(d.rollSpeed, 9, 3, dt);
      } else if (d.type === "rusher") {
        g.phase === 2 ? this.hunt(d, dt) : this.rush(d, dt);
      } else if (d.type === "borer") this.rush(d, dt);
      else if (d.type === "weaver") this.weave(d, dt);
      else this.clump(d, dt);

      if (d.state !== "bite" && d.state !== "stick") {
        art.direction(d.s, V1);
        d.pos.addScaledVector(d.vel, dt).addScaledVector(V1, g.heart.surge * 2.2 * g.heart.flow * dt);
        art.keepInside(d, d.r * 0.8);
        this.touchPlayer(d);
      }
      this.keepApart(d);
      this.turn(d, dt);
    }
    this.list = list.filter(d => !d.dead);
    this.draw();
  }

  /* Steer towards a direction with a limited turning speed. */
  steer(d, dir, speed, dt, k = d.spec.turn) { d.vel.lerp(V2.copy(dir).multiplyScalar(speed), 1 - Math.exp(-k * dt)); }

  /* Follow the tube while the goal is far, then go straight for it. */
  towards(d, goal, inside, out) {
    const art = this.game.artery, h = art.project(d.pos, d.s);
    d.s = h.s;
    const ds = goal.s - h.s;
    if (Math.abs(ds) > 11) {
      d.lane.turn += 0.004;
      const c = Math.cos(d.time * d.lane.turn * 0.6), s = Math.sin(d.time * d.lane.turn * 0.6);
      const lx = d.lane.x * c - d.lane.y * s, ly = d.lane.x * s + d.lane.y * c;
      const room = clamp((art.openAt(h.s + Math.sign(ds) * 6, Math.atan2(ly, lx)) - 1.5) / 9, 0.12, 1);
      out.copy(h.T).multiplyScalar(Math.sign(ds)).addScaledVector(h.N, (lx * room - h.x) * 0.16).addScaledVector(h.B, (ly * room - h.y) * 0.16);
      out.normalize();
      return 99;
    }
    art.point(goal.s, goal.angle, Math.max(0.2, art.openAt(goal.s, goal.angle) - inside), out);
    out.sub(d.pos);
    const dist = out.length();
    out.divideScalar(dist || 1);
    return dist;
  }

  /* ---- Rusher and Borer in Phase 1 ---- */
  rush(d, dt) {
    const g = this.game, art = g.artery;
    if (d.state === "bite") {
      art.point(d.goal.s, d.goal.angle, art.openAt(d.goal.s, d.goal.angle) - d.r * 0.42, d.pos);
      d.pos.x += Math.sin(d.time * 31 + d.seed * 9) * 0.06; d.pos.y += Math.cos(d.time * 27 + d.seed * 5) * 0.06;
      d.s = d.goal.s;
      art.point(d.goal.s, d.goal.angle, 20, V1);
      d.face.copy(V1.sub(d.pos).normalize());
      d.rollSpeed = d.type === "borer" ? 11 : 1.5;
      d.charge = 0.4;
      g.biteCap(d.spec.gnaw * dt, d, false);
      if (Math.random() < dt * (d.type === "borer" ? 16 : 5)) g.fx.sparks(d.pos, { count: 2, speed: 5, size: 0.16, life: 0.7, color: [1, 0.72, 0.15] });
      return;
    }
    const dir = V3, dist = this.towards(d, d.goal, d.r * 0.42, dir);
    d.charge = damp(d.charge, 0, 5, dt);
    d.rollSpeed = damp(d.rollSpeed, d.type === "borer" ? 5 : 3, 2, dt);
    if (g.arsenal.haloOn && dist < 3.4) {                      // Halo Guard throws it back
      this.throwBack(d, dir.multiplyScalar(-1), 17, 0.9);
      return;
    }
    this.steer(d, dir, d.speed * (dist < 12 ? 1.25 : 1), dt);
    if (dist < 0.9 + d.r * 0.25) {
      d.state = "bite"; d.time = 0; d.vel.set(0, 0, 0);
      g.biteCap(d.spec.bite, d, true);
    }
  }

  throwBack(d, dir, speed, stun) {
    d.state = "swim"; d.stun = stun; d.vel.copy(dir).multiplyScalar(speed); d.charge = 0;
    this.breakThread(d);
  }

  /* ---- Rusher in Phase 2 ---- */
  hunt(d, dt) {
    const g = this.game, p = g.player, art = g.artery;
    if (d.state === "bite") d.state = "swim";
    art.project(d.pos, d.s); d.s = art.hit.s;
    if (!p.alive) { V3.copy(art.hit.C).sub(d.pos).multiplyScalar(0.1); this.steer(d, V3, d.speed * 0.4, dt); d.state = "swim"; return; }
    const to = V3.subVectors(p.pos, d.pos), dist = to.length(); to.divideScalar(dist || 1);
    if (d.state === "swim") {
      if (Math.abs(p.s - d.s) > 16) { this.towards(d, { s: p.s, angle: 0 }, 6, V3); }
      this.steer(d, V3, d.speed * 1.15, dt);
      d.charge = damp(d.charge, 0, 6, dt); d.rollSpeed = 3;
      if (dist < 12.5 && d.time > 0.9) { d.state = "aim"; d.time = 0; }
    } else if (d.state === "aim") {                            // glows, then lunges
      this.steer(d, to, 0.6, dt, 5);
      d.charge = Math.min(1, d.time / 0.45); d.rollSpeed = 12;
      if (d.time > 0.5) { d.state = "lunge"; d.time = 0; d.vel.copy(to).multiplyScalar(30); }
    } else if (d.state === "lunge") {
      if (g.artery.cells.block(d.pos, 0.25, d.vel) || d.time > 0.55) { d.state = "swim"; d.time = -0.6; d.vel.multiplyScalar(0.2); }
    } else d.state = "swim";
  }

  /* How close a cell can get before it touches the player. */
  reach(d) { return d.r * 0.85 + CONFIG.player.radius * 0.75; }

  /* Nothing may pass through the player's eyes. A free cell slides off.
     A cell that is stuck to the wall pushes the player back instead. */
  keepApart(d) {
    const p = this.game.player, min = this.reach(d) - 0.05;
    V1.subVectors(d.pos, p.pos);
    const far = V1.length();
    if (far >= min || far < 0.001) return;
    V1.divideScalar(far);
    if (d.state === "bite" || d.state === "stick") { p.pos.addScaledVector(V1, far - min); return; }
    d.pos.addScaledVector(V1, min - far);
    const into = d.vel.dot(V1);
    if (into < 0) d.vel.addScaledVector(V1, -into);
  }

  touchPlayer(d) {
    const g = this.game, p = g.player;
    if (!p.alive || p.safe > 0) return;
    const min = this.reach(d);
    if (d.pos.distanceToSquared(p.pos) > min * min) return;
    const lunge = d.state === "lunge" ? 1.6 : 1;
    p.hurt(d.spec.touch * lunge * g.level.touch * (g.phase === 1 ? 0.6 : 1), d.pos);
    V1.subVectors(d.pos, p.pos).normalize();
    d.vel.copy(V1).multiplyScalar(9); d.stun = Math.max(d.stun, 0.25);
    if (d.state === "lunge" || d.state === "aim") { d.state = "swim"; d.time = -0.8; }
  }

  /* ---- Weaver ---- */
  weave(d, dt) {
    const g = this.game, art = g.artery, k = this.slow.weaver > 0 ? 0.35 : 1;
    if (g.phase !== 2) return;
    d.charge = damp(d.charge, d.state === "spin" ? 0.5 : 0, 5, dt);
    d.rollSpeed = d.state === "spin" ? 2 : 0.6;
    if (d.state === "swim") {
      const dist = this.towards(d, d.goal, d.r * 0.6, V3);
      this.steer(d, V3, d.speed * k, dt);
      if (dist < 1.2) { d.state = "hold"; d.time = 0; }
    } else if (d.state === "hold") {
      this.steer(d, V3.set(0, 0, 0), 0, dt, 6);
      if (d.time > 0.7) {
        if (g.strands.full || g.arsenal.haloOn) { d.time = 0.2; return; }
        d.thread = g.strands.begin(d.goal, d.goal2); d.state = "spin"; d.time = 0;
      }
    } else if (d.state === "spin") {
      const s = d.thread;
      if (!s || s.cut) { d.thread = null; d.state = "swim"; d.stun = 0.5; this.choose(d); return; }
      const length = s.A.distanceTo(s.B);
      s.progress = Math.min(1, s.progress + CONFIG.strand.spinSpeed * g.level.speed * k * dt / Math.max(length, 2));
      g.strands.tip(s, V3); V3.sub(d.pos);
      d.vel.copy(V3).multiplyScalar(9);
      if (s.progress >= 1) { g.strands.finish(s); d.thread = null; d.state = "swim"; d.time = 0; this.choose(d); }
    }
  }
  breakThread(d) { if (d.thread) { this.game.strands.cut(d.thread, d.pos, true); d.thread = null; } }

  /* ---- Clumper ---- */
  clump(d, dt) {
    const g = this.game, art = g.artery, k = this.slow.clumper > 0 ? 0.3 : 1;
    if (g.phase !== 2) return;
    if (d.state === "stick") {
      art.point(d.goal.s, d.goal.angle, art.openAt(d.goal.s, d.goal.angle) - 0.35 * d.squash, d.pos);
      d.s = d.goal.s;
      art.point(d.goal.s, d.goal.angle, 20, V1); d.face.copy(V1.sub(d.pos).normalize());
      d.rollSpeed = 0;
      if (!g.arsenal.haloOn) d.merge += dt * k;
      const t = d.merge / d.spec.mergeSeconds;
      d.squash = lerp(1, 0.35, t); d.charge = t * 0.8;
      if (t >= 1) { d.dead = true; g.clumpJoined(d); }
      return;
    }
    const dist = this.towards(d, d.goal, d.r * 0.4, V3);
    this.steer(d, V3, d.speed * k, dt);
    d.rollSpeed = 1.5;
    if (dist < 1.0) { d.state = "stick"; d.merge = 0; d.time = 0; d.vel.set(0, 0, 0); }
  }

  /* ---------------- damage ---------------- */
  hurt(d, damage, dir, push = 0, stun = 0) {
    if (d.dead) return;
    d.hp -= damage; d.flash = 1;
    if (push > 0) {
      const heavy = d.type === "borer" ? 0.4 : 1;
      if (d.state === "bite" || d.state === "stick" || d.state === "spin" || d.state === "hold") {
        if (push * heavy > 7) { d.state = "swim"; d.time = -0.4; this.breakThread(d); this.choose(d); }
      }
      if (d.state !== "bite" && d.state !== "stick") d.vel.addScaledVector(dir, push * heavy);
      d.stun = Math.max(d.stun, stun * heavy);
    }
    if (d.hp <= 0) this.kill(d, dir);
    else Sound.hit();
  }

  kill(d, dir) {
    d.dead = true;
    this.breakThread(d);
    const big = d.type === "borer", fx = this.game.fx;
    this.game.stats.kills++;
    Sound.kill(big);
    fx.sparks(d.pos, { count: big ? 60 : 24, speed: big ? 14 : 10, size: big ? 0.34 : 0.22, life: 0.75, color: [0.62, 0.22, 1.0] });
    fx.sparks(d.pos, { count: big ? 34 : 12, speed: big ? 9 : 6, size: 0.18, life: 1.0, color: [1.0, 0.20, 0.10], drag: 1.5 });
    fx.flash(d.pos, big ? 6 : 2.4, big ? 2.4 : 0.8, big ? 7 : 3.2, 8);
    if (big) { fx.shell(d.pos, 5, 0.5, 0x9a46ff); fx.shake = Math.min(1, fx.shake + 0.3); }
  }

  /* ---------------- drawing ---------------- */
  turn(d, dt) {
    if (d.state !== "bite" && d.state !== "stick" && d.vel.lengthSq() > 0.3) {
      V1.copy(d.vel).normalize();
      d.face.lerp(V1, 1 - Math.exp(-7 * dt)).normalize();
    }
    d.roll += d.rollSpeed * dt;
    Q1.setFromUnitVectors(FORWARD, d.face);
    Q2.setFromAxisAngle(FORWARD, d.roll);
    d.quat.copy(Q1).multiply(Q2);
  }

  draw() {
    const n = {};
    for (const k in this.groups) n[k] = 0;
    for (const d of this.list) {
      const g = this.groups[d.type], i = n[d.type]++;
      if (i >= g.max) continue;
      const base = { rusher: 0.95, borer: 1.05, weaver: 0.92, clumper: 0.95 }[d.type] * d.size;
      M1.compose(d.pos, d.quat, V1.set(base * (2 - d.squash) ** 0.6, base * (2 - d.squash) ** 0.6, base * d.squash));
      g.mesh.setMatrixAt(i, M1);
      const a = g.state.array;
      a[i * 3] = d.flash; a[i * 3 + 1] = d.charge; a[i * 3 + 2] = d.seed;
    }
    for (const k in this.groups) {
      const g = this.groups[k];
      g.mesh.count = Math.min(n[k], g.max);
      g.mesh.instanceMatrix.needsUpdate = true; g.state.needsUpdate = true;
    }
  }
}
