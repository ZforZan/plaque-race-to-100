"use strict";
/* ------------------------------------------------------------------
   input.js
   Mouse and keyboard. While playing, the browser "locks" the mouse so
   it can turn forever. If a browser refuses, the game steers by where
   the mouse is on the screen instead.
------------------------------------------------------------------- */
const Input = {
  keys: {}, left: false, right: false,
  sensitivity: Save.get("sensitivity", 1),
  locked: false, noLock: false, mx: 0, my: 0,

  start(canvas) {
    this.canvas = canvas;
    const stop = e => e.preventDefault();
    addEventListener("contextmenu", stop);

    document.addEventListener("pointerlockchange", () => {
      this.locked = document.pointerLockElement === canvas;
      if (!this.locked && !this.noLock && Game.playing) Game.pause();
    });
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

  lock() {
    this.clear();
    if (this.locked || this.noLock) return;
    if (!this.canvas.requestPointerLock) { this.noLock = true; return; }
    try {
      const ask = this.canvas.requestPointerLock();
      if (ask && ask.catch) ask.catch(err => {
        /* Chrome makes you wait a second after Esc. Anything else means no lock here. */
        if (err && err.name === "NotSupportedError") this.noLock = true;
        else setTimeout(() => { if (Game.playing && !this.locked) this.tryAgain(); }, 1300);
      });
    } catch (e) { this.noLock = true; }
  },
  tryAgain() {
    try {
      const ask = this.canvas.requestPointerLock();
      if (ask && ask.catch) ask.catch(() => { this.noLock = true; });
    } catch (e) { this.noLock = true; }
  },
  unlock() { this.clear(); if (document.pointerLockElement) document.exitPointerLock(); },

  /* Steering without a lock: the farther from the middle, the faster the turn. */
  update(dt) {
    if (!Game.playing || this.locked || !this.noLock) return;
    const curve = v => Math.sign(v) * Math.max(0, Math.abs(v) - 0.12) ** 1.4;
    Game.steer(curve(this.mx) * 1300 * dt, curve(this.my) * 1000 * dt);
  }
};
