# Komoot

Bring deine [Komoot](https://www.komoot.com)-Wanderungen, Radtouren und Laufrunden in Gladys: deine letzte aufgezeichnete Tour, die Distanz der Woche, des Monats und des Jahres, Szenen, die auf eine neue Tour reagieren, und ein Dashboard-Widget.

## Installation

1. Öffne in Gladys **Integrationen** und dann den Store der externen Integrationen.
2. Suche nach **Komoot** und klicke auf **Installieren**.
3. Warte, bis der Container gestartet ist: Die Integration erscheint in der Liste.

## Konfiguration

Öffne den Tab **Konfiguration** der Integration:

- **E-Mail** und **Passwort**: die deiner Komoot-Anmeldung. Wenn du dich mit Google, Apple oder Facebook anmeldest, lege zuerst ein Komoot-Passwort in deinen [Kontoeinstellungen](https://account.komoot.com/account/details) fest.
- **Aktualisierungsintervall**: wie oft deine Touren gelesen werden, in Sekunden (standardmäßig 15 Minuten, mindestens 5 Minuten).

Speichere und klicke dann auf **Verbindung testen**: Die Integration antwortet mit deinem Komoot-Namen und deinen Jahreswerten. Der Verbindungsstatus zeigt an, wenn Komoot das Passwort ablehnt oder nicht erreichbar ist.

Die Integration **liest** deine Touren nur, sie ändert nie etwas an deinem Komoot-Konto. Dein Passwort bleibt in der Gladys-Konfiguration und wird nur an Komoot gesendet.

## Das Komoot-Gerät

Öffne **Entdecken** in der Integration und füge das Gerät **Komoot – dein Name** hinzu. Seine Sensoren:

| Sensor                         | Einheit |
| ------------------------------ | ------- |
| Letzte Tour (Name)             | Text    |
| Distanz der letzten Tour       | km      |
| Dauer der letzten Tour         | min     |
| Aufstieg der letzten Tour      | m       |
| Durchschnittstempo letzte Tour | km/h    |
| Distanz diese Woche            | km      |
| Distanz diesen Monat           | km      |
| Distanz dieses Jahr            | km      |
| Touren dieses Jahr             | —       |
| Aufstieg dieses Jahr           | m       |
| Unterwegs dieses Jahr          | h       |

Nur **aufgezeichnete** Touren zählen in den Summen. Die Woche beginnt am Montag; Woche, Monat und Jahr folgen der Zeitzone des Containers (UTC, außer die Variable `TZ` ist gesetzt).

## Szenen und Dashboards

**Auslöser**

- **Neue Komoot-Tour aufgezeichnet**: Eine aufgezeichnete Wanderung, Radtour oder Laufrunde ist in Komoot erschienen. Filter nach Aktivität (Wandern, Laufen, Radfahren, Mountainbike, Rennrad, Wintersport, Sonstiges). Variablen: Name, Komoot-Sportart, Distanz, Dauer, Aufstieg, Durchschnittstempo, Datum und Link der Tour.
- **Neue Komoot-Tour geplant**: Eine Tour wurde in Komoot geplant oder gespeichert, mit demselben Filter und denselben Variablen.

Touren, die bei der Installation schon in deinem Konto sind, lösen nichts aus; eine Tour, die aufgezeichnet wurde, während Gladys gestoppt war, löst beim nächsten Start aus.

**Aktionen**

- **Komoot-Touren aktualisieren**: liest Komoot sofort. Ausgaben: Anzahl neuer Touren, Name und Distanz der letzten Tour, Distanz der Woche und des Jahres.
- **Letzte Komoot-Tour abrufen**: Details der letzten aufgezeichneten Tour, aller Aktivitäten oder einer einzelnen. Die Ausgabe `found` zeigt, ob es eine gibt.
- **Komoot-Statistik abrufen**: Touren, Distanz, Zeit und Höhenmeter der laufenden Woche, des Monats oder des Jahres, für alle Aktivitäten oder eine.

Beispiel: jeden Sonntag um 20 Uhr _Komoot-Statistik abrufen_ (Woche) und dann eine Nachricht mit den Ausgaben `distance_km` und `elevation_up` senden.

**Widget**

Das Widget **Komoot-Aktivität** zeigt die Distanz der Woche und des Jahres, die Anzahl der Touren und die Höhenmeter des Jahres, deine fünf letzten Touren (öffnen sich auf komoot.com) und eine Schaltfläche **Aktualisieren**.

## Gut zu wissen

Komoot hat keine öffentliche API für persönliche Daten: Die Integration nutzt die API der Komoot-Apps, wie die Open-Source-Komoot-Werkzeuge. Ändert Komoot sie, kann die Integration bis zu einem Update ausfallen.

## Hilfe

Eine Frage oder ein Problem? Frag im [Gladys-Community-Forum](https://community.gladysassistant.com) oder eröffne ein Issue im [GitHub-Repository](https://github.com/prohand/gladys-komoot/issues).
