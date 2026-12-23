"use strict";
/* ------------------------------------------------------------------
   player.js
   The Angel cell you control: swimming, hovering, dashing, health.
------------------------------------------------------------------- */
class Player {
  constructor(game, camera) {
    this.game = game; this.camera = camera;
    this.pos = new THREE.Vector3(); this.vel = new THREE.Vector3();
    this.forward = new THREE.Vector3(); this.right = new THREE.Vector3(); this.upward = new THREE.Vector3();
    this.dashDir = new THREE.Vector3();
    camera.rotation.order = "YXZ";
    this.buildArms();
    this.reset();
  }

  reset() {
    this.yaw = this.pitch = this.roll = 0;
    this.health = CONFIG.player.health;
    this.down = 0; this.safe = 0; this.sinceHurt = 99;
    this.dashLeft = 0; this.dashWait = 0; this.dashPower = 1;
    this.sticky = false; this.bob = 0;
    this.kick = [0, 0]; this.swing = 0; this.cross = 0; this.spread = 0; this.raise = 0;
    this.vel.set(0, 0, 0);
  }

  /* Start next to the plaque, looking at the end the Devil cells come from. */
  place(ds, angle, r) {
    const art = this.game.artery, p = art.plaque;
    this.s = p.s + ds;
    art.point(this.s, angle, r, this.pos);
    this.vel.set(0, 0, 0);
    art.point(p.s - 40, 0, 0, V1);
    this.lookAt(V1);
    this.apply(0);
  }
  lookAt(target) {
    V2.subVectors(target, this.pos).normalize();
    this.yaw = Math.atan2(-V2.x, -V2.z);
    this.pitch = Math.asin(clamp(V2.y, -1, 1));
  }

  look(dx, dy) {
    if (this.down > 0) return;
    const k = 0.0022 * Input.sensitivity;
    this.yaw -= dx * k;
    this.pitch = clamp(this.pitch - dy * k, -1.48, 1.48);
  }

  get alive() { return this.down <= 0; }

  dash() {
    if (!this.alive || this.dashWait > 0) return;
    const P = CONFIG.player, art = this.game.artery, heart = this.game.heart;
    this.wish(this.dashDir);
    if (this.dashDir.lengthSq() < 0.01) this.dashDir.copy(this.forward);
    art.direction(this.s, V1);
    const along = this.dashDir.dot(V1);
    this.dashPower = 1;
    if (heart.surge > 0.25 && along > 0.35) this.dashPower = P.dashWithSurge;
    if (heart.surge > 0.25 && along < -0.35) this.dashPower = P.dashAgainstSurge;
    this.dashLeft = P.dashTime; this.dashWait = P.dashCooldown;
    Sound.dash(this.dashPower > 1);
    if (this.dashPower > 1) this.game.hud.pop("With the surge");
    this.game.fx.sparks(V2.copy(this.pos).addScaledVector(this.forward, 0.5), {
      count: 14, speed: 9, size: 0.10, life: 0.5, color: [1, 0.7, 0.3], dir: V3.copy(this.dashDir).multiplyScalar(-1), spread: 0.7 });
  }

  /* The direction the keys ask for, relative to where you look. */
  wish(out) {
    const k = Input.keys;
    out.set(0, 0, 0);
    if (k.KeyW || k.ArrowUp) out.add(this.forward);
    if (k.KeyS || k.ArrowDown) out.sub(this.forward);
    if (k.KeyD || k.ArrowRight) out.add(this.right);
    if (k.KeyA || k.ArrowLeft) out.sub(this.right);
    if (out.lengthSq() > 0) out.normalize();
    return out;
  }

  hurt(amount, from) {
    if (!this.alive || this.safe > 0) return;
    this.health -= amount; this.sinceHurt = 0; this.safe = 0.55;
    this.game.stats.damageTaken += amount;
    this.game.fx.shake = Math.min(1, this.game.fx.shake + 0.45);
    this.game.hud.hurt(from ? this.angleTo(from) : 0);
    Sound.hurt();
    if (from) this.vel.addScaledVector(V1.subVectors(this.pos, from).normalize(), 13);
    if (this.health <= 0) this.knockOut();
  }

  /* Where something is around you: 0 is ahead, positive is to the right. */
  angleTo(p) {
    V1.subVectors(p, this.pos);
    return Math.atan2(V1.dot(this.right), V1.dot(this.forward));
  }

