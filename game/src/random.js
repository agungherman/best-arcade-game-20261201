// LUMEN DRIFT — random.js
// A small seeded random number generator (mulberry32) so wave spawns,
// spore drops and power-up rolls are reproducible from a seed. The
// staged screenshots and the playtests run on seed 1; a live game seeds
// from the clock so every run plays a little differently.

(function () {
  "use strict";

  // mulberry32: a tiny, fast, well-behaved 32-bit seeded PRNG.
  function mulberry32(seed) {
    let a = seed >>> 0;
    return function next() {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // A seeded RNG object with the helpers the game needs.
  function makeRng(seed) {
    const next = mulberry32(seed);
    return {
      seed: seed >>> 0,
      next: next,
      // A float in [min, max).
      range: function (min, max) {
        return min + next() * (max - min);
      },
      // An integer in [min, max] inclusive.
      int: function (min, max) {
        return min + Math.floor(next() * (max - min + 1));
      },
      // True with the given probability (0..1).
      chance: function (p) {
        return next() < p;
      },
      // One element of an array, uniformly.
      pick: function (items) {
        return items[Math.floor(next() * items.length)];
      },
      // A random angle in radians.
      angle: function () {
        return next() * Math.PI * 2;
      },
    };
  }

  // The seed for a live game: the clock, folded into 32 bits.
  function liveSeed() {
    return (Date.now() ^ (Math.random() * 0xffffffff)) >>> 0;
  }

  window.LumenRng = { makeRng: makeRng, liveSeed: liveSeed };
})();
