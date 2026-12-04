# Ring Along

Play songs on your Rainbow Music Bells.

A calm play-along screen for young kids: coloured notes slide toward a line, one lane per
bell, with the lyrics underneath. The kids ring the real bells; the app only shows *when*.
Made for a TV or projector, with a group of kids sharing the 8 bells.

**Play it: <https://ring-along.rnstlr.ch/>**

## Run it locally

It is a static web page (HTML + JavaScript, no build step). Browsers do not load the song
files from `file://`, so serve the folder:

```sh
python -m http.server 8000
# open http://localhost:8000
```

The live site is served by GitHub Pages from `main`.

## Controls

| | Keyboard | Presenter remote |
|---|---|---|
| Choose a song | ▲ ▼ | ◀ ▶ |
| Open / start / pause | Space or Enter | ▶ (or the "blank screen" button in the song list) |
| Back | Esc | ◀ |
| Slow / Normal | S | |
| Metronome on / off | M | |

## Songs

Songs are ABC notation files in `songs/`. See [docs/song-format.md](docs/song-format.md)
to add one, and [docs/songs.md](docs/songs.md) for how the bundled songs differ from the
printed sheet.

## Tests

```sh
node --test
```
