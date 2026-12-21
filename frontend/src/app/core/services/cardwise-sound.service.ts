import { Injectable } from '@angular/core';

export type CardwiseSound = 'open' | 'flip' | 'wheel-win' | 'hit' | 'tick';

@Injectable({ providedIn: 'root' })
export class CardwiseSoundService {
  private context: AudioContext | null = null;

  play(kind: CardwiseSound): void {
    try {
      const Constructor = window.AudioContext ??
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Constructor) return;
      this.context ??= new Constructor();
      const context = this.context;
      if (context.state === 'suspended') void context.resume();
      const now = context.currentTime;
      const tone = (frequency: number, start: number, duration: number, type: OscillatorType, gain: number, endFrequency = frequency): void => {
        const oscillator = context.createOscillator();
        const volume = context.createGain();
        oscillator.type = type;
        oscillator.frequency.setValueAtTime(frequency, start);
        oscillator.frequency.exponentialRampToValueAtTime(Math.max(30, endFrequency), start + duration);
        volume.gain.setValueAtTime(0.0001, start);
        volume.gain.exponentialRampToValueAtTime(gain, start + 0.012);
        volume.gain.exponentialRampToValueAtTime(0.0001, start + duration);
        oscillator.connect(volume);
        volume.connect(context.destination);
        oscillator.start(start);
        oscillator.stop(start + duration + 0.02);
      };
      if (kind === 'open') {
        tone(260, now, 0.16, 'triangle', 0.05, 520);
        tone(520, now + 0.11, 0.24, 'sine', 0.04, 780);
      } else if (kind === 'flip') {
        tone(680, now, 0.075, 'sine', 0.025, 920);
      } else if (kind === 'wheel-win') {
        tone(523, now, 0.18, 'sine', 0.05, 784);
        tone(659, now + 0.12, 0.2, 'sine', 0.05, 988);
        tone(784, now + 0.25, 0.38, 'sine', 0.06, 1175);
      } else if (kind === 'hit') {
        tone(440, now, 0.34, 'triangle', 0.06, 880);
        tone(660, now + 0.09, 0.42, 'sine', 0.055, 1320);
      } else {
        tone(1050, now, 0.035, 'square', 0.018, 720);
      }
    } catch {
      // Audio is an enhancement; unsupported or blocked audio must never interrupt gameplay.
    }
  }
}
