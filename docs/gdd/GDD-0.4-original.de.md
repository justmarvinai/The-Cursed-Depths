# THE CURSED DEPTHS – GDD Version 0.4

## 1. Grundkonzept

- Titel: THE CURSED DEPTHS
- Genre: Top-Down Action-RPG mit Roguelike-Elementen
- Spielmodus: Singleplayer
- Plattform: PC
- Grafikstil: 3D-Grafik
- Rendering: Three.js
- 3D-Modelle und weitere visuelle Assets werden von Claude erstellt.
- Setting: Mittelalterliche Fantasy mit düsterer Atmosphäre
- Perspektive: Top-Down
- Steuerung: Tastatur und Maus
- Kernmechaniken:
  - Echtzeitkämpfe
  - Kombobasiertes Kampfsystem
  - Freie Bewegung
  - Ausweichen mit Abklingzeit
  - Zufällige Ausrüstung und Beute
  - Charakterlevel und Statuspunkte
  - Prozedural zusammengesetzte Dungeons
  - Permadeath

## 2. Hintergrundgeschichte

- Ein kleines mittelalterliches Dorf wird von einer mysteriösen Bedrohung heimgesucht.
- Arbeiter verschwinden in der alten Mine.
- Aus der Mine kommen seltsame Geräusche.
- Dorfbewohner berichten von ungewöhnlichen Kreaturen.
- Niemand traut sich mehr in die Mine.
- Der Spielercharakter meldet sich freiwillig, um die Ursache herauszufinden.
- Nachdem der Spieler die Mine betreten hat, stürzt der Eingang hinter ihm ein.
- Der einzige Weg führt tiefer in die Mine.
- Ziel ist es, alle Ebenen zu durchqueren und den Ursprung des Fluchs zu finden.
- Die Geschichte soll bewusst einfach gehalten werden.
- Es gibt zunächst nur wenige Charaktere:
  - Dorfbewohner
  - Hauptcharakter

## 3. Aufbau der Spielwelt

- Die Mine besteht aus mehreren unterschiedlichen Ebenen.
- Jede Ebene umfasst genau 10 Level.
- Jedes zehnte Level endet mit einem verpflichtenden Bosskampf.
- Nach dem Bosskampf wird die nächste Ebene zugänglich.
- Die Ebenen unterscheiden sich optisch und spielerisch.
- Jede Ebene besitzt eigene:
  - Gegner
  - Fallen
  - Umgebungen
  - Ausrüstung und Beute
  - Bossgegner

### Geplante Ebenen

#### Ebene 1: Alte Mine

- Verlassene Minenstollen
- Loren und alte Werkzeuge
- Verfluchte Minenarbeiter
- Ratten und Fledermäuse
- Einstürzende Stollen
- Lorenfallen und Stachelfallen
- Boss: Der verfluchte Minenvorarbeiter

#### Ebene 2: Frosthöhlen

- Gefrorene Tunnel
- Eisformationen und Kristalle
- Eisgolems
- Frostspinnen
- Gefrorene Kreaturen
- Rutschige Böden und Eisspeere
- Boss: Der Frostwächter

#### Ebene 3: Lavakammern

- Heiße Höhlen
- Lavaströme
- Feuerdämonen
- Lavagolems
- Salamander
- Feuerfallen
- Boss: Der Flammenkoloss

#### Ebene 4: Verzauberter Dschungel

- Überwucherte Höhlen
- Leuchtende Pflanzen
- Giftige Gewächse
- Pflanzenmonster
- Riesige Insekten
- Ranken und Giftfallen
- Boss: Die Uralte Wurzel

### Weitere mögliche Ebenen

- Verlassener Tempel
- Schattenwelt
- Ursprung des Fluchs

Die Gesamtanzahl der Ebenen ist noch nicht festgelegt.

## 4. Levelaufbau und Dungeon-Generierung

- Jede Ebene besteht aus 10 Leveln.
- Jedes Level besteht aus mehreren Räumen.
- Die Räume sind handgefertigte Vorlagen.
- Das Spiel verbindet diese Räume zufällig miteinander.
- Dadurch entstehen unterschiedliche Dungeon-Aufbauten.
- Die Räume werden nicht vollständig zufällig generiert.
- Gegner, Truhen, Fallen und Ereignisse werden zufällig platziert.

