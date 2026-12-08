// CEM Fight — Chapter 2 Original Procedural WebAudio Stage BGM Synthesizer
// Zero copyrighted tracks, zero extra bandwidth, clean stop/cleanup on stage exit or replay.

const THEMES = {
  ancient_wind: {
    bpm: 102, wave: "triangle", bassWave: "sine",
    scale: [293.66, 329.63, 392.0, 440.0, 523.25, 587.33],
    pattern: [0, 2, 3, 5, 3, 2, 1, 0],
    windGain: 0.032
  },
  harbor_breeze: {
    bpm: 122, wave: "triangle", bassWave: "triangle",
    scale: [261.63, 329.63, 392.0, 440.0, 523.25, 659.25],
    pattern: [0, 1, 2, 4, 5, 4, 2, 1],
    windGain: 0.025
  },
  hakka_market: {
    bpm: 116, wave: "sine", bassWave: "triangle",
    scale: [261.63, 293.66, 329.63, 392.0, 440.0, 523.25],
    pattern: [0, 3, 4, 3, 2, 4, 5, 3],
    windGain: 0.01
  },
  mystic_grove: {
    bpm: 84, wave: "sine", bassWave: "sine",
    scale: [220.0, 261.63, 293.66, 329.63, 392.0, 440.0],
    pattern: [0, 4, 3, 1, 2, 5, 3, 0],
    windGain: 0.022
  },
  crystal_factory: {
    bpm: 132, wave: "sawtooth", bassWave: "square",
    scale: [146.83, 174.61, 220.0, 261.63, 293.66, 349.23],
    pattern: [0, 0, 2, 3, 4, 2, 5, 3],
    windGain: 0.012
  },
  zephyr_boss: {
    bpm: 138, wave: "sawtooth", bassWave: "sawtooth",
    scale: [164.81, 196.0, 220.0, 246.94, 293.66, 329.63],
    pattern: [0, 2, 3, 5, 4, 3, 2, 1],
    windGain: 0.028
  }
};

export class Chapter2MusicEngine {
  constructor() {
    this.timer = null;
    this.theme = null;
    this.bossPhase = 1;
    this.stepIdx = 0;
  }

  start(audioManager, themeKey, bossPhase = 1) {
    const ctx = audioManager?.context;
    const bus = audioManager?.musicBus;
    if (!ctx || !bus || ctx.state !== "running") return;
    if (this.timer && this.theme === themeKey && this.bossPhase === bossPhase) return;
    this.stop();
    const spec = THEMES[themeKey] ?? THEMES.ancient_wind;
    this.theme = themeKey;
    this.bossPhase = bossPhase;
    const speedBoost = themeKey === "zephyr_boss" ? 1 + (bossPhase - 1) * 0.12 : 1;
    const stepMs = Math.max(120, Math.round((60000 / (spec.bpm * speedBoost)) / 2));

    const playStep = () => {
      if (ctx.state !== "running") return;
      const now = ctx.currentTime;
      const noteIdx = spec.pattern[this.stepIdx % spec.pattern.length];
      const octave = (themeKey === "zephyr_boss" && this.bossPhase === 3 && this.stepIdx % 4 === 0) ? 2 : 1;
      const freq = spec.scale[noteIdx] * octave;

      // Lead voice
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = spec.wave;
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.055, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + stepMs / 1000 * 0.9);
      osc.connect(gain).connect(bus);
      osc.start(now);
      osc.stop(now + stepMs / 1000);

      // Bass pulse every 2 steps
      if (this.stepIdx % 2 === 0) {
        const bass = ctx.createOscillator();
        const bg = ctx.createGain();
        bass.type = spec.bassWave;
        bass.frequency.setValueAtTime(spec.scale[0] * 0.5, now);
        bg.gain.setValueAtTime(0.065, now);
        bg.gain.exponentialRampToValueAtTime(0.001, now + (stepMs / 1000) * 1.6);
        bass.connect(bg).connect(bus);
        bass.start(now);
        bass.stop(now + (stepMs / 1000) * 1.7);
      }
      this.stepIdx++;
    };

    playStep();
    this.timer = setInterval(playStep, stepMs);
  }

  stop() {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
    this.theme = null;
  }
}
