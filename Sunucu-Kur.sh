#!/bin/sh
# English Desk'i kendi sunucuna kurar: adresi sorar, rastgele bir parola
# üretir, ayarları .env dosyasına yazar ve Docker ile başlatır.
#   sh Sunucu-Kur.sh                       sorarak
#   sh Sunucu-Kur.sh 192.168.1.20          evdeki/yerel ağdaki sunucu
#   sh Sunucu-Kur.sh defter.ornek.com      internetten erişim (otomatik HTTPS)
#   --yalniz-ayar                          .env dosyasını yazar, başlatmaz
set -eu
cd "$(dirname "$0")"

start=1
host=""
for argument in "$@"; do
  case "$argument" in
    --yalniz-ayar) start=0 ;;
    -*) echo "Bilinmeyen seçenek: $argument" >&2; exit 2 ;;
    *) host=$argument ;;
  esac
done

if [ -e .env ]; then
  echo ".env dosyası zaten var; parolan ve ayarların değişmesin diye üzerine yazılmadı." >&2
  echo "Yeniden kurmak için önce o dosyayı başka bir adla sakla. Yalnızca başlatmak için: docker compose up -d --build --wait" >&2
  exit 1
fi

if [ -z "$host" ]; then
  suggestion=$(hostname -I 2>/dev/null | tr ' ' '\n' | grep -E '^(10|192\.168|172\.(1[6-9]|2[0-9]|3[01]))\.' | head -n 1 || true)
  echo "Uygulamayı hangi adresten açacaksın?"
  echo "  - Yalnızca evdeki/iş yerindeki ağdan: sunucunun yerel adresi (ör. 192.168.1.20)"
  echo "  - İnternetten: bu sunucuya yönlendirdiğin alan adı (ör. defter.ornek.com)"
  printf 'Adres%s: ' "${suggestion:+ [$suggestion]}"
  read -r host || true
  host=${host:-$suggestion}
fi
host=$(printf '%s' "$host" | tr '[:upper:]' '[:lower:]')
case "$host" in
  "" | *[!a-z0-9.-]* | .* | *. | -*)
    echo "Yalnızca adresi yaz; http://, port ve boşluk olmadan. Ör. 192.168.1.20 ya da defter.ornek.com" >&2
    exit 2
    ;;
esac

# Yerel ağ adresleri http ile, alan adları Caddy üzerinden HTTPS ile açılır.
mode=https
case "$host" in
  10.* | 192.168.* | 127.* | 172.1[6-9].* | 172.2[0-9].* | 172.3[01].* | 100.6[4-9].* | 100.[7-9][0-9].* | 100.1[01][0-9].* | 100.12[0-7].*) mode=http ;;
  *.local | *.lan | *.internal | *.home.arpa | *.ts.net) mode=http ;;
  *[!0-9.]*.*) ;;
  *.*)
    echo "$host internete açık bir adres. Parola ve defter şifresiz gitmesin diye bir alan adı gerekir; ya da VPN (ör. Tailscale) kullan." >&2
    exit 2
    ;;
  *) mode=http ;;
esac

password=$(LC_ALL=C tr -dc 'a-hjkmnp-z2-9' </dev/urandom | head -c 20)
[ "${#password}" -eq 20 ] || { echo "Parola üretilemedi." >&2; exit 1; }

umask 077
{
  echo "# Sunucu-Kur.sh tarafından yazıldı. Bu dosyada parolan var; paylaşma."
  echo "ENGLISH_DESK_PORT=8081"
  echo "ENGLISH_DESK_ACCESS_TOKEN=$password"
  if [ "$mode" = https ]; then
    echo "ENGLISH_DESK_DOMAIN=$host"
    echo "ENGLISH_DESK_PUBLIC_ORIGINS=https://$host"
    echo "COMPOSE_FILE=compose.yaml:compose.https.yaml"
  else
    echo "ENGLISH_DESK_BIND=0.0.0.0"
    echo "ENGLISH_DESK_PUBLIC_ORIGINS=http://$host:8081,http://127.0.0.1:8081"
  fi
} >.env

if [ "$mode" = https ]; then address="https://$host"; else address="http://$host:8081"; fi
if [ "$start" -eq 1 ]; then
  docker compose up -d --build --wait
fi
echo
echo "Adres : $address"
echo "Parola: $password"
echo "Bu ikisini tarayıcıda, masaüstü uygulamasında ya da telefonda 'Sunucu bağlantısı'na gir."
echo "Parola .env dosyasında da duruyor."
if [ "$mode" = https ]; then
  echo "İlk açılışta sertifika alınır: $host bu sunucuyu göstermeli ve 80 ile 443 portları açık olmalı."
fi
