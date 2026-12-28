import collections
import concurrent.futures as cf
import glob
import json
import pathlib
import re
import subprocess
import urllib.request

HERE = pathlib.Path(__file__).parent
RAW = HERE / "raw"
SINCE = "2024-01-01"
MIN_PAIR = 5
HARD = re.compile(r"stun|knock|root|charm|fear|flee|taunt|suppress|asleep|polymorph|berserk|immobiliz|pull|drag|airborne", re.I)
CLIENT = "https://raw.communitydragon.org/latest/plugins/rcp-be-lol-game-data/global/default/v1/champions/"
DDRAGON = "https://ddragon.leagueoflegends.com"
ALIASES = {"nunu": "Nunu", "wukong": "MonkeyKing", "renataglasc": "Renata", "drmundo": "DrMundo"}


def fetch(url):
    request = urllib.request.Request(url, headers={"User-Agent": "poolcheck data build"})
    return json.load(urllib.request.urlopen(request, timeout=30))


def squash(name):
    return re.sub(r"[^a-z]", "", name.lower())


def champions():
    version = fetch(f"{DDRAGON}/api/versions.json")[0]
    full = fetch(f"{DDRAGON}/cdn/{version}/data/en_US/championFull.json")["data"]
    with cf.ThreadPoolExecutor(12) as pool:
        client = list(pool.map(lambda c: fetch(f"{CLIENT}{c['key']}.json"), full.values()))
    rows = []
    for champion, extra in zip(full.values(), client):
        style = extra["playstyleInfo"]
        hard = "".join(
            key
            for key, spell in zip("QWER", champion["spells"])
            if any(HARD.search(s) for s in re.findall(r"<status>(.*?)</status>", spell["tooltip"]))
        )
        rows.append(
            {
                "id": champion["id"],
                "name": champion["name"],
                "damage": {"kPhysical": "physical", "kMagic": "magic", "kMixed": "mixed"}[extra["tacticalInfo"]["damageType"]],
                "control": style["crowdControl"],
                "tough": style["durability"],
                "ranged": extra["tacticalInfo"]["attackType"] == "ranged",
                "hard": hard,
            }
        )
    rows.sort(key=lambda r: r["name"])
    return version, rows


def portraits(version, rows):
    out = HERE.parent / "public" / "champions"
    out.mkdir(exist_ok=True)

    def save(row):
        source = RAW / f"{row['id']}.png"
        url = f"{DDRAGON}/cdn/{version}/img/champion/{row['id']}.png"
        subprocess.run(["curl", "-sf", "--retry", "5", "--retry-all-errors", url, "-o", str(source)], check=True)
        target = out / f"{row['id']}.webp"
        subprocess.run(["cwebp", "-quiet", "-q", "84", str(source), "-o", str(target)], check=True)

    with cf.ThreadPoolExecutor(4) as pool:
        list(pool.map(save, rows))


def pro_games():
    seen = {}
    for path in sorted(glob.glob(str(RAW / "*.json"))):
        for game in json.load(open(path)):
            if game["DateTime UTC"] >= SINCE and game["Winner"] in ("1", "2"):
                seen[game["GameId"]] = game
    return list(seen.values())


def main():
    version, rows = champions()
    portraits(version, rows)
    index = {squash(r["name"]): i for i, r in enumerate(rows)}
    index.update({squash(r["id"]): i for i, r in enumerate(rows)})
    for alias, champion in ALIASES.items():
        index[alias] = next(i for i, r in enumerate(rows) if r["id"] == champion)

    lanes, pairs = collections.defaultdict(lambda: [0, 0]), collections.defaultdict(lambda: [0, 0])
    played = collections.Counter()
    unknown, used, dates = collections.Counter(), 0, []
    for game in pro_games():
        teams = [[squash(html_name(n)) for n in (game[f"Team{t}Picks"] or "").split(",")] for t in (1, 2)]
        missing = [n for team in teams for n in team if n not in index]
        if missing or any(len(t) != 5 for t in teams):
            unknown.update(missing)
            continue
        used += 1
        dates.append(game["DateTime UTC"][:10])
        blue, red = ([index[n] for n in t] for t in teams)
        won = game["Winner"] == "1"
        for role in range(5):
            played[blue[role], role] += 1
            played[red[role], role] += 1
            a, b, first = (blue[role], red[role], won) if blue[role] < red[role] else (red[role], blue[role], not won)
            lanes[role, a, b][0] += 1
            lanes[role, a, b][1] += first
        for team, result in ((blue, won), (red, not won)):
            for r in range(5):
                for q in range(r + 1, 5):
                    pairs[r, team[r], q, team[q]][0] += 1
                    pairs[r, team[r], q, team[q]][1] += result

    for i, row in enumerate(rows):
        row["roles"] = [played[i, r] for r in range(5)]
    src = HERE.parent / "src" / "data"
    src.mkdir(exist_ok=True)
    (src / "champions.json").write_text(json.dumps(rows, separators=(",", ":"), ensure_ascii=False))
    (src / "meta.json").write_text(json.dumps({"version": version, "games": used, "from": min(dates), "to": max(dates)}))
    public = HERE.parent / "public" / "data"
    public.mkdir(exist_ok=True)
    (public / "pro.json").write_text(
        json.dumps(
            {
                "lanes": [[*k, *v] for k, v in sorted(lanes.items())],
                "pairs": [[*k, *v] for k, v in sorted(pairs.items()) if v[0] >= MIN_PAIR],
            },
            separators=(",", ":"),
        )
    )
    print(version, "games", used, min(dates), max(dates), "lanes", len(lanes), "pairs", sum(v[0] >= MIN_PAIR for v in pairs.values()), "skipped names", unknown.most_common(8))


def html_name(name):
    return name.replace("&amp;", "&").split("&")[0].strip()


if __name__ == "__main__":
    main()
