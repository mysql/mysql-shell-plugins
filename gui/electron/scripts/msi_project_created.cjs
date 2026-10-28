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

const { readFileSync, writeFileSync } = require("node:fs");
const { DOMParser, XMLSerializer } = require("@xmldom/xmldom");
const { parse } = require("semver");
const packageMetadata = require("../package.json");

const updateMsiProductVersion = (projectFile, version = packageMetadata.version) => {
    const fourPartVersion = /^(\d+\.\d+\.\d+)\.(\d+)$/.exec(version);
    const baseVersion = parse(fourPartVersion?.[1] ?? version);

    if (!baseVersion) {
        throw new Error(`Invalid release version for MSI: ${version}`);
    }

    const build = 100 * baseVersion.patch + Number(fourPartVersion?.[2] ?? 0);

    if (baseVersion.major > 255 || baseVersion.minor > 255 || !Number.isSafeInteger(build) || build > 65535) {
        throw new Error(`Release version exceeds MSI ProductVersion limits: ${version}`);
    }

    const document = new DOMParser({
        errorHandler: (_level, message) => {
            throw new Error(`Invalid MSI project: ${message}`);
        },
    }).parseFromString(readFileSync(projectFile, "utf8"), "application/xml");
    const products = document.getElementsByTagName("Product");

    if (products.length !== 1 || !products[0].hasAttribute("Version")) {
        throw new Error("MSI project must contain exactly one Product with a Version attribute");
    }

    products[0].setAttribute("Version", `${baseVersion.major}.${baseVersion.minor}.${build}`);
    writeFileSync(projectFile, new XMLSerializer().serializeToString(document));
};

module.exports = updateMsiProductVersion;
