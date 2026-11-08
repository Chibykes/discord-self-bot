# WireGuard: VPN-only `/admin`

Lock `/admin` and `/api/v1/admin/*` so they only work when your laptop is on the VPS WireGuard tunnel. Public site (`/`, `/dashboard`, webhooks) stays open.

Stack assumption: host **Caddy** → `127.0.0.1:8800` (see [app-port-8800.md](./app-port-8800.md) and [vps-setup.md](./vps-setup.md)).

## How keys work (common failure)

WireGuard peers are identified by **public keys**. The laptop must have its **own** keypair. The server must list that laptop’s **public** key as a `[Peer]`.


| Where                | What                                                                          |
| -------------------- | ----------------------------------------------------------------------------- |
| Mac (client)         | Generate private + public key. Client conf uses **client private** key.       |
| VPS (server)         | Add a `[Peer]` with the **client public** key and `AllowedIPs = 10.8.0.2/32`. |
| Client conf `[Peer]` | Server’s **public** key + `Endpoint = VPS_IP:51820`.                          |


If you only put keys on the server and never register the client’s public key as a peer, the handshake never completes.

Generate on the **client** (Mac):

```bash
wg genkey | tee client.key | wg pubkey > client.pub
cat client.key   # → Interface PrivateKey on the Mac
cat client.pub   # → Peer PublicKey on the VPS
```

Generate on the **server** (once):

```bash
sudo apt install -y wireguard
umask 077
wg genkey | sudo tee /etc/wireguard/server.key | wg pubkey | sudo tee /etc/wireguard/server.pub
```

`wg-quick` does **not** accept key file paths in the conf. Paste the base64 strings (or generate the conf from `cat` of the key files). Keep `/etc/wireguard/` mode `600`.

Never commit client confs or keys. Example ignore entry: `*.wg.conf` / `dscrdbots.wg.conf`.

## 1. Server: `/etc/wireguard/wg0.conf`

```ini
[Interface]
Address = 10.8.0.1/24
ListenPort = 51820
PrivateKey = <SERVER_PRIVATE_KEY>

[Peer]
# Laptop — PublicKey is from client.pub on the Mac
PublicKey = <CLIENT_PUBLIC_KEY>
AllowedIPs = 10.8.0.2/32
```

Add another `[Peer]` block per device (`10.8.0.3/32`, …).

```bash
echo 'net.ipv4.ip_forward=1' | sudo tee /etc/sysctl.d/99-wireguard.conf
sudo sysctl -p /etc/sysctl.d/99-wireguard.conf
sudo ufw allow 51820/udp
sudo systemctl enable --now wg-quick@wg0
sudo wg show
```



## 2. Client: Mac WireGuard conf

```ini
[Interface]
PrivateKey = <CLIENT_PRIVATE_KEY>
Address = 10.8.0.2/32
DNS = 10.8.0.1

[Peer]
PublicKey = <SERVER_PUBLIC_KEY>
Endpoint = <VPS_PUBLIC_IP>:51820
AllowedIPs = 10.8.0.0/24
PersistentKeepalive = 25
```

Import into the WireGuard macOS app and activate.

### Do not put the VPS public IP in `AllowedIPs`

This breaks the whole site while the tunnel is up:

```ini
# BAD — hairpins traffic to the VPS public IP through wg0; Caddy often never sees it
AllowedIPs = 10.8.0.0/24, <VPS_PUBLIC_IP>/32
```

Use only the tunnel subnet:

```ini
AllowedIPs = 10.8.0.0/24
```



## 3. Split DNS so Caddy sees `10.8.0.x`  (optional)

Caddy’s `remote_ip 10.8.0.0/24` only matches if the **TCP connection** comes in via the tunnel. If the Mac resolves `yourdomain.com` to the public IP and `AllowedIPs` is only `10.8.0.0/24`, HTTPS still goes over the normal internet → home ISP IP → `/admin` stays 403.

Fix: while VPN is on, resolve the domain to the VPN server address `10.8.0.1`.

On the VPS:

```bash
sudo apt install -y dnsmasq
```

`/etc/dnsmasq.d/wireguard.conf`:

```conf
listen-address=10.8.0.1
bind-interfaces
no-resolv
server=1.1.1.1
address=/yourdomain.com/10.8.0.1
```

Start WireGuard first, then:

```bash
sudo systemctl restart dnsmasq
```

Client already has `DNS = 10.8.0.1`. After connect:

```bash
ping 10.8.0.1
# domain should resolve to 10.8.0.1 while VPN is on
```

If macOS caches the old A record: `sudo dscacheutil -flushcache; sudo killall -HUP mDNSResponder`.

## 4. Caddy

```caddy
yourdomain.com {
	@admin {
		path /admin* /api/v1/admin*
		not remote_ip 10.8.0.0/24
	}
	respond @admin 403

	reverse_proxy 127.0.0.1:8800
}
```

```bash
sudo systemctl reload caddy
```


| Path             | Note                            |
| ---------------- | ------------------------------- |
| `/admin*`        | Admin UI + login                |
| `/api/v1/admin*` | Admin API (not `/admin/v1/...`) |


Same hostname keeps Clerk / `NEXT_PUBLIC_APP_URL` / admin Origin checks aligned. No app code change.

Keep the app published on loopback only (`127.0.0.1:8800`) so nobody bypasses Caddy.

## 5. Verify


| Check                              | Expect                                  |
| ---------------------------------- | --------------------------------------- |
| `sudo wg show` on VPS              | Handshake + transfer after Mac connects |
| VPN on → `ping 10.8.0.1`           | OK                                      |
| VPN on → resolve `yourdomain.com`  | `10.8.0.1`                              |
| VPN off → `https://yourdomain.com` | Public site loads                       |
| VPN off → `/admin`                 | 403                                     |
| VPN on → `/admin`                  | Login page                              |
| VPN on → `/dashboard`              | Still works (Clerk)                     |




## Troubleshooting


| Symptom                                      | Cause                                                                                                 |
| -------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| No handshake                                 | Client public key missing on server `[Peer]`, wrong server public key on client, or UDP 51820 blocked |
| Handshake OK, site dies when VPN on          | VPS public IP in client `AllowedIPs`                                                                  |
| Handshake OK, `/admin` still 403 with VPN on | Domain still resolving to public IP; DNS not `10.8.0.1` / dnsmasq not serving override                |
| Admin UI loads, API fails                    | Caddy path missing `/api/v1/admin*`                                                                   |
| Keys in conf as file paths                   | Unsupported; use base64 strings                                                                       |




## Address cheat sheet


| Role             | Address                                                      |
| ---------------- | ------------------------------------------------------------ |
| VPN LAN          | `10.8.0.0/24` (any unused RFC1918 /24 is fine if consistent) |
| Server tunnel IP | `10.8.0.1/24`                                                |
| First laptop     | `10.8.0.2/32`                                                |
| Caddy allowlist  | `remote_ip 10.8.0.0/24`                                      |


