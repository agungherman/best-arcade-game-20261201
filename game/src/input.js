// LUMEN DRIFT — input.js
// Keyboard, mouse and touch input in one place. The world reads this
// state each frame; nothing here knows about the game rules.
//
// Keyboard: WASD or arrows to drift, Space to fire, P to pause,
// R to restart after game over, M to mute.
// Mouse: aim with the pointer, hold the button (or Space) to fire.
// Touch: drag to drift toward the finger; the Lumen auto-fires at the
// nearest thorn while a finger is down.

(function () {
  "use strict";

  function makeInput(canvas) {
    const keys = {};
    const mouse = { x: 0, y: 0, down: false, inside: false };
    const touch = { active: false, x: 0, y: 0 };

    const MOVE_KEYS = {
      KeyW: "up", ArrowUp: "up",
      KeyS: "down", ArrowDown: "down",
      KeyA: "left", ArrowLeft: "left",
      KeyD: "right", ArrowRight: "right",
    };

    function canvasPoint(clientX, clientY) {
      const rect = canvas.getBoundingClientRect();
      return {
        x: (clientX - rect.left) * (canvas.width / rect.width),
        y: (clientY - rect.top) * (canvas.height / rect.height),
      };
    }

    window.addEventListener("keydown", function (e) {
      // Space and arrows scroll the page by default; the game owns them.
      if (e.code === "Space" || e.code.indexOf("Arrow") === 0) {
        e.preventDefault();
      }
      keys[e.code] = true;
    });
    window.addEventListener("keyup", function (e) {
      keys[e.code] = false;
    });
    window.addEventListener("blur", function () {
      for (const code in keys) keys[code] = false;
      mouse.down = false;
      touch.active = false;
    });

    canvas.addEventListener("mousemove", function (e) {
      const p = canvasPoint(e.clientX, e.clientY);
      mouse.x = p.x;
      mouse.y = p.y;
      mouse.inside = true;
    });
    canvas.addEventListener("mousedown", function (e) {
      const p = canvasPoint(e.clientX, e.clientY);
      mouse.x = p.x;
      mouse.y = p.y;
      mouse.down = true;
    });
    window.addEventListener("mouseup", function () {
      mouse.down = false;
    });
    canvas.addEventListener("mouseleave", function () {
      mouse.inside = false;
    });

    canvas.addEventListener("touchstart", function (e) {
      e.preventDefault();
      const t = e.touches[0];
      const p = canvasPoint(t.clientX, t.clientY);
      touch.active = true;
      touch.x = p.x;
      touch.y = p.y;
      mouse.x = p.x;
      mouse.y = p.y;
    }, { passive: false });
    canvas.addEventListener("touchmove", function (e) {
      e.preventDefault();
      const t = e.touches[0];
      const p = canvasPoint(t.clientX, t.clientY);
      touch.x = p.x;
      touch.y = p.y;
      mouse.x = p.x;
      mouse.y = p.y;
    }, { passive: false });
    canvas.addEventListener("touchend", function (e) {
      e.preventDefault();
      touch.active = false;
    }, { passive: false });

    return {
      // A unit-ish movement vector from the held keys, or null when idle.
      moveVector: function () {
        let x = 0;
        let y = 0;
        if (keys.KeyW || keys.ArrowUp) y -= 1;
        if (keys.KeyS || keys.ArrowDown) y += 1;
        if (keys.KeyA || keys.ArrowLeft) x -= 1;
        if (keys.KeyD || keys.ArrowRight) x += 1;
        if (x === 0 && y === 0) return null;
        const len = Math.sqrt(x * x + y * y);
        return { x: x / len, y: y / len };
      },
      firing: function () {
        return mouse.down || !!keys.Space;
      },
      // Edge-triggered keys: true once per press, then cleared by the
      // caller with consume(). Used for pause, restart and mute.
      pressed: function (code) {
        return !!keys[code];
      },
      consume: function (code) {
        keys[code] = false;
      },
      mouse: mouse,
      touch: touch,
      isTouchActive: function () {
        return touch.active;
      },
    };
  }

  window.LumenInput = { makeInput: makeInput };
})();
