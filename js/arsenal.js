"use strict";
/* ------------------------------------------------------------------
   arsenal.js
   Everything the Angel cell can do to a Devil cell.

     Left click   Basic shot     quick bolts at short range
     Right click  Close hit      a strong hit right in front of you
     Q            Plasmin Slash  a flying slash that cuts a whole line
     E            Nitric Burst   throws cells away and widens the artery
     R            Halo Guard     protects the plaque or holds the clot
------------------------------------------------------------------- */
class Arsenal {
  constructor(game, scene) {
    this.game = game;
    const max = this.maxShots = 48;
    this.shots = [];
    const bolt = new THREE.SphereGeometry(1, 10, 8); bolt.scale(0.10, 0.10, 0.62);
    this.boltMesh = new THREE.InstancedMesh(bolt, glowMaterial(0xffc050, "a = pow(1.0 - edge, 1.3) * 2.6; c = mix(c, vec3(1.0, 0.95, 0.8), pow(1.0 - edge, 4.0));"), max);
    this.boltMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.boltMesh.frustumCulled = false; this.boltMesh.count = 0; this.boltMesh.renderOrder = 7;
    scene.add(this.boltMesh);

    this.slashes = [0, 1].map(() => {
      const mesh = new THREE.Mesh(this.slashShape(), glowMaterial(0xffe0a0,
        "float w = vUv.y * 2.0 - 1.0; a = (1.0 - w * w) * smoothstep(0.0, 0.12, vUv.x) * smoothstep(1.0, 0.75, vUv.x); a *= 1.5 + 0.7 * sin(vUv.x * 30.0 - uTime * 40.0); c = mix(c * vec3(1.0, 0.75, 0.4), vec3(1.0, 0.97, 0.9), pow(1.0 - abs(w), 2.5));"));
      mesh.visible = false; mesh.renderOrder = 7; mesh.frustumCulled = false; scene.add(mesh);
      return { mesh, on: false, pos: new THREE.Vector3(), dir: new THREE.Vector3(), side: new THREE.Vector3(), up: new THREE.Vector3(), way: 0, hit: new Set() };
    });

    this.ring = new THREE.Mesh(new THREE.TorusGeometry(1, 0.035, 10, 90), glowMaterial(0xffc24a, "a = 0.34 + 0.55 * pow(1.0 - edge, 3.0);"));
    this.ring2 = new THREE.Mesh(new THREE.TorusGeometry(1.12, 0.012, 8, 90), this.ring.material);
    this.rings = new THREE.Group(); this.rings.add(this.ring, this.ring2); this.rings.visible = false;
    this.rings.traverse(o => { o.frustumCulled = false; o.renderOrder = 7; });
    scene.add(this.rings);

    /* The arc drawn by a close hit. */
    this.arc = new THREE.Mesh(this.arcShape(), glowMaterial(0xffb84a,
      "float w = vUv.y * 2.0 - 1.0; float lead = uSweep * 1.5 - vUv.x; a = (1.0 - w * w) * smoothstep(0.0, 0.05, lead) * smoothstep(0.75, 0.0, lead) * 1.7;", { uSweep: { value: 0 } }));
    this.arc.visible = false; this.arc.renderOrder = 7; this.arc.frustumCulled = false; scene.add(this.arc);
    this.arcTime = 1;
    this.reset();
  }

  reset() {
    this.wait = { shot: 0, close: 0, slash: 0, burst: 0, halo: 0 };
    this.upgrade = null;
    this.haloLeft = 0; this.widenLeft = 0; this.widenFull = 1;
    this.shots.length = 0; this.boltMesh.count = 0;
    this.slashes.forEach(s => { s.on = false; s.mesh.visible = false; });
    this.rings.visible = false; this.arc.visible = false; this.arcTime = 1;
    this.haloGlow = 0;
  }

  get haloOn() { return this.haloLeft > 0; }

