"use strict";
/* ------------------------------------------------------------------
   tests/robot.js
   A robot that plays the game by itself. It is used to test the rules,
   the balance and the speed. It is not loaded in a normal game.

   Open tests/watch.html, or add these to the address of index.html:
     ?robot            the robot plays one whole game
     &quick            short phases
     &skill=0.6        0 is a beginner and 1 is an expert
     &level=1          0 easy, 1 medium, 2 hard, 3 hardest
------------------------------------------------------------------- */
const Robot = {
  skill: 0.6,
  target: null, aimError: { x: 0, y: 0 },
  thinkIn: 0,          // seconds until it looks for a new target
  restFor: 0,          // people stop and look around. So does the robot.
  restIn: 2,

  /* ---------------- playing ---------------- */
  tick(dt) {
    const p = Game.player, k = this.skill;
    Input.clear(); Input.mx = Input.my = 0;
    if (!Game.playing || !p.alive) return;

    this.restFor -= dt; this.restIn -= dt; this.thinkIn -= dt;
    if (this.restIn <= 0) { this.restIn = rand(2, 5); this.restFor = rand(0, 1.8) * (1 - k) + 0.15; }
    if (this.restFor > 0) { if (Math.random() < 0.5) Input.keys.KeyW = true; return; }

    if (this.thinkIn <= 0 || !this.target || this.target.dead || this.target.cut) this.think();
    if (!this.target) { p.yaw += dt * 1.6; return; }          // nothing in sight: look around
    this.fight(dt);
  },

  /* A better player notices more and chooses faster. */
  think() {
    const p = Game.player, k = this.skill;
    this.thinkIn = lerp(0.9, 0.25, k) + rand(0, 0.2);
    let best = null, bestScore = Infinity;
    const consider = (thing, score) => { if (score < bestScore) { bestScore = score; best = thing; } };
    for (const d of Game.devils.list) if (!d.dead && this.notices(d)) consider(d, this.importance(d));
    if (Game.phase === 2) for (const s of Game.strands.list) if (s.done && !s.cut) consider(s, this.middle(s).distanceTo(p.pos) - 6);
    this.target = best;
    const e = lerp(0.10, 0.015, k);
    this.aimError = { x: rand(-e, e), y: rand(-e, e) };
  },
  notices(d) {
    const p = Game.player, to = d.pos.clone().sub(p.pos), far = to.length(), ahead = to.dot(p.forward) / far;
    if (far > 48) return false;
    return ahead > 0.55 || (ahead > -0.2 && Math.random() < lerp(0.25, 0.8, this.skill)) ||
      Math.random() < lerp(0.06, 0.5, this.skill) || (far < 7 && Math.random() < 0.6);
  },
  /* Lower is more important. */
  importance(d) {
    let score = d.pos.distanceTo(Game.player.pos);
    if (Game.phase === 1) {
      if (d.state === "bite") score -= d.type === "borer" ? 60 : 28;
      if (d.type === "borer") score -= 8;
    } else {
      if (d.state === "spin") score -= 18;
      if (d.state === "stick") score -= 10;
      if (d.type === "rusher" && score < 14) score -= 22;
    }
    return score;
  },
  middle(s) { return new THREE.Vector3().lerpVectors(s.A, s.B, 0.5 * s.progress); },

  fight(dt) {
    const p = Game.player, k = this.skill, t = this.target;
    const to = (t.A ? this.middle(t) : t.pos.clone()).sub(p.pos), dist = to.length();
    to.divideScalar(dist || 1);

    /* Turn towards the target, only as fast as a hand could. */
    const yaw = angleDiff(Math.atan2(-to.x, -to.z) + this.aimError.x, p.yaw);
    const pitch = Math.asin(clamp(to.y, -1, 1)) + this.aimError.y - p.pitch;
    const most = lerp(2.0, 7.5, k) * dt, pull = Math.min(1, lerp(5, 14, k) * dt * 2);
    p.yaw += clamp(yaw * pull, -most, most);
    p.pitch = clamp(p.pitch + clamp(pitch * pull, -most, most), -1.48, 1.48);
    const off = Math.hypot(yaw * Math.cos(p.pitch), pitch);

    /* Swim. */
    if (dist > 13) Input.keys.KeyW = true;
    else if (dist < 6 && t.type === "rusher") Input.keys.KeyS = true;
    Input.keys[Math.sin(Game.time * 0.9) > 0 ? "KeyA" : "KeyD"] = true;
    if (dist > 20 && Math.random() < dt * 0.7 * k) p.dash();

    /* Attack. */
    if (off < 0.10 + 0.6 / dist && dist < 27 && Math.random() < lerp(0.55, 1, k)) Input.left = true;
    if (dist < 5.5 && off < 0.5) Input.right = true;
    if (Math.random() < dt * 4 * k) this.useSkills(off);
  },

  useSkills(off) {
    const p = Game.player, devils = Game.devils.list.filter(d => !d.dead);
    const inFront = pos => { const v = pos.clone().sub(p.pos), far = v.length(); return far < 28 && v.dot(p.forward) / far > 0.93; };
    const lined = devils.filter(d => inFront(d.pos)).length + Game.strands.list.filter(s => !s.cut && inFront(this.middle(s))).length;
    const biting = devils.filter(d => d.state === "bite").length, near = devils.filter(d => d.pos.distanceTo(p.pos) < 12).length;
    if (lined >= 3 && off < 0.2) Game.arsenal.use("slash");
    if (near >= 3 && (Game.phase === 2 || biting >= 2)) Game.arsenal.use("burst");
    if (Game.phase === 1 ? biting >= 4 : Game.strands.finished >= 4 || Game.blockage > 70) Game.arsenal.use("halo");
  }
};

