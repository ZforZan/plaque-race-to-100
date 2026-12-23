"use strict";
/* ------------------------------------------------------------------
   input.js
   Mouse and keyboard. While playing, the browser "locks" the mouse so
   it can turn forever. Browsers only allow that soon after a click or a
   key press, so the game asks when Play is pressed and keeps the mouse
   through the opening. If a browser never allows it, the game steers by
   where the mouse is on the screen instead.
------------------------------------------------------------------- */
const Input = {
  keys: {}, left: false, right: false,
  sensitivity: Save.get("sensitivity", 1),
  locked: false,       // the browser gave the mouse to the game
  noLock: false,       // it will not, so steer without it
  wanted: false,       // the game wants the mouse right now
  mx: 0, my: 0, touched: -1e9, asked: -1e9,

  start(canvas) {
    this.canvas = canvas;
    const stop = e => e.preventDefault();
    addEventListener("contextmenu", stop);

    const touch = e => { if (e.code !== "Escape") this.touched = performance.now(); };
    addEventListener("mousedown", touch, true);
    addEventListener("keydown", touch, true);

    document.addEventListener("pointerlockchange", () => {
      this.locked = document.pointerLockElement === canvas;
      if (this.locked && !this.wanted) document.exitPointerLock();      // the answer came too late
      else if (this.locked) { this.noLock = false; this.ready(); }
      else if (Game.playing) Game.pause();                              // the player pressed Esc
      else if (Game.state === "story" && this.wanted && document.hasFocus()) Game.story.skip();
    });
    document.addEventListener("pointerlockerror", () => { if (!this.promises) this.refused(); });
    addEventListener("mousemove", e => {
      if (this.locked) {
        /* Some browsers send one huge jump now and then. Ignore it. */
        if (Math.abs(e.movementX) < 350 && Math.abs(e.movementY) < 350) Game.steer(e.movementX, e.movementY);
      } else { this.mx = e.clientX / innerWidth * 2 - 1; this.my = e.clientY / innerHeight * 2 - 1; }
    });
    addEventListener("mousedown", e => {
      if (!Game.playing) return;
      if (e.button === 0) this.left = true;
      if (e.button === 2) this.right = true;
      if (e.button === 1) e.preventDefault();
    });
    addEventListener("mouseup", e => { if (e.button === 0) this.left = false; if (e.button === 2) this.right = false; });

    addEventListener("keydown", e => {
      if (Game.key(e)) { e.preventDefault(); }
      if (Game.playing) {
        if (!/^F\d+$/.test(e.code) && !e.ctrlKey && !e.metaKey && !e.altKey) e.preventDefault();
        this.keys[e.code] = true;
      }
    });
    addEventListener("keyup", e => { this.keys[e.code] = false; });
    addEventListener("blur", () => { this.clear(); if (Game.playing) Game.pause(); });
    document.addEventListener("visibilitychange", () => { if (document.hidden && Game.playing) Game.pause(); });
  },

  clear() { this.keys = {}; this.left = this.right = false; },

  /* Ask for the mouse. "then" runs once the player can steer. */
  lock(then = () => {}) {
    this.clear();
    this.wanted = true; this.then = then; this.tries = 0;
    if (this.locked || this.noLock) this.ready(); else this.ask();
  },
  ask() {
    this.asked = performance.now();
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.refused(), 1500);                // in case no answer comes
    try {
      const answer = this.canvas.requestPointerLock();
      this.promises = !!(answer && answer.catch);                       // older browsers send an event instead
      if (this.promises) answer.catch(() => this.refused());
    } catch (e) { this.refused(); }
  },
  ready() {
    clearTimeout(this.timer);
    const then = this.then; this.then = null;
    if (then) then();
  },
  refused() {
    clearTimeout(this.timer);
    if (this.locked || !this.then) return;
    const active = navigator.userActivation;
    const justClicked = active ? active.isActive : performance.now() - this.touched < 4500;
    if (!justClicked) { this.then = null; Game.needClick(); }
    else if (this.tries++ === 0) {
      /* Chrome makes you wait a second after Esc. */
      Game.pauseNote("One moment. The browser is handing over the mouse.");
      this.timer = setTimeout(() => this.ask(), 1300);
    }
    else { this.noLock = true; this.ready(); }
  },
  /* While steering without the mouse, a click is a good time to ask again. */
  again() { if (!this.locked && performance.now() - this.asked > 3000) { this.wanted = true; this.then = null; this.ask(); } },

  unlock() {
    this.clear();
    this.wanted = false; this.then = null; clearTimeout(this.timer);
    if (document.pointerLockElement) document.exitPointerLock();
  },

  /* Steering without a lock: the farther from the middle, the faster the turn. */
  update(dt) {
    if (!Game.playing || this.locked || !this.noLock) return;
    const curve = v => Math.sign(v) * Math.max(0, Math.abs(v) - 0.12) ** 1.4;
    Game.steer(curve(this.mx) * 1300 * dt, curve(this.my) * 1000 * dt);
  }
};
