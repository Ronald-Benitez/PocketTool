import { resolveMigrationVersion } from '../migration';

describe('resolveMigrationVersion', () => {
  it('trusts the recorded migrations when user_version is newer', () => {
    expect(resolveMigrationVersion(30, 28)).toBe(28);
  });

  it('keeps the normal version when both agree', () => {
    expect(resolveMigrationVersion(30, 30)).toBe(30);
    expect(resolveMigrationVersion(0, 0)).toBe(0);
  });

  it('falls back to user_version when no migration is recorded', () => {
    expect(resolveMigrationVersion(12, 0)).toBe(12);
  });
});
