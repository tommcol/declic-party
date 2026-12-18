#!/bin/sh
# Run from the Batocera host, not inside the Debian chroot.
set -eu
jail=/media/NO_LABEL/serveur/debian
repo="$jail/opt/applications/declic-party"
service=/userdata/system/services/declic_party
old="$repo/scripts/batocera-service.sh"
new="$repo/scripts/batocera-maintenance-service.sh"
[ -f "$old" ] && [ -f "$new" ] && [ -x "$service" ] || {
 echo 'Installation différente du modèle documenté ; aucune modification.' >&2; exit 1;
}
if cmp -s "$service" "$new"; then echo 'Maintenance déjà activée.'; exit 0; fi
cmp -s "$service" "$old" || { echo 'Service personnalisé : aucune modification.' >&2; exit 1; }
printf 'Fermez toutes les soirées et répétitions. Tapez OUI pour confirmer : '
read -r answer
[ "$answer" = OUI ] || exit 1
# Verify both live and rehearsal state via the local API, not the browser.
chroot "$jail" /opt/node22/bin/node --input-type=module -e '
 const live=await fetch("http://127.0.0.1:3000/api/tv/session").then(r=>r.json());
 const info=await fetch("http://127.0.0.1:3000/api/rehearsal").then(r=>r.json());
 if(!Number.isInteger(info.port))throw Error("Répétition introuvable");
 const practice=await fetch("http://127.0.0.1:"+info.port+"/api/tv/session").then(r=>r.json());
 if(live.status!=="none"||practice.status!=="none")throw Error("Une soirée est encore ouverte");
'
# The backup must not be interpreted by Batocera as another enabled service.
backup="/userdata/system/declic-party-service-backup-$(date +%Y%m%d-%H%M%S)"
cp -p "$service" "$backup"
"$service" stop
if cp "$new" "$service" && chmod +x "$service" && "$service" start; then
 remaining=90
 while [ "$remaining" -gt 0 ]; do
  if chroot "$jail" /opt/node22/bin/node -e 'fetch("http://127.0.0.1:3000/api/rehearsal").then(r=>{if(!r.ok)process.exit(1)}).catch(()=>process.exit(1))' >/dev/null 2>&1; then
   echo "Maintenance activée. Sauvegarde du service : $backup"; exit 0
  fi
  sleep 1
  remaining=$((remaining - 1))
 done
fi
echo 'Échec de démarrage : restauration du service précédent.' >&2
"$service" stop || { echo "Arrêt impossible. Sauvegarde : $backup" >&2; exit 1; }
cp -p "$backup" "$service"
"$service" start
exit 1