  knockOut() {
    this.health = 0; this.down = CONFIG.player.respawnSeconds;
    this.game.stats.knockouts++;
    Sound.down();
    this.game.fx.sparks(this.pos, { count: 60, speed: 9, size: 0.16, life: 1.4, color: [1, 0.72, 0.3] });
  }

  revive() {
    this.down = 0; this.health = CONFIG.player.health; this.safe = 2; this.sinceHurt = 99;
    this.place(-20, this.game.artery.plaque.angle + Math.PI, 3);
    Sound.back();
  }

  update(dt) {
    const P = CONFIG.player, g = this.game, art = g.artery;
    this.dashWait = Math.max(0, this.dashWait - dt);
    this.safe = Math.max(0, this.safe - dt);
    this.sinceHurt += dt;

    if (this.down > 0) {
      this.down -= dt;
      this.vel.multiplyScalar(Math.exp(-1.5 * dt));
      this.vel.addScaledVector(art.direction(this.s, V1), dt * 3);
      this.roll = damp(this.roll, 0.5, 1.2, dt);
      if (this.down <= 0) this.revive();
    } else {
      this.roll = damp(this.roll, 0, 5, dt);
      const slow = (this.sticky ? 0.5 : 1) * (g.danger > 0 ? 0.72 : 1);
      this.wish(V1).multiplyScalar(P.speed * slow);
      const k = 1 - Math.exp(-P.response * dt);
      this.vel.lerp(V1, k);
      if (this.dashLeft > 0) {
        this.dashLeft -= dt;
        this.vel.copy(this.dashDir).multiplyScalar(P.dashSpeed * this.dashPower * slow);
        if (this.dashLeft <= 0) this.vel.multiplyScalar(0.35);
      }
      if (this.sinceHurt > P.regenDelay) this.health = Math.min(P.health, this.health + P.regenPerSecond * dt);
    }

    /* The two ends. Upstream the blood is too strong, downstream it is too narrow. */
    art.direction(this.s, V2);
    const early = art.playStart - this.s, late = this.s - art.playEnd;
    if (early > 0) { this.vel.addScaledVector(V2, (12 + early * 14 + g.heart.surge * 30) * dt * 6); g.hud.edge("The incoming blood is too strong here"); }
    if (late > 0) { this.vel.addScaledVector(V2, -(12 + late * 14) * dt * 6); g.hud.edge("Too narrow and dark to go on"); }

    this.pos.addScaledVector(this.vel, dt);
    art.keepInside(this, P.radius);
    this.apply(dt);
  }

  /* Move the camera and the arms to match. */
  apply(dt) {
    const cam = this.camera, fx = this.game.fx;
    this.bob += dt * (1.2 + this.vel.length() * 0.12);
    const side = this.vel.dot(this.right) / CONFIG.player.speed;
    this.lean = damp(this.lean || 0, -side * 0.045, 6, dt);
    const sh = fx ? fx.shake * 0.05 : 0;
    cam.rotation.set(this.pitch + rand(-sh, sh), this.yaw + rand(-sh, sh), this.lean + this.roll);
    cam.position.copy(this.pos);
    cam.position.y += Math.sin(this.bob * 1.4) * 0.05;
    cam.updateMatrixWorld();
    this.forward.set(0, 0, -1).applyQuaternion(cam.quaternion);
    this.right.set(1, 0, 0).applyQuaternion(cam.quaternion);
    this.upward.set(0, 1, 0).applyQuaternion(cam.quaternion);
    const pulse = this.game.heart ? this.game.heart.surge : 0;
    Shared.uLamp.value.copy(this.pos).addScaledVector(this.upward, 2.2).addScaledVector(this.right, 1.1).addScaledVector(this.forward, 0.6);
    Shared.uLampPower.value = 1 + pulse * 0.12;
    this.moveArms(dt);
  }

