// Audio helpers: one shared AudioContext, loudness meters and tiny UI sounds.
let ctx;

export function audioContext() {
  ctx ??= new AudioContext();
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

/** Measures how loud a MediaStream is, 0..1. Used for lip sync and the mic ring. */
export class LevelMeter {
  constructor(stream) {
    const ac = audioContext();
    this.src = ac.createMediaStreamSource(stream);
    this.an = ac.createAnalyser();
    this.an.fftSize = 1024;
    this.buf = new Float32Array(this.an.fftSize);
    this.src.connect(this.an);
  }

  level() {
    this.an.getFloatTimeDomainData(this.buf);
    let sum = 0;
    for (const v of this.buf) sum += v * v;
    const rms = Math.sqrt(sum / this.buf.length);
    return Math.min(1, Math.max(0, (rms - 0.008) * 9));
  }

  dispose() {
    this.src.disconnect();
  }
}

/** A soft "pop" for beads and taps. */
export function pop(pitch = 1) {
  const ac = audioContext();
  const o = ac.createOscillator();
  const g = ac.createGain();
  const t = ac.currentTime;
  o.type = 'sine';
  o.frequency.setValueAtTime(880 * pitch, t);
  o.frequency.exponentialRampToValueAtTime(420 * pitch, t + 0.09);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.16, t + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.14);
  o.connect(g).connect(ac.destination);
  o.start(t);
  o.stop(t + 0.16);
}
