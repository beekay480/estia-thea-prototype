/**
 * Email / notification transport adapter.
 *
 * Consent and suppression are checked *before* this adapter is reached (see
 * services/audience.js) so a transport swap can never bypass the privacy gate.
 */

export class MockEmailAdapter {
  constructor({ clock } = {}) {
    this.clock = clock;
    this.outbox = [];
    this.name = 'mock-email';
  }

  send({ to, subject, body, tenantId, kind }) {
    const message = {
      id: `msg_${this.outbox.length + 1}`,
      to,
      subject,
      body,
      tenantId,
      kind,
      channel: 'email',
      sentAt: this.clock.iso()
    };
    this.outbox.push(message);
    return { ok: true, providerMessageId: message.id };
  }

  for(tenantId) {
    return this.outbox.filter((m) => m.tenantId === tenantId);
  }
}
