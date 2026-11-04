# Copyright (c) 2025, 2026, Oracle and/or its affiliates.
#
# This program is free software; you can redistribute it and/or modify
# it under the terms of the GNU General Public License, version 2.0,
# as published by the Free Software Foundation.
#
# This program is designed to work with certain software (including
# but not limited to OpenSSL) that is licensed under separate terms,
# as designated in a particular file or component or in included license
# documentation.  The authors of MySQL hereby grant you an additional
# permission to link the program and your derivative works with the
# separately licensed software that they have either included with
# the program or referenced in the documentation.
#
# This program is distributed in the hope that it will be useful,  but
# WITHOUT ANY WARRANTY; without even the implied warranty of
# MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See
# the GNU General Public License, version 2.0, for more details.
#
# You should have received a copy of the GNU General Public License
# along with this program; if not, write to the Free Software Foundation, Inc.,
# 51 Franklin St, Fifth Floor, Boston, MA 02110-1301 USA

import svg
from enum import Enum
from html import escape as html_escape
from typing import List, Optional, Tuple


def escape_svg_text(value) -> str:
    if value is None:
        return ""
    return svg.escape(str(value))


def escape_svg_attribute(value) -> str:
    if value is None:
        return ""
    return html_escape(str(value), quote=True)


def escape_svg_data_attributes(data: dict | None) -> dict | None:
    if data is None:
        return None
    return {key: escape_svg_attribute(value) for key, value in data.items()}


class ArrowStyle(Enum):
    TRIANGLE_TIP = 1
    BLOCK = 2


def make_varrow(
    cx,
    y0,
    y1,
    width,
    style: ArrowStyle = ArrowStyle.BLOCK,
    invert: bool = False,
    **kwargs
):
    width //= 2
    width = max(0.5, width)
    awidth = max(width, 1.5)

    if invert:
        points = [
            cx,
            y0 + awidth * 1.5,
            cx + awidth,
            y0,
            cx + awidth,
            y1 - awidth * 1.5,
            cx,
            y1,
            cx - awidth,
            y1 - awidth * 1.5,
            cx - awidth,
            y0,
        ]
    else:
        points = [
            cx,
            y0 - awidth * 1.5,
            cx + awidth,
            y0,
            cx + awidth,
            y1 + awidth * 1.5,
            cx,
            y1,
            cx - awidth,
            y1 + awidth * 1.5,
            cx - awidth,
            y0,
        ]
    return svg.Polygon(points=points, **kwargs)


def make_harrow(x0, x1, cy, width, style: ArrowStyle = ArrowStyle.BLOCK, **kwargs):
    width //= 2
    width = max(0.5, width)
    awidth = max(width, 1.5)

    return svg.Polygon(
        points=[
            x1,
            cy,
            x1 - awidth * 2,
            cy + awidth,
            x0,
            cy + awidth,
            x0 + awidth * 2,
            cy,
            x0,
            cy - awidth,
            x1 - awidth * 2,
            cy - awidth,
        ],
        **kwargs,
    )


def make_bendy_arrow(x0, y0, x1, y1, width, invert: bool = False, **kwargs):
    width //= 2
    width = max(0.5, width)
    awidth = max(width, 1.5)
    if x0 < x1:
        if invert:
            points = [
                x0 + awidth,
                y0,
                x0 + awidth,
                y1 - awidth,
                x1 - awidth * 2,
                y1 - awidth,
                x1,
                y1,
                x1 - awidth * 2,
                y1 + awidth,
                x0 - awidth,
                y1 + awidth,
                x0 - awidth,
                y0,
                x0,
                y0 + awidth * 2,
            ]
        else:
            points = [
                x0 + awidth,
                y0,
                x0 + awidth,
                y1 + awidth,
                x1 - awidth * 2,
                y1 + awidth,
                x1,
                y1,
                x1 - awidth * 2,
                y1 - awidth,
                x0 - awidth,
                y1 - awidth,
                x0 - awidth,
                y0,
                x0,
                y0 - awidth * 2,
            ]
    else:
        if invert:
            points = [
                x0 + awidth,
                y0,
                x0 + awidth,
                y1 + awidth,
                x1 + awidth * 2,
                y1 + awidth,
                x1,
                y1,
                x1 + awidth * 2,
                y1 - awidth,
                x0 - awidth,
                y1 - awidth,
                x0 - awidth,
                y0,
                x0,
                y0 + awidth * 2,
            ]
        else:
            points = [
                x0 + awidth,
                y0,
                x0 + awidth,
                y1 - awidth,
                x1 + awidth * 2,
                y1 - awidth,
                x1,
                y1,
                x1 + awidth * 2,
                y1 + awidth,
                x0 - awidth,
                y1 + awidth,
                x0 - awidth,
                y0,
                x0,
                y0 - awidth * 2,
            ]
    return svg.Polygon(points=points, **kwargs)


