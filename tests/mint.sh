#!/bin/bash
set -eu
cd "$(dirname "$0")/.."
args=()
if test "${HOSTED:-0}" = 1; then args+=(--setenv HOSTED 1); fi
if test -n "${CERTUTIL:-}"; then args+=(--ro-bind "$CERTUTIL" /certutil --setenv CERTUTIL /certutil); fi
for d in /bin /lib /lib64; do
  if test -L "$d"; then args+=(--symlink "$(readlink "$d")" "$d"); fi
done
if test -n "${PREVIEW:-}"; then args+=(--bind "$PREVIEW" /shots --setenv PREVIEW /shots/); fi
exec bwrap --unshare-all --die-with-parent --new-session --cap-drop ALL --clearenv --ro-bind /usr /usr "${args[@]}" --ro-bind /etc/fonts /etc/fonts --ro-bind /etc/ld.so.cache /etc/ld.so.cache --dev /dev --proc /proc --tmpfs /tmp --dir /tmp/home --setenv HOME /tmp/home --setenv PATH /usr/bin:/bin --ro-bind "$PWD" /project --chdir /project -- node tests/firefox.mjs
