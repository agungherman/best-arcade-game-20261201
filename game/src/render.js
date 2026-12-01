// LUMEN DRIFT — render.js
// Everything the player sees on the canvas: the neon garden arena, the
// Lumen ship, the thorn motes (each kind drawn with its own silhouette),
// glowspores, bullets, particles and floating score text. The DOM HUD
// (score, lives, wave) lives in index.html and is updated by main.js.

(function () {
  "use strict";

  var CFG = window.LUMEN_CONFIG;

  function makeRenderer(canvas) {
    var ctx = canvas.getContext("2d");
    var stars = [];
    var rng = window.LumenRng.makeRng(7);
    for (var i = 0; i < 90; i++) {
      stars.push({
        x: rng.range(0, CFG.width),
        y: rng.range(0, CFG.height),
        r: rng.range(0.6, 2.0),
        tw: rng.range(0, Math.PI * 2),
      });
    }

    function drawBackground(time) {
      var g = ctx.createRadialGradient(
        CFG.width / 2, CFG.height / 2, 80,
        CFG.width / 2, CFG.height / 2, 760,
      );
      g.addColorStop(0, "#101b3a");
      g.addColorStop(0.55, "#0a1030");
      g.addColorStop(1, "#05071a");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, CFG.width, CFG.height);

      // A faint hex-garden grid, the arena's floor.
      ctx.strokeStyle = "rgba(90, 140, 255, 0.07)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (var x = 0; x <= CFG.width; x += 64) {
        ctx.moveTo(x, 0);
        ctx.lineTo(x, CFG.height);
      }
      for (var y = 0; y <= CFG.height; y += 64) {
        ctx.moveTo(0, y);
        ctx.lineTo(CFG.width, y);
      }
      ctx.stroke();

      // Twinkling background stars.
      for (var i = 0; i < stars.length; i++) {
        var s = stars[i];
        var a = 0.25 + 0.2 * Math.sin(time * 1.5 + s.tw);
        ctx.fillStyle = "rgba(200, 220, 255, " + a.toFixed(3) + ")";
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // The arena wall: a glowing border the player and motes stay in.
      ctx.strokeStyle = "rgba(125, 227, 255, 0.45)";
      ctx.lineWidth = 2;
      ctx.strokeRect(CFG.wallMargin, CFG.wallMargin,
        CFG.width - CFG.wallMargin * 2, CFG.height - CFG.wallMargin * 2);
    }

    function drawSpore(s) {
      var pulse = 1 + 0.25 * Math.sin(s.phase);
      var r = s.radius * pulse;
      ctx.save();
      ctx.globalAlpha = 0.35 + 0.3 * Math.sin(s.phase);
      ctx.fillStyle = "#7dffb0";
      ctx.beginPath();
      ctx.arc(s.x, s.y, r * 2.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.fillStyle = "#c8ffe0";
      ctx.beginPath();
      ctx.arc(s.x, s.y, r * 0.55, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#7dffb0";
      for (var i = 0; i < 5; i++) {
        var a = (i / 5) * Math.PI * 2 + s.phase * 0.3;
        ctx.beginPath();
        ctx.arc(s.x + Math.cos(a) * r, s.y + Math.sin(a) * r, 2.4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    function drawPowerup(u, time) {
      var bob = Math.sin(time * 3 + u.x) * 3;
      ctx.save();
      ctx.translate(u.x, u.y + bob);
      ctx.fillStyle = "rgba(125, 227, 255, 0.18)";
      ctx.beginPath();
      ctx.arc(0, 0, u.radius + 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#7de3ff";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, u.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = "#eafcff";
      ctx.font = "bold 15px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      var letter = u.kind === "spread" ? "S" : u.kind === "rapid" ? "R"
        : u.kind === "shield" ? "O" : "+";
      ctx.fillText(letter, 0, 1);
      ctx.restore();
    }

    // Each mote kind has its own silhouette so the eye reads the threat
    // at a glance: chaser = spiked circle, spitter = diamond,
    // splitter = big hex, shard = small triangle.
    function drawEnemy(e, time) {
      ctx.save();
      ctx.translate(e.x, e.y);
      ctx.fillStyle = e.color;
      ctx.strokeStyle = e.color;
      ctx.lineWidth = 2;
      if (e.kind === "chaser") {
        ctx.rotate(time * 0.8 + e.wobble);
        ctx.beginPath();
        for (var i = 0; i < 8; i++) {
          var a = (i / 8) * Math.PI * 2;
          var r = i % 2 === 0 ? e.radius + 5 : e.radius - 2;
          var px = Math.cos(a) * r;
          var py = Math.sin(a) * r;
          if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = "#1a0b12";
        ctx.beginPath();
        ctx.arc(0, 0, e.radius * 0.45, 0, Math.PI * 2);
        ctx.fill();
      } else if (e.kind === "spitter") {
        ctx.rotate(Math.PI / 4 + Math.sin(e.wobble) * 0.25);
        ctx.beginPath();
        ctx.moveTo(0, -e.radius - 4);
        ctx.lineTo(e.radius + 4, 0);
        ctx.lineTo(0, e.radius + 4);
        ctx.lineTo(-e.radius - 4, 0);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = "#fff3d6";
        ctx.beginPath();
        ctx.arc(0, 0, 4, 0, Math.PI * 2);
        ctx.fill();
      } else if (e.kind === "splitter") {
        ctx.rotate(e.wobble * 0.3);
        ctx.beginPath();
        for (var j = 0; j < 6; j++) {
          var ha = (j / 6) * Math.PI * 2;
          var hx = Math.cos(ha) * e.radius;
          var hy = Math.sin(ha) * e.radius;
          if (j === 0) ctx.moveTo(hx, hy); else ctx.lineTo(hx, hy);
        }
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = "#e9d5ff";
        ctx.beginPath();
        ctx.moveTo(-e.radius * 0.5, 0);
        ctx.lineTo(e.radius * 0.5, 0);
        ctx.moveTo(0, -e.radius * 0.5);
        ctx.lineTo(0, e.radius * 0.5);
        ctx.stroke();
      } else {
        // shard
        ctx.rotate(Math.atan2(e.vy, e.vx));
        ctx.beginPath();
        ctx.moveTo(e.radius + 4, 0);
        ctx.lineTo(-e.radius, e.radius * 0.8);
        ctx.lineTo(-e.radius, -e.radius * 0.8);
        ctx.closePath();
        ctx.fill();
      }
      // Health pips for two-hit motes.
      if (e.maxHp > 1) {
        ctx.fillStyle = e.hp >= 2 ? "#ffffff" : "#ff5d73";
        ctx.beginPath();
        ctx.arc(0, -e.radius - 10, 3, 0, Math.PI * 2);
        ctx.fill();
        if (e.hp < 2) {
          ctx.fillStyle = "rgba(255,255,255,0.35)";
          ctx.beginPath();
          ctx.arc(7, -e.radius - 10, 3, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    }

    function drawPlayer(p, time) {
      ctx.save();
      ctx.translate(p.x, p.y);
      // Shield shimmer while invulnerable.
      if (p.shieldTimer > 0) {
        var blink = 0.5 + 0.4 * Math.sin(time * 14);
        ctx.strokeStyle = "rgba(125, 227, 255, " + blink.toFixed(3) + ")";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, p.radius + 10, 0, Math.PI * 2);
        ctx.stroke();
      }
      // Engine glow.
      var flicker = 0.6 + 0.4 * Math.sin(time * 30);
      ctx.fillStyle = "rgba(255, 200, 90, " + (0.5 * flicker).toFixed(3) + ")";
      ctx.beginPath();
      ctx.moveTo(-10, 8);
      ctx.lineTo(-22 - 6 * flicker, 0);
      ctx.lineTo(-10, -8);
      ctx.closePath();
      ctx.fill();
      // The ship: a bright petal-arrow pointing at its aim.
      ctx.rotate(p.angle);
      ctx.fillStyle = "#ffe66d";
      ctx.strokeStyle = "#fff8d6";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(20, 0);
      ctx.lineTo(-12, 12);
      ctx.lineTo(-6, 0);
      ctx.lineTo(-12, -12);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#0a1030";
      ctx.beginPath();
      ctx.arc(4, 0, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    function drawBullets(world) {
      ctx.save();
      for (var i = 0; i < world.bullets.length; i++) {
        var b = world.bullets[i];
        ctx.fillStyle = "#ffe66d";
        ctx.shadowColor = "#ffb52e";
        ctx.shadowBlur = 10;
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.shadowBlur = 0;
      for (var j = 0; j < world.enemyShots.length; j++) {
        var s = world.enemyShots[j];
        ctx.fillStyle = "#ff9f2e";
        ctx.shadowColor = "#ff5d73";
        ctx.shadowBlur = 10;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.radius, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    function drawParticles(world) {
      ctx.save();
      for (var i = 0; i < world.particles.length; i++) {
        var pt = world.particles[i];
        ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      ctx.font = "bold 16px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      for (var j = 0; j < world.floatTexts.length; j++) {
        var ft = world.floatTexts[j];
        ctx.globalAlpha = Math.max(0, Math.min(1, ft.life / 0.6));
        ctx.fillStyle = ft.color;
        ctx.fillText(ft.text, ft.x, ft.y);
      }
      ctx.restore();
    }

    function render(world, time) {
      ctx.save();
      if (world.shake > 0) {
        var mag = world.shake * 14;
        ctx.translate(
          (Math.random() - 0.5) * mag,
          (Math.random() - 0.5) * mag,
        );
      }
      drawBackground(time);
      var i;
      for (i = 0; i < world.spores.length; i++) drawSpore(world.spores[i]);
      for (i = 0; i < world.powerups.length; i++) drawPowerup(world.powerups[i], time);
      for (i = 0; i < world.enemies.length; i++) drawEnemy(world.enemies[i], time);
      if (world.player && world.player.alive) drawPlayer(world.player, time);
      drawBullets(world);
      drawParticles(world);
      ctx.restore();
    }

    return { render: render };
  }

  window.LumenRender = { makeRenderer: makeRenderer };
})();
