#!/usr/bin/env python3
"""
Renders the animated demo clips in assets/exercise-videos/ for exercises that have no
ExerciseDB or filmed video. Each clip is a shaded figure doing slow, smooth reps with the
working muscles in red, 6-10 seconds, looping cleanly.

Usage:  python3 tools/make-exercise-animations.py            # render all
        python3 tools/make-exercise-animations.py dead-bug   # render some
        python3 tools/make-exercise-animations.py --preview  # contact sheet of key poses only
Needs Pillow and ffmpeg.
"""
import math
import os
import subprocess
import sys

from PIL import Image, ImageDraw, ImageFont

W, H, SS, FPS = 960, 540, 2, 30
FLOOR = 470
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets', 'exercise-videos')

BG = (255, 255, 255)
FLOOR_FILL = (241, 243, 246)
FLOOR_LINE = (214, 218, 224)
NEAR = (214, 218, 224)
FAR = (178, 183, 191)
OUTLINE = (104, 110, 120)
RED = (226, 52, 34)
RED_FAR = (186, 52, 38)
DB = (44, 46, 51)
DB_HI = (98, 102, 110)
PROP = (136, 142, 152)
PROP_DARK = (96, 101, 110)
TEXT = (52, 58, 68)

# Segment lengths (1x pixels)
TORSO, UA, FA, TH, SH, FT, NECK = 112, 62, 56, 86, 82, 26, 32
HEAD_R = 21


def ease(x):
    return 0.5 - 0.5 * math.cos(math.pi * max(0.0, min(1.0, x)))


def along(o, ang, length):
    r = math.radians(ang)
    return (o[0] + math.cos(r) * length, o[1] + math.sin(r) * length)


def font(size):
    for path in ('/System/Library/Fonts/HelveticaNeue.ttc', '/System/Library/Fonts/Helvetica.ttc'):
        try:
            return ImageFont.truetype(path, size * SS, index=1)
        except OSError:
            continue
    return ImageFont.load_default()


CAPTION_FONT = font(26)


