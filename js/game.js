"use strict";
/* ------------------------------------------------------------------
   game.js
   The rules. It moves between the screens, runs Phase 1 and Phase 2,
   and decides when Zandrew lives or dies.

   disclaimer > loading > menu > opening > PHASE 1 > rupture > upgrade
   > PHASE 2 > win or lose scene > results
------------------------------------------------------------------- */
const Game = {
  state: "disclaimer",     // which screen or scene is running
  paused: false,
  phase: 0,                // 1 or 2 while playing
  time: 0,                 // seconds since this phase began
  cap: 100,                // Cap Strength, Phase 1
  blockage: 0, blockageStart: 0,
  danger: 0,
  clock: CONFIG.clockStart,
  hideArms: false,
  wideView: false,

  get playing() { return (this.state === "phase1" || this.state === "phase2") && !this.paused; },
  get level() { return DIFFICULTIES[this.levelIndex]; },
  levelIndex: 0,

  /* ---------------- building the world ---------------- */
  build(renderer, quality) {
    this.renderer = renderer;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(78, innerWidth / innerHeight, 0.05, 260);
    this.scene.add(this.camera);
    this.view = { scene: this.scene, camera: this.camera };
    this.heart = new Heart();
    this.artery = new Artery();
    this.artery.build(this.scene, quality);
    this.fx = new Effects(this.scene, quality.sparks);
    this.hud = new Hud(this);
    this.stats = this.newStats();
    this.player = new Player(this, this.camera);
    this.strands = new Strands(this, this.scene);
    this.devils = new Devils(this, this.scene);
    this.arsenal = new Arsenal(this, this.scene);
    this.story = new Story(this);
    this.levelIndex = clamp(Save.get("level", 0), 0, 3);
    if (this.level.locked && !Save.get("leftMain", false)) this.levelIndex = 2;
  },

  newStats() { return { kills: 0, strandsCut: 0, knockouts: 0, damageTaken: 0, capLeft: 100, start: 0, final: 0 }; },

  /* ---------------- screens ---------------- */
  screen(name) {
    document.querySelectorAll(".screen").forEach(s => { s.hidden = s.id !== "s-" + name; });
    const first = name && document.querySelector(`#s-${name} nav button`);
    if (first && name !== "results") first.focus({ preventScroll: true });
    document.body.classList.toggle("playing", !name && this.state.startsWith("phase"));
    document.body.classList.toggle("covered", !!name);
  },

  /* Fade to black, change something, fade back. */
  fade(change, seconds = 0.45) {
    const shade = $("shade");
    shade.style.transitionDuration = seconds + "s"; shade.style.opacity = 1;
    clearTimeout(this.fadeTimer);
    this.fadeTimer = setTimeout(() => { change(); requestAnimationFrame(() => { shade.style.opacity = 0; }); }, seconds * 1000 + 40);
  },

  menu() {
    Input.unlock(); Sound.hush(false);
    this.fade(() => {
      Input.unlock();
      this.paused = false; this.state = "menu"; this.phase = 0;
      this.resetWorld();
      this.hud.show(false); this.hud.clearCaption();
      this.view = { scene: this.scene, camera: this.camera };
      this.hideArms = true; this.menuTime = 0;
      Sound.setMood("menu");
      this.screen("menu"); this.menuLabels();
    });
  },

  menuLabels() { $("menuLevel").textContent = this.level.name + (this.level.label ? ", " + this.level.label.toLowerCase() : ""); },

  /* A button on any screen was used. */
  go(where) {
    Sound.click();
    if (where === "load") return Main.load();
    if (where === "play" || where === "again") return this.begin();
    if (where === "restart") { Sound.hush(false); return this.begin(true); }
    if (where === "difficulty") { if (this.state === "results") this.menuQuiet(); this.screen("difficulty"); return Screens.showLevels(); }
    if (where === "controls") return this.screen("controls");
    if (where === "menu") { if (this.state === "menu") { this.screen("menu"); this.menuLabels(); return; } return this.menu(); }
    if (where === "quit") return this.menu();
    if (where === "resume") return this.resume();
  },
  menuQuiet() { this.state = "menu"; this.phase = 0; this.resetWorld(); this.view = { scene: this.scene, camera: this.camera }; this.hideArms = true; this.menuTime = 0; Sound.setMood("menu"); },

  pause() {
    if (!this.playing) return;
    this.paused = true; Sound.hush(true);
    Input.unlock();
    this.pauseNote(""); this.screen("pause");
  },
  resume() { Input.lock(() => this.unpause()); },
  unpause() {
    this.paused = false; Sound.hush(false);
    this.screen(null);
    if (this.onStart) { this.onStart(); this.onStart = null; }
  },
  pauseNote(text) { $("pauseNote").textContent = text; },

  /* A phase starts when the player can steer, so no Devil cell gets a head start. */
  startWithMouse(onStart) {
    this.paused = true; this.onStart = onStart;
    Input.lock(() => this.unpause());
  },
  /* The browser wants a click before it hands over the mouse. */
  needClick() {
    if (!this.state.startsWith("phase")) return;          // still in the opening. The phase asks again.
    this.paused = true; Sound.hush(true);
    this.screen("pause"); this.pauseNote("Click Resume to steer with the mouse.");
  },

  /* Keys that work outside of swimming. Returns true if the key was used. */
  key(e) {
    if (e.repeat && !this.playing) return false;
    const code = e.code;
    if (this.state === "disclaimer") { if (code !== "Tab" && !e.ctrlKey && !e.altKey && !e.metaKey) { this.go("load"); return true; } return false; }
    if (this.state === "story") { if (code === "Space" || code === "Enter" || code === "Escape") { this.story.skip(); return true; } return false; }
    if (this.paused && (code === "Escape" || code === "KeyP")) { this.resume(); return true; }
    if (this.state === "upgrade" && /^Digit[1-4]$/.test(code)) { Screens.pickUpgrade(Number(code.slice(5)) - 1); return true; }
    if (!this.playing) {
      if (code === "ArrowDown" || code === "ArrowUp") {
        const list = [...document.querySelectorAll(".screen:not([hidden]) button:not([aria-disabled=true])")];
        const i = list.indexOf(document.activeElement);
        list[(i + (code === "ArrowDown" ? 1 : -1) + list.length) % list.length]?.focus(); Sound.move();
        return true;
      }
      if (code === "Escape" && this.state === "menu") { this.go("menu"); return true; }
      return false;
    }
    if (e.repeat) return true;
    if (code === "KeyP" || code === "Escape") { this.pause(); return true; }
    if (code === "ShiftLeft" || code === "ShiftRight" || code === "Space") { this.player.dash(); this.hud.hintDone("dash"); return true; }
    const skill = { KeyQ: "slash", KeyE: "burst", KeyR: "halo" }[code];
    if (skill) { if (this.arsenal.use(skill)) this.hud.press(skill); this.hud.hintDone("skills"); return true; }
    return false;
  },

  steer(dx, dy) { if (this.playing) this.player.look(dx, dy); },

  /* ---------------- a run ---------------- */
  resetWorld() {
    this.devils.clear(); this.strands.clear(); this.fx.clear(); this.arsenal.reset(); this.player.reset();
    const a = this.artery;
    a.clot.grow = 0; a.blockage = 0; a.widen = 0; a.tear = 0; a.capStrength = 100; a.lean = 1; a.plaqueHeight = 5.4;
    this.story.hideTools();
    a.plaqueMesh.visible = a.capMesh.visible = true;
    this.cap = 100; this.blockage = this.blockageStart = 0; this.danger = 0; this.time = 0;
    this.heart.bpm = 66; this.heart.uneven = 0; this.heart.flow = 1; this.heart.stopped = false;
    Shared.uDim.value = 1; Shared.uFade.value = 0;
    this.hud.setUpgrade(null);
  },

  begin(skipOpening) {
    this.stats = this.newStats();
    Input.lock();                                         // now, because the player just clicked
    this.fade(() => {
      this.resetWorld();
      this.screen(null); this.hud.show(false);
      this.clock = CONFIG.clockStart;
      if (skipOpening) this.startPhase1();
      else { this.state = "story"; this.story.opening(() => this.fade(() => this.startPhase1(), 0.3)); }
    });
  },

  startPhase1() {
    this.view = { scene: this.scene, camera: this.camera };
    this.state = "phase1"; this.phase = 1; this.time = 0; this.hideArms = false;
    this.wave = 0; this.voice = 0;
    this.player.place(-9, this.artery.plaque.angle + Math.PI, 2.5);
    this.hud.setPhase(1); this.hud.show(true); this.screen(null);
    this.hud.hints([["move", ["W", "A", "S", "D"], "Swim"], ["shot", ["Left click"], "Shoot"], ["close", ["Right click"], "Close hit"], ["dash", ["Shift"], "Dash"], ["skills", ["Q", "E", "R"], "Skills"]]);
    Sound.setMood("phase1");
    this.startWithMouse(() => this.hud.banner("The Rupture", "Guard the plaque. Stop the Devil cells before they reach it."));
  },

  /* A Devil cell damages the fibrous cap. */
  biteCap(amount, devil, first) {
    if (this.arsenal.haloOn || this.state !== "phase1") return;
    this.cap = Math.max(0, this.cap - amount * this.level.bite);
    this.artery.capStrength = this.cap;
    const u = this.artery.capMesh.material.uniforms.uBite;
    u.value = Math.min(1, u.value + (first ? 0.6 : amount * 0.6));
    if (first) {
      Sound.bite(); this.hud.bump();
      this.fx.sparks(devil.pos, { count: devil.type === "borer" ? 40 : 14, speed: 9, size: 0.22, life: 0.9, color: [1, 0.7, 0.14] });
      this.fx.flash(devil.pos, 3.2, 1.3, 0.3, 7);
      if (devil.type === "borer") this.hud.pop("A Borer is drilling into the plaque");
    }
  },

  updatePhase1(dt) {
    const T = CONFIG.phase1Seconds, L = this.level, art = this.artery;
    this.clock = lerp(CONFIG.clockStart, CONFIG.clockPhase2, clamp(this.time / T, 0, 1));
    const next = CONFIG.waves[this.wave];
    if (next && this.time >= next.at) {
      this.wave++;
      const n = k => Math.max(1, Math.round(k * L.scale));
      if (next.rushers) for (let i = 0; i < n(next.rushers); i++) this.devils.spawn("rusher", art.startS, 13);
      if (next.borers) for (let i = 0; i < Math.max(1, Math.round(next.borers * L.scale)); i++) this.devils.spawn("borer", art.startS + 4, 10);
      if (next.back) for (let i = 0; i < n(next.back); i++) this.devils.spawn("rusher", art.backS, 8);
      Sound.wave();
      if (next.back) this.hud.pop("More are coming from the dark end");
    }
    this.speak(CONFIG.voices1);
    this.heart.bpm = lerp(74, 106, this.time / T) + (100 - this.cap) * 0.10;
    this.heart.uneven = lerp(0, 0.07, this.time / T);
    if (this.time >= T || this.cap <= 0) this.rupture();
  },

  rupture() {
    this.state = "story";
    Input.unlock();
    this.stats.capLeft = Math.round(this.cap);
    const row = CONFIG.carryOver.find(r => this.cap >= r.min);
    this.blockageStart = this.stats.start = row.blockage;
    this.upgradeCount = row.upgrades;
    this.hud.show(false); this.hud.clearCaption();
    this.story.rupture(() => this.fade(() => {
      this.state = "upgrade";
      this.view = { scene: this.scene, camera: this.camera };
      Screens.showUpgrades(this.upgradeCount, this.stats.capLeft, this.blockageStart);
      this.screen("upgrade");
    }, 0.3));
  },

  startPhase2(upgrade) {
    Input.lock();
    this.fade(() => {
      const art = this.artery;
      this.devils.clear(); this.strands.clear(); this.fx.clear();
      this.arsenal.reset(); this.arsenal.upgrade = upgrade; this.hud.setUpgrade(upgrade);
      this.player.reset();
      this.view = { scene: this.scene, camera: this.camera };
      this.state = "phase2"; this.phase = 2; this.time = 0; this.hideArms = false;
      this.blockage = this.blockageStart; art.blockage = this.blockage; art.clot.grow = 0; art.tear = 1;
      this.voice = 0; this.helpIndex = 0;
      this.timers = { weaver: 3, clumper: 1.5, hunter: 7 };
      this.player.place(-20, art.plaque.angle + Math.PI, 3);
      art.point(art.clot.s, 0, 0, V1); this.player.lookAt(V1);
      this.hud.setPhase(2); this.hud.show(true); this.screen(null);
      this.hud.hints([]);
      Sound.setMood("phase2");
      this.startWithMouse(() => this.hud.banner("The Blockage", "Cut the strands and clear the clot. Keep the blockage below 90%."));
    });
  },

  strandCut(s) {
    this.stats.strandsCut++;
    if (s.done) this.blockage = Math.max(this.blockageStart, this.blockage - CONFIG.strand.cutReward);
  },
  clumpJoined(d) {
    if (this.state !== "phase2") return;
    this.blockage += this.level.clump;
    this.artery.clotMesh.material.uniforms.uHurt.value = 1;
    this.hud.bump(); Sound.merge();
    this.fx.sparks(d.pos, { count: 16, speed: 5, size: 0.2, life: 0.8, color: [0.9, 0.1, 0.12] });
  },

  updatePhase2(dt) {
    const T = CONFIG.phase2Seconds, L = this.level, art = this.artery, k = this.time / T;
    this.clock = lerp(CONFIG.clockPhase2, CONFIG.clockEnd, clamp(k, 0, 1));
    art.clot.grow = smooth(0, 3.2, this.time);

    /* The clot grows on its own, and faster with every finished strand. */
    if (!this.arsenal.haloOn && this.time > 3) this.blockage += (L.growth + this.strands.finished * L.strandGrowth) * dt;
    art.blockage = this.blockage;

    const hurry = lerp(1.2, 0.68, k), t = this.timers;
    const spawn = (type, back = 0.25) => this.devils.spawn(type, Math.random() < back ? art.backS : art.startS + 14, 8);
    if ((t.weaver -= dt) <= 0) { t.weaver = L.weaverEvery * hurry * rand(0.85, 1.15); if (this.devils.count("weaver") < 4 + this.levelIndex) spawn("weaver"); }
    if ((t.clumper -= dt) <= 0) { t.clumper = L.clumperEvery * hurry * rand(0.8, 1.2); if (this.devils.count("clumper") < 9 + this.levelIndex * 3) spawn("clumper", 0.15); }
    if ((t.hunter -= dt) <= 0) {
      t.hunter = L.hunterEvery * hurry;
      if (this.devils.count("rusher") < L.hunters * 2 + 1) for (let i = 0; i < L.hunters; i++) spawn("rusher", 0.35);
      Sound.wave();
    }

    this.speak(CONFIG.voices2);
    const help = L.help[this.helpIndex];
    if (help && this.time >= help.at) { this.helpIndex++; this.outsideHelp(help.type); }

    this.heart.bpm = lerp(112, 128, k); this.heart.uneven = 0.16 + 0.10 * k;
    this.heart.flow = 1 - 0.75 * smooth(82, 95, this.blockage);
    this.danger = smooth(CONFIG.dangerAt - 0.01, CONFIG.loseAt, this.blockage) * 0.75 + (this.blockage >= CONFIG.dangerAt ? 0.25 : 0);

    if (this.blockage >= CONFIG.loseAt) return this.finish(false);
    if (this.time >= T) return this.finish(true);
  },

  outsideHelp(type) {
    const h = CONFIG.help[type];
    this.hud.caption(h.who, h.text, 5); Sound.mumble(h.text, 170);
    this.hud.pop(h.note); Sound.help();
    if (type === "aspirin") this.devils.slow.clumper = h.seconds;
    if (type === "thinner") this.devils.slow.weaver = h.seconds;
    if (type === "oxygen") { this.player.health = CONFIG.player.health; if (this.player.down > 0) this.player.revive(); for (const id in this.arsenal.wait) this.arsenal.wait[id] = 0; }
  },

  /* Lines from the family and the paramedics, heard through the chest. */
  speak(list) {
    const v = list[this.voice];
    if (!v || this.time < v.at) return;
    this.voice++;
    this.hud.caption(v.who, v.text, 4.6);
    Sound.mumble(v.text, /Grandchild/.test(v.who) ? 300 : /Zandrew$/.test(v.who) ? 130 : 190);
    if (/ambulance|Tell them/.test(v.text)) Sound.siren(7);
  },

  finish(won) {
    this.state = "story";
    Input.unlock();
    this.hud.show(false); this.hud.clearCaption();
    this.stats.final = Math.min(100, Math.round(this.blockage));
    this.won = won;
    let unlocked = false;
    if (won && this.level.id === "widowmaker" && !Save.get("leftMain", false)) { Save.set("leftMain", true); unlocked = true; }
    this.story[won ? "win" : "lose"](this.blockage, () => {
      this.state = "results";
      Screens.showResults(won, this.stats, this.level, unlocked);
      this.screen("results");
    });
  },

  /* ---------------- every frame ---------------- */
  update(dt) {
    Shared.uTime.value += dt;
    if (this.state === "story") { this.story.update(dt); return; }
    if (this.state === "menu" || this.state === "disclaimer" || this.state === "loading") {
      if (this.artery) this.menuView(dt);
      return;
    }
    if (this.state === "results" || this.state === "upgrade" || this.state === "leaving") { this.story.idle(dt); return; }
    if (!this.playing) return;

    this.time += dt;
    this.heart.update(dt);
    Input.update(dt);

    if (Input.left) { if (this.arsenal.wait.shot <= 0 && this.arsenal.use("shot")) this.hud.hintDone("shot"); }
    if (Input.right) { if (this.arsenal.wait.close <= 0 && this.arsenal.use("close")) { this.hud.press("close"); this.hud.hintDone("close"); } }
    if (Input.keys.KeyW || Input.keys.KeyA || Input.keys.KeyS || Input.keys.KeyD) this.hud.hintDone("move");

    this.player.sticky = this.phase === 2 && !!this.strands.touch(this.player.pos, V5.set(0.01, 0, 0).clone(), 1.0);
    this.player.update(dt);
    this.devils.update(dt);
    this.arsenal.update(dt);
    this.strands.update(dt);
    this.fx.update(dt);
    this.artery.update(dt, this.heart, this.camera);
    this.phase === 1 ? this.updatePhase1(dt) : this.updatePhase2(dt);

    /* Danger zone and knock-out look. */
    const out = this.player.alive ? 0 : 1;
    Shared.uFade.value = damp(Shared.uFade.value, Math.max(out * 0.9, this.danger * 0.75), 4, dt);
    Shared.uDim.value = damp(Shared.uDim.value, 1 - Math.max(out * 0.55, this.danger * 0.45), 4, dt);
    Sound.update(this.heart.surge, this.heart.flow, Math.max(this.danger, out * 0.6), true);
    if (this.playing) this.hud.update(dt);
  },

  /* The slow swim behind the main menu. */
  menuView(dt) {
    this.menuTime = (this.menuTime || 0) + dt;
    const t = this.menuTime, art = this.artery, p = art.plaque, cam = this.camera;
    this.heart.update(dt);
    art.point(p.s - 21 + Math.sin(t * 0.13) * 5, p.angle + Math.PI + Math.sin(t * 0.17) * 0.5, 4.6 + Math.sin(t * 0.21) * 1.2, cam.position);
    art.point(p.s + 6, p.angle + 0.15 * Math.sin(t * 0.11), 3.2, V1);
    cam.up.copy(UP); cam.lookAt(V1);
    /* Look a little to the left of the plaque, so it sits beside the title. */
    cam.rotateY(0.62 * clamp((innerWidth / innerHeight - 1) / 0.78, 0, 1));
    cam.updateMatrixWorld();
    Shared.uLamp.value.copy(cam.position).add(V2.set(1.5, 2.4, 0));
    this.player.moveArms(dt);
    this.fx.update(dt);
    this.arsenal.drawHalo();
    art.update(dt, this.heart, cam);
    Sound.update(this.heart.surge * 0.6, 1, 0, true);
    this.hud.tickCaption(dt);
  }
};
