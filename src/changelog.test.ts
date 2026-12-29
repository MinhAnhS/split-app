import { expect, it } from 'vitest';
import { RELEASES } from './changelog';

it('lists every version once, oldest first, with a real date and a description', () => {
  const number = (version: string) => {
    const [, major, minor] = /^(\d+)\.(\d+)$/.exec(version)!;
    return Number(major) * 1000 + Number(minor);
  };
  RELEASES.forEach((release, i) => {
    const before = RELEASES[i - 1];
    expect(new Date(release.date).toISOString().slice(0, 10)).toBe(release.date);
    expect(release.summary).not.toBe('');
    expect(release.changes.length).toBeGreaterThan(0);
    if (!before) return;
    expect(number(release.version)).toBeGreaterThan(number(before.version));
    expect(release.date >= before.date).toBe(true);
  });
});
