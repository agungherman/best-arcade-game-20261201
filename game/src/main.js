// LUMEN DRIFT — main.js
// Wires everything together: builds the world, input, audio and renderer,
// runs the frame loop, updates the DOM HUD (score on top, lives in the
// top-left corner, wave in the top-right), and owns the start / game-over
// overlays and the restart button. Also exposes window.__game so a
// playtest driver can inspect the live state.

(function () {
  "use strict";

  var CFG = window.LUMEN_CONFIG;
  var BEST_KEY = "lumen-drift-best-score";

  function readBestScore() {
    try {
      var raw = window.localStorage.getItem(BEST_KEY);
      var n = raw === null ? 0 : parseInt(raw, 10);
      return Number.isFinite(n) && n > 0 ? n : 0;
    } catch (e) {
      return 0;
    }
  }

  function saveBestScore(score) {
    try {
      window.localStorage.setItem(BEST_KEY, String(score));
    } catch (e) {
      // Storage unavailable (a hosted page, private mode): best score
      // simply lives for this session only.
    }
  }

  function boot() {
    var canvas = document.getElementById("gameCanvas");
    var params = window.LumenShots.readShotParams();
    var seed = params.shot ? params.seed : window.LumenRng.liveSeed();
    var world = window.LumenWorld.makeWorld(seed);
    var input = window.LumenInput.makeInput(canvas);
    var audio = window.LumenAudio.makeAudio();
    var renderer = window.LumenRender.makeRenderer(canvas);
    world.audio = audio;
    world.bestScore = readBestScore();

    var hudLives = document.getElementById("hudLives");
    var hudScoreValue = document.getElementById("hudScoreValue");
    var hudCombo = document.getElementById("hudCombo");
    var hudWave = document.getElementById("hudWave");
    var hudPower = document.getElementById("hudPower");
    var startOverlay = document.getElementById("startOverlay");
    var gameOverOverlay = document.getElementById("gameOverOverlay");
    var toast = document.getElementById("toast");
    var toastTimer = null;

    var state = { paused: false, gameOverShown: false };
    var lastTime = performance.now();

    function showToast(text, ms) {
      toast.textContent = text;
      toast.classList.remove("hidden");
      if (toastTimer) clearTimeout(toastTimer);
      toastTimer = setTimeout(function () {
        toast.classList.add("hidden");
      }, ms || 2200);
    }

    function livesText(lives) {
      var hearts = "";
      for (var i = 0; i < lives; i++) hearts += "♥";
      var lost = "";
      for (var j = 0; j < Math.max(0, CFG.playerLives - lives); j++) lost += "♡";
      return hearts + lost;
    }

    function updateHud() {
      hudScoreValue.textContent = String(world.score);
      hudLives.textContent = livesText(Math.max(0, world.lives)) + "  LIVES";
      hudLives.classList.toggle("low", world.lives === 1);
      hudWave.textContent = "WAVE " + world.wave;
      hudCombo.textContent = world.combo > 1 ? "COMBO ×" + world.combo : "";
      if (world.activePower) {
        var spec = CFG.powerups[world.activePower];
        hudPower.textContent = spec.label + "  " + Math.ceil(world.powerTimer) + "s";
        hudPower.classList.remove("hidden");
      } else {
        hudPower.classList.add("hidden");
      }
    }

    function updateGameOverPanel() {
      document.getElementById("finalScore").textContent = String(world.score);
      document.getElementById("finalWave").textContent = String(world.wave);
      document.getElementById("finalKills").textContent = String(world.kills);
      document.getElementById("finalCombo").textContent = "×" + world.bestCombo;
      document.getElementById("finalBest").textContent = String(
        Math.max(world.bestScore, world.score),
      );
    }

    function startGame() {
      audio.unlock();
      world.startGame();
      state.paused = false;
      state.gameOverShown = false;
      startOverlay.classList.add("hidden");
      gameOverOverlay.classList.add("hidden");
      updateHud();
    }

    function restartGame() {
      startGame();
      showToast("Wave 1 — drift!", 1600);
    }

    document.getElementById("startBtn").addEventListener("click", startGame);
    document.getElementById("restartBtn").addEventListener("click", restartGame);

    var game = {
      world: world,
      state: state,
      updateHud: updateHud,
      updateGameOverPanel: updateGameOverPanel,
      startGame: startGame,
      restartGame: restartGame,
      showToast: showToast,
    };
    window.__game = game;

    // A staged screenshot scene (?shot=...) takes over from here.
    var staged = window.LumenShots.applyShot(game);
    if (!staged) {
      world.stageStart();
      startOverlay.classList.remove("hidden");
      updateHud();
    }

    function frame(now) {
      var dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      // Pause with P, restart with R on the game-over screen, M to mute.
      if (input.pressed("KeyP") && world.status === "playing") {
        input.consume("KeyP");
        state.paused = !state.paused;
        showToast(state.paused ? "Paused — press P to resume" : "Drifting!", 1400);
      }
      if (input.pressed("KeyR") && world.status === "gameover") {
        input.consume("KeyR");
        restartGame();
      }
      if (input.pressed("KeyM")) {
        input.consume("KeyM");
        showToast(audio.toggleMute() ? "Sound off" : "Sound on", 1200);
      }
      // Clicking the canvas also unlocks audio on the first gesture.
      if (input.mouse.down) audio.unlock();

      if (!state.paused) {
        if (world.status === "playing") {
          world.update(dt, input);
          updateHud();
        } else if (world.status === "ready") {
          // The start screen idles: motes drift, the player hovers.
          world.time += dt;
          updateHud();
        }
        // First frame of game over: show the panel once, bank the best
        // score, and play the jingle once.
        if (world.status === "gameover" && !state.gameOverShown) {
          state.gameOverShown = true;
          if (world.score > world.bestScore) {
            world.bestScore = world.score;
            saveBestScore(world.score);
          }
          updateGameOverPanel();
          gameOverOverlay.classList.remove("hidden");
          audio.gameOver();
        }
      }

      renderer.render(world, world.time);
      requestAnimationFrame(frame);
    }

    requestAnimationFrame(frame);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