/* ------------------------------------------------------------------
   The test page: it presses the buttons, measures the speed and shows
   the numbers under the clock.
------------------------------------------------------------------- */
const RobotTest = {
  parts: {},           // name of the part: list of frame times in seconds
  wait: 0, seen: "",

  start() {
    const ask = new URLSearchParams(location.search);
    Robot.skill = clamp(Number(ask.get("skill") ?? 0.6), 0, 1);
    this.level = clamp(Number(ask.get("level") ?? 1), 0, 3);
    Input.noLock = true; Input.ask = () => {};          // the robot does not need the mouse
    this.box = document.createElement("pre");
    this.box.style.cssText = "position:fixed;right:1.75rem;top:7.5rem;margin:0;padding:.8rem 1.1rem;border-radius:.6rem;background:rgba(10,0,3,.78);font:500 1.25rem/1.35 var(--sans);pointer-events:none;z-index:9;white-space:pre-wrap;width:21rem";
    document.body.append(this.box);
    const step = Main.step.bind(Main);
    Main.step = dt => { if (Game.player) Robot.tick(dt); step(dt); };
    let last = performance.now(), shown = 0;
    const loop = now => {
      requestAnimationFrame(loop);
      const dt = (now - last) / 1000; last = now;
      this.press(Math.min(dt, 0.1));
      const part = { menu: "Menu", story: "Cutscenes", phase1: "Phase 1", phase2: "Phase 2" }[Game.state];
      if (part && !Game.paused && this.wait > 0.5) (this.parts[part] ||= []).push(dt);
      if (now - shown > 500) { shown = now; this.show(); }
    };
    requestAnimationFrame(loop);
  },

  /* Goes from screen to screen, like a person would. */
  press(dt) {
    if (Game.state !== this.seen) { this.seen = Game.state; this.wait = 0; }
    this.wait += dt;
    if (Game.paused) Game.resume();
    if (Game.state === "disclaimer" && this.wait > 2) { this.loadFrom = performance.now(); Game.go("load"); }
    if (Game.state === "menu") {
      this.loaded ||= (performance.now() - this.loadFrom) / 1000;
      if (this.wait > 5) { Game.levelIndex = this.level; Game.begin(); this.wait = -99; }
    }
    if (Game.state === "upgrade" && this.wait > 2.5) Screens.pickUpgrade(0);
  },

  show() {
    const gl = Main.renderer.getContext(), info = gl.getExtension("WEBGL_debug_renderer_info");
    const card = String(info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : "unknown").replace(/^ANGLE \(|\)$/g, "").split(",").slice(0, 2).join(",");
    const lines = ["Robot player, skill " + Robot.skill + (this.loaded ? "\nLoaded in " + this.loaded.toFixed(1) + " s" : ""), "Graphics: " + card,
      `Picture: ${Main.renderer.domElement.width} x ${Main.renderer.domElement.height}, ${Main.quality.label}`];
    for (const name in this.parts) {
      const t = this.parts[name].slice().sort((a, b) => a - b), sum = t.reduce((a, b) => a + b, 0);
      lines.push(`${name}: ${Math.round(t.length / sum)} frames per second, slowest 1%: ${Math.round(1 / t[Math.floor(t.length * 0.99)])}`);
    }
    if (Game.state === "results") lines.push("Finished: " + (Game.won ? "the robot won" : "the robot lost"));
    this.box.textContent = lines.join("\n");
  }
};

if (/[?&]robot\b/.test(location.search)) RobotTest.start();
