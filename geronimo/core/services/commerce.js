/**
 * Shop-light commerce.
 *
 * Acceptance proof: "No raw card storage; order/payment reconcile; overselling
 * controlled; Geronimo fee visible."
 *
 * The club or its partner stays merchant and fulfiller. Geronimo holds the
 * catalogue, the cart, the order state machine and the fee — never the card, and
 * never the stock itself.
 */

import { assertNoCardData } from '../adapters/payments.js';

export const PAYMENT_STATES = ['pending', 'authorised', 'declined', 'refunded', 'partially_refunded'];
export const FULFILMENT_STATES = ['unfulfilled', 'packing', 'shipped', 'collected', 'cancelled'];

export class CommerceError extends Error {}

export function createProduct(store, session, tenantId, draft) {
  const scope = store.scoped(session, tenantId);
  scope.assert('product.manage');
  if (!draft.name || !draft.priceMinor) throw new CommerceError('A product needs a name and a price');
  const product = scope.insert('products', {
    name: draft.name.trim(),
    description: draft.description ?? '',
    priceMinor: Number(draft.priceMinor),
    currency: draft.currency ?? scope.tenant.currency,
    imageAssetId: draft.imageAssetId ?? null,
    fulfilledBy: draft.fulfilledBy ?? 'club',   // 'club' | 'partner'
    inventorySourceId: draft.inventorySourceId ?? null,
    state: draft.state ?? 'active'
  });
  for (const variant of draft.variants ?? []) {
    scope.insert('variants', {
      productId: product.id,
      label: variant.label,
      sku: variant.sku ?? `${product.id}-${variant.label}`.toUpperCase().replace(/\s+/g, ''),
      stock: Number(variant.stock ?? 0)
    });
  }
  scope.audit('product.created', { productId: product.id, name: product.name });
  return product;
}

export function variantsFor(scope, productId) {
  return scope.list('variants', (v) => v.productId === productId);
}

// -------------------------------------------------------------------- cart

export function openCart(store, tenantId, fanId = null) {
  const scope = store.publicScope(tenantId);
  return scope.insert('carts', { fanId, lines: [], state: 'open' });
}

/**
 * Stock is checked here and again at checkout. Checking only at add-to-cart is
 * how overselling happens, and "overselling controlled" is an acceptance proof.
 */
export function addToCart(store, tenantId, cartId, { productId, variantId, quantity = 1 }) {
  const scope = store.publicScope(tenantId);
  const cart = scope.require('carts', cartId);
  if (!cart || cart.state !== 'open') throw new CommerceError('Cart is not open');
  const product = scope.require('products', productId);
  const variant = scope.require('variants', variantId);
  if (!product || !variant || variant.productId !== productId) throw new CommerceError('Unknown product variant');
  if (product.state !== 'active') throw new CommerceError('That product is no longer on sale');

  const lines = [...cart.lines];
  const existing = lines.find((l) => l.variantId === variantId);
  const wanted = (existing?.quantity ?? 0) + Number(quantity);
  if (wanted > variant.stock) {
    throw new CommerceError(`Only ${variant.stock} left in ${variant.label}.`);
  }
  if (existing) existing.quantity = wanted;
  else lines.push({ productId, variantId, quantity: Number(quantity), unitPriceMinor: product.priceMinor, name: product.name, variantLabel: variant.label });

  const updated = scope.update('carts', cartId, { lines });
  scope.track('cart_item_added', { productId, variantId, quantity: Number(quantity) });
  return updated;
}

export function removeFromCart(store, tenantId, cartId, variantId) {
  const scope = store.publicScope(tenantId);
  const cart = scope.require('carts', cartId);
  return scope.update('carts', cartId, { lines: cart.lines.filter((l) => l.variantId !== variantId) });
}

export function cartTotalMinor(cart) {
  return (cart?.lines ?? []).reduce((n, l) => n + l.unitPriceMinor * l.quantity, 0);
}

// ---------------------------------------------------------------- checkout

/**
 * Hand the cart to the hosted payment page.
 *
 * Stock is decremented at this point — reserved against the order — so two
 * simultaneous checkouts cannot both succeed on the last shirt. If the payment
 * declines, `confirmPayment` puts the stock back.
 */
