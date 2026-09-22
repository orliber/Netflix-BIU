"""
Builds the seed movie catalog from films.json.

For every curated film it resolves the Wikipedia article, pulls structured facts
from Wikidata (release date, runtime, director, cast + characters, genres,
language, country, MPAA rating, IMDb id), downloads the Wikipedia poster and
renders a 1280x720 landscape artwork (blurred backdrop + centered poster) that
fits the landscape movie cards and the details banner of the web app.

Output:
  movies.json        - movie documents ready to POST to /api/movies
  images/<slug>.jpg  - landscape artwork for each movie

Run once on a machine with internet access (needs requests + Pillow):
  python3 build_catalog.py
The generated files are what the seeding script (../test.py) uses, so the
Docker seeding works offline.
"""
import io
import json
import os
import re
import sys
import time
from datetime import date

import requests
from PIL import Image, ImageDraw, ImageEnhance, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
IMAGES_DIR = os.path.join(HERE, "images")
WIKI_API = "https://en.wikipedia.org/w/api.php"
WIKIDATA_API = "https://www.wikidata.org/w/api.php"
HEADERS = {"User-Agent": "NetflixBIU-catalog-builder/1.0 (https://github.com/idorozin/Netflix-BIU)"}

ART_W, ART_H = 1280, 720

# MPAA rating label -> minimum age shown in the UI ("13+")
MPAA_AGE = {"G": 7, "PG": 7, "PG-13": 13, "R": 16, "NC-17": 18}

session = requests.Session()
session.headers.update(HEADERS)


def get_json(url, params):
    for attempt in range(5):
        r = session.get(url, params=params, timeout=30)
        if r.status_code == 429 or r.status_code >= 500:
            time.sleep(2 ** attempt)
            continue
        r.raise_for_status()
        return r.json()
    r.raise_for_status()


def download(url):
    for attempt in range(6):
        r = session.get(url, timeout=60)
        if r.status_code == 429:
            time.sleep(10 * (attempt + 1))
            continue
        r.raise_for_status()
        return r.content
    r.raise_for_status()


def chunks(items, size):
    for i in range(0, len(items), size):
        yield items[i:i + size]


def slugify(text):
    return re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-")


def resolve_wiki_pages(titles):
    """Wikipedia title -> {wikidata id, poster url, canonical title}."""
    result = {}
    for batch in chunks(titles, 50):
        data = get_json(WIKI_API, {
            "action": "query", "format": "json", "formatversion": 2,
            "titles": "|".join(batch), "redirects": 1,
            "prop": "pageprops", "ppprop": "wikibase_item",
        })
        query = data["query"]
        # Map requested title -> final title (through normalization and redirects)
        mapping = {t: t for t in batch}
        for key in ("normalized", "redirects"):
            for entry in query.get(key, []):
                for src, dst in mapping.items():
                    if dst == entry["from"]:
                        mapping[src] = entry["to"]
        pages = {p["title"]: p for p in query["pages"]}
        for src, dst in mapping.items():
            page = pages.get(dst, {})
            result[src] = {
                "title": dst,
                "qid": page.get("pageprops", {}).get("wikibase_item"),
                **parse_infobox(dst),
            }
    return result


def parse_infobox(title):
    """Poster URL and billed cast from the article's film infobox."""
    data = get_json(WIKI_API, {
        "action": "parse", "format": "json", "formatversion": 2,
        "page": title, "prop": "wikitext", "section": 0,
    })
    wikitext = data.get("parse", {}).get("wikitext", "")
    return {"poster": infobox_poster_url(wikitext), "starring": infobox_starring(wikitext)}


def infobox_starring(wikitext):
    """Actor names from '| starring =' (or '| voices =') in billing order."""
    m = re.search(r"^\s*\|\s*(?:starring|voices)\s*=(.*?)(?=^\s*\|\s*[a-z_ ]+=|^}})", wikitext, re.I | re.M | re.S)
    if not m:
        return []
    field = re.sub(r"<!--.*?-->|<ref[^>]*/>|<ref.*?</ref>", "", m.group(1), flags=re.S)
    field = re.sub(r"\[\[(?:[^\]|]*\|)?([^\]]+)\]\]", r"\1", field)  # [[Link|Name]] -> Name
    field = re.sub(r"{{\s*(?:plainlist|ubl|unbulleted list|flatlist)\s*\|?|}}", "", field, flags=re.I)
    names = [n.strip(" *\n'") for n in re.split(r"\||\n|<br\s*/?>", field)]
    return [n for n in names if n and "=" not in n][:6]


