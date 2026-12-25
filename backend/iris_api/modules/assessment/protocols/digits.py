"""Stroke-based digit shapes in a unit box (x right, y down) for plate rendering.

Each digit is a list of polylines. A point belongs to the digit when it lies within
HALF_WIDTH of any polyline segment. Rounded strokes read well when built from dots.
"""

from __future__ import annotations

import math
from functools import cache

HALF_WIDTH = 0.105

Point = tuple[float, float]


def _arc(
    cx: float, cy: float, rx: float, ry: float, a0: float, a1: float, n: int = 18
) -> list[Point]:
    points: list[Point] = []
    for i in range(n + 1):
        angle = math.radians(a0 + (a1 - a0) * i / n)
        points.append((cx + rx * math.cos(angle), cy + ry * math.sin(angle)))
    return points


@cache
def digit_strokes(digit: str) -> tuple[tuple[Point, ...], ...]:
    shapes: dict[str, list[list[Point]]] = {
        "0": [_arc(0.5, 0.5, 0.27, 0.4, 0, 360, 36)],
        "1": [[(0.3, 0.3), (0.52, 0.1), (0.52, 0.9)], [(0.3, 0.9), (0.74, 0.9)]],
        "2": [_arc(0.5, 0.32, 0.27, 0.23, 195, 372, 20) + [(0.24, 0.88), (0.8, 0.88)]],
        "3": [_arc(0.5, 0.3, 0.26, 0.21, 205, 450, 20), _arc(0.5, 0.69, 0.28, 0.22, 270, 515, 22)],
        "4": [[(0.64, 0.9), (0.64, 0.1), (0.2, 0.64), (0.86, 0.64)]],
        "5": [
            [(0.76, 0.1), (0.3, 0.1), (0.26, 0.48), (0.46, 0.43)]
            + _arc(0.48, 0.67, 0.28, 0.24, 270, 470, 20)
        ],
        "6": [_arc(0.5, 0.66, 0.27, 0.24, 0, 360, 30), [(0.7, 0.12), (0.4, 0.5), (0.28, 0.66)]],
        "7": [[(0.2, 0.1), (0.8, 0.1), (0.42, 0.9)]],
        "8": [_arc(0.5, 0.3, 0.23, 0.2, 0, 360, 28), _arc(0.5, 0.69, 0.27, 0.22, 0, 360, 30)],
        "9": [_arc(0.5, 0.33, 0.27, 0.24, 0, 360, 30), [(0.74, 0.4), (0.6, 0.6), (0.34, 0.9)]],
    }
    return tuple(tuple(stroke) for stroke in shapes[digit])


def _segment_distance(px: float, py: float, a: Point, b: Point) -> float:
    ax, ay = a
    bx, by = b
    dx, dy = bx - ax, by - ay
    length_sq = dx * dx + dy * dy
    if length_sq == 0:
        return math.hypot(px - ax, py - ay)
    t = max(0.0, min(1.0, ((px - ax) * dx + (py - ay) * dy) / length_sq))
    return math.hypot(px - (ax + t * dx), py - (ay + t * dy))


def point_in_digit(digit: str, x: float, y: float) -> bool:
    if x < -0.2 or x > 1.2 or y < -0.2 or y > 1.2:
        return False
    for stroke in digit_strokes(digit):
        for a, b in zip(stroke, stroke[1:], strict=False):
            if _segment_distance(x, y, a, b) <= HALF_WIDTH:
                return True
    return False
