'use strict';
// Talks to the local PC Bridge service (same origin, 127.0.0.1). Same shape the old Electron preload exposed: api.call / api.on.
// The event stream is closed while the window is hidden: a minimized/frozen page otherwise queues hours of updates and
// replays them all ("fast-forward") when it is shown again. On reconnect the service sends the current status at once.
const subs = [];
let es = null;
function connect() {
  if (es) return;
  es = new EventSource('/events');
  for (const [ev, h] of subs) es.addEventListener(ev, h);
}
function disconnect() { if (es) { es.close(); es = null; } }
document.addEventListener('visibilitychange', () => (document.hidden ? disconnect() : connect()));
connect();
window.api = {
  call: async (ch, ...a) => {
    try { return await (await fetch('/api/' + encodeURIComponent(ch), { method: 'POST', body: JSON.stringify(a) })).json(); }
    catch (e) { return { ok: false, error: 'PC Bridge service is not reachable (' + e.message + '). Start PC-Bridge.vbs again.' }; }
  },
  on: (ev, cb) => { const h = (m) => cb(JSON.parse(m.data)); subs.push([ev, h]); if (es) es.addEventListener(ev, h); },
};
