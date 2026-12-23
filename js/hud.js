"use strict";
/* ------------------------------------------------------------------
   hud.js
   Everything drawn on top of the 3D picture with HTML and SVG:
   meters, clock, skill buttons, messages and subtitles.
------------------------------------------------------------------- */
const $ = id => document.getElementById(id);

class Hud {
  constructor(game) {
    this.game = game;
    this.skills = {};
    document.querySelectorAll("#skills .skill").forEach(el => { this.skills[el.dataset.id] = { el, num: el.querySelector("em"), last: "" }; });
    this.ecg = $("ecg").getContext("2d");
    this.trace = new Float32Array(200); this.glow = new Float32Array(200); this.head = 0; this.traceWait = 0;
    this.last = {};
    this.captionTime = 0; this.edgeTime = 0;
    this.turn = 0;
  }

  /* Only touch the page when a value really changed. */
  put(id, value) { if (this.last[id] !== value) { this.last[id] = value; $(id).textContent = value; } }
  mark(id, name, value) { const k = id + name; if (this.last[k] !== value) { this.last[k] = value; $(id).setAttribute(name, value); } }

  show(on) { $("hud").hidden = !on; }

  /* ---------------- messages ---------------- */
  restart(el, cls) { el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); }
  banner(title, text) { $("bannerTitle").textContent = title; $("bannerText").textContent = text; this.restart($("banner"), "on"); }
  pop(text) { $("pop").textContent = text; this.restart($("pop"), "on"); }
  edge(text) { $("edgeNote").textContent = text; $("edgeNote").classList.add("on"); this.edgeTime = 0.5; }
  caption(who, text, seconds = 4.2) {
    $("captionWho").textContent = who || ""; $("captionText").textContent = text;
    $("caption").classList.add("on"); this.captionTime = seconds;
  }
  clearCaption() { this.captionTime = 0; $("caption").classList.remove("on"); }
  hitMark(kill) { const c = $("cross"); c.classList.remove("kill"); this.restart(c, kill ? "kill" : "hit"); }
  bump() { this.restart($("meter"), "bump"); }
  ready(id) { this.restart(this.skills[id].el, "ready"); }
  press(id) { const el = this.skills[id].el; el.classList.add("press"); setTimeout(() => el.classList.remove("press"), 110); }

  hurt(angle) {
    const r = $("hurtRing");
    r.style.transform = `rotate(${angle}rad)`;
    r.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 700, easing: "ease-in" });
  }

  /* Small reminders of the keys. Each disappears once you have used it. */
  hints(list) {
    const box = $("hints");
    box.replaceChildren(...list.map(([id, keys, text]) => {
      const s = document.createElement("span"); s.dataset.id = id;
      for (const k of keys) { const e = document.createElement("kbd"); e.textContent = k; s.append(e); }
      s.append(text);
      return s;
    }));
  }
  hintDone(id) { const s = $("hints").querySelector(`[data-id="${id}"]`); if (s) s.classList.add("done"); }

  setPhase(phase) {
    $("lumenPhase1").style.display = phase === 1 ? "" : "none";
    $("lumenPhase2").style.display = phase === 2 ? "" : "none";
    this.put("meterName", phase === 1 ? "Cap Strength" : "Blockage");
    this.put("meterNote", phase === 1 ? "Keep the plaque closed" : "You lose at 90%");
  }

  setUpgrade(id) { for (const k in this.skills) this.skills[k].el.classList.toggle("better", k === id); }

  /* ---------------- every frame ---------------- */
  update(dt) {
    const g = this.game, p = g.player;

    /* The meter is a slice through the artery. */
    if (g.phase === 1) {
      this.put("meterNumber", String(Math.ceil(g.cap)));
      const k = g.cap / 100;
      this.mark("capLine", "stroke-width", (0.6 + 5 * k).toFixed(2));
      this.mark("capLine", "stroke", k > 0.5 ? "#ffe9d2" : k > 0.25 ? "#ffb08a" : "#ff5a48");
      this.mark("capLine", "stroke-dasharray", k > 0.75 ? "none" : `${(4 + 20 * k).toFixed(1)} ${(5 - 4 * k).toFixed(1)}`);
      $("meter").classList.toggle("low", g.cap < 25);
    } else {
      const shown = g.blockage * g.artery.clot.grow;
      this.put("meterNumber", String(Math.floor(shown)));
      const r = 43 * (1 - shown / 100), off = Math.min(9, r * 0.3) * g.artery.clot.grow;
      this.mark("opening", "r", r.toFixed(2)); this.mark("opening", "cx", (50 + off * 0.7).toFixed(2)); this.mark("opening", "cy", (50 + off * 0.7).toFixed(2));
      this.mark("loseLine", "cx", (50 + off * 0.7).toFixed(2)); this.mark("loseLine", "cy", (50 + off * 0.7).toFixed(2));
      this.mark("opening", "stroke", shown > 80 ? "#ff5a48" : shown > 65 ? "#ff9b54" : "#ffd27a");
      $("meter").classList.toggle("low", shown >= 75);
    }

    this.put("clockTime", clockText(g.clock));
    this.put("clockNote", g.phase === 2 ? "Hold on until 11:59 PM" : "He turns 100 at midnight");

    /* Health */
    const h = Math.max(0, Math.round(p.health));
    this.put("healthNumber", String(h));
    if (this.last.arc !== h) {
      this.last.arc = h;
      this.mark("healthArc", "stroke-dasharray", `${h} 100`);
      this.mark("healthArc", "stroke", h > 35 ? "#ffc65a" : "#ff4a3a");
    }
    $("surgeNote").classList.toggle("on", g.heart.surge > 0.25);
    this.drawTrace(dt);

    /* Skill buttons */
    for (const id in this.skills) {
      const s = this.skills[id], wait = g.arsenal.wait[id], full = g.arsenal.full(id);
      if (id === "shot" || id === "close") continue;
      const text = wait > 0 ? String(Math.ceil(wait)) : "";
      if (s.last !== text) { s.last = text; s.num.textContent = text; s.el.classList.toggle("cooling", wait > 0); }
      const turn = wait > 0 ? (wait / full).toFixed(3) : "0";
      if (s.turn !== turn) { s.turn = turn; s.el.style.setProperty("--wait", turn); }
    }

    /* Point to the plaque when it is being bitten behind your back. */
    const arrow = $("plaqueArrow");
    let show = 0;
    if (g.phase === 1 && p.alive) {
      const biter = g.devils.list.find(d => d.state === "bite" && d.type === "borer") || g.devils.list.find(d => d.state === "bite");
      if (biter) show = this.point(arrow, biter.pos);
    } else if (g.phase === 2 && p.alive) {
      const weaver = g.devils.list.find(d => d.state === "spin");
      if (weaver) show = this.point(arrow, weaver.pos);
    }
    if (this.last.arrow !== show) { this.last.arrow = show; arrow.style.opacity = show; }

    const danger = g.danger > 0 ? (0.4 + 0.6 * g.heart.surge).toFixed(1) : "0";
    if (this.last.danger !== danger) { this.last.danger = danger; $("hud").style.setProperty("--danger", danger); }
    if (this.last.alive !== p.alive) { this.last.alive = p.alive; $("knocked").classList.toggle("on", !p.alive); }
    if (!p.alive) this.put("knockedTime", String(Math.ceil(p.down)));

    if (this.edgeTime > 0) { this.edgeTime -= dt; if (this.edgeTime <= 0) $("edgeNote").classList.remove("on"); }
    this.tickCaption(dt);
  }

  tickCaption(dt) {
    if (this.captionTime > 0) { this.captionTime -= dt; if (this.captionTime <= 0) $("caption").classList.remove("on"); }
  }

  /* Turn an arrow around the crosshair towards something off screen. */
  point(el, pos) {
    const p = this.game.player;
    V1.subVectors(pos, p.pos);
    const x = V1.dot(p.right), y = V1.dot(p.upward), z = V1.dot(p.forward), side = Math.hypot(x, y);
    if (z > 0 && side / z < 0.75) return 0;
    const a = Math.atan2(x, y), r = Math.min(innerHeight * 0.30, 260);
    el.style.transform = `translate(${Math.sin(a) * r / 16}rem, ${-Math.cos(a) * r / 16}rem) rotate(${a}rad)`;
    return 0.95;
  }

  /* The heart monitor line. The gold part is the surge. */
  drawTrace(dt) {
    this.traceWait += dt;
    const heart = this.game.heart;
    while (this.traceWait > 1 / 90) {
      this.traceWait -= 1 / 90;
      const t = heart.position, bell = (c, w) => Math.exp(-(((t - c) / w) ** 2));
      const v = heart.stopped ? 0 : 0.16 * bell(0.90, 0.030) - 0.14 * bell(0.004, 0.009) + bell(0.028, 0.013) - 0.28 * bell(0.056, 0.012) + 0.26 * bell(0.30, 0.050);
      this.trace[this.head] = v; this.glow[this.head] = heart.surge;
      this.head = (this.head + 1) % this.trace.length;
    }
    const c = this.ecg, n = this.trace.length, W = 400, H = 92;
    c.clearRect(0, 0, W, H);
    c.lineWidth = 4.5; c.lineJoin = "round"; c.lineCap = "round";
    for (const gold of [false, true]) {
      c.beginPath(); c.strokeStyle = gold ? "#ffc65a" : "#e9705a";
      let pen = false;
      for (let i = 0; i < n; i++) {
        const k = (this.head + i) % n, on = this.glow[k] > 0.25;
        const x = 4 + i / (n - 1) * (W - 8), y = H * 0.68 - this.trace[k] * H * 0.58;
        if (on === gold || !gold) { pen ? c.lineTo(x, y) : c.moveTo(x, y); pen = true; } else pen = false;
      }
      c.stroke();
    }
  }
}
