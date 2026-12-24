# Tesla Dashboard for Home Assistant

Requires Home Assistant OS (or an existing Supervisor installation), an amd64 or
aarch64 machine, and a working Tesla integration. Home Assistant Container and
Core installations do not support add-ons; use the Unraid/Docker instructions
in the repository instead. This app does not install a Tesla integration.

## Install

1. Open **Settings → Add-ons → Add-on Store → ⋮ → Repositories** (called
   **Apps** in newer Home Assistant versions).
2. Add `https://github.com/Nefus1/tesla-dashboard`.
3. Reload the store, select **Tesla Dashboard**, and choose **Install**.
   The first installation builds a container and needs internet access.
4. In **Configuration**, enter your vehicle information and entity mappings.
   Use YAML mode if optional entity fields are not shown in the form.
5. Start the add-on, enable **Start on boot** and **Show in sidebar**, then
   select **Open Web UI**.

The repository must contain the add-on on its default branch before the normal
repository URL can install it. While reviewing the implementation branch, use
`https://github.com/Nefus1/tesla-dashboard#codex/ha-addon` instead. Back up the add-on before switching
to the default repository after release: repository IDs differ, so configuration
and persisted data may need migration. Waiting for the merge is the simplest option.

## Configuration

Find entity IDs in **Developer Tools → States**. Example (replace the IDs):

```yaml
vehicle_name: My Tesla
vehicle_model: Model Y Long Range AWD
battery_capacity_kwh: 75
electricity_rate: 0.15
currency: USD
temp_unit: F
entities:
  battery: sensor.my_tesla_battery_level
  range: sensor.my_tesla_battery_range
  charging: switch.my_tesla_charge
  charger_connected: binary_sensor.my_tesla_charge_cable
  charge_limit: number.my_tesla_charge_limit
  lock: lock.my_tesla_lock
  climate: climate.my_tesla_climate
services: {}
```

All entity mappings are optional. Use the lowercase suffixes from `.env.example`
without `HA_ENTITY_`, e.g. `seat_heat_driver`, `cabin_temp`, `sentry`, and
`departure_time`. Service overrides work the same way without `HA_SERVICE_`,
e.g. `services: {sentry_on: script.enable_sentry}`. Restart after changing options.
Unmapped controls are disabled; history needs Home Assistant recorder data.

## Authentication and access

No HA URL, long-lived token, or dashboard password is needed. Supervisor supplies
credentials to the backend; they never go to the browser. The add-on accepts HTTP
connections only from Supervisor's ingress address, exposes no host port, and
uses the existing HA login. The sidebar is restricted to administrators by default.
The Core API permission lets this app operate your mapped vehicle entities.

Trip settings and activity are stored in `/data` and included in add-on backups.
Custom vehicle images and appearance preferences remain in the browser.

## Troubleshooting

- **Unavailable values:** check entity IDs and the Tesla integration in HA first.
- **Cannot connect to HA:** check the add-on log, Core availability, and restart.
- **403 on a direct address:** expected; open the app through HA ingress.
- **Installation fails:** check network access to Docker Hub, Alpine repositories,
  and GitHub. Builds fetch a pinned source commit, not an unreviewed moving branch.
- **Missing in store:** reload the store and check the architecture and repository
  branch. Only amd64 and aarch64 are declared.

## Maintaining releases

The add-on Dockerfile pins `DASHBOARD_REF` to the app source commit. When releasing
runtime changes, first commit and push those changes, then update that SHA and
increment the add-on version in `config.yaml`. Both amd64 and aarch64 use the
multi-architecture Node base. Container CI builds on amd64; test installation on
real HA hardware before treating a release as fully validated on both platforms.
