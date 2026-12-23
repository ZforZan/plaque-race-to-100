"use strict";
/* ------------------------------------------------------------------
   main.js
   Starts everything: the renderer, the loading screen, the menus and
   the loop that runs on every frame.
------------------------------------------------------------------- */

/* ratio: how many pixels to draw for each pixel of the page, at most and at least.
   smooth: soften jagged edges. It looks good but costs a lot on small graphics chips. */
const QUALITY = {
  low:    { label: "Low",    texture: 512,  sharp: 2, cells: 100, round: 20, dust: 220, sparks: 420, plaque: 52, clotAlong: 56, clotAround: 80,  ratio: 0.8, least: 0.5,  smooth: false },
  medium: { label: "Medium", texture: 1024, sharp: 4, cells: 150, round: 28, dust: 320, sparks: 600, plaque: 66, clotAlong: 72, clotAround: 100, ratio: 1.5, least: 0.65, smooth: false },
  high:   { label: "High",   texture: 1024, sharp: 8, cells: 180, round: 34, dust: 420, sparks: 800, plaque: 76, clotAlong: 84, clotAround: 116, ratio: 2,   least: 0.8,  smooth: true }
};

/* ---------------- screens made from data ---------------- */
const Screens = {
  /* A map of the heart arteries. Each level marks where the blockage is. */
  drawMap(index) {
    const vessels = [
      ["M150 24C152 44 150 58 146 74", 15, "trunk"],
      ["M146 74C132 112 128 158 134 206 138 246 150 288 168 326", 11, "lad"],
      ["M146 74C178 78 214 92 236 124 254 152 258 190 250 232", 10, "side"],
      ["M132 160C112 176 98 198 90 228", 6, "branch"], ["M134 212C152 222 166 240 174 262", 5, "d2"],
      ["M212 98C216 128 212 160 200 190", 6, "om"],
      ["M124 26C92 40 60 74 52 122 46 172 62 226 98 268", 11, "right"], ["M54 150C76 158 88 170 96 188", 5, "rb"]
    ];
    const blocks = [
      { x: 104, y: 187, r: 8, part: 0.55 },          // a small side branch
      { x: 243, y: 140, r: 11, part: 0.7 },          // partly blocked
      { x: 136, y: 104, r: 14, part: 1 },            // start of the LAD
      { x: 150, y: 52, r: 18, part: 1 }              // the trunk
    ][index];
    const ns = d => d.map(([p, w, id]) => `<path d="${p}" stroke-width="${w}" data-v="${id}"/>`).join("");
    $("heartMap").innerHTML = `
      <path d="M160 48C206 20 292 44 298 128 304 214 236 300 172 346 104 312 24 236 24 140 24 60 104 22 160 48z" fill="#4a0d12" stroke="#a53a30" stroke-width="4"/>
      <g fill="none" stroke="#200407" stroke-linecap="round" transform="translate(3 4)">${ns(vessels)}</g>
      <g fill="none" stroke="#e8503f" stroke-linecap="round">${ns(vessels)}</g>
      <circle cx="${blocks.x}" cy="${blocks.y}" r="${blocks.r + 9}" fill="none" stroke="#ffc65a" stroke-width="3.5"/>
      <circle cx="${blocks.x}" cy="${blocks.y}" r="${blocks.r * 0.86}" fill="#2a0307"/>
      <path d="M${blocks.x - blocks.r * 0.62} ${blocks.y}a${blocks.r * 0.62} ${blocks.r * 0.62} 0 1 1 ${blocks.r * 1.24} 0${blocks.part < 1 ? `A${blocks.r} ${blocks.r * 0.35} 0 0 0 ${blocks.x - blocks.r * 0.62} ${blocks.y}` : `a${blocks.r * 0.62} ${blocks.r * 0.62} 0 1 1 ${-blocks.r * 1.24} 0`}z" fill="#f0b429"/>`;
    const d = DIFFICULTIES[index];
    $("levelName").textContent = d.name; $("levelFact").textContent = d.fact; $("levelPlay").textContent = d.play;
  },

  showLevels() {
    const open = Save.get("leftMain", false);
    $("levels").replaceChildren(...DIFFICULTIES.map((d, i) => {
      const b = document.createElement("button"), locked = d.locked && !open;
      b.className = "level"; b.setAttribute("role", "radio");
      b.setAttribute("aria-checked", String(i === Game.levelIndex)); b.setAttribute("aria-disabled", String(!!locked));
      const lv = document.createElement("span"); lv.textContent = d.level;
      const nm = document.createElement("b"); nm.textContent = d.name;
      const extra = locked ? "Beat Widowmaker to unlock" : d.label;
      if (extra) { const s = document.createElement("small"); s.textContent = extra; nm.append(s); }
      b.append(lv, nm);
      b.onmouseenter = b.onfocus = () => this.drawMap(i);
      b.onclick = () => {
        if (locked) { Sound.notReady(); return; }
        Game.levelIndex = i; Save.set("level", i); Sound.click(); this.showLevels();
      };
      return b;
    }));
    this.drawMap(Game.levelIndex);
  },

  showUpgrades(count, cap, start) {
    $("upgradeLead").textContent = `Cap Strength was ${cap}% when the plaque tore, so the artery starts ${start}% blocked.` +
      (count >= 4 ? " You guarded it well and can choose from every skill." : count === 3 ? " You can choose from three skills." : " You can choose from two skills.");
    this.offers = CONFIG.upgrades.slice(0, count);
    $("upgrades").replaceChildren(...this.offers.map((u, i) => {
      const b = document.createElement("button"); b.className = "upgrade";
      const icon = document.querySelector(`#skills .skill[data-id="${u.id}"]`).cloneNode(true);
      icon.className = "skill"; icon.removeAttribute("data-id"); icon.style.removeProperty("--wait"); icon.querySelector("em")?.remove();
      const name = document.createElement("b"); name.textContent = u.name;
      const text = document.createElement("span"); text.textContent = u.text;
      b.append(icon, name, text); b.onclick = () => this.pickUpgrade(i);
      return b;
    }));
  },
  pickUpgrade(i) {
    if (Game.state !== "upgrade" || !this.offers[i]) return;
    Game.state = "leaving"; Sound.halo();
    Game.startPhase2(this.offers[i].id);
  },

  showResults(won, s, level, unlocked) {
    $("resultTitle").textContent = won ? "Zandrew turned 100" : "Zandrew died at 11:59 PM";
    const text = !won ? "The blockage reached 90%. He was one minute from his birthday."
      : s.final < 60 ? "He blew out every candle himself." : s.final < 80 ? "He is weak, but his family is with him." : "It was very close. One candle was enough.";
    $("resultText").textContent = text + (unlocked ? " You unlocked the hardest level, Left Main." : "");
    const rows = [["Final blockage", s.final + "%"], ["Cap Strength saved", s.capLeft + "%"], ["Difficulty", level.name],
                  ["Devil cells destroyed", s.kills], ["Strands cut", s.strandsCut], ["Times knocked out", s.knockouts]];
    $("stats").replaceChildren(...rows.map(([k, v]) => {
      const d = document.createElement("div"), a = document.createElement("dt"), b = document.createElement("dd");
      a.textContent = k; b.textContent = v; d.append(a, b); return d;
    }));
  },

  /* Sound, mouse speed and graphics. Shown in two places. */
  settings() {
    document.querySelectorAll(".settings").forEach(box => {
      const slider = (name, min, max, value, change) => {
        const l = document.createElement("label"), i = document.createElement("input");
        i.type = "range"; i.min = min; i.max = max; i.step = 0.05; i.value = value; i.oninput = () => change(Number(i.value));
        l.append(name, i); return l;
      };
      const row = document.createElement("div"); row.append("Graphics");
      const choice = document.createElement("div"); choice.className = "choice";
      for (const q in QUALITY) {
        const b = document.createElement("button"); b.textContent = QUALITY[q].label; b.setAttribute("aria-pressed", String(Main.qualityName === q));
        b.onclick = () => { if (Main.qualityName === q) return; Save.set("quality", q); location.reload(); };
        choice.append(b);
      }
      const note = document.createElement("p"); note.className = "speed"; note.textContent = "Changing the graphics reloads the game.";
      row.append(choice, note);
      box.replaceChildren(slider("Sound volume", 0, 1, Sound.volume, v => Sound.setVolume(v)),
        slider("Mouse speed", 0.2, 3, Input.sensitivity, v => { Input.sensitivity = v; Save.set("sensitivity", v); }), row);
    });
  }
};

