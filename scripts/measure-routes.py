"""Counts again what /bitboard/ rests on: every IPv4 route on the internet, and the evening in 2008
when one that was more exact took YouTube's addresses. Run by hand, with a folder that holds the
files, which are not fetched here because they come to about 90 MB:

    python scripts/measure-routes.py <folder> [<where to write>]

It needs, from RouteViews' archive (https://archive.routeviews.org/, CC BY 4.0), one table of
routes for now, one for 2002 and the changes of 24 February 2008 from 18:39 to 21:26:

    rib.YYYYMMDD.HHMM.bz2    bgpdata/<year>.<month>/RIBS/ (the newest one is taken as now)
    rib.20020101.0027.bz2    bgpdata/2002.01/RIBS/
    updates.20080224.*.bz2   bgpdata/2008.02/UPDATES/

and names.csv, the networks that Wikidata has a number for (CC0), from query.wikidata.org:

    SELECT ?n ?name WHERE { ?x wdt:P3797 ?n. ?x rdfs:label ?name. FILTER(lang(?name) = "en") }

RouteViews' files hold no names, and the lists of names that the registries keep may not be passed
on. Afterwards run build-bitboard.mjs, which stops when the text no longer agrees, read the text
through, and run tests/bitboard/run.mjs.
"""
import bz2
import collections
import csv
import json
import struct
import sys
from pathlib import Path

BITBOARD = Path(__file__).resolve().parent.parent / "bitboard"
U16 = struct.Struct(">H").unpack_from
HEAD = struct.Struct(">IHHI").unpack_from
PAKISTAN, YOUTUBE = 17557, 36561
SHORT = {16509: "Amazon", 396982: "Google Cloud", 8560: "IONOS", 714: "Apple", 4134: "China Telecom", 24940: "Hetzner", 4155: "US Department of Agriculture"}


# ---------- reading the files (MRT, RFC 6396) ----------
def records(path):
    """Gives (time, type, subtype, the bytes, where it starts, how long it is) for each record."""
    unzip, held, at = bz2.BZ2Decompressor(), b"", 0
    with open(path, "rb") as file:
        while True:
            while len(held) - at < 12 or len(held) - at < 12 + HEAD(held, at)[3]:
                raw = file.read(1 << 20) if unzip.needs_input or unzip.eof else b""
                if unzip.eof:
                    raw, unzip = unzip.unused_data + raw, bz2.BZ2Decompressor()
                if not raw and unzip.needs_input:
                    return
                held, at = held[at:] + unzip.decompress(raw, 1 << 24), 0
            time, kind, sub, size = HEAD(held, at)
            yield time, kind, sub, held, at + 12, size
            at += 12 + size


def origin(data, at, end, wide):
    """The network a route starts from: the last number on its path, or -1 for a set of them."""
    while at < end:
        flags, kind = data[at], data[at + 1]
        size, at = (U16(data, at + 2)[0], at + 4) if flags & 16 else (data[at + 2], at + 3)
        if kind == 2:
            step, last, width = at, None, 4 if wide else 2
            while step < at + size:
                part, count = data[step], data[step + 1]
                if part == 2 and count:
                    last = int.from_bytes(data[step + 2 + (count - 1) * width:step + 2 + count * width], "big")
                elif part == 1:
                    last = -1
                step += 2 + count * width
            return last
        at += size
    return None


