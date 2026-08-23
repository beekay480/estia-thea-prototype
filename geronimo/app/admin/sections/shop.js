/**
 * Shop, orders and payment reconciliation.
 *
 * Acceptance proof: "No raw card storage; order/payment reconcile; overselling
 * controlled; Geronimo fee visible." The reconciliation table is the proof —
 * it compares the platform's order state against the provider's session state
 * and against the fee ledger, and fails loudly when they disagree.
 */

import { html, raw, formatDate, formatNumber, formatMoney } from '../../dom.js';
import { pill, notice, emptyState, statCard } from '../../components.js';
import { pageHeader } from '../shell.js';
import { salesSummary, reconcile, variantsFor, FULFILMENT_STATES } from '../../../core/services/commerce.js';

export function shopSection(ctx, scope, tenant) {
  const summary = salesSummary(scope);
  const orders = scope.list('orders').sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  const products = scope.list('products');
  const check = reconcile(scope, ctx.platform.providers);
  const canManageProducts = scope.can('product.manage');
  const canRefund = scope.can('finance.manage');

  return html`
    ${pageHeader('Shop & orders',
      `${tenant.name} or its named partner is merchant and fulfiller. Geronimo holds the catalogue, the order state and the fee — never the card.`,
      scope.can('report.export') ? html`<button class="btn--ghost btn--sm" data-action="export-stock">Export stock</button>` : null)}

    <div class="stat-grid" style="margin-bottom:18px">
      ${statCard('Orders', formatNumber(summary.orders), summary.conversionPct === null ? 'No checkouts yet' : `${summary.conversionPct}% of checkouts`)}
      ${statCard('GMV', formatMoney(summary.gmvMinor, tenant.currency), `Net ${formatMoney(summary.netGmvMinor, tenant.currency)}`)}
      ${statCard('Geronimo fee', formatMoney(summary.feeMinor, tenant.currency), '2.5% of order value')}
      ${statCard('Awaiting fulfilment', formatNumber(summary.unfulfilled), 'Club or partner action')}
    </div>

    ${check.ok
      ? notice('ok', 'Orders, payments and fees reconcile', `${check.rows.length} order${check.rows.length === 1 ? '' : 's'} checked against the payment provider and the fee ledger.`)
      : notice('bad', `${check.mismatches.length} order(s) do not reconcile`, 'Order state, provider state and the fee ledger disagree. Investigate before settlement.')}

    <div class="grid grid--main" style="margin-top:18px">
      <div class="stack">
        <div class="card">
          <div class="card__head"><h2>Orders</h2></div>
          <div class="table-wrap">
            <table>
              <thead><tr><th>Order</th><th>Placed</th><th class="num">Total</th><th class="num">Fee</th><th>Payment</th><th>Fulfilment</th><th></th></tr></thead>
              <tbody>
                ${orders.length ? orders.map((order) => html`
                  <tr>
                    <td class="mono tiny">${order.id}<div class="tiny muted">${order.lines.map((l) => `${l.name} × ${l.quantity}`).join(', ')}</div></td>
                    <td class="small">${formatDate(order.createdAt)}</td>
                    <td class="num">${formatMoney(order.totalMinor, order.currency)}</td>
                    <td class="num">${order.paymentState === 'authorised' || order.paymentState === 'partially_refunded' ? formatMoney(order.feeMinor, order.currency) : '—'}</td>
                    <td>${paymentBadge(order.paymentState)}</td>
                    <td>
                      ${order.paymentState === 'authorised' || order.paymentState === 'partially_refunded' ? html`
                        <select data-change="set-fulfilment" data-order="${order.id}" style="min-height:34px;font-size:13px">
                          ${FULFILMENT_STATES.map((s) => html`<option value="${s}" ${raw(s === order.fulfilmentState ? 'selected' : '')}>${s.replace('_', ' ')}</option>`)}
                        </select>` : html`<span class="small muted">${order.fulfilmentState.replace('_', ' ')}</span>`}
                    </td>
                    <td class="num">
                      ${canRefund && order.paymentState === 'authorised'
                        ? html`<button class="btn--subtle btn--sm" data-action="refund-order" data-order="${order.id}" data-amount="${order.totalMinor}">Refund</button>`
                        : ''}
                    </td>
                  </tr>`) : html`<tr><td colspan="7">${emptyState('No orders yet.')}</td></tr>`}
              </tbody>
            </table>
          </div>
        </div>

        <div class="card">
          <div class="card__head"><h2>Reconciliation</h2><span class="spacer"></span>
            ${check.ok ? pill('All reconciled', 'ok') : pill(`${check.mismatches.length} mismatched`, 'bad')}</div>
          <div class="table-wrap">
            <table>
              <thead><tr><th>Order</th><th>Platform state</th><th>Provider state</th><th class="num">Fee ledger</th><th class="num">Expected</th><th></th></tr></thead>
              <tbody>
                ${check.rows.map((row) => html`
                  <tr>
                    <td class="mono tiny">${row.orderId}</td>
                    <td>${row.paymentState}</td>
                    <td>${row.providerState}</td>
                    <td class="num">${formatMoney(row.feeLedgerMinor, tenant.currency)}</td>
                    <td class="num">${formatMoney(row.expectedFeeMinor, tenant.currency)}</td>
                    <td>${row.ok ? pill('OK', 'ok') : pill('Mismatch', 'bad')}</td>
                  </tr>`)}
              </tbody>
            </table>
          </div>
          <div class="card__foot tiny muted">
            No card number, expiry or security code exists anywhere in this system. The platform holds a
            payment reference and a state; the provider holds the instrument.
          </div>
        </div>
      </div>

      <div class="stack">
        <div class="card">
          <div class="card__head"><h2>Catalogue</h2></div>
          <div class="card__body">
            <table class="table--compact">
              <thead><tr><th>Product</th><th class="num">Price</th><th class="num">Stock</th></tr></thead>
              <tbody>
                ${products.map((p) => {
                  const variants = variantsFor(scope, p.id);
                  const stock = variants.reduce((n, v) => n + v.stock, 0);
                  return html`
                    <tr>
                      <td>${p.name}<div class="tiny muted">${p.fulfilledBy === 'partner' ? 'Partner fulfilled' : 'Club fulfilled'}</div></td>
                      <td class="num">${formatMoney(p.priceMinor, p.currency)}</td>
                      <td class="num">${formatNumber(stock)}${stock === 0 ? html`<div class="tiny" style="color:var(--bad)">sold out</div>` : ''}</td>
                    </tr>`;
                })}
              </tbody>
            </table>
          </div>
        </div>

        ${canManageProducts ? html`
          <form class="card" data-form="create-product">
            <div class="card__head"><h2>Add a product</h2></div>
            <div class="card__body">
              <div class="field"><label for="pr-name">Name</label><input id="pr-name" name="name" required /></div>
              <div class="field"><label for="pr-desc">Description</label><input id="pr-desc" name="description" /></div>
              <div class="field">
                <label for="pr-price">Price (minor units)</label>
                <input id="pr-price" name="priceMinor" type="number" min="1" required value="4500" />
                <span class="field__hint">In ${tenant.currency} cents. 4500 = ${formatMoney(4500, tenant.currency)}.</span>
              </div>
              <div class="field">
                <label for="pr-ful">Fulfilled by</label>
                <select id="pr-ful" name="fulfilledBy"><option value="club">The club</option><option value="partner">A fulfilment partner</option></select>
              </div>
              <div class="field">
                <label for="pr-variants">Variants</label>
                <input id="pr-variants" name="variants" value="S:10, M:10, L:10" />
                <span class="field__hint">Label:stock, comma separated.</span>
              </div>
            </div>
            <div class="card__foot row row--end"><button type="submit">Add product</button></div>
          </form>` : ''}

        <div class="card">
          <div class="card__head"><h2>Inventory sources</h2></div>
          <div class="card__body">
            ${scope.list('inventorySources').map((s) => html`
              <div class="row row--between" style="padding:6px 0;border-bottom:1px solid var(--line)">
                <span>${s.name}</span>${pill(s.kind, 'ghost')}
              </div>`)}
            <p class="tiny muted" style="margin:10px 0 0">
              Export stock as ${(scope.list('inventorySources')[0]?.exportFormat ?? 'csv').toUpperCase()} for the fulfilment
              source using the button above. Geronimo does not hold inventory or become merchant of record.
            </p>
          </div>
        </div>
      </div>
    </div>`;
}

function paymentBadge(state) {
  const map = {
    pending: ['Pending', 'warn'],
    authorised: ['Paid', 'ok'],
    declined: ['Declined', 'bad'],
    refunded: ['Refunded', 'ghost'],
    partially_refunded: ['Part refunded', 'warn']
  };
  const [label, kind] = map[state] ?? [state, 'ghost'];
  return pill(label, kind);
}
