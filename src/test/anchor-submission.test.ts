import { describe, expect, it } from 'vitest';
import { detachedSubmission } from '../../supabase/functions/blockchain-anchor/submission';

describe('digest-bound calendar submissions', () => {
  const digest = 'bb0b6f20a443510b2411d27db970ee6a724c0789afa6ccce906304376cba53c1';
  it('stores the exact filed digest and preserves calendar operations in a standard detached proof', () => {
    const bytes = Buffer.from(detachedSubmission(digest, 'CA=='), 'base64');
    expect(bytes.subarray(0,31).toString('hex')).toBe('004f70656e54696d657374616d7073000050726f6f6600bf89e2e884e89294');
    expect([...bytes.subarray(31,33)]).toEqual([1,8]);
    expect(bytes.subarray(33,65).toString('hex')).toBe(digest);
    expect([...bytes.subarray(65)]).toEqual([8]);
  });
  it('rejects an invalid digest instead of storing a mislabeled proof', () => {
    expect(() => detachedSubmission('xyz', 'CA==')).toThrow('digest');
  });
  it('rejects an empty calendar proof', () => {
    expect(() => detachedSubmission(digest, '')).toThrow('Empty');
  });
});