def infobox_poster_url(wikitext):
    """URL of the poster from the article infobox (film posters are non-free files,
    which the PageImages API deliberately never returns)."""
    m = re.search(r"^\s*\|\s*image\s*=\s*(?:\[\[)?(?:File:|Image:)?([^|\]\n<]+?\.(?:jpe?g|png|webp|gif))",
                  wikitext, re.I | re.M)
    if not m:
        return None
    info = get_json(WIKI_API, {
        "action": "query", "format": "json", "formatversion": 2,
        "titles": "File:" + m.group(1).strip(), "prop": "imageinfo",
        "iiprop": "url", "iiurlwidth": 900,
    })
    pages = info["query"]["pages"]
    ii = pages[0].get("imageinfo") if pages else None
    return (ii[0].get("thumburl") or ii[0].get("url")) if ii else None


def fetch_entities(ids, props):
    entities = {}
    for batch in chunks(sorted(set(ids)), 50):
        data = get_json(WIKIDATA_API, {
            "action": "wbgetentities", "format": "json",
            "ids": "|".join(batch), "props": props, "languages": "en|mul",
        })
        if "error" in data and len(batch) > 1:
            # One bad id fails the whole batch - fall back to fetching one by one
            for qid in batch:
                entities.update(fetch_entities([qid], props))
            continue
        entities.update(data.get("entities", {}))
    return entities


def label(entity):
    """English label, falling back to the language-neutral 'mul' label."""
    labels = entity.get("labels", {})
    return (labels.get("en") or labels.get("mul") or {}).get("value")


def claims(entity, prop):
    """Non-deprecated claims, preferred-rank ones first."""
    items = [c for c in entity.get("claims", {}).get(prop, []) if c.get("rank") != "deprecated"]
    return sorted(items, key=lambda c: c.get("rank") != "preferred")


def value(claim):
    snak = claim.get("mainsnak", {})
    return snak.get("datavalue", {}).get("value") if snak.get("snaktype") == "value" else None


def item_ids(entity, prop):
    return [v["id"] for v in map(value, claims(entity, prop)) if isinstance(v, dict) and "id" in v]


def parse_release(entity):
    dates = []
    for c in claims(entity, "P577"):
        v = value(c)
        if v and v.get("precision", 0) >= 11:
            m = re.match(r"\+(\d{4})-(\d{2})-(\d{2})", v["time"])
            if m:
                dates.append(date(*map(int, m.groups())))
    return min(dates) if dates else None


def parse_runtime(entity):
    for c in claims(entity, "P2047"):
        v = value(c)
        if v:
            minutes = round(float(v["amount"]))
            if v.get("unit", "").endswith("Q7727"):  # minute
                return minutes
            if v.get("unit", "").endswith("Q25235"):  # hour
                return round(minutes * 60)
    return None


def parse_cast(entity, limit=6):
    """[(actor qid, character qid or None, character string or None)] in listed order."""
    cast = []
    for c in claims(entity, "P161") or claims(entity, "P725"):
        v = value(c)
        if not isinstance(v, dict):
            continue
        quals = c.get("qualifiers", {})
        char_id = next((q["datavalue"]["value"]["id"] for q in quals.get("P453", []) if q.get("datavalue")), None)
        char_str = next((q["datavalue"]["value"] for q in quals.get("P4633", []) if q.get("datavalue")), None)
        cast.append((v["id"], char_id, char_str))
        if len(cast) == limit:
            break
    return cast


def clean_genre(label):
    label = re.sub(r"\s+film$", "", label).strip()
    if "based on" in label or label in ("film", "feature film"):
        return None
    return label[:1].upper() + label[1:]


def render_artwork(poster_bytes, out_path):
    poster = Image.open(io.BytesIO(poster_bytes)).convert("RGB")

    # Background: poster scaled to cover the frame, heavily blurred and darkened
    scale = max(ART_W / poster.width, ART_H / poster.height)
    bg = poster.resize((int(poster.width * scale) + 1, int(poster.height * scale) + 1), Image.LANCZOS)
    left, top = (bg.width - ART_W) // 2, (bg.height - ART_H) // 2
    bg = bg.crop((left, top, left + ART_W, top + ART_H))
    bg = bg.filter(ImageFilter.GaussianBlur(36))
    bg = ImageEnhance.Brightness(bg).enhance(0.45)
    bg = ImageEnhance.Color(bg).enhance(1.2)

    # Foreground: the sharp poster, centered so the cards' center crop keeps it
    fg_h = int(ART_H * 0.86)
    fg_w = int(poster.width * fg_h / poster.height)
    fg = poster.resize((fg_w, fg_h), Image.LANCZOS)
    x, y = (ART_W - fg_w) // 2, (ART_H - fg_h) // 2

    shadow = Image.new("L", (ART_W, ART_H), 0)
    ImageDraw.Draw(shadow).rectangle((x + 6, y + 12, x + fg_w + 6, y + fg_h + 12), fill=190)
    shadow = shadow.filter(ImageFilter.GaussianBlur(18))
    bg.paste(Image.new("RGB", (ART_W, ART_H), (0, 0, 0)), (0, 0), shadow)
    bg.paste(fg, (x, y))

    bg.save(out_path, "JPEG", quality=84, optimize=True, progressive=True)


