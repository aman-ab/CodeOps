// Logs need to identify that a recipient was selected, not reveal any part of the address.
// In particular, omitting the @ sign makes accidental address logging easy to detect in audits.
export function maskEmail(_email: string): string {
  return '[redacted]';
}
