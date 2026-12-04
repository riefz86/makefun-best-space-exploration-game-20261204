// Sound, synthesized only: no audio files. A low thrust hum while the engine
// burns, a ping for the scan pulse, a two-note chime for a survey, a blip for a
// pickup, and a dull thud for a hull strike. Everything is guarded so the game
// plays silent when audio is unavailable or muted, and the context is created
// on the first user gesture, never before.

export function createAudio() {
  let context = null;
  let master = null;
  let hum = null;
  let humGain = null;
  let muted = false;

  function ensure() {
    if (context) return true;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return false;
      context = new AudioContext();
      master = context.createGain();
      master.gain.value = 0.5;
      master.connect(context.destination);
      return true;
    } catch {
      return false;
    }
  }

  /** Call from a user gesture so the browser lets sound start. */
  function unlock() {
    if (!ensure()) return;
    if (context.state === 'suspended') context.resume().catch(() => {});
  }

  function tone(freq, dur, type, volume, slideTo) {
    if (!ensure() || muted) return;
    try {
      const osc = context.createOscillator();
      const gain = context.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, context.currentTime);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, context.currentTime + dur);
      gain.gain.setValueAtTime(volume, context.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + dur);
      osc.connect(gain);
      gain.connect(master);
      osc.start();
      osc.stop(context.currentTime + dur);
    } catch {
      // Sound is garnish: a failed tone never breaks the game.
    }
  }

  function setHum(on) {
    if (!ensure()) return;
    try {
      if (on && !muted) {
        if (!hum) {
          hum = context.createOscillator();
          hum.type = 'sawtooth';
          hum.frequency.value = 52;
          const filter = context.createBiquadFilter();
          filter.type = 'lowpass';
          filter.frequency.value = 220;
          humGain = context.createGain();
          humGain.gain.value = 0;
          hum.connect(filter);
          filter.connect(humGain);
          humGain.connect(master);
          hum.start();
        }
        humGain.gain.setTargetAtTime(0.09, context.currentTime, 0.08);
      } else if (humGain) {
        humGain.gain.setTargetAtTime(0, context.currentTime, 0.08);
      }
    } catch {
      // Ignore: the hum is optional.
    }
  }

  return {
    unlock,
    setThrust(on) {
      setHum(on);
    },
    scan() {
      tone(880, 0.5, 'sine', 0.16, 220);
      tone(1320, 0.3, 'sine', 0.08, 660);
    },
    survey() {
      tone(523.25, 0.18, 'triangle', 0.18);
      setTimeout(() => tone(783.99, 0.32, 'triangle', 0.18), 110);
    },
    hit() {
      tone(140, 0.25, 'square', 0.16, 60);
    },
    warn() {
      tone(220, 0.3, 'square', 0.1, 180);
    },
    win() {
      tone(523.25, 0.25, 'triangle', 0.16);
      setTimeout(() => tone(659.25, 0.25, 'triangle', 0.16), 160);
      setTimeout(() => tone(783.99, 0.45, 'triangle', 0.18), 320);
    },
    toggleMute() {
      muted = !muted;
      if (muted) setHum(false);
      return muted;
    },
    isMuted() {
      return muted;
    },
  };
}
