# Self-hosted TURN (coturn) for Miloo voice chat

> Optional fallback. The default relay is Cloudflare Realtime TURN (see `docs/TURN.md`).
> The server uses Cloudflare first and this coturn only if Cloudflare is not configured or unreachable.

Open source, no per-GB fees. Runs on any Ubuntu VM with a public IP
(e.g. Oracle Cloud Always Free, Mumbai/Hyderabad region).

1. Create the VM, note its public IP. In the cloud firewall (Security List) allow ingress:
   UDP 3478, TCP 3478, TCP 5349, TCP 443, UDP 49152-65535.
2. DNS: add an `A` record `turn.miloo.chat` -> VM public IP. Keep it DNS-only (grey cloud) if on Cloudflare.
3. On the VM: `export TURN_SECRET="$(openssl rand -hex 32)"; export TURN_REALM=turn.miloo.chat; bash setup.sh`
4. Render env vars: `TURN_HOST=turn.miloo.chat`, `TURN_SECRET=<same secret>`.
5. Check `https://<server>/api/ice-servers` returns `"hasTurn": true`.
6. Optional TLS (for networks that only allow 443): `sudo apt install certbot`,
   `sudo certbot certonly --standalone -d turn.miloo.chat`, re-run `setup.sh`, then set `TURN_TLS=1` on Render.
