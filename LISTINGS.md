# Listing The Broadway Addicts on MusicBrainz and Wikidata

Do MusicBrainz first. It gives the band an ID (MBID) that Wikidata asks for.
Everything below comes from the site and the No Act Bandcamp page.

**Check these before you submit:**
- **Full names.** These databases want real or credited names, not stage names. Below I've used Dilip Venkateswaran and Vidyuth Subramanian, with "communalrat" and "Vidyuth S" as aliases.
- **Srinivas.** Bandcamp credits him as "Srinivas Atv". Add that as an alias of Srinivas Vijayakumar.
- **Track 1.** Bandcamp calls it "Introducing The Broadway Addict" and Spotify calls it "Introducing the Broadway Addicts". Pick one. MusicBrainz follows the release itself, so use Bandcamp's spelling for the Bandcamp release.

---

## MusicBrainz (musicbrainz.org)

### 1. Add the artist (Editing → Add artist)

| Field | Value |
|---|---|
| Name | The Broadway Addicts |
| Sort name | Broadway Addicts, The |
| Disambiguation | Chennai post-punk band |
| Type | Group |
| Area | Chennai |
| Begin date | 2013-06 |
| Aliases | TBA |

**External links:**
- https://thebroadwayaddicts.com/ (official homepage)
- https://thebroadwayaddicts.bandcamp.com/ (Bandcamp)
- Spotify **artist** link (open the band on Spotify → Share → Copy link to artist)
- https://youtube.com/@thebroadwayaddicts1209 (YouTube)
- https://www.instagram.com/thebroadwayaddicts/ (social network)
- https://www.facebook.com/TheBroadwayAddicts/ (social network)

**Tags / genres:** post-punk, garage, indie

### 2. Add the members (one artist each, Type: Person)

Then, on the band page, add a **"member of band"** relationship for each, with their instruments:

| Person | Area | Instruments | Aliases |
|---|---|---|---|
| Srinivas Vijayakumar | Chennai | lead vocals, guitar | Srinivas Atv |
| Dilip Venkateswaran | Chennai | guitar (also bass on No Act) | communalrat |
| Vidyuth Subramanian | Chennai | bass guitar | Vidyuth S |
| Vijay Sudarsan | Chennai | drums | |

Add personal links where they want them: https://srinivas-v.space/, instagram.com/communalrat, instagram.com/vidyuthsubraman, instagram.com/b_v_s_1994.

### 3. Add the release (Editing → Add release)

| Field | Value |
|---|---|
| Title | No Act |
| Artist | The Broadway Addicts |
| Primary type | EP |
| Status | Official |
| Language / script | English / Latin |
| Date | 2015-11-14 |
| Country | [Worldwide] (the usual choice for digital releases) |
| Label | [no label] |
| Packaging | None |
| Medium format | Digital Media |

**Tracklist:**

| # | Title | Length |
|---|---|---|
| 1 | Introducing The Broadway Addict | 2:03 |
| 2 | Running With The Gun | 3:55 |
| 3 | My New Friend | 3:31 |
| 4 | Make Me Dry | 3:24 |
| 5 | Mister Sir | 2:49 |
| 6 | Kiss Me Now | 4:05 |
| 7 | Tad | 3:03 |
| 8 | Return Of The Addicts | 2:02 |

**External links:**
- https://thebroadwayaddicts.bandcamp.com/album/no-act (purchase for download / free streaming)
- https://open.spotify.com/album/0vwhNLDfVE0jWfro5JtDk7 (free streaming)

**Credits (relationships, from the Bandcamp liner notes):**
- Srinivas Vijayakumar (credited as "Srinivas Atv"): guitars, vocals, lyricist on all tracks
- Dilip Venkateswaran: bass, programming, producer, mix
- Vijay Sudarsan: drums
- Danny (credited "Danny (Devil)"): drums on *Running With The Gun* and *My New Friend*
- Mastering: StudioFuzz, Delhi (add as a place, or leave it in the annotation)
- Artwork: Kevin Miranda

Upload the cover art too (the No Act sleeve).

When it's saved, copy the band's **MBID**: the long code in its URL, `musicbrainz.org/artist/<MBID>`.

---

## Wikidata (wikidata.org → Create a new Item)

**Label:** The Broadway Addicts
**Description:** Indian post-punk band from Chennai
**Also known as:** TBA, Broadway Addicts

**Statements.** Type the property name into "add statement"; Wikidata finds it:

| Property | Value |
|---|---|
| instance of (P31) | musical group |
| genre (P136) | post-punk |
| country of origin (P495) | India |
| location of formation (P740) | Chennai |
| inception (P571) | June 2013 |
| official website (P856) | https://thebroadwayaddicts.com/ |
| MusicBrainz artist ID (P434) | acc289b8-8698-4ac2-b2f2-920c4eae4844 |
| Spotify artist ID (P1902) | *the code after /artist/ in the Spotify artist link* |
| Bandcamp profile ID (P3283) | thebroadwayaddicts |
| YouTube channel ID (P2397) | *the "UC…" channel ID: YouTube → the channel → About → Share channel → Copy channel ID* |
| Instagram username (P2003) | thebroadwayaddicts |
| Facebook username (P2013) | TheBroadwayAddicts |

**References:** on inception, location and genre, add a reference with
**reference URL (P854)** = https://thebroadwayaddicts.bandcamp.com/ (or the MusicBrainz page).
Items without references are the ones that get deleted.

Skip creating items for the individual members for now. People need their own sources, or they get deleted. The band item is the one Google uses.

Optional, later: an item for the EP, *No Act* (instance of: album; form of creative work: extended play; performer: The Broadway Addicts; publication date: 14 November 2015; Bandcamp album link).
