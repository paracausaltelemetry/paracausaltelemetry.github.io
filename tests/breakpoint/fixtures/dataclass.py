from dataclasses import dataclass, field, asdict
from enum import Enum
from abc import ABC, abstractmethod
from typing import List, Optional
@dataclass
class IOC:
    kind: str
    value: str
    score: int = 0
    tags: List[str] = field(default_factory=list)
    def risky(self) -> bool: return self.score > 50
i = IOC("ip", "203.0.113.7", 80); i.tags.append("c2")
print(i, i.risky(), i == IOC("ip", "203.0.113.7", 80, ["c2"]), asdict(i))
@dataclass(frozen=True, order=True)
class V:
    major: int
    minor: int
print(sorted([V(2, 1), V(1, 9)]), len({V(1, 2), V(1, 2)}))
try: V(1, 2).major = 3
except Exception as e: print(type(e).__name__)
class Sev(Enum):
    LOW = 1
    HIGH = 3
print(Sev.HIGH, Sev.HIGH.name, Sev.HIGH.value, Sev(1), Sev["LOW"], [s.name for s in Sev], Sev.LOW is Sev.LOW, Sev.LOW == Sev.HIGH)
class Rule(ABC):
    @abstractmethod
    def match(self, x): ...
class R(Rule):
    def match(self, x): return x == 1
print(R().match(1))
try: Rule()
except TypeError as e: print("abstract")
