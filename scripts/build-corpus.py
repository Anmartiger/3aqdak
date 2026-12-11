"""Build corpus/laws.json from the raw sources in corpus/raw (run once, output is committed).

python3 scripts/build-corpus.py   (needs pdftotext from poppler-utils)
"""
import json, re, subprocess, unicodedata
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
RAW = ROOT / "corpus" / "raw"
RETRIEVED = "2026-12-10"

LAWS = [
    {"id": "civil", "nameAr": "القانون المدني رقم 43 لسنة 1976", "nameEn": "Civil Code No. 43 of 1976",
     "source": "https://www.wipo.int/wipolex/en/legislation/details/2612", "file": "civil-code-1976.pdf",
     "noteAr": "نص القانون كما نشره WIPO Lex. قد لا يتضمن كل التعديلات اللاحقة.",
     "noteEn": "Text as published by WIPO Lex. It may not include every later amendment."},
    {"id": "labour", "nameAr": "قانون العمل رقم 8 لسنة 1996 وتعديلاته", "nameEn": "Labour Law No. 8 of 1996, as amended",
     "source": "https://www.moin.gov.jo/ebv4.0/root_storage/ar/eb_list_page/%D9%82%D8%A7%D9%86%D9%88%D9%86_%D8%A7%D9%84%D8%B9%D9%85%D9%84_%D8%B1%D9%82%D9%85_8_%D9%84%D8%B3%D9%86%D8%A9_1996_%D9%88%D8%AA%D8%B9%D8%AF%D9%8A%D9%84%D8%A7%D8%AA%D9%87.pdf",
     "file": "labour-law-1996.pdf",
     "noteAr": "نسخة وزارة الداخلية الأردنية، شاملة التعديلات حتى القانون المعدل رقم 10 لسنة 2023.",
     "noteEn": "Jordanian Ministry of Interior copy, consolidated up to amending Law No. 10 of 2023."},
    {"id": "rent", "nameAr": "قانون المالكين والمستأجرين رقم 11 لسنة 1994 وتعديلاته", "nameEn": "Landlords and Tenants Law No. 11 of 1994, as amended",
     "source": "https://jordan-lawyer.com/2012/02/08/%d9%82%d8%a7%d9%86%d9%88%d9%86-%d8%a7%d9%84%d9%85%d8%a7%d9%84%d9%83%d9%8a%d9%86-%d9%88%d8%a7%d9%84%d9%85%d8%b3%d8%aa%d8%a3%d8%ac%d8%b1%d9%8a%d9%86-%d9%85%d8%b9-%d9%83%d8%a7%d9%85%d9%84-%d8%a7%d9%84/",
     "file": "landlords-tenants-1994.txt",
     "noteAr": "نص موحد من موقع قانوني خاص (غير رسمي). يُرجى مطابقته مع الجريدة الرسمية.",
     "noteEn": "Consolidated text from a private legal site (unofficial). Check it against the Official Gazette."},
    {"id": "consumer", "nameAr": "قانون حماية المستهلك رقم 7 لسنة 2017", "nameEn": "Consumer Protection Law No. 7 of 2017",
     "source": "https://jordanianlaw.com/القوانين/قــانون-حـمـايـة-المستهلك/", "file": "consumer-protection-2017.txt",
     "official": "https://mit.gov.jo/ebv4.0/root_storage/ar/eb_list_page/%D9%82%D8%A7%D9%86%D9%88%D9%86_%D8%AD%D9%85%D8%A7%D9%8A%D8%A9_%D8%A7%D9%84%D9%85%D8%B3%D8%AA%D9%87%D9%84%D9%83.pdf",
     "noteAr": "نص من موقع قانوني خاص، لأن ملف وزارة الصناعة والتجارة (الجريدة الرسمية 5455) لا يُستخرج نصه بشكل سليم.",
     "noteEn": "Text from a private legal site, because the Ministry of Industry and Trade PDF (Official Gazette 5455) does not extract cleanly."},
]

BIDI = re.compile("[‎‏‪-‮‌‍⁦-⁩﻿]")
HEADING = re.compile(r"^(الكتاب|الباب|الفصل|الفرع|القسم)\s")


def clean(t: str) -> str:
    t = BIDI.sub("", unicodedata.normalize("NFKC", t)).replace("\f", "\n")
    return "\n".join(re.sub(r"[ \t ]+", " ", l).strip() for l in t.split("\n"))


def pdf_text(name: str) -> str:
    return clean(subprocess.run(["pdftotext", str(RAW / name), "-"], capture_output=True, text=True, check=True).stdout)


