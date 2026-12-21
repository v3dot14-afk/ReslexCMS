#!/usr/bin/env python3
"""Генерирует превью виджетов (res/drawable-nodpi/widget_preview_*.png).

Превью показываются в списке виджетов лаунчера и на экране «Виджеты» в приложении.
Запуск: python3 scripts/widget_previews.py (нужен Pillow).
"""
import math
import os
from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FONT = os.path.join(ROOT, "app/src/main/res/font")
OUT = os.path.join(ROOT, "app/src/main/res/drawable-nodpi")
LOGO = Image.open(os.path.join(ROOT, "branding/reslex_logo_512.png")).convert("RGBA")
S = 2  # пикселей на dp

RED = (194, 16, 32)
TEXT = (28, 27, 31)
SUB = (107, 103, 112)
BTN = (194, 16, 32, 22)
CAT = [(120, 144, 156), (67, 160, 71), (30, 136, 229), (142, 36, 170), (0, 172, 193), (233, 30, 99), (251, 140, 0), (229, 57, 53)]
PRIO = [(144, 164, 174), (66, 165, 245), (255, 167, 38), (229, 57, 53)]


def font(w, size):
    return ImageFont.truetype(os.path.join(FONT, f"inter_{w}.ttf"), int(size * S))


def card(wdp, hdp):
    img = Image.new("RGBA", (wdp * S, hdp * S), (0, 0, 0, 0))
    d = ImageDraw.Draw(img, "RGBA")
    d.rounded_rectangle([0, 0, wdp * S - 1, hdp * S - 1], radius=4 * S, fill=(255, 255, 255, 255), outline=(0, 0, 0, 28), width=1)
    return img, d


def icon_plus(d, x, y, color=RED, kind="add"):
    d.rounded_rectangle([x, y, x + 34 * S, y + 34 * S], radius=4 * S, fill=BTN)
    c = (x + 17 * S, y + 17 * S)
    if kind == "add":
        d.rectangle([c[0] - 7 * S, c[1] - 1 * S, c[0] + 7 * S, c[1] + 1 * S], fill=color)
        d.rectangle([c[0] - 1 * S, c[1] - 7 * S, c[0] + 1 * S, c[1] + 7 * S], fill=color)
    elif kind in ("prev", "next"):
        k = -1 if kind == "prev" else 1
        d.line([(c[0] - 3 * k * S, c[1] - 6 * S), (c[0] + 3 * k * S, c[1]), (c[0] - 3 * k * S, c[1] + 6 * S)], fill=color, width=2 * S)
    elif kind == "event":
        d.rectangle([c[0] - 8 * S, c[1] - 7 * S, c[0] + 8 * S, c[1] + 8 * S], outline=color, width=2 * S)
        d.rectangle([c[0] - 8 * S, c[1] - 7 * S, c[0] + 8 * S, c[1] - 3 * S], fill=color)
        d.rectangle([c[0] + 1 * S, c[1] + 1 * S, c[0] + 5 * S, c[1] + 5 * S], fill=color)
    elif kind == "task":
        d.ellipse([c[0] - 8 * S, c[1] - 8 * S, c[0] + 8 * S, c[1] + 8 * S], outline=color, width=2 * S)
        d.line([(c[0] - 4 * S, c[1]), (c[0] - 1 * S, c[1] + 4 * S), (c[0] + 5 * S, c[1] - 4 * S)], fill=color, width=2 * S)


def checkbox(d, x, y, checked=False, color=RED):
    s = 18 * S
    if checked:
        d.rounded_rectangle([x, y, x + s, y + s], radius=2 * S, fill=color)
        d.line([(x + 4 * S, y + 9 * S), (x + 8 * S, y + 13 * S), (x + 14 * S, y + 5 * S)], fill="white", width=2 * S)
    else:
        d.rounded_rectangle([x, y, x + s, y + s], radius=2 * S, outline=color, width=2 * S)


def header(img, d, title, subtitle, buttons=1, wdp=320, kinds=("add", "task")):
    logo = LOGO.resize((24 * S, 24 * S), Image.LANCZOS)
    img.alpha_composite(logo, (10 * S, 12 * S))
    d.text((42 * S, 9 * S), title, font=font("bold", 15), fill=RED)
    d.text((42 * S, 28 * S), subtitle, font=font("regular", 12), fill=SUB)
    for i in range(buttons):
        icon_plus(d, (wdp - 10 - 34 - i * 40) * S, 10 * S, kind=kinds[i])


def section(d, y, text):
    d.text((12 * S, y), text.upper(), font=font("bold", 11), fill=RED)


def row(d, y, title, sub=None, time=None, bar=None, check=None, wdp=320, sub_color=SUB, done=False):
    x = 10 * S
    if bar:
        d.rounded_rectangle([x, y + 6 * S, x + 4 * S, y + 36 * S], radius=2 * S, fill=bar)
    x += 10 * S
    if check is not None:
        checkbox(d, x + 2 * S, y + 12 * S, check)
        x += 30 * S
    ty = y + (5 if sub else 12) * S
    d.text((x, ty), title, font=font("regular", 14), fill=SUB if done else TEXT)
    if sub:
        d.text((x, ty + 19 * S), sub, font=font("regular", 12), fill=sub_color)
    if time:
        f = font("regular", 12)
        tw = d.textlength(time, font=f)
        d.text(((wdp - 12) * S - tw, y + 14 * S), time, font=f, fill=SUB)
    return y + 44 * S


