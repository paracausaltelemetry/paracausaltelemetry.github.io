"""Weighs every page that nhs.uk lists, for Packets (/packets/). One-off, run by hand:

    python scripts/measure-lengths.py <folder> fetch    # every page once, about 25 minutes, 25 MB
    node scripts/measure-line.mjs <folder>              # 60 of them again, reading only the labels
    python scripts/measure-lengths.py <folder>          # counts, and writes the two files

The folder is for working in and must be outside the site. `fetch` takes one page at a time, keeps to
robots.txt, stops at the first refusal and can be run again to carry on. The last step writes
packets/pages.json (title, address, bytes and links of each page) and packets/counted.json. Then read
the page's text through, put the numbers in it right, and only then change the checks in
scripts/build-packets.mjs. Set MEASURED below to the day of the fetch.
"""
import collections
import gzip
import hashlib
import html
import http.client
import json
import pathlib
import random
import re
import sys
import time
import urllib.robotparser
from multiprocessing import Pool

MEASURED = "2027-01-01"
HOST, LIST = "www.nhs.uk", "/sitemap-cms-content.xml"
UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/130 Safari/537.36"
here, out = pathlib.Path(sys.argv[1]), pathlib.Path(__file__).resolve().parent.parent / "packets"
kept = lambda u: here / "pages" / (hashlib.sha1(u.encode()).hexdigest() + ".gz")


def fetch():
    (here / "pages").mkdir(parents=True, exist_ok=True)
    dial = lambda: http.client.HTTPSConnection(HOST, timeout=30)
    line, ask = dial(), {"User-Agent": UA, "Accept-Encoding": "gzip, deflate, br, zstd", "Accept": "text/html"}
    plain = lambda path: (line.request("GET", path, headers={"User-Agent": UA}), line.getresponse().read().decode())[1]
    rules = urllib.robotparser.RobotFileParser()
    rules.parse(plain("/robots.txt").splitlines())
    if not (here / "urls.txt").exists():
        (here / "urls.txt").write_text("\n".join(re.findall(rf"<loc>https://{re.escape(HOST)}(/[^<]*)</loc>", plain(LIST))))
    urls = (here / "urls.txt").read_text().split()
    random.Random(7).shuffle(urls)
    with open(here / "log.jsonl", "a", encoding="utf8") as log:
        for u in urls:
            if kept(u).exists() or not rules.can_fetch("*", f"https://{HOST}{u}"):
                continue
            for turn in (1, 2):
                try:
                    line.request("GET", u, headers=ask)
                    answer = line.getresponse()
                    body = answer.read()
                    break
                except (http.client.HTTPException, OSError):
                    if turn == 2:
                        raise
                    line.close()
                    time.sleep(3)
                    line = dial()
            log.write(json.dumps([u, answer.status, answer.getheader("Content-Encoding"), answer.getheader("Content-Length"), len(body), answer.getheader("Location"), int(time.time())]) + "\n")
            log.flush()
            if answer.status in (403, 429) or answer.status >= 500 or (answer.status == 200 and answer.getheader("Content-Encoding") != "gzip"):
                sys.exit(f"Stopped at {u}: {answer.status}")
            if answer.status == 200:
                kept(u).write_bytes(body)
            time.sleep(0.3)


if sys.argv[2:] == ["fetch"]:
    fetch()
    sys.exit()

size, when = {}, []
for line in open(here / "log.jsonl", encoding="utf8"):
    u, status, *_rest, got, _where, at = json.loads(line)
    if status == 200: size[u] = got; when.append(at)
title, link = {}, {}
def clean(s): return re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", s))).strip()
def named(s):
    s = re.sub(r" ?- Brand names?:.*$", "", s).strip(); parts = s.split(" - ")
    if len(parts) == 2: s = parts[1] if parts[0] == "Overview" else f"{parts[0]} ({parts[1]})"
    return s.replace(" \u2013 ", ", ").replace(" \u2014 ", ", ").replace("\u2013", "-").replace("\u2014", "-")
for u in size:
    s = gzip.decompress(kept(u).read_bytes()).decode("utf8", "replace")
    m = re.search(r"<h1[^>]*>([\s\S]*?)</h1>", s); title[u] = named(clean(m[1])) if m else u
    body = s[s.find("<main"):s.find("</main>")]
    seen = []
    for a in re.findall(r'href="(?:https://www\.nhs\.uk)?(/[^"#?]*)', body):
        if a != u and a not in seen: seen.append(a)
    link[u] = seen
