import base64, enum, re, struct, zlib
from abc import ABC, abstractmethod
from contextlib import contextmanager, suppress
from dataclasses import dataclass, field, replace, fields, FrozenInstanceError
from enum import Enum, IntEnum, auto

class Level(IntEnum):
    LOW = 1
    MEDIUM = 5
    HIGH = 9
print(Level.HIGH > Level.LOW, Level.HIGH, repr(Level.LOW), max(Level), f"{Level.MEDIUM}", int(Level.HIGH) + 1, sorted([Level.HIGH, Level.LOW]))
class State(Enum):
    NEW = auto()
    OPEN = auto()
    def next(self): return State(self.value + 1) if self.value < len(State) else self
print(State.NEW.next(), list(State), State.OPEN in State, {State.NEW: 1}[State.NEW])
try: State(9)
except ValueError as e: print(e)
try: State["X"]
except KeyError as e: print("KeyError", e)

@contextmanager
def tag(name):
    print("<" + name)
    try: yield name.upper()
    finally: print(name + ">")
with tag("a") as t: print(t)
try:
    with tag("b"): raise ValueError("inside")
except ValueError as e: print("out", e)
with suppress(KeyError, ValueError): {}["x"]
print("suppressed")

class Shape(ABC):
    @property
    @abstractmethod
    def area(self): ...
    @abstractmethod
    def name(self): ...
    def show(self): return f"{self.name()} {self.area}"
class Sq(Shape):
    def __init__(self, n): self.n = n
    @property
    def area(self): return self.n ** 2
    def name(self): return "sq"
print(Sq(3).show())
class Half(Shape):
    def name(self): return "half"
for c in (Shape, Half):
    try: c()
    except TypeError as e: print(e)

@dataclass
class P:
    x: int
    y: int = 0
    tags: list = field(default_factory=list)
    def __post_init__(self):
        if self.x < 0: raise ValueError("neg")
def where(v):
    match v:
        case P(0, 0): return "origin"
        case P(x=x, y=0): return f"x {x}"
        case P(a, b) if a == b: return "diag"
        case P(): return "p"
        case (1, _) | [_, 1]: return "one"
        case []: return "empty"
        case [x, *_, y]: return f"{x}..{y}"
        case {"k": [a, b], **rest}: return (a, b, rest)
        case {"k": str() as s}: return s
        case Level.HIGH: return "high"
        case None: return "none"
        case True: return "true"
        case -1 | 3.5: return "num"
        case str(s) if s.startswith("a"): return s
    return "?"
for v in (P(0), P(4), P(2, 2), P(1, 2), (1, 5), [3, 1], [], [7, 8, 9], {"k": [1, 2], "z": 3}, {"k": "v"}, Level.HIGH, None, True, -1, 3.5, "abc", "b"): print(where(v), end="; ")
print()
print(replace(P(1), y=9), [f.name for f in fields(P)])

b = bytearray(b"hello"); b[0] = 72; b[1:3] = b"EL"; b += b"!"; del b[0:0]
print(b, b[1:3], b[-1], len(b), b == b"HELlo!", bytes(b).hex(), b.find(b"l"), b"l" in b)
blob = struct.pack(">4sHB?", b"CFG", 8080, 7, True); print(blob, struct.unpack(">4sHB?", blob), blob[:4].rstrip(b"\0"))
print(struct.calcsize("BI"), struct.calcsize("<BI"), list(struct.iter_unpack("<H", b"\x01\0\x02\0")), struct.unpack("<i", b"\xfe\xff\xff\xff"))
try: struct.unpack("<I", b"ab")
except struct.error as e: print(e)
print(zlib.decompress(base64.b64decode("eJzLSM3JyVcowkIBAEsRBoY=")) if False else "z")
m = re.search(rb"id=(\d+)", b"\x00id=42\xff"); print(m.group(1), m.start(), re.sub(rb"\d", b"#", b"a1b2"), re.split(b",", b"a,b"), [x.group() for x in re.finditer(rb"[a-z]+", b"ab1cd")])
class Bag:
    def __init__(self): self.i = []
    def __iadd__(self, x): self.i.append(x); return self
    def __getattr__(self, n): return n + "?"
g = Bag(); g += 1; g += 2; print(g.i, g.foo)
def registry():
    handlers = {}
    def on(kind):
        def deco(fn): handlers[kind] = fn; return fn
        return deco
    return handlers, on
handlers, on = registry()
@on("x")
def hx(v): return v * 2
print(handlers["x"](4), list(handlers))
