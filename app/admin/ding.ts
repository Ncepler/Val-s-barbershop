// The new booking bell, made in the browser so there is no sound file to load.
// An iPad only lets a page make noise after someone has touched it.

let audio: AudioContext | undefined;
const listeners = new Set<() => void>();

export const soundReady = () => audio?.state === "running";

export function onSoundChange(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

/** Call from a tap or key press. */
export async function unlockSound() {
  if (!audio) {
    audio = new AudioContext();
    audio.onstatechange = () => listeners.forEach((l) => l());
  }
  if (audio.state !== "running") await audio.resume().catch(() => {});
  listeners.forEach((l) => l());
}

/** A front-desk bell hit three times, then three more: made to carry over clippers. */
export function ding() {
  if (audio?.state === "running") ring(audio);
}

export function ring(ctx: BaseAudioContext) {
  // Squash the peaks and turn the whole thing up, so it is loud without crackling.
  const squash = ctx.createDynamicsCompressor();
  squash.threshold.value = -20;
  squash.knee.value = 6;
  squash.ratio.value = 12;
  squash.attack.value = 0.002;
  squash.release.value = 0.15;
  const out = ctx.createGain();
  out.gain.value = 1.5;
  squash.connect(out).connect(ctx.destination);

  const strikes = [0, 0.17, 0.34, 0.95, 1.12, 1.29];
  strikes.forEach((start, i) => {
    const length = i % 3 === 2 ? 1.2 : 0.3; // the third of each set rings on
    // A metal bell's overtones are not whole multiples, which gives it the bite.
    for (const [pitch, loud] of [[2093, 0.9], [2105, 0.6], [4186, 0.45], [5777, 0.35], [1047, 0.35]]) {
      const tone = ctx.createOscillator();
      const volume = ctx.createGain();
      const at = ctx.currentTime + start;
      tone.frequency.value = pitch;
      volume.gain.setValueAtTime(0.0001, at);
      volume.gain.exponentialRampToValueAtTime(loud, at + 0.003);
      volume.gain.exponentialRampToValueAtTime(0.0001, at + length);
      tone.connect(volume).connect(squash);
      tone.start(at);
      tone.stop(at + length + 0.02);
    }
  });
}
