import { ENTITY_KEYS, SERVICE_KEYS } from './config.js';

/** Translate Supervisor options without accepting arbitrary process environment overrides. */
export function addonEnvironment(options, token) {
  if (!token) throw new Error('Supervisor token missing; run this entry point as a Home Assistant add-on.');
  const env = {
    HOST: '0.0.0.0', PORT: '8099', DATA_DIR: '/data',
    HA_URL: 'http://supervisor/core', HA_TOKEN: token,
    HA_INGRESS: '1', TRUST_NETWORK: '1', MOCK: '0'
  };
  const fields = { vehicle_name: 'VEHICLE_NAME', vehicle_model: 'VEHICLE_MODEL', battery_capacity_kwh: 'BATTERY_CAPACITY_KWH', electricity_rate: 'ELECTRICITY_RATE', currency: 'CURRENCY', temp_unit: 'TEMP_UNIT' };
  for (const [key, name] of Object.entries(fields)) if (options[key] != null) env[name] = String(options[key]);
  for (const suffix of Object.values(ENTITY_KEYS)) {
    const value = options.entities?.[suffix.toLowerCase()];
    if (value) env[`HA_ENTITY_${suffix}`] = String(value);
  }
  for (const suffix of SERVICE_KEYS) {
    const value = options.services?.[suffix.toLowerCase()];
    if (value) env[`HA_SERVICE_${suffix}`] = String(value);
  }
  return env;
}

export function isIngressPeer(address) {
  return address === '172.30.32.2' || address === '::ffff:172.30.32.2';
}
