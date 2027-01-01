"""Counts again what /cloud/ rests on: what Amazon's ready-made policies allow, and how much of it
came after their last edit. Run by hand, with a folder to keep the downloads in:

    python scripts/measure-cloud.py <folder>

It needs about 30 dated copies of Amazon's list of actions (from Parliament up to July 2023, and
from the IAM Dataset since), the IAM Dataset's list of policies, and Amazon's own page for each
policy that seems to have grown. Whatever is in the folder already is not asked for again, so
delete `policies.json` and `pages/` to count afresh. Afterwards run build-cloud.mjs, which stops
when the text no longer agrees, read the text through, and run tests/cloud/run.mjs.
"""
import bisect
import concurrent.futures as futures
import datetime
import gzip
import html
import json
import re
import sys
import urllib.request
from pathlib import Path

CLOUD = Path(__file__).resolve().parent.parent / "cloud"
DIGITS = "0123456789abcdefghijklmnopqrstuvwxyz"  # one for each dated copy
FIRST_PAGE = {"ec2", "cloudwatch", "autoscaling", "elasticloadbalancing", "iam"}  # what the policy at the top needs
many = lambda value: [] if value is None else value if isinstance(value, list) else [value]


def get(address):
    asked = urllib.request.Request(address, headers={"User-Agent": "Mozilla/5.0", "Accept-Encoding": "gzip"})
    with urllib.request.urlopen(asked, timeout=60) as reply:
        body = reply.read()
        return gzip.decompress(body) if reply.headers.get("Content-Encoding") == "gzip" else body


def commits(repo, path, more=""):
    found = json.loads(get(f"https://api.github.com/repos/{repo}/commits?path={path}&per_page=100{more}"))
    return [(one["commit"]["committer"]["date"][:10], one["sha"]) for one in found]


def copies(folder):
    """Fetches the dated copies, no more than one a month, then one a quarter."""
    kept = {path.name[:10] for path in folder.glob("20*.json")}
    wanted, last = {}, None
    for day, sha in sorted(commits("duo-labs/parliament", "parliament/iam_definition.json")):
        if day <= "2023-07-08" and (last is None or (datetime.date.fromisoformat(day) - last).days >= 25):
            last = datetime.date.fromisoformat(day)
            wanted[f"{day}-p.json"] = f"duo-labs/parliament/{sha}/parliament/iam_definition.json"
    today = datetime.date.today().isoformat()
    quarters = [f"{year}-{month:02d}-01" for year in range(2023, int(today[:4]) + 1) for month in (1, 4, 7, 10)]
    for until in [day for day in quarters if "2023-09" < day < today] + [today]:
        day, sha = commits("iann0036/iam-dataset", "aws/iam_definition.json", f"&until={until}T23:59:59Z")[0]
        wanted[f"{day}-i.json"] = f"iann0036/iam-dataset/{sha}/aws/iam_definition.json"
    if not (folder / "policies.json").exists():
        sha = commits("iann0036/iam-dataset", "aws/managed_policies.json")[0][1]
        wanted["policies.json"] = f"iann0036/iam-dataset/{sha}/aws/managed_policies.json"
    for name, where in wanted.items():
        if name[:10] not in kept and not (folder / name).exists():
            (folder / name).write_bytes(get(f"https://raw.githubusercontent.com/{where}"))
            print("fetched", name)


def rule(patterns):
    """True for a name that any of these patterns covers."""
    names = {one.lower() for one in patterns if not re.search(r"[*?]", one)}
    stars = [re.compile("^" + re.escape(one.lower()).replace(r"\*", ".*").replace(r"\?", ".") + "$") for one in patterns if re.search(r"[*?]", one)]
    return lambda name: name in names or any(one.match(name) for one in stars)


def page(folder, name):
    """Amazon's own page for a policy: the day it was last edited, its version and its text."""
    kept = folder / "pages" / f"{name}.json"
    if kept.exists():
        return json.loads(kept.read_text())
    text = get(f"https://docs.aws.amazon.com/aws-managed-policy/latest/reference/{name}.html").decode()
    words = re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", text)))
    printed = re.search(r"<pre[^>]*>(.*?)</pre>", text, re.S)
    if not printed:
        return None
    found = {"name": name, "edited": re.search(r"Edited time: ([A-Z][a-z]+ \d+, \d{4})", words).group(1),
             "version": re.search(r"Policy version: (v\d+)", words).group(1),
             "doc": json.loads(html.unescape(re.sub(r"<[^>]+>", "", printed.group(1))))}
    kept.write_text(json.dumps(found))
    return found


def level(word):
    return "p" if "ermissions management" in word else "w" if "Write" in word or "Tagging" in word else "r" if word in ("Read", "List") else "u"


