/**
 * Sound effects using Web Audio API — no external files needed.
 * All sounds are synthesized in the browser.
 */

let audioCtx: AudioContext | null = null;

function getCtx(): AudioContext {
  if (!audioCtx) {
    audioCtx = new AudioContext();
  }
  // Resume if suspended (browser autoplay policy)
  if (audioCtx.state === "suspended") {
    audioCtx.resume();
  }
  return audioCtx;
}

type OscType = OscillatorType;

function playTone(
  frequency: number,
  duration: number,
  type: OscType = "sine",
  gainPeak = 0.3,
  startDelay = 0
) {
  try {
    const ctx = getCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.type = type;
    osc.frequency.setValueAtTime(frequency, ctx.currentTime + startDelay);
    gain.gain.setValueAtTime(0, ctx.currentTime + startDelay);
    gain.gain.linearRampToValueAtTime(gainPeak, ctx.currentTime + startDelay + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + startDelay + duration);
    osc.start(ctx.currentTime + startDelay);
    osc.stop(ctx.currentTime + startDelay + duration + 0.05);
  } catch {
    // Silently fail if Web Audio is unavailable
  }
}

/** Soft upward chime — played on "Got It" */
export function playGotIt() {
  playTone(523, 0.12, "sine", 0.25);          // C5
  playTone(659, 0.15, "sine", 0.25, 0.09);    // E5
  playTone(784, 0.22, "sine", 0.22, 0.18);    // G5
}

/** Short low buzz — played on "Still Learning" */
export function playStillLearning() {
  playTone(220, 0.18, "sawtooth", 0.12);
  playTone(196, 0.20, "sawtooth", 0.10, 0.08);
}

/** Bright ding — played when a quiz answer is correct */
export function playQuizCorrect() {
  playTone(659, 0.10, "sine", 0.28);          // E5
  playTone(880, 0.18, "sine", 0.22, 0.10);    // A5
}

/** Low thud — played when a quiz answer is wrong */
export function playQuizWrong() {
  playTone(180, 0.22, "triangle", 0.20);
  playTone(140, 0.28, "triangle", 0.15, 0.12);
}

/** Ascending fanfare — played when a flashcard deck is completed */
export function playDeckComplete() {
  const notes = [523, 659, 784, 1047]; // C5, E5, G5, C6
  notes.forEach((freq, i) => {
    playTone(freq, 0.25, "sine", 0.28, i * 0.12);
  });
  // Final sparkle
  playTone(1318, 0.35, "sine", 0.18, notes.length * 0.12);
}

/** Short pop — played when flipping a card */
export function playCardFlip() {
  playTone(1200, 0.04, "sine", 0.08);
  playTone(900, 0.05, "sine", 0.06, 0.03);
}
