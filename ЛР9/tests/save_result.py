# -*- coding: utf-8 -*-
"""Сохраняет результат аудита (строку EVAL от cdp.js) в JSON-файл ЛР9.

Запуск: py ЛР9/tests/save_result.py <raw.txt> <out.json>
Строка EVAL от cdp.js — это JSON-строка внутри JSON, поэтому её нужно
развернуть дважды: снять оболочку EVAL "..." и раскрыть экранирование.
"""
import io
import json
import sys
from pathlib import Path

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8")


def main():
    raw_path, out_path = sys.argv[1], sys.argv[2]
    raw = Path(raw_path).read_text(encoding="utf-8", errors="replace").strip()

    line = ""
    for candidate in raw.splitlines():
        if candidate.startswith("EVAL "):
            line = candidate[5:]
            break
    if not line:
        raise SystemExit("в файле нет строки EVAL")

    if line.startswith('"') and line.endswith('"'):
        line = line[1:-1]
    line = line.replace('\\"', '"').replace("\\\\", "\\")

    data = json.loads(line)
    Path(out_path).write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")

    counts = data["counts"]
    print("%-52s problems=%d contrast=%d(худший %s) focus=%d/%d полей без подписи=%d ссылок без имени=%d zoom+%dpx"
          % (
              data["url"],
              len(data["problems"]),
              counts["contrastViolations"],
              (data.get("contrastExamples") or [{}])[0].get("ratio", "-"),
              counts["focusNoIndicator"],
              min(30, counts["focusable"]),
              counts["fieldsUnlabeled"],
              counts["linksEmpty"],
              counts["zoomOverflow"],
          ))


if __name__ == "__main__":
    main()
