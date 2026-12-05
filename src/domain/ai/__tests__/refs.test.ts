import { AiImportError } from '../errors';
import {
  AiRefRegistry,
  assertUniqueRefs,
  findDuplicateRefs,
  parseRef,
  refFor,
  resolveRef,
} from '../refs';

describe('ai refs', () => {
  it('builds and parses stable refs', () => {
    expect(refFor('Groups', 12)).toBe('Groups:12');
    expect(parseRef('Groups:12')).toEqual({ table: 'Groups', id: 12 });
    expect(parseRef('Groups')).toBeNull();
    expect(parseRef('Groups:abc')).toBeNull();
    expect(parseRef(':1')).toBeNull();
  });

  it('rejects invalid ids', () => {
    expect(() => refFor('Groups', -1)).toThrow(AiImportError);
    expect(() => refFor('Groups', 1.5)).toThrow(AiImportError);
  });

  it('registers and resolves refs', () => {
    const registry = new AiRefRegistry();
    expect(registry.add('Groups', 1)).toBe('Groups:1');
    expect(registry.has('Groups:1')).toBe(true);
    expect(registry.resolve('Groups:1')).toEqual({ table: 'Groups', id: 1 });
    expect(resolveRef(registry, 'Groups:1')).toEqual({
      table: 'Groups',
      id: 1,
    });
    expect(registry.refFor('Groups', 1)).toBe('Groups:1');
    expect(registry.size).toBe(1);
  });

  it('detects duplicate refs', () => {
    const registry = new AiRefRegistry();
    registry.add('Groups', 1, 'g1');
    expect(() => registry.add('People', 1, 'g1')).toThrow(AiImportError);
    expect(findDuplicateRefs(['a', 'b', 'a'])).toEqual(['a']);
    expect(() => assertUniqueRefs(['a', 'a'])).toThrow(AiImportError);
    expect(() => assertUniqueRefs(['a', 'b'])).not.toThrow();
  });
});
