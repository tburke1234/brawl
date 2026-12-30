// The watch screen. The player's game sends where everything is, about 20 times a second, straight to whoever has the code.
// It only ever sends the cheerful half: no monster, no dark, no jumpscare. The watchers never even get told.
const ROOM = 'five-silly-rounds-v1-', LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ', OPTS = () => window.PEER_OPTS || {};
export const clean = s => String(s).toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4);
const library = async () => { if (!window.Peer) await new Promise((yes, no) => { const s = document.createElement('script'); s.src = './vendor/peerjs.min.js'; s.onload = yes; s.onerror = () => no(Error('no library')); document.head.append(s); }); };
export class Caster {
  constructor(changed) { this.changed = changed; this.code = ''; this.lines = new Set(); this.state = 'off'; }
  async open(tries = 0) {
    this.set('making'); try { await library(); } catch { return this.set('error'); } const c = Array.from(crypto.getRandomValues(new Uint32Array(4)), n => LETTERS[n % LETTERS.length]).join(''), p = this.peer = new window.Peer(ROOM + c, OPTS());
    p.on('open', () => { this.code = c; this.set('open'); }); p.on('connection', q => { q.on('open', () => { if (this.lines.size >= 12) return q.close(); this.lines.add(q); this.hello = true; this.set('open'); }); q.on('close', () => { this.lines.delete(q); this.set('open'); }); q.on('error', () => this.lines.delete(q)); });
    p.on('disconnected', () => setTimeout(() => { if (!p.destroyed) p.reconnect(); }, 1500)); p.on('error', e => { if (e.type === 'unavailable-id' && tries < 4) { p.destroy(); this.open(tries + 1); } else if (!this.code) this.set('error'); });
  }
  set(s) { this.state = s; this.changed?.(this); }
  send(m) { for (const q of this.lines) { try { if (q.open && !(q.dataChannel?.bufferedAmount > 60000)) q.send(m); } catch { /* the next one gets through */ } } }
}
export async function watch(code, hear, note) {
  try { await library(); } catch { return note('The online part could not load. Check your internet and try again.'); } const p = new window.Peer(OPTS()), stop = setTimeout(() => note('Could not find that game. Check the letters and try again.', true), 15000); let live = false;
  p.on('open', () => { const q = p.connect(ROOM + code, { reliable: false, serialization: 'json' }); q.on('open', () => { live = true; clearTimeout(stop); note(''); }); q.on('data', m => { if (m && typeof m === 'object') hear(m); }); q.on('close', () => { if (live) note('The game ended. Type a new code to watch again.', true); }); });
  p.on('error', e => { if (live) return; clearTimeout(stop); note(e.type === 'peer-unavailable' ? `There is no game with the code ${code}. Check the letters.` : 'Could not connect. Check your internet and try again.', true); }); return p;
}