export function startCheckout(store, providers, tenantId, cartId, contact) {
  assertNoCardData(contact);
  const scope = store.publicScope(tenantId);
  const cart = scope.require('carts', cartId);
  if (!cart || cart.state !== 'open') throw new CommerceError('Cart is not open');
  if (!cart.lines.length) throw new CommerceError('Your cart is empty');
  if (!contact?.email) throw new CommerceError('An email address is needed for order updates');

  for (const line of cart.lines) {
    const variant = scope.require('variants', line.variantId);
    if (line.quantity > variant.stock) {
      throw new CommerceError(`${line.name} (${line.variantLabel}) sold out while you were shopping.`);
    }
  }

  const totalMinor = cartTotalMinor(cart);
  const currency = scope.tenant.currency;
  const feeMinor = providers.payments.feeFor(totalMinor);

  const order = scope.insert('orders', {
    cartId,
    fanId: cart.fanId,
    contactEmail: contact.email,
    shippingName: contact.name ?? '',
    shippingAddress: contact.address ?? '',
    lines: structuredClone(cart.lines),
    totalMinor,
    feeMinor,
    currency,
    state: 'placed',
    paymentState: 'pending',
    fulfilmentState: 'unfulfilled',
    fulfilledBy: scope.require('products', cart.lines[0].productId)?.fulfilledBy ?? 'club'
  });

  for (const line of cart.lines) scope.adjustStock(line.variantId, -line.quantity);
  scope.update('carts', cartId, { state: 'checked_out' });

  const paymentSession = providers.payments.createSession({
    orderId: order.id, amountMinor: totalMinor, currency, tenantId
  });
  scope.update('orders', order.id, { paymentRef: paymentSession.ref, hostedUrl: paymentSession.hostedUrl });

  scope.track('checkout_started', { cartId, amountMinor: totalMinor, currency });
  scope.audit('order.placed', { orderId: order.id, totalMinor, currency });
  return { order: scope.require('orders', order.id), paymentSession };
}

/** The provider callback. Authorised books the fee; declined returns the stock. */
export function confirmPayment(store, providers, tenantId, orderId, outcome = 'authorised') {
  const scope = store.publicScope(tenantId);
  const order = scope.require('orders', orderId);
  if (!order) throw new CommerceError('Order not found');
  if (order.paymentState !== 'pending') return order;

  const result = providers.payments.confirm(order.paymentRef, outcome);
  if (!result.ok) {
    for (const line of order.lines) scope.adjustStock(line.variantId, line.quantity);
    const declined = scope.update('orders', orderId, { paymentState: 'declined', state: 'cancelled', fulfilmentState: 'cancelled' });
    scope.audit('order.payment_declined', { orderId });
    return declined;
  }

  const paid = scope.update('orders', orderId, {
    paymentState: 'authorised', state: 'paid', paidAt: store.clock.iso(), feeMinor: result.feeMinor
  });
  scope.insert('feeLedger', {
    orderId, amountMinor: result.feeMinor, currency: order.currency, basis: 'platform_fee', bookedAt: store.clock.iso()
  });
  scope.track('order_paid', {
    orderId, amountMinor: order.totalMinor, currency: order.currency, feeMinor: result.feeMinor
  });
  scope.audit('order.paid', { orderId, totalMinor: order.totalMinor, feeMinor: result.feeMinor });
  return paid;
}

export function advanceFulfilment(store, session, tenantId, orderId, fulfilmentState, tracking = null) {
  const scope = store.scoped(session, tenantId);
  scope.assert('finance.view');
  if (!FULFILMENT_STATES.includes(fulfilmentState)) throw new CommerceError('Unknown fulfilment state');
  const order = scope.require('orders', orderId);
  if (order.paymentState !== 'authorised') throw new CommerceError('Only a paid order can be fulfilled');
  const updated = scope.update('orders', orderId, { fulfilmentState, tracking, fulfilledAt: store.clock.iso() });
  if (['shipped', 'collected'].includes(fulfilmentState)) {
    scope.track('order_fulfilled', { orderId });
  }
  scope.audit('order.fulfilment_updated', { orderId, fulfilmentState });
  return updated;
}

