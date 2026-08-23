/**
 * SMS / WhatsApp adapter.
 *
 * Release 2 (pillar E, Low-Bandwidth Reach). Present so the notification service
 * has one code path for all channels, but every call is refused while the
 * `low_bandwidth_reach` flag is off — messaging economics and the consent model
 * have to be proven in a pilot market first.
 */

export class GatedMessagingAdapter {
  constructor({ clock, isEnabled } = {}) {
    this.clock = clock;
    this.isEnabled = isEnabled;
    this.outbox = [];
    this.name = 'gated-messaging';
  }

  send({ to, body, tenantId, channel = 'sms', kind }) {
    if (!this.isEnabled('low_bandwidth_reach')) {
      return { ok: false, reason: 'feature_flag_off', flag: 'low_bandwidth_reach' };
    }
    const message = { to, body, tenantId, channel, kind, sentAt: this.clock.iso() };
    this.outbox.push(message);
    return { ok: true, providerMessageId: `wa_${this.outbox.length}` };
  }
}
