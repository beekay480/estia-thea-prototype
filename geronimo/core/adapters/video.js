/**
 * Video orchestration adapter.
 *
 * Spec: "Embed approved providers, rights metadata and watch links; no owned
 * ingest/CDN/DRM in MVP" and gate: "Territory, age, entitlement and blackout
 * metadata required; no stream displayed without rights evidence."
 *
 * `resolve()` is the single decision point. A video with no rights record, or
 * one that fails any rights check, resolves to a restricted state — the player
 * is never constructed.
 */

const ALLOWED_PROVIDERS = {
  youtube: { label: 'YouTube', embedBase: 'https://www.youtube-nocookie.com/embed/' },
  vimeo: { label: 'Vimeo', embedBase: 'https://player.vimeo.com/video/' },
  dailymotion: { label: 'Dailymotion', embedBase: 'https://www.dailymotion.com/embed/video/' }
};

export function providerOptions() {
  return Object.entries(ALLOWED_PROVIDERS).map(([key, v]) => ({ key, label: v.label }));
}

export class VideoRightsAdapter {
  constructor({ clock } = {}) {
    this.clock = clock;
    this.name = 'embed-only-video';
  }

  /**
   * @param embed  a videoEmbeds row
   * @param viewer { territory, age, entitlements: [] }
   * @returns { state: 'playable'|'restricted'|'unavailable', reason, embedUrl }
   */
  resolve(embed, viewer = {}) {
    if (!embed) return { state: 'unavailable', reason: 'not_found' };
    const provider = ALLOWED_PROVIDERS[embed.provider];
    if (!provider) return { state: 'unavailable', reason: 'provider_not_approved' };

    const rights = embed.rights;
    if (!rights) return { state: 'restricted', reason: 'no_rights_evidence' };
    if (!rights.evidenceRef) return { state: 'restricted', reason: 'no_rights_evidence' };

    const now = this.clock.now();
    if (rights.availableFrom && now < Date.parse(rights.availableFrom)) {
      return { state: 'unavailable', reason: 'not_yet_available', availableFrom: rights.availableFrom };
    }
    if (rights.availableUntil && now > Date.parse(rights.availableUntil)) {
      return { state: 'unavailable', reason: 'window_closed' };
    }
    const territory = viewer.territory ?? 'unknown';
    if (Array.isArray(rights.territories) && rights.territories.length &&
        !rights.territories.includes('WORLD') && !rights.territories.includes(territory)) {
      return { state: 'restricted', reason: 'territory', territory };
    }
    if (Array.isArray(rights.blackoutTerritories) && rights.blackoutTerritories.includes(territory)) {
      return { state: 'restricted', reason: 'blackout', territory };
    }
    if (rights.minimumAge && (viewer.age ?? 0) < rights.minimumAge) {
      return { state: 'restricted', reason: 'age', minimumAge: rights.minimumAge };
    }
    if (rights.entitlement && !(viewer.entitlements ?? []).includes(rights.entitlement)) {
      return { state: 'restricted', reason: 'entitlement', entitlement: rights.entitlement };
    }

    return {
      state: 'playable',
      embedUrl: `${provider.embedBase}${encodeURIComponent(embed.providerRef)}`,
      providerLabel: provider.label
    };
  }
}
