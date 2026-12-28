#!/bin/bash
# Parcours complets dans un vrai navigateur (Playwright) : ordinateur, tablette, téléphone, mode sombre, hors ligne, permissions.
# Usage : NODE_PATH=$(npm root -g) bash tests/e2e/run.sh [nom ...]      (sans nom : tout)
# Démarre un serveur statique local sur le dépôt, lance chaque test, affiche un résumé, puis arrête son serveur.
cd "$(dirname "$0")/../.." || exit 1
ROOT=$(pwd); PORT=${PORT:-8899}
python3 -m http.server $PORT >/dev/null 2>&1 & SRV=$!
trap 'kill $SRV 2>/dev/null' EXIT
sleep 1; mkdir -p /tmp/refonte /tmp/refonte2 /tmp/refonte/lot4 /tmp/lago-e2e
LIST=${@:-"demo_e2e wz2_e2e slot_e2e upsell_e2e perso_e2e dash2_e2e cart_phone_e2e touchdrag_e2e offline_e2e perm_e2e sale_e2e nav_e2e dash_e2e pos_e2e release_smoke planpdf_e2e till_e2e scan_e2e newvenue_e2e refund_e2e xss_e2e print_e2e iphone_cam_e2e pubwrite_e2e"}
KO=0
for t in $LIST; do
  sed "s/localhost:8874/localhost:$PORT/g" tests/e2e/$t.js > /tmp/lago-e2e/$t.js
  OUT=$(cd /tmp/lago-e2e && timeout 600 node $t.js 2>&1); RC=$?
  if [ $RC -eq 0 ] && ! echo "$OUT" | grep -q "^FAIL\|^ECHEC\|ERREUR"; then echo "  ok     $t"; else echo "  ÉCHEC  $t"; echo "$OUT" | grep "FAIL\|ECHEC\|ERREUR\|Error" | head -5 | cut -c1-200; KO=1; fi
done
exit $KO
