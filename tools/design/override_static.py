"""
Third pass: StyleSheet entries whose colour is the old brand purple (or a status colour) get a
theme override at every place the style is used: `style={styles.x}` becomes
`style={[styles.x, { backgroundColor: theme.primary }]}`. The StyleSheet itself is left as is.
Usage: python3 override_static.py [--apply] file.tsx ...
"""
import re
import sys

from tokenize_literals import MAP

PROPS = ('backgroundColor', 'borderColor', 'color')


def static_overrides(src):
    cut = src.find('StyleSheet.create')
    if cut < 0:
        return {}
    block = src[cut:]
    out = {}
    # one style per match: the body may not run into the next top-level style name
    for m in re.finditer(r'\n  ([A-Za-z0-9_]+): \{((?:(?!\n  [A-Za-z0-9_]+: ).)*?)\n  \}', block, re.S):
        name, body = m.group(1), m.group(2)
        props = {}
        for p in PROPS:
            pm = re.search(rf"\n    {p}: '(#[0-9A-Fa-f]{{6}})'", body)
            if pm and pm.group(1).lower() in MAP:
                props[p] = MAP[pm.group(1).lower()]
        if props:
            out[name] = props
    return out


def convert(src):
    over = static_overrides(src)
    cut = src.find('StyleSheet.create')
    head, tail = src[:cut], src[cut:]
    n = 0
    for name, props in over.items():
        o = '{ ' + ', '.join(f'{p}: theme.{t}' for p, t in props.items()) + ' }'
        # style={styles.name}
        new, k = re.subn(rf'style=\{{styles\.{name}\}}', f'style={{[styles.{name}, {o}]}}', head)
        n += k
        # style={[styles.name, ...]}
        new, k2 = re.subn(rf'\[styles\.{name}(?=[,\]])(?!, {re.escape(o)})', f'[styles.{name}, {o}', new)
        n += k2
        head = new
    return head + tail, n, over


if __name__ == '__main__':
    apply = '--apply' in sys.argv
    for f in [a for a in sys.argv[1:] if not a.startswith('--')]:
        src = open(f).read()
        out, n, over = convert(src)
        if apply:
            open(f, 'w').write(out)
        print(f'{f}: {len(over)} styles, {n} usages overridden')
