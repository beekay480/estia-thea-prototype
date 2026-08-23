/**
 * Shop-light.
 *
 * The club or its partner is merchant and fulfiller throughout. This surface
 * never renders a card field: checkout hands off to the hosted payment page and
 * comes back with a reference, which is what keeps card data out of scope.
 */

import { html, raw, formatMoney, formatNumber } from '../dom.js';
import { mediaBlock, sponsorSlot, emptyState, notice, pill } from '../components.js';
import { variantsFor, cartTotalMinor } from '../../core/services/commerce.js';
import { visitState } from '../fan-session.js';

export function shopView(ctx, tenant, scope, visit) {
  const base = `#/c/${tenant.slug}`;
  const products = scope.list('products', (p) => p.state === 'active');
  const ad = sponsorSlot(scope, 'shop_banner', visit);
  const cart = currentCart(ctx, tenant, scope);
  scope.track('page_view', { route: 'shop', referrer: 'internal' });

  return {
    title: 'Shop',
    description: `Official ${tenant.name} merchandise.`,
    ads: [ad],
    markup: html`
      <div class="stack">
        <div class="row row--between">
          <h1 style="margin:0;font-size:24px">Club shop</h1>
          <a class="btn btn--ghost btn--sm" href="${base}/cart">
            Basket${cart?.lines.length ? ` · ${formatNumber(cart.lines.reduce((n, l) => n + l.quantity, 0))}` : ''}
          </a>
        </div>
        <div data-ad-index="0">${ad.markup}</div>
        ${products.length
          ? html`<div class="grid grid--3">${products.map((p) => productCard(scope, p, base, tenant))}</div>`
          : emptyState('No products on sale yet.')}
        <p class="tiny muted" style="margin:0">
          Orders are fulfilled by ${tenant.name} or its named fulfilment partner. Payment is taken on the provider's
          hosted page — Geronimo never receives or stores card details.
        </p>
      </div>`
  };
}

function productCard(scope, product, base, tenant) {
  const variants = variantsFor(scope, product.id);
  const inStock = variants.reduce((n, v) => n + v.stock, 0);
  return html`
    <div class="product-card">
      ${mediaBlock(scope.get('mediaAssets', product.imageAssetId), { className: 'product-card__media', seed: product.id, theme: tenant.theme })}
      <div class="product-card__body">
        <h3 style="margin:0;font-size:16px">${product.name}</h3>
        <p class="small muted" style="margin:0;flex:1">${product.description}</p>
        <div class="row row--between">
          <span class="product-card__price">${formatMoney(product.priceMinor, product.currency)}</span>
          ${inStock > 0 ? pill(`${formatNumber(inStock)} in stock`, 'ok') : pill('Sold out', 'bad')}
        </div>
        <a class="btn btn--block ${inStock ? '' : 'btn--subtle'}" href="${base}/shop/${product.id}"
           ${raw(inStock ? '' : 'aria-disabled="true"')}>${inStock ? 'View options' : 'Sold out'}</a>
      </div>
    </div>`;
}

export function productView(ctx, tenant, scope, visit, productId) {
  const base = `#/c/${tenant.slug}`;
  const product = scope.get('products', productId);
  if (!product) return { title: 'Product', ads: [], markup: emptyState('That product is not available.') };
  const variants = variantsFor(scope, product.id);
  const source = product.inventorySourceId ? scope.get('inventorySources', product.inventorySourceId) : null;
  scope.track('page_view', { route: `shop/${productId}`, referrer: 'internal' });
  scope.track('product_view', { productId });

  return {
    title: product.name,
    ads: [],
    markup: html`
      <div class="stack">
        <a class="small muted" href="${base}/shop">← Back to shop</a>
        <div class="grid grid--2">
          ${mediaBlock(scope.get('mediaAssets', product.imageAssetId), { className: 'card', seed: product.id, theme: tenant.theme })}
          <div class="stack">
            <h1 style="margin:0;font-size:24px">${product.name}</h1>
            <p class="product-card__price" style="font-size:22px">${formatMoney(product.priceMinor, product.currency)}</p>
            <p class="muted" style="margin:0">${product.description}</p>
            <form data-form="add-to-cart" class="card">
              <div class="card__body stack">
                <input type="hidden" name="productId" value="${product.id}" />
                <div class="field">
                  <label for="variant">Size</label>
                  <select id="variant" name="variantId" required>
                    ${variants.map((v) => html`<option value="${v.id}" ${raw(v.stock ? '' : 'disabled')}>
                      ${v.label}${v.stock ? ` — ${v.stock} left` : ' — sold out'}
                    </option>`)}
                  </select>
                </div>
                <div class="field">
                  <label for="qty">Quantity</label>
                  <input id="qty" name="quantity" type="number" min="1" max="5" value="1" />
                </div>
                <button type="submit" class="btn--block">Add to basket</button>
              </div>
            </form>
            <p class="tiny muted" style="margin:0">
              Fulfilled by ${product.fulfilledBy === 'partner' ? 'a named fulfilment partner' : tenant.name}${source ? ` (${source.name})` : ''}.
            </p>
          </div>
        </div>
      </div>`
  };
}

