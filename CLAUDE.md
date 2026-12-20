# Ring Along — project brief

Working name: **Ring Along** (pun on "sing-along"). Backups: *Do-Re-Ring*, *Bell Band*.
Avoid "Hero" (Guitar Hero trademark) and "Rainbow Bells" (too close to the product name
"Rainbow Music Bells"; would look like an official app). If the product needs mentioning,
use a subtitle: *"Ring Along – play songs on your Rainbow Music Bells"*.

## Concept

A Guitar Hero–style interface that helps **kids perform songs** on a set of **real, physical
handbells** ("Rainbow Music Bells"). The app does not make the bell sound — the kids ring
the real bells. The screen shows notes scrolling toward a hit line, one lane per bell,
coloured like the bells, with the lyrics underneath so kids can sing while ringing.

Why it's needed: the paper song sheet that comes with the bells only shows *which* bell
to ring (numbers above lyrics), not *when*. Kids must already know the tune. The scrolling
notes add the timing.

## The bells

8 bells, one C-major octave, numbered and colour-coded:

| Bell | Note | Colour       |
|------|------|--------------|
| 1    | C    | red          |
| 2    | D    | orange       |
| 3    | E    | yellow       |
| 4    | F    | light green  |
| 5    | G    | dark green   |
| 6    | A    | light blue   |
| 7    | B    | dark blue    |
| 8    | C'   | pink/magenta |

Colour must be enough to play (young kids may not read numbers yet). Show the number too.

## Songs (from the included song sheet)

