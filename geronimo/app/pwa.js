/**
 * Progressive web app wiring: install the service worker, and tell the user the
 * truth about their connection.
 *
 * Match day is the moment the network is worst and the product matters most, so
 * the app has to be honest about what it can still do. When the connection drops
 * the shell keeps working from cache and the user is told that live updates have
 * paused — rather than a match centre that silently stops arriving and looks
 * simply broken.
 */

import { isEmbedded } from './dom.js';

let registration = null;

export function initPwa() {
  mountConnectionBar();
  registerServiceWorker();
}

/**
 * Registered only where it can actually work: a document with a manifest, served
 * over a secure context, not inside another page's frame. The single-file build
 * and the published artifact are neither, and attempting it there would only
 * produce a failed request and a console error.
 */
async function registerServiceWorker() {
  if (!('serviceWorker' in navigator)) return;
  if (isEmbedded()) return;
  if (!document.querySelector('link[rel="manifest"]')) return;
  if (!window.isSecureContext) return;

  try {
    registration = await navigator.serviceWorker.register('sw.js', { scope: './' });

    // A waiting worker means a newer version is installed and ready.
    if (registration.waiting) offerUpdate(registration.waiting);
    registration.addEventListener('updatefound', () => {
      const installing = registration.installing;
      if (!installing) return;
      installing.addEventListener('statechange', () => {
        // controller present ⇒ this is an update, not the first install.
        if (installing.state === 'installed' && navigator.serviceWorker.controller) {
          offerUpdate(installing);
        }
      });
    });
  } catch {
    /* No offline support on this host. The app still works online. */
  }
}

/**
 * An update is offered, never forced. Reloading underneath a match operator who
 * is mid-event would lose their input; they choose the moment.
 */
function offerUpdate(worker) {
  const bar = document.getElementById('updateBar');
  if (!bar) return;
  bar.hidden = false;
  bar.querySelector('button').onclick = () => {
    worker.postMessage('SKIP_WAITING');
    navigator.serviceWorker.addEventListener('controllerchange', () => window.location.reload(), { once: true });
  };
}

function mountConnectionBar() {
  const bar = document.getElementById('connectionBar');
  if (!bar) return;

  const paint = () => {
    const offline = !navigator.onLine;
    bar.hidden = !offline;
    document.documentElement.dataset.connection = offline ? 'offline' : 'online';
  };

  window.addEventListener('online', paint);
  window.addEventListener('offline', paint);
  paint();
}

/** True when the page is being served by a service worker, i.e. it works offline. */
export function isOfflineCapable() {
  return Boolean(navigator.serviceWorker?.controller);
}
