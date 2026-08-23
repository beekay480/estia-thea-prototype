/**
 * Provider registry.
 *
 * Everything the platform depends on from outside sits behind one of these
 * handles. Spec: "Adapter pattern; no front-end rewrite when provider changes."
 */

import { MockAuthAdapter } from './auth.js';
import { MockEmailAdapter } from './email.js';
import { GatedMessagingAdapter } from './messaging.js';
import { HostedCheckoutAdapter } from './payments.js';
import { VideoRightsAdapter } from './video.js';

export function createProviders({ clock, isEnabled }) {
  return {
    auth: new MockAuthAdapter({ clock }),
    email: new MockEmailAdapter({ clock }),
    messaging: new GatedMessagingAdapter({ clock, isEnabled }),
    payments: new HostedCheckoutAdapter({ clock }),
    video: new VideoRightsAdapter({ clock })
  };
}

/** Rendered in the ops console so a provider swap is a visible, reviewed decision. */
export function providerManifest(providers) {
  return [
    { capability: 'Identity (staff MFA + fan OTP)', adapter: providers.auth.name, release: '1A' },
    { capability: 'Email', adapter: providers.email.name, release: '1A' },
    { capability: 'Payments (hosted checkout)', adapter: providers.payments.name, release: '1A' },
    { capability: 'Video (embed + rights)', adapter: providers.video.name, release: '1A' },
    { capability: 'SMS / WhatsApp', adapter: providers.messaging.name, release: '2 (flagged off)' }
  ];
}
