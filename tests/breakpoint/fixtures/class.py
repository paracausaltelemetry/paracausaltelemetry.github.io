class Alert:
    """An alert."""
    count = 0
    LEVELS = ("low", "medium", "high")
    def __init__(self, host, level="low"):
        self.host = host
        self.level = level
        Alert.count += 1
    def score(self):
        return self.LEVELS.index(self.level) + 1
    def __str__(self):
        return f"[{self.level.upper()}] {self.host}"
    def __repr__(self):
        return f"Alert({self.host!r}, {self.level!r})"
    def __eq__(self, other):
        return isinstance(other, Alert) and self.host == other.host
    def __lt__(self, other):
        return self.score() < other.score()
    def __hash__(self):
        return hash(self.host)
a, b = Alert("web01", "high"), Alert("db01")
print(a, b, Alert.count)
print([a, b], a == b, a == Alert("web01"), a != b)
print(sorted([a, b]), max(a, b))
print(len({a, Alert("web01")}))
print(type(a).__name__, a.__class__.__name__, isinstance(a, Alert), hasattr(a, "host"), getattr(a, "nope", 5))
setattr(a, "tag", "x"); print(a.tag, vars(b))
print(Alert.__doc__)
class Base:
    kind = "base"
    def __init__(self, name): self.name = name
    def describe(self): return f"{self.kind}:{self.name}"
    def check(self): raise NotImplementedError("subclass must implement check")
class Child(Base):
    kind = "child"
    def __init__(self, name, port):
        super().__init__(name)
        self.port = port
    def describe(self): return super().describe() + f":{self.port}"
class Mix:
    def tag(self): return "mix"
class G(Child, Mix):
    pass
g = G("x", 22)
print(g.describe(), g.tag(), issubclass(G, Base), isinstance(g, Mix))
print([c.__name__ for c in G.__mro__])
try:
    g.check()
except NotImplementedError as e:
    print("NIE", e)
class ScanError(Exception):
    pass
class HostDown(ScanError):
    def __init__(self, host):
        super().__init__(f"{host} is down")
        self.host = host
try:
    raise HostDown("web01")
except ScanError as e:
    print(type(e).__name__, e, e.host, e.args)
finally:
    print("done")
try:
    try:
        int("x")
    except ValueError as e:
        raise ScanError("bad") from e
except ScanError as e:
    print(repr(e), type(e.__cause__).__name__)