export function cartView(ctx, tenant, scope, visit) {
  const base = `#/c/${tenant.slug}`;
  const cart = currentCart(ctx, tenant, scope);
  const lines = cart?.lines ?? [];
  const total = cartTotalMinor(cart);
  const feeMinor = ctx.platform.providers.payments.feeFor(total);
  scope.track('page_view', { route: 'cart', referrer: 'internal' });

  return {
    title: 'Basket',
    ads: [],
    markup: html`
      <div class="stack">
        <h1 style="margin:0;font-size:24px">Your basket</h1>
        ${lines.length ? html`
          <div class="card">
            <div class="table-wrap">
              <table>
                <thead><tr><th>Item</th><th>Size</th><th class="num">Qty</th><th class="num">Price</th><th></th></tr></thead>
                <tbody>
                  ${lines.map((l) => html`
                    <tr>
                      <td>${l.name}</td>
                      <td>${l.variantLabel}</td>
                      <td class="num">${l.quantity}</td>
                      <td class="num">${formatMoney(l.unitPriceMinor * l.quantity, tenant.currency)}</td>
                      <td class="num"><button class="btn--subtle btn--sm" data-action="remove-line" data-variant="${l.variantId}">Remove</button></td>
                    </tr>`)}
                </tbody>
                <tfoot>
                  <tr><th colspan="3">Total</th><th class="num">${formatMoney(total, tenant.currency)}</th><th></th></tr>
                </tfoot>
              </table>
            </div>
            <div class="card__foot tiny muted">
              Includes a Geronimo platform fee of ${formatMoney(feeMinor, tenant.currency)} (2.5%), disclosed to the club on every order.
            </div>
          </div>

          <form class="card" data-form="checkout">
            <div class="card__head"><h2>Delivery and contact</h2></div>
            <div class="card__body">
              <div class="field">
                <label for="co-email">Email</label>
                <input id="co-email" name="email" type="email" required autocomplete="email" />
                <span class="field__hint">Used for order confirmation and delivery updates only.</span>
              </div>
              <div class="field">
                <label for="co-name">Name</label>
                <input id="co-name" name="name" required autocomplete="name" />
              </div>
              <div class="field">
                <label for="co-address">Delivery address</label>
                <textarea id="co-address" name="address" required autocomplete="street-address" style="min-height:80px"></textarea>
              </div>
              ${notice('info', 'Payment happens on the provider\'s hosted page.',
                'Geronimo never sees or stores your card details. You will be returned here with your order reference.')}
            </div>
            <div class="card__foot row row--end">
              <button type="submit">Continue to payment · ${formatMoney(total, tenant.currency)}</button>
            </div>
          </form>` : html`
          ${emptyState('Your basket is empty.')}
          <a class="btn btn--ghost" href="${base}/shop">Browse the shop</a>`}
      </div>`
  };
}

/**
 * The hosted-checkout stand-in. It renders the state a provider page would own —
 * and deliberately contains no card fields, because none exist anywhere in this
 * codebase. Authorise or decline drives the same webhook path production uses.
 */
export function checkoutView(ctx, tenant, scope, visit, orderId) {
  const order = scope.get('orders', orderId);
  if (!order) return { title: 'Payment', ads: [], markup: emptyState('That order is not available.') };
  const base = `#/c/${tenant.slug}`;

  if (order.paymentState !== 'pending') {
    return {
      title: 'Order',
      ads: [],
      markup: html`
        <div class="stack">
          <h1 style="margin:0;font-size:24px">Order ${order.id}</h1>
          ${order.paymentState === 'authorised'
            ? notice('ok', 'Payment authorised', `Your order is with ${order.fulfilledBy === 'partner' ? 'the fulfilment partner' : tenant.name}. Confirmation sent to ${order.contactEmail}.`)
            : notice('bad', 'Payment declined', 'No money was taken and the stock has been released.')}
          <div class="card"><div class="card__body">
            <table class="table--compact">
              <tbody>
                ${order.lines.map((l) => html`<tr><td>${l.name} (${l.variantLabel}) × ${l.quantity}</td><td class="num">${formatMoney(l.unitPriceMinor * l.quantity, order.currency)}</td></tr>`)}
                <tr><th>Total</th><th class="num">${formatMoney(order.totalMinor, order.currency)}</th></tr>
              </tbody>
            </table>
            <p class="tiny muted" style="margin:12px 0 0">
              Payment reference <span class="mono">${order.paymentRef}</span> ·
              fulfilment: ${order.fulfilmentState.replace('_', ' ')}
            </p>
          </div></div>
          <a class="btn btn--ghost" href="${base}/shop">Back to the shop</a>
        </div>`
    };
  }

  return {
    title: 'Payment',
    ads: [],
    markup: html`
      <div class="stack">
        <h1 style="margin:0;font-size:24px">Hosted payment page</h1>
        ${notice('info', 'You are on the payment provider\'s page.',
          `In production this is ${order.hostedUrl} — a page Geronimo does not render and cannot read. Choose an outcome to continue the demo.`)}
        <div class="card">
          <div class="card__head"><h2>Order ${order.id}</h2></div>
          <div class="card__body">
            <table class="table--compact">
              <tbody>
                ${order.lines.map((l) => html`<tr><td>${l.name} (${l.variantLabel}) × ${l.quantity}</td><td class="num">${formatMoney(l.unitPriceMinor * l.quantity, order.currency)}</td></tr>`)}
                <tr><th>Total</th><th class="num">${formatMoney(order.totalMinor, order.currency)}</th></tr>
              </tbody>
            </table>
          </div>
          <div class="card__foot row row--end">
            <button class="btn--subtle" data-action="pay-decline" data-order="${order.id}">Simulate decline</button>
            <button data-action="pay-authorise" data-order="${order.id}">Simulate authorised payment</button>
          </div>
        </div>
      </div>`
  };
}

/** The visitor's open cart for this club, created on demand. */
export function currentCart(ctx, tenant, scope) {
  const cartId = visitState.cartByTenant[tenant.id];
  if (!cartId) return null;
  const cart = scope.get('carts', cartId);
  if (!cart || cart.state !== 'open') {
    delete visitState.cartByTenant[tenant.id];
    return null;
  }
  return cart;
}
