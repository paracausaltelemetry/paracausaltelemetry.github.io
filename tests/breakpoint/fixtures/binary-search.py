# Binary search in a sorted list.
from bisect import bisect, bisect_left, bisect_right, insort, insort_left

ports = [22, 80, 80, 443]
print(bisect_left(ports, 80), bisect_right(ports, 80), bisect(ports, 79), bisect_left(ports, 9999), bisect_left([], 1))
print(bisect_left(ports, 80, 2), bisect_left(ports, 443, 0, 2), bisect_left(ports, 80, lo=1, hi=3))
insort(ports, 81)
insort_left(ports, 22)
print(ports)

names = ["ana", "Ben", "cat"]
print(bisect_left(names, "ben", key=str.lower), bisect_right(names, "ben", key=lambda name: name.lower()))
rows = [("a", 1), ("b", 5)]
insort(rows, ("c", 3), key=lambda row: row[1])
print(rows)

def held(items, wanted):
    place = bisect_left(items, wanted)
    return place < len(items) and items[place] == wanted

print(held([1, 4, 9], 4), held([1, 4, 9], 5))
try:
    bisect_left([1], 1, -1)
except ValueError as error:
    print(error)
try:
    bisect_left([1, "a"], 5)
except TypeError as error:
    print(error)
