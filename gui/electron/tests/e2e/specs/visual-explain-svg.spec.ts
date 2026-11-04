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

import { test as base, expect, type Page } from "@playwright/test";
import { _electron as electron, type ElectronApplication } from "playwright";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";

const rendererUrl = process.env.ELECTRON_E2E_RENDERER_URL ??
    `http://${process.env.ELECTRON_E2E_VITE_HOST ?? "127.0.0.1"}:${process.env.ELECTRON_E2E_VITE_PORT ?? "5174"}/`;
const fixtureModule = "/src/tests/unit-tests/components/ResultView/visual-explain-fixture.tsx";
const resultPath = resolve(__dirname, "../../../../../util_plugin/tests/explain/result");

type FixtureModule = typeof import("../../../../frontend/src/tests/unit-tests/components/ResultView/visual-explain-fixture.js");

const test = base.extend<{ electronApp: ElectronApplication; page: Page }>({
    electronApp: async ({}, use, testInfo) => {
        const mainPath = testInfo.outputPath("svg-test.cjs");
        await mkdir(testInfo.outputDir, { recursive: true });
        await writeFile(mainPath, `
            const { app, BrowserWindow } = require("electron");
            app.setPath("userData", process.argv[2]);
            app.whenReady().then(() => {
                const win = new BrowserWindow({ show: false, webPreferences: { sandbox: true } });
                win.loadURL("about:blank");
            });
        `);
        const env = Object.fromEntries(Object.entries(process.env).filter(([key, value]) => {
            return key !== "ELECTRON_RUN_AS_NODE" && value !== undefined;
        })) as Record<string, string>;
        const app = await electron.launch({ args: [mainPath, testInfo.outputPath("user-data")], env });
        try {
            await use(app);
        } finally {
            await app.close();
        }
    },
    page: async ({ electronApp }, use) => {
        const page = await electronApp.firstWindow();
        await page.route(rendererUrl, async (route) => {
            await route.fulfill({
                contentType: "text/html",
                body: "<!doctype html><html><head></head><body></body></html>",
            });
        });
        await page.goto(rendererUrl);
        await use(page);
    },
});

test.skip(Boolean(process.env.ELECTRON_E2E_PACKAGED_APP), "Requires Vite to load the frontend test fixture.");

test("retains SVG geometry and annotations while removing active content and resource references", async ({ page }) => {
    const resourceRequests: string[] = [];
    await page.route("https://example.invalid/**", (route) => route.abort());
    page.on("request", (request) => {
        if (request.url().startsWith("https://example.invalid/")) {
            resourceRequests.push(request.url());
        }
    });
    const result = await page.evaluate(async (modulePath) => {
        const { createVisualExplainSvg } = await import(modulePath) as FixtureModule;
        const testWindow = window as typeof window & { injected?: boolean };
        testWindow.injected = false;
        const svg = createVisualExplainSvg(`<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600"
            id="untrusted" onload="window.injected=true">
            <style>body { display: none; }</style><script>window.injected=true</script>
            <foreignObject><div xmlns="http://www.w3.org/1999/xhtml">unsafe</div></foreignObject>
            <image href="https://example.invalid/image"/><use href="#icon"/>
            <g class="ve-filter msg ve-future_operation filter" transform="translate(4 2)" opacity="40%"
                data-estimated_total_cost="1"
                data-operation="Filter &lt;unsafe&gt;" data-tooltip="expand" data-tooltip-lang="json" data-unexpected="x">
                <rect class="ve-box_body" x="1" y="2" width="10" height="15" rx="2" stroke="white"
                    stroke-width="1" fill="url(https://example.invalid/paint)" style="fill:red" onclick="alert(1)"/>
                <path d="M 1 2 L 3 4" fill="transparent"/><polygon points="1 2 3 4 5 6"/>
                <line x1="1" y1="2" x2="3" y2="4"/><circle cx="1" cy="2" r="3"/>
                <text class="ve-text" x="1" y="2"><tspan x="0" dy="12">&lt;img onerror=alert(1)&gt;</tspan></text>
                <animate attributeName="href" values="javascript:alert(1)"/>
            </g>
            <defs><symbol id="sorticon">
                <script>window.injected=true</script><image href="https://example.invalid/legacy-icon"/>
            </symbol></defs>
            <use href="#sorticon" onclick="window.injected=true" onload="window.injected=true"
                style="fill:url(https://example.invalid/paint)" fill="url(https://example.invalid/paint)">
                <animate attributeName="href" values="javascript:window.injected=true"/>
            </use>
            <use href="https://example.invalid/#sorticon"/>
            </svg>`, true)!;
        document.body.append(svg);
        for (const element of [svg, ...svg.querySelectorAll("*")]) {
            element.dispatchEvent(new Event("load"));
            element.dispatchEvent(new MouseEvent("click"));
        }
        await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
        const group = svg.querySelector("g")!;
        const rect = svg.querySelector("rect")!;
        const colors = [
            "#abc", "#abcd", "#abcdef", "#abcdef12", "white", "currentColor", "none",
            "", "#ab", "#abcde", "#abcdef1", "red", "var(--color)",
        ].map((color) => {
            const sample = createVisualExplainSvg(`<svg><rect fill="${color}" stroke="${color}"/></svg>`)!;
            const shape = sample.querySelector("rect")!;

            return [shape.getAttribute("fill"), shape.getAttribute("stroke")];
        });

        return {
            colors,
            unsafe: svg.querySelectorAll(
                "script,style,foreignObject,image,use,symbol,defs,animate,[onload],[onclick],[style],[href]",
            ).length,
            executed: testWindow.injected,
            referencedIconLines: svg.querySelectorAll(".ve-explain_icon line").length,
            id: svg.id,
            dark: svg.classList.contains("ve-dark"),
            className: group.getAttribute("class"),
            transform: group.getAttribute("transform"),
            opacity: group.getAttribute("opacity"),
            cost: group.getAttribute("data-estimated_total_cost"),
            operation: group.getAttribute("data-operation"),
            tooltip: group.getAttribute("data-tooltip"),
            tooltipLang: group.getAttribute("data-tooltip-lang"),
            unexpected: group.getAttribute("data-unexpected"),
            fill: rect.getAttribute("fill"),
            stroke: rect.getAttribute("stroke"),
            geometry: [...svg.querySelectorAll("rect,path,polygon,line,circle,text,tspan")].map((el) => el.localName),
            text: svg.querySelector("tspan")!.textContent,
        };
    }, fixtureModule);

    expect(result).toEqual({
        colors: [
            ["#abc", "#abc"], ["#abcd", "#abcd"], ["#abcdef", "#abcdef"], ["#abcdef12", "#abcdef12"],
            ["white", "white"], ["currentColor", "currentColor"], ["none", "none"],
            ...Array.from({ length: 6 }, () => [null, null]),
        ],
        unsafe: 0, executed: false, referencedIconLines: 0,
        id: "mysqlVisualExplain", dark: true, className: "ve-filter ve-future_operation",
        transform: "translate(4 2)",
        opacity: "40%", cost: "1", operation: "Filter <unsafe>", tooltip: null, tooltipLang: null,
        unexpected: null, fill: null, stroke: "white",
        geometry: ["rect", "path", "polygon", "line", "circle", "text", "tspan"],
        text: "<img onerror=alert(1)>",
    });
    expect(resourceRequests).toEqual([]);
});