def table(path):
    """Every IPv4 route as (first address, length, networks that held it, most common origin), and
    how many networks report."""
    rows, old, listeners = [], collections.defaultdict(list), 0
    for _, kind, sub, data, at, _ in records(path):
        if kind == 13 and sub == 1:
            listeners = U16(data, at + 6 + U16(data, at + 4)[0])[0]
        elif kind == 13 and sub == 2:
            length = data[at + 4]
            width = (length + 7) // 8
            first = int.from_bytes(data[at + 5:at + 5 + width], "big") << (32 - 8 * width)
            step = at + 5 + width
            count, step = U16(data, step)[0], step + 2
            every, seen = max(1, count // 9), collections.Counter()  # nine are enough to tell whose it is
            for i in range(count):
                size = U16(data, step + 6)[0]
                if i % every == 0:
                    seen[origin(data, step + 8, step + 8 + size, True)] += 1
                step += 8 + size
            rows.append((first, length, count, seen.most_common(1)[0][0] if seen else None))
        elif kind == 12 and sub == 1:
            size = U16(data, at + 20)[0]
            old[int.from_bytes(data[at + 4:at + 8], "big"), data[at + 8]].append(origin(data, at + 22, at + 22 + size, False))
    rows += [(first, length, len(all_), collections.Counter(all_).most_common(1)[0][0]) for (first, length), all_ in old.items()]
    return rows, listeners


# ---------- counting ----------
def set_aside(first):
    top = first >> 24
    return top in (0, 10, 127) or top >= 224 or first >> 20 == 0xAC1 or first >> 16 in (0xC0A8, 0xA9FE) or first >> 22 == (100 << 2 | 1)


def fewest(rows):
    """The shortest table that gives the same answers, 'nobody' included (ORTC: Draves, King,
    Venkatachary and Zill, 1999). rows are sorted (first, length, origin)."""
    sys.setrecursionlimit(10000)
    at, count = 0, len(rows)

    def walk(first, length, above):
        nonlocal at
        if at < count and rows[at][0] == first and rows[at][1] == length:
            above, at = rows[at][2], at + 1
        if at >= count or (length and rows[at][0] >> (32 - length) != first >> (32 - length)):
            return frozenset((above,)), 0
        left, one = walk(first, length + 1, above)
        right, two = walk(first | 1 << (31 - length), length + 1, above)
        both = left & right
        return (both, one + two) if both else (left | right, one + two + 1)

    choices, cost = walk(0, 0, None)
    return cost + (0 if None in choices else 1)


def longest(rows):
    """The length of the longest route over each block of 256 addresses."""
    best = bytearray(1 << 24)
    for first, length, _ in sorted(rows, key=lambda row: row[1]):
        size = 1 << (24 - length)
        best[first >> 8:(first >> 8) + size] = bytes([length]) * size
    return best


def tally(rows, listeners):
    most = max(row[2] for row in rows)
    kept = sorted((first, length, owner) for first, length, held, owner in rows if held >= (most + 1) // 2 and 8 <= length <= 24 and not set_aside(first))
    inside = same = 0
    over = []
    for first, length, owner in kept:
        while over and over[-1][0] + (1 << (32 - over[-1][1])) <= first:
            over.pop()
        if over:
            inside += 1
            same += over[-1][2] == owner
        over.append((first, length, owner))
    best = longest(kept)
    past = [row[2] for row in rows if row[1] > 24]
    return kept, dict(routes=len(kept), slash24=sum(length == 24 for _, length, _ in kept), inside=inside, same=same, fewest=fewest(kept), networks=len({owner for *_, owner in kept}), blocks=len(best) - best.count(0), limit=best.count(24), most=most, longest_seen=max(past), well=sum(row[2] >= 16 for row in rows), longer=len(past))


# ---------- one evening ----------
def evening(files):
    """Whose route each router that was being recorded followed for YouTube's addresses."""
    wanted = {(0xD0419900, 24): "whole", (0xD0419900, 25): "low", (0xD0419980, 25): "high"}
    now, steps, routers, silent = {name: {} for name in wanted.values()}, [], set(), set()

    def prefixes(data, at, end):
        while at < end:
            length = data[at]
            width = (length + 7) // 8
            yield int.from_bytes(data[at + 1:at + 1 + width], "big") << (32 - 8 * width) if width else 0, length
            at += 1 + width

    for path in files:
        for time, kind, sub, data, at, _ in records(path):
            if kind != 16 or sub != 1 or U16(data, at + 6)[0] != 1:
                continue
            router, message = (U16(data, at)[0], data[at + 8:at + 12]), at + 16
            if data[message + 18] != 2:
                continue
            silent.add(router)
            gone = message + 19
            given = gone + 2 + U16(data, gone)[0]
            new, end = given + 2 + U16(data, given)[0], message + U16(data, message + 16)[0]
            events = [(wanted[one], None) for one in prefixes(data, gone + 2, given) if one in wanted]
            told = [wanted[one] for one in prefixes(data, new, end) if one in wanted]
            if told:
                events += [(one, origin(data, given + 2, new, False)) for one in told]
            for which, owner in events:
                routers.add(router)
                now[which].pop(router, None)
                if owner:
                    now[which][router] = owner
                follow = collections.Counter(now["whole"].values())
                row = [time, follow[PAKISTAN], follow[YOUTUBE], len(set(now["low"]) | set(now["high"]))]
                if steps and steps[-1][0] == time:
                    steps[-1] = row
                elif not steps or steps[-1][1:] != row[1:]:
                    steps.append(row)
    return {"steps": steps, "peers": len(routers), "recorded": len(silent)}


# ---------- writing ----------
def pack(rows):
    """One file for each first number. bitboard/table.js has the other half of this."""
    for top in range(1, 224):
        own = [row for row in rows if row[0] >> 24 == top]
        if not own:
            continue
        owners = [owner for owner, _ in collections.Counter(row[2] for row in own).most_common()]
        place, out, last = {owner: i for i, owner in enumerate(owners)}, bytearray(), top << 16

        def put(number):
            while number > 127:
                out.append(number & 127 | 128)
                number >>= 7
            out.append(number)

        put(len(owners))
        for owner in owners:
            put(owner)
        for first, length, owner in own:
            put((first >> 8) - last << 5 | length)
            put(place[owner])
            last = first >> 8
        yield top, bytes(out)


def main(folder, out):
    tables = sorted(folder.glob("rib.*.bz2"), key=lambda path: path.name)
    (old, _), (new, listeners) = table(tables[0]), table(tables[-1])
    day = tables[-1].name.split(".")[1]
    kept, counted = tally(new, listeners)
    counted = {"measured": f"{day[:4]}-{day[4:6]}-{day[6:]}", "listeners": listeners, **counted, "then": tally(old, 0)[1]}
    rows = [(first, length, max(owner or 0, 0)) for first, length, owner in kept]

    (out / "routes").mkdir(parents=True, exist_ok=True)
    for path in (out / "routes").glob("*.bin"):
        path.unlink()
    for top, packed in pack(sorted(rows)):
        (out / "routes" / f"{top}.bin").write_bytes(packed)
    best, squares = longest(rows), bytearray()
    for i in range(65536):
        held = [one for one in best[i * 256:i * 256 + 256] if one]
        squares.append(max(1, round(sum(held) / len(held) * 10)) if held else 0)
    (out / "map.bin").write_bytes(squares)

    known = collections.defaultdict(list)
    with open(folder / "names.csv", encoding="utf8", newline="") as file:
        for number, name in list(csv.reader(file))[1:]:
            known[number].append(name)
    seen = {owner for *_, owner in rows}
    names = {str(owner): SHORT.get(owner) or min(known[str(owner)], key=len) for owner in seen if owner in SHORT or str(owner) in known}
    (out / "names.json").write_text(json.dumps(names, ensure_ascii=False, separators=(",", ":"), sort_keys=True), encoding="utf8", newline="\n")
    (out / "counted.json").write_text(json.dumps(counted, indent=1), encoding="utf8", newline="\n")
    (out / "evening.json").write_text(json.dumps(evening(sorted(folder.glob("updates.20080224.*.bz2"))), separators=(",", ":")), encoding="utf8", newline="\n")
    print(json.dumps(counted))


if __name__ == "__main__":
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    main(Path(sys.argv[1]), Path(sys.argv[2]) if len(sys.argv) > 2 else BITBOARD)
