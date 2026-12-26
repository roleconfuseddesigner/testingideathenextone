# Five game demos

Five small auto battlers for iPhone, to find out which idea is fun.

1. **Wild Bench**: win safely, or catch what you need?
2. **Night Harvest**: cash in now, or let it grow?
3. **Creature Ranch**: who works, who rests, who fights?
4. **Splice**: keep two good ones, or gamble on one great one?
5. **Long Route**: take the safe path, or the one you need?

Choices made along the way are in [docs/DECISIONS.md](docs/DECISIONS.md).

## Play it

It is a plain web page with no build step. Serve this folder and open `index.html`.
On a real `https` address, one visit saves it for offline play. Use Share, then Add to Home Screen.

If you change any file, also change the version at the top of `sw.js`, or phones keep the old copy.

## Where things are

- `src/battle.js`: the automatic fight. No drawing.
- `src/stage.js`: drawing, dragging, hits and sparks.
- `src/ui.js`: buttons, cards, hearts and sound.
- `src/beasts.js`: the shared creatures.
- `src/games/`: one file per demo. The numbers to tweak are at the top of each.

## Check it

- `tools/par.sh wild 24 safe greedy smart`: bots play a demo with different habits.
- `node tools/fuzz.js`: 12,000 random fights, looking for crashes.
- `node tools/monkey.js wild 60`: random taps through the real interface, for 60 seconds.
