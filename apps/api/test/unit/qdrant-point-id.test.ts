import { describe, expect, it } from 'vitest';
import { toPointId } from '../../src/stores/qdrant.ts';

describe('toPointId', () => {
  it('maps a chunk id to a deterministic UUID v5', () => {
    const id = toPointId('portal-2:gameplay:1');

    expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-5[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    expect(toPointId('portal-2:gameplay:1')).toBe(id);
    expect(toPointId('portal-2:gameplay:2')).not.toBe(id);
  });

  it('matches the RFC 4122 DNS example', () => {
    expect(toPointId('example.com')).toBe('cfbff0d1-9375-5685-968c-48ce8b15ae17');
  });
});