def agenda():
    w, h = 320, 290
    img, d = card(w, h)
    header(img, d, "Сегодня", "Четверг, 3 декабря", buttons=2, wdp=w, kinds=("event", "task"))
    y = 54 * S
    section(d, y, "События сегодня"); y += 18 * S
    y = row(d, y, "Планёрка команды", "Переговорная 2", "10:00–10:30", CAT[2], wdp=w)
    y = row(d, y, "Обед с Анной", "Кафе «Север»", "13:00–14:00", CAT[1], wdp=w)
    section(d, y + 2 * S, "Задачи на сегодня"); y += 20 * S
    y = row(d, y, "Отправить отчёт", "Просрочено · Вчера", None, PRIO[3], check=False, wdp=w, sub_color=(211, 47, 47))
    y = row(d, y, "Позвонить в банк", "Сегодня, 16:00", None, PRIO[2], check=False, wdp=w)
    return img


def tasks():
    w, h = 250, 250
    img, d = card(w, h)
    header(img, d, "Задачи", "Открыто: 7 · на сегодня: 2", buttons=1, wdp=w)
    y = 56 * S
    y = row(d, y, "Отправить отчёт", "Просрочено · Вчера", None, PRIO[3], check=False, wdp=w, sub_color=(211, 47, 47))
    y = row(d, y, "Позвонить в банк", "Сегодня, 16:00", None, PRIO[2], check=False, wdp=w)
    y = row(d, y, "Купить подарок", "Сб, 5 декабря", None, PRIO[1], check=False, wdp=w)
    y = row(d, y, "Прочитать книгу", "В работе · 40%", None, PRIO[0], check=False, wdp=w)
    return img


def sticky():
    w, h = 250, 170
    img, d = card(w, h)
    header(img, d, "Стикеры", "Закреплённые заметки", buttons=1, wdp=w)
    y = 54 * S
    for title, lines, color in [("Список покупок", ["• Молоко, хлеб", "• Кофе"], (255, 245, 157)), ("Идеи", ["• Карта проекта"], (200, 230, 201))]:
        d.rounded_rectangle([10 * S, y + 4 * S, 14 * S, y + 46 * S], radius=2 * S, fill=color)
        d.text((22 * S, y + 2 * S), title, font=font("regular", 14), fill=TEXT)
        for i, l in enumerate(lines):
            d.text((22 * S, y + (21 + i * 15) * S), l, font=font("regular", 12), fill=SUB)
        y += 54 * S
    return img


def quick():
    w, h = 320, 64
    img, d = card(w, h)
    logo = LOGO.resize((40 * S, 40 * S), Image.LANCZOS)
    img.alpha_composite(logo, (8 * S, 12 * S))
    labels = ["Заметка", "Задача", "Событие", "Карта", "Поиск"]
    bw = (w - 56 - 6 - 4 * 4) / 5
    for i, lab in enumerate(labels):
        x0 = (56 + i * (bw + 4)) * S
        d.rounded_rectangle([x0, 6 * S, x0 + bw * S, 58 * S], radius=4 * S, fill=BTN)
        cx = x0 + bw * S / 2
        # простые значки
        if i == 0:
            d.rectangle([cx - 7 * S, 14 * S, cx + 7 * S, 32 * S], outline=RED, width=2 * S)
            d.line([(cx - 4 * S, 22 * S), (cx + 4 * S, 22 * S)], fill=RED, width=2 * S)
            d.line([(cx - 4 * S, 27 * S), (cx + 4 * S, 27 * S)], fill=RED, width=2 * S)
        elif i == 1:
            d.ellipse([cx - 9 * S, 14 * S, cx + 9 * S, 32 * S], outline=RED, width=2 * S)
            d.line([(cx - 4 * S, 23 * S), (cx - 1 * S, 27 * S), (cx + 5 * S, 19 * S)], fill=RED, width=2 * S)
        elif i == 2:
            d.rectangle([cx - 8 * S, 15 * S, cx + 8 * S, 32 * S], outline=RED, width=2 * S)
            d.rectangle([cx - 8 * S, 15 * S, cx + 8 * S, 20 * S], fill=RED)
        elif i == 3:
            d.rectangle([cx - 9 * S, 14 * S, cx - 3 * S, 20 * S], fill=RED)
            d.rectangle([cx + 3 * S, 14 * S, cx + 9 * S, 20 * S], fill=RED)
            d.rectangle([cx + 3 * S, 26 * S, cx + 9 * S, 32 * S], fill=RED)
            d.line([(cx - 3 * S, 17 * S), (cx + 3 * S, 17 * S)], fill=RED, width=2 * S)
            d.line([(cx, 17 * S), (cx, 29 * S), (cx + 3 * S, 29 * S)], fill=RED, width=2 * S)
        else:
            d.ellipse([cx - 8 * S, 14 * S, cx + 3 * S, 25 * S], outline=RED, width=2 * S)
            d.line([(cx + 2 * S, 24 * S), (cx + 8 * S, 31 * S)], fill=RED, width=3 * S)
        f = font("regular", 11)
        tw = d.textlength(lab, font=f)
        d.text((cx - tw / 2, 38 * S), lab, font=f, fill=TEXT)
    return img


