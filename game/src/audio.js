// Sunbeach Kart GP — tiny WebAudio synth: engine hum pitched by speed plus
// one-shot blips for pickups, boosts, spins, countdown and the finish.
// Audio only starts after a user gesture; screenshot mode never calls init.

export function createAudio() {
  let ac = null, engineOsc = null, engineGain = null;
  function init() {
    if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
    try {
      ac = new (window.AudioContext || window.webkitAudioContext)();
      engineOsc = ac.createOscillator();
      engineGain = ac.createGain();
      engineOsc.type = 'sawtooth';
      engineGain.gain.value = 0.0;
      const filter = ac.createBiquadFilter();
      filter.type = 'lowpass'; filter.frequency.value = 420;
      engineOsc.connect(filter); filter.connect(engineGain); engineGain.connect(ac.destination);
      engineOsc.start();
    } catch { ac = null; }
  }
  function blip(freq, dur = 0.12, type = 'square', vol = 0.12, slide = 0) {
    if (!ac) return;
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.value = freq;
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), ac.currentTime + dur);
    g.gain.setValueAtTime(vol, ac.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + dur);
    o.connect(g); g.connect(ac.destination);
    o.start(); o.stop(ac.currentTime + dur);
  }
  return {
    init,
    setEngine(speedPct, racing) {
      if (!ac || !engineOsc) return;
      engineOsc.frequency.value = 55 + speedPct * 165;
      engineGain.gain.value = racing ? 0.028 + speedPct * 0.03 : 0;
    },
    event(name) {
      if (!ac) return;
      if (name === 'pickup') { blip(660, 0.09); setTimeout(() => blip(990, 0.12), 70); }
      else if (name === 'boost' || name === 'pad') blip(220, 0.35, 'sawtooth', 0.10, 660);
      else if (name === 'spin') blip(500, 0.4, 'square', 0.10, -420);
      else if (name === 'go') blip(880, 0.3, 'square', 0.14);
      else if (name === 'finish') { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => blip(f, 0.22, 'square', 0.12), i * 130)); }
      else if (name === 'bump') blip(140, 0.1, 'square', 0.10);
    },
  };
}
