"""
Replaces hard-coded `theme.dark ? '<dark>' : '<light>'` colour pairs with design-system tokens.

The token is chosen from the style property (text / background / border), the colour family of the
light-mode value (purple, red, green, amber, blue, neutral) and how strong it is (soft tint vs solid).
Usage: python3 tokenize_colors.py [--apply] file.tsx ...
"""
import colorsys
import re
import sys

PAIR = re.compile(r"""(?P<key>\b[A-Za-z]+)\s*:\s*theme\.dark\s*\?\s*(?P<q1>['"])(?P<dark>[^'"]+)(?P=q1)\s*:\s*(?P<q2>['"])(?P<light>[^'"]+)(?P=q2)""")
# A ternary used as a value without a style key (e.g. color={theme.dark ? ... : ...}) is matched separately.
INNER = re.compile(r"""\(?\s*theme\.dark\s*\?\s*(?P<q1>['"])(?P<dark>[^'"]+)(?P=q1)\s*:\s*(?P<q2>['"])(?P<light>[^'"]+)(?P=q2)\s*\)?""")
BARE = re.compile(r"""(?P<key>\b[a-zA-Z]+)=\{\s*theme\.dark\s*\?\s*(?P<q1>['"])(?P<dark>[^'"]+)(?P=q1)\s*:\s*(?P<q2>['"])(?P<light>[^'"]+)(?P=q2)\s*\}""")


def parse(c):
    c = c.strip().lower()
    m = re.fullmatch(r'#([0-9a-f]{6})', c) or re.fullmatch(r'#([0-9a-f]{3})', c)
    if m:
        h = m.group(1)
        if len(h) == 3:
            h = ''.join(x * 2 for x in h)
        return tuple(int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)) + (1.0,)
    m = re.fullmatch(r'rgba?\(([^)]+)\)', c)
    if m:
        parts = [float(x) for x in m.group(1).split(',')]
        a = parts[3] if len(parts) > 3 else 1.0
        return (parts[0] / 255, parts[1] / 255, parts[2] / 255, a)
    if c in ('white',):
        return (1, 1, 1, 1)
    if c in ('black',):
        return (0, 0, 0, 1)
    return None


def family(rgb):
    r, g, b, a = rgb
    h, l, s = colorsys.rgb_to_hls(r, g, b)
    chroma = max(r, g, b) - min(r, g, b)
    # slate greys (#e2e8f0, #64748b) are slightly blue but read as neutral
    if chroma < 0.06 or (chroma < 0.17 and s < 0.45):
        return 'neutral', l, s, a
    deg = h * 360
    if deg < 18 or deg >= 330:
        fam = 'red'
    elif deg < 50:
        fam = 'amber'
    elif deg < 170:
        fam = 'green'
    elif deg < 215:
        fam = 'blue'
    else:
        fam = 'purple'
    return fam, l, s, a


STRONG = {'purple': 'primary', 'red': 'danger', 'green': 'success', 'amber': 'warning', 'blue': 'accent'}
SOFT = {'purple': 'primarySoft', 'red': 'dangerSoft', 'green': 'successSoft', 'amber': 'warningSoft', 'blue': 'accentSoft'}


def token(key, light, dark):
    lp = parse(light)
    dp = parse(dark)
    if lp is None or dp is None:
        return None
    fam, l, s, a = family(lp)
    k = key.lower()
    is_bg = 'background' in k or k in ('fill',)
    is_border = 'border' in k or k == 'trackcolor'
    is_text = k in ('color', 'tintcolor') or k.endswith('color') and not is_bg and not is_border
    if k in ('shadowcolor',):
        return None
    soft = l > 0.75 or a < 0.5
    if fam == 'neutral':
        if is_bg:
            if l > 0.97:
                return 'surface'
            return 'surfaceAlt'
        if is_border:
            return 'borderSoft' if l > 0.93 else 'border'
        if is_text:
            if l < 0.3:
                return 'text'
            if l < 0.55:
                return 'muted'
            return 'subtle'
        return None
    if is_bg:
        return SOFT[fam] if soft else STRONG[fam]
    if is_border:
        return SOFT[fam] if soft else STRONG[fam]
    if is_text:
        return STRONG[fam]
    return None


def convert(src):
    changes = []

    def sub(m, bare=False):
        t = token(m.group('key'), m.group('light'), m.group('dark'))
        if not t:
            return m.group(0)
        changes.append((m.group('key'), m.group('dark'), m.group('light'), t))
        if bare:
            return f"{m.group('key')}={{theme.{t}}}"
        return f"{m.group('key')}: theme.{t}"

    out = PAIR.sub(sub, src)
    out = BARE.sub(lambda m: sub(m, True), out)

    # Nested or parenthesised pairs (`isToday ? (theme.dark ? 'a' : 'b') : ...`): the style property
    # is the nearest `key:` or `key=` before the expression.
    def nested(m):
        before = out_ref[0][max(0, m.start() - 400):m.start()]
        keys = re.findall(r'([A-Za-z]+)\s*(?::|=\{)', before)
        key = keys[-1] if keys else ''
        t = token(key, m.group('light'), m.group('dark')) if key else None
        if not t:
            return m.group(0)
        changes.append((key, m.group('dark'), m.group('light'), t))
        return f'theme.{t}'

    out_ref = [out]
    out = INNER.sub(nested, out)
    return out, changes


if __name__ == '__main__':
    apply = '--apply' in sys.argv
    files = [a for a in sys.argv[1:] if not a.startswith('--')]
    total = 0
    from collections import Counter
    summary = Counter()
    for f in files:
        src = open(f).read()
        out, ch = convert(src)
        total += len(ch)
        for key, d, l, t in ch:
            summary[(key, l.lower(), t)] += 1
        if apply and ch:
            open(f, 'w').write(out)
        left = len(re.findall(r'theme\.dark\s*\?', out))
        print(f'{f}: {len(ch)} replaced, {left} ternaries left')
    print('total', total)
    for (key, l, t), n in summary.most_common(60):
        print(f'{n:3d}  {key:16s} {l:24s} -> theme.{t}')
