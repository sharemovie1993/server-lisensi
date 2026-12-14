#!/bin/bash
set -e

NAME="$1"
PUBKEY="$2"
CLIENT_IP="$3"
SLUG="$4"

if [ -z "$PUBKEY" ] || [ -z "$CLIENT_IP" ]; then
    echo "Usage: $0 <name> <pubkey> <client_ip> [slug] [port_local] [port_public]"
    exit 1
fi

# 1. Apply live to wg0 kernel interface
wg set wg0 peer "$PUBKEY" allowed-ips "${CLIENT_IP}/32"

# 2. Persist cleanly to /etc/wireguard/wg0.conf
python3 - "$PUBKEY" "$CLIENT_IP" "$NAME" "$SLUG" << 'PYEOF'
import sys

pubkey, client_ip, name, slug = sys.argv[1:5]
conf_path = "/etc/wireguard/wg0.conf"

try:
    with open(conf_path, "r", encoding="utf-8") as f:
        lines = f.read().splitlines()
except FileNotFoundError:
    lines = []

kept = []
i = 0
while i < len(lines):
    line = lines[i]
    if line.strip() == "[Peer]":
        block = [line]
        j = i + 1
        while j < len(lines) and not lines[j].strip().startswith("["):
            block.append(lines[j])
            j += 1
        block_text = "\n".join(block)
        if pubkey in block_text or f"{client_ip}/32" in block_text:
            if kept and kept[-1].strip().startswith("#"):
                kept.pop()
        else:
            kept.extend(block)
        i = j
    else:
        kept.append(line)
        i += 1

while kept and kept[-1].strip() == "":
    kept.pop()

kept.append("")
kept.append(f"# {name} ({slug})")
kept.append("[Peer]")
kept.append(f"PublicKey = {pubkey}")
kept.append(f"AllowedIPs = {client_ip}/32")
kept.append("")

with open(conf_path, "w", encoding="utf-8") as f:
    f.write("\n".join(kept))
PYEOF

echo "OK: Peer $PUBKEY ($CLIENT_IP/32) added to wg0"
