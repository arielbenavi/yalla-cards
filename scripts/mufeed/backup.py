# Private offline copy of what Ariel's own MuFeed account can read (docs/mufeed-backup.md). Read-only.
# Open MuFeed first so its token is fresh (open -g -a MuFeed; wait 20s):
#   python3 scripts/mufeed/backup.py [folder]      default ~/Backups/mufeed-<date>
# Not fetched: other people's rows and ids, admin tables, anything that writes. Never prints the token.
import sys, os, json, base64, time, hashlib, datetime, urllib.request, urllib.error
sys.path.insert(0, "scripts/mufeed"); import mf
OUT = os.path.expanduser(sys.argv[1] if len(sys.argv) > 1 else f"~/Backups/mufeed-{datetime.date.today()}")
tok = mf.token(); claims = json.loads(base64.urlsafe_b64decode(tok.split(".")[1] + "=="))
if claims["exp"] < time.time() + 600: sys.exit("token (nearly) expired: open -g -a MuFeed, wait 20s, run again")
ME = claims["sub"]; PAUSE = 0.6
DROP = {"uploaded_by", "updated_by", "user_id", "email"}  # ids of people
# table: (order, filter)
NOW = datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
PUB = f"status=eq.published&or=(visible_from.is.null,visible_from.lte.{NOW})"
CONTENT = {
 "dictionary_entries": ("id", ""), "translations": ("id", ""), "categories": ("id", ""), "tags": ("id", ""),
 "grammar_categories": ("id", ""), "grammar_rules": ("id", ""), "lesson_link_notes": ("lesson_id", ""),
 "verb_pattern_lessons": ("label_key,lesson_id", ""), "plan_stages": ("id", ""),
 "plan_stage_words": ("stage_id,dictionary_entry_id,role", ""), "plan_stage_videos": ("stage_id,video_id", ""),
 "plan_frequency_words": ("track,dictionary_entry_id", ""), "tour_videos": ("level,position", ""), "creator_domains": ("", ""),
 "videos": ("id", PUB), "video_categories": ("video_id,category_id", ""), "video_tags": ("video_id,tag_id", ""),
 "segments": ("id", ""), "segment_words": ("id", ""),
}
MINE = {t: ("", f"user_id=eq.{ME}") for t in ("personal_dictionary", "user_lesson_progress", "user_video_views", "user_word_progress", "video_favorites", "flashcard_sessions")}
RPC = ["get_lesson_catalog", "get_plan_catalog", "get_plan_overview", "get_path_state", "get_my_lesson_words", "get_my_active_days", "get_saved_words_status"]
def req(path, body=None, h={}):
    for a in range(4):
        time.sleep(PAUSE)
        r = urllib.request.Request(f"{mf.U}/rest/v1/{path}", data=None if body is None else json.dumps(body).encode(),
            headers={"apikey": mf.K, "Authorization": "Bearer " + tok, "Content-Type": "application/json", **h})
        try:
            x = urllib.request.urlopen(r, timeout=90); return x.status, x.headers, json.loads(x.read() or b"null")
        except urllib.error.HTTPError as e:
            if e.code in (429, 500, 502, 503) and a < 3: time.sleep(10 * (a + 1)); continue
            return e.code, e.headers, e.read().decode()[:200]  # a refusal stays a refusal
        except OSError:
            if a == 3: raise
            time.sleep(10)
def count(t, flt):
    s, h, d = req(f"{t}?select=*&limit=1" + ("&" + flt if flt else ""), h={"Prefer": "count=exact"})
    return (int(h["content-range"].split("/")[1]), None) if s < 300 else (None, f"{s} {d}")
man = {"date": datetime.datetime.now().astimezone().isoformat(timespec="seconds"), "source": mf.U, "tables": {}, "rpc": {}, "refused": {}}
os.makedirs(OUT, exist_ok=True); os.chmod(OUT, 0o700)
def save(name, rows):
    p = os.path.join(OUT, name + ".json"); raw = json.dumps(rows, ensure_ascii=False).encode()
    open(p, "wb").write(raw); os.chmod(p, 0o600)
    return {"sha256": hashlib.sha256(raw).hexdigest(), "bytes": len(raw)}
for t, (order, flt) in {**CONTENT, **MINE}.items():
    n, err = count(t, flt)
    if err: man["refused"][t] = err; print(t, "refused", err); continue
    rows = []
    while len(rows) < n:
        s, h, page = req(f"{t}?select=*&limit=1000&offset={len(rows)}" + (f"&order={order}" if order else "") + ("&" + flt if flt else ""))
        if s >= 300: man["refused"][t] = f"{s} {page}"; break
        if not page: break
        rows += page
    after, _ = count(t, flt)
    rows = [{k: v for k, v in r.items() if k not in DROP} for r in rows]
    uniq = len({json.dumps(r, sort_keys=True) for r in rows})
    man["tables"][t] = {"rows": len(rows), "unique": uniq, "server_before": n, "server_after": after, "ok": len(rows) == n == after and (uniq == n or t in MINE), **save(t, rows)}
    print(t, len(rows), "of", after, "ok" if man["tables"][t]["ok"] else "CHECK", flush=True)
for f in RPC:
    s, h, d = req("rpc/" + f, {})
    if s >= 300: man["refused"]["rpc/" + f] = f"{s} {d}"; print(f, "refused", s, d); continue
    man["rpc"][f] = {"rows": len(d) if isinstance(d, list) else 1, **save("rpc_" + f, d)}; print(f, man["rpc"][f]["rows"])
save("manifest", man); print("all ok" if all(x["ok"] for x in man["tables"].values()) else "SOME COUNTS DIFFER")
