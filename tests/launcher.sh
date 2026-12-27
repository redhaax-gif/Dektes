#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
cert=$(realpath "${CERTUTIL:-$(command -v certutil)}")
args=()
for d in /bin /lib /lib64; do
  if test -L "$d"; then args+=(--symlink "$(readlink "$d")" "$d"); fi
done
exec bwrap --unshare-all --die-with-parent --new-session --cap-drop ALL --clearenv --ro-bind /usr /usr "${args[@]}" --ro-bind "$cert" /certutil --ro-bind /etc/fonts /etc/fonts --ro-bind /etc/ld.so.cache /etc/ld.so.cache --dev /dev --proc /proc --tmpfs /tmp --dir /tmp/home --setenv HOME /tmp/home --setenv PATH /usr/bin:/bin --setenv FIREFOX /usr/lib/firefox/firefox --setenv CERTUTIL /certutil --setenv MOZ_HEADLESS 1 --ro-bind "$PWD" /project --chdir /project -- bash -ec '
node local-firefox.mjs >/tmp/log 2>&1 &
launcher=$!
sleep 5
kill -0 "$launcher" || { cat /tmp/log; exit 1; }
grep "Profil temporaire" /tmp/log
test -n "$(find /tmp -name places.sqlite -print -quit)"
kill -TERM "$launcher"
wait "$launcher"
test -z "$(find /tmp -name "dektes-local-*" -print -quit)"
echo "Fermeture et nettoyage du profil vérifiés"
'
