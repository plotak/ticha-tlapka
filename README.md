# Kočičí hry

Dvě online hry pro dva hráče s Leošem a Anténou. Úvodní stránka (`index.html`) je rozcestník.

## Noční loupež (`loupez.html`) – spolupráce

Jedna kočka se v noci plíží bytem pro šunku, rybičky a myšku. Druhá sedí na skříni, vidí celý byt
a radí – sama ale nemůže nic dělat, jen mluvit. Lupič vidí ve tmě jen kousek kolem sebe.

- Týden má 7 nocí (pondělí → neděle), každá je těžší. Máte 3 životy. Role se po každé noci prohodí.
- Lednička má přeházené magnetky (hlídka má fotku, jak mají viset), skříňka má kódový zámek
  (hlídka má lísteček), myška je schovaná pod nábytkem.
- Vrzající prkna, spánek páníčka, robotický vysavač a lampy s čidlem vidí jen hlídka.
- Leoš se u rozsvícené lampy zasekne a vypaluje si oči. Anténa shodí hrnek, když se neplíží.
- Ovládání lupiče: šipky/WASD, Shift = plížení, E/mezerník = akce.
- „Vyzkoušet si to sám“ = trénink, kdy vidíš obojí najednou.

## Tichá tlapka (`tlapka.html`) – proti sobě

Oba hráči zároveň a potají naplánují 3 kroky a pak se oba plány přehrají současně.
Kdo první sní 5 pamlsků, vyhrává kolo.

## Jak začít hrát

1. Jeden klikne na **Založit hru**.
2. Druhému se místnost objeví v menu v seznamu **Otevřené místnosti** – stačí kliknout na **Připojit**.
   (Jde to i přes čtyřpísmenný kód nebo odkaz.)
3. Vyberete si kočky a hostitel spustí hru.

## Technika

- Čisté HTML, CSS a JavaScript, nic se nesestavuje. Stačí statický hosting (GitHub Pages).
- Zprávy mezi hráči jdou přes veřejné MQTT servery (HiveMQ, EMQX, Mosquitto) přes WebSocket,
  takže to projde za každým routerem a není potřeba vlastní server. Posílá se přes všechny naráz
  a duplicity se zahazují, takže výpadek jednoho serveru nevadí.
- Všechna grafika i zvuky se generují v kódu (canvas + WebAudio).
- Při každé nové verzi zvýšit `?v=` u CSS/JS v HTML, ať prohlížeč nemíchá staré a nové soubory.

## Spuštění u sebe

```
python -m http.server 8765
```

a otevřít <http://localhost:8765>.
