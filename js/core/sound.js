/* 音符石的聲音：用瀏覽器的 Web Audio 直接合成，不需要音檔。不支援或被擋住時安靜略過 */
let ctx = null;
export const SCALE = [523.25, 587.33, 659.25, 783.99, 880];        // Do Re Mi Sol La：怎麼踩都好聽
export function playNote(i, volume = 0.09) {
  try {
    ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') ctx.resume();
    const t = ctx.currentTime;
    for (const [mult, vol, type] of [[1, 1, 'triangle'], [2, 0.25, 'sine']]) {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = type; o.frequency.value = SCALE[i] * mult;
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(volume * vol, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.9);
      o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + 1);
    }
  } catch { /* 沒有聲音也能玩 */ }
}
