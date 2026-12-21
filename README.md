# JF Center

Zentrale Entwicklungs-, Verwaltungs- und Supportplattform der JF Softwarefamilie.

## Projektstatus

Die erste PWA-Grundlage ist angelegt. Enthalten sind:

- responsive Anmeldeseite für den internen Entwicklerzugang
- Grunddesign in Anthrazit mit zurückhaltenden Blautönen
- PWA-Manifest und vorläufiges App-Icon
- Service Worker mit einfachem Offline-Cache
- vorbereitete JavaScript-Einstiegsdatei

## Noch nicht verbunden

Die Anmeldung ist aktuell nur die Oberfläche. Es findet noch keine Authentifizierung statt. Supabase Auth, Rollen- und Rechteprüfung sowie die geschützten Programmdaten werden anschließend serverseitig abgesichert eingerichtet.

## Projektstruktur

- `index.html` – Einstieg und Anmeldemaske
- `styles.css` – Gestaltung
- `app.js` – Anwendungslogik
- `manifest.json` – PWA-Konfiguration
- `service-worker.js` – Offline-Grundlage
- `assets/icon.svg` – vorläufiges App-Icon

## Hosting

Vorgesehen ist GitHub Pages. Das Backend wird über Supabase bereitgestellt.
