# backroad rally

A small top-down rally game with a diorama look, for the browser. This is a personal fork of
[jason-c-dev/backroad-rally](https://github.com/jason-c-dev/backroad-rally), which you can
[play online](https://jason-c-dev.github.io/backroad-rally/) as the original.

![A handbrake slide through the forest at sunset](docs/images/slide-sunset.jpg)

## Goal

Take the original further as a game to drive. Current thinking on where to go:

- Handling and controls first: a handbrake that works for turns, steering that doesn't bite
  without warning, and better physics in general.
- A better chase camera, livelier spectators and better effects such as dust.
- More interesting stages, and a mini map.
- Rivals that are harder to beat, and in time rival cars on the road with contact rather
  than ghosts.

## Docs

- [AGENTS.md](AGENTS.md): how to run, test and build it.
- [Technical reference](docs/reference.md): how each system works, the URL options and the
  check scripts.
- [The making-of](docs/making-of/README.md): the original author's account of how it was
  built. Chapters 7 and 8 explain many choices that look odd in the code.

## Credits

- The original game, its code and its assets are by jason-c-dev, MIT licensed (see
  [LICENSE](LICENSE)). The original README says the code is MIT; it does not say the same
  explicitly of the models, sounds and music.
- The original was inspired by [art of rally](https://artofrally.com/) by Funselektor Labs, with
  no connection to its makers and nothing taken from it.
- three.js (MIT), Rapier (Apache-2.0), the Inter font (SIL OFL 1.1, `public/fonts/OFL.txt`).
  Sound effects and music were generated with ElevenLabs for the original.