class Canvas:
    def __init__(self, cam=(W / 2, H / 2, 1.0)):
        self.img = Image.new('RGB', (W * SS, H * SS), BG)
        self.d = ImageDraw.Draw(self.img)
        self.cx, self.cy, self.z = cam

    def s(self, p):
        return (((p[0] - self.cx) * self.z + W / 2) * SS, ((p[1] - self.cy) * self.z + H / 2) * SS)

    def _cap(self, a, b, ra, rb, col):
        ang = math.atan2(b[1] - a[1], b[0] - a[0])
        nx, ny = -math.sin(ang), math.cos(ang)
        poly = [(a[0] + nx * ra, a[1] + ny * ra), (b[0] + nx * rb, b[1] + ny * rb),
                (b[0] - nx * rb, b[1] - ny * rb), (a[0] - nx * ra, a[1] - ny * ra)]
        self.d.polygon([self.s(p) for p in poly], fill=col)
        for c, r in ((a, ra), (b, rb)):
            self.d.ellipse([self.s((c[0] - r, c[1] - r)), self.s((c[0] + r, c[1] + r))], fill=col)

    def limb(self, a, b, ra, rb, fill):
        self._cap(a, b, ra + 1.6, rb + 1.6, OUTLINE)
        self._cap(a, b, ra, rb, fill)

    def muscle(self, a, b, ra, rb, side, col, f0=0.18, f1=0.82, width=0.62):
        """Red muscle belly inside a limb; side -1 = front of the limb, +1 = back, 0 = centre."""
        ang = math.atan2(b[1] - a[1], b[0] - a[0])
        nx, ny = -math.sin(ang), math.cos(ang)
        p0 = (a[0] + (b[0] - a[0]) * f0, a[1] + (b[1] - a[1]) * f0)
        p1 = (a[0] + (b[0] - a[0]) * f1, a[1] + (b[1] - a[1]) * f1)
        r0 = (ra + (rb - ra) * f0) * width
        r1 = (ra + (rb - ra) * f1) * width
        off0 = side * (ra + (rb - ra) * f0) * (1 - width) * 0.9
        off1 = side * (ra + (rb - ra) * f1) * (1 - width) * 0.9
        self._cap((p0[0] + nx * off0, p0[1] + ny * off0), (p1[0] + nx * off1, p1[1] + ny * off1), r0, r1, col)

    def circle(self, c, r, fill, outline=OUTLINE, ow=1.6):
        if outline:
            self.d.ellipse([self.s((c[0] - r - ow, c[1] - r - ow)), self.s((c[0] + r + ow, c[1] + r + ow))], fill=outline)
        self.d.ellipse([self.s((c[0] - r, c[1] - r)), self.s((c[0] + r, c[1] + r))], fill=fill)

    def poly(self, pts, fill, outline=OUTLINE):
        self.d.polygon([self.s(p) for p in pts], fill=fill)
        if outline:
            self.d.line([self.s(p) for p in pts + [pts[0]]], fill=outline, width=int(1.6 * SS * self.z), joint='curve')

    def rect(self, x0, y0, x1, y1, fill, radius=4, outline=None):
        self.d.rounded_rectangle([self.s((x0, y0)), self.s((x1, y1))], radius=radius * SS * self.z, fill=fill,
                                 outline=outline, width=int(1.6 * SS) if outline else 0)

    def floor(self, top=False):
        if top:
            self.d.rectangle([0, 0, W * SS, H * SS], fill=FLOOR_FILL)
            return
        y = self.s((0, FLOOR))[1]
        self.d.rectangle([0, y, W * SS, H * SS], fill=FLOOR_FILL)
        self.d.line([(0, y), (W * SS, y)], fill=FLOOR_LINE, width=2 * SS)

    def shadow(self, cx, w):
        self.d.ellipse([self.s((cx - w / 2, FLOOR - 5)), self.s((cx + w / 2, FLOOR + 7))], fill=(226, 229, 234))

    def caption(self, text):
        if not text:
            return
        x, y = 24 * SS, 22 * SS
        box = self.d.textbbox((x, y), text, font=CAPTION_FONT)
        self.d.rounded_rectangle([box[0] - 12 * SS, box[1] - 8 * SS, box[2] + 12 * SS, box[3] + 8 * SS],
                                 radius=10 * SS, fill=(244, 246, 249))
        self.d.text((x, y), text, font=CAPTION_FONT, fill=TEXT)

    def frame(self):
        return self.img.resize((W, H), Image.LANCZOS)


# ---------- Dumbbells ----------

def dumbbell_end(cv, c, far=False):
    """Dumbbell seen end-on (side view): a round plate."""
    cv.circle(c, 14, DB_HI if far else DB, outline=None)
    cv.circle(c, 6, DB if far else DB_HI, outline=None)


def dumbbell_bar(cv, c, ang=0.0, length=30):
    """Dumbbell seen from the front or above: a bar with plates."""
    a = along(c, ang, -length / 2)
    b = along(c, ang, length / 2)
    cv._cap(a, b, 3, 3, DB_HI)
    for e in (a, b):
        pa = along(e, ang, -4)
        pb = along(e, ang, 4)
        cv._cap(pa, pb, 10, 10, DB)


# ---------- Side-view figure ----------

