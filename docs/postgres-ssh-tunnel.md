# Postgres: UFW gotcha and SSH tunnel

What went wrong on the VPS, what we changed in Compose, and how to reach the DB from TablePlus without opening 5432 to the internet.

## The error

UFW did **not** allow 5432. The assumption was: firewall closed → Postgres not reachable from outside.

That was wrong.

Compose originally published:

```yaml
ports:
  - "${POSTGRES_PORT:-5432}:5432"
```

No host IP means Docker binds **`0.0.0.0:5432`** (all interfaces). `docker-proxy` then inserts iptables `DOCKER`/`NAT` rules. Those rules sit outside UFW’s usual deny path.

So:

- `sudo ufw status` showed 5432 closed
- `docker ps` showed `0.0.0.0:5432->5432/tcp`
- `sudo ss -lntp` showed `*:5432` owned by `docker-proxy`
- A scan from another network (`nc -vz VPS_IP 5432`) could still connect

Same issue for Redis (`6379`) with `"${REDIS_PORT:-6379}:6379"`.

App and migrate never needed that host mapping. They already connect on the Docker network as `postgres:5432` / `redis:6379`.

## The fix (bind loopback)

Publish only on the VPS loopback. Data volume is unchanged.

```yaml
# postgres
ports:
  - "127.0.0.1:${POSTGRES_PORT:-5432}:5432"

# redis
ports:
  - "127.0.0.1:${REDIS_PORT:-6379}:6379"
```

Apply:

```bash
docker compose up -d postgres redis
```

After that:

| Where | Postgres |
|---|---|
| Docker network (`app`, `migrate`) | still `postgres:5432` |
| VPS itself | `127.0.0.1:5432` |
| Internet / `VPS_IP:5432` | closed |

Check on the VPS:

```bash
sudo ss -lntp | grep -E ':(5432|6379)\s'
docker ps --format 'table {{.Names}}\t{{.Ports}}'
```

Expect `127.0.0.1:5432->5432/tcp`, not `0.0.0.0:5432`.

From another network:

```bash
nc -vz VPS_IP 5432
```

Should fail.

Do **not** add `ufw allow 5432`. The bind is the real fix. UFW alone did not stop Docker.

## Reach the DB: SSH tunnel

TablePlus (or `psql`) talks to **localhost on the laptop**. SSH carries that TCP onto `127.0.0.1:5432` on the VPS, which is the loopback publish above.

```text
TablePlus  →  laptop 127.0.0.1:5432
                 │  ssh -L
                 ▼
              VPS 127.0.0.1:5432  →  postgres container
```

Only port **22** needs to be public.

Leave this running in a terminal:

```bash
ssh -N -L 5432:127.0.0.1:5432 user@VPS_IP
```

| Flag | Meaning |
|---|---|
| `-N` | no remote shell; forward only |
| `-L 5432:127.0.0.1:5432` | laptop `:5432` → (through SSH) → VPS `127.0.0.1:5432` |
| `user@VPS_IP` | same SSH login you use for the box |

Keep the process alive. Ctrl+C drops the tunnel.

Laptop already using 5432 (local Postgres): pick another local port.

```bash
ssh -N -L 15432:127.0.0.1:5432 user@VPS_IP
```

Then TablePlus port = `15432`. The right-hand `5432` stays (that is the VPS side).

## TablePlus

Do **not** put the VPS public IP in the Postgres host field. 5432 is not public anymore.

With the tunnel up, TablePlus is a **local** Postgres connection (no SSH tab required):

| Field | Value |
|---|---|
| Host | `127.0.0.1` |
| Port | `5432` (or `15432` if you remapped locally) |
| User | `POSTGRES_USER` from the VPS `.env` |
| Password | `POSTGRES_PASSWORD` |
| Database | `POSTGRES_DB` |

Equivalent URL:

```text
postgresql://USER:PASSWORD@127.0.0.1:5432/DB?schema=public
```

On-box admin without a laptop tunnel:

```bash
docker compose exec postgres psql -U "$POSTGRES_USER" -d "$POSTGRES_DB"
```

## What this does not change

Changing Dockerfile dummy `DATABASE_URL` / `ARG DATABASE_PASSWORD` does **not** change the live DB password. Those strings exist only for `prisma generate` at image build.

`POSTGRES_PASSWORD` in `.env` is applied **once**, when `postgres_data` is first created. After that, change the password with `ALTER USER` inside Postgres, then update `.env` and recreate `app`. See the password notes in the VPS setup doc if needed.

## Fail checklist

| Symptom | Cause |
|---|---|
| `nc VPS_IP 5432` still works | Compose still publishing `0.0.0.0`; recreate `postgres` |
| Tunnel up, connection refused | Local port busy, or VPS not listening on `127.0.0.1:5432` |
| Timeout to `VPS_IP:5432` from TablePlus | Postgres host set to the public IP; use `127.0.0.1` + tunnel |
| Password auth failed | `.env` and live role out of sync |
| Tunnel dies | SSH session ended (`-N` window closed, laptop sleep) |
