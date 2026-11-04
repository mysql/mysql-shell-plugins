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

import { cleanup, fireEvent, render } from "@testing-library/preact";
import { afterEach, describe, expect, it, vi } from "vitest";

import { LogBox } from "../../../../app-logic/MigrationSubApp/LogBox.js";
import { requisitions } from "../../../../supplement/Requisitions.js";

describe("Migration LogBox", () => {
    afterEach(() => {
        cleanup();
        vi.useRealTimers();
        vi.restoreAllMocks();
    });

    it.each(["ERROR", "WARNING", "NOTE"])("renders %s messages as literal text", (level) => {
        const messages = [
            "Skipping user '<b>alice</b>'",
            '<img src="invalid:" onerror="void 0">',
            '<svg onload="void 0"></svg>',
            "&lt;b&gt;alice&lt;/b&gt; &amp;",
            "A & B < C > D",
            "",
        ];
        const lines = messages.flatMap((message) => {
            return [`${level}: ${message}`, ` \t${level}: ${message}  `];
        });
        const { container, getByRole, unmount } = render(
            <LogBox title="Task Output" height={400} collapsedText={`${lines.length} lines`}>
                {lines.join("\n")}
            </LogBox>,
        );

        expect(container.querySelector(".log-box")?.textContent).toBe(`${lines.length} lines`);
        fireEvent.click(getByRole("button", { name: "Task Output" }));

        const entries = container.querySelectorAll(".log-entry");
        expect(entries).toHaveLength(lines.length);
        entries.forEach((entry, index) => {
            expect(entry.textContent).toBe(lines[index]);
            expect(entry.querySelector("b, img, svg")).toBeNull();
            expect(entry.querySelector(`.log-${level.toLowerCase()}`)?.textContent).toBe(level);
            expect(entry.querySelectorAll("*")).toHaveLength(1);
        });

        fireEvent.click(getByRole("button", { name: "Task Output" }));
        expect(container.querySelector(".log-box")?.textContent).toBe(`${lines.length} lines`);
        unmount();
    });

    it("preserves ordinary lines and blank lines without severity highlighting", () => {
        const lines = ["Starting <b>dump</b> &amp;", "", "  Plain text mentioning ERROR  "];
        const { container, getByRole, unmount } = render(
            <LogBox title="Task Output" height={400} collapsedText="3 lines">
                {lines.join("\n")}
            </LogBox>,
        );
        fireEvent.click(getByRole("button", { name: "Task Output" }));

        const entries = container.querySelectorAll(".log-entry");
        expect(entries).toHaveLength(lines.length);
        entries.forEach((entry, index) => {
            expect(entry.textContent).toBe(lines[index]);
            expect(entry.children).toHaveLength(0);
        });
        unmount();
    });

    it("copies the literal message including markup and entities", () => {
        vi.useFakeTimers();
        const clipboardSpy = vi.spyOn(requisitions, "writeToClipboard").mockImplementation(() => { /**/ });
        const message = "ERROR: Skipping user '<b>alice</b>' &amp;";
        const { getByRole, unmount } = render(
            <LogBox title="Task Output" height={400} collapsedText="1 line">
                {message}
            </LogBox>,
        );
        fireEvent.click(getByRole("button", { name: "Task Output" }));
        fireEvent.click(getByRole("button", { name: "Copy log content to clipboard" }));

        expect(clipboardSpy).toHaveBeenCalledWith(message);
        vi.clearAllTimers();
        unmount();
    });
});