def side_figure(cv, p, hl=(), weights=None, props_front=None):
    """Profile figure facing right. Angles in degrees: 0 = right, 90 = down, -90 = up."""
    hip = (p['x'], p['y'])
    shoulder = along(hip, p['torso'], TORSO * 0.92)
    head = along(shoulder, p['head'], NECK)
    hl = set(hl)
    weights = weights or {}

    def leg(prefix, fill, red):
        knee = along(hip, p[prefix + 'l1'], TH)
        ankle = along(knee, p[prefix + 'l2'], SH)
        toe = along(ankle, p[prefix + 'l3'], FT)
        cv.limb(hip, knee, 15, 11, fill)
        if 'quads' in hl:
            cv.muscle(hip, knee, 15, 11, -1, red)
        if 'glutes' in hl:
            cv.muscle(hip, knee, 15, 11, 1, red, 0.0, 0.35, 0.8)
        cv.limb(knee, ankle, 11, 7, fill)
        if 'calves' in hl:
            cv.muscle(knee, ankle, 11, 7, 1, red, 0.1, 0.6)
        cv.limb(ankle, toe, 7, 5, fill)

    def arm(prefix, fill, red, far):
        elbow = along(shoulder, p[prefix + 'a1'], UA)
        hand = along(elbow, p[prefix + 'a2'], FA)
        cv.limb(shoulder, elbow, 10, 8, fill)
        if 'biceps' in hl:
            cv.muscle(shoulder, elbow, 10, 8, -1, red)
        if 'triceps' in hl:
            cv.muscle(shoulder, elbow, 10, 8, 1, red)
        if 'delts' in hl:
            cv.muscle(shoulder, elbow, 10, 8, 0, red, 0.0, 0.3, 0.95)
        cv.limb(elbow, hand, 8, 6, fill)
        if 'forearms' in hl:
            cv.muscle(elbow, hand, 8, 6, -1, red, 0.1, 0.7)
        cv.circle(hand, 6.5, fill)
        if weights.get(prefix):
            dumbbell_end(cv, hand, far)

    leg('f', FAR, RED_FAR)
    arm('f', FAR, RED_FAR, True)
    # Torso
    cv.limb(hip, shoulder, 20, 23, NEAR)
    if 'abs' in hl:
        cv.muscle(hip, shoulder, 20, 23, -1, RED, 0.08, 0.7, 0.55)
    if 'chest' in hl:
        cv.muscle(hip, shoulder, 20, 23, -1, RED, 0.62, 0.98, 0.6)
    if 'back' in hl:
        cv.muscle(hip, shoulder, 20, 23, 1, RED, 0.35, 0.98, 0.6)
    if 'lats' in hl:
        cv.muscle(hip, shoulder, 20, 23, 0.4, RED, 0.4, 0.92, 0.55)
    if 'obliques' in hl:
        cv.muscle(hip, shoulder, 20, 23, 0, RED, 0.1, 0.55, 0.5)
    # Neck and head
    cv.limb(shoulder, along(shoulder, p['head'], NECK - 8), 8, 8, NEAR)
    cv.circle(head, HEAD_R, NEAR)
    if props_front:
        props_front(cv, p)
    leg('n', NEAR, RED)
    arm('n', NEAR, RED, False)


# ---------- Front / top-view figure ----------

def front_figure(cv, p, hl=(), weights=None, top=False):
    """Figure facing the camera (or seen from above when lying). Left/right are the viewer's."""
    pelvis = (p['x'], p['y'])
    t = p['torso']
    neck = along(pelvis, t, TORSO)
    perp = t + 90
    hl = set(hl)
    weights = weights or {}

    def side_pt(o, k):
        return along(o, perp, k)

    r_sh, l_sh = side_pt(along(neck, t, -10), 34), side_pt(along(neck, t, -10), -34)
    r_hip, l_hip = side_pt(pelvis, 17), side_pt(pelvis, -17)

    def leg(prefix, hipp, fill):
        s1, s2 = p.get(prefix + 'l1s', 1.0), p.get(prefix + 'l2s', 1.0)
        knee = along(hipp, p[prefix + 'l1'], TH * s1)
        ankle = along(knee, p[prefix + 'l2'], SH * s2)
        cv.limb(hipp, knee, 15, 11, fill)
        cv.limb(knee, ankle, 11, 8, fill)
        cv.circle(ankle, 8, fill)

    def arm(prefix, sh, fill, red):
        s1, s2 = p.get(prefix + 'a1s', 1.0), p.get(prefix + 'a2s', 1.0)
        elbow = along(sh, p[prefix + 'a1'], UA * s1)
        hand = along(elbow, p[prefix + 'a2'], FA * s2)
        cv.limb(sh, elbow, 10, 8, fill)
        if 'biceps' in hl:
            cv.muscle(sh, elbow, 10, 8, 0, red)
        cv.limb(elbow, hand, 8, 6, fill)
        cv.circle(hand, 6.5, fill)
        if weights.get(prefix):
            dumbbell_bar(cv, hand, p.get(prefix + 'db', t + 90))
        return hand

    leg('l', l_hip, NEAR)
    leg('r', r_hip, NEAR)
    # Torso: shoulders to hips
    out = 8
    torso_poly = [side_pt(along(l_sh, t, 4), -out), side_pt(along(r_sh, t, 4), out),
                  side_pt(r_hip, 9), along(pelvis, t, -12), side_pt(l_hip, -9)]
    cv.poly(torso_poly, NEAR)
    mid = along(pelvis, t, TORSO * 0.62)
    if 'chest' in hl:
        for k in (-1, 1):
            c = side_pt(along(neck, t, -30), 16 * k)
            cv._cap(side_pt(c, -9 * k), side_pt(c, 9 * k), 11, 11, RED)
    if 'abs' in hl:
        cv._cap(along(pelvis, t, 14), along(pelvis, t, TORSO * 0.6), 11, 13, RED)
    if 'obliques' in hl:
        for k in (-1, 1):
            a = side_pt(along(pelvis, t, 12), 19 * k)
            b = side_pt(mid, 24 * k)
            cv._cap(a, b, 5, 6, RED)
    if 'traps' in hl:
        cv.poly([side_pt(neck, -8), side_pt(neck, 8), side_pt(along(neck, t, -10), 26),
                 side_pt(along(neck, t, -10), -26)], RED, outline=None)
    # Neck and head
    cv.limb(along(neck, t, -6), along(neck, t, 16), 8, 8, NEAR)
    if not top:
        cv.circle(along(neck, t, NECK), HEAD_R, NEAR)
    arm('l', l_sh, NEAR, RED)
    arm('r', r_sh, NEAR, RED)
    for sh in (l_sh, r_sh):
        cv.circle(sh, 11, RED if 'delts' in hl else NEAR)
    if top:
        cv.circle(along(neck, t, NECK - 4), HEAD_R, NEAR)