All are traditional / public domain (incl. the old English text of Brahms' Lullaby), so
melodies and lyrics can be bundled.

Below: bell numbers per lyric line, **transcribed as-is from a scan of the sheet**.
Some arrangements are simplified versus the well-known melody (e.g. Mary Had a Little Lamb
line 1 ends 3 3 3 instead of 3 5 5). Double-check against the scan if anything looks off.

The sheet has no rhythm. Rhythm, tempo and syllable alignment were added in `songs/*.abc`;
the Brahms Lullaby alignment (lines 1–2) is still a best guess.

```
MARY HAD A LITTLE LAMB
3 2 1 2 3 3 3   2 2 2   3 3 3            | Mary had a little lamb, little lamb, little lamb.
3 2 1 2 3 3 3 3 2 2 3 2 1                | Mary had a little lamb its fleece was white as snow.

OLD MACDONALD HAD A FARM
4 4 4 1 2 2 1   6 6 5 5 4                | Old MacDonald had a farm E-I-E-I-O
1 4 4 4 1 2 2 1   6 6 5 5 4              | And on that farm he had a cow E-I-E-I-O
4 4 4 4 4 4 4 4 4 4                      | With a moo-moo here, and a moo-moo there
4 4 4 4 4 4 4 4 4 4 4 4                  | Here a moo there a moo Everywhere a moo moo
4 4 4 1 2 2 1   6 6 5 5 4                | Old MacDonald had a farm E-I-E-I-O

JINGLE BELLS
3 3 3   3 3 3   3 5 1 2 3                | Jingle bells, jingle bells, jingle all the way
4 4 4 4 4 3 3 3 3 5 5 4 2 1              | Oh what fun it is to ride in a one horse open sleigh

TWINKLE, TWINKLE LITTLE STAR
1 1 5 5 6 6 5                            | Twinkle, twinkle little star
4 4 3 3 2 2 1                            | How I wonder what you are
5 5 4 4 3 3 2                            | Up above the world so high
5 5 4 4 3 3 2                            | Like a diamond in the sky
1 1 5 5 6 6 5                            | Twinkle, twinkle little star
4 4 3 3 2 2 1                            | How I wonder what you are

ROW ROW ROW YOUR BOAT
1 1 1 2 3   3 2 3 4 5                    | Row row row your boat, gently down the stream
8 8 8 5 5 5 3 3 3 1 1 1 5 4 3 2 1        | Merrily, merrily, merrily, merrily, life is but a dream

JOY TO THE WORLD
8 7 6 5 4 3 2 1                          | Joy to the world! The Lord is come.
5 6 6 7 7 8                              | Let earth receive her King.
8 8 7 6 5 5 4 3 8 8 7 6 5 5 4 3          | Let every heart prepare Him room.
3 3 3 3 3 4 5   4 3 2 2 2 2 3 4          | And heav'n and nature sing. And heav'n and nature sing.
3 2 1 8 6 5 4 3 4 3 2 1                  | And heav'n and heav'n and nature sing.

LONDON BRIDGE
5 6 5 4 3 4 5   2 3 4   3 4 5            | London Bridge is falling down, falling down, falling down
5 6 5 4 3 4 5   2 5 3 1                  | London Bridge is falling down, my fair lady

LULLABY (Brahms)
3 3 5 3 3 5   3 5 8 7 6 6 5              | Lullaby, and good night, with pink roses bedight,
2 3 4 2 2 3 4   2 4 7 6 5 7 8            | With lilies o'erspread, is my baby's sweet head.
1 1 8 6 4 5                              | Lay you down now, and rest,
3 1 4 5 6 5                              | May your slumber be blessed!
1 1 8 6 4 5                              | Lay you down now, and rest,
3 1 4 3 2 1                              | May thy slumber be blessed!
```

## Decisions (v1)

- **Platform:** static HTML + JavaScript (ES modules, no build step, no npm dependencies),
  served over http (GitHub Pages or `python -m http.server`). Shown on a **TV/projector**.
- **Group play:** kids share the bells; one lane per bell, only lanes the song uses are shown.
- **Calm UI for young kids:** soft dark background; only motion is the scrolling and a soft
  glow on the bell icon while its note sounds. No scores, no "miss".
- **Layout:** notes move right to left in horizontal lanes (bell 1 at the bottom); lyrics in
  a strip at the bottom, each syllable under its note.
- **Audio:** count-in + optional quiet metronome. Optional **Melody** setting (off by default,
  key P cycles off / tune / chords / both; chords = the roots easy mode rings, an octave lower
  in "both") plays the tune with a soft synthesized bell (bells 1–8 = C5–C6, rings and fades like a
  real bell); volume in `MELODY_VOLUME` in `js/audio.js`.
- **Easy mode:** toggle (key E) that replaces the melody by the chord roots from the songs'
  ABC chord symbols, a note at every bar line, chord change and beat where the melody starts
  a note (not in held notes; in a rest it waits for the melody) (`js/easy.js`). Lyrics and
  the melody preview keep following the tune. Every song needs chords (tested).
- **Speed:** Slow (0.6×) / Normal.
- **Controls:** keyboard, mouse and presenter remote (PageUp/PageDown/arrows, '.'/b, F5).
- **Phone remote:** `remote.html`, paired via a QR code shown on request (button / R key on
  the song list). WebRTC data channel with PeerJS (its free public server only for pairing); protocol in `js/link.js`,
  TV side in `js/remote-host.js`. Sound needs one key press/click on the TV first
  (`audioReady`). Libraries are copied into `vendor/`, no CDN.
- **Song format:** a subset of ABC notation in `songs/*.abc` (see `docs/song-format.md`).
  Songs follow the well-known tunes; differences from the printed sheet are listed in
  `docs/songs.md` and must be kept up to date.
- **Private songs:** songs that may not be published (copyright) go into the git-ignored
  `songs/private/` (own `index.json`, plus `NOTES.md` with the adaptations); loaded only if
  present. For the live site, `node tools/lock-songs.mjs` encrypts them into
  `songs/locked.json` (AES-GCM, PBKDF2; `js/lock.js`), unlocked with a password via
  "🔒 More songs". `node tools/unlock-songs.mjs` restores `songs/private/` (with `NOTES.md`)
  from it. Never commit the password or the plain songs.
- **Tests:** `node --test` (parser + all bundled songs).

## Still open

- Microphone pitch detection as a later extra (`activeNotesAt` in `js/player.js` is the hook).
  The exact pitch range of the bells is unknown.
- Per-player lane highlighting.

## Useful references

- Web Audio API (timing, metronome, synth): https://developer.mozilla.org/en-US/docs/Web/API/Web_Audio_API
- Microphone access: https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getUserMedia
- Pitch detection library for JS (if doing hit detection): https://github.com/ianprime0509/pitchy
