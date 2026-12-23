// Short synthesized effects, so there are no audio files to load.
const TUNES = {
  tap: [[520, 0.05]],
  ok: [[660, 0.09], [880, 0.16]],
  no: [[260, 0.12], [200, 0.18]],
  pop: [[700, 0.05], [1050, 0.08]],
  win: [[523, 0.12], [659, 0.12], [784, 0.12], [1047, 0.3]],
  lose: [[392, 0.16], [330, 0.16], [262, 0.3]],
};

let enabled = true;
let context = null;

export function setSound(on) {
  enabled = on;
}

export function play(name) {
  const AudioContextClass = window.AudioContext ?? window.webkitAudioContext;
  // Browsers allow sound only after the first touch.
  if (!enabled || !AudioContextClass || !navigator.userActivation?.hasBeenActive) return;
  context ??= new AudioContextClass();
  context.resume();
  let start = context.currentTime;
  for (const [frequency, seconds] of TUNES[name]) {
    const tone = context.createOscillator();
    const volume = context.createGain();
    tone.type = 'triangle';
    tone.frequency.value = frequency;
    volume.gain.setValueAtTime(0.15, start);
    volume.gain.exponentialRampToValueAtTime(0.001, start + seconds);
    tone.connect(volume).connect(context.destination);
    tone.start(start);
    tone.stop(start + seconds);
    start += seconds * 0.85;
  }
}