def make_diamond(x, y, w, h, **kwargs):
    return svg.Polygon(
        points=[x, y + h / 2, x + w / 2, y, x + w, y + h / 2, x + w / 2, y + h],
        **kwargs,
    )


def make_icon(name: str, opacity: Optional[str] = None) -> svg.G:
    elements: list[svg.Element]
    if name == "filtericon":
        elements = [
            svg.Polygon(
                points=[
                    1,
                    2,
                    17,
                    2,
                    10.5,
                    7,
                    10.5,
                    15,
                    8.5,
                    16,
                    8.5,
                    8,
                    1,
                    2,
                ],
                stroke_width=1,
                stroke="white",
                fill="transparent",
            )
        ]
    elif name == "sorticon":
        elements = [
            svg.Line(
                x1=0,
                y1=i * 3.5,
                x2=i * 3,
                y2=i * 3.5,
                stroke_width=2,
                stroke="white",
            )
            for i in range(5)
        ]
    elif name == "limiticon":
        elements = [
            svg.Rect(
                x=2,
                y=2,
                width=12,
                height=15,
                stroke_width=1,
                stroke="white",
                fill="transparent",
            ),
            svg.Line(x1=15, y1=5, x2=18, y2=5, stroke_width=1, stroke="white"),
            svg.Line(x1=18, y1=5, x2=18, y2=15, stroke_width=1, stroke="white"),
            svg.Line(x1=15, y1=15, x2=18, y2=15, stroke_width=1, stroke="white"),
            svg.Line(x1=8, y1=2, x2=8, y2=17, stroke_width=1, stroke="white"),
        ]
        elements += [
            svg.Line(
                x1=2,
                y1=2 + i * 3,
                x2=14,
                y2=2 + i * 3,
                stroke="white",
                stroke_width=1,
            )
            for i in range(5)
        ]
    elif name == "aggregateicon":
        elements = [
            svg.Path(
                d=[
                    svg.M(15, 4),
                    svg.L(15, 2),
                    svg.L(3, 2),
                    svg.L(9, 9),
                    svg.L(3, 16),
                    svg.L(15, 16),
                    svg.L(15, 14),
                ],
                stroke_width=2,
                stroke="white",
                stroke_linecap="square",
                stroke_linejoin="miter",
                fill="transparent",
            ),
        ]
    elif name == "streamicon":
        elements = [
            svg.Polygon(
                points=[
                    0,
                    6,
                    5,
                    1,
                    10,
                    6,
                    10,
                    20,
                    6,
                    15,
                    0,
                    20,
                ],
                stroke="white",
                fill="white",
            )
        ]
    elif name == "windowicon":
        elements = [
            svg.Rect(
                x=3,
                y=1,
                width=11,
                height=15,
                stroke="white",
                fill="transparent",
            ),
            svg.Rect(
                x=0,
                y=6,
                width=16,
                height=5,
                stroke="white",
                fill="white",
            ),
        ]
    else:
        elements = []
    return svg.G(elements=elements, opacity=opacity, class_="ve-explain_icon")
