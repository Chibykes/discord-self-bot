# Ubuntu VPS setup (Docker, Git, domain)

Target: Ubuntu VPS, **1 vCPU / 1GB RAM**. The `Dockerfile` assumes this size: serial installs, Node heap capped at 768MB during build and 384MB at runtime. **Add swap before the first image build.** Skip swap and `next build` will OOM-kill.

Order: swap → git clone → Docker → `.env` → `docker compose up` → DNS → reverse proxy.

SSH in as root or a sudo user.

## 1. Update and basics

```bash
sudo apt update && sudo apt upgrade -y
sudo apt install -y ca-certificates curl gnupg
```

## 2. Swap (required on 1GB)

2GB swap file. Kernel + dockerd + Node 768MB heap during build need it.

```bash
sudo fallocate -l 2G /swapfile
sudo chmod 600 /swapfile
sudo mkswap /swapfile
sudo swapon /swapfile
echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab
sudo sysctl vm.swappiness=10
echo 'vm.swappiness=10' | sudo tee -a /etc/sysctl.conf
free -h
```

`Swap` should show ~2G.

## 3. Git

```bash
sudo apt install -y git
git --version
```

### Private repo (deploy key)

Run on the VPS:

```bash
ssh-keygen -t ed25519 -C "vps-deploy" -f ~/.ssh/id_ed25519 -N ""
cat ~/.ssh/id_ed25519.pub
```

Paste the public key into GitHub: repo → **Settings → Deploy keys** (read-only). Then:

```bash
git clone git@github.com:YOU/discord-self-bot.git
cd discord-self-bot
```

Replace `YOU/discord-self-bot` with the real remote.

### Public repo

```bash
git clone https://github.com/YOU/discord-self-bot.git
cd discord-self-bot
```

No deploy key needed.

## 4. Docker Engine + Compose plugin

Use the official Docker repo. Avoid Ubuntu’s `docker.io` package.

```bash
sudo install -m 0755 -d /etc/apt/keyrings
sudo curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
sudo chmod a+r /etc/apt/keyrings/docker.asc

echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/ubuntu $(. /etc/os-release && echo "${UBUNTU_CODENAME:-$VERSION_CODENAME}") stable" | sudo tee /etc/apt/sources.list.d/docker.list > /dev/null

sudo apt update
sudo apt install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
```

Run Docker as a non-root user:

```bash
sudo usermod -aG docker "$USER"
newgrp docker
```

Check:

```bash
docker version
docker compose version
docker buildx version
```

**buildx is required.** This `Dockerfile` uses `# syntax=docker/dockerfile:1.7` and pnpm cache mounts.

If `permission denied` on the Docker socket: log out and back in after `usermod -aG docker`.

## 5. Firewall

Compose publishes **8800** (app), **5432** (Postgres), and **6379** (Redis). Close Postgres and Redis to the internet.

```bash
sudo ufw allow OpenSSH
sudo ufw allow 8800/tcp
sudo ufw enable
sudo ufw status
```

Do **not** open 5432 or 6379 in UFW. Compose still binds those ports on the host; UFW blocks inbound from the internet.

Later improvement: drop the `ports:` mappings on `postgres` and `redis` in `docker-compose.yml` so they exist only on the Docker network.

When you add Caddy (section 8), also allow 80 and 443:

```bash
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp
```

## 6. Env and first run

```bash
cp .env.example .env
nano .env
```

Fill real secrets. Compose **rewrites DB and Redis hosts** to `postgres` and `redis` for the `app` and `migrate` services. Keep `POSTGRES_*` in `.env` matching compose.

Useful generators:

```bash
openssl rand -base64 32   # TOKEN_ENCRYPTION_KEY (and similar secrets)
```

First build on 1GB is slow. Serial jobs are already set in the Dockerfile (`JOBS=1`, heap 768).

```bash
docker compose up -d --build
docker compose ps
docker compose logs -f app
```

**First deploy only** — seed defaults (system user, NGN rate, Paystack method, bot price). Migrations already ran via `migrate`; seed is not automatic:

```bash
docker compose run --rm migrate prisma db seed
```

Details and overwrite warning: [db-seed.md](./db-seed.md).

Health check: `http://VPS_IP:8800/api/v1/health`

The app listens on **8800**, not 80.

## 7. Domain: DNS is not enough for https://yourdomain.com

An A record only maps the name to the VPS IP. The browser then hits **port 80** (http) or **443** (https). This compose stack listens on **8800**. There is no nginx/Caddy in the repo.

### What DNS alone gives you

After the A record (and optionally `www`) points at the VPS IP:

```text
http://yourdomain.com:8800
```

That is the same as `http://VPS_IP:8800`. UFW must allow **8800**. Wait for DNS (minutes to hours). Confirm:

```bash
dig yourdomain.com
```

The answer should be the VPS IP.

### What you need for a normal domain visit

A reverse proxy on 80/443 that forwards to `127.0.0.1:8800`, plus TLS.

## 8. Caddy reverse proxy (recommended on 1GB)

```bash
sudo apt install -y caddy
```

`/etc/caddy/Caddyfile`:

```
yourdomain.com {
    reverse_proxy 127.0.0.1:8800
}
```

```bash
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp
sudo systemctl reload caddy
```

Caddy gets a Let’s Encrypt cert if:

- the A record already points at this VPS
- ports 80 and 443 are open
- Cloudflare is **DNS only** (grey cloud) until the first cert works; orange-cloud can block HTTP-01

Then visit `https://yourdomain.com` — no `:8800`.

## 9. App config after the domain is live

Set in `.env`:

```env
NEXT_PUBLIC_APP_URL=https://yourdomain.com
```

Recreate the app container after env changes. `NEXT_PUBLIC_*` values are baked at **build** time. Changing that URL means **rebuild the image**, not only restart:

```bash
docker compose up -d --build app
```

Clerk Dashboard: allowed origins, redirect URLs, and webhook URL:

```text
https://yourdomain.com/api/v1/webhooks/clerk
```

Events: `user.created`, `user.updated`, `user.deleted`.

Paystack webhook: same public host.

Admin mutating requests check `Origin` / `Referer` against `NEXT_PUBLIC_APP_URL`. A mismatch returns 403.

## 10. Checklist

| Step | Need? |
|---|---|
| Swap (~2G) | yes on 1GB RAM |
| Git clone | yes |
| Docker Engine + Compose + buildx | yes |
| UFW: SSH + 8800 | yes |
| UFW: 80 + 443 | when using Caddy |
| A record → VPS IP | for a domain name |
| `http://domain:8800` | DNS + UFW 8800 only |
| `https://domain` (no port) | Caddy + 80/443 + cert |
| Clerk / admin Origin check | `NEXT_PUBLIC_APP_URL` = that https URL |
| Rebuild after `NEXT_PUBLIC_*` change | yes |

## 11. Troubleshooting

| Symptom | Likely cause |
|---|---|
| Build killed / OOM | Swap missing or too small |
| `permission denied` on Docker socket | User not in `docker` group; log out/in |
| Domain opens nothing on port 80 | No reverse proxy; app is on 8800 |
| HTTPS cert fails | DNS not pointing here yet, 80 closed, or Cloudflare orange-cloud |
| Clerk / admin 403 | `NEXT_PUBLIC_APP_URL` still localhost or not rebuilt |
| Health fails | `docker compose logs app` — migrate may have failed first |
