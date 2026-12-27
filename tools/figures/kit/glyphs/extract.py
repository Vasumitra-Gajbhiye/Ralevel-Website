"""Turns the two figure fonts into outline files, so figures never depend on an installed font.

Only needed to change a font or add a character. Download the fonts (all SIL Open Font License) from
github.com/google/fonts into one folder with the names used below, then:

    uv run --with fonttools --with uharfbuzz python tools/figures/kit/glyphs/extract.py <font folder>
"""
import json, math, os, sys
import uharfbuzz as hb
from fontTools.pens.basePen import BasePen
from fontTools.pens.transformPen import TransformPen
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

SRC, OUT = sys.argv[1], os.path.dirname(os.path.abspath(__file__))
ASCII = "".join(chr(c) for c in range(32, 127))
GREEK = "αβγδεζηθκλμνξπρστφχψωΔΘΛΣΦΨΩΓ"
SIGNS = "−×÷±≤≥≈≠≡°½¼¾√∞→←↑↓⇌·•…‘’“”–—Åéèçñü∝∴∫∂∑∠⊥∥µ′″£€©"
CHARS = ASCII + GREEK + SIGNS
KERN = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789.,-()"


class Pen(BasePen):
    def __init__(self, gs):
        super().__init__(gs)
        self.d, self.pts = [], []

    def _p(self, *pts):
        self.pts += pts
        return " ".join(f"{round(x)} {round(-y)}" for x, y in pts)

    def _moveTo(self, p): self.d.append("M" + self._p(p))
    def _lineTo(self, p): self.d.append("L" + self._p(p))
    def _curveToOne(self, a, b, c): self.d.append("C" + self._p(a, b, c))
    def _qCurveToOne(self, a, b): self.d.append("Q" + self._p(a, b))
    def _closePath(self): self.d.append("Z")


def open_font(name, **axes):
    font = TTFont(f"{SRC}/{name}")
    if axes and "fvar" in font:
        full = {a.axisTag: a.defaultValue for a in font["fvar"].axes}
        full.update(axes)
        font = instantiateVariableFont(font, full)
    return font


def glyph(font, ch, slant=0.0, scale=1.0):
    cmap = font.getBestCmap()
    if ord(ch) not in cmap:
        return None
    gs, name = font.getGlyphSet(), cmap[ord(ch)]
    k = 1000 / font["head"].unitsPerEm * scale
    pen = Pen(gs)
    gs[name].draw(TransformPen(pen, (k, 0, k * math.tan(math.radians(slant)), k, 0, 0)))
    xs, ys = [p[0] for p in pen.pts] or [0], [-p[1] for p in pen.pts] or [0]
    return [round(gs[name].width * k), "".join(pen.d), [round(v) for v in (min(xs), min(ys), max(xs), max(ys))]]


# ⇌ and ≡ and ∴ do not exist in either handwriting font: drawn here as plain bars.
def bars(w, *polys):
    d = "".join("M" + "L".join(f"{x} {-y}" for x, y in p) + "Z" for p in polys)
    xs, ys = [x for p in polys for x, _ in p], [-y for p in polys for _, y in p]
    return [w, d, [min(xs), min(ys), max(xs), max(ys)]]


def pen_line(pts, t):
    """The outline of a round-ended pen stroke of width t through the points."""
    n = len(pts)
    normals = []
    for i in range(n):
        (ax, ay), (bx, by) = pts[max(0, i - 1)], pts[min(n - 1, i + 1)]
        length = math.hypot(bx - ax, by - ay)
        normals.append((-(by - ay) / length, (bx - ax) / length))
    side = lambda s: [(round(x + s * nx * t / 2), round(y + s * ny * t / 2)) for (x, y), (nx, ny) in zip(pts, normals)]
    def cap(i, s):
        (x, y), (nx, ny) = pts[i], normals[i]
        a = math.atan2(ny * s, nx * s)
        return [(round(x + t / 2 * math.cos(a - k * math.pi / 6)), round(y + t / 2 * math.sin(a - k * math.pi / 6))) for k in range(1, 6)]
    return side(1) + cap(n - 1, 1) + side(-1)[::-1] + cap(0, -1)


