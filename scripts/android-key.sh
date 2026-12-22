#!/usr/bin/env bash
# Creates the key that signs the Android app, on this computer only. The result
# is one file for each repository secret that android.yml reads.
set -euo pipefail

repo="Teknoloji-Filozoflari/Dilhane"
dir="${1:-$HOME/Dilhane-Android-Anahtari}"

if ! command -v openssl > /dev/null; then
  echo "openssl bulunamadı. Kurup yeniden dene (NixOS: nix-shell -p openssl)." >&2
  exit 1
fi
if [ -e "$dir" ]; then
  echo "$dir zaten var. Anahtarın üzerine yazılmaz; yeni anahtar eski uygulamayı güncelleyemez." >&2
  exit 1
fi

umask 077
mkdir -p "$dir"
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT

printf %s dilhane > "$dir/ANDROID_KEY_ALIAS"
password=$(openssl rand -hex 24)
export password
printf %s "$password" > "$dir/ANDROID_KEYSTORE_PASSWORD"
printf '[req]\nprompt = no\ndistinguished_name = name\n[name]\nCN = Dilhane\n' > "$work/name.cnf"
openssl req -x509 -newkey rsa:4096 -sha256 -nodes -days 18250 -config "$work/name.cnf" \
  -keyout "$work/key.pem" -out "$work/cert.pem" 2> /dev/null
openssl pkcs12 -export -name dilhane -inkey "$work/key.pem" -in "$work/cert.pem" \
  -passout env:password -out "$dir/dilhane.p12"
openssl base64 -A -in "$dir/dilhane.p12" > "$dir/ANDROID_KEYSTORE_BASE64"

echo "Anahtar hazır: $dir"
echo "Bu klasörü güvenli bir yere yedekle. Kaybolursa kurulu uygulamalar bir daha güncellenemez."
echo

names=(ANDROID_KEYSTORE_BASE64 ANDROID_KEYSTORE_PASSWORD ANDROID_KEY_ALIAS)
if [ -t 0 ] && command -v gh > /dev/null && gh auth status > /dev/null 2>&1; then
  read -rp "$repo reposuna şimdi eklensin mi? [e/H] " answer
  if [[ "$answer" == [eE]* ]]; then
    for name in "${names[@]}"; do
      gh secret set "$name" --repo "$repo" < "$dir/$name"
    done
    exit
  fi
fi

echo "Şu sayfada New repository secret ile üç kayıt ekle:"
echo "  https://github.com/$repo/settings/secrets/actions"
echo "Kaydın adı dosyanın adı, değeri dosyanın içeriğidir:"
printf '  %s\n' "${names[@]}"
