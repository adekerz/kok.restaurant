"""
Паттерны KÖK вектором из KOK GUIDELINE.pdf (стр. 21).

Запуск: python scripts/brand/extract-patterns.py
Пишет public/brand/patterns/{leaf,waves,arcs}.svg и public/brand/monogram.svg
(вертикальная монограмма со стр. 13 — из неё собираются иконки, см.
scripts/brand/build-icons.mjs). Цвет линий — currentColor:
приглушённость задаёт CSS, а не файл.

- leaf  — паттерн 01 (лист и арки), линии #CED8E2 без фона;
- waves — паттерн 02, только графитовые линии верхнего неба (#B2B5B4):
  синие слои весят под мегабайт и для фона интерфейса избыточны;
- arcs  — дуги «взгляд сверху». В PDF они сплющены в одну ломаную на
  10 тыс. отрезков, поэтому тайл собирается заново по её геометрии:
  шаг и радиус сняты с исходника (см. ARC_* ниже).
"""
import pathlib
import pymupdf

ROOT = pathlib.Path(__file__).resolve().parents[2]
OUT = ROOT / "public" / "brand" / "patterns"
PAGE = 20  # нулевой индекс: стр. 21 «Паттерны»


def hx(c):
    return None if c is None else "#%02X%02X%02X" % tuple(round(x * 255) for x in c[:3])


def num(v):
    return ("%.1f" % v).rstrip("0").rstrip(".")


def path_data(drawing, ox, oy):
    d, cur = [], None
    for it in drawing["items"]:
        kind = it[0]
        if kind == "l":
            a, b = it[1], it[2]
            if cur is None or abs(cur.x - a.x) > 0.01 or abs(cur.y - a.y) > 0.01:
                d.append(f"M{num(a.x-ox)} {num(a.y-oy)}")
            d.append(f"L{num(b.x-ox)} {num(b.y-oy)}")
            cur = b
        elif kind == "c":
            a, c1, c2, b = it[1:5]
            if cur is None or abs(cur.x - a.x) > 0.01 or abs(cur.y - a.y) > 0.01:
                d.append(f"M{num(a.x-ox)} {num(a.y-oy)}")
            d.append(
                f"C{num(c1.x-ox)} {num(c1.y-oy)} {num(c2.x-ox)} {num(c2.y-oy)} {num(b.x-ox)} {num(b.y-oy)}"
            )
            cur = b
    if drawing.get("closePath"):
        d.append("z")
    return "".join(d)


def export(drawings, box, keep, name, tight=False):
    bx0, by0, bx1, by1 = box
    chosen = [
        p for p in drawings
        if not (p["rect"].x0 < bx0 - 5 or p["rect"].x1 > bx1 + 5
                or p["rect"].y0 < by0 - 5 or p["rect"].y1 > by1 + 5)
        and hx(p.get("fill")) == keep
    ]
    x0, y0, x1, y1 = bx0, by0, bx1, by1
    if tight:
        # viewBox по самим линиям: у волн занята только верхняя треть панели.
        y0 = min(p["rect"].y0 for p in chosen)
        y1 = max(p["rect"].y1 for p in chosen)
        x0 = max(bx0, min(p["rect"].x0 for p in chosen))
        x1 = min(bx1, max(p["rect"].x1 for p in chosen))
    x0, y0, x1, y1 = (round(v) for v in (x0, y0, x1, y1))
    paths = [path_data(p, x0, y0) for p in chosen]
    svg = (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {x1-x0} {y1-y0}" fill="currentColor">'
        f'<path d="{"".join(paths)}"/></svg>'
    )
    (OUT / f"{name}.svg").write_text(svg, encoding="utf-8")
    print(name, len(paths), "контуров,", len(svg) // 1024, "КБ")


# Радиус и число колец сняты с исходника паттерна 03: диаметр чешуи около
# 55 pt, четыре светлых кольца на чешую.
ARC_R = 28
ARC_RINGS = 4


def arcs():
    """
    Сэйгайха: ряды чешуй со сдвигом на радиус, каждый следующий ряд лежит
    поверх предыдущего. Перекрытие делается маской внутри SVG, поэтому
    файл годится как CSS mask-image и тайлится без швов (2R × R).
    """
    r = ARC_R
    w, h = 2 * r, r
    centers = []
    k = 0
    y = -r
    while y <= 2 * r:
        offset = r if k % 2 else 0
        x = -2 * r + offset
        while x <= 4 * r:
            centers.append((x, y))
            x += 2 * r
        y += r / 2
        k += 1
    centers.sort(key=lambda c: c[1])
    stroke = r / 9
    parts, defs = [], []
    for i, (cx, cy) in enumerate(centers):
        if cx < -r or cx > w + r or cy < -r or cy > h + r:
            continue
        later = [c for c in centers if c[1] > cy and abs(c[0] - cx) < 2 * r + 1 and c[1] - cy < 2 * r]
        holes = "".join(
            f'<circle cx="{num(x)}" cy="{num(y)}" r="{r}" fill="#000"/>' for x, y in later
        )
        defs.append(
            f'<mask id="m{i}" maskUnits="userSpaceOnUse" x="-{2*r}" y="-{2*r}" width="{w+4*r}" height="{h+4*r}">'
            f'<rect x="-{2*r}" y="-{2*r}" width="{w+4*r}" height="{h+4*r}" fill="#fff"/>{holes}</mask>'
        )
        rings = "".join(
            f'<circle cx="{num(cx)}" cy="{num(cy)}" r="{num(r * (1 - j / ARC_RINGS) - stroke / 2)}"/>'
            for j in range(ARC_RINGS)
        )
        parts.append(f'<g mask="url(#m{i})">{rings}</g>')
    svg = (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" width="{w}" height="{h}" '
        f'fill="none" stroke="#000" stroke-width="{num(stroke)}"><defs>{"".join(defs)}</defs>{"".join(parts)}</svg>'
    )
    (OUT / "arcs.svg").write_text(svg, encoding="utf-8")
    print("arcs тайл", len(svg) // 1024, "КБ")


def monogram(doc):
    """Вертикальная монограмма KÖK со стр. 13 «Лого» — основа иконок."""
    page = doc[12]
    chosen = [p for p in page.get_drawings() if p["rect"].x0 > 1150]
    x0 = min(p["rect"].x0 for p in chosen)
    y0 = min(p["rect"].y0 for p in chosen)
    x1 = max(p["rect"].x1 for p in chosen)
    y1 = max(p["rect"].y1 for p in chosen)
    # Каждая буква — своим контуром: буквы монограммы перекрываются, и общий
    # evenodd вырезал бы пересечения. Кольцо «Ö» — evenodd, чтобы не залилось.
    paths = "".join(
        f'<path fill-rule="evenodd" d="{path_data(p, x0, y0)}"/>' for p in chosen
    )
    svg = (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {num(x1-x0)} {num(y1-y0)}" '
        f'fill="currentColor">{paths}</svg>'
    )
    (ROOT / "public" / "brand" / "monogram.svg").write_text(svg, encoding="utf-8")
    print("monogram", num(x1 - x0), "x", num(y1 - y0))


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    doc = pymupdf.open(ROOT / "KOK GUIDELINE.pdf")
    monogram(doc)
    page = doc[PAGE]
    drawings = page.get_drawings()
    export(drawings, (100, 220, 610, 860), "#CED8E2", "leaf")
    export(drawings, (705, 220, 1215, 860), "#B2B5B4", "waves", tight=True)
    arcs()


if __name__ == "__main__":
    main()
