"""Traces the path a pen takes to write the Spotily logo, for the login page's writing effect.

The logo is a picture, so this finds the centre line of its yellow strokes, then follows it
through hand-placed WAYPOINTS in the order the word would be written. Between two waypoints the
pen takes the shortest way along the centre line, so a waypoint is only needed where the way
could go wrong: tips of strokes the pen goes up and comes back down, and sides of loops.

Writes src/components/logoPenPath.js. Run from the repo root:
    pip install numpy scikit-image pillow
    python scripts/trace_logo_pen.py
"""
import heapq
import math

import numpy as np
from PIL import Image
from skimage.morphology import skeletonize

LOGO = 'src/images/spotilyLogoTransparent.png'
OUT = 'src/components/logoPenPath.js'

# In logo pixels (396 x 205). One list per stroke; the pen lifts between strokes.
WAYPOINTS = [
    [
        # S: from the curl at its top right, over the top, down the back, along the bottom,
        # around the lower loop and up into the p
        (56, 82), (57, 29), (5, 90), (62, 117), (60, 167), (42, 182), (40, 172), (92, 124),
        # p: up to the top of the stem, down to the bottom, back up into the bowl and its loop
        (114, 79), (106, 199), (147, 94), (139, 129), (132, 146), (144, 136),
        # o: in at the top, out to its tip, around the bowl and on to the t
        (167, 102), (185, 92), (182, 126), (191, 117), (214, 91),
        # t: up to the top and down to the bottom; i: up and back down
        (230, 23), (220, 141), (255, 76), (260, 114),
        # l: up the left of the loop, down the right, to the bottom
        (296, 27), (310, 3), (307, 28), (286, 87), (296, 125),
        # y: up to the first tip and back, over to the second tip, down to the loop and around it,
        # then out to the tail
        (330, 57), (330, 86), (360, 49), (362, 72), (362, 130), (357, 140), (355, 127),
        (364, 94), (389, 58),
    ],
    # the dot of the i, then the bar of the t
    [(254, 65), (257, 63)],
    [(190, 62), (273, 39)],
]

SMOOTH = 3  # points averaged to round off the pixel steps of the centre line
SPACING = 2.0  # logo pixels between points in the output


def centre_line():
    image = np.array(Image.open(LOGO)).astype(int)
    yellow = (image[..., 3] > 100) & (image[..., 1] > 120)
    return skeletonize(yellow)


def shortest_way(line, a, b):
    height, width = line.shape
    distance = {a: 0.0}
    previous = {}
    queue = [(0.0, a)]
    while queue:
        d, p = heapq.heappop(queue)
        if p == b:
            break
        if d > distance[p]:
            continue
        for dy in (-1, 0, 1):
            for dx in (-1, 0, 1):
                n = (p[0] + dy, p[1] + dx)
                if (dy or dx) and 0 <= n[0] < height and 0 <= n[1] < width and line[n]:
                    nd = d + (math.sqrt(2) if dx and dy else 1)
                    if nd < distance.get(n, math.inf):
                        distance[n] = nd
                        previous[n] = p
                        heapq.heappush(queue, (nd, n))
    way = [b]
    while way[-1] != a:
        way.append(previous[way[-1]])
    return way[::-1]


def smooth(points):
    half = SMOOTH // 2
    out = []
    for i in range(len(points)):
        window = points[max(0, i - half):i + half + 1]
        out.append((sum(p[0] for p in window) / len(window), sum(p[1] for p in window) / len(window)))
    # keep the ends where they are
    out[0], out[-1] = points[0], points[-1]
    return out


def resample(points):
    out = [points[0]]
    carried = 0.0
    for (x0, y0), (x1, y1) in zip(points, points[1:]):
        length = math.hypot(x1 - x0, y1 - y0)
        along = SPACING - carried
        while along <= length:
            t = along / length
            out.append((x0 + (x1 - x0) * t, y0 + (y1 - y0) * t))
            along += SPACING
        carried = length - (along - SPACING)
    if out[-1] != points[-1]:
        out.append(points[-1])
    return out


def stroke(line, waypoints):
    on_line = [(int(y), int(x)) for y, x in zip(*np.nonzero(line))]
    snap = lambda x, y: min(on_line, key=lambda p: (p[1] - x) ** 2 + (p[0] - y) ** 2)
    stops = [snap(x, y) for x, y in waypoints]
    pixels = [stops[0]]
    for a, b in zip(stops, stops[1:]):
        pixels += shortest_way(line, a, b)[1:]
    return resample(smooth([(float(x), float(y)) for y, x in pixels]))


def main():
    line = centre_line()
    strokes = [stroke(line, w) for w in WAYPOINTS]
    rows = ',\n'.join('    [' + ', '.join('%g, %g' % (round(x, 1), round(y, 1)) for x, y in s) + ']' for s in strokes)
    with open(OUT, 'w') as f:
        f.write('// The path a pen takes to write images/spotilyLogoTransparent.png, in its pixels: one list of\n'
                '// x, y pairs per stroke, lifting the pen between strokes.\n'
                '// Made by scripts/trace_logo_pen.py; change the waypoints there and run it again.\n'
                'export const LOGO_PEN_PATH = [\n' + rows + ',\n]\n')
    print('wrote', OUT, [len(s) for s in strokes], 'points')


if __name__ == '__main__':
    main()
