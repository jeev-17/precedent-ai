import { invoke, router } from '@forge/bridge';

// api.getOverview(), api.searchDecisions({...}) ... each maps to a resolver in src/index.js
export const api = new Proxy({}, { get: (_, fn) => (payload) => invoke(fn, payload) });

export const openUrl = (url) => { if (url) router.open(url).catch(() => window.open(url, '_blank')); };
