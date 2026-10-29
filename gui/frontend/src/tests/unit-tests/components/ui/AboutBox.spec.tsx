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
 * This program is distributed in the hope that it will be useful, but
 * WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See
 * the GNU General Public License, version 2.0, for more details.
 *
 * You should have received a copy of the GNU General Public License
 * along with this program; if not, write to the Free Software Foundation, Inc.,
 * 51 Franklin St, Fifth Floor, Boston, MA 02110-1301 USA
 */

import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/preact";
import { createRef } from "preact";
import { afterEach, describe, expect, it, vi } from "vitest";

import { MessageScheduler } from "../../../../communication/MessageScheduler.js";
import { AboutBox } from "../../../../components/ui/AboutBox/AboutBox.js";
import { requisitions } from "../../../../supplement/Requisitions.js";

describe("AboutBox version information", () => {
    afterEach(() => {
        cleanup();
        vi.restoreAllMocks();
    });

    it.each([
        { update: "0", serverUpdate: "0", shellVersion: "26.10.0", clientVersion: "9.7.2" },
        { update: "1", serverUpdate: "0", shellVersion: "26.10.0.1", clientVersion: "9.7.2" },
        { update: "0", serverUpdate: "2", shellVersion: "26.10.0", clientVersion: "9.7.2.2" },
        { update: "1", serverUpdate: "3", shellVersion: "26.10.0.1", clientVersion: "9.7.2.3" },
    ])("displays and copies Shell $shellVersion and libmysqlclient $clientVersion", async ({
        update, serverUpdate, shellVersion, clientVersion,
    }) => {
        vi.spyOn(MessageScheduler.get, "sendRequest").mockResolvedValue({
            result: {
                architecture: "x86_64",
                major: "26",
                minor: "10",
                patch: "0",
                update,
                platform: "Linux",
                serverDistribution: "MySQL Community Server (GPL)",
                serverMajor: "9",
                serverMinor: "7",
                serverPatch: "2",
                serverUpdate,
            },
        });
        const copy = vi.spyOn(requisitions, "writeToClipboard").mockImplementation(() => {
            return undefined;
        });
        const ref = createRef<AboutBox>();
        render(<AboutBox ref={ref} showLinks={false} />);
        ref.current?.show();

        await waitFor(() => {
            expect(screen.getByText("Powered by MySQL Shell:").nextElementSibling?.textContent).toBe(shellVersion);
            expect(screen.getByText("libmysqlclient:").nextElementSibling?.textContent).toBe(clientVersion);
        });

        fireEvent.click(screen.getByText("Copy"));

        expect(copy).toHaveBeenCalledTimes(1);
        const copiedLines = copy.mock.calls[0][0].split("\n");
        expect(copiedLines).toContain(`MySQL Shell Version: ${shellVersion}`);
        expect(copiedLines).toContain(`libmysqlclient: ${clientVersion}`);
    });
});
