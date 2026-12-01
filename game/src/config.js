// LUMEN DRIFT — config.js
// Every tuning number for the game lives here, in one place, so the
// feel can be adjusted without touching the simulation or the renderer.

(function () {
  "use strict";

  const CONFIG = {
    // Arena (matches the canvas size in index.html).
    width: 1280,
    height: 800,
    // The arena walls the player and enemies stay inside.
    wallMargin: 26,

    // The player ship ("Lumen").
    playerRadius: 16,
    playerAccel: 1500,
    playerMaxSpeed: 420,
    playerDrag: 0.90,
    playerFireCooldown: 0.16,
    playerBulletSpeed: 640,
    playerBulletRadius: 5,
    playerLives: 3,
    // Brief invulnerability after a hit, so one collision is one death.
    respawnShieldSeconds: 2.0,

    // Enemies. Each kind is a "thorn mote" with its own shape and habit.
    enemies: {
      // chaser: drifts toward the player, slow but relentless.
      chaser: { radius: 15, speed: 110, hp: 1, score: 100, color: "#ff5d73" },
      // spitter: keeps its distance and fires thorn shots at the player.
      spitter: { radius: 17, speed: 80, hp: 2, score: 150, color: "#ff9f2e" },
      // splitter: splits into two small fast shards when blasted.
      splitter: { radius: 22, speed: 70, hp: 2, score: 200, color: "#b46bff" },
      // shard: the fast fragment a splitter leaves behind.
      shard: { radius: 9, speed: 210, hp: 1, score: 50, color: "#d9a5ff" },
    },
    enemyShotSpeed: 240,
    enemyShotRadius: 6,

    // Waves: each wave spawns more motes, faster, with a short breather
    // between waves. Difficulty rises every wave and never plateaus.
    waveSpawnInterval: 0.9,
    waveBreakSeconds: 3.0,
    waveCountBase: 5,
    waveCountPerWave: 2,
    waveSpeedPerWave: 9,
    waveMaxSpeedBonus: 120,

    // Glowspores: the light the player harvests. A spore drifts, pulses,
    // and is worth points on pickup; chaining pickups raises the combo.
    sporeRadius: 9,
    sporeScore: 25,
    sporeLifetime: 9,

    // Combo: kills and pickups within the window keep the multiplier
    // climbing; letting it lapse drops back to x1. Close-range kills pay
    // a risk bonus on top of the multiplier.
    comboWindowSeconds: 3.0,
    comboMax: 8,
    riskDistance: 170,
    riskBonus: 50,

    // Power-ups, dropped by blasted motes. Each lasts a while, then fades.
    powerups: {
      spread: { duration: 12, label: "SPREAD SHOT" },
      rapid: { duration: 10, label: "RAPID FIRE" },
      shield: { duration: 8, label: "THORN SHIELD" },
      life: { duration: 0, label: "EXTRA LIFE" },
    },
    powerupDropChance: 0.12,
    powerupRadius: 14,

    // Particles and floating score text: pure juice, no gameplay effect.
    particleCount: 14,
    floatTextLifetime: 1.1,

    // Screenshots: the staged scenes shots.js can build deterministically.
    shotSeed: 1,
  };

  window.LUMEN_CONFIG = CONFIG;
})();