# The handwriting font's own λ has no hook and reads as an upside-down V, so this one is drawn.
def lambda_(t):
    return bars(560, pen_line([(66, 668), (112, 700), (160, 690), (196, 640), (398, 92), (436, 42), (488, 36)], t), pen_line([(262, 440), (72, 44)], t))


def desk_signs(t):
    return {
        "λ": lambda_(t),
        "⇌": bars(1060, [(70, 400), (800, 400), (690, 520), (742, 566), (985, 400 - t + 20), (985, 400 - t), (70, 400 - t)],
                  [(990, 200), (260, 200), (370, 80), (318, 34), (75, 200 + t - 20), (75, 200 + t), (990, 200 + t)]),
        "≡": bars(640, *[[(70, y), (570, y), (570, y + t), (70, y + t)] for y in (120, 290, 460)]),
        "∴": bars(620, *[[(x, y), (x + 110, y), (x + 110, y + 110), (x, y + 110)] for x, y in ((60, 30), (440, 30), (250, 380))]),
    }


def kerning(font):
    path = f"{SRC}/_tmp.ttf"
    font.save(path)
    hbf = hb.Font(hb.Face(hb.Blob.from_file_path(path)))
    os.remove(path)
    k = 1000 / font["head"].unitsPerEm

    def width(s):
        buf = hb.Buffer(); buf.add_str(s); buf.guess_segment_properties()
        hb.shape(hbf, buf, {"calt": False, "liga": False})
        return sum(p.x_advance for p in buf.glyph_positions) * k

    one, out = {c: width(c) for c in KERN}, {}
    for a in KERN:
        for b in KERN:
            d = round(width(a + b) - one[a] - one[b])
            if abs(d) >= 8:
                out[a + b] = d
    return out


def build(name, faces):
    data = {}
    for face, (main, backups, signs) in faces.items():
        glyphs = {}
        for ch in CHARS:
            g = signs.get(ch) or glyph(main, ch)
            for font, slant, scale in backups:
                g = g or glyph(font, ch, slant, scale)
            if g:
                glyphs[ch] = g
            else:
                print(name, face, "has no", ch)
        data[face] = {"glyphs": glyphs, "kern": kerning(main)}
    with open(f"{OUT}/{name}.json", "w", encoding="utf-8") as fh:
        json.dump(data, fh, ensure_ascii=False, separators=(",", ":"))
    print(name, os.path.getsize(f"{OUT}/{name}.json") // 1024, "KB")


up, it = "shantellsans-ShantellSans.ttf", "shantellsans-ShantellSans-Italic.ttf"
cr, cb, math_font = open_font("ComicRelief-Regular.ttf"), open_font("ComicRelief-Bold.ttf"), open_font("stixtwomath.ttf")
build("desk", {
    "r": (open_font(up, wght=500), [(cr, 0, 1.0), (math_font, 0, 1.0)], desk_signs(74)),
    "b": (open_font(up, wght=700), [(cb, 0, 1.0), (math_font, 0, 1.0)], desk_signs(104)),
    "i": (open_font(it, wght=500), [(cr, 3, 1.0), (math_font, 0, 1.0)], desk_signs(74)),
    "bi": (open_font(it, wght=700), [(cb, 3, 1.0), (math_font, 0, 1.0)], desk_signs(104)),
})
up, it = "stixtwotext-STIXTwoText.ttf", "stixtwotext-STIXTwoText-Italic.ttf"
build("plate", {
    "r": (open_font(up, wght=500), [(math_font, 0, 1.0)], {}),
    "b": (open_font(up, wght=650), [(math_font, 0, 1.0)], {}),
    "i": (open_font(it, wght=500), [(math_font, 0, 1.0)], {}),
    "bi": (open_font(it, wght=650), [(math_font, 0, 1.0)], {}),
})
