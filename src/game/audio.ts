let audioCtx: AudioContext | null = null;
let muted = false;

function getCtx(): AudioContext | null {
  if (muted) return null;
  if (typeof window === 'undefined') return null;
  const AudioCtor =
    window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtor) return null;
  if (!audioCtx) {
    audioCtx = new AudioCtor();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

export function setAudioMuted(next: boolean): void {
  muted = next;
}

export function isAudioMuted(): boolean {
  return muted;
}

function playTone(freq: number, endFreq: number, duration: number, type: OscillatorType, gainAmt: number, delay = 0) {
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
  gain.gain.setValueAtTime(0.001, now);
  gain.gain.linearRampToValueAtTime(gainAmt, now + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + duration + 0.02);
}

export function playPopSound(): void {
  playTone(420, 620, 0.08, 'square', 0.045);
}

export function playBuySound(): void {
  playTone(523.25, 523.25, 0.09, 'triangle', 0.08, 0);
  playTone(659.25, 659.25, 0.09, 'triangle', 0.08, 0.07);
  playTone(783.99, 1046.5, 0.16, 'triangle', 0.09, 0.14);
}

export function playSaleSound(): void {
  playTone(880, 1174.66, 0.11, 'sine', 0.08, 0);
  playTone(1318.5, 1567.98, 0.18, 'sine', 0.08, 0.09);
}

export function playDeliveryHorn(): void {
  playTone(440, 440, 0.12, 'sawtooth', 0.04, 0);
  playTone(554.37, 554.37, 0.16, 'sawtooth', 0.04, 0.14);
}
