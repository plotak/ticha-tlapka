# Tichá tlapka

Kočičí souboj pro dva hráče přes internet. Leoš a Anténa se v nočním bytě přetahují o pamlsky.
Oba hráči zároveň a potají naplánují 3 kroky a pak se oba plány přehrají současně.

## Jak hrát

1. Jeden klikne na **Založit hru**.
2. Druhému se místnost objeví v menu v seznamu **Otevřené místnosti** – stačí kliknout na **Připojit**.
   (Jde to i přes čtyřpísmenný kód nebo odkaz.)
3. Vyberete si kočky a hostitel spustí hru.

Pravidla jsou ve hře pod tlačítkem **Jak se hraje**.

## Technika

- Čisté HTML, CSS a JavaScript, nic se nesestavuje. Stačí statický hosting (GitHub Pages).
- Zprávy mezi hráči jdou přes veřejné MQTT servery (HiveMQ, EMQX, Mosquitto) přes WebSocket,
  takže to projde za každým routerem a není potřeba vlastní server. Posílá se přes všechny naráz
  a duplicity se zahazují, takže výpadek jednoho serveru nevadí.
- Všechna grafika i zvuky se generují v kódu (canvas + WebAudio).

## Spuštění u sebe

```
python -m http.server 8765
```

a otevřít <http://localhost:8765>.