def split(text: str, header: re.Pattern, pick) -> list[dict]:
    """Cut text at article headers. pick(match, expected) -> (number, leading body text) or None to ignore the line."""
    out, cur, section, expected = [], None, "", 1
    lines = text.split("\n")
    for i, line in enumerate(lines):
        if not line or line == "مبادئ" or re.fullmatch(r"\d+", line):  # empty, case-law link labels, page numbers
            continue
        m = header.match(line)
        got = pick(m, expected) if m else None
        if got:
            n, rest = got
            cur = {"n": n, "section": section, "lines": [rest] if rest else []}
            out.append(cur)
            expected = n + 1
            continue
        if HEADING.match(line) and len(line) < 80:
            nxt = lines[i + 1] if i + 1 < len(lines) else ""
            section = line + (f" — {nxt}" if nxt and len(nxt) < 70 and not header.match(nxt) else "")
            continue
        if cur:
            cur["lines"].append(line)
    return out


def civil_pick(m, expected):
    nums = [int(x) for x in re.findall(r"\d+", m.group(2))]
    rest = m.group(3).strip()
    if not m.group(1) and (expected < 20 or expected not in nums):  # header word missing in the source: accept only the exact next article (and never a low number, which is a paragraph marker)
        return None
    if len(nums) == 1:
        return (nums[0], rest) if nums[0] == expected or abs(nums[0] - expected) < 5 else None
    # "-1 -18" / "1-20": paragraph 1 and the article number, in either order after RTL extraction
    art = next((x for x in nums if x != 1), 1)
    return art, f"1- {rest}"


def labour_pick(m, expected):
    n = int(m.group(1))
    return (n, "") if abs(n - expected) < 3 and not m.group(2).strip() else None


def html_pick(m, expected):
    n = int(m.group(1))
    return (n, m.group(2).strip()) if n == expected else None


MARKER = re.compile(r"^(\d+\s*[-.)]|[أ-ي]\s*[-.)]|\(\s*[أ-ي0-9]+\s*\))")
END = re.compile(r"[.:؛،;]\s*$")


def reflow(lines: list[str], keep_first: bool) -> list[str]:
    """Undo the PDF's hard line wraps; paragraphs start at markers ("2-", "ب -"). Labour keeps its title line."""
    # A short unpunctuated last line after a finished sentence is the next section's heading, not article text.
    if len(lines) > 1 and len(lines[-1]) < 60 and not END.search(lines[-1]) and END.search(lines[-2]):
        lines = lines[:-1]
    out: list[str] = []
    for i, l in enumerate(lines):
        if out and not MARKER.match(l) and not (keep_first and i == 1) and not out[-1].endswith(":"):
            out[-1] = f"{out[-1]} {l}"
        else:
            out.append(l)
    return out


def build():
    arts = []
    civil = split(pdf_text("civil-code-1976.pdf"), re.compile(r"^(المادة|المدة)?\s*((?:-?\s*\d+\s*-?\s*){1,2})(.*)$"), civil_pick)
    labour = split(pdf_text("labour-law-1996.pdf"), re.compile(r"^المادة\s*\)\s*\(\s*(\d+)(.*)$"), labour_pick)
    rent = split(clean((RAW / "landlords-tenants-1994.txt").read_text()), re.compile(r"^المادة\s*(\d+)\s*(.*)$"), html_pick)
    consumer = split(clean((RAW / "consumer-protection-2017.txt").read_text()), re.compile(r"^المادة\s*(\d+)\s*(.*)$"), html_pick)
    stop = re.compile(r"^(اظهر المزيد|شاركها|التعديلات على|ملاحظة)")
    for law, items, total in [("civil", civil, 1449), ("labour", labour, 142), ("rent", rent, 22), ("consumer", consumer, 27)]:
        seen = set()
        for a in items:
            lines = a["lines"]
            cut = next((i for i, l in enumerate(lines) if stop.match(l)), None)
            lines = [re.sub(r"^-\s*(\d+)\s*", r"\1- ", l) for l in lines[:cut]]  # "-2ويسري" -> "2- ويسري"
            if law in ("civil", "labour"):
                lines = reflow(lines, keep_first=law == "labour")
            body = "\n".join(lines).strip()
            if a["n"] in seen or not body:
                continue
            seen.add(a["n"])
            arts.append({"id": f"{law}-{a['n']}", "law": law, "n": a["n"], "section": a["section"], "text": body})
        missing = [n for n in range(1, total + 1) if n not in seen]
        print(f"{law}: {len(seen)}/{total} articles, missing {len(missing)}: {missing[:30]}")
    laws = [{k: v for k, v in l.items() if k != "file"} | {"retrieved": RETRIEVED} for l in LAWS]
    (ROOT / "corpus" / "laws.json").write_text(json.dumps({"laws": laws, "articles": arts}, ensure_ascii=False))


if __name__ == "__main__":
    build()