# ---------- Timelines ----------

def mix(a, b, e):
    out = dict(a)
    for k, v in b.items():
        if isinstance(v, (int, float)) and isinstance(a.get(k), (int, float)):
            out[k] = a[k] + (v - a[k]) * e
        else:
            out[k] = v if e >= 0.5 else a.get(k, v)
    return out


def sample(keys, t):
    """keys: list of (pose, hold_s, move_s, caption_hold, caption_move). Loops."""
    total = sum(k[1] + k[2] for k in keys)
    t %= total
    for i, (pose, hold, move, cap_hold, cap_move) in enumerate(keys):
        if t < hold:
            return pose, cap_hold
        t -= hold
        if t < move:
            nxt = keys[(i + 1) % len(keys)][0]
            return mix(pose, nxt, ease(t / move)), cap_move
        t -= move
    return keys[0][0], keys[0][3]


def cycle_len(keys):
    return sum(k[1] + k[2] for k in keys)


# ---------- Props ----------

def bench_side(x0, x1, top):
    def draw(cv):
        cv.rect(x0, top, x1, top + 16, PROP, radius=5, outline=PROP_DARK)
        for x in (x0 + 16, x1 - 22):
            cv.rect(x, top + 16, x + 8, FLOOR, PROP_DARK, radius=2)
    return draw


def mat_side(x0, x1):
    def draw(cv):
        cv.rect(x0, FLOOR - 4, x1, FLOOR + 3, (196, 206, 222), radius=3)
    return draw


def mat_top(x0, y0, x1, y1, fill=(222, 230, 242)):
    def draw(cv):
        cv.rect(x0, y0, x1, y1, fill, radius=14)
    return draw


# ---------- Exercises ----------

STAND = dict(x=470, y=FLOOR - TH - SH - 8, torso=-90, head=-90,
             na1=92, na2=90, fa1=88, fa2=90,
             nl1=91, nl2=90, nl3=0, fl1=89, fl2=90, fl3=0)
SUPINE = dict(x=380, y=FLOOR - 22, torso=0, head=0,
              na1=-88, na2=-90, fa1=-92, fa2=-90,
              nl1=-128, nl2=112, nl3=180, fl1=-124, fl2=114, fl3=180)


def P(base, **kw):
    out = dict(base)
    out.update(kw)
    return out