order = sorted(size); place = {u: i for i, u in enumerate(order)}
for u in order: link[u] = [v for v in link[u] if v in place]

N, CLICKS, BLOCKS = len(order), 6, (1, 16, 32, 64, 128, 256, 512, 1024, 2048, 4096, 8192)
sizes, links = [size[u] for u in order], [[place[v] for v in link[u]] for u in order]
up = lambda x, b: -(-x // b) * b
mid = lambda xs: sorted(xs)[len(xs) // 2]
# A reader starts on every page of the site and follows links at random, never straight back.
# After each page: how many pages could they be on, given the lengths that went past?
def readers(seed):
    random.seed(seed)
    for start in range(N):
        walk = [start]
        while len(walk) < CLICKS:
            on = [v for v in links[walk[-1]] if len(walk) < 2 or v != walk[-2]]
            if not on: break
            walk.append(random.choice(on))
        yield walk
def padded(b):
    look = [up(x, b) for x in sizes]; same, to = collections.defaultdict(set), []
    for i in range(N): same[look[i]].add(i)
    for i in range(N):
        where = collections.defaultdict(list)
        for v in links[i]: where[look[v]].append(v)
        to.append(where)
    got = [[] for _ in range(CLICKS)]
    for seed in (1, 2, 3):
        for walk in readers(seed):
            now = same[look[walk[0]]]; got[0].append(len(now))
            for k, page in enumerate(walk[1:], 1): now = {v for i in now for v in to[i].get(look[page], ())}; got[k].append(len(now))
    return {"block": b, "extra": sum(look) / sum(sizes) - 1, "most": max(map(len, same.values())), "known": [sum(x == 1 for x in g) / len(g) for g in got], "crowd": [mid(g) for g in got]}
# How long an address is once HTTP/2 has packed it: RFC 7541, appendix B.
BITS = {**dict.fromkeys("012aceiost", 5), **dict.fromkeys(" %-./3456789=A_bdfghlmnpru", 6), **dict.fromkeys(":BCDEFGHIJKLMNOPQRSTUVWYjkqvwxyz", 7), **dict.fromkeys("&*,;XZ", 8)}
def asked(u): n = -(-sum(BITS[c] for c in u) // 8); return n + (n >= 127)

if __name__ == "__main__":
    with Pool(6) as pool: steps = pool.map(padded, BLOCKS, chunksize=1)
    shared = collections.Counter(size.values()); share = collections.Counter(shared[size[u]] for u in order); both = collections.Counter((asked(u), size[u]) for u in order)
    seen = [json.loads(line) for line in open(here / "wire.jsonl", encoding="utf8")]; right = whole = 0; wrap = set()
    for r in seen:
        down = [n for kind, n in r["down"] if kind == 23]; page = [n for n in down[9:] if n != 19]; right += sum(page) - 26 * len(page) == r["body"] == size[r["path"]]; whole += len(page) == 1
        wrap.add([n for kind, n in r["up"] if kind == 23][1] - asked(r["path"]))
    done = {"measured": MEASURED, "listed": len(open(here / "urls.txt").read().split()), "pages": N, "bytes": sum(sizes), "links": sum(map(len, links)), "least": sizes and min(sizes), "most": max(sizes), "middle": mid(sizes), "onward": mid(list(map(len, links))), "share": {str(k): share[k] for k in sorted(share)},
            "both": sum(both[asked(u), size[u]] == 1 for u in order), "loads": len(seen), "right": right, "whole": whole, "question": sorted(wrap), "minutes": round((max(when) - min(when)) / 60), "steps": steps}
    json.dump([[title[u], u, size[u], links[i]] for i, u in enumerate(order)], open(out / "pages.json", "w", encoding="utf8"), ensure_ascii=False, separators=(",", ":"))
    json.dump(done, open(out / "counted.json", "w"), indent=1)
    for k, v in done.items():
        if k != "steps": print(k, v)
    for s in steps: print(s["block"], f"{s['extra']:.2%}", s["most"], [f"{k:.1%}" for k in s["known"]], s["crowd"])
