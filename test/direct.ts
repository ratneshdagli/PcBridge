// Offline check of Forwarder direct links (no remote PC needed): node dist/test/direct.js
import * as net from 'net';
import * as core from '../src/core';

const ok = (c: boolean, m: string) => { if (!c) { console.error('FAIL ' + m); process.exit(1); } console.log('ok   ' + m); };
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const echo = (port: number) => new Promise<net.Server>((res) => { const s = net.createServer((c) => c.pipe(c)); s.listen(port, '127.0.0.1', () => res(s)); });
const talk = (port: number) => new Promise<string>((res) => { const c = net.connect(port, '127.0.0.1', () => c.write('ping')); c.on('data', (d) => { res(String(d)); c.destroy(); }); c.on('error', () => res('')); setTimeout(() => res(''), 2000); });

(async () => {
  const R: core.Remote = { ...core.defaultConfig().remotes[0], host: '127.0.0.1', keyPath: 'Z:\\none' } as core.Remote;
  const REM = 18611, LOC = 18612, LOC2 = 18613;
  const srv = await echo(REM);
  const f = new core.Forwarder(); f.direct = () => true;
  await f.start(R, { name: 't', localPort: LOC, remotePort: REM, remoteHost: '127.0.0.1' });
  await sleep(300);
  ok(f.get(LOC)?.state === 'active', 'direct link is active');
  ok((await talk(LOC)) === 'ping', 'bytes flow through the direct link');
  f.stop(LOC); await sleep(100);
  ok(await core.portFree(LOC), 'stop() frees the local port at once (failover can bind it)');
  const m = await f.start(R, { name: 't', localPort: REM, remotePort: REM, remoteHost: '127.0.0.1' }).then(() => 'started', (e) => e.message);
  ok(/already in use/.test(m), 'port conflict gives the same clear error');
  srv.close(); await sleep(100);
  await f.start(R, { name: 't2', localPort: LOC2, remotePort: REM, remoteHost: '127.0.0.1' });
  await sleep(300);
  ok(f.get(LOC2)?.state !== 'active', 'remote port not shared: falls back to ssh (not marked active)');
  f.stopAll(); await sleep(200);
  ok(await core.portFree(LOC2), 'ssh fallback holds no port after stop');
  console.log('direct link checks passed'); process.exit(0);
})();
