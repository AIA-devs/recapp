#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../../.."

voice=${1:-fake}
key=.recapp/support-inbox-tour/elevenlabs.key
inbox=landing/demos/support-inbox
shared=.recapp/support-inbox-tour/voice

home_for() {
  local home=.recapp/$1
  if [ ! -d "$home" ]; then
    mkdir -p "$home"
    cp .recapp/support-inbox-tour/voice.json .recapp/support-inbox-tour/tour-session.json "$home/"
    ln -s ../support-inbox-tour/voice "$home/voice"
  fi
}

speak() {
  if [ "$voice" = "real" ]; then
    ELEVENLABS_API_KEY=$(cat "$key") RECAPP_OWN_LINES=cached "$@"
  else
    RECAPP_VOICE=fake RECAPP_OWN_LINES=cached "$@"
  fi
}

tour() {
  home_for "$1"
  speak node dist/tour/build.js --home ".recapp/$1" --show "$2"
}

[ -d "$shared" ] || { echo "The tour home with the voice cache is missing: $shared" >&2; exit 1; }

tour best-of landing/demos/best-of/show.json
tour best-of-long landing/demos/best-of/show-long.json
tour pitch-cut landing/demos/best-of/pitch-cut.json
RECAPP_NARRATION_MODEL=eleven_flash_v2_5 tour pitch landing/demos/best-of/pitch.json

speak node dist/landing/build.js \
  --home .recapp/best-of \
  --knowledge "$inbox/knowledge.md" --knowledge "$inbox/recapp.md" \
  --also .recapp/best-of-long --also .recapp/pitch-cut --also ".recapp/pitch=$inbox/recapp.md" \
  --project "Hollow Oak Support" \
  --product "$inbox/static" --product-storage hollow-oak: --product-rewrite "/tickets/:id=/ticket.html"
