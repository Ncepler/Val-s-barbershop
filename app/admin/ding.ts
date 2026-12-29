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

/** Two bright strikes, loud enough to hear over clippers. */
export function ding() {
  if (!audio || audio.state !== "running") return;
  for (const start of [0, 0.35]) {
    for (const [pitch, loud] of [[1318.5, 0.5], [2637, 0.25], [3951, 0.1]]) {
      const tone = audio.createOscillator();
      const volume = audio.createGain();
      const at = audio.currentTime + start;
      tone.frequency.value = pitch;
      volume.gain.setValueAtTime(0.0001, at);
      volume.gain.exponentialRampToValueAtTime(loud, at + 0.01);
      volume.gain.exponentialRampToValueAtTime(0.0001, at + 1.1);
      tone.connect(volume).connect(audio.destination);
      tone.start(at);
      tone.stop(at + 1.15);
    }
  }
}
