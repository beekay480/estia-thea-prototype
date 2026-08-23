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
  const t = ctx.t;
  const base = `#/c/${tenant.slug}`;
  const products = scope.list('products', (p) => p.state === 'active');
  const ad = sponsorSlot(scope, 'shop_banner', visit, { t });
  const cart = currentCart(ctx, tenant, scope);
  scope.track('page_view', { route: 'shop', referrer: 'internal' });

  return {
    title: 'Shop',
    description: `Official ${tenant.name} merchandise.`,
    ads: [ad],
    markup: html`
      <div class="stack">
        <div class="row row--between">
          <h1 style="margin:0;font-size:24px">${t('shop.heading')}</h1>
          <a class="btn btn--ghost btn--sm" href="${base}/cart">
            ${t('shop.basket')}${cart?.lines.length ? ` · ${formatNumber(cart.lines.reduce((n, l) => n + l.quantity, 0))}` : ''}
          </a>
        </div>
        <div data-ad-index="0">${ad.markup}</div>
        ${products.length
          ? html`<div class="grid grid--3">${products.map((p) => productCard(scope, p, base, tenant, t))}</div>`
          : emptyState(t('shop.none'))}
        <p class="tiny muted" style="margin:0">
          ${t('shop.fulfilment_note', { club: tenant.name })}
        </p>
      </div>`
  };
}

function productCard(scope, product, base, tenant, t) {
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
          ${inStock > 0 ? pill(t('shop.in_stock', { count: formatNumber(inStock) }), 'ok') : pill(t('shop.sold_out'), 'bad')}
        </div>
        <a class="btn btn--block ${inStock ? '' : 'btn--subtle'}" href="${base}/shop/${product.id}"
           ${raw(inStock ? '' : 'aria-disabled="true"')}>${inStock ? t('shop.view_options') : t('shop.sold_out')}</a>
      </div>
    </div>`;
}

export function productView(ctx, tenant, scope, visit, productId) {
  const t = ctx.t;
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
        <a class="small muted" href="${base}/shop">${t('shop.back_to_shop_link')}</a>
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
                  <label for="variant">${t('shop.size')}</label>
                  <select id="variant" name="variantId" required>
                    ${variants.map((v) => html`<option value="${v.id}" ${raw(v.stock ? '' : 'disabled')}>
                      ${v.label}${v.stock ? ` — ${v.stock}` : ` — ${t('shop.sold_out')}`}
                    </option>`)}
                  </select>
                </div>
                <div class="field">
                  <label for="qty">${t('shop.quantity')}</label>
                  <input id="qty" name="quantity" type="number" min="1" max="5" value="1" />
                </div>
                <button type="submit" class="btn--block">${t('shop.add_to_basket')}</button>
              </div>
            </form>
            <p class="tiny muted" style="margin:0">
              ${t('shop.fulfilled_by', { who: product.fulfilledBy === 'partner' ? t('shop.fulfiller_partner') : tenant.name })}${source ? ` (${source.name})` : ''}
            </p>
          </div>
        </div>
      </div>`
  };
}

export function cartView(ctx, tenant, scope, visit) {
  const t = ctx.t;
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
        <h1 style="margin:0;font-size:24px">${t('shop.your_basket')}</h1>
        ${lines.length ? html`
          <div class="card">
            <div class="table-wrap">
              <table>
                <thead><tr><th>${t('shop.col_item')}</th><th>${t('shop.size')}</th><th class="num">${t('shop.col_qty')}</th><th class="num">${t('shop.col_price')}</th><th></th></tr></thead>
                <tbody>
                  ${lines.map((l) => html`
                    <tr>
                      <td>${l.name}</td>
                      <td>${l.variantLabel}</td>
                      <td class="num">${l.quantity}</td>
                      <td class="num">${formatMoney(l.unitPriceMinor * l.quantity, tenant.currency)}</td>
                      <td class="num"><button class="btn--subtle btn--sm" data-action="remove-line" data-variant="${l.variantId}">${t('shop.remove')}</button></td>
                    </tr>`)}
                </tbody>
                <tfoot>
                  <tr><th colspan="3">${t('shop.total')}</th><th class="num">${formatMoney(total, tenant.currency)}</th><th></th></tr>
                </tfoot>
              </table>
            </div>
            <div class="card__foot tiny muted">
              ${t('shop.fee_note', { fee: formatMoney(feeMinor, tenant.currency) })}
            </div>
          </div>

          <form class="card" data-form="checkout">
            <div class="card__head"><h2>${t('shop.delivery_heading')}</h2></div>
            <div class="card__body">
              <div class="field">
                <label for="co-email">${t('shop.email')}</label>
                <input id="co-email" name="email" type="email" required autocomplete="email" />
                <span class="field__hint">${t('shop.email_hint')}</span>
              </div>
              <div class="field">
                <label for="co-name">${t('shop.name')}</label>
                <input id="co-name" name="name" required autocomplete="name" />
              </div>
              <div class="field">
                <label for="co-address">${t('shop.address')}</label>
                <textarea id="co-address" name="address" required autocomplete="street-address" style="min-height:80px"></textarea>
              </div>
              ${notice('info', t('shop.hosted_title'), t('shop.hosted_body'))}
            </div>
            <div class="card__foot row row--end">
              <button type="submit">${t('shop.continue_payment', { total: formatMoney(total, tenant.currency) })}</button>
            </div>
          </form>` : html`
          ${emptyState(t('shop.empty_basket'))}
          <a class="btn btn--ghost" href="${base}/shop">${t('shop.browse')}</a>`}
      </div>`
  };
}

/**
 * The hosted-checkout stand-in. It renders the state a provider page would own —
 * and deliberately contains no card fields, because none exist anywhere in this
 * codebase. Authorise or decline drives the same webhook path production uses.
 */
export function checkoutView(ctx, tenant, scope, visit, orderId) {
  const t = ctx.t;
  const order = scope.get('orders', orderId);
  if (!order) return { title: 'Payment', ads: [], markup: emptyState('That order is not available.') };
  const base = `#/c/${tenant.slug}`;

  if (order.paymentState !== 'pending') {
    return {
      title: 'Order',
      ads: [],
      markup: html`
        <div class="stack">
          <h1 style="margin:0;font-size:24px">${t('shop.order_ref', { id: order.id })}</h1>
          ${order.paymentState === 'authorised'
            ? notice('ok', t('shop.authorised_title'), t('shop.authorised_body', {
                fulfiller: order.fulfilledBy === 'partner' ? t('shop.fulfiller_partner') : tenant.name,
                email: order.contactEmail }))
            : notice('bad', t('shop.declined_title'), t('shop.declined_body'))}
          <div class="card"><div class="card__body">
            <table class="table--compact">
              <tbody>
                ${order.lines.map((l) => html`<tr><td>${l.name} (${l.variantLabel}) × ${l.quantity}</td><td class="num">${formatMoney(l.unitPriceMinor * l.quantity, order.currency)}</td></tr>`)}
                <tr><th>${t('shop.total')}</th><th class="num">${formatMoney(order.totalMinor, order.currency)}</th></tr>
              </tbody>
            </table>
            <p class="tiny muted" style="margin:12px 0 0">
              Payment reference <span class="mono">${order.paymentRef}</span> ·
              fulfilment: ${order.fulfilmentState.replace('_', ' ')}
            </p>
          </div></div>
          <a class="btn btn--ghost" href="${base}/shop">${t('shop.back_to_shop')}</a>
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
                <tr><th>${t('shop.total')}</th><th class="num">${formatMoney(order.totalMinor, order.currency)}</th></tr>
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
