// STARWAKE — synthesized sound, no audio files.
// Everything is built from oscillators and filtered noise at run time:
// a low ambient drone, a thrust rumble, a scan ping, a discovery
// arpeggio, a warning alarm. Nothing is fetched, nothing is sampled.
export class SoundEngine {
  constructor() {
    this.context = null;
    this.master = null;
    this.thrustGain = null;
    this.thrustFilter = null;
    this.droneGain = null;
    this.muted = false;
    this.started = false;
  }

  /** Create the audio graph on the first user gesture (browsers require it). */
  ensure() {
    if (this.started) return;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      this.context = new AudioContext();
      this.master = this.context.createGain();
      this.master.gain.value = this.muted ? 0 : 0.5;
      this.master.connect(this.context.destination);

      // Ambient drone: two detuned sines, barely there, always on.
      const drone = this.context.createOscillator();
      drone.type = 'sine';
      drone.frequency.value = 55;
      const drone2 = this.context.createOscillator();
      drone2.type = 'sine';
      drone2.frequency.value = 55.7;
      this.droneGain = this.context.createGain();
      this.droneGain.gain.value = 0.05;
      drone.connect(this.droneGain);
      drone2.connect(this.droneGain);
      this.droneGain.connect(this.master);
      drone.start();
      drone2.start();

      // Thrust: looped noise through a low-pass filter, gain follows thrust.
      const length = this.context.sampleRate * 2;
      const buffer = this.context.createBuffer(1, length, this.context.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
      const noise = this.context.createBufferSource();
      noise.buffer = buffer;
      noise.loop = true;
      this.thrustFilter = this.context.createBiquadFilter();
      this.thrustFilter.type = 'lowpass';
      this.thrustFilter.frequency.value = 320;
      this.thrustGain = this.context.createGain();
      this.thrustGain.gain.value = 0;
      noise.connect(this.thrustFilter);
      this.thrustFilter.connect(this.thrustGain);
      this.thrustGain.connect(this.master);
      noise.start();
      this.started = true;
    } catch {
      // No audio device, or audio is blocked: the game stays silent.
      this.context = null;
    }
  }

  /** Thrust rumble level, 0 (off) to 1 (full burn). */
  setThrust(level) {
    if (!this.context || !this.thrustGain) return;
    const target = this.muted ? 0 : Math.min(1, Math.max(0, level)) * 0.16;
    this.thrustGain.gain.setTargetAtTime(target, this.context.currentTime, 0.08);
  }

  /** One short tone, the building block of every cue. */
  tone(frequency, seconds, type, volume, when = 0) {
    if (!this.context) return;
    const start = this.context.currentTime + when;
    const osc = this.context.createOscillator();
    osc.type = type;
    osc.frequency.value = frequency;
    const gain = this.context.createGain();
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(volume, start + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(start);
    osc.stop(start + seconds + 0.05);
  }

  click() { this.tone(660, 0.07, 'square', 0.05); }
  scanPing() { this.tone(880, 0.5, 'sine', 0.12); this.tone(1320, 0.4, 'sine', 0.06, 0.08); }
  scanDone() { this.tone(523, 0.18, 'sine', 0.12); this.tone(659, 0.18, 'sine', 0.12, 0.09); this.tone(784, 0.3, 'sine', 0.14, 0.18); }
  thud() { this.tone(90, 0.25, 'triangle', 0.2); }
  alarm() { this.tone(440, 0.16, 'square', 0.07); this.tone(415, 0.16, 'square', 0.07, 0.2); }
  fanfare() {
    [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.4, 'sine', 0.12, i * 0.12));
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.master && this.context) {
      this.master.gain.setTargetAtTime(muted ? 0 : 0.5, this.context.currentTime, 0.05);
    }
  }
}
