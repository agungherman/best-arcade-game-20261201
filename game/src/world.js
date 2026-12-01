// LUMEN DRIFT — world.js
// The whole simulation: the player ship, thorn motes, bullets, glowspores,
// power-ups, particles, waves, scoring and the combo. No drawing here
// (render.js owns that) and no DOM here (main.js owns that) — this file
// only moves numbers around and decides what happened.

(function () {
  "use strict";

  var CFG = window.LUMEN_CONFIG;

  function clamp(value, min, max) {
    return value < min ? min : value > max ? max : value;
  }

  function dist2(ax, ay, bx, by) {
    var dx = ax - bx;
    var dy = ay - by;
    return dx * dx + dy * dy;
  }

  function makeWorld(seed) {
    var rng = window.LumenRng.makeRng(seed);
    var world = {
      seed: seed,
      status: "ready", // ready | playing | wavebreak | gameover
      time: 0,
      score: 0,
      bestScore: 0,
      lives: CFG.playerLives,
      wave: 1,
      kills: 0,
      bestCombo: 1,
      combo: 1,
      comboTimer: 0,
      waveState: "intro",
      waveTimer: 0,
      spawnQueue: 0,
      spawnTimer: 0,
      player: null,
      enemies: [],
      bullets: [],
      enemyShots: [],
      spores: [],
      powerups: [],
      particles: [],
      floatTexts: [],
      activePower: null,
      powerTimer: 0,
      shake: 0,
    };

    function resetPlayer() {
      world.player = {
        x: CFG.width / 2,
        y: CFG.height / 2,
        vx: 0,
        vy: 0,
        angle: -Math.PI / 2,
        radius: CFG.playerRadius,
        fireTimer: 0,
        shieldTimer: CFG.respawnShieldSeconds,
        alive: true,
      };
    }

    function startGame() {
      world.status = "playing";
      world.time = 0;
      world.score = 0;
      world.lives = CFG.playerLives;
      world.wave = 1;
      world.kills = 0;
      world.bestCombo = 1;
      world.combo = 1;
      world.comboTimer = 0;
      world.enemies = [];
      world.bullets = [];
      world.enemyShots = [];
      world.spores = [];
      world.powerups = [];
      world.particles = [];
      world.floatTexts = [];
      world.activePower = null;
      world.powerTimer = 0;
      world.shake = 0;
      resetPlayer();
      beginWave(1);
    }

    // Build the spawn list for a wave: more motes and faster motes every
    // wave, with spitters and splitters joining from wave 2 on.
    function beginWave(n) {
      world.wave = n;
      world.waveState = "spawning";
      var count = CFG.waveCountBase + (n - 1) * CFG.waveCountPerWave;
      world.spawnQueue = count;
      world.spawnTimer = 0;
      world.waveTimer = 0;
    }

    function spawnEnemy() {
      var kinds = ["chaser", "chaser", "chaser"];
      if (world.wave >= 2) kinds.push("spitter", "splitter");
      if (world.wave >= 4) kinds.push("spitter", "splitter");
      var kind = rng.pick(kinds);
      var spec = CFG.enemies[kind];
      var speedBonus = Math.min(
        CFG.waveMaxSpeedBonus,
        (world.wave - 1) * CFG.waveSpeedPerWave,
      );
      // Spawn at a random edge point, away from the player.
      var x = 0;
      var y = 0;
      for (var tries = 0; tries < 8; tries++) {
        var edge = rng.int(0, 3);
        if (edge === 0) { x = rng.range(40, CFG.width - 40); y = 40; }
        else if (edge === 1) { x = rng.range(40, CFG.width - 40); y = CFG.height - 40; }
        else if (edge === 2) { x = 40; y = rng.range(40, CFG.height - 40); }
        else { x = CFG.width - 40; y = rng.range(40, CFG.height - 40); }
        if (dist2(x, y, world.player.x, world.player.y) > 300 * 300) break;
      }
      var angle = Math.atan2(world.player.y - y, world.player.x - x);
      world.enemies.push({
        kind: kind,
        x: x, y: y,
        vx: Math.cos(angle) * spec.speed,
        vy: Math.sin(angle) * spec.speed,
        radius: spec.radius,
        hp: spec.hp,
        maxHp: spec.hp,
        speed: spec.speed + speedBonus,
        score: spec.score,
        color: spec.color,
        fireTimer: rng.range(1.2, 2.4),
        wobble: rng.range(0, Math.PI * 2),
        spin: rng.range(-2, 2),
      });
    }

    function spawnSpore(x, y) {
      var angle = rng.angle();
      world.spores.push({
        x: x, y: y,
        vx: Math.cos(angle) * 40,
        vy: Math.sin(angle) * 40,
        radius: CFG.sporeRadius,
        life: CFG.sporeLifetime,
        phase: rng.range(0, Math.PI * 2),
      });
    }

    function maybeDropPowerup(x, y) {
      if (!rng.chance(CFG.powerupDropChance)) return;
      var kind = rng.pick(["spread", "rapid", "shield", "life"]);
      if (kind === "life" && world.lives >= 5) kind = "spread";
      world.powerups.push({
        kind: kind,
        x: x, y: y,
        vx: rng.range(-30, 30),
        vy: rng.range(-30, 30),
        radius: CFG.powerupRadius,
        life: 12,
      });
    }

    function burst(x, y, color, count, speed) {
      for (var i = 0; i < count; i++) {
        var a = rng.angle();
        var s = rng.range(speed * 0.3, speed);
        world.particles.push({
          x: x, y: y,
          vx: Math.cos(a) * s,
          vy: Math.sin(a) * s,
          life: rng.range(0.3, 0.7),
          maxLife: 0.7,
          color: color,
          size: rng.range(2, 5),
        });
      }
    }

    function addFloatText(x, y, text, color) {
      world.floatTexts.push({
        x: x, y: y, text: text, color: color,
        life: CFG.floatTextLifetime,
      });
    }

    // Every kill or pickup inside the window raises the combo; the
    // multiplier pays on every point scored while it lasts.
    function touchCombo() {
      world.comboTimer = CFG.comboWindowSeconds;
      if (world.combo < CFG.comboMax) world.combo += 1;
      if (world.combo > world.bestCombo) world.bestCombo = world.combo;
    }

    function awardPoints(base, x, y, label) {
      var points = base * world.combo;
      world.score += points;
      addFloatText(x, y, "+" + points + (label ? " " + label : ""), "#ffe66d");
      return points;
    }

    function killEnemy(enemy, index, byBullet) {
      world.enemies.splice(index, 1);
      world.kills += 1;
      touchCombo();
      var risk = false;
      if (byBullet && world.player) {
        risk = dist2(enemy.x, enemy.y, world.player.x, world.player.y)
          < CFG.riskDistance * CFG.riskDistance;
      }
      var gained = awardPoints(enemy.score, enemy.x, enemy.y, "");
      if (risk) {
        world.score += CFG.riskBonus * world.combo;
        addFloatText(enemy.x, enemy.y + 18, "+" + CFG.riskBonus * world.combo + " RISK", "#ff9f2e");
      }
      burst(enemy.x, enemy.y, enemy.color, CFG.particleCount, 220);
      spawnSpore(enemy.x, enemy.y);
      if (enemy.kind === "splitter") {
        for (var i = 0; i < 2; i++) {
          var a = rng.angle();
          var spec = CFG.enemies.shard;
          world.enemies.push({
            kind: "shard",
            x: enemy.x + Math.cos(a) * 20,
            y: enemy.y + Math.sin(a) * 20,
            vx: Math.cos(a) * spec.speed,
            vy: Math.sin(a) * spec.speed,
            radius: spec.radius,
            hp: 1, maxHp: 1,
            speed: spec.speed,
            score: spec.score,
            color: spec.color,
            fireTimer: 0,
            wobble: rng.range(0, Math.PI * 2),
            spin: rng.range(-2, 2),
          });
        }
      }
      maybeDropPowerup(enemy.x, enemy.y);
      return gained;
    }

    function firePlayerBullet() {
      var p = world.player;
      var shots = 1;
      var spread = 0;
      if (world.activePower === "spread") { shots = 3; spread = 0.22; }
      var cooldown = CFG.playerFireCooldown;
      if (world.activePower === "rapid") cooldown *= 0.55;
      for (var i = 0; i < shots; i++) {
        var offset = (i - (shots - 1) / 2) * spread;
        var a = p.angle + offset;
        world.bullets.push({
          x: p.x + Math.cos(a) * (p.radius + 6),
          y: p.y + Math.sin(a) * (p.radius + 6),
          vx: Math.cos(a) * CFG.playerBulletSpeed + p.vx * 0.3,
          vy: Math.sin(a) * CFG.playerBulletSpeed + p.vy * 0.3,
          radius: CFG.playerBulletRadius,
          life: 1.2,
        });
      }
      p.fireTimer = cooldown;
    }

    function enemyFire(enemy) {
      var p = world.player;
      var a = Math.atan2(p.y - enemy.y, p.x - enemy.x);
      world.enemyShots.push({
        x: enemy.x + Math.cos(a) * (enemy.radius + 6),
        y: enemy.y + Math.sin(a) * (enemy.radius + 6),
        vx: Math.cos(a) * CFG.enemyShotSpeed,
        vy: Math.sin(a) * CFG.enemyShotSpeed,
        radius: CFG.enemyShotRadius,
        life: 4,
      });
      enemy.fireTimer = rng.range(1.6, 2.6);
    }

    function hurtPlayer() {
      var p = world.player;
      if (!p.alive || p.shieldTimer > 0) return;
      if (world.activePower === "shield") {
        world.activePower = null;
        world.powerTimer = 0;
        p.shieldTimer = 1.2;
        burst(p.x, p.y, "#7de3ff", 18, 260);
        return;
      }
      world.lives -= 1;
      world.combo = 1;
      world.comboTimer = 0;
      world.shake = 0.45;
      burst(p.x, p.y, "#ffe66d", 26, 320);
      if (world.lives <= 0) {
        p.alive = false;
        world.status = "gameover";
        if (world.score > world.bestScore) world.bestScore = world.score;
      } else {
        p.shieldTimer = CFG.respawnShieldSeconds;
        p.x = CFG.width / 2;
        p.y = CFG.height / 2;
        p.vx = 0;
        p.vy = 0;
      }
    }

    function updatePlayer(dt, input) {
      var p = world.player;
      if (!p.alive) return;
      var move = input.moveVector();
      if (move) {
        p.vx += move.x * CFG.playerAccel * dt;
        p.vy += move.y * CFG.playerAccel * dt;
      }
      // Touch: drift toward the finger.
      if (input.isTouchActive()) {
        var dx = input.touch.x - p.x;
        var dy = input.touch.y - p.y;
        var d = Math.sqrt(dx * dx + dy * dy);
        if (d > 12) {
          p.vx += (dx / d) * CFG.playerAccel * dt;
          p.vy += (dy / d) * CFG.playerAccel * dt;
        }
      }
      var speed = Math.sqrt(p.vx * p.vx + p.vy * p.vy);
      if (speed > CFG.playerMaxSpeed) {
        p.vx = (p.vx / speed) * CFG.playerMaxSpeed;
        p.vy = (p.vy / speed) * CFG.playerMaxSpeed;
      }
      p.vx *= Math.pow(CFG.playerDrag, dt * 60);
      p.vy *= Math.pow(CFG.playerDrag, dt * 60);
      p.x = clamp(p.x + p.vx * dt, CFG.wallMargin, CFG.width - CFG.wallMargin);
      p.y = clamp(p.y + p.vy * dt, CFG.wallMargin, CFG.height - CFG.wallMargin);
      // Aim at the mouse; on touch, aim at the nearest thorn.
      if (input.isTouchActive() && world.enemies.length > 0) {
        var best = null;
        var bestD = Infinity;
        for (var i = 0; i < world.enemies.length; i++) {
          var e = world.enemies[i];
          var dd = dist2(e.x, e.y, p.x, p.y);
          if (dd < bestD) { bestD = dd; best = e; }
        }
        if (best) p.angle = Math.atan2(best.y - p.y, best.x - p.x);
      } else if (input.mouse.inside) {
        p.angle = Math.atan2(input.mouse.y - p.y, input.mouse.x - p.x);
      }
      if (p.fireTimer > 0) p.fireTimer -= dt;
      if (p.shieldTimer > 0) p.shieldTimer -= dt;
      var wantFire = input.firing() || input.isTouchActive();
      if (wantFire && p.fireTimer <= 0) {
        firePlayerBullet();
        if (world.audio) world.audio.shoot();
      }
    }

    function updateEnemies(dt) {
      var p = world.player;
      for (var i = world.enemies.length - 1; i >= 0; i--) {
        var e = world.enemies[i];
        e.wobble += dt * 2;
        var dx = p.x - e.x;
        var dy = p.y - e.y;
        var d = Math.sqrt(dx * dx + dy * dy) || 1;
        if (e.kind === "spitter") {
          // Keep a ring's distance and strafe, firing thorn shots.
          var want = 260;
          var radial = (d - want) / want;
          var tx = (dx / d) * radial * e.speed + (-dy / d) * Math.sin(e.wobble) * 60;
          var ty = (dy / d) * radial * e.speed + (dx / d) * Math.sin(e.wobble) * 60;
          e.vx += (tx - e.vx) * dt * 2;
          e.vy += (ty - e.vy) * dt * 2;
          e.fireTimer -= dt;
          if (e.fireTimer <= 0 && p.alive && d < 520) {
            enemyFire(e);
            if (world.audio) world.audio.enemyShoot();
          }
        } else {
          // Chasers, splitters and shards steer straight at the player.
          e.vx += (dx / d) * e.speed * dt * 2.2;
          e.vy += (dy / d) * e.speed * dt * 2.2;
          var sp = Math.sqrt(e.vx * e.vx + e.vy * e.vy);
          var cap = e.speed * 1.25;
          if (sp > cap) { e.vx = (e.vx / sp) * cap; e.vy = (e.vy / sp) * cap; }
        }
        e.x += e.vx * dt;
        e.y += e.vy * dt;
        // Bounce softly off the walls instead of leaving the arena.
        if (e.x < CFG.wallMargin) { e.x = CFG.wallMargin; e.vx = Math.abs(e.vx); }
        if (e.x > CFG.width - CFG.wallMargin) { e.x = CFG.width - CFG.wallMargin; e.vx = -Math.abs(e.vx); }
        if (e.y < CFG.wallMargin) { e.y = CFG.wallMargin; e.vy = Math.abs(e.vy); }
        if (e.y > CFG.height - CFG.wallMargin) { e.y = CFG.height - CFG.wallMargin; e.vy = -Math.abs(e.vy); }
      }
    }

    function updateBullets(dt) {
      for (var i = world.bullets.length - 1; i >= 0; i--) {
        var b = world.bullets[i];
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.life -= dt;
        if (b.life <= 0 || b.x < 0 || b.x > CFG.width || b.y < 0 || b.y > CFG.height) {
          world.bullets.splice(i, 1);
        }
      }
      for (var j = world.enemyShots.length - 1; j >= 0; j--) {
        var s = world.enemyShots[j];
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.life -= dt;
        if (s.life <= 0 || s.x < 0 || s.x > CFG.width || s.y < 0 || s.y > CFG.height) {
          world.enemyShots.splice(j, 1);
        }
      }
    }

    function updateSpores(dt) {
      for (var i = world.spores.length - 1; i >= 0; i--) {
        var s = world.spores[i];
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.vx *= 0.98;
        s.vy *= 0.98;
        s.life -= dt;
        s.phase += dt * 4;
        if (s.life <= 0) world.spores.splice(i, 1);
      }
    }

    function updatePowerups(dt) {
      for (var i = world.powerups.length - 1; i >= 0; i--) {
        var u = world.powerups[i];
        u.x += u.vx * dt;
        u.y += u.vy * dt;
        u.vx *= 0.98;
        u.vy *= 0.98;
        u.life -= dt;
        if (u.x < CFG.wallMargin) { u.x = CFG.wallMargin; u.vx = Math.abs(u.vx); }
        if (u.x > CFG.width - CFG.wallMargin) { u.x = CFG.width - CFG.wallMargin; u.vx = -Math.abs(u.vx); }
        if (u.y < CFG.wallMargin) { u.y = CFG.wallMargin; u.vy = Math.abs(u.vy); }
        if (u.y > CFG.height - CFG.wallMargin) { u.y = CFG.height - CFG.wallMargin; u.vy = -Math.abs(u.vy); }
        if (u.life <= 0) world.powerups.splice(i, 1);
      }
      if (world.activePower && world.powerTimer > 0) {
        world.powerTimer -= dt;
        if (world.powerTimer <= 0) {
          world.activePower = null;
          world.powerTimer = 0;
        }
      }
    }

    function updateParticles(dt) {
      for (var i = world.particles.length - 1; i >= 0; i--) {
        var pt = world.particles[i];
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.vx *= 0.96;
        pt.vy *= 0.96;
        pt.life -= dt;
        if (pt.life <= 0) world.particles.splice(i, 1);
      }
      for (var j = world.floatTexts.length - 1; j >= 0; j--) {
        var ft = world.floatTexts[j];
        ft.y -= 34 * dt;
        ft.life -= dt;
        if (ft.life <= 0) world.floatTexts.splice(j, 1);
      }
    }

    function checkCollisions() {
      var p = world.player;
      // Player bullets vs enemies.
      for (var i = world.bullets.length - 1; i >= 0; i--) {
        var b = world.bullets[i];
        var hit = false;
        for (var j = world.enemies.length - 1; j >= 0; j--) {
          var e = world.enemies[j];
          var rr = e.radius + b.radius;
          if (dist2(b.x, b.y, e.x, e.y) < rr * rr) {
            hit = true;
            e.hp -= 1;
            burst(b.x, b.y, "#ffe66d", 4, 120);
            if (e.hp <= 0) {
              killEnemy(e, j, true);
              if (world.audio) world.audio.explode(e.kind === "splitter");
            }
            break;
          }
        }
        if (hit) world.bullets.splice(i, 1);
      }
      if (!p.alive) return;
      // Enemies vs player.
      for (var k = world.enemies.length - 1; k >= 0; k--) {
        var en = world.enemies[k];
        var pr = en.radius + p.radius - 4;
        if (dist2(en.x, en.y, p.x, p.y) < pr * pr) {
          // A ram destroys the mote too — the death always has a reason.
          killEnemy(en, k, false);
          if (world.audio) world.audio.explode(false);
          hurtPlayer();
          if (world.audio) world.audio.playerHit();
          break;
        }
      }
      // Enemy shots vs player.
      for (var m = world.enemyShots.length - 1; m >= 0; m--) {
        var s = world.enemyShots[m];
        var sr = s.radius + p.radius - 4;
        if (dist2(s.x, s.y, p.x, p.y) < sr * sr) {
          world.enemyShots.splice(m, 1);
          hurtPlayer();
          if (world.audio) world.audio.playerHit();
          break;
        }
      }
      // Spores vs player: harvest the light.
      for (var n = world.spores.length - 1; n >= 0; n--) {
        var sp = world.spores[n];
        var spr = sp.radius + p.radius;
        if (dist2(sp.x, sp.y, p.x, p.y) < spr * spr) {
          world.spores.splice(n, 1);
          touchCombo();
          awardPoints(CFG.sporeScore, sp.x, sp.y, "SPORE");
          burst(sp.x, sp.y, "#7dffb0", 6, 140);
          if (world.audio) world.audio.pickup();
        }
      }
      // Power-ups vs player.
      for (var q = world.powerups.length - 1; q >= 0; q--) {
        var u = world.powerups[q];
        var ur = u.radius + p.radius;
        if (dist2(u.x, u.y, p.x, p.y) < ur * ur) {
          world.powerups.splice(q, 1);
          var spec = CFG.powerups[u.kind];
          if (u.kind === "life") {
            world.lives += 1;
            addFloatText(p.x, p.y - 30, "+1 LIFE", "#ff8fb0");
          } else {
            world.activePower = u.kind;
            world.powerTimer = spec.duration;
            addFloatText(p.x, p.y - 30, spec.label, "#7de3ff");
          }
          burst(u.x, u.y, "#7de3ff", 12, 180);
          if (world.audio) world.audio.powerup();
        }
      }
    }

    function updateWave(dt) {
      if (world.waveState === "spawning") {
        world.spawnTimer -= dt;
        if (world.spawnQueue > 0 && world.spawnTimer <= 0) {
          spawnEnemy();
          world.spawnQueue -= 1;
          world.spawnTimer = CFG.waveSpawnInterval;
        }
        if (world.spawnQueue <= 0 && world.enemies.length === 0) {
          world.waveState = "clear";
          world.waveTimer = CFG.waveBreakSeconds;
          var bonus = 100 * world.wave;
          world.score += bonus;
          addFloatText(CFG.width / 2, CFG.height / 2 - 60, "WAVE " + world.wave + " CLEAR  +" + bonus, "#ffe66d");
          if (world.audio) world.audio.waveClear();
        }
      } else if (world.waveState === "clear") {
        world.waveTimer -= dt;
        if (world.waveTimer <= 0) {
          beginWave(world.wave + 1);
          if (world.audio) world.audio.waveStart();
        }
      }
      // A wave can also end when the last mote is blasted mid-spawn.
      if (world.waveState === "spawning" && world.spawnQueue <= 0 && world.enemies.length === 0) {
        world.waveState = "clear";
        world.waveTimer = CFG.waveBreakSeconds;
        var bonus2 = 100 * world.wave;
        world.score += bonus2;
        addFloatText(CFG.width / 2, CFG.height / 2 - 60, "WAVE " + world.wave + " CLEAR  +" + bonus2, "#ffe66d");
        if (world.audio) world.audio.waveClear();
      }
    }

    function update(dt, input) {
      if (world.status !== "playing") return;
      world.time += dt;
      if (world.shake > 0) world.shake -= dt;
      if (world.comboTimer > 0) {
        world.comboTimer -= dt;
        if (world.comboTimer <= 0) world.combo = 1;
      }
      updatePlayer(dt, input);
      updateEnemies(dt);
      updateBullets(dt);
      updateSpores(dt);
      updatePowerups(dt);
      updateParticles(dt);
      checkCollisions();
      updateWave(dt);
    }

    // Deterministic staged states for screenshots (shots.js calls these).
    function stagePlay() {
      startGame();
      // A busy mid-wave scene: the player near the centre, motes around.
      world.player.x = 640;
      world.player.y = 480;
      world.player.angle = -0.6;
      world.score = 1250;
      world.combo = 3;
      world.comboTimer = 2.5;
      world.wave = 3;
      world.spawnQueue = 0;
      world.waveState = "spawning";
      world.enemies = [];
      var spots = [
        ["chaser", 300, 200], ["chaser", 980, 260], ["spitter", 1050, 560],
        ["splitter", 240, 620], ["chaser", 700, 180], ["shard", 520, 640],
      ];
      for (var i = 0; i < spots.length; i++) {
        var kind = spots[i][0];
        var spec = CFG.enemies[kind];
        world.enemies.push({
          kind: kind, x: spots[i][1], y: spots[i][2],
          vx: 0, vy: 0, radius: spec.radius, hp: spec.hp, maxHp: spec.hp,
          speed: spec.speed, score: spec.score, color: spec.color,
          fireTimer: 1.5, wobble: i, spin: 0,
        });
      }
      world.bullets = [
        { x: 760, y: 430, vx: 500, vy: -180, radius: 5, life: 1 },
        { x: 820, y: 400, vx: 520, vy: -140, radius: 5, life: 1 },
      ];
      world.spores = [
        { x: 560, y: 360, vx: 0, vy: 0, radius: 9, life: 8, phase: 0 },
        { x: 900, y: 420, vx: 0, vy: 0, radius: 9, life: 8, phase: 1 },
      ];
      world.activePower = "spread";
      world.powerTimer = 8;
    }

    function stageStart() {
      startGame();
      world.status = "ready";
      world.player.x = 640;
      world.player.y = 520;
      world.enemies = [];
      var deco = [
        ["chaser", 280, 260], ["spitter", 1000, 300], ["splitter", 880, 620],
        ["chaser", 420, 660], ["shard", 1080, 560],
      ];
      for (var i = 0; i < deco.length; i++) {
        var kind = deco[i][0];
        var spec = CFG.enemies[kind];
        world.enemies.push({
          kind: kind, x: deco[i][1], y: deco[i][2],
          vx: 0, vy: 0, radius: spec.radius, hp: spec.hp, maxHp: spec.hp,
          speed: spec.speed, score: spec.score, color: spec.color,
          fireTimer: 2, wobble: i, spin: 0,
        });
      }
    }

    function stageGameOver() {
      startGame();
      world.score = 4860;
      world.wave = 6;
      world.kills = 74;
      world.bestCombo = 5;
      world.combo = 1;
      world.lives = 0;
      world.player.alive = false;
      world.status = "gameover";
      world.enemies = [];
      world.spores = [
        { x: 420, y: 300, vx: 0, vy: 0, radius: 9, life: 8, phase: 0 },
        { x: 860, y: 320, vx: 0, vy: 0, radius: 9, life: 8, phase: 2 },
      ];
      burst(640, 480, "#ffe66d", 20, 260);
    }

    world.startGame = startGame;
    world.update = update;
    world.hurtPlayer = hurtPlayer;
    world.stagePlay = stagePlay;
    world.stageStart = stageStart;
    world.stageGameOver = stageGameOver;
    world.audio = null;

    resetPlayer();
    return world;
  }

  window.LumenWorld = { makeWorld: makeWorld };
})();
