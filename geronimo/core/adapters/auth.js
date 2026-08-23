/**
 * Identity adapter.
 *
 * Two identity populations, deliberately separate:
 *   - staff  : admin console users, MFA required for privileged roles
 *   - fan    : supporters, email magic-link / one-time code, no password
 *
 * The mock implementation issues codes locally so the prototype runs with no
 * provider. A real deployment swaps in the provider SDK behind the same three
 * methods; nothing in the application layer changes.
 */

export class MockAuthAdapter {
  constructor({ clock, codeLength = 6 } = {}) {
    this.clock = clock;
    this.codeLength = codeLength;
    this.challenges = new Map();
    this.name = 'mock-auth';
  }

  /** Deterministic, human-readable code. Displayed in the demo instead of emailed. */
  _code(subject) {
    let hash = 0;
    const material = `${subject}:${Math.floor(this.clock.now() / 60000)}`;
    for (let i = 0; i < material.length; i += 1) {
      hash = (hash * 31 + material.charCodeAt(i)) >>> 0;
    }
    return String(hash % 10 ** this.codeLength).padStart(this.codeLength, '0');
  }

  /** Start a one-time-code challenge. Returns the code so the demo can show it. */
  startChallenge(subject, purpose = 'login') {
    const code = this._code(`${subject}:${purpose}`);
    const challenge = {
      subject,
      purpose,
      code,
      issuedAt: this.clock.now(),
      expiresAt: this.clock.now() + 10 * 60 * 1000,
      attempts: 0
    };
    this.challenges.set(`${subject}:${purpose}`, challenge);
    return { subject, purpose, expiresAt: challenge.expiresAt, demoCode: code };
  }

  verifyChallenge(subject, purpose, code) {
    const key = `${subject}:${purpose}`;
    const challenge = this.challenges.get(key);
    if (!challenge) return { ok: false, reason: 'no_challenge' };
    if (this.clock.now() > challenge.expiresAt) {
      this.challenges.delete(key);
      return { ok: false, reason: 'expired' };
    }
    challenge.attempts += 1;
    if (challenge.attempts > 5) {
      this.challenges.delete(key);
      return { ok: false, reason: 'too_many_attempts' };
    }
    if (String(code).trim() !== challenge.code) return { ok: false, reason: 'mismatch' };
    this.challenges.delete(key);
    return { ok: true };
  }
}
