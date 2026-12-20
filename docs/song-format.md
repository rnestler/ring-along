# Song format

Songs live in `songs/` as `.abc` files, written in a small subset of
[ABC notation](https://abcnotation.com/wiki/abc:standard:v2.1), the long-standing
text format for folk and traditional tunes. To add a song, write the file and add
its name to `songs/index.json`. Run `node --test` to check it.

Songs that may not be published (still under copyright) go into `songs/private/`, with
their own `songs/private/index.json`. That folder is git-ignored: its songs show up when
you run Ring Along locally, and `node --test` checks them too. `node tools/lock-songs.mjs`
encrypts them into `songs/locked.json` for the live site (unlocked there with a password).

## Example

```
X:4
T:Twinkle, Twinkle Little Star
M:4/4
L:1/4
Q:1/4=90
K:C
C C G G | A A G2 |
w: Twin-kle, twin-kle, lit-tle star,
F F E E | D D C2 |
w: How I won-der what you are.
```

## Header

| Field | Meaning | Example |
|---|---|---|
| `X:` | Tune number (ignored) | `X:1` |
| `T:` | Title, shown in the song list | `T:Jingle Bells` |
| `M:` | Metre: beats per bar, used for the count-in and metronome | `M:3/4`, `M:6/8`, `M:C` |
| `L:` | Default note length | `L:1/4` (a plain `C` is a quarter note) |
| `Q:` | Tempo: the beat and beats per minute | `Q:1/4=90`, `Q:3/8=60` |
| `K:` | Key: must be `C`; ends the header | `K:C` |

`%` starts a comment. Other ABC header fields (`C:` composer, `N:` notes, `S:` source, …)
are allowed and ignored.

## Notes = bells

| ABC | `C` | `D` | `E` | `F` | `G` | `A` | `B` | `c` |
|---|---|---|---|---|---|---|---|---|
| Bell | 1 red | 2 orange | 3 yellow | 4 light green | 5 dark green | 6 light blue | 7 dark blue | 8 pink |

Anything else (sharps `^`, flats `_`, octave marks `'` `,`, other lower-case notes) is an
error, because no bell can play it.

## Lengths

A number after the note multiplies the `L:` length; a slash divides it.
With `L:1/4`: `C` = 1 beat, `C2` = 2, `C3/2` = 1½, `C/` or `C/2` = ½, `C//` = ¼.

- Rest: `z` (takes lengths too: `z2`).
- Tie: `C2-C` is one note, 3 beats long, rung once. As in standard ABC, the tied note still
  counts for the lyrics: give it `_` (e.g. `w: long-_ note`); a syllable on it is an error.
- Bar lines `|` `||` `|]` are for reading only, but the tests check that every bar is full.
  A short first bar is a pickup and is fine.
- Chord symbols in quotes (`"C"`, `"G7"`, `"Am"`) give **easy mode** its notes: instead of
  the melody, the kids ring the chord's root (`"G7"` → bell 5) at every bar line, at every
  chord change and on every beat where the melody starts a note (not while the melody holds a
  longer note). In a rest it waits for the melody's next note. Put a chord before the note where it starts; it lasts until the next one.
  The root must be a bell (no `"Bb"` or `"F#m"`). A song without chords has no easy mode.
- Annotations (quotes starting with `^` or `_`) are shown in the lyric strip at the next
  note or rest, like a syllable: `"_👏"z` shows a clap hint during a rest.
- Not supported: repeats (`|:` `:|`; write the music out), `>` `<`, tuplets `(3`, chords `[CE]`.

## Lyrics

A `w:` line gives the syllables for the music line just above it, one per note:

| Write | Meaning |
|---|---|
| space or `-` | next note (`-` shows a hyphen: `Twin-kle`) |
| `_` | the previous syllable is held over one more note |
| `*` | this note has no syllable |
| `~` | joins words onto one note: `in~a` |

The number of syllables (counting `_` and `*`) must equal the number of notes in the line,
otherwise loading the song fails with a message naming the line.
