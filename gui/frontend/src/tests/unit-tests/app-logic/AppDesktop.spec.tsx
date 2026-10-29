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

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createRef } from "preact";
import { render } from "@testing-library/preact";

import { App } from "../../../app-logic/App.js";
import { requisitions } from "../../../supplement/Requisitions.js";
import { ShellInterface } from "../../../supplement/ShellInterface/ShellInterface.js";
import type { IBackendInformation } from "../../../supplement/ShellInterface/index.js";
import { webSession } from "../../../supplement/WebSession.js";

const backendInformation = (major = 26, minor = 10, patch = 0, update = 1): IBackendInformation => {
    return {
        architecture: "x64",
        major,
        minor,
        patch,
        update,
        platform: "test",
        serverDistribution: "test",
        serverMajor: 8,
        serverMinor: 4,
        serverPatch: 0,
        serverUpdate: 0,
    };
};

describe("Application desktop bootstrap", () => {
    const fullVersionCheck = Object.getOwnPropertyDescriptor(App, "requireFullShellVersion");

    beforeEach(() => {
        vi.stubGlobal("MSG_VERSION_NUMBER", "26.10.0.1");
    });

    afterEach(() => {
        Reflect.deleteProperty(window, "electronHost");
        Reflect.deleteProperty(window, "electronDesktopBackend");
        webSession.clearSessionData();
        vi.restoreAllMocks();
        vi.unstubAllGlobals();

        if (fullVersionCheck) {
            Object.defineProperty(App, "requireFullShellVersion", fullVersionCheck);
        } else {
            Reflect.deleteProperty(App, "requireFullShellVersion");
        }
    });

    it("shows the loading state instead of the multi-user login page in Electron desktop mode", () => {
        Object.defineProperty(window, "electronDesktopBackend", {
            configurable: true,
            value: {
                connect: vi.fn(),
                disconnect: vi.fn(),
                send: vi.fn(),
                onMessage: vi.fn(() => {
                    return () => {
                        return undefined;
                    };
                }),
                onClose: vi.fn(() => {
                    return () => {
                        return undefined;
                    };
                }),
                onError: vi.fn(() => {
                    return () => {
                        return undefined;
                    };
                }),
            },
        });

        const appRef = createRef<App>();
        const { container, unmount } = render(<App ref={appRef} />);

        expect(container.querySelector("#loginDialog")).toBeNull();
        expect(appRef.current?.state.loginInProgress).toBe(true);

        unmount();
    });

    it("does not fall back to the multi-user login page in Electron host mode", () => {
        Object.defineProperty(window, "electronHost", {
            configurable: true,
            value: {
                postMessage: vi.fn(),
            },
        });

        const appRef = createRef<App>();
        const { container, unmount } = render(<App ref={appRef} />);

        expect(container.querySelector("#loginDialog")).toBeNull();
        expect(appRef.current?.state.loginInProgress).toBe(true);

        unmount();
    });

    it("uses the bootstrapped desktop profile without a second authentication round-trip", async () => {
        Object.defineProperty(window, "electronDesktopBackend", {
            configurable: true,
            value: {
                connect: vi.fn(),
                disconnect: vi.fn(),
                send: vi.fn(),
                onMessage: vi.fn(() => {
                    return () => {
                        return undefined;
                    };
                }),
                onClose: vi.fn(() => {
                    return () => {
                        return undefined;
                    };
                }),
                onError: vi.fn(() => {
                    return () => {
                        return undefined;
                    };
                }),
            },
        });

        const appRef = createRef<App>();
        const { unmount } = render(<App ref={appRef} />);
        vi.spyOn(ShellInterface.core, "backendInformation", "get")
            .mockReturnValue(Promise.resolve(backendInformation()));

        await requisitions.execute("webSessionStarted", {
            requestState: {
                msg: "A new session has been created",
            },
            sessionUuid: "desktop-session",
            localUserMode: true,
            activeProfile: {
                id: 1,
                userId: 7,
                name: "Default",
                description: "",
                options: {},
            },
        });
        await Promise.resolve();

        expect(appRef.current?.state.loginInProgress).toBe(false);

        unmount();
    });

    it.each([
        {
            fullVersion: true, workbench: "26.10.0.1", shell: [26, 10, 0, 0], accepted: false,
            requiredVersion: "26.10.0.1",
        },
        { fullVersion: true, workbench: "26.10.0.1", shell: [26, 10, 0, 1], accepted: true },
        { fullVersion: true, workbench: "26.10.0.1", shell: [26, 10, 0, 2], accepted: true },
        {
            fullVersion: true, workbench: "26.10.0.2", shell: [26, 10, 0, 1], accepted: false,
            requiredVersion: "26.10.0.2",
        },
        {
            fullVersion: true, workbench: "26.10.1", shell: [26, 10, 0, 99], accepted: false,
            requiredVersion: "26.10.1",
        },
        {
            fullVersion: true, workbench: "26.10.1.0", shell: [26, 10, 0, 99], accepted: false,
            requiredVersion: "26.10.1",
        },
        { fullVersion: true, workbench: "26.10.0.1", shell: [26, 10, 1, 0], accepted: true },
        {
            fullVersion: true, workbench: "26.10.0.1", shell: [26, 9, 99, 99], accepted: false,
            requiredVersion: "26.10.0.1",
        },
        { fullVersion: true, workbench: "26.10.0.1", shell: [26, 11, 0, 0], accepted: true },
        {
            fullVersion: true, workbench: "26.10.0.1", shell: [25, 12, 99, 99], accepted: false,
            requiredVersion: "26.10.0.1",
        },
        { fullVersion: true, workbench: "26.10.0.1", shell: [27, 1, 0, 0], accepted: true },
        { fullVersion: true, workbench: "26.10.0", shell: [26, 10, 0, 0], accepted: true },
        { fullVersion: true, workbench: "26.10.0.0", shell: [26, 10, 0, 0], accepted: true },
        { fullVersion: false, workbench: "27.1.2", shell: [27, 1, 0, 0], accepted: true },
        { fullVersion: false, workbench: "27.1.0.2", shell: [27, 1, 0, 1], accepted: true },
        { fullVersion: false, workbench: "27.1.2.1", shell: [27, 1, 0, 0], accepted: true },
        {
            fullVersion: false, workbench: "27.1.2", shell: [26, 10, 99, 99], accepted: false,
            requiredVersion: "27.1.0",
        },
        {
            fullVersion: false, workbench: "27.1.2", shell: [27, 0, 99, 99], accepted: false,
            requiredVersion: "27.1.0",
        },
        { fullVersion: false, workbench: "27.1.2", shell: [27, 2, 0, 0], accepted: true },
        { fullVersion: false, workbench: "27.1.2", shell: [28, 1, 0, 0], accepted: true },
    ])("checks Shell $shell against Workbench $workbench (full version: $fullVersion)", async ({
        fullVersion, workbench, shell, accepted, requiredVersion,
    }) => {
        Reflect.set(App, "requireFullShellVersion", fullVersion);
        vi.stubGlobal("MSG_VERSION_NUMBER", workbench);
        Object.defineProperty(window, "electronDesktopBackend", {
            configurable: true,
            value: {
                connect: vi.fn(),
                disconnect: vi.fn(),
                send: vi.fn(),
                onMessage: vi.fn(() => {
                    return () => {
                        return undefined;
                    };
                }),
                onClose: vi.fn(() => {
                    return () => {
                        return undefined;
                    };
                }),
                onError: vi.fn(() => {
                    return () => {
                        return undefined;
                    };
                }),
            },
        });
        vi.spyOn(ShellInterface.core, "backendInformation", "get")
            .mockReturnValue(Promise.resolve(backendInformation(...shell)));

        const appRef = createRef<App>();
        const { unmount } = render(<App ref={appRef} />);
        const showErrorMessage = vi.spyOn(appRef.current!, "showErrorMessage");

        await requisitions.execute("webSessionStarted", {
            requestState: {
                msg: "A new session has been created",
            },
            sessionUuid: "desktop-session",
            localUserMode: true,
            activeProfile: {
                id: 1,
                userId: 7,
                name: "Default",
                description: "",
                options: {},
            },
        });
        await Promise.resolve();

        expect(appRef.current?.state.loginInProgress).toBe(!accepted);

        if (accepted) {
            expect(showErrorMessage).not.toHaveBeenCalled();
        } else {
            const shellVersion = shell.slice(0, shell[3] === 0 ? 3 : 4).join(".");
            expect(showErrorMessage).toHaveBeenCalledWith(
                `The connected shell has an unsupported version: ${shellVersion}. `
                    + `MySQL Workbench requires MySQL Shell ${requiredVersion} or newer.`, {},
            );
        }

        unmount();
    });

    it("applies the Workbench series requirement after normal authentication", async () => {
        vi.spyOn(ShellInterface.core, "backendInformation", "get")
            .mockResolvedValue(backendInformation(26, 9, 99, 99));
        const appRef = createRef<App>();
        const { unmount } = render(<App ref={appRef} />);
        const showErrorMessage = vi.spyOn(appRef.current!, "showErrorMessage");

        const accepted = await requisitions.execute("userAuthenticated", {
            id: 1, userId: 7, name: "Default", description: "", options: {},
        });

        expect(accepted).toBe(false);
        expect(appRef.current?.state.loginInProgress).toBe(true);
        expect(showErrorMessage).toHaveBeenCalledWith(
            "The connected shell has an unsupported version: 26.9.99.99. "
                + "MySQL Workbench requires MySQL Shell 26.10.0 or newer.", {},
        );

        unmount();
    });

    it("accepts an older patch in the Workbench series by default", async () => {
        vi.stubGlobal("MSG_VERSION_NUMBER", "27.1.2.1");
        vi.spyOn(ShellInterface.core, "backendInformation", "get")
            .mockResolvedValue(backendInformation(27, 1, 0, 0));
        const appRef = createRef<App>();
        const { unmount } = render(<App ref={appRef} />);
        const showErrorMessage = vi.spyOn(appRef.current!, "showErrorMessage");

        const accepted = await requisitions.execute("userAuthenticated", {
            id: 1, userId: 7, name: "Default", description: "", options: {},
        });

        expect(accepted).toBe(true);
        expect(appRef.current?.state.loginInProgress).toBe(false);
        expect(showErrorMessage).not.toHaveBeenCalled();

        unmount();
    });

    it("rejects authentication if the Workbench version is unavailable", async () => {
        vi.stubGlobal("MSG_VERSION_NUMBER", undefined);
        vi.spyOn(ShellInterface.core, "backendInformation", "get").mockResolvedValue(backendInformation());
        const appRef = createRef<App>();
        const { unmount } = render(<App ref={appRef} />);
        const showErrorMessage = vi.spyOn(appRef.current!, "showErrorMessage");

        const accepted = await requisitions.execute("userAuthenticated", {
            id: 1, userId: 7, name: "Default", description: "", options: {},
        });

        expect(accepted).toBe(false);
        expect(appRef.current?.state.loginInProgress).toBe(true);
        expect(showErrorMessage).toHaveBeenCalledWith("Could not determine the MySQL Workbench version.", {});

        unmount();
    });
});
