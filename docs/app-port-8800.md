# App port 8800: public HTTP and loopback bind

What nmap showed after Postgres/Redis were locked down, why 8800 was still open, and the Compose + UFW fix so only Caddy is public.

## The error

After binding Postgres and Redis to `127.0.0.1`, an external nmap scan still looked like this:

```text
PORT     STATE SERVICE
22/tcp   open  ssh
80/tcp   open  http
443/tcp  open  https
8800/tcp open  sunwebadmin
```

`sunwebadmin` is only nmap’s name for port 8800. The process is the Next.js `app` container.

22 / 80 / 443 are expected (SSH + Caddy). **8800 is not**, once Caddy is serving `https://yourdomain.com`.

Compose originally published:

```yaml
    ports:
      - "${PORT:-8800}:8800"
```

No host IP → Docker binds **`0.0.0.0:8800`**. Same gotcha as 5432: `docker-proxy` NAT rules, often past UFW.

`docs/vps-setup.md` also ran `sudo ufw allow 8800/tcp` so the firewall allowed it on purpose for the first “hit the IP:8800” path.

Result: anyone could open `http://VPS_IP:8800` and skip TLS. Clerk cookies, HSTS on 443, and Caddy do not cover that raw port.

## The fix

Caddy already reverse-proxies to loopback:

```text
yourdomain.com {
    reverse_proxy 127.0.0.1:8800
}
```

Publish the app on loopback only, matching that:

```yaml
    ports:
      - "127.0.0.1:${PORT:-8800}:8800"
```

`HOSTNAME=0.0.0.0` inside the container stays. That is listen-inside-the-container, not “publish on the public NIC.”

The container healthcheck already hits `http://127.0.0.1:8800/api/v1/health` **inside** the app container. Host bind does not affect it.

Apply:

```bash
docker compose up -d app
sudo ufw delete allow 8800/tcp
```

If UFW listed a numbered rule instead of `allow 8800/tcp`:

```bash
sudo ufw status numbered
sudo ufw delete N
```

## Verify

On the VPS:

```bash
sudo ss -lntp | grep 8800
docker ps --format 'table {{.Names}}\t{{.Ports}}'
```

Expect `127.0.0.1:8800->8800/tcp`, not `0.0.0.0:8800`.

From another network:

```bash
nmap -Pn -p 22,80,443,5432,6379,8800 VPS_IP
```

or:

```bash
nc -vz VPS_IP 8800
nc -vz VPS_IP 443
```

Expect:

| Port | State after fix |
|---|---|
| 22 | open |
| 80 | open |
| 443 | open |
| 5432 | filtered / closed |
| 6379 | filtered / closed |
| 8800 | filtered / closed |

`https://yourdomain.com` still works. `http://VPS_IP:8800` must not.

## Why not drop `ports:` entirely?

Caddy runs on the **host**, not on the Compose network. It needs `127.0.0.1:8800` on the VPS. Loopback publish gives Caddy that socket without exposing it on the public IP.

If Caddy were a Compose service on the same Docker network, you could drop host `ports:` and proxy to `app:8800`. This setup uses host Caddy, so keep the `127.0.0.1` mapping.

## Fail checklist

| Symptom | Cause |
|---|---|
| nmap still shows 8800 open | App not recreated, or UFW still allows 8800 |
| Domain 502 after bind change | Caddy pointing at wrong host/port; must be `127.0.0.1:8800` |
| Healthcheck red, site fine | Unrelated; healthcheck is in-container |
| Site dead on 80/443 | Caddy down — do not “fix” by publishing `0.0.0.0:8800` again |
