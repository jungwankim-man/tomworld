#!/usr/bin/env python3
"""data/quiz.yaml·data/checkup.yaml이 글 원문과 맞는지 본다. 틀리면 종료 1. 외부 모듈 없이 이 두 파일의 모양만 읽는다."""
import glob, json, os, re, sys
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
posts = {}
for f in glob.glob(R + "/content/posts/*.md"):
    s = open(f, encoding="utf-8").read(); h = re.split(r"^---[ \t]*$", s, maxsplit=2, flags=re.M)[1]  # 줄 전체가 ---인 곳만. 주소 안의 ---에서 자르지 않는다
    if re.search(r"^draft:\s*true", h, re.M): continue
    m = re.search(r"^slug:\s*['\"]?([^'\"\n]+)", h, re.M)
    t = re.sub(r"\*\*", "", s)
    for k in {m and m[1].strip(), os.path.basename(f)[:-3]}: posts[k] = t
bad = n = 0
for block in open(R + "/data/quiz.yaml", encoding="utf-8").read().split("\n- ")[1:]:
    to = re.search(r"^\s*to: (.*)$", block, re.M)[1].strip(); n += 1
    c = json.loads(re.search(r"^\s*c: (\[.*\])", block, re.M)[1]); a = int(re.search(r"^\s*a: (\d)", block, re.M)[1])
    if not a < len(c): bad += 1; print("정답 번호:", to)
    if to not in posts: bad += 1; print("글 없음:", to); continue
    for p in json.loads(re.search(r"^\s*proof: (\[.*\])", block, re.M)[1]):
        if p not in posts[to]: bad += 1; print("원문에 없음:", to, "|", p)
f = R + "/data/checkup.yaml"
if os.path.exists(f):
    for to, h in re.findall(r"^\s*to: /posts/([^/]+)/#(.*)$", open(f, encoding="utf-8").read(), re.M):
        n += 1
        ids = [re.sub(r"[^\w\- ]", "", x.lower()).replace(" ", "-") for x in re.findall(r"^#+ (.*)$", posts.get(to, ""), re.M)]
        if to not in posts or not (h in ids or h.startswith("calc-")): bad += 1; print("장 없음:", to, h)
print(f"{n}건 가운데 문제 {bad}건"); sys.exit(bool(bad))
