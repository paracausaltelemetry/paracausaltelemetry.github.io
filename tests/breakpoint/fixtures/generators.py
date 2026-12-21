import itertools, functools
from collections import defaultdict, deque, namedtuple
def chunks(d, n):
    for i in range(0, len(d), n): yield d[i:i+n]
def flat(x):
    for i in x:
        if isinstance(i, list): yield from flat(i)
        else: yield i
print(list(chunks("abcdefg", 3)), list(flat([1, [2, [3]]])))
@functools.lru_cache(maxsize=None)
def f(n): return n if n < 2 else f(n-1) + f(n-2)
print(f(40))
def log(fn):
    @functools.wraps(fn)
    def inner(*args, **kwargs):
        print("call", fn.__name__, args, kwargs); return fn(*args, **kwargs)
    return inner
def retry(times):
    def deco(fn):
        def inner(*a):
            for i in range(times):
                try: return fn(*a)
                except ValueError as e: print("retry", i, e)
            return None
        return inner
    return deco
@log
def add(a, b=2): return a + b
print(add(1, b=5), add.__name__)
@retry(2)
def bad(x): raise ValueError(x)
print(bad(3))
def counter():
    n = 0
    def inc():
        nonlocal n; n += 1; return n
    return inc
c = counter(); c(); print(c())
d = defaultdict(list); d["a"].append(1); print(dict(d))
q = deque([1, 2, 3], maxlen=3); q.append(4); q.popleft(); q.appendleft(0); print(q, len(q))
P = namedtuple("P", "x y"); p = P(1, 2); print(p, p.x, p._replace(x=5), p._asdict())
print(list(itertools.chain([1], [2])), list(itertools.islice(itertools.count(5), 3)), [(k, list(g)) for k, g in itertools.groupby("aab")], list(itertools.combinations([1,2,3], 2)), list(itertools.product("ab", [1,2])))
print(functools.reduce(lambda a, b: a ^ b, [1, 2, 7]), functools.partial(pow, 2)(5))
g = (x*x for x in range(3)); print(next(g), next(g), next(g), next(g, None))
def cmd(x):
    match x:
        case {"type": "beacon", "host": h}: return f"b {h}"
        case [a, *rest]: return (a, rest)
        case "x" | "y": return "xy"
        case int(n) if n > 5: return "big"
        case _: return "?"
print(cmd({"type": "beacon", "host": "h"}), cmd([1, 2, 3]), cmd("y"), cmd(9), cmd(1))
