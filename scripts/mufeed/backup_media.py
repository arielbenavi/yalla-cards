# Lesson audio and the videos (480p) for a folder made by backup.py. Plain public playback links, no login.
# Resumes: a file already there is skipped. A refused link is recorded and left.
#   python3 -I scripts/mufeed/backup_media.py ~/Backups/mufeed-2026-12-02
import sys, os, re, json, time, hashlib, subprocess, urllib.request, urllib.error, urllib.parse
B = os.path.expanduser(sys.argv[1]); L = lambda n: json.load(open(f"{B}/{n}.json"))
refused = {}
def sha(p):
    h = hashlib.sha256()
    with open(p, "rb") as f:
        for c in iter(lambda: f.read(1 << 20), b""): h.update(c)
    return h.hexdigest()
def seconds(p):
    r = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", p], capture_output=True, text=True)
    try: return float(r.stdout)
    except ValueError: return 0.0
base = "https://iaxngbyvengjammmyfta.supabase.co/storage/v1/object/public/lesson-audio/"
aud = sorted(u for u in set(re.findall(r'https://[^"\\ ]+?\.(?:m4a|mp3|wav)', json.dumps(L("grammar_rules")))) if u.startswith(base))
A = {}
for i, u in enumerate(aud):
    rel = urllib.parse.unquote(u[len(base):]); p = os.path.normpath(f"{B}/audio/{rel}")
    if not p.startswith(os.path.normpath(B) + "/audio/"): continue
    if not os.path.exists(p):
        os.makedirs(os.path.dirname(p), exist_ok=True); time.sleep(0.2)
        try: d = urllib.request.urlopen(u, timeout=60).read()
        except (urllib.error.URLError, OSError) as e: refused[rel] = str(e); continue
        open(p + ".part", "wb").write(d); os.rename(p + ".part", p)
    A[rel] = {"bytes": os.path.getsize(p), "sha256": sha(p), "seconds": seconds(p)}
    if i % 100 == 0: print("audio", i, len(aud), flush=True)
need = {}
for s in L("segments"): need[s["video_id"]] = max(need.get(s["video_id"], 0), s["end_time"] or 0)
V = {}; os.makedirs(f"{B}/video", exist_ok=True); vids = L("videos")
for i, v in enumerate(vids):
    p = f"{B}/video/{v['id']}.mp4"; m = f"https://stream.mux.com/{v['url']}.m3u8"
    if not os.path.exists(p):
        time.sleep(0.5)
        try: t = urllib.request.urlopen(m, timeout=60).read().decode()
        except (urllib.error.URLError, OSError) as e: refused[v["id"]] = str(e); continue
        # (short side, bandwidth, link): the rendition closest to 480
        rs = [(min(int(w), int(h)), int(bw), urllib.parse.urljoin(m, l.strip())) for bw, w, h, l in re.findall(r"#EXT-X-STREAM-INF:(?:[^\n]*?,)?BANDWIDTH=(\d+)[^\n]*?RESOLUTION=(\d+)x(\d+)[^\n]*\n([^\n]+)", t)]
        if not rs: refused[v["id"]] = "no renditions"; continue
        link = min(rs, key=lambda r: (abs(r[0] - 480), r[1]))[2]
        sound = re.search(r'#EXT-X-MEDIA:TYPE=AUDIO[^\n]*?URI="([^"]+)"', t)  # the sound can be a track of its own
        inputs = ["-i", link] + (["-i", urllib.parse.urljoin(m, sound.group(1)), "-map", "0:v:0", "-map", "1:a:0"] if sound else [])
        r = subprocess.run(["ffmpeg", "-nostdin", "-v", "error", "-y", *inputs, "-c", "copy", "-movflags", "+faststart", "-f", "mp4", p + ".part"], capture_output=True, text=True, timeout=600)
        if r.returncode: refused[v["id"]] = r.stderr[-150:]; continue
        os.rename(p + ".part", p)
    sec = seconds(p)
    V[v["id"]] = {"bytes": os.path.getsize(p), "sha256": sha(p), "seconds": sec, "ok": sec > 0 and sec + 1.5 >= need.get(v["id"], 0)}
    if i % 25 == 0: print("video", i, len(vids), flush=True)
json.dump({"audio_expected": len(aud), "video_expected": len(vids), "audio": A, "video": V, "refused": refused}, open(f"{B}/media-manifest.json", "w"), indent=1)
print("audio", len(A), "of", len(aud), "zero-length", sum(a["seconds"] == 0 for a in A.values()), "| video", len(V), "of", len(vids), "short", sum(not x["ok"] for x in V.values()), "| refused", len(refused), list(refused.items())[:5])
