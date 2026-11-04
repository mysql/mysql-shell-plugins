/*
 * Copyright (c) 2026, Oracle and/or its affiliates.
 *
 * This program is free software; you can redistribute it and/or modify
 * it under the terms of the GNU General Public License, version 2.0,
 * as published by the Free Software Foundation.
 *
 * This program is designed to work with certain software (including
 * but not limited to OpenSSL) that is licensed under separate terms, as
 * designated in a particular file or component or in included license
 * documentation.  The authors of MySQL hereby grant you an additional
 * permission to link the program and your derivative works with the
 * separately licensed software that they have either included with
 * the program or referenced in the documentation.
 *
 * This program is distributed in the hope that it will be useful,  but
 * WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See
 * the GNU General Public License, version 2.0, for more details.
 *
 * You should have received a copy of the GNU General Public License
 * along with this program; if not, write to the Free Software Foundation, Inc.,
 * 51 Franklin St, Fifth Floor, Boston, MA 02110-1301 USA
 */

const svgNamespace = "http://www.w3.org/2000/svg";
const maxSvgLength = 16 * 1024 * 1024;
const maxSvgElements = 100000;
const svgColor = /^(?:#(?:[\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})|white|black|transparent|none|currentColor)$/i;

const svgSanitizerConfig = {
    elements: ["svg", "g", "rect", "path", "polygon", "line", "circle", "text", "tspan"].map((name) => {
        return { name, namespace: svgNamespace };
    }),
    attributes: [
        "class", "x", "y", "width", "height", "rx", "cx", "cy", "r", "d", "points", "x1", "x2", "y1", "y2",
        "dx", "dy", "viewBox", "preserveAspectRatio", "transform", "fill", "stroke", "stroke-width",
        "stroke-linecap", "stroke-linejoin", "stroke-dasharray", "opacity", "font-size", "font-family",
        "alignment-baseline", "text-anchor",
        "data-access_type", "data-estimated_total_cost", "data-estimated_first_row_cost", "data-estimated_rows",
        "data-actual_first_row_ms", "data-actual_last_row_ms", "data-actual_loops", "data-actual_rows", "data-heading",
        "data-operation", "data-table_name", "data-schema_name", "data-alias", "data-secondary_engine",
        "data-index",
        "data-index_name", "data-used_columns", "data-lookup_condition", "data-pushed_index_condition",
        "data-cacheable",
        "data-index_access_type", "data-covering", "data-join_type", "data-join_algorithm", "data-semijoin_strategy",
        "data-hash_condition", "data-condition", "data-sort_fields", "data-functions",
        "data-limit_offset", "data-limit",
        "data-zero_rows_cause", "data-tables",
    ],
    dataAttributes: false,
    comments: false,
};

// The supported Electron runtime implements setHTML; TypeScript's DOM declarations do not yet include it.
interface ISvgContainer extends HTMLDivElement {
    setHTML: (input: string, options: { sanitizer: typeof svgSanitizerConfig }) => void;
}

/**
 * Parses an explain SVG with the native sanitizer, retaining geometry and displayed plan annotations.
 *
 * @param source The self-contained SVG returned by the renderer.
 * @param darkMode The theme recorded with the result, if available.
 * @returns The detached sanitized SVG, or undefined for invalid input.
 */
export const createVisualExplainSvg = (source: string, darkMode?: boolean): SVGSVGElement | undefined => {
    if (source.length > maxSvgLength) {
        return undefined;
    }

    const container = document.createElement("div") as ISvgContainer;
    container.setHTML(source, { sanitizer: svgSanitizerConfig });
    const svg = container.firstElementChild;
    if (!(svg instanceof SVGSVGElement)) {
        return undefined;
    }

    const elements = [svg, ...svg.querySelectorAll("*")];
    if (elements.length > maxSvgElements) {
        return undefined;
    }

    for (const element of elements) {
        // Only the renderer's classes and literal colors are needed; resource references have no role here.
        for (const name of Array.from(element.classList)) {
            if (!name.startsWith("ve-")) {
                element.classList.remove(name);
            }
        }
        for (const name of ["fill", "stroke"]) {
            const value = element.getAttribute(name);
            if (value !== null && !svgColor.test(value)) {
                element.removeAttribute(name);
            }
        }
    }

    svg.id = "mysqlVisualExplain";
    svg.classList.add("ve-root");
    if (darkMode !== undefined) {
        svg.classList.toggle("ve-dark", darkMode);
    }

    return svg;
};
