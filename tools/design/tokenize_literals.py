"""
Second pass: single brand/status colour literals in render code → theme tokens, so every theme
(light, dark, OLED, coral, emerald) shows its own brand colour. Only code above the file's
StyleSheet.create is touched (where `theme` is in scope); category palettes (lines with lightBg /
pillBg / emoji maps), shadows and white/black are left alone.
Usage: python3 tokenize_literals.py [--apply] file.tsx ...
"""
import re
import sys

MAP = {
    # brand indigo / violet
    '#6366f1': 'primary', '#7c3aed': 'primary', '#4f46e5': 'primary', '#6d28d9': 'primary', '#8b5cf6': 'primary',
    '#4338ca': 'primary', '#9333ea': 'primary', '#a855f7': 'primary',
    # red
    '#ef4444': 'danger', '#e11d48': 'danger', '#f43f5e': 'danger', '#dc2626': 'danger', '#fb7185': 'danger',
    # green
    '#10b981': 'success', '#059669': 'success', '#16a34a': 'success', '#15803d': 'success', '#22c55e': 'success',
    # amber / orange
    '#f59e0b': 'warning', '#d97706': 'warning', '#f97316': 'warning', '#ea580c': 'warning',
    # blue
    '#0284c7': 'accent', '#0ea5e9': 'accent', '#3b82f6': 'accent', '#2563eb': 'accent',
}
SKIP_LINE = re.compile(r'lightBg|pillBg|shadowColor|emoji|PhonePe|phonepe|#5f259f')
LIT = re.compile(r"""(['"])(#[0-9A-Fa-f]{6})\1""")


def convert(src):
    cut = src.find('StyleSheet.create')
    head, tail = (src, '') if cut < 0 else (src[:cut], src[cut:])
    n = 0
    out_lines = []
    for line in head.split('\n'):
        if SKIP_LINE.search(line):
            out_lines.append(line)
            continue

        def sub(m):
            nonlocal n
            t = MAP.get(m.group(2).lower())
            if not t:
                return m.group(0)
            n += 1
            return f'theme.{t}'

        new = LIT.sub(sub, line)
        # a JSX attribute literal (color="#6366f1") needs braces
        new = re.sub(r'=theme\.(\w+)', r'={theme.\1}', new)
        out_lines.append(new)
    return '\n'.join(out_lines) + tail, n


if __name__ == '__main__':
    apply = '--apply' in sys.argv
    for f in [a for a in sys.argv[1:] if not a.startswith('--')]:
        src = open(f).read()
        out, n = convert(src)
        # JSX attributes written as color="#..." are not caught by LIT's quotes-only rule above; handle them
        out2 = re.sub(r'(\b[a-zA-Z]+)="(#[0-9A-Fa-f]{6})"',
                      lambda m: f'{m.group(1)}={{theme.{MAP[m.group(2).lower()]}}}' if m.group(2).lower() in MAP and m.start() < (out.find('StyleSheet.create') if 'StyleSheet.create' in out else len(out)) else m.group(0), out)
        n += out2.count('{theme.') - out.count('{theme.')
        if apply:
            open(f, 'w').write(out2)
        print(f'{f}: {n} replaced')
