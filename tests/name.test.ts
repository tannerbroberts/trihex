import { describe, it, expect } from 'vitest';
import { cleanName, needsName } from '../src/client/name.ts';

describe('cleanName', () => {
  it('trims and collapses inner whitespace', () => {
    expect(cleanName('  Grand   ma  ')).toBe('Grand ma');
  });
  it('cuts to 20 characters', () => {
    expect(cleanName('x'.repeat(30)).length).toBe(20);
  });
});

describe('needsName', () => {
  it('is true when there is no usable name', () => {
    expect(needsName(null)).toBe(true);
    expect(needsName('   ')).toBe(true);
  });
  it('is false for a real name', () => {
    expect(needsName('Bo')).toBe(false);
  });
});
