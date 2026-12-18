import { maskEmail } from './email-mask';

describe('maskEmail', () => {
  it('does not leave an address fragment or the @ sign in logs', () => {
    expect(maskEmail('almaz@example.et')).toBe('[redacted]');
    expect(maskEmail('almaz@example.et')).not.toContain('@');
  });
});