export function refundOrder(store, providers, session, tenantId, orderId, amountMinor, reason = '') {
  const scope = store.scoped(session, tenantId);
  scope.assert('finance.manage');
  const order = scope.require('orders', orderId);
  if (!order || order.paymentState !== 'authorised') throw new CommerceError('Order is not refundable');
  const result = providers.payments.refund(order.paymentRef, amountMinor);
  if (!result.ok) throw new CommerceError(`Refund refused: ${result.reason}`);

  scope.insert('refunds', { orderId, amountMinor, reason, refundedAt: store.clock.iso() });
  // The platform fee is returned pro rata so the fee ledger still reconciles.
  const feeReturn = -Math.round((order.feeMinor * amountMinor) / order.totalMinor);
  scope.insert('feeLedger', { orderId, amountMinor: feeReturn, currency: order.currency, basis: 'fee_reversal', bookedAt: store.clock.iso() });
  const updated = scope.update('orders', orderId, {
    paymentState: result.state === 'refunded' ? 'refunded' : 'partially_refunded',
    refundedMinor: result.refundedMinor
  });
  scope.track('order_refunded', { orderId, amountMinor });
  scope.audit('order.refunded', { orderId, amountMinor, reason });
  return updated;
}

/**
 * The reconciliation the acceptance proof asks for: for every order, does the
 * order state agree with the payment provider's state and with the fee ledger?
 */
export function reconcile(scope, providers) {
  const rows = [];
  for (const order of scope.list('orders')) {
    const providerSession = providers.payments.sessions.get(order.paymentRef);
    const ledgerMinor = scope.list('feeLedger', (f) => f.orderId === order.id).reduce((n, f) => n + f.amountMinor, 0);
    const refunded = scope.list('refunds', (r) => r.orderId === order.id).reduce((n, r) => n + r.amountMinor, 0);
    const expectedFee = order.paymentState === 'pending' || order.paymentState === 'declined'
      ? 0
      : order.feeMinor - Math.round((order.feeMinor * refunded) / (order.totalMinor || 1));

    const providerState = providerSession?.state ?? 'unknown';
    const statesAgree =
      (order.paymentState === 'authorised' && providerState === 'authorised') ||
      (order.paymentState === 'declined' && providerState === 'declined') ||
      (order.paymentState === 'pending' && providerState === 'requires_payment') ||
      (order.paymentState === 'refunded' && providerState === 'refunded') ||
      (order.paymentState === 'partially_refunded' && providerState === 'authorised');

    rows.push({
      orderId: order.id,
      orderState: order.state,
      paymentState: order.paymentState,
      providerState,
      totalMinor: order.totalMinor,
      refundedMinor: refunded,
      feeLedgerMinor: ledgerMinor,
      expectedFeeMinor: expectedFee,
      ok: statesAgree && ledgerMinor === expectedFee
    });
  }
  return { rows, ok: rows.every((r) => r.ok), mismatches: rows.filter((r) => !r.ok) };
}

export function salesSummary(scope) {
  const paid = scope.list('orders', (o) => ['authorised', 'refunded', 'partially_refunded'].includes(o.paymentState));
  const gmvMinor = paid.reduce((n, o) => n + o.totalMinor, 0);
  const refundedMinor = scope.list('refunds').reduce((n, r) => n + r.amountMinor, 0);
  const feeMinor = scope.list('feeLedger').reduce((n, f) => n + f.amountMinor, 0);
  const checkouts = scope.list('analyticsEvents', (e) => e.name === 'checkout_started').length;
  return {
    orders: paid.length,
    gmvMinor,
    netGmvMinor: gmvMinor - refundedMinor,
    refundedMinor,
    feeMinor,
    conversionPct: checkouts ? Math.round((paid.length / checkouts) * 100) : null,
    unfulfilled: paid.filter((o) => o.fulfilmentState === 'unfulfilled').length
  };
}

export function formatMoney(minor, currency = 'USD') {
  const value = (minor ?? 0) / 100;
  try {
    return new Intl.NumberFormat('en', { style: 'currency', currency, maximumFractionDigits: 2 }).format(value);
  } catch {
    return `${currency} ${value.toFixed(2)}`;
  }
}
