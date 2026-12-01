# -*- coding: utf-8 -*-
"""Проверка внутренних ссылок сайта ЛР7 (ЛР8, чек-лист «нет битых ссылок»).

Скрипт разбирает href и src во всех HTML-файлах сайта и проверяет, что
локальная цель существует на диске. Внешние ссылки (http, mailto, tel)
не проверяются: для них нужен сетевой доступ.

Запуск:  py ЛР8/tests/links.py
Вывод:   JSON в ЛР8/tests/results_links.json и краткая сводка в stdout.
"""
import io
import json
import re
import sys
from pathlib import Path

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8")

ROOT = Path(__file__).resolve().parents[2] / "ЛР7"
SITE_PAGES = ["index.html", "catalog.html", "constructor.html", "wedding.html",
              "florist.html", "delivery.html", "auth.html"]
PAGES = [name for name in SITE_PAGES if (ROOT / name).is_file()]

ATTR = re.compile(r'(?:href|src)\s*=\s*"([^"]+)"', re.IGNORECASE)


def is_local(value):
    if value.startswith("#"):
        return False
    return not re.match(r"^[a-z]+:", value, re.IGNORECASE) and not value.startswith("//")


def main():
    checked = 0
    broken = []
    external = set()

    for page in PAGES:
        text = (ROOT / page).read_text(encoding="utf-8")
        for raw in ATTR.findall(text):
            value = raw.strip()
            if not value:
                continue
            if not is_local(value):
                if value.startswith("http"):
                    external.add(value)
                continue
            target = value.split("#")[0].split("?")[0]
            if not target:
                continue
            checked += 1
            path = (ROOT / target).resolve()
            if not path.is_file():
                broken.append({"page": page, "href": value})

    result = {
        "pages": PAGES,
        "page_count": len(PAGES),
        "local_links_checked": checked,
        "broken": broken,
        "external_skipped": len(external),
        "status": "PASS" if not broken else "FAIL",
    }
    out = Path(__file__).resolve().parent / "results_links.json"
    out.write_text(json.dumps(result, ensure_ascii=False, indent=2), encoding="utf-8")

    print("страниц: %d, локальных ссылок проверено: %d, битых: %d, внешних пропущено: %d"
          % (len(PAGES), checked, len(broken), len(external)))
    for item in broken:
        print("  БИТАЯ: %s -> %s" % (item["page"], item["href"]))
    print("результат: %s" % result["status"])


if __name__ == "__main__":
    main()
