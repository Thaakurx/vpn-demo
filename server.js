const express = require('express');
const http = require('http');
const WebSocket = require('ws');
const os = require('os');

const app = express();
const server = http.createServer(app);
const wss = new WebSocket.Server({ server });
const PORT = process.env.PORT || 3000;

app.use(express.json());
app.use(express.static('public'));

// --- CPU tracking ---
let prevCpuInfo = os.cpus();
function getCpuUsage() {
  const cpus = os.cpus();
  let totalIdle = 0, totalTick = 0;
  for (let i = 0; i < cpus.length; i++) {
    const prev = prevCpuInfo[i], curr = cpus[i];
    const prevTotal = Object.values(prev.times).reduce((a, b) => a + b, 0);
    const currTotal = Object.values(curr.times).reduce((a, b) => a + b, 0);
    totalTick += currTotal - prevTotal;
    totalIdle += curr.times.idle - prev.times.idle;
  }
  prevCpuInfo = cpus;
  return totalTick ? Math.round(100 - (100 * totalIdle / totalTick)) : 0;
}

// --- Simulated VPN peers ---
const peers = [
  { id: 'p1', name: 'iPhone-Ali',    ip: '10.8.0.2', publicIp: '203.88.142.11', country: 'India',   flag: '🇮🇳', protocol: 'WireGuard', bytesRx: 0, bytesTx: 0, connectedAt: Date.now() - 3600000 },
  { id: 'p2', name: 'Laptop-Work',   ip: '10.8.0.3', publicIp: '154.12.44.88',  country: 'USA',     flag: '🇺🇸', protocol: 'WireGuard', bytesRx: 0, bytesTx: 0, connectedAt: Date.now() - 7200000 },
  { id: 'p3', name: 'Android-Home',  ip: '10.8.0.4', publicIp: '89.207.133.22', country: 'Germany', flag: '🇩🇪', protocol: 'OpenVPN',   bytesRx: 0, bytesTx: 0, connectedAt: Date.now() - 1800000 },
];

// --- Log buffer ---
const logBuffer = [];
const LOG_POOL = [
  msg => `[INFO] Handshake completed for ${randomPeer().name}`,
  msg => `[INFO] DNS query forwarded: ${randomDomain()} → resolved`,
  msg => `[DATA] Encrypted packet from ${randomPeer().ip} (${rand(500,1500)} bytes)`,
  msg => `[INFO] Keepalive received from ${randomPeer().name}`,
  msg => `[WARN] Retransmit timeout for peer ${randomPeer().name}`,
  msg => `[INFO] Route ${randomPeer().ip}/32 active`,
  msg => `[DATA] Traffic forwarded: ${randomPeer().ip} → ${randomPublicIp()}`,
  msg => `[INFO] Certificate verified for ${randomPeer().name}`,
];
function randomPeer()     { return peers[Math.floor(Math.random() * peers.length)]; }
function randomDomain()   { return ['google.com','cloudflare.com','github.com','youtube.com'][Math.floor(Math.random()*4)]; }
function randomPublicIp() { return `${rand(1,254)}.${rand(1,254)}.${rand(1,254)}.${rand(1,254)}`; }
function rand(a, b)       { return Math.floor(Math.random() * (b - a + 1)) + a; }

function addLog(msg) {
  logBuffer.push({ time: new Date().toISOString(), msg });
  if (logBuffer.length > 100) logBuffer.shift();
}
addLog(`[INFO] VPN server started on port ${PORT}`);

// --- Network totals ---
let netRx = 0, netTx = 0;
const cpuHistory = Array(60).fill(0);
const memHistory = Array(60).fill(0);

// --- Broadcast loop (1s) ---
setInterval(() => {
  peers.forEach(p => {
    p.bytesRx += rand(10000, 80000);
    p.bytesTx += rand(5000, 40000);
  });
  netRx += rand(50000, 200000);
  netTx += rand(30000, 120000);

  if (Math.random() > 0.4) {
    const fn = LOG_POOL[Math.floor(Math.random() * LOG_POOL.length)];
    addLog(fn());
  }

  const cpu = getCpuUsage();
  const memUsed = os.totalmem() - os.freemem();
  const memPct = Math.round((memUsed / os.totalmem()) * 100);
  cpuHistory.push(cpu);   cpuHistory.shift();
  memHistory.push(memPct); memHistory.shift();

  const payload = JSON.stringify({
    type: 'update',
    cpu, cpuHistory: [...cpuHistory],
    memPct, memHistory: [...memHistory],
    memory: { total: os.totalmem(), used: memUsed, free: os.freemem() },
    uptime: Math.floor(process.uptime()),
    hostname: os.hostname(),
    netRx, netTx,
    peers: peers.map(p => ({ ...p })),
    logs: logBuffer.slice(-20),
    timestamp: new Date().toISOString(),
  });

  wss.clients.forEach(c => {
    if (c.readyState === WebSocket.OPEN) c.send(payload);
  });
}, 1000);

// --- REST: toggle peer (disconnect / reconnect) ---
app.post('/api/peer/:id/toggle', (req, res) => {
  const peer = peers.find(p => p.id === req.params.id);
  if (!peer) return res.status(404).json({ error: 'not found' });
  peer.active = peer.active === false ? true : false;
  addLog(`[INFO] Peer ${peer.name} ${peer.active === false ? 'disconnected' : 'reconnected'} by admin`);
  res.json({ id: peer.id, active: peer.active !== false });
});

// --- REST: add fake peer ---
app.post('/api/peer/add', (req, res) => {
  const names   = ['MacBook-Pro', 'Win-Desktop', 'Tablet-Guest', 'Pi-Home', 'VPN-Router'];
  const countries = [['Japan','🇯🇵'],['UK','🇬🇧'],['Canada','🇨🇦'],['Brazil','🇧🇷'],['Australia','🇦🇺']];
  const [country, flag] = countries[Math.floor(Math.random() * countries.length)];
  const newPeer = {
    id: `p${Date.now()}`,
    name: names[Math.floor(Math.random() * names.length)] + '-' + rand(10, 99),
    ip: `10.8.0.${rand(5, 254)}`,
    publicIp: randomPublicIp(),
    country, flag,
    protocol: Math.random() > 0.5 ? 'WireGuard' : 'OpenVPN',
    bytesRx: 0, bytesTx: 0,
    connectedAt: Date.now(),
    active: true,
  };
  peers.push(newPeer);
  addLog(`[INFO] New peer connected: ${newPeer.name} (${newPeer.country})`);
  res.json(newPeer);
});

// --- REST: remove peer ---
app.delete('/api/peer/:id', (req, res) => {
  const idx = peers.findIndex(p => p.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'not found' });
  const [removed] = peers.splice(idx, 1);
  addLog(`[WARN] Peer ${removed.name} removed by admin`);
  res.json({ removed: true });
});

app.get('/api/status', (req, res) => {
  res.json({ status: 'online', uptime: Math.floor(process.uptime()), hostname: os.hostname(), timestamp: new Date().toISOString() });
});

server.listen(PORT, '0.0.0.0', () => console.log(`VPN Demo server on http://localhost:${PORT}`));