  /* ---------------- arms ---------------- */
  buildArms() {
    const P = (x, y, z) => new THREE.Vector3(x, y, z);
    const path = [P(0.50, -0.56, -0.06), P(0.47, -0.44, -0.26), P(0.385, -0.30, -0.44), P(0.265, -0.215, -0.60)];
    const curve = new THREE.CatmullRomCurve3(path);
    const wave = t => 1 + 0.07 * Math.sin(t * 34);
    const arm = taperedTube(curve, 34, 14, t => (0.052 * (1 - t) ** 0.9 + 0.0135) * wave(t));
    const tag = (x, y, z) => clamp((-z - 0.02) / 0.58, 0, 1) * 0.88;
    const parts = [{ geometry: arm, tagFn: tag }];
    /* Four thin feelers that open around a ball of light. */
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * TAU + 0.4, dx = Math.cos(a) * 0.027, dy = Math.sin(a) * 0.027;
      parts.push({ geometry: taperedTube([P(0.268, -0.217, -0.592), P(0.250 + dx, -0.205 + dy, -0.632), P(0.232 + dx * 0.66, -0.192 + dy * 0.66, -0.676)], 9, 7, t => 0.0098 * (1 - t * 0.8)), tag: 0.86 });
    }
    parts.push({ geometry: new THREE.SphereGeometry(0.0185, 14, 10), matrix: new THREE.Matrix4().makeTranslation(0.238, -0.197, -0.655), tag: 1 });
    const g = mergeParts(parts);
    this.armMaterial = arteryMaterial(GLSL.objectVertex, GLSL.angelFragment, { uPower: { value: 0 } }, { transparent: true });
    this.arms = new THREE.Group();
    this.hands = [1, -1].map(side => {
      const pivot = new THREE.Group(), m = new THREE.Mesh(g, this.armMaterial);
      m.scale.x = side; m.frustumCulled = false; m.renderOrder = 9; pivot.add(m); this.arms.add(pivot);
      return { side, pivot };
    });
    this.camera.add(this.arms);
    this.nextHand = 0;
  }

  /* World position of a hand's tip, where shots leave. */
  handTip(i, out) {
    const h = this.hands[i];
    return out.set(0.236 * h.side, -0.195, -0.70).applyMatrix4(this.camera.matrixWorld);
  }

  moveArms(dt) {
    this.arms.visible = this.alive && !this.game.hideArms;
    if (!this.arms.visible) return;
    const t = this.bob, sway = clamp(this.vel.dot(this.forward) / 14, -1, 1);
    this.kick[0] = damp(this.kick[0], 0, 14, dt); this.kick[1] = damp(this.kick[1], 0, 14, dt);
    this.swing = Math.max(0, this.swing - dt / 0.30);
    this.cross = Math.max(0, this.cross - dt / 0.42);
    this.spread = Math.max(0, this.spread - dt / 0.55);
    this.raise = Math.max(0, this.raise - dt / 0.9);
    const ease = x => Math.sin(clamp(x, 0, 1) * Math.PI);
    this.hands.forEach((h, i) => {
      const p = h.pivot, s = h.side;
      p.position.set(Math.sin(t * 1.3 + i * 2) * 0.006, Math.sin(t * 1.9 + i) * 0.008 - 0.02 * sway, this.kick[i] * 0.085 + 0.03 * sway);
      p.rotation.set(this.kick[i] * 0.16, 0, 0);
      if (i === 0 && this.swing > 0) {                       // close hit: right arm sweeps across
        const e = 1 - this.swing;
        p.rotation.y += lerp(-0.75, 0.95, smooth(0, 1, e)) * ease(this.swing * 0.9 + 0.1);
        p.position.z -= ease(this.swing) * 0.22; p.position.y += ease(this.swing) * 0.05;
      }
      if (this.cross > 0) {                                  // slash: both arms cross
        p.rotation.y += s * ease(this.cross) * 0.85; p.position.z -= ease(this.cross) * 0.16;
        p.rotation.z += s * ease(this.cross) * 0.5;
      }
      if (this.spread > 0) {                                 // burst: arms open
        p.rotation.y -= s * ease(this.spread) * 0.75; p.position.z -= ease(this.spread) * 0.10; p.position.x += s * ease(this.spread) * 0.05;
      }
      if (this.raise > 0) {                                  // halo: arms lift
        p.position.y += ease(this.raise) * 0.17; p.rotation.x += ease(this.raise) * 0.32;
      }
    });
    const power = Math.max(this.kick[0], this.kick[1]) * 0.8 + ease(this.cross) + ease(this.spread) + ease(this.raise) + ease(this.swing) * 0.6;
    this.armMaterial.uniforms.uPower.value = Math.min(1.4, power);
  }
}
