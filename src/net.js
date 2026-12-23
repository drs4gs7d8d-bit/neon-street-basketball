const PREFIX = 'neonhoops-v1-';
const TIMEOUT = 8000;

function peerOptions() {
  // ?peerserver=localhost:9000 points at a local pairing server for testing.
  const m = /^(localhost|127\.0\.0\.1):(\d+)$/.exec(new URLSearchParams(location.search).get('peerserver') || '');
  return m ? {host: m[1], port: +m[2], path: '/', secure: false} : {};
}

function wrap(peer, conn, h) {
  let last = Date.now(), dead = false;
  const lost = () => { if (dead) return; dead = true; clearInterval(timer); peer.destroy(); h.close(); };
  const timer = setInterval(() => {
    if (Date.now() - last > TIMEOUT) return lost();
    if (conn.open) conn.send({ping: 1});
  }, 1000);
  conn.on('data', d => { last = Date.now(); if (!d.ping) h.data(d); });
  conn.on('close', lost); conn.on('error', lost);
  return {send: d => !dead && conn.open && conn.send(d)};
}

export function host(h, tries = 0) {
  const code = String(Math.floor(1000 + Math.random() * 9000));
  const peer = new window.Peer(PREFIX + code, peerOptions());
  let taken = false;
  peer.on('open', () => h.code(code));
  peer.on('connection', conn => {
    if (taken) return conn.on('open', () => conn.close());
    taken = true;
    conn.on('open', () => h.open(wrap(peer, conn, h)));
  });
  peer.on('error', e => {
    if (e.type === 'unavailable-id' && tries < 5) { peer.destroy(); host(h, tries + 1); }
    else if (!taken) h.fail('连不上配对服务，请检查网络后重试');
  });
}

export function join(code, h) {
  const peer = new window.Peer(peerOptions());
  let done = false;
  const fail = msg => { if (done) return; done = true; clearTimeout(timer); peer.destroy(); h.fail(msg); };
  const timer = setTimeout(() => fail('连接超时。两边换个网络（比如都用手机流量或同一个 Wi-Fi）再试'), 15000);
  peer.on('open', () => {
    const conn = peer.connect(PREFIX + code, {reliable: true});
    conn.on('open', () => { if (done) return; done = true; clearTimeout(timer); h.open(wrap(peer, conn, h)); });
  });
  peer.on('error', e => fail(e.type === 'peer-unavailable' ? '找不到这个房间，请核对房间号' : '连不上，请检查网络后重试'));
}
