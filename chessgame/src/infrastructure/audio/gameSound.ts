/** Short original, non-musical feedback made from filtered noise; no audio assets or music. */
export type GameCue = 'move' | 'capture' | 'check' | 'result';

export function playGameCue(context: AudioContext, cue: GameCue, volume: number): void {
  if (context.state !== 'running' || volume <= 0) return;
  const settings = {
    move: { seconds: .07, frequency: 800, strength: .23 },
    capture: { seconds: .11, frequency: 490, strength: .33 },
    check: { seconds: .15, frequency: 1800, strength: .26 },
    result: { seconds: .23, frequency: 1050, strength: .28 },
  }[cue];
  const length = Math.ceil(context.sampleRate * settings.seconds);
  const buffer = context.createBuffer(1, length, context.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1);
  const source = context.createBufferSource();
  source.buffer = buffer;
  const filter = context.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = settings.frequency;
  filter.Q.value = .65;
  const gain = context.createGain();
  const now = context.currentTime;
  gain.gain.setValueAtTime(0, now);
  gain.gain.linearRampToValueAtTime(Math.min(1, volume) * settings.strength, now + .005);
  gain.gain.exponentialRampToValueAtTime(.0001, now + settings.seconds);
  source.connect(filter).connect(gain).connect(context.destination);
  source.onended = () => { source.disconnect(); filter.disconnect(); gain.disconnect(); };
  source.start(now);
  source.stop(now + settings.seconds);
}
