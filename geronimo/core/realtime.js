/**
 * Real-time match delivery.
 *
 * Spec NFR: "Club-entered match event visible to connected supporters within
 * 5 seconds p95 under agreed pilot load", with a polling fallback.
 *
 * Two transports behind one interface:
 *   - PubSubTransport : instant fan-out, standing in for a managed websocket
 *   - PollingTransport: interval-based catch-up for weak networks
 *
 * Every delivery is stamped with the latency between the operator recording the
 * event and the supporter seeing it, which is what the p95 dashboard reads.
 */

export const LIVE_LATENCY_TARGET_MS = 5000;

class Transport {
  constructor(clock) {
    this.clock = clock;
    this.channels = new Map();
  }
  _channel(topic) {
    if (!this.channels.has(topic)) this.channels.set(topic, new Set());
    return this.channels.get(topic);
  }
  subscribe(topic, handler) {
    const set = this._channel(topic);
    set.add(handler);
    return () => set.delete(handler);
  }
  subscriberCount(topic) {
    return this._channel(topic).size;
  }
}

export class PubSubTransport extends Transport {
  constructor(clock) {
    super(clock);
    this.mode = 'pubsub';
  }
  publish(topic, message) {
    const handlers = [...this._channel(topic)];
    for (const handler of handlers) handler(message);
    return handlers.length;
  }
}

/** Fallback for networks where a socket will not hold. Buffers, then flushes on tick. */
export class PollingTransport extends Transport {
  constructor(clock, intervalMs = 3000) {
    super(clock);
    this.mode = 'polling';
    this.intervalMs = intervalMs;
    this.buffers = new Map();
  }
  publish(topic, message) {
    if (!this.buffers.has(topic)) this.buffers.set(topic, []);
    this.buffers.get(topic).push(message);
    return this.subscriberCount(topic);
  }
  /** Called by the poll timer (or directly, in tests). */
  flush(topic) {
    const queued = this.buffers.get(topic) ?? [];
    this.buffers.set(topic, []);
    for (const message of queued) {
      for (const handler of this._channel(topic)) handler(message);
    }
    return queued.length;
  }
  flushAll() {
    let n = 0;
    for (const topic of [...this.buffers.keys()]) n += this.flush(topic);
    return n;
  }
}

export class RealtimeBus {
  constructor({ clock, transport = null } = {}) {
    this.clock = clock;
    this.transport = transport ?? new PubSubTransport(clock);
    this.latencies = new Map(); // matchId -> [ms]
  }

  /** Swap transport without the match centre knowing — the degradation path. */
  useTransport(transport) {
    const previous = this.transport;
    this.transport = transport;
    for (const [topic, handlers] of previous.channels) {
      for (const handler of handlers) transport.subscribe(topic, handler);
    }
    return transport.mode;
  }

  topicForMatch(tenantId, matchId) {
    return `t:${tenantId}/match:${matchId}`;
  }

  subscribeToMatch(tenantId, matchId, handler) {
    return this.transport.subscribe(this.topicForMatch(tenantId, matchId), handler);
  }

  /**
   * Publish a recorded match event. `recordedAtMs` is when the operator pressed
   * save; the difference at delivery time is the latency the gate measures.
   */
  publishMatchEvent(tenantId, matchId, matchEvent) {
    const topic = this.topicForMatch(tenantId, matchId);
    const recordedAtMs = matchEvent.recordedAtMs ?? this.clock.now();
    return this.transport.publish(topic, {
      ...matchEvent,
      recordedAtMs,
      deliver: () => {
        const latency = Math.max(0, this.clock.now() - recordedAtMs);
        this.recordLatency(matchId, latency);
        return latency;
      }
    });
  }

  recordLatency(matchId, ms) {
    if (!this.latencies.has(matchId)) this.latencies.set(matchId, []);
    this.latencies.get(matchId).push(ms);
  }

  latenciesFor(matchId) {
    return this.latencies.get(matchId) ?? [];
  }
}
