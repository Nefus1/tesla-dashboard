# Running on Unraid

Use this route if your Home Assistant runs as a Docker container, or if you want
the dashboard to run independently of HA. The add-on is simpler on HA OS.
No privileged mode, host networking, or Docker socket access is needed.

From an Unraid terminal with Git and Docker Compose available:

```sh
mkdir -p /mnt/user/appdata/tesla-dashboard
cd /mnt/user/appdata/tesla-dashboard
git clone https://github.com/Nefus1/tesla-dashboard.git source
cd source
cp .env.example .env
mkdir -p ../data
chown 1000:1000 ../data
```

Edit `.env`: set `HA_URL` to HA's reachable LAN address (not `localhost`),
`HA_TOKEN` to a long-lived token created in your HA profile, and map `HA_ENTITY_*`
IDs. Set a separate, long random `DASHBOARD_ACCESS_TOKEN`. Leave `MOCK` unset and
`TRUST_NETWORK` unset. Keep `.env` private and do not commit it.

```sh
docker compose -f deploy/compose.unraid.yaml up -d --build
```

Open `http://UNRAID-IP:4173/?token=YOUR-DASHBOARD-ACCESS-TOKEN` once per browser.
Port 4173 must be free; change the left side of the port mapping if necessary.
The container restarts automatically. Back up `.env` and the sibling `data`
directory using your usual Unraid appdata backup. Do not expose the port directly
to the internet; use your existing VPN or authenticated HTTPS proxy for remote use.

If Docker Compose is not installed, build and run with Docker directly from `source`:

```sh
docker build -t tesla-dashboard:local .
docker run -d --name tesla-dashboard --restart unless-stopped \
  --env-file .env -p 4173:4173 \
  -v /mnt/user/appdata/tesla-dashboard/data:/app/data \
  tesla-dashboard:local
```

This is a locally built image, not a published Community Applications template.
For updates, pull the repository and repeat the Compose build command. With plain
Docker, stop and remove only this container before recreating it with the new image;
the bind-mounted data stays on the host.
