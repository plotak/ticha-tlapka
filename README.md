# Tichá tlapka

Kočičí souboj pro dva hráče přes internet. Leoš a Anténa se v nočním bytě přetahují o pamlsky.
Oba hráči zároveň a potají naplánují 3 kroky a pak se oba plány přehrají současně.

## Jak hrát

1. Jeden klikne na **Založit hru** a pošle druhému čtyřpísmenný kód (nebo odkaz).
2. Druhý zadá kód a klikne na **Připojit se**.
3. Vyberete si kočky a hostitel spustí hru.

Pravidla jsou ve hře pod tlačítkem **Jak se hraje**.

## Technika

- Čisté HTML, CSS a JavaScript, nic se nesestavuje. Stačí statický hosting (GitHub Pages).
- Spojení mezi hráči jde napřímo přes WebRTC ([PeerJS](https://peerjs.com/)), takže není potřeba vlastní server.
- Všechna grafika i zvuky se generují v kódu (canvas + WebAudio).

## Spuštění u sebe

```
python -m http.server 8765
```

a otevřít <http://localhost:8765>.
