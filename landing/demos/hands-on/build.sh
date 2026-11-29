#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../../.."
variants=("$@")
[ ${#variants[@]} -eq 0 ] && variants=(a b c)
python3 landing/demos/hands-on/make.py >/dev/null
keep=$(mktemp -d)
for v in "${variants[@]}"; do
  home=.recapp/hands-on-$v
  if [ ! -d "$home" ]; then
    mkdir -p "$home"
    cp -r .recapp/support-inbox-tour/voice .recapp/support-inbox-tour/voice.json .recapp/support-inbox-tour/tour-session.json "$home/"
  fi
done
for v in "${variants[@]}"; do
  voice=fake
  [ -f "landing/demos/hands-on/$v.voice" ] && voice=$(cat "landing/demos/hands-on/$v.voice")
  if [ "$voice" = "real" ]; then
    ELEVENLABS_API_KEY=$(cat .recapp/support-inbox-tour/elevenlabs.key) node dist/tour/build.js --home ".recapp/hands-on-$v" --show "landing/demos/hands-on/$v.json" > "$keep/$v.log" 2>&1 &
  else
    RECAPP_VOICE=fake node dist/tour/build.js --home ".recapp/hands-on-$v" --show "landing/demos/hands-on/$v.json" > "$keep/$v.log" 2>&1 &
  fi
done
wait
for v in "${variants[@]}"; do tail -9 "$keep/$v.log" | head -7; done
for v in d c b a; do
  [ -f ".recapp/hands-on-$v/tour.json" ] || continue
  id=$(node -e 'console.log(require(process.argv[1]).recapId)' "$PWD/.recapp/hands-on-$v/tour.json")
  node dist/landing/build.js --home ".recapp/hands-on-$v" --recap "$id" --knowledge landing/demos/support-inbox/knowledge.md --project "Hollow Oak Support" --product landing/demos/support-inbox/static --product-storage hollow-oak: --product-rewrite "/tickets/:id=/ticket.html" 2>&1 | grep -v rolldown
  cp -r "landing/demo/data/$id" "$keep/data-$id"
  echo "$v $id" >> "$keep/ids"
done
for folder in "$keep"/data-*; do cp -r "$folder" "landing/demo/data/${folder##*/data-}"; done
first=$(tail -1 "$keep/ids" | cut -d' ' -f2)
node -e 'const fs=require("fs");const f="landing/config.js";fs.writeFileSync(f,fs.readFileSync(f,"utf8").replace(/tourRecapId: "[0-9a-f]{8}"/,`tourRecapId: "${process.argv[1]}"`))' "$first"
cat "$keep/ids"
rm -rf "$keep"