def mindmap():
    w, h = 320, 240
    img, d = card(w, h)
    logo = LOGO.resize((22 * S, 22 * S), Image.LANCZOS)
    img.alpha_composite(logo, (8 * S, 10 * S))
    d.text((38 * S, 11 * S), "Проект «Запуск»", font=font("bold", 14), fill=RED)
    for i, k in enumerate(["add", "next", "prev"]):
        icon_plus(d, (w - 8 - 34 - i * 38) * S, 6 * S, kind=k)
    branches = [(232, 89, 12), (240, 140, 0), (47, 158, 68), (25, 113, 194), (103, 65, 217), (194, 37, 92)]
    card_img, card_d = img, d
    img = Image.new("RGBA", (440 * S, 210 * S), (0, 0, 0, 0))
    d = ImageDraw.Draw(img, "RGBA")
    cx, cy = 220 * S, 105 * S
    root = "Запуск"
    f0 = font("bold", 13)
    rw = d.textlength(root, font=f0) + 24 * S
    nodes = [("Цели", -1, -50, ["Доход", "Охват"]), ("Команда", -1, 10, ["Дизайн"]), ("Риски", -1, 60, []),
             ("Задачи", 1, -50, ["Сайт", "Промо"]), ("Сроки", 1, 10, ["Март"]), ("Бюджет", 1, 60, [])]
    f1 = font("semibold", 11)
    f2 = font("regular", 10)
    for i, (t, side, dy, kids) in enumerate(nodes):
        col = branches[i]
        tw = d.textlength(t, font=f1) + 16 * S
        nx = cx + side * (rw / 2 + 24 * S)
        ny = cy + dy * S
        x0 = nx if side > 0 else nx - tw
        sx = cx + side * rw / 2 * 0.85
        pts = []
        for k in range(21):
            u = k / 20
            mx = (sx + nx) / 2
            bx = (1 - u) ** 3 * sx + 3 * (1 - u) ** 2 * u * mx + 3 * (1 - u) * u ** 2 * mx + u ** 3 * nx
            by = (1 - u) ** 3 * cy + 3 * (1 - u) ** 2 * u * cy + 3 * (1 - u) * u ** 2 * ny + u ** 3 * ny
            pts.append((bx, by))
        d.line(pts, fill=col, width=int(3.5 * S), joint="curve")
        d.rounded_rectangle([x0, ny - 10 * S, x0 + tw, ny + 10 * S], radius=3 * S, fill=col)
        d.text((x0 + 8 * S, ny - 7 * S), t, font=f1, fill="white")
        for j, kt in enumerate(kids):
            kw = d.textlength(kt, font=f2) + 6 * S
            kx0 = (x0 + tw + 14 * S) if side > 0 else (x0 - 14 * S - kw)
            ky = ny + (j - (len(kids) - 1) / 2) * 20 * S + 6 * S
            ax = x0 + tw if side > 0 else x0
            ex = kx0 if side > 0 else kx0 + kw
            pts = []
            for k in range(16):
                u = k / 15
                mx = (ax + ex) / 2
                bx = (1 - u) ** 3 * ax + 3 * (1 - u) ** 2 * u * mx + 3 * (1 - u) * u ** 2 * mx + u ** 3 * ex
                by = (1 - u) ** 3 * ny + 3 * (1 - u) ** 2 * u * ny + 3 * (1 - u) * u ** 2 * ky + u ** 3 * ky
                pts.append((bx, by))
            d.line(pts, fill=col, width=2 * S, joint="curve")
            d.line([(kx0, ky), (kx0 + kw, ky)], fill=col, width=2 * S)
            d.text((kx0 + 3 * S, ky - 14 * S), kt, font=f2, fill=TEXT)
    d.rounded_rectangle([cx - rw / 2, cy - 15 * S, cx + rw / 2, cy + 15 * S], radius=4 * S, fill=RED)
    d.text((cx - rw / 2 + 12 * S, cy - 9 * S), root, font=f0, fill="white")
    tw, th = (w - 16) * S, (h - 52) * S
    k = min(tw / img.width, th / img.height)
    small = img.resize((int(img.width * k), int(img.height * k)), Image.LANCZOS)
    card_img.alpha_composite(small, (int((w * S - small.width) / 2), int(46 * S + (th - small.height) / 2)))
    return card_img


if __name__ == "__main__":
    os.makedirs(OUT, exist_ok=True)
    for name, fn in [("agenda", agenda), ("tasks", tasks), ("sticky", sticky), ("quick", quick), ("mindmap", mindmap)]:
        p = os.path.join(OUT, f"widget_preview_{name}.png")
        fn().save(p, optimize=True)
        print(p, os.path.getsize(p))
