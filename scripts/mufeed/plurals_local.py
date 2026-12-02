# Cards without a plural against the freshly downloaded MuFeed dictionary (dump.py first; it grows:
# 3,285 entries on 20.11, 4,475 on 2.12). Prints candidates where the Arabic AND a word of the
# meaning match; a person picks from them. Input: a JSON of the cards (id, translit_nikud, ...).
import json,re,collections
import sys
D=json.load(open("scripts/mufeed/dict.json")); cards=json.load(open(sys.argv[1]))
H=re.compile(r"[ً-ْٰـ]")
bare=lambda s:re.sub(r"[أإآٱ]","ا",H.sub("",s or "")).replace("ى","ي").replace("ة","ه").strip(" ؟?.")
tr=lambda s:re.sub(r"[֑-ׇ()]","",s or "").replace("׳","'").strip()
tra=collections.defaultdict(list)
for t in D["translations"]: tra[t["entry_id"]].append(t["hebrew_translation"])
idx=collections.defaultdict(dict)
for e in D["dictionary_entries"]:
    for a in re.split(r"\s*/\s*",e["arabic_text"] or "")+(e.get("match_keys") or [])+(e.get("hidden_spellings") or []): idx[bare(a)][e["id"]]=e
stop={"של","את","לא","כן","או","זה","על"}
words=lambda s:{w for w in re.findall(r"[א-ת\"']{2,}",re.sub(r"[֑-ׇ]","",s or ""))}-stop
res=collections.defaultdict(list)
for c in cards:
    parts=[bare(re.sub(r"[()]","",p)) for p in re.split(r"\s*/\s*",c["arabic_script"] or "")]
    es={}
    for p in parts: es.update(idx.get(p,{}))
    if not es: res["not in MuFeed"].append(c); continue
    he=[e for e in es.values() if words(c["hebrew_meaning"])&set().union(*[words(x) for x in tra[e["id"]]],set())]
    pl=[e for e in he if e["transliteration_plural"]]
    if pl: res["match with plural"].append((c,pl))
    elif he: res["same word, no plural: "+str(he[0]["word_type"])].append(c)
    elif any(e["transliteration_plural"] for e in es.values()): res["arabic matches, meaning differs, has plural"].append((c,[e for e in es.values() if e["transliteration_plural"]]))
    else: res["arabic matches, meaning differs, no plural"].append(c)
for k,v in res.items(): print(len(v),k)
for k in ("match with plural","arabic matches, meaning differs, has plural"):
    print("==",k)
    for c,es in res[k]:
        for e in es: print(c["translit_nikud"],"=",c["hebrew_meaning"],"||",e["transliteration"],e["word_type"],"->",e["transliteration_plural"],tra[e["id"]][:4])
