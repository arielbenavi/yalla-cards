# Lists what MuFeed's app asks its server for: .from() tables and buckets, .rpc() functions, edge functions.
# Reads the installed Hermes v96 bundles (the shipped one and the over-the-air updates); runs nothing.
#   python3 -I scripts/mufeed/inventory.py
import struct, glob, re, sys, os, collections
F = ["/Applications/MuFeed.app/Wrapper/MuFeed.app/main.jsbundle"] + glob.glob(os.path.expanduser("~/Library/Containers/5835D3A9-05DB-4231-B637-73701976980C/Data/Library/Application Support/.expo-internal/*.bundle"))
def load(path):
    b = open(path, "rb").read()
    assert struct.unpack_from("<QI", b) == (0x1F1903C103BC1FC6, 96), path
    _, _, nf, nk, ni, ns, no, sz = struct.unpack_from("<8I", b, 32)
    p = 128 + nf * 16 + nk * 4 + ni * 4; small = p; p += ns * 4; ov = p; p += no * 8; st = p
    out = []
    for i in range(ns):
        v = struct.unpack_from("<I", b, small + i * 4)[0]; u, off, ln = v & 1, (v >> 1) & 0x7FFFFF, v >> 24
        if ln == 255: off, ln = struct.unpack_from("<2I", b, ov + off * 8)
        out.append(b[st + off: st + off + ln * (2 if u else 1)].decode("utf-16-le" if u else "latin1", "replace"))
    return b, out, st + sz
def calls(b, S, start, prop):
    """{constant: Counter(next method)} for x.prop("constant").method. Hermes v96: GetByIdShort 0x36 (id8),
    GetById 0x37 (id16), LoadConstString 0x73, then a call."""
    out = {}
    for pid in (i for i, s in enumerate(S) if s == prop):
        pats = [re.compile(b"\x37..." + re.escape(struct.pack("<H", pid)) + b".{0,8}?\x73.(..)", re.S)]
        if pid < 256: pats.append(re.compile(b"\x36..." + re.escape(bytes([pid])) + b".{0,8}?\x73.(..)", re.S))
        for pat in pats:
            for m in pat.finditer(b, start):
                k = struct.unpack("<H", m.group(1))[0]
                if k >= len(S) or not re.fullmatch(r"[a-z][a-z0-9_\-]{2,60}", S[k]): continue
                t = b[m.end(): m.end() + 14]; meth = "?"
                for j in range(len(t) - 5):
                    if t[j] == 0x36: meth = S[t[j + 4]]; break
                    if t[j] == 0x37: meth = S[min(struct.unpack_from("<H", t, j + 4)[0], len(S) - 1)]; break
                out.setdefault(S[k], collections.Counter())[meth] += 1
    return out
if __name__ == "__main__":
    for f in F:
        b, S, start = load(f)
        print("==", os.path.basename(f), len(b), "bytes", len(S), "strings")
        for prop in ("from", "rpc", "invoke"):
            for k, v in sorted(calls(b, S, start, prop).items()): print(prop, k, dict(v))
        print("urls", sorted({u for s in S for u in re.findall(r"https?://[^\s\"'<>]*(?:supabase\.co|mufeed|mux\.com|cloudfront)[^\s\"'<>]*", s)}))
        if "-v" in sys.argv: print("selects", sorted({s for s in S if re.search(r"\w+, ?\w+", s) and re.search(r"\b(id|entry_id|lesson_id)\b", s) and len(s) < 900 and "(" not in s[:3] and "  " not in s})[:150])