/* ---------------- start and loop ---------------- */
const Main = {
  last: 0, ratio: 1, manual: /[?&]manual\b/.test(location.search),
  fps: 0, frames: 0, seconds: 0, slow: 0, fast: 0, limit: Infinity,
  place: "artery", other: null, turn: false, lastScene: null,

  start() {
    this.qualityName = Save.get("quality", "medium");
    if (!QUALITY[this.qualityName]) this.qualityName = "medium";
    this.quality = QUALITY[this.qualityName];
    const canvas = $("view");
    try {
      if (!canvas.getContext("webgl2", { antialias: this.quality.smooth, powerPreference: "high-performance", alpha: false })) throw new Error("no webgl2");
      this.renderer = new THREE.WebGLRenderer({ canvas, context: canvas.getContext("webgl2"), antialias: this.quality.smooth, alpha: false });
    } catch (e) { Game.state = "error"; Game.screen("error"); $("shade").style.opacity = 0; return; }
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    this.renderer.setClearColor(0x050001);
    this.renderer.debug.checkShaderErrors = /[?&]robot\b/.test(location.search);   // checking is slow, so only do it in tests
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.shadowMap.autoUpdate = false;          // see draw()
    canvas.addEventListener("webglcontextlost", e => { e.preventDefault(); Game.pause(); });
    canvas.addEventListener("webglcontextrestored", () => location.reload());
    this.ratio = this.most;
    this.resize(); addEventListener("resize", () => this.resize());
    Input.start(canvas);
    Screens.settings();
    document.addEventListener("click", e => {
      const b = e.target.closest("[data-go]");
      if (b) { Game.go(b.dataset.go); return; }
      if (Game.state === "disclaimer") Game.go("load");
      else if (Game.state === "story") Game.story.skip();
      else if (Game.playing && !Input.locked) Input.lock();
    });
    document.querySelectorAll("nav button").forEach(b => b.addEventListener("mouseenter", () => Sound.move()));
    $("shade").style.opacity = 0;
  },

  get most() { return Math.min(devicePixelRatio || 1, this.quality.ratio); },

  resize() {
    this.renderer.setPixelRatio(this.ratio);
    this.renderer.setSize(innerWidth, innerHeight, false);
    Shared.uScale.value = innerHeight * this.ratio / (2 * Math.tan(78 * Math.PI / 360));
    if (Game.camera) { Game.camera.aspect = innerWidth / innerHeight; Game.camera.updateProjectionMatrix(); }
    if (Game.story && Game.story.resize) Game.story.resize();
  },

  /* Loading. The shaders compile side by side in the background while this
     code builds the shapes, so the slow part of starting is shared out. */
  async load() {
    if (Game.state !== "disclaimer") return;
    Game.state = "loading"; Sound.start(); Game.screen("loading");
    const R = this.renderer, q = this.quality, compiling = [];
    let part = 0, colors;
    const bar = more => { part += more; $("tubeFill").style.width = Math.min(100, part) + "%"; };
    const jobs = [
      ["Mixing the colors",       () => { colors = Textures.prepare(R, q.texture, q.sharp); }],
      ["Building the artery",     () => { Game.build(R, q); compiling.push(R.compileAsync(Game.scene, Game.camera)); }],
      ["Setting up the birthday", () => Game.story.build(0)],
      ["Setting up the hospital", () => { Game.story.build(1); compiling.push(...Game.story.compile(R)); }],
      ["Painting the artery",     () => colors.then(() => Textures.paint())],
      ["Starting the heart",      () => Promise.all(compiling.map(c => c.then(() => bar(30 / compiling.length))))],
      ["Almost there",            () => { this.warmUp(); this.measure(); }]
    ];
    try {
      for (const [text, job] of jobs) {
        $("loadingText").textContent = text; bar(10);
        await new Promise(done => setTimeout(done, 30));
        await job();
      }
    } catch (e) {
      console.error(e); Game.state = "error";
      $("errorText").textContent = "The game could not start: " + e.message; Game.screen("error"); return;
    }
    Game.state = "ready";
    Game.menu();
  },

  /* Draw every scene once into a single pixel, so nothing stutters the first time. */
  warmUp() {
    const R = this.renderer, undo = [], story = Game.story;
    const set = (o, key, value) => { const was = o[key]; if (was !== value) { o[key] = value; undo.push(() => { o[key] = was; }); } };
    Game.scene.traverse(o => { set(o, "visible", true); if (o.isInstancedMesh) set(o, "count", Math.max(1, o.count)); });
    for (const name in story.sets) story.sets[name].scene.traverse(o => set(o, "frustumCulled", false));
    R.setScissor(0, 0, 1, 1); R.setScissorTest(true);
    R.render(Game.scene, Game.camera);
    for (const name in story.sets) { R.shadowMap.needsUpdate = true; R.render(story.sets[name].scene, story.camera); }
    R.setScissorTest(false);
    undo.reverse().forEach(f => f());
  },

  /* How sharp can the picture be? Draw the menu a few times and time it. */
  measure() {
    const R = this.renderer, gl = R.getContext(), dot = new Uint8Array(4);
    const draw = () => { R.render(Game.scene, Game.camera); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, dot); };
    this.resize(); Game.menuView(1 / 60); draw();
    const from = performance.now(); let n = 0;
    while (n < 8 && performance.now() - from < 150) { draw(); n++; }
    const cost = (performance.now() - from) / n, wanted = 10;      // milliseconds. The rest of a frame is for everything else.
    if (cost > wanted) this.ratio = clamp(this.most * Math.sqrt(wanted / cost), this.quality.least, this.most);
    this.resize();
  },

  frame(now) {
    if (!this.manual) requestAnimationFrame(t => this.frame(t));
    const real = (now - this.last) / 1000 || 0.016;
    this.last = now;
    this.step(Math.min(0.05, real));
    this.remember();
    if (real < 0.5) this.count(real);
    this.draw();
  },

  /* The artery and the rooms do not cost the same to draw, so each keeps its own sharpness. */
  remember() {
    if (!Game.view) return;
    const place = Game.view.scene === Game.scene ? "artery" : "rooms";
    if (place === this.place) return;
    const now = { ratio: this.ratio, limit: this.limit }, then = this.other || now;
    this.other = now; this.place = place;
    this.limit = then.limit; this.slow = this.fast = this.frames = this.seconds = 0;
    if (then.ratio !== this.ratio) { this.ratio = then.ratio; this.resize(); }
  },

  /* Count the frames, once a second. */
  count(dt) {
    this.frames++; this.seconds += dt;
    if (this.seconds < 1) return;
    this.fps = this.frames / this.seconds; this.frames = this.seconds = 0;
    if (Game.view && !Game.paused && Game.state !== "loading") this.adapt();
    const c = this.renderer.domElement;
    if (!$("screens").querySelector(".settings").closest(".screen").hidden || Game.paused)
      document.querySelectorAll(".speed").forEach(p => { p.textContent = `Now ${Math.round(this.fps)} frames per second at ${c.width} x ${c.height}. Changing the graphics reloads the game.`; });
  },

  /* If the computer cannot keep up, draw fewer pixels. If there is room, draw more,
     but not as many as the last time that was too slow. */
  adapt() {
    if (this.fps < 48) {
      this.fast = 0;
      if (++this.slow < 2 || this.ratio <= this.quality.least) return;
      this.slow = 0; this.limit = this.ratio * 0.97;
      this.ratio = Math.max(this.quality.least, this.ratio * 0.88); this.resize();
    } else {
      this.slow = 0;
      if (this.fps < 57 || ++this.fast < 5) return;
      this.fast = 0; this.limit *= 1.05;                 // the busy moment may be over by now
      const next = Math.min(this.most, this.limit, this.ratio * 1.06);
      if (next > this.ratio + 0.004) { this.ratio = next; this.resize(); }
    }
  },

  step(dt) { if (Game.view && !Game.paused) Game.update(dt); },
  draw() {
    if (!Game.view || Game.state === "loading") return;
    const { scene, camera } = Game.view;
    /* Only the rooms have shadows. Drawing them for every second picture is enough. */
    this.turn = !this.turn;
    this.renderer.shadowMap.needsUpdate = this.turn || this.manual || scene !== this.lastScene;
    this.lastScene = scene;
    this.renderer.render(scene, camera);
  }
};

Main.start();
if (!Main.manual && Main.renderer) requestAnimationFrame(t => { Main.last = t; Main.frame(t); });

/* index.html?robot lets a robot play, to test the game. See tests/robot.js. */
if (/[?&]robot\b/.test(location.search)) {
  const script = document.createElement("script");
  script.src = "tests/robot.js";
  document.body.append(script);
}
