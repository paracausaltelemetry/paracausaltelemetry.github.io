class Port:
    def __init__(self, n): self.number = n
    @property
    def number(self): return self._n
    @number.setter
    def number(self, v):
        if not 0 < v < 65536: raise ValueError(f"bad port: {v}")
        self._n = v
    @staticmethod
    def valid(v): return 0 < v < 65536
    @classmethod
    def parse(cls, text): return cls(int(text.split("/")[0]))
p = Port.parse("443/tcp"); print(p.number, Port.valid(0))
p.number = 80; print(p.number)
try: p.number = 70000
except ValueError as e: print(e)
class RO:
    @property
    def x(self): return 1
try: RO().x = 2
except AttributeError as e: print("ro")
class C:
    pass
try: C().zip
except AttributeError as e: print(e)
class Stack:
    def __init__(self, items=()): self._i = list(items)
    def push(self, x): self._i.append(x); return self
    def pop(self): return self._i.pop()
    def __len__(self): return len(self._i)
    def __iter__(self): return iter(self._i)
    def __contains__(self, x): return x in self._i
    def __getitem__(self, k): return self._i[k]
    def __setitem__(self, k, v): self._i[k] = v
    def __delitem__(self, k): del self._i[k]
    def __bool__(self): return bool(self._i)
    def __add__(self, o): return Stack(self._i + o._i)
    def __call__(self, n): return n * 2
    def __enter__(self): print("enter"); return self
    def __exit__(self, t, v, tb): print("exit", t.__name__ if t else None); return True
s = Stack([1, 2]); s.push(3).push(4)
print(len(s), list(s), 3 in s, s[0], s[-1], s[1:3], bool(Stack()))
s[0] = 9; del s[1]; print(list(s + Stack([7])), s(4))
with s as q: q.push(1); raise ValueError("x")
print("after", len(s))
class Count:
    def __init__(self, n): self.n = n
    def __iter__(self): return self
    def __next__(self):
        if self.n <= 0: raise StopIteration
        self.n -= 1; return self.n
print(list(Count(3)), sum(Count(4)))
