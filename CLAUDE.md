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

**The sheet has no rhythm. Note durations (and tempo) still need to be added for every song.**
Syllable-to-note alignment also needs to be worked out.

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

## Open questions (not decided yet)

- **Platform:** browser web app, tablet app, or something else? Big screen (TV) for a group?
- **One kid or a group?** With 8 bells, several kids can each hold one or two bells —
  the UI could highlight "your" lanes per player.
- **Scoring / hit detection:** pure play-along display (no detection), or listen via the
  microphone and detect which bell rang (pitch detection) to give feedback? Keep it
  encouraging for kids — no harsh "miss" penalties.
- **Audio:** optional backing track / metronome / count-in; optional "demo" mode that
  plays the tune so kids can learn it first.
- **Song format:** suggested per note: `bell` (1–8), `duration` (in beats), `syllable`;
  per song: `title`, `tempo` (BPM), `timeSignature`. Store as JSON so new songs can be added.
- **Tempo control:** slow mode for practice.
- Exact pitch range of the bells is unknown (needed if doing pitch detection).

## Useful references

- Web Audio API (timing, metronome, synth): https://developer.mozilla.org/en-US/docs/Web/API/Web_Audio_API
- Microphone access: https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getUserMedia
- Pitch detection library for JS (if doing hit detection): https://github.com/ianprime0509/pitchy