  /* Cooldown in seconds, with the chosen upgrade counted. */
  full(id) {
    const a = CONFIG.attacks;
    if (id === "shot") return 1 / a.shot.perSecond;
    if (id === "slash" && this.upgrade === "slash") return 4.5;
    return a[id].cooldown;
  }

  /* Three claw marks side by side. */
  slashShape() {
    const pos = [], uv = [], idx = [];
    let v = 0;
    for (let m = -1; m <= 1; m++) {
      const n = 28, length = m === 0 ? 1 : 0.82;
      for (let i = 0; i <= n; i++) {
        const t = i / n * 2 - 1, y = t * length, w = 0.075 * Math.sqrt(Math.max(0, 1 - t * t)) + 0.004;
        const x = m * 0.36 + 0.24 * (1 - t * t) - 0.12, z = -0.35 * t * t;
        pos.push(x - w, y, z, x + w, y, z); uv.push(i / n, 0, i / n, 1);
        if (i < n) { idx.push(v, v + 1, v + 2, v + 1, v + 3, v + 2); }
        v += 2;
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx); g.computeVertexNormals();
    return g;
  }
  arcShape() {
    const pos = [], uv = [], idx = [], n = 34;
    for (let i = 0; i <= n; i++) {
      const a = lerp(1.15, -1.15, i / n);
      for (const r of [2.0, 3.6]) pos.push(Math.sin(a) * r, 0.75 * Math.sin(a) * 0.9, -Math.cos(a) * r);
      uv.push(i / n, 0, i / n, 1);
      if (i < n) { const v = i * 2; idx.push(v, v + 1, v + 2, v + 1, v + 3, v + 2); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx); g.computeVertexNormals();
    return g;
  }

  /* ---------------- using a skill ---------------- */
  use(id) {
    if (!this.game.player.alive) return false;
    if (this.wait[id] > 0) { if (id !== "shot" && id !== "close") Sound.notReady(); return false; }
    this.wait[id] = this.full(id);
    this[id]();
    return true;
  }

  /* What the crosshair is on, so bolts from the hand meet it. */
  aimPoint(out) {
    const p = this.game.player, reach = CONFIG.attacks.shot.range;
    let best = null, bestScore = 0.9965;
    for (const d of this.game.devils.list) {
      V1.subVectors(d.pos, p.pos);
      const dist = V1.length();
      if (dist > reach + 4) continue;
      const score = V1.divideScalar(dist).dot(p.forward) + (d.r / dist) ** 2 * 0.4;
      if (score > bestScore) { bestScore = score; best = d; }
    }
    if (best) return out.copy(best.pos).addScaledVector(best.vel, best.pos.distanceTo(p.pos) / CONFIG.attacks.shot.speed);
    return out.copy(p.pos).addScaledVector(p.forward, reach * 0.8);
  }

  shot() {
    const p = this.game.player, a = CONFIG.attacks.shot, target = this.aimPoint(new THREE.Vector3());
    const hands = this.upgrade === "shot" ? [0, 1] : [p.nextHand];
    p.nextHand = 1 - p.nextHand;
    for (const i of hands) {
      if (this.shots.length >= this.maxShots) this.shots.shift();
      const pos = p.handTip(i, new THREE.Vector3());
      const dir = new THREE.Vector3().subVectors(target, pos).normalize();
      this.shots.push({ pos, dir, left: a.range / a.speed });
      p.kick[i] = 1;
      this.game.fx.sparks(pos, { count: 3, speed: 3, size: 0.07, life: 0.18, color: [1, 0.75, 0.35], dir, spread: 0.6 });
    }
    this.game.fx.flash(p.handTip(hands[0], V1), 1.3, 0.85, 0.35, 16);
    Sound.shoot();
  }

  close() {
    const g = this.game, p = g.player, a = CONFIG.attacks.close;
    p.swing = 1; this.arcTime = 0; Sound.close();
    let hits = 0;
    for (const d of g.devils.list) {
      V1.subVectors(d.pos, p.pos);
      const dist = V1.length();
      if (dist > a.range + d.r || V1.divideScalar(dist || 1).dot(p.forward) < a.cone - d.r / Math.max(dist, 1) * 0.35) continue;
      g.devils.hurt(d, a.damage, V1.clone(), 13, 0.35); hits++;
    }
    for (const s of g.strands.list) {
      if (s.cut) continue;
      if (segmentDistance(V5.copy(p.pos), V1.clone().copy(p.forward).multiplyScalar(a.range), s.A, g.strands.tip(s, new THREE.Vector3())) < 1.9) { g.strands.hurt(s, 3, p.pos); hits++; }
    }
    g.artery.cells.blast(V1.copy(p.pos).addScaledVector(p.forward, 2.5), 3.6, 14);
    if (hits) { g.fx.shake = Math.min(1, g.fx.shake + 0.22); g.hud.hitMark(); g.fx.flash(V1.copy(p.pos).addScaledVector(p.forward, 2.4), 4, 2.4, 0.9, 12); }
  }

  slash() {
    const p = this.game.player, s = this.slashes.find(x => !x.on) || this.slashes[0];
    s.on = true; s.way = 0; s.hit.clear();
    s.pos.copy(p.pos).addScaledVector(p.forward, 1.2); s.dir.copy(p.forward);
    /* Tilt the claw marks a little, like the picture on the skill button. */
    s.side.copy(p.right).multiplyScalar(0.80).addScaledVector(p.upward, 0.60).normalize();
    s.up.crossVectors(s.side, s.dir).normalize().multiplyScalar(-1);
    p.cross = 1; Sound.slash();
    this.game.fx.shake = Math.min(1, this.game.fx.shake + 0.25);
  }

  burst() {
    const g = this.game, p = g.player, a = CONFIG.attacks.burst, up = this.upgrade === "burst";
    const radius = a.radius * (up ? 1.4 : 1), damage = a.damage + (up ? 3 : 0);
    p.spread = 1; Sound.burst();
    g.fx.shell(p.pos, radius, 0.7, 0xff8a2a); g.fx.shell(p.pos, radius * 0.7, 0.5, 0xffd080);
    g.fx.flash(p.pos, 12, 6, 2, 4.5); g.fx.shake = Math.min(1, g.fx.shake + 0.6);
    g.fx.sparks(p.pos, { count: 90, speed: 34, size: 0.24, life: 0.8, color: [1, 0.55, 0.18], drag: 3.2 });
    for (const d of g.devils.list) {
      V1.subVectors(d.pos, p.pos);
      const dist = V1.length();
      if (dist > radius + d.r) continue;
      g.devils.hurt(d, damage, V1.divideScalar(dist || 1).clone(), a.push * (1 - 0.45 * dist / radius), a.stun);
    }
    g.artery.cells.blast(p.pos, radius, 34);
    this.widenLeft = this.widenFull = up ? 7 : a.widen;
  }

  halo() {
    const g = this.game;
    this.haloLeft = this.upgrade === "halo" ? 10 : CONFIG.attacks.halo.seconds;
    g.player.raise = 1; Sound.halo();
    const art = g.artery, spot = g.phase === 1 ? art.point(art.plaque.s, art.plaque.angle, 5, new THREE.Vector3()) : art.point(art.clot.s, 0, 0, new THREE.Vector3());
    g.fx.shell(spot, 13, 0.9, 0xffd070); g.fx.flash(spot, 14, 9, 3, 2.2);
    g.fx.sparks(spot, { count: 70, speed: 16, size: 0.2, life: 1.3, color: [1, 0.78, 0.3] });
    if (g.phase === 1) for (const d of g.devils.list) if (d.state === "bite") {
      V1.subVectors(spot, d.pos).normalize();
      g.devils.throwBack(d, V1, 20, 1.2);
    }
    g.hud.pop(g.phase === 1 ? "The plaque is protected" : "The clot stops growing");
  }

  /* ---------------- every frame ---------------- */
  update(dt) {
    const g = this.game;
    for (const id in this.wait) {
      if (this.wait[id] <= 0) continue;
      this.wait[id] -= dt;
      if (this.wait[id] <= 0) { this.wait[id] = 0; if (id !== "shot" && id !== "close") { Sound.ready(); g.hud.ready(id); } }
    }
    this.moveShots(dt); this.moveSlashes(dt);

    this.widenLeft = Math.max(0, this.widenLeft - dt);
    const wide = this.widenLeft > 0 ? 0.085 * Math.min(1, this.widenLeft / 0.8) : 0;
    g.artery.widen = damp(g.artery.widen, wide, 7, dt);

    if (this.haloLeft > 0) { this.haloLeft -= dt; if (this.haloLeft <= 0) { this.haloLeft = 0; Sound.haloEnd(); } }
    this.haloGlow = damp(this.haloGlow, this.haloOn ? 1 : 0, this.haloOn ? 7 : 4, dt);
    this.drawHalo();

    this.arcTime = Math.min(1, this.arcTime + dt / 0.24);
    this.arc.visible = this.arcTime < 1 && g.player.alive;
    if (this.arc.visible) {
      this.arc.position.copy(g.player.pos); this.arc.quaternion.copy(g.player.camera.quaternion);
      this.arc.material.uniforms.uSweep.value = this.arcTime;
    }
  }

  moveShots(dt) {
    const g = this.game, a = CONFIG.attacks.shot, art = g.artery, step = new THREE.Vector3();
    for (const b of this.shots) {
      step.copy(b.dir).multiplyScalar(a.speed * dt);
      let gone = false;
      for (const d of g.devils.list) {
        if (d.dead) continue;
        V1.subVectors(d.pos, b.pos);
        const t = clamp(V1.dot(b.dir), 0, a.speed * dt);
        V2.copy(b.pos).addScaledVector(b.dir, t);
        const reach = d.r + a.aimHelp;
        if (V2.distanceToSquared(d.pos) < reach * reach) {
          const at = V2.clone();
          g.devils.hurt(d, a.damage, b.dir, 2.2, 0);
          g.fx.sparks(at, { count: 6, speed: 7, size: 0.13, life: 0.3, color: [1, 0.8, 0.45] });
          g.hud.hitMark(d.dead); gone = true; break;
        }
      }
      if (!gone) {
        const s = g.strands.touch(b.pos, step, 0.5);
        if (s) { g.strands.hurt(s, a.damage, b.pos); g.hud.hitMark(); gone = true; g.fx.sparks(b.pos, { count: 4, speed: 5, size: 0.11, life: 0.3, color: [1, 0.6, 0.4] }); }
      }
      b.pos.add(step); b.left -= dt;
      if (!gone && art.cells.block(b.pos, 0.1, b.dir)) { gone = true; g.fx.sparks(b.pos, { count: 5, speed: 5, size: 0.12, life: 0.35, color: [1, 0.25, 0.15] }); }
      if (!gone) {
        const h = art.project(b.pos, b.s ?? g.player.s); b.s = h.s;
        if (h.r > art.openAt(h.s, h.angle)) { gone = true; g.fx.sparks(b.pos, { count: 4, speed: 4, size: 0.1, life: 0.3, color: [1, 0.5, 0.3] }); }
        for (const rock of art.calcium) if (rock.pos.distanceToSquared(b.pos) < rock.radius ** 2) gone = true;
      }
      if (gone) b.left = 0;
    }
    this.shots = this.shots.filter(b => b.left > 0);
    this.shots.forEach((b, i) => {
      Q1.setFromUnitVectors(FORWARD, b.dir);
      const k = Math.min(1, b.left * 14);
      M1.compose(b.pos, Q1, V1.set(k, k, 1)); this.boltMesh.setMatrixAt(i, M1);
    });
    this.boltMesh.count = this.shots.length; this.boltMesh.instanceMatrix.needsUpdate = true;
  }

  moveSlashes(dt) {
    const g = this.game, a = CONFIG.attacks.slash;
    const width = a.width * (this.upgrade === "slash" ? 1.35 : 1);
    for (const s of this.slashes) {
      if (!s.on) continue;
      const step = a.speed * dt;
      s.way += step; s.pos.addScaledVector(s.dir, step);
      const inPath = p => {
        V1.subVectors(p, s.pos);
        return Math.abs(V1.dot(s.dir)) < step + 1.2 && Math.abs(V1.dot(s.side)) < width * 0.62 && Math.abs(V1.dot(s.up)) < width;
      };
      for (const d of g.devils.list) {
        if (s.hit.has(d) || d.dead) continue;
        V1.subVectors(d.pos, s.pos);
        const along = V1.dot(s.dir), across = Math.hypot(V1.dot(s.side), V1.dot(s.up));
        if (Math.abs(along) > step + d.r || across > width + d.r * 0.6) continue;
        s.hit.add(d); g.devils.hurt(d, a.damage, s.dir, 12, 0.4); g.hud.hitMark(d.dead);
      }
      for (const t of g.strands.list) {
        if (t.cut || s.hit.has(t)) continue;
        g.strands.tip(t, V3);
        for (let i = 0; i <= 8; i++) if (inPath(V2.lerpVectors(t.A, V3, i / 8))) { s.hit.add(t); g.strands.hurt(t, 99, V2); break; }
      }
      g.fx.sparks(V2.copy(s.pos).addScaledVector(s.up, rand(-width, width) * 0.8), { count: 2, speed: 3, size: 0.12, life: 0.45, color: [1, 0.85, 0.5] });
      g.fx.flash(s.pos, 2.6, 1.8, 0.7, 9);
      const t = s.way / a.range;
      s.mesh.visible = true;
      M1.makeBasis(s.side, s.up, V1.copy(s.dir).multiplyScalar(-1)); s.mesh.quaternion.setFromRotationMatrix(M1);
      s.mesh.position.copy(s.pos); s.mesh.scale.setScalar(width * (0.55 + 0.5 * smooth(0, 0.25, t)));
      s.mesh.material.uniforms.uPower.value = 0.9 * (1 - smooth(0.7, 1, t));
      if (t >= 1) { s.on = false; s.mesh.visible = false; }
    }
  }

  drawHalo() {
    const g = this.game, art = g.artery, k = this.haloGlow;
    art.capMesh.material.uniforms.uHalo.value = g.phase === 1 ? k : 0;
    art.clotMesh.material.uniforms.uHalo.value = g.phase === 2 ? k : 0;
    this.rings.visible = k > 0.02;
    if (!this.rings.visible) return;
    const t = Shared.uTime.value;
    art.direction(g.phase === 1 ? art.plaque.s : art.clot.s, V2);
    if (g.phase === 1) {
      art.point(art.plaque.s, art.plaque.angle, 2.6, this.rings.position);
      art.point(art.plaque.s, art.plaque.angle, 20, V1); V1.sub(this.rings.position).normalize();
      this.rings.scale.setScalar(6.2 * (0.6 + 0.4 * k));
    } else {
      art.point(art.clot.s, art.plaque.angle + Math.PI, art.openOffset, this.rings.position); V1.copy(V2);
      this.rings.scale.setScalar(Math.max(1.1, art.openRadius * 0.95) * (0.6 + 0.4 * k));
    }
    Q1.setFromUnitVectors(FORWARD, V1); Q2.setFromAxisAngle(FORWARD, t * 0.8);
    this.rings.quaternion.copy(Q1).multiply(Q2);
    this.ring2.rotation.set(Math.sin(t * 1.7) * 0.25, Math.cos(t * 1.3) * 0.25, 0);
    this.ring.material.uniforms.uPower.value = k * (0.85 + 0.25 * Math.sin(t * 6));
  }
}
