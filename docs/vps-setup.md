# Ubuntu VPS setup (Docker pull + GitHub Actions)

Target: Ubuntu VPS, **1 vCPU / 1GB RAM**. Images are **built in GitHub Actions** and pulled from GHCR. The VPS does not run `docker build` / `next build`.

Order: swap → Docker → clone repo → `.env` → GHCR login (if private packages) → first `compose up` → DNS → reverse proxy → wire Actions deploy secrets.

SSH in as root or a sudo user.

## 1. Update and basics

```bash
sudo apt update && sudo apt upgrade -y
sudo apt install -y ca-certificates curl gnupg
```

## 2. Swap (recommended on 1GB)

Still useful under memory pressure (Postgres + Redis + Node). Not required for image builds anymore.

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

## 3. Git

```bash
sudo apt install -y git
```

### Private repo (deploy key)

```bash
ssh-keygen -t ed25519 -C "vps-deploy" -f ~/.ssh/id_ed25519 -N ""
cat ~/.ssh/id_ed25519.pub
```

Paste into GitHub: repo → **Settings → Deploy keys** (read-only). Then:

```bash
sudo mkdir -p /opt
sudo git clone git@github.com:Chibykes/discord-self-bot.git /opt/discord-self-bot
cd /opt/discord-self-bot
```

### Public repo

```bash
sudo mkdir -p /opt
sudo git clone https://github.com/Chibykes/discord-self-bot.git /opt/discord-self-bot
cd /opt/discord-self-bot
```

GitHub Actions `DEPLOY_PATH` should match (default `/opt/discord-self-bot`).

## 4. Docker Engine + Compose plugin

```bash
sudo install -m 0755 -d /etc/apt/keyrings
sudo curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
sudo chmod a+r /etc/apt/keyrings/docker.asc

echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/ubuntu $(. /etc/os-release && echo "${UBUNTU_CODENAME:-$VERSION_CODENAME}") stable" | sudo tee /etc/apt/sources.list.d/docker.list > /dev/null

sudo apt update
sudo apt install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
```

```bash
sudo usermod -aG docker "$USER"
newgrp docker
```

```bash
docker version
docker compose version
```

If `permission denied` on the Docker socket: log out and back in after `usermod -aG docker`.

## 5. Firewall

Compose publishes **8800** (app), **5432** (Postgres), and **6379** (Redis). Close Postgres and Redis to the internet.

```bash
sudo ufw allow OpenSSH
sudo ufw allow 8800/tcp
sudo ufw enable
sudo ufw status
```

Do **not** open 5432 or 6379 in UFW.

When you add Caddy (section 9), also allow 80 and 443:

```bash
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp
```

## 6. Env and first run (pull images)

```bash
cd /opt/discord-self-bot
cp .env.example .env
nano .env
```

Fill real **runtime** secrets (Clerk secret, DB, Paystack, `TOKEN_ENCRYPTION_KEY`, admin password, etc.). Compose rewrites DB/Redis hosts to `postgres` / `redis` for `app` and `migrate`.

`NEXT_PUBLIC_*` is baked in CI at image build time — set those in GitHub Actions secrets/vars (section 8), not only in `.env`.

### GHCR login (private packages)

If the GHCR packages are private (default when the repo is private):

```bash
# PAT with read:packages (same value as GHCR_PULL_TOKEN in Actions)
echo YOUR_PAT | docker login ghcr.io -u YOUR_GITHUB_USER --password-stdin
```

Or make packages public: GitHub → Packages → package → Package settings → Change visibility.

### Pull and start

After the first successful Actions build (or tag `latest` exists):

```bash
docker compose pull
docker compose up -d
docker compose ps
docker compose logs -f app
```

`migrate` runs `prisma migrate deploy` once, then exits. Seed separately on first deploy — see [db-seed.md](./db-seed.md).

Health: `http://VPS_IP:8800/api/v1/health`

App listens on **8800**, not 80.

Manual update later:

```bash
cd /opt/discord-self-bot
git pull --ff-only
docker compose pull
docker compose up -d
```

Or let GitHub Actions deploy (section 8) do this over SSH.

## 7. Domain: DNS is not enough for https://yourdomain.com

An A record only maps the name to the VPS IP. The browser then hits **port 80** (http) or **443** (https). This compose stack listens on **8800**. There is no nginx/Caddy in the repo.

### What DNS alone gives you

```text
http://yourdomain.com:8800
```

Same as `http://VPS_IP:8800`. UFW must allow **8800**. Confirm:

```bash
dig yourdomain.com
```

### What you need for a normal domain visit

A reverse proxy on 80/443 that forwards to `127.0.0.1:8800`, plus TLS.