def main():
    with open(os.path.join(HERE, "films.json"), encoding="utf-8") as f:
        curated = json.load(f)
    films = curated["films"]
    os.makedirs(IMAGES_DIR, exist_ok=True)

    print(f"Resolving {len(films)} Wikipedia articles...")
    pages = resolve_wiki_pages([f["wiki"] for f in films])
    missing = [f["wiki"] for f in films if not pages[f["wiki"]]["qid"]]
    if missing:
        sys.exit(f"Articles not found / without Wikidata item: {missing}")

    print("Fetching Wikidata entities...")
    film_entities = fetch_entities([p["qid"] for p in pages.values()], "labels|claims")

    # Everything we need a human-readable label for
    ref_ids = []
    for ent in film_entities.values():
        for prop in ("P57", "P136", "P364", "P495", "P1657", "P31"):
            ref_ids += item_ids(ent, prop)
        for actor, char, _ in parse_cast(ent, limit=200):
            ref_ids += [actor] + ([char] if char else [])
    labels = {qid: label(e) for qid, e in fetch_entities(ref_ids, "labels").items()}

    movies, problems = [], []
    for film in films:
        page = pages[film["wiki"]]
        ent = film_entities[page["qid"]]
        title = film.get("title") or label(ent) or page["title"]
        slug = slugify(title + ("-" + page["title"].split("(")[-1] if "(" in page["title"] else ""))

        kinds = [labels.get(q) or "" for q in item_ids(ent, "P31")]
        if not any("film" in k for k in kinds):
            problems.append(f"{title}: Wikidata item is not a film ({kinds})")

        release = parse_release(ent)
        runtime = parse_runtime(ent)
        directors = [labels.get(q) for q in item_ids(ent, "P57") if labels.get(q)]
        genres = [g for g in (clean_genre(labels.get(q) or "") for q in item_ids(ent, "P136")) if g]
        language = next((labels.get(q) for q in item_ids(ent, "P364") if labels.get(q)), None)
        country = next((labels.get(q) for q in item_ids(ent, "P495") if labels.get(q)), None)
        mpaa = next((labels.get(q) for q in item_ids(ent, "P1657") if labels.get(q)), None)
        imdb = next((value(c) for c in claims(ent, "P345")), None)

        # Billed cast from the infobox; characters from Wikidata cast qualifiers
        characters = {}
        for actor, char_id, char_str in parse_cast(ent, limit=200):
            role = char_str or (labels.get(char_id) if char_id else None)
            if labels.get(actor) and role:
                characters.setdefault(labels[actor], role)
        billed = page["starring"] or [labels.get(a) for a, _, _ in parse_cast(ent) if labels.get(a)]
        cast = film.get("cast") or [{"name": n, "role": characters.get(n, "")} for n in billed]

        age = film.get("age") or MPAA_AGE.get(mpaa)
        for field, val in (("release date", release), ("runtime", runtime), ("director", directors),
                           ("cast", cast), ("poster", page["poster"]), ("age rating", age)):
            if not val:
                problems.append(f"{title}: missing {field}")

        image_name = f"{slug}.jpg"
        image_path = os.path.join(IMAGES_DIR, image_name)
        if page["poster"] and not os.path.exists(image_path):
            render_artwork(download(page["poster"]), image_path)
            time.sleep(1.5)  # upload.wikimedia.org rate-limits bursts

        properties = {
            "genre": ", ".join(genres[:3]) or "Film",
            "language": (language or "English").title(),
            "director": ", ".join(directors),
        }
        if country:
            properties["country"] = country
        if mpaa:
            properties["rating"] = mpaa
        if imdb:
            properties["imdb"] = imdb

        movies.append({
            "name": title,
            "description": film["logline"],
            "age": age or 13,
            "time": f"{runtime // 60}h {runtime % 60}m" if runtime else "2h 0m",
            "releaseDate": release.isoformat() if release else None,
            "quality": "4K" if release and release.year >= 2016 else "HD",
            "cast": cast,
            "properties": properties,
            "author": ", ".join(directors) or "Unknown",
            "rows": film["rows"],
            "image": image_name,
            "wikipedia": "https://en.wikipedia.org/wiki/" + page["title"].replace(" ", "_"),
        })
        print(f"  ✓ {title} ({release.year if release else '?'}) - {properties['genre']}")

    with open(os.path.join(HERE, "movies.json"), "w", encoding="utf-8") as f:
        json.dump({"rows": curated["rows"], "movies": movies}, f, ensure_ascii=False, indent=2)

    print(f"\nWrote {len(movies)} movies to movies.json")
    if problems:
        print("\nNeeds attention:")
        for p in problems:
            print("  - " + p)


if __name__ == "__main__":
    main()