test("rejects incomplete, non-SVG, and oversized inputs", async ({ page }) => {
    const results = await page.evaluate(async (modulePath) => {
        const { createVisualExplainSvg } = await import(modulePath) as FixtureModule;

        return [
            "<svg", '<html xmlns="http://www.w3.org/1999/xhtml"/>',
            '<svg xmlns="http://www.w3.org/2000/svg">' + " ".repeat(16 * 1024 * 1024) + "</svg>",
            '<svg xmlns="http://www.w3.org/2000/svg">' + "<g/>".repeat(100000) + "</svg>",
        ].map((source) => createVisualExplainSvg(source) === undefined);
    }, fixtureModule);
    expect(results).toEqual([true, true, true, true]);
});

test("keeps rendering, tooltips, theme changes, zoom, and the self-contained heatmap", async ({ page }) => {
    const source = await readFile(resolve(resultPath, "select_city_order.svg"), "utf8");
    await page.evaluate(async ({ modulePath, source }) => {
        const { showVisualExplain } = await import(modulePath) as FixtureModule;
        showVisualExplain({ mimeType: "image/svg+xml", data: source, visualExplainOptions: { darkMode: false } });
    }, { modulePath: fixtureModule, source });

    const svg = page.locator(".imageResultViewSvg > svg");
    await expect(svg).toBeVisible();
    await expect(svg.locator("style,use,symbol")).toHaveCount(0);
    await expect(svg.locator(".ve-explain_icon")).not.toHaveCount(0);
    await expect(svg.locator(".ve-explain_icon line").first()).toHaveCSS("stroke", "rgb(255, 255, 255)");
    await expect(page.getByRole("img", { name: "Visual explain plan", exact: true })).toBeVisible();
    await expect(svg).toHaveCSS("background-color", "rgb(255, 255, 255)");
    await expect(svg.locator(".ve-box_body").first()).toHaveCSS("fill", "rgb(255, 255, 255)");
    await expect(svg.locator(".ve-title").first()).toHaveCSS("fill", "rgb(255, 255, 255)");
    const annotation = svg.locator("[data-estimated_total_cost]").first();
    await expect(annotation).toHaveAttribute("data-tooltip", /Total Cost Estimate|Estimated Total Cost/);
    await expect(annotation.locator("rect").first()).toHaveAttribute("data-tooltip", "inherit");

    await expect(page.locator(".imageResultViewMinimapImage")).toBeVisible();
    const heatmap = await page.locator(".imageResultViewMinimapImage").evaluate((img: HTMLImageElement) => {
        const text = decodeURIComponent(img.src.slice(img.src.indexOf(",") + 1));
        const root = new DOMParser().parseFromString(text, "image/svg+xml");

        return {
            stylesheet: root.querySelector("style")?.textContent?.includes("svg.ve-root"),
            iconStroke: root.querySelector(".ve-explain_icon line")?.getAttribute("stroke"),
            nodeFill: root.querySelector("[data-estimated_total_cost] rect")?.getAttribute("fill"),
        };
    });
    expect(heatmap.stylesheet).toBe(true);
    expect(heatmap.iconStroke).toBe("white");
    expect(heatmap.nodeFill).toMatch(/^#[0-9a-f]{6}$/);

    const viewport = page.locator(".imageResultView");
    const bounds = await viewport.boundingBox();
    expect(bounds).not.toBeNull();
    await page.mouse.move(bounds!.x + 450, bounds!.y + 20);
    await page.mouse.down();
    await page.mouse.move(bounds!.x + 250, bounds!.y + 20, { steps: 5 });
    await page.mouse.up();
    await expect.poll(() => viewport.evaluate((element) => element.scrollLeft)).toBeGreaterThan(0);

    await svg.evaluate((element) => { element.setAttribute("data-preserved", "yes"); });
    await page.evaluate(async ({ modulePath, source }) => {
        const { showVisualExplain } = await import(modulePath) as FixtureModule;
        showVisualExplain({ mimeType: "image/svg+xml", data: source, visualExplainOptions: { darkMode: false } }, 2);
    }, { modulePath: fixtureModule, source });
    await expect(svg).toHaveAttribute("data-preserved", "yes");
    await expect(page.locator(".imageResultViewSvg")).toHaveCSS("zoom", "2");

    await page.evaluate(async ({ modulePath, source }) => {
        const { showVisualExplain } = await import(modulePath) as FixtureModule;
        showVisualExplain({ mimeType: "image/svg+xml", data: source, visualExplainOptions: { darkMode: true } });
    }, { modulePath: fixtureModule, source });
    await expect(svg).toHaveClass(/ve-dark/);
    await expect(svg).toHaveCSS("background-color", "rgb(15, 23, 42)");
    await expect(svg.locator(".ve-box_body").first()).toHaveCSS("fill", "rgb(23, 32, 51)");
    await expect(svg.locator(".ve-title").first()).toHaveCSS("fill", "rgb(248, 250, 252)");

    await page.evaluate(async ({ modulePath, source }) => {
        const { showVisualExplain } = await import(modulePath) as FixtureModule;
        showVisualExplain({ mimeType: "image/svg+xml", data: source.replaceAll("sakila.city", "sakila.replacement") });
    }, { modulePath: fixtureModule, source });
    await expect(svg).not.toHaveAttribute("data-preserved", "yes");
    await expect(svg).toContainText("replacement");

    await page.evaluate(async (modulePath) => {
        const { showVisualExplain } = await import(modulePath) as FixtureModule;
        showVisualExplain({ mimeType: "image/png", data: "data:image/png;base64," });
    }, fixtureModule);
    await expect(svg).toHaveCount(0);
    await expect(page.locator("img.imageResultViewImage")).toHaveCount(1);

    await page.evaluate(async ({ modulePath, source }) => {
        const { showVisualExplain } = await import(modulePath) as FixtureModule;
        showVisualExplain({ mimeType: "image/svg+xml", data: source });
    }, { modulePath: fixtureModule, source });
    await expect(svg).toBeVisible();
    await expect(svg.locator(".ve-explain_icon")).not.toHaveCount(0);
});


test("retains all six renderer icons through native sanitization", async ({ page }) => {
    const names = [
        "select_city_filter.svg", "select_city_order.svg", "select_city_limit.svg",
        "sales_by_film_category.svg", "mtr_hypergraph_13.svg", "mtr_json_all_29.svg",
    ];
    const sources = await Promise.all(names.map((name) => readFile(resolve(resultPath, name), "utf8")));
    const comparisons = await page.evaluate(async ({ modulePath, sources }) => {
        const { createVisualExplainSvg } = await import(modulePath) as FixtureModule;
        const icons = (root: Element) => Array.from(root.querySelectorAll(".ve-explain_icon")).map((icon) => {
            return {
                opacity: icon.getAttribute("opacity"),
                transform: icon.getAttribute("transform"),
                shapes: Array.from(icon.children).map((shape) => {
                    return {
                        name: shape.localName,
                        attributes: Object.fromEntries(Array.from(shape.attributes, ({ name, value }) => {
                            return [name, Number.isFinite(Number(value)) ? Number(value) : value];
                        })),
                    };
                }),
            };
        });

        return sources.map((source) => {
            const original = new DOMParser().parseFromString(source, "image/svg+xml");
            const sanitized = createVisualExplainSvg(source)!;

            return { before: icons(original.documentElement), after: icons(sanitized) };
        });
    }, { modulePath: fixtureModule, sources });
    for (const comparison of comparisons) {
        expect(comparison.before.length).toBeGreaterThan(0);
        expect(comparison.after).toEqual(comparison.before);
    }
});
