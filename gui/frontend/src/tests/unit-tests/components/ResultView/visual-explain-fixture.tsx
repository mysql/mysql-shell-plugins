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

import { render } from "preact";

import { ImageResultView } from "../../../../components/ResultView/ImageResultView.js";
import type { IImageResultData, IResultSet } from "../../../../script-execution/index.js";

export { createVisualExplainSvg } from "../../../../components/ResultView/VisualExplainSvg.js";

/**
 * Mounts the real result view for native Electron SVG tests without a database connection.
 *
 * @param image The result to display.
 * @param zoom The requested image scale.
 */
export const showVisualExplain = (image: IImageResultData, zoom = 1): void => {
    let host = document.getElementById("visual-explain-test");
    if (!host) {
        host = document.createElement("div");
        host.id = "visual-explain-test";
        host.className = "msg resultHost";
        host.style.cssText = "display: flex; width: 600px; height: 300px; overflow: hidden;";
        document.body.append(host);
    }

    const resultSet: IResultSet = {
        type: "resultSet",
        resultId: "visual-explain-test",
        fullTableName: "",
        sql: "select 1",
        updatable: false,
        columns: [],
        image,
        data: { rows: [], currentPage: 0 },
    };
    render(<ImageResultView resultSet={resultSet} zoom={zoom} />, host);
};