def main(folder):
    (folder / "pages").mkdir(parents=True, exist_ok=True)
    copies(folder)
    lists = [(path.name[:10], json.loads(path.read_text(encoding="utf8"))) for path in sorted(folder.glob("20*.json"))]
    dates = [day for day, _ in lists]
    if len(dates) > len(DIGITS):
        raise SystemExit("More copies than there are digits for: leave some out.")
    first, totals, reading = {}, [], []
    for at, (day, services) in enumerate(lists):
        names = {(one["prefix"] + ":" + action["privilege"]).lower() for one in services for action in one["privileges"]}
        for name in names:
            first.setdefault(name, at)
        totals.append(len(names))
        looks = [action["privilege"] for one in services if one["prefix"] == "ec2" for action in one["privileges"] if action["access_level"] in ("Read", "List")]
        reading.append([day, len(looks), sum(len(f'"ec2:{one}",') for one in looks)])

    packed = {}
    for one in lists[-1][1]:
        title, actions = packed.setdefault(one["prefix"], (one["service_name"], {}))
        for action in one["privileges"]:
            name = action["privilege"]
            if name.lower() not in {other.lower() for other in actions}:  # one action, listed twice with other capitals
                actions[name] = DIGITS[first[f"{one['prefix']}:{name}".lower()]] + level(action["access_level"])
    alive = sorted(f"{service}:{name}".lower() for service, (_, actions) in packed.items() for name in actions)
    by_service = {}
    for name in alive:
        by_service.setdefault(name.split(":")[0], []).append(name)

    everything = json.loads((folder / "policies.json").read_text(encoding="utf8"))["policies"]
    able = [one for one in everything if one["updatedate"] and not one["deprecated"] and "/aws-service-role/" not in one["arn"]]
    grown = []

    def copy_after(day):
        return min(bisect.bisect_left(dates, day), len(dates) - 1)

    def look(one):
        edited = one["updatedate"][:10]
        after = copy_after(edited)
        if not any(first.get(name.lower(), 0) > after for name in one["effective_action_names"]):
            return None
        found = page(folder, one["name"])
        if not found:
            print("no policy on the page for", one["name"])
            return None
        edited = datetime.datetime.strptime(found["edited"], "%B %d, %Y").date().isoformat()
        after = copy_after(edited)
        allow, excepts, deny = [], [], []
        for said in many(found["doc"]["Statement"]):
            if said["Effect"] == "Allow":
                allow += many(said.get("Action"))
                excepts += [many(said["NotAction"])] if "NotAction" in said else []
            elif "Condition" not in said and "*" in many(said.get("Resource")) and "Action" in said:
                deny += many(said["Action"])
        yes, no, outs = rule(allow), rule(deny), [rule(names) for names in excepts]
        services = {name.split(":")[0].lower() for name in allow}
        over = alive if outs or any(re.search(r"[*?]", name) for name in services) else [name for service in services for name in by_service.get(service, [])]
        covered = [name for name in over if (yes(name) or any(not out(name) for out in outs)) and not no(name)]
        written = {name.lower() for name in allow}
        new = [name for name in covered if first[name] > after]
        by_star = [name for name in new if name not in written]
        if not by_star:
            return None
        stars = rule([name for name in allow if re.search(r"[*?]", name)])
        short = sorted({name for name in allow if re.search(r"[*?]", name) or not stars(name.lower())}, key=str.lower)
        out = {"name": one["name"], "edited": edited, "version": found["version"], "now": len(covered), "new": len(new), "allow": short}
        if len(by_star) != len(new):
            out["byStar"] = len(by_star)
        if excepts:
            out["except"] = excepts
        if deny:
            out["deny"] = sorted(set(deny))
        return out

    with futures.ThreadPoolExecutor(5) as at_once:
        grown = sorted((one for one in at_once.map(look, able) if one), key=lambda one: (-one["new"], one["name"]))

    def write(name, what):
        path = CLOUD / name
        path.write_text(json.dumps(what, separators=(",", ":"), ensure_ascii=False) + "\n", encoding="utf8", newline="\n")
        print(name, path.stat().st_size // 1024, "KB")

    def pack(keep=None):
        return {"measured": dates[-1], "dates": dates, "totals": totals, "services": {service: [title, " ".join(name + mark for name, mark in sorted(actions.items()))] for service, (title, actions) in sorted(packed.items()) if keep is None or service in keep}}

    write("actions.json", pack())
    write("first.json", pack(FIRST_PAGE))
    write("policies.json", {"attachable": len(able), "policies": grown})
    write("reading.json", {"reading": reading})
    print(f"{len(alive)} actions, {len(able)} policies, {len(grown)} of them grown")


if __name__ == "__main__":
    main(Path(sys.argv[1]))