def standing_curl(captions, hl):
    down = P(STAND)
    up = P(STAND, na1=78, na2=-96, fa1=76, fa2=-98)
    keys = [(down, 0.45, 1.4, captions[0], captions[1]), (up, 0.55, 2.0, captions[2], captions[3])]
    return dict(kind='side', keys=keys, hl=hl, weights={'n': 1, 'f': 1}, props=[], shadow=(470, 120),
                cam=(475, 290, 1.45))


SEATED = dict(x=430, y=384, torso=-62, head=-72, fa1=72, fa2=12,
              nl1=-4, nl2=88, nl3=0, fl1=-12, fl2=96, fl3=0)
HINGE = dict(x=452, y=304, torso=-34, head=-26, nl1=76, nl2=101, nl3=0, fl1=79, fl2=98, fl3=0)
STAND_FRONT_Y = FLOOR - TH - SH - 14


EXERCISES = {
    'concentration-curl': lambda: dict(
        kind='side',
        keys=[
            (P(STAND, **SEATED, na1=66, na2=88), 0.45, 1.4,
             'Elbow braced on your inner thigh', 'Curl up to your shoulder'),
            (P(STAND, **SEATED, na1=66, na2=-112), 0.6, 2.0,
             'Squeeze the biceps', 'Lower slowly (3 s)'),
        ],
        hl=['biceps', 'forearms'], weights={'n': 1}, props=[bench_side(318, 470, 400)], shadow=(470, 160),
        cam=(445, 345, 1.75)),

    'zottman-curl': lambda: standing_curl(
        ['Palms up', 'Curl up with palms up', 'Turn palms down at the top', 'Lower slowly, palms down'],
        ['biceps', 'forearms']),

    'reverse-curl': lambda: standing_curl(
        ['Palms facing down', 'Curl up, wrists straight', 'Squeeze at the top', 'Lower slowly'],
        ['forearms', 'biceps']),

    'two-arm-row': lambda: dict(
        kind='side',
        keys=[
            (P(STAND, **HINGE, na1=92, na2=90, fa1=88, fa2=90), 0.45, 1.3,
             'Hinge forward, back flat', 'Pull elbows back'),
            (P(STAND, **HINGE, na1=166, na2=100, fa1=162, fa2=98), 0.6, 1.8,
             'Squeeze shoulder blades', 'Lower slowly'),
        ],
        hl=['back', 'biceps', 'delts'], weights={'n': 1, 'f': 1}, props=[], shadow=(470, 150),
        cam=(480, 330, 1.75)),

    'pullover': lambda: dict(
        kind='side',
        keys=[
            (P(SUPINE, na1=-88, na2=-90, fa1=-88, fa2=-90), 0.45, 1.8,
             'Dumbbell over your chest', 'Lower behind your head, arms long'),
            (P(SUPINE, na1=-8, na2=-3, fa1=-8, fa2=-3), 0.5, 1.6,
             'Feel the stretch in your sides', 'Pull it back over your chest'),
        ],
        hl=['lats', 'chest', 'triceps'], weights={'n': 1}, props=[mat_side(230, 660)], shadow=None,
        cam=(440, 395, 1.75)),

    'floor-press': lambda: dict(
        kind='side',
        keys=[
            (P(SUPINE, na1=-88, na2=-90, fa1=-92, fa2=-90), 0.45, 1.8,
             'Arms straight over your chest', 'Lower until elbows touch the floor'),
            (P(SUPINE, na1=-188, na2=-90, fa1=-192, fa2=-90), 0.55, 1.3,
             'Pause on the floor', 'Press up'),
        ],
        hl=['chest', 'triceps', 'delts'], weights={'n': 1, 'f': 1}, props=[mat_side(230, 660)], shadow=None,
        cam=(420, 395, 1.85)),

    'bicycle-crunch': lambda: dict(
        kind='side',
        keys=[
            (P(SUPINE, torso=-32, head=-42, na1=-118, na2=26, fa1=-150, fa2=18,
               nl1=-58, nl2=170, nl3=180, fl1=-174, fl2=182, fl3=180), 0.35, 1.2,
             'Near elbow to far knee', 'Switch sides'),
            (P(SUPINE, torso=-28, head=-38, na1=-150, na2=18, fa1=-118, fa2=26,
               nl1=-174, nl2=182, nl3=180, fl1=-58, fl2=170, fl3=180), 0.35, 1.2,
             'Far elbow to near knee', 'Switch sides'),
        ],
        hl=['abs', 'obliques'], weights={}, props=[mat_side(200, 660)], shadow=None,
        cam=(400, 395, 1.85)),

    'dead-bug': lambda: dict(
        kind='side',
        keys=[
            (P(SUPINE, nl1=-92, nl2=180, nl3=180, fl1=-90, fl2=180, fl3=180), 0.4, 1.5,
             'Arms up, knees over hips, back flat', 'Reach one arm back, opposite leg out'),
            (P(SUPINE, na1=-6, na2=-4, nl1=-92, nl2=180, nl3=180, fl1=-174, fl2=181, fl3=180), 0.5, 1.4,
             'Hold, lower back pressed down', 'Return'),
            (P(SUPINE, nl1=-92, nl2=180, nl3=180, fl1=-90, fl2=180, fl3=180), 0.4, 1.5,
             'Arms up, knees over hips, back flat', 'Now the other side'),
            (P(SUPINE, fa1=-6, fa2=-4, nl1=-174, nl2=181, nl3=180, fl1=-90, fl2=180, fl3=180), 0.5, 1.4,
             'Hold, lower back pressed down', 'Return'),
        ],
        hl=['abs'], weights={}, props=[mat_side(160, 680)], shadow=None,
        cam=(410, 395, 1.7)),

    'upright-row': lambda: dict(
        kind='front',
        keys=[
            (dict(x=480, y=STAND_FRONT_Y, torso=-90, la1=76, la2=84, ra1=104, ra2=96,
                  ll1=94, ll2=90, rl1=86, rl2=90, ldb=0, rdb=0), 0.45, 1.4,
             'Dumbbells in front of your thighs', 'Lead with your elbows'),
            (dict(x=480, y=STAND_FRONT_Y, torso=-90, la1=192, la2=12, ra1=-12, ra2=168,
                  ll1=94, ll2=90, rl1=86, rl2=90, ldb=0, rdb=0), 0.5, 1.8,
             'Elbows to shoulder height', 'Lower slowly'),
        ],
        hl=['delts', 'traps'], weights={'l': 1, 'r': 1}, props=[], shadow=(480, 110),
        cam=(480, 292, 1.45)),

    'floor-fly': lambda: dict(
        kind='top',
        keys=[
            (dict(x=360, y=290, torso=0, la1=-90, la2=-90, la1s=-0.28, la2s=-0.22, ra1=90, ra2=90,
                  ra1s=-0.28, ra2s=-0.22, ll1=183, ll2=180, rl1=177, rl2=180, ll1s=0.62, rl1s=0.62,
                  ll2s=0.7, rl2s=0.7, ldb=0, rdb=0), 0.45, 1.9,
             'Seen from above: arms up over your chest', 'Open your arms wide, slight bend'),
            (dict(x=360, y=290, torso=0, la1=-96, la2=-80, la1s=1.0, la2s=0.92, ra1=96, ra2=80,
                  ra1s=1.0, ra2s=0.92, ll1=183, ll2=180, rl1=177, rl2=180, ll1s=0.62, rl1s=0.62,
                  ll2s=0.7, rl2s=0.7, ldb=0, rdb=0), 0.45, 1.6,
             'Upper arms touch the floor', 'Squeeze your chest to bring them up'),
        ],
        hl=['chest', 'delts'], weights={'l': 1, 'r': 1}, props=[mat_top(170, 140, 640, 440, (226, 233, 244))],
        shadow=None, cam=(392, 290, 1.55)),

    'bench-fly': lambda: dict(
        kind='top',
        keys=[
            (dict(x=380, y=290, torso=0, la1=-90, la2=-90, la1s=-0.28, la2s=-0.22, ra1=90, ra2=90,
                  ra1s=-0.28, ra2s=-0.22, ll1=186, ll2=180, rl1=174, rl2=180, ll1s=0.85, rl1s=0.85,
                  ll2s=0.45, rl2s=0.45, ldb=0, rdb=0), 0.45, 2.0,
             'Seen from above: arms up over your chest', 'Open wide until you feel a chest stretch'),
            (dict(x=380, y=290, torso=0, la1=-98, la2=-82, la1s=1.0, la2s=0.95, ra1=98, ra2=82,
                  ra1s=1.0, ra2s=0.95, ll1=186, ll2=180, rl1=174, rl2=180, ll1s=0.85, rl1s=0.85,
                  ll2s=0.45, rl2s=0.45, ldb=0, rdb=0), 0.45, 1.6,
             'Stretch, elbows slightly bent', 'Hug the arms back together'),
        ],
        hl=['chest', 'delts'], weights={'l': 1, 'r': 1}, props=[mat_top(352, 262, 560, 318, (150, 156, 166))],
        shadow=None, cam=(410, 290, 1.55)),

    'side-plank': lambda: dict(
        kind='front',
        keys=[
            (dict(x=420, y=440, torso=-38, ra1=96, ra2=90, ra2s=0.2, la1=-40, la2=-30,
                  ll1=172, ll2=172, rl1=170, rl2=170), 0.5, 1.6,
             'On your forearm, hips down', 'Lift your hips'),
            (dict(x=412, y=408, torso=-24, ra1=94, ra2=90, ra2s=0.2, la1=-92, la2=-92,
                  ll1=160, ll2=160, rl1=158, rl2=158), 2.2, 1.8,
             'Body straight from head to feet: hold', 'Lower slowly'),
        ],
        hl=['obliques', 'delts'], weights={}, props=[], shadow=None,
        cam=(440, 360, 1.6)),
}


