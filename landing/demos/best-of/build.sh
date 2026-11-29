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

tour() {
  home_for "$1"
  if [ "$3" = "real" ]; then
    ELEVENLABS_API_KEY=$(cat "$key") RECAPP_OWN_LINES=cached node dist/tour/build.js --home ".recapp/$1" --show "$2"
  else
    RECAPP_VOICE=fake RECAPP_OWN_LINES=cached node dist/tour/build.js --home ".recapp/$1" --show "$2"
  fi
}

[ -d "$shared" ] || { echo "The tour home with the voice cache is missing: $shared" >&2; exit 1; }

tour best-of landing/demos/best-of/show.json "$voice"
RECAPP_NARRATION_MODEL=eleven_flash_v2_5 tour pitch landing/demos/best-of/pitch.json "$voice"

also=()
for name in pitch ask-b ask-a hands-on-a chat-a chat-b founder-a talk-a; do
  [ -f ".recapp/$name/tour.json" ] || continue
  knowledge=$inbox/knowledge.md
  [ "$name" = founder-a ] && knowledge=landing/demos/founder-report/knowledge.md
  case "$name" in ask-*|pitch) knowledge=$inbox/recapp.md ;; esac
  also+=(--also ".recapp/$name=$knowledge")
done

ELEVENLABS_API_KEY=$(cat "$key") RECAPP_OWN_LINES=cached node dist/landing/build.js \
  --home .recapp/best-of \
  --knowledge "$inbox/knowledge.md" --knowledge "$inbox/recapp.md" \
  "${also[@]}" \
  --project "Hollow Oak Support" \
  --product "$inbox/static" --product-storage hollow-oak: --product-rewrite "/tickets/:id=/ticket.html"
