(() => {
  'use strict';

  // Small Web Audio synthesizer: no audio files or network requests required.
  class AudioEngine {
    constructor() {
      this.context = null;
      this.master = null;
      this.muted = false;
    }

    ensure() {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return null;

      if (!this.context) {
        this.context = new AudioContext();
        this.master = this.context.createGain();
        this.master.gain.value = 0.16;
        this.master.connect(this.context.destination);
      }

      if (this.context.state === 'suspended') {
        this.context.resume().catch(() => {});
      }
      return this.context;
    }

    setMuted(muted) {
      this.muted = muted;
      if (this.master && this.context) {
        this.master.gain.setTargetAtTime(muted ? 0 : 0.16, this.context.currentTime, 0.02);
      }
    }

    toggle() {
      this.setMuted(!this.muted);
      if (!this.muted) this.ensure();
      return this.muted;
    }

    tone(frequency, duration, options = {}) {
      if (this.muted) return;
      const context = this.ensure();
      if (!context || !this.master) return;

      const {
        type = 'sine',
        volume = 0.12,
        endFrequency = frequency,
        delay = 0,
      } = options;
      const start = context.currentTime + delay;
      const oscillator = context.createOscillator();
      const gain = context.createGain();

      oscillator.type = type;
      oscillator.frequency.setValueAtTime(Math.max(20, frequency), start);
      oscillator.frequency.exponentialRampToValueAtTime(Math.max(20, endFrequency), start + duration);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(volume, start + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);

      oscillator.connect(gain);
      gain.connect(this.master);
      oscillator.start(start);
      oscillator.stop(start + duration + 0.03);
    }

    play(name) {
      if (this.muted) return;
      switch (name) {
        case 'start':
          this.tone(220, 0.12, { type: 'triangle', endFrequency: 440, volume: 0.1 });
          this.tone(440, 0.16, { type: 'triangle', endFrequency: 660, volume: 0.08, delay: 0.1 });
          break;
        case 'launch':
          this.tone(180, 0.1, { type: 'square', endFrequency: 520, volume: 0.07 });
          break;
        case 'paddle':
          this.tone(130, 0.08, { type: 'triangle', endFrequency: 260, volume: 0.13 });
          break;
        case 'brick':
          this.tone(520, 0.07, { type: 'square', endFrequency: 760, volume: 0.055 });
          break;
        case 'brickHit':
          this.tone(260, 0.06, { type: 'triangle', endFrequency: 340, volume: 0.07 });
          break;
        case 'wall':
          this.tone(110, 0.045, { type: 'sine', endFrequency: 90, volume: 0.045 });
          break;
        case 'power':
          this.tone(330, 0.1, { type: 'triangle', endFrequency: 660, volume: 0.1 });
          this.tone(660, 0.16, { type: 'sine', endFrequency: 990, volume: 0.08, delay: 0.08 });
          break;
        case 'lose':
          this.tone(240, 0.28, { type: 'sawtooth', endFrequency: 70, volume: 0.1 });
          break;
        case 'level':
          [392, 523, 659].forEach((frequency, index) => {
            this.tone(frequency, 0.18, { type: 'triangle', volume: 0.08, delay: index * 0.1 });
          });
          break;
        case 'win':
          [392, 523, 659, 784, 1046].forEach((frequency, index) => {
            this.tone(frequency, 0.28, { type: 'triangle', volume: 0.09, delay: index * 0.11 });
          });
          break;
        default:
          break;
      }
    }
  }

  window.NeonAudio = AudioEngine;
})();
