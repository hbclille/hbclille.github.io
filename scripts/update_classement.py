#!/usr/bin/env python3
"""Met à jour data/classement.json depuis protournoi.fr.

Lit la page 2 fois, vérifie que les lectures concordent, contrôle la cohérence
(barème, V+N+D = Joués, rangs 1..n, somme des écarts = 0) et ne réécrit le
fichier que si les lignes ont changé. Sortie non nulle = problème (le job
GitHub échoue et GitHub prévient par mail).
Usage : update_classement.py [fichier.html]   (fichier local pour tester)
"""
import datetime
import json
import re
import sys
import time
import unicodedata
import urllib.request
from html.parser import HTMLParser
from zoneinfo import ZoneInfo

URL = "https://www.protournoi.fr/app/competition/loisirs-2026-2027/matchs"
OUT = "data/classement.json"
TEMPLATE = {
    "competition": "Loisirs 2026-2027",
    "poule": "Poule 1",
    "source": URL,
}
OURS_DEFAULT = {"HBCL 1": "vaselille", "HBCL 2": "lillicoptere"}


def norm(s):
    s = unicodedata.normalize("NFKD", s).encode("ascii", "ignore").decode().lower()
    return re.sub(r"[^a-z#]", "", s)


# en-tête normalisé -> clé du JSON
HEADERS = {
    "#": "rank", "rang": "rank", "rg": "rank", "pos": "rank",
    "participant": "team", "equipe": "team", "equipes": "team",
    "points": "pts", "pts": "pts",
    "joues": "j", "j": "j", "mj": "j",
    "victoires": "v", "v": "v",
    "nuls": "n", "n": "n",
    "defaites": "d", "d": "d",
    "diffpts": "diff", "diff": "diff", "difference": "diff", "gav": "diff",
}
NEEDED = ["rank", "team", "pts", "j", "v", "n", "d", "diff"]


class Tables(HTMLParser):
    """Récupère toutes les <table> sous forme de listes de lignes de textes."""

    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.tables, self.stack = [], []
        self.row = self.cell = None
        self.skip = 0

    def handle_starttag(self, tag, attrs):
        if tag in ("script", "style"):
            self.skip += 1
        elif tag == "table":
            self.stack.append([])
        elif tag == "tr" and self.stack:
            self.row = []
        elif tag in ("td", "th") and self.row is not None:
            self.cell = []

    def handle_endtag(self, tag):
        if tag in ("script", "style"):
            self.skip = max(0, self.skip - 1)
        elif tag in ("td", "th") and self.cell is not None and self.row is not None:
            self.row.append(" ".join("".join(self.cell).split()))
            self.cell = None
        elif tag == "tr" and self.row is not None and self.stack:
            if self.row:
                self.stack[-1].append(self.row)
            self.row = None
        elif tag == "table" and self.stack:
            self.tables.append(self.stack.pop())

    def handle_data(self, data):
        if self.cell is not None and not self.skip:
            self.cell.append(data)


def to_int(s):
    s = s.replace("−", "-").replace("–", "-").replace(" ", "").replace("+", "")
    m = re.fullmatch(r"-?\d+", s)
    if not m:
        raise ValueError(f"nombre illisible : {s!r}")
    return int(s)


def parse(html):
    p = Tables()
    p.feed(html)
    for t in p.tables:
        for hi, header in enumerate(t):
            cols = {}
            for i, h in enumerate(header):
                k = HEADERS.get(norm(h))
                if k and k not in cols:
                    cols[k] = i
            if all(k in cols for k in NEEDED):
                rows = []
                for r in t[hi + 1:]:
                    if len(r) <= max(cols.values()) or not r[cols["rank"]].strip():
                        continue
                    row = {k: (r[cols[k]].strip() if k == "team" else to_int(r[cols[k]])) for k in NEEDED}
                    rows.append(row)
                if rows:
                    return rows
    raise SystemExit("ERREUR : tableau du classement introuvable dans la page "
                     "(la page est peut-être générée en JavaScript ou a changé de format).")


def fetch():
    req = urllib.request.Request(URL, headers={
        "User-Agent": "Mozilla/5.0 (HBCL Stats classement bot; +https://hbclille.github.io)",
        "Accept-Language": "fr-FR,fr;q=0.9",
    })
    with urllib.request.urlopen(req, timeout=30) as r:
        return r.read().decode(r.headers.get_content_charset() or "utf-8", "replace")


def check(rows):
    errs = []
    if [r["rank"] for r in rows] != list(range(1, len(rows) + 1)):
        errs.append("rangs pas 1..n")
    for r in rows:
        if r["v"] + r["n"] + r["d"] != r["j"]:
            errs.append(f"{r['team']} : V+N+D != Joués")
        if r["pts"] != 3 * r["v"] + r["n"]:
            errs.append(f"{r['team']} : Pts != 3V+N")
        if not r["team"]:
            errs.append("nom d'équipe vide")
    if abs(sum(r["diff"] for r in rows)) > 2:
        errs.append(f"somme des écarts = {sum(r['diff'] for r in rows)}")
    return errs


def main():
    if len(sys.argv) > 1:
        html = open(sys.argv[1], encoding="utf-8").read()
        a = b = parse(html)
    else:
        a = parse(fetch())
        time.sleep(5)
        b = parse(fetch())
        if a != b:
            time.sleep(10)
            c = parse(fetch())
            a = c if c in (a, b) else None
            if a is None:
                raise SystemExit("ERREUR : 3 lectures différentes, rien modifié.")
    rows = a
    errs = check(rows)
    if errs:
        raise SystemExit("ERREUR contrôles : " + " ; ".join(errs))

    try:
        old = json.load(open(OUT, encoding="utf-8"))
    except FileNotFoundError:
        old = {}
    if old.get("rows") == rows:
        print("Aucun changement.")
        return
    ours = old.get("ours") or OURS_DEFAULT
    missing = [t for t in ours if t not in {r["team"] for r in rows}]
    if missing:
        raise SystemExit(f"ERREUR : équipe(s) {missing} absente(s) du classement "
                         "(nom changé sur protournoi ?) — mets à jour « ours ».")

    now = datetime.datetime.now(ZoneInfo("Europe/Paris")).replace(microsecond=0).isoformat()
    lines = ["{"]
    for k in ("competition", "poule", "source"):
        lines.append(f'  "{k}": {json.dumps(old.get(k, TEMPLATE[k]), ensure_ascii=False)},')
    lines.append(f'  "updatedAt": "{now}",')
    lines.append(f'  "ours": {json.dumps(ours, ensure_ascii=False)},')
    lines.append('  "rows": [')
    lines.append(",\n".join("    " + json.dumps(r, ensure_ascii=False) for r in rows))
    lines.append("  ]")
    lines.append("}")
    text = "\n".join(lines) + "\n"
    json.loads(text)  # validation
    open(OUT, "w", encoding="utf-8").write(text)
    print("Classement mis à jour :")
    for r in rows:
        print(f"  {r['rank']:>2}. {r['team']:<25} {r['pts']:>3} pts  {r['diff']:+d}")


if __name__ == "__main__":
    main()
