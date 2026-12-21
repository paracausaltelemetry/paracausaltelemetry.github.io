import struct, zlib, math, re, string, codecs, ast
from collections import Counter
data = b"HDR1" + struct.pack("<HHI", 0x14c, 3, 1700000000) + b"tail"
print(data[:2], len(data), struct.unpack_from("<I", data, 8), struct.unpack("<HH", data[4:8]), struct.calcsize("<HHI"))
print(data.find(b"tail"), data[0], data[:4].hex(), int.from_bytes(data[4:6], "little"), (258).to_bytes(2, "big"))
def ent(b):
    c = Counter(b); return -sum(n/len(b) * math.log2(n/len(b)) for n in c.values())
print(f"{ent(b'aabb'):.3f} {ent(bytes(range(256))):.2f}")
print(re.findall(rb"[\x20-\x7e]{4,}", b"\x00\x01hello\x02hi\x00world!\xff"))
print(zlib.crc32(b"abc"), zlib.adler32(b"abc"))
print(bytes(a ^ b for a, b in zip(b"hello", b"KEYKE")), codecs.decode("uryyb", "rot13"), bytes([1,2]).ljust(4, b"\0"))
b = bytearray(b"abc"); b[0] ^= 1; b.append(65); b.extend(b"zz"); print(b, bytes(b), b.decode())
print(ast.literal_eval("[104, 105]"), "".join(map(chr, [104, 105])), ord("a"), hex(255), bin(5), f"{255:#010x} {5:08b} {'a':>5}|{'b':<5}|{3.14159:.2f} {1234567:,}")
print(string.ascii_lowercase, string.printable[:5])
print(7 // 2, -7 // 2, -7 % 3, 2 ** 70, ~5, 1 << 33)
print(b"a,b".split(b","), b"x".join([b"1", b"2"]), b"\xff\xfe".decode("utf-8", errors="replace"), b"abc".startswith(b"ab"), bytes.fromhex("41 42"), b"ab".replace(b"a", b"c"), b"abc"[::-1])
print("a\u00e9".encode(), "%s-%03d" % ("a", 5), "{:>4}|{x}".format(1, x=2), "abc".translate(str.maketrans("ab", "xy")))