### Geplanter Schwierigkeitsverlauf innerhalb einer Ebene

- Level 1: Einstieg und einfache Gegner
- Level 2: Mehr Gegner und erste Fallen
- Level 3: Stärkere Gegner
- Level 4: Schatz- oder Eliteraum
- Level 5: Schwierigerer Abschnitt
- Level 6: Neue Gegnertypen
- Level 7: Anspruchsvollere Fallen
- Level 8: Elitegegner und wertvolle Beute
- Level 9: Vorbereitung auf den Boss
- Level 10: Bosskampf

### Raumtypen

- Normalraum
- Schatzraum
- Fallenraum
- Eliteraum
- Händlerraum
- Geheimraum
- Bossraum

## 5. Raumübergänge und Türen

- Entscheidung: Door-System
- Räume sind durch Türen miteinander verbunden.
- Beim Betreten eines Kampf-Raums schließen sich die Türen.
- Gegner werden aktiviert oder erscheinen.
- Der Spieler muss alle Gegner besiegen.
- Nach dem Sieg öffnen sich die Türen wieder.
- Der Spieler kann anschließend den nächsten Raum betreten.
- Dadurch entstehen klar abgegrenzte Kampfsituationen.
- Der Spieler kann nicht einfach an Gegnern vorbeilaufen.

## 6. Bewegung und Kamera

- Bewegung in alle 360 Grad.
- Keine Bewegung auf einem Raster.
- Der Spieler kann sich frei in alle Richtungen bewegen.
- Die Kamera bleibt fest auf den jeweiligen Raum ausgerichtet.
- Die Kamera folgt dem Spieler nicht dynamisch.
- Kein dynamischer Zoom.
- Der gesamte Raum soll möglichst auf dem Bildschirm sichtbar sein.

## 7. Kampfsystem

- Echtzeitkampfsystem.
- Schnelle, direkte und reaktionsorientierte Kämpfe.
- Schwerpunkt auf Angriffskombos und Ausweichen.
- Keine Ausdauermechanik vorgesehen.

### Angriffssystem

- Entscheidung: Combo-System
- Normale Angriffe bilden eine aufeinanderfolgende Angriffskette.
- Vorgeschlagene Grundkombo:
  - Erster Angriff: schneller horizontaler Hieb.
  - Zweiter Angriff: diagonaler Gegenschlag.
  - Dritter Angriff: stärkerer Abschlussangriff.
- Die Kombo wird durch aufeinanderfolgende Eingaben ausgelöst.
- Bei zu langer Pause beginnt die Angriffskette wieder von vorne.
- Der Spieler kann die Kombo jederzeit durch Ausweichen unterbrechen.

### Schwerer Angriff

- Langsamer als normale Angriffe.
- Verursacht deutlich mehr Schaden.
- Kann Gegner zurückstoßen.
- Kann gegnerische Verteidigung durchbrechen.
- Kann mehrere Gegner treffen.

### Ausweichen

- Dash-Bewegung.
- Keine Ausdauerkosten.
- Abklingzeit: zunächst 1,2 Sekunden.
- Dash-Dauer: zunächst 0,2 Sekunden.
- Unverwundbarkeit: zunächst 0,15 Sekunden.
- Bewegungsdistanz: zunächst 2,5 Meter.
- Alle Werte sind vorläufig und müssen getestet werden.

### Vorgeschlagene PC-Steuerung

| Taste            | Funktion         |
| ---------------- | ---------------- |
| WASD             | Bewegung         |
| Linke Maustaste  | Normaler Angriff |
| Rechte Maustaste | Ausweichen       |
| E                | Interagieren     |
| I                | Inventar         |
| Leertaste        | Schwerer Angriff |
| ESC              | Menü             |

## 8. Gegner

Es gibt unterschiedliche Gegnertypen mit verschiedenen Verhaltensweisen.

- Nahkämpfer:
  - Greifen den Spieler direkt an.
- Fernkämpfer:
  - Greifen aus der Distanz an.
- Verteidiger:
  - Besitzen viel Lebensenergie oder blocken Angriffe.
- Assassinen:
  - Sind schnell, besitzen aber wenig Lebensenergie.
