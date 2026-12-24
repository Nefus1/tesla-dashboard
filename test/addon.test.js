import { test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { addonEnvironment, isIngressPeer } from '../server/addon-config.js';
import { buildConfig } from '../server/config.js';
import { HaClient } from '../server/ha-client.js';
import { startDashboard, silent } from './helpers.js';

test('Supervisor options map entities and services, fail closed without a token', () => {
  assert.throws(() => addonEnvironment({}, ''), /token missing/);
  const env = addonEnvironment({ vehicle_name: 'My car', entities: { battery: 'sensor.car_battery' }, services: { sentry_on: 'script.sentry' }, MOCK: '1', HA_URL: 'http://untrusted' }, 'supervisor-token');
  const config = buildConfig(env);
  assert.equal(config.mock, false);
  assert.equal(config.ingress, true);
  assert.equal(config.haUrl, 'http://supervisor/core');
  assert.equal(config.haToken, 'supervisor-token');
  assert.equal(config.entities.battery, 'sensor.car_battery');
  assert.equal(config.services.sentryOn, 'script.sentry');
  assert.equal(config.vehicle.name, 'My car');
});

test('ingress admits only the Supervisor peer, not spoofed headers', async () => {
  assert.equal(isIngressPeer('172.30.32.2'), true);
  assert.equal(isIngressPeer('::ffff:172.30.32.2'), true);
  assert.equal(isIngressPeer('127.0.0.1'), false);
  const { app, base } = await startDashboard({ HA_INGRESS: '1', MOCK: '1' });
  try {
    const res = await fetch(base + '/api/state', { headers: { 'x-forwarded-for': '172.30.32.2', 'x-ingress-path': '/fake' } });
    assert.equal(res.status, 403);
  } finally { await app.stop(); }
});

test('HA REST requests retain the Supervisor core prefix', async () => {
  const seen = [];
  const server = http.createServer((req, res) => { seen.push(req.url); res.setHeader('Content-Type', 'application/json'); res.end('[]'); });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  try {
    const client = new HaClient(buildConfig({ HA_URL: `http://127.0.0.1:${server.address().port}/core`, HA_TOKEN: 'test' }), silent);
    await client.getStates();
    await client.callService('switch', 'turn_on', { entity_id: 'switch.test' });
    assert.deepEqual(seen, ['/core/api/states', '/core/api/services/switch/turn_on']);
  } finally { await new Promise(resolve => server.close(resolve)); }
});

test('HA WebSocket requests retain the Supervisor core prefix', async () => {
  const client = new HaClient(buildConfig({ HA_URL: 'http://supervisor/core', HA_TOKEN: 'test' }), silent, { resolveHosts: false });
  assert.equal(String(await client.socketUrl()), 'ws://supervisor/core/api/websocket');
});
