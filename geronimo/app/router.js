/**
 * Hash router.
 *
 * Hash routing keeps the prototype deployable to any static host (including
 * GitHub Pages) while still modelling the real URL structure: a club site lives
 * under its own path segment, exactly as it would under its own domain.
 */

export class Router {
  constructor() {
    this.routes = [];
    this.notFound = () => {};
    this.current = null;
    this._onHash = () => this.resolve();
  }

  /** `pattern` uses `:name` segments and an optional trailing `*`. */
  add(pattern, handler) {
    const segments = pattern.split('/').filter(Boolean);
    this.routes.push({ pattern, segments, handler });
    return this;
  }

  setNotFound(handler) {
    this.notFound = handler;
    return this;
  }

  start() {
    window.addEventListener('hashchange', this._onHash);
    this.resolve();
    return this;
  }

  stop() {
    window.removeEventListener('hashchange', this._onHash);
  }

  static path() {
    const hash = window.location.hash.replace(/^#/, '');
    return hash.startsWith('/') ? hash : `/${hash}`;
  }

  static go(path) {
    const next = path.startsWith('/') ? path : `/${path}`;
    if (window.location.hash === `#${next}`) {
      window.dispatchEvent(new HashChangeEvent('hashchange'));
    } else {
      window.location.hash = next;
    }
  }

  static replace(path) {
    const next = path.startsWith('/') ? path : `/${path}`;
    window.history.replaceState(null, '', `#${next}`);
  }

  resolve() {
    const path = Router.path();
    const [pathname, queryString = ''] = path.split('?');
    const parts = pathname.split('/').filter(Boolean);
    const query = Object.fromEntries(new URLSearchParams(queryString));

    for (const route of this.routes) {
      const params = matchRoute(route.segments, parts);
      if (params) {
        this.current = { pattern: route.pattern, params, query, path };
        route.handler(params, query);
        return;
      }
    }
    this.current = { pattern: null, params: {}, query, path };
    this.notFound(path);
  }
}

function matchRoute(segments, parts) {
  const params = {};
  for (let i = 0; i < segments.length; i += 1) {
    const segment = segments[i];
    if (segment === '*') {
      params.rest = parts.slice(i).join('/');
      return params;
    }
    if (i >= parts.length) return null;
    if (segment.startsWith(':')) params[segment.slice(1)] = decodeURIComponent(parts[i]);
    else if (segment !== parts[i]) return null;
  }
  return segments.length === parts.length ? params : null;
}