- Unterstützer:
  - Stärken andere Gegner.
- Elitegegner:
  - Besonders starke Varianten normaler Gegner.

Die Kombination verschiedener Gegnertypen soll den Spieler zu taktischem Vorgehen und guter Positionierung zwingen.

## 9. Bosskämpfe

- Entscheidung: Jeder Ebenenabschluss hat einen Pflichtboss.
- Bosskampf auf Level 10 jeder Ebene.
- Der Boss muss besiegt werden, um weiterzukommen.
- Jeder Boss besitzt:
  - Eine eigene Arena.
  - Eigene Musik.
  - Einzigartige Angriffsmuster.
  - Mehrere Kampfphasen.
  - Eine besondere Belohnung.
  - Einen Schlüssel oder Gegenstand zum Öffnen der nächsten Ebene.
- Bosse sollen unterschiedliche Mechaniken besitzen.
- Der Spieler muss Angriffsmuster erkennen und darauf reagieren.
- Bosse sollen nicht nur durch hohe Lebensenergie schwierig sein.

## 10. Ausrüstungssystem

- Ausrüstung ist zufallsbasiert.
- Gegenstände besitzen unterschiedliche Werte und Eigenschaften.
- Ausrüstung kann den Spielstil des Charakters verändern.

### Ausrüstungsslots

- Waffe
- Helm
- Brustpanzer
- Handschuhe
- Hose
- Schuhe
- Accessoire 1
- Accessoire 2

### Waffenbeispiele

- Kurzschwert
- Langschwert
- Zweihänder

### Rüstungsbeispiele

- Lederrüstung
- Kettenrüstung
- Schwere Rüstung

### Seltenheitsstufen

| Seltenheit | Farbe  | Wahrscheinlichkeit |
| ---------- | ------ | -----------------: |
| Common     | Weiß   |               60 % |
| Uncommon   | Grün   |               25 % |
| Rare       | Blau   |               10 % |
| Epic       | Lila   |                4 % |
| Legendary  | Orange |                1 % |

- Diese Wahrscheinlichkeiten gelten zunächst für gewöhnliche Beutequellen.
- Bosse und besondere Truhen besitzen eigene Beutetabellen.

### Zufällige Eigenschaften

Beispiele:

- +12 % Angriffsgeschwindigkeit
- +8 % kritische Trefferchance
- +5 HP bei kritischem Treffer
- +15 % Bewegungsgeschwindigkeit
- +10 % Frostschaden

### Besondere Ausrüstung

- Stiefel des Windes:
  - +15 % Bewegungsgeschwindigkeit.
- Ring des Blutes:
  - Kritische Treffer heilen 2 HP.
- Handschuhe der Wut:
  - Schnellere Angriffe.
- Frostamulett:
  - Angriffe verlangsamen Gegner.
- Helm des Wächters:
  - Reduziert erlittenen Schaden.
- Schattenklinge:
  - Chance auf zusätzlichen Schattenschaden.
- Klinge des Sturmwinds:
  - Geringerer Grundschaden.
  - Jeder dritte Angriff sendet eine Windklinge aus, die mehrere Gegner treffen kann.

### Biome-spezifische Beute

- Jede Ebene besitzt thematisch passende Ausrüstung.
- Frosthöhlen bieten beispielsweise häufiger Eiswaffen und Frostresistenz.
- Andere Gegenstände können trotzdem weiterhin gefunden werden.

## 11. Beutequellen

- Normale Truhen:
  - Gold
  - Heiltränke
  - Gewöhnliche Ausrüstung
  - Gelegentlich bessere Gegenstände
- Besondere Truhen:
  - Höhere Chancen auf seltene und epische Gegenstände.
- Normale Gegner:
  - Gold
  - Zufällige Gegenstände
- Elitegegner:
  - Bessere Beutechancen.
- Bosse:
  - Garantierte besondere Belohnung.
  - Hohe Chancen auf epische oder legendäre Gegenstände.

## 12. Charakterentwicklung

- Keine festen Klassen.
- Ein einziger Hauptcharakter.
- Der Spielstil entwickelt sich durch die gefundene Ausrüstung.
- Erfahrungspunkte erhält man durch:
  - Besiegen von Gegnern.
  - Besiegen von Bossen.
  - Erkunden besonderer Räume.
  - Abschließen von Herausforderungen.