## 8. GitHub Actions (build + deploy)

Workflow: [`.github/workflows/docker.yml`](../.github/workflows/docker.yml).

On push to `main` (or `v*` tags / manual dispatch):

1. Build `app` (`runner`) and `migrate` (`migrator`)
2. Push to `ghcr.io/chibykes/discord-self-bot/{app,migrate}`
3. SSH to the VPS → `git pull` → `docker compose pull` → `up -d`

### Create Environment

Repo → **Settings → Environments → New environment** → name: `production`  
(required by the deploy job).

### Secrets (Environment `production` or repo secrets)

| Secret | Purpose |
|--------|---------|
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` | Baked into the app image at build |
| `VPS_HOST` | VPS IP or hostname |
| `VPS_USER` | SSH user (in `docker` group) |
| `VPS_SSH_KEY` | Private key for that user |
| `GHCR_PULL_TOKEN` | PAT with `read:packages` (skip if packages are public) |

### Variables

| Variable | Purpose | Default |
|----------|---------|---------|
| `NEXT_PUBLIC_APP_URL` | Baked into image (e.g. `https://dscrdbots.cc`) | — |
| `NEXT_PUBLIC_CLERK_SIGN_IN_URL` | optional | `/sign-in` |
| `NEXT_PUBLIC_CLERK_SIGN_UP_URL` | optional | `/sign-up` |
| `NEXT_PUBLIC_CLERK_AFTER_SIGN_IN_URL` | optional | `/dashboard` |
| `NEXT_PUBLIC_CLERK_AFTER_SIGN_UP_URL` | optional | `/dashboard` |
| `DEPLOY_PATH` | App dir on VPS | `/opt/discord-self-bot` |
| `VPS_SSH_PORT` | SSH port | `22` |

### SSH key for Actions → VPS

On your laptop (or a throwaway machine):

```bash
ssh-keygen -t ed25519 -C "github-actions-deploy" -f ./gha_deploy -N ""
```

- Put **public** key in VPS `~/.ssh/authorized_keys` for `VPS_USER`
- Put **private** key contents in Actions secret `VPS_SSH_KEY`

### Runtime vs build env

| Kind | Where |
|------|--------|
| `NEXT_PUBLIC_*` | GitHub Actions build-args (image) |
| Secrets / DB / Paystack / `TOKEN_ENCRYPTION_KEY` / admin | VPS `.env` only |

Changing `NEXT_PUBLIC_*` requires a new CI build, not only a container restart.

## 9. Caddy reverse proxy (recommended on 1GB)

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
- Cloudflare is **DNS only** (grey cloud) until the first cert works

Then visit `https://yourdomain.com` — no `:8800`.

## 10. App config after the domain is live

Set GitHub variable `NEXT_PUBLIC_APP_URL=https://yourdomain.com` and redeploy via Actions (rebuilds the image). Also keep the same value in VPS `.env` for server-side checks.

Clerk Dashboard: allowed origins, redirect URLs, and webhook URL:

```text
https://yourdomain.com/api/v1/webhooks/clerk
```

Events: `user.created`, `user.updated`, `user.deleted`.

Paystack webhook: same public host.

Admin mutating requests check `Origin` / `Referer` against `NEXT_PUBLIC_APP_URL`. A mismatch returns 403.

## 11. Checklist

| Step | Need? |
|---|---|
| Swap (~2G) | recommended on 1GB RAM |
| Git clone to `DEPLOY_PATH` | yes |
| Docker Engine + Compose | yes |
| VPS `.env` with runtime secrets | yes |
| GHCR login or public packages | yes to pull |
| Actions secrets + `production` env | for auto-deploy |
| UFW: SSH + 8800 | yes |
| UFW: 80 + 443 | when using Caddy |
| A record → VPS IP | for a domain name |
| `https://domain` | Caddy + 80/443 + cert |
| Rebuild after `NEXT_PUBLIC_*` change | yes (Actions) |

## 12. Troubleshooting

| Symptom | Likely cause |
|---|---|
| `pull access denied` from GHCR | Private package; login or set `GHCR_PULL_TOKEN` |
| Deploy SSH fails | Wrong `VPS_*` secrets / key not in `authorized_keys` |
| Clerk client broken / empty key | Missing `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` in Actions build |
| Domain opens nothing on port 80 | No reverse proxy; app is on 8800 |
| HTTPS cert fails | DNS not pointing here yet, 80 closed, or Cloudflare orange-cloud |
| Clerk / admin 403 | `NEXT_PUBLIC_APP_URL` mismatch; rebuild image |
| Health fails | `docker compose logs app` — migrate may have failed first |
