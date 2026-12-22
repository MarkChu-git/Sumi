// What is being read out: one sound or several in a row, from one player for
// the whole app, so that two are never heard at once.

import * as React from 'react';

export interface Sound { id: string; url: string; seconds: number }
interface Now { /** Whose row it is, for those who show more than one. */ of: string; list: Sound[]; index: number; at: number; playing: boolean }
const NOTHING: Now = { of: '', list: [], index: 0, at: 0, playing: false };

const audio = new Audio();
const listeners = new Set<() => void>();
let now = NOTHING;
const set = (next: Partial<Now>) => { now = { ...now, ...next }; for (const listen of listeners) listen(); };

function begin(index: number, at = 0): void {
  const sound = now.list[index];
  if (!sound) { quiet(); return; }
  set({ index, at, playing: true });
  audio.src = sound.url;
  audio.currentTime = at;
  void audio.play().catch(() => { if (now.list[now.index] === sound) set({ playing: false }); });
}
audio.addEventListener('timeupdate', () => { if (now.playing) set({ at: audio.currentTime }); });
audio.addEventListener('ended', () => { if (now.playing) begin(now.index + 1); });
// By the keys of a headset, or because something else began to play.
audio.addEventListener('pause', () => { if (now.playing && !audio.ended) set({ playing: false }); });
audio.addEventListener('play', () => { if (now.list.length && !now.playing) set({ playing: true }); });

export function hear(of: string, list: Sound[], index = 0, at = 0): void { now = { ...NOTHING, of, list }; begin(index, at); }
export function quiet(): void { const { list } = now; now = NOTHING; audio.pause(); if (list.length) set({}); }
/** Goes on where it stopped, or stops there. */
export function turn(): void { if (now.playing) audio.pause(); else if (now.list.length) void audio.play().catch(() => undefined); }

let silence = '';
/** Pressed for a sound that is still to be made. A browser lets only a press begin one, and forgets it by the time it is there. */
export function mayHear(): void {
  if (now.playing) quiet();
  if (!silence) {
    const wave = new Uint8Array(new ArrayBuffer(144));
    const view = new DataView(wave.buffer);
    wave.set(new TextEncoder().encode('RIFF....WAVEfmt '));
    view.setUint32(4, 136, true);
    [[16, 16], [24, 8000], [28, 16_000]].forEach(([at, value]) => view.setUint32(at!, value!, true));
    [[20, 1], [22, 1], [32, 2], [34, 16]].forEach(([at, value]) => view.setUint16(at!, value!, true));
    wave.set(new TextEncoder().encode('data'), 36);
    view.setUint32(40, 100, true);
    silence = URL.createObjectURL(new Blob([wave], { type: 'audio/wav' }));
  }
  audio.src = silence;
  void audio.play().catch(() => undefined);
}

export const useHearing = (): Now => React.useSyncExternalStore((listen) => { listeners.add(listen); return () => listeners.delete(listen); }, () => now);
export const clock = (seconds: number): string => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;
