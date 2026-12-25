// نقل الرسائل بين الهاتفين: واجهة واحدة بتنفيذين (محلي للتبويبين، وPeerJS للهاتفين).
// الواجهة: { host() → Promise<code>, join(code), send(msg), onMessage(fn), onStatus(fn), close() }

// 32 حرفاً بلا المتشابهة: لا 0 ولا O ولا 1 ولا I
export const ROOM_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const ROOM_LENGTH = 5;

export function makeRoomCode() {
  let code = '';
  for (let i = 0; i < ROOM_LENGTH; i++) {
    code += ROOM_ALPHABET[Math.floor(Math.random() * ROOM_ALPHABET.length)];
  }
  return code;
}

function isValidCode(code) {
  const c = String(code || '').toUpperCase();
  return c.length === ROOM_LENGTH && [...c].every((ch) => ROOM_ALPHABET.includes(ch));
}

function createListeners() {
  const messageFns = [];
  const statusFns = [];
  return {
    messageFns,
    statusFns,
    message(msg) { for (const fn of messageFns) fn(msg); },
    status(state, text) { for (const fn of statusFns) fn({ state, text }); }
  };
}

// تنفيذ محلي عبر BroadcastChannel: تبويبان على نفس المتصفح.
export function createLocalTransport() {
  const myId = Math.random().toString(36).slice(2);
  const listeners = createListeners();
  let channel = null;
  let closed = false;

  function openChannel(code) {
    channel = new BroadcastChannel('spell-duel-' + code);
    channel.onmessage = (e) => {
      const data = e.data;
      if (!data || data.from === myId) return;
      if (data.__sd === 'join') {
        listeners.status('connected', 'متصل');
        channel.postMessage({ __sd: 'joined', from: myId });
        return;
      }
      if (data.__sd === 'joined') {
        listeners.status('connected', 'متصل');
        return;
      }
      listeners.message(data.msg);
    };
  }

  return {
    host() {
      const code = makeRoomCode();
      openChannel(code);
      listeners.status('waiting', `الغرفة ${code} — بانتظار الخصم`);
      return Promise.resolve(code);
    },
    join(code) {
      if (!isValidCode(code)) return Promise.reject(new Error('رمز الغرفة غير صالح'));
      openChannel(String(code).toUpperCase());
      channel.postMessage({ __sd: 'join', from: myId });
      listeners.status('waiting', 'جاري الاتصال بالغرفة...');
      return Promise.resolve();
    },
    send(msg) {
      if (!channel || closed) return;
      channel.postMessage({ from: myId, msg });
    },
    onMessage(fn) { listeners.messageFns.push(fn); },
    onStatus(fn) { listeners.statusFns.push(fn); },
    close() {
      if (closed) return;
      closed = true;
      if (channel) { channel.close(); channel = null; }
      listeners.status('disconnected', 'انقطع الاتصال');
    }
  };
}

const PEER_PREFIX = 'spell-duel-';
const PEER_CDN = 'https://unpkg.com/peerjs@1.5.5/dist/peerjs.min.js';

// تنفيذ عبر PeerJS (WebRTC): هاتفان على الشبكة. يحتاج تحميل سكربت PeerJS من CDN.
export function createPeerTransport() {
  const listeners = createListeners();
  let peer = null;
  let conn = null;
  let closed = false;

  function wireConn(c) {
    conn = c;
    c.on('open', () => listeners.status('connected', 'متصل'));
    c.on('data', (data) => {
      if (data && typeof data === 'object') listeners.message(data);
    });
    c.on('close', () => {
      if (!closed) listeners.status('disconnected', 'انقطع الاتصال');
    });
    c.on('error', () => {
      if (!closed) listeners.status('disconnected', 'خطأ في الاتصال');
    });
  }

  return {
    host() {
      return new Promise((resolve, reject) => {
        if (typeof window === 'undefined' || !window.Peer) {
          reject(new Error('PeerJS غير محمّل'));
          return;
        }
        const attempt = (n) => {
          const code = makeRoomCode();
          const p = new window.Peer(PEER_PREFIX + code);
          peer = p;
          p.on('open', () => {
            listeners.status('waiting', `الغرفة ${code} — بانتظار الخصم`);
            resolve(code);
          });
          p.on('connection', (c) => wireConn(c));
          p.on('disconnected', () => {
            if (!closed) listeners.status('disconnected', 'انقطع الاتصال');
          });
          p.on('error', (err) => {
            if (err && err.type === 'unavailable-id' && n < 4) {
              p.destroy();
              attempt(n + 1);
              return;
            }
            listeners.status('disconnected', 'تعذّر الاتصال بالخادم');
            reject(err);
          });
        };
        attempt(0);
      });
    },
    join(code) {
      return new Promise((resolve, reject) => {
        if (typeof window === 'undefined' || !window.Peer) {
          reject(new Error('PeerJS غير محمّل'));
          return;
        }
        if (!isValidCode(code)) {
          reject(new Error('رمز الغرفة غير صالح'));
          return;
        }
        listeners.status('waiting', 'جاري الاتصال بالغرفة...');
        const p = new window.Peer();
        peer = p;
        p.on('open', () => {
          const c = p.connect(PEER_PREFIX + String(code).toUpperCase(), { reliable: true });
          wireConn(c);
          c.on('open', () => resolve());
        });
        p.on('error', (err) => {
          listeners.status('disconnected', 'تعذّر الاتصال بالغرفة');
          reject(err);
        });
      });
    },
    send(msg) {
      if (closed || !conn || !conn.open) return;
      conn.send(msg);
    },
    onMessage(fn) { listeners.messageFns.push(fn); },
    onStatus(fn) { listeners.statusFns.push(fn); },
    close() {
      if (closed) return;
      closed = true;
      if (conn && conn.open) conn.close();
      conn = null;
      if (peer && !peer.destroyed) peer.destroy();
      peer = null;
      listeners.status('disconnected', 'انقطع الاتصال');
    }
  };
}