- Bei jedem Levelaufstieg erhält der Spieler einen Statuspunkt.
- Charakterlevel und Ausrüstung sind beide wichtig für die Progression.

### Attribute

- Stärke:
  - Erhöht physischen Schaden.
- Vitalität:
  - Erhöht maximale Lebensenergie.
- Agilität:
  - Erhöht Bewegungsgeschwindigkeit.
- Geschicklichkeit:
  - Erhöht kritische Trefferchance.
- Resistenz:
  - Reduziert erlittenen Schaden.

### Fähigkeiten

- Kein klassischer Skilltree.
- Besondere Fähigkeiten werden hauptsächlich durch Ausrüstung freigeschaltet.
- Besondere Gegenstände können den Kampf und den Spielstil verändern.

## 13. Heilungssystem

- Heilung ist begrenzt.
- Heiltränke werden bei Gegnern oder in Truhen gefunden.
- Keine automatische vollständige Heilung nach einem Level.
- Maximal 3 Heiltränke gleichzeitig.
- Jeder Heiltrank stellt 35 % der maximalen Lebensenergie wieder her.
- Heiltränke können während eines Kampfes benutzt werden.
- Die Benutzung besitzt eine kurze Animation.
- Während der Animation kann der Spieler verwundbar sein.
- Besondere Räume können gelegentlich zusätzliche Heilungsmöglichkeiten bieten.

## 14. Händler

- Entscheidung: Händler sind sehr selten.
- Händler erscheinen zufällig in speziellen Räumen.
- Sie sind keine feste Station in jedem Level.
- Sie verkaufen beispielsweise:
  - Waffen
  - Rüstungen
  - Heiltränke
  - Accessoires
  - Besondere Gegenstände
- Bezahlt wird mit Gold.
- Gold wird durch Gegner, Truhen und Erkundung gefunden.
- Händler sollen besondere Begegnungen sein.
- Der Spieler muss überlegen, wann er sein Gold ausgibt.

## 15. Schwierigkeitsgrad

- Entscheidung: Hybrid-System
- Jede Ebene besitzt einen festen Grundschwierigkeitsgrad.
- Innerhalb einer Ebene steigt die Schwierigkeit zusätzlich an.
- Mit jeder neuen Ebene steigt der Grundschwierigkeitsgrad.
- Gegner werden stärker.
- Neue Gegnertypen kommen hinzu.
- Gegnerkombinationen werden anspruchsvoller.
- Elitegegner und Bosse bilden die Höhepunkte.

Der vorgeschlagene Schwierigkeitsverlauf innerhalb einer Ebene ist:

- Level 1: 1,0
- Level 2: 1,2
- Level 3: 1,4
- Level 4: 1,6
- Level 5: 1,8
- Level 6: 2,0
- Level 7: 2,2
- Level 8: 2,4
- Level 9: 2,7
- Level 10: 3,2

Diese Werte sind lediglich ein Konzept und keine finalen Spielwerte.

## 16. Permadeath

- Entscheidung: Vollständiger Permadeath.
- Beim Tod beginnt der Spieler komplett von vorne.
- Verloren gehen:
  - Gesamte Ausrüstung.
  - Inventargegenstände.
  - Gold.
  - Charakterlevel.
  - Statuspunkte.
  - Bossfortschritt.
  - Freigeschaltete Ebenen.
- Der Spieler startet wieder am Eingang der Mine.
- Es gibt keine permanenten Gameplay-Upgrades zwischen Durchläufen.

### Dauerhaft gespeicherte Statistiken

- Tiefste erreichte Ebene.
- Besiegte Bosse.
- Gesamte Spielzeit.
- Anzahl der Durchläufe.
- Höchstes erreichtes Charakterlevel.

## 17. Speichersystem

- Automatisches Speichern während eines Durchlaufs.
- Der aktuelle Spielstand soll nach dem Schließen des Spiels fortgesetzt werden können.
- Beim Tod wird der komplette Spielfortschritt des aktuellen Durchlaufs zurückgesetzt.
- Langfristige Statistiken und Rekorde bleiben erhalten.
