// LUMEN DRIFT — audio.js
// Every sound is synthesized with the Web Audio API — no audio files,
// no network. A tiny synth helper builds short envelopes: a blip for the
// player's shot, a noise burst for explosions, an arpeggio for pickups,
// a fanfare when a wave clears, and a low jingle for game over.

(function () {
  "use strict";

  function makeAudio() {
    let ctx = null;
    let master = null;
    let muted = false;

    function ensureContext() {
      if (ctx) return ctx;
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      ctx = new AudioCtx();
      master = ctx.createGain();
      master.gain.value = 0.22;
      master.connect(ctx.destination);
      return ctx;
    }

    // Resume the context on the first user gesture; browsers block audio
    // until the player has interacted with the page.
    function unlock() {
      const c = ensureContext();
      if (c && c.state === "suspended") c.resume();
    }

    // One oscillator note with a quick attack and an exponential decay.
    function blip(freqStart, freqEnd, seconds, type, volume) {
      if (muted) return;
      const c = ensureContext();
      if (!c) return;
      const t = c.currentTime;
      const osc = c.createOscillator();
      const gain = c.createGain();
      osc.type = type || "square";
      osc.frequency.setValueAtTime(freqStart, t);
      osc.frequency.exponentialRampToValueAtTime(Math.max(1, freqEnd), t + seconds);
      gain.gain.setValueAtTime(volume || 0.5, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + seconds);
      osc.connect(gain);
      gain.connect(master);
      osc.start(t);
      osc.stop(t + seconds + 0.02);
    }

    // Filtered white noise: the pop of a blasted mote or a player hit.
    function noiseBurst(seconds, volume, filterFreq) {
      if (muted) return;
      const c = ensureContext();
      if (!c) return;
      const t = c.currentTime;
      const length = Math.max(1, Math.floor(c.sampleRate * seconds));
      const buffer = c.createBuffer(1, length, c.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i++) {
        data[i] = (Math.random() * 2 - 1) * (1 - i / length);
      }
      const source = c.createBufferSource();
      source.buffer = buffer;
      const filter = c.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = filterFreq || 1200;
      const gain = c.createGain();
      gain.gain.setValueAtTime(volume || 0.5, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + seconds);
      source.connect(filter);
      filter.connect(gain);
      gain.connect(master);
      source.start(t);
    }

    // A rising arpeggio of short sine notes.
    function arpeggio(notes, noteSeconds, type, volume) {
      if (muted) return;
      const c = ensureContext();
      if (!c) return;
      notes.forEach(function (freq, i) {
        setTimeout(function () {
          blip(freq, freq, noteSeconds, type || "sine", volume || 0.4);
        }, i * noteSeconds * 1000 * 0.9);
      });
    }

    return {
      unlock: unlock,
      toggleMute: function () {
        muted = !muted;
        return muted;
      },
      isMuted: function () {
        return muted;
      },
      shoot: function () {
        blip(880, 220, 0.08, "square", 0.25);
      },
      enemyShoot: function () {
        blip(300, 140, 0.12, "sawtooth", 0.18);
      },
      explode: function (big) {
        noiseBurst(big ? 0.45 : 0.25, big ? 0.7 : 0.45, big ? 900 : 1400);
        blip(big ? 160 : 220, 40, big ? 0.4 : 0.25, "sine", 0.5);
      },
      playerHit: function () {
        noiseBurst(0.5, 0.7, 700);
        blip(320, 50, 0.5, "sawtooth", 0.5);
      },
      pickup: function () {
        arpeggio([660, 880, 1320], 0.09, "sine", 0.4);
      },
      powerup: function () {
        arpeggio([523, 659, 784, 1047], 0.1, "triangle", 0.45);
      },
      waveClear: function () {
        arpeggio([392, 523, 659, 784], 0.12, "triangle", 0.45);
      },
      waveStart: function () {
        blip(220, 440, 0.18, "triangle", 0.4);
      },
      gameOver: function () {
        arpeggio([392, 330, 262, 196], 0.22, "sine", 0.5);
      },
    };
  }

  window.LumenAudio = { makeAudio: makeAudio };
})();
