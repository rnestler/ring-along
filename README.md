# Ring Along

Play songs on your Rainbow Music Bells.

A calm play-along screen for young kids: coloured notes slide toward a line, one lane per
bell, with the lyrics underneath. The kids ring the real bells; the app only shows *when*.
To learn a new song first, switch on **Melody** and the app plays the tune along with the notes
(or only the chord roots, or both).
For the youngest, **Easy** shows only the root of each chord instead of the melody: one bell at a time, rung on the beats where the melody rings.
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
| Melody: off → tune → chords → both | P | |
| Easy (chord roots only) on / off | E | |
| Phone remote QR code | R | |

## Phone remote

Click **📱 Phone remote** on the TV's song list (or press R) to show a large QR code. Scan it
with a phone to open a remote control:
pick a song, start, pause, go back, switch Slow/Normal, the metronome, the melody and easy mode, and see what the
TV is doing. Several phones can connect at once.

- Browsers only allow sound after someone presses a key or clicks on the TV page. Opening the
  QR code does that; after a TV reload, press a key once before starting from the phone.
- Once paired, the phone reconnects on its own, also after the TV page reloads.
- Phone and TV connect directly over WebRTC. Only the pairing goes through the free public
  [PeerJS](https://peerjs.com/) server, so the remote needs internet access, and on some
  restricted networks the direct connection may fail. Keyboard and clicker always keep working.
- The libraries are copied into `vendor/` (PeerJS 1.5.5, qrcode-generator 2.0.4, both MIT).

## Songs

Songs are ABC notation files in `songs/`. See [docs/song-format.md](docs/song-format.md)
to add one, and [docs/songs.md](docs/songs.md) for how the bundled songs differ from the
printed sheet.

Songs that may not be published go into the git-ignored `songs/private/` folder (with its
own `index.json`); they appear when running locally. For the live site, they are stored
encrypted in `songs/locked.json`: click **🔒 More songs** on the song list and enter the
password (optionally remembered on that device). After changing a private song, lock again
and commit `songs/locked.json`:

```sh
node tools/lock-songs.mjs     # asks for the password
node tools/unlock-songs.mjs   # the reverse: restores songs/private/ (e.g. on another machine)
```

Anyone can download the encrypted file and try passwords on it, so use a long password,
and keep it in the family. Old versions stay in the git history.

## Tests

```sh
node --test
```
