# WebRTC ICE & TURN Configuration

Voice chat connects browser-to-browser (WebRTC). STUN is enough for most users, but on many
mobile networks (CGNAT), campus and office networks a **TURN relay** is needed. Miloo serves ICE
servers from one backend endpoint, so credentials never reach the client code:

```http
GET /api/ice-servers
-> { "iceServers": [...], "hasTurn": true, "turnProvider": "cloudflare" }
```

`turnProvider` is `cloudflare`, `coturn` or `null` (STUN only).

## 1. Recommended: Cloudflare Realtime TURN (free tier, no credit card to start)

1. Cloudflare dashboard -> **Realtime** -> **TURN Server** -> create a TURN key.
2. Save the **Key ID** and the **secret** (the secret is shown only once).
3. Set these on the backend host (Render), **not** on the frontend host (Vercel):

| Variable | Value |
| :--- | :--- |
| `TURN_KEY_ID` | Key ID |
| `TURN_KEY_API_TOKEN` | Key secret |

The server asks Cloudflare for 24h credentials, keeps them for 6h, shares one request between
concurrent users, retries at most every 30s during an outage, and reuses the last credentials for
up to 20h if Cloudflare is unreachable. If Cloudflare cannot be reached at all, it falls back to
coturn (if configured) and then to STUN only, so the site keeps working.

## 2. Optional fallback: self-hosted coturn

Open source, but you need a server with a public IP. See `docs/turn/README.md` and
`docs/turn/setup.sh`. Variables: `TURN_HOST`, `TURN_SECRET`, optional `TURN_TLS=1`.
Cloudflare is used first whenever both are configured.

## 3. STUN

`STUN_URLS` (comma-separated) overrides the default public STUN list.

## 4. Verifying TURN

1. `https://<backend>/api/ice-servers` must show `"hasTurn": true`.
2. Open two browsers on `https://miloo.chat/chat?forceRelay=1`. This makes the browser use **only**
   relay candidates, so if voice connects, TURN works.
3. Optional: `chrome://webrtc-internals` -> the selected candidate pair shows `relay`.

Cost control: Cloudflare's free allowance is 1,000 GB per month shared across its Realtime
products; set a usage notification in the Cloudflare dashboard.