def render(name, spec, t):
    cv = Canvas(spec.get('cam', (W / 2, H / 2, 1.0)))
    cv.floor(top=spec['kind'] == 'top')
    pose, cap = sample(spec['keys'], t)
    if spec.get('shadow'):
        cv.shadow(*spec['shadow'])
    for prop in spec.get('props', []):
        prop(cv)
    if spec['kind'] == 'side':
        side_figure(cv, pose, spec['hl'], spec.get('weights'))
    elif spec['kind'] == 'front':
        front_figure(cv, pose, spec['hl'], spec.get('weights'))
    else:
        front_figure(cv, pose, spec['hl'], spec.get('weights'), top=True)
    cv.caption(cap)
    return cv.frame()


def duration(spec):
    c = cycle_len(spec['keys'])
    reps = max(1, round(8.0 / c))
    d = c * reps
    while d > 10.0 and reps > 1:
        reps -= 1
        d = c * reps
    return d


def encode(name, spec):
    os.makedirs(OUT, exist_ok=True)
    d = duration(spec)
    n = int(round(d * FPS))
    path = os.path.join(OUT, f'anim-{name}.mp4')
    proc = subprocess.Popen(
        ['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', str(FPS),
         '-i', '-', '-c:v', 'libx264', '-preset', 'slow', '-crf', '24', '-pix_fmt', 'yuv420p',
         '-movflags', '+faststart', path], stdin=subprocess.PIPE)
    for i in range(n):
        proc.stdin.write(render(name, spec, i / FPS).tobytes())
    proc.stdin.close()
    proc.wait()
    print(f'{path}  {d:.1f}s  {os.path.getsize(path) // 1024} KB')


def preview(names, out):
    tiles = []
    for name in names:
        spec = EXERCISES[name]()
        times, acc = [], 0.0
        for k in spec['keys']:
            times.append(acc + k[1] / 2)
            acc += k[1] + k[2]
            times.append(acc - k[2] / 2)
        row = [render(name, spec, t).resize((320, 180), Image.LANCZOS) for t in times[:4]]
        tiles.append(row)
    sheet = Image.new('RGB', (320 * 4, 180 * len(tiles)), (255, 255, 255))
    for r, row in enumerate(tiles):
        for c, im in enumerate(row):
            sheet.paste(im, (c * 320, r * 180))
    sheet.save(out)
    print(out)


if __name__ == '__main__':
    args = [a for a in sys.argv[1:] if not a.startswith('--')]
    names = args or list(EXERCISES)
    if '--preview' in sys.argv:
        preview(names, os.environ.get('PREVIEW_OUT', '/tmp/exercise-preview.png'))
    else:
        for nm in names:
            encode(nm, EXERCISES[nm]())
