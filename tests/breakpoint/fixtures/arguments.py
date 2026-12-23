# Too few, too many or the wrong kind of argument: every message, word for word.
import re

CALLS = """
len() | len('a', 'b') | len(5) | abs() | abs('a') | chr() | chr('a') | ord() | ord('ab') | ord(5)
hex() | hex('a') | bin(2.5) | round() | round('a') | round('a', 1) | round(None) | round(2.5) | round(True)
range() | range('3') | range(1, 2, 3, 4) | sum() | sum(['a'], '') | sum([1, 2], 3) | sorted() | sorted([1], len)
min() | max() | min([]) | max([1, 'a']) | min([1, 'a']) | any() | all(1, 2) | map() | map(len) | filter(None)
enumerate() | divmod(1) | pow() | pow(2) | isinstance(1) | hasattr(1) | getattr(1) | setattr(1, 'a')
int('12', 'x') | int(5, 2) | int('ff', 16) | int(1, 2, 3) | float(1, 2) | bool(1, 2) | list(1, 2) | set('a', 'b')
dict('a') | dict([('a', 1), ('b',)]) | bytes('a') | bytes('a', 'utf-8') | format(1, 2) | format() | open() | open('x', 5)
5 > 'a' | 5 < 'a' | 5 >= 'a' | 5 <= 'a' | 'a' > 5 | reversed() | next() | print(sep=5)
"""
for call in re.split(r"[|\n]", CALLS):
    call = call.strip()
    if not call:
        continue
    try:
        print(call, "=>", eval(call))
    except Exception as error:
        print(call, "=>", type(error).__name__ + ":", error)
