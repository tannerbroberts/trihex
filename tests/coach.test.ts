import { describe, it, expect } from 'vitest';
import { CoachSteps, coachSeen, COACH_KEY } from '../src/client/play/coach.ts';

const mem = () => { const m = new Map<string, string>(); return { m, getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v); } }; };
const texts = (s: CoachSteps, evs: ('placed' | 'turned' | 'returned')[]) => evs.map((e) => { const t = s.current?.text; s.event(e); return t; });

describe('CoachSteps', () => {
  it('shows the hints in order, advancing on the matching event', () => {
    const s = new CoachSteps(true, mem());
    expect(texts(s, ['placed', 'turned', 'returned'])).toEqual(['Drag a piece onto the gap', "Rotate or flip the piece you're holding", 'Tap a placed piece to take it back']);
    expect(s.done).toBe(true);
    expect(s.current).toBeNull();
  });
  it('skips the turn hint when neither rotate nor flip is allowed', () => {
    const s = new CoachSteps(false, mem());
    s.event('placed');
    expect(s.current?.on).toBe('returned');
  });
  it('ignores non-matching events', () => {
    const st = mem(); const s = new CoachSteps(true, st);
    expect(s.event('turned')).toBe(false);
    expect(s.event('returned')).toBe(false);
    expect(s.current?.on).toBe('placed');
    expect(st.m.size).toBe(0);
  });
  it('dismiss advances without an event', () => {
    const s = new CoachSteps(true, mem());
    s.dismiss();
    expect(s.current?.on).toBe('turned');
  });
  it('sets the key only after the last hint', () => {
    const st = mem(); const s = new CoachSteps(true, st);
    s.event('placed'); s.dismiss();
    expect(st.m.has(COACH_KEY)).toBe(false);
    s.event('returned');
    expect(st.m.get(COACH_KEY)).toBe('1');
  });
  it('ignores events once done and survives blocked storage', () => {
    const bad = { getItem: () => { throw new Error('x'); }, setItem: () => { throw new Error('x'); } };
    const s = new CoachSteps(false, bad);
    s.dismiss(); s.dismiss();
    expect(s.done).toBe(true);
    expect(s.event('placed')).toBe(false);
    expect(coachSeen(bad)).toBe(false);
  });
});

describe('coachSeen', () => {
  it('reads the key', () => {
    const st = mem();
    expect(coachSeen(st)).toBe(false);
    st.setItem(COACH_KEY, '1');
    expect(coachSeen(st)).toBe(true);
    expect(COACH_KEY).toBe('trihex.coachSeen');
  });
});
