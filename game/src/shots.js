// LUMEN DRIFT — shots.js
// Staged screenshot scenes for the maker's own screenshots. A URL like
//   ?shot=play&seed=1
// builds a deterministic scene from the seeded world, hides the overlay
// that does not belong to that scene, and sets window.__shotReady so a
// playtest driver knows when to take the shot.
//
// Scenes:
//   start — the title screen over a quiet, decorated arena.
//   play  — mid-wave combat: score, lives and wave all visible, bullets
//           flying, spores and a power-up on screen.
//   wave  — a later wave, denser, with the combo meter lit.
//   end   — game over with the final score, wave and kills shown.
// No query parameter means a plain live game: nothing staged.

(function () {
  "use strict";

  var CFG = window.LUMEN_CONFIG;

  function readShotParams() {
    var params = new URLSearchParams(window.location.search);
    var shot = params.get("shot");
    var seed = parseInt(params.get("seed") || String(CFG.shotSeed), 10);
    if (!Number.isFinite(seed)) seed = CFG.shotSeed;
    return { shot: shot, seed: seed };
  }

  // Apply one staged scene. Returns the scene name, or null for a live game.
  function applyShot(game) {
    var p = readShotParams();
    if (!p.shot) return null;
    var world = game.world;
    var startOverlay = document.getElementById("startOverlay");
    var endOverlay = document.getElementById("gameOverOverlay");

    if (p.shot === "start") {
      world.stageStart();
      startOverlay.classList.remove("hidden");
      endOverlay.classList.add("hidden");
    } else if (p.shot === "play") {
      world.stagePlay();
      startOverlay.classList.add("hidden");
      endOverlay.classList.add("hidden");
    } else if (p.shot === "wave") {
      world.stagePlay();
      world.wave = 5;
      world.score = 3420;
      world.combo = 6;
      world.comboTimer = 2.8;
      world.kills = 41;
      world.activePower = "rapid";
      world.powerTimer = 6;
      world.enemies.push({
        kind: "spitter", x: 620, y: 240, vx: 0, vy: 0,
        radius: 17, hp: 2, maxHp: 2, speed: 80, score: 150,
        color: "#ff9f2e", fireTimer: 1.0, wobble: 2, spin: 0,
      });
      world.bullets.push(
        { x: 700, y: 400, vx: 520, vy: -160, radius: 5, life: 1 },
        { x: 730, y: 420, vx: 540, vy: -120, radius: 5, life: 1 },
        { x: 670, y: 380, vx: 500, vy: -200, radius: 5, life: 1 },
      );
      startOverlay.classList.add("hidden");
      endOverlay.classList.add("hidden");
    } else if (p.shot === "end") {
      world.stageGameOver();
      startOverlay.classList.add("hidden");
      endOverlay.classList.remove("hidden");
    } else {
      return null;
    }

    // Let the HUD catch up to the staged world, then flag readiness.
    game.updateHud();
    game.updateGameOverPanel();
    window.__shotReady = true;
    return p.shot;
  }

  window.LumenShots = { applyShot: applyShot, readShotParams: readShotParams };
})();
