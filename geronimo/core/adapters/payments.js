/**
 * Payments adapter.
 *
 * Spec gate (section 8, Payments/commerce): "Hosted/tokenised payment fields; no
 * raw card storage; refunds and order states reconcile."
 *
 * The adapter therefore exposes a *hosted session* — the platform hands over an
 * amount and gets back a reference. No card field is ever defined in this codebase,
 * and `assertNoCardData` fails loudly if anyone tries to pass one through.
 */

export class CardDataError extends Error {
  constructor(field) {
    super(`Refused: "${field}" looks like raw card data. Payments are hosted only.`);
    this.name = 'CardDataError';
  }
}

const CARD_FIELDS = /^(pan|cardnumber|card_number|cvv|cvc|securitycode|expiry|exp_month|exp_year|track2)$/i;

export function assertNoCardData(payload = {}) {
  for (const key of Object.keys(payload)) {
    if (CARD_FIELDS.test(key.replace(/[\s-]/g, ''))) throw new CardDataError(key);
  }
}

export class HostedCheckoutAdapter {
  constructor({ clock, feeBps = 250 } = {}) {
    this.clock = clock;
    this.feeBps = feeBps; // Geronimo platform fee, in basis points of order value
    this.sessions = new Map();
    this.name = 'mock-hosted-checkout';
  }

  feeFor(amountMinor) {
    return Math.round((amountMinor * this.feeBps) / 10000);
  }

  /**
   * Create a hosted payment session. The fan is conceptually redirected to the
   * provider; the platform holds only the reference and the state.
   */
  createSession({ orderId, amountMinor, currency, tenantId, ...rest }) {
    assertNoCardData(rest);
    const ref = `pay_${this.sessions.size + 1}`;
    const session = {
      ref,
      orderId,
      amountMinor,
      currency,
      tenantId,
      state: 'requires_payment',
      hostedUrl: `https://hosted.payments.example/${ref}`,
      createdAt: this.clock.iso()
    };
    this.sessions.set(ref, session);
    return session;
  }

  /** Provider webhook equivalent: authorise or decline. */
  confirm(ref, outcome = 'authorised') {
    const session = this.sessions.get(ref);
    if (!session) return { ok: false, reason: 'unknown_session' };
    if (session.state !== 'requires_payment') return { ok: false, reason: 'already_settled' };
    session.state = outcome === 'authorised' ? 'authorised' : 'declined';
    session.settledAt = this.clock.iso();
    return {
      ok: session.state === 'authorised',
      ref,
      state: session.state,
      feeMinor: session.state === 'authorised' ? this.feeFor(session.amountMinor) : 0
    };
  }

  refund(ref, amountMinor) {
    const session = this.sessions.get(ref);
    if (!session || session.state !== 'authorised') return { ok: false, reason: 'not_refundable' };
    const already = session.refundedMinor ?? 0;
    if (already + amountMinor > session.amountMinor) return { ok: false, reason: 'exceeds_captured' };
    session.refundedMinor = already + amountMinor;
    if (session.refundedMinor === session.amountMinor) session.state = 'refunded';
    return { ok: true, ref, refundedMinor: session.refundedMinor, state: session.state };
  }
}
