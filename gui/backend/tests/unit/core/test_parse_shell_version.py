# Copyright (c) 2021, 2026, Oracle and/or its affiliates.
#
# This program is free software; you can redistribute it and/or modify
# it under the terms of the GNU General Public License, version 2.0,
# as published by the Free Software Foundation.
#
# This program is designed to work with certain software (including
# but not limited to OpenSSL) that is licensed under separate terms, as
# designated in a particular file or component or in included license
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

from types import SimpleNamespace

import pytest
from gui_plugin.core import Info

test_version = [
    (
        "Ver 26.10.0.0 for Win64 on x86_64 - for MySQL 9.7.2.0 (MySQL Community Server (GPL))",
        {
            "major": "26",
            "minor": "10",
            "patch": "0",
            "update": "0",
            "platform": "Win64",
            "architecture": "x86_64",
            "server_major": "9",
            "server_minor": "7",
            "server_patch": "2",
            "server_update": "0",
            "server_distribution": "MySQL Community Server (GPL)",
        },
    ),
    (
        "Ver 26.10.0.1 for Linux on x86_64 - for MySQL 9.7.2.0-tr (MySQL Enterprise Server - Commercial)",
        {
            "major": "26",
            "minor": "10",
            "patch": "0",
            "update": "1",
            "platform": "Linux",
            "architecture": "x86_64",
            "server_major": "9",
            "server_minor": "7",
            "server_patch": "2",
            "server_update": "0",
            "server_distribution": "MySQL Enterprise Server - Commercial",
        },
    ),
    (
        "Ver 26.10.0.1-com for Linux on x86_64 - for MySQL 9.7.2.3 (Source distribution)",
        {
            "major": "26",
            "minor": "10",
            "patch": "0",
            "update": "1",
            "platform": "Linux",
            "architecture": "x86_64",
            "server_major": "9",
            "server_minor": "7",
            "server_patch": "2",
            "server_update": "3",
            "server_distribution": "Source distribution",
        },
    ),
    (
        "Ver 8.4.0-commercial for Linux on x86_64 - for MySQL 8.4.0 (MySQL Enterprise Server - Commercial)",
        {
            "major": "8",
            "minor": "4",
            "patch": "0",
            "update": "0",
            "platform": "Linux",
            "architecture": "x86_64",
            "server_major": "8",
            "server_minor": "4",
            "server_patch": "0",
            "server_update": "0",
            "server_distribution": "MySQL Enterprise Server - Commercial",
        },
    ),
]


@pytest.mark.parametrize("version, expected", test_version)
def test_parse_shell_version(version: str, expected: dict[str, str]) -> None:
    info = Info.parse_shell_version(version)

    assert info["major"] == expected["major"]
    assert info["minor"] == expected["minor"]
    assert info["patch"] == expected["patch"]
    assert info["update"] == expected["update"]
    assert info["platform"] == expected["platform"]
    assert info["architecture"] == expected["architecture"]
    assert info["server_major"] == expected["server_major"]
    assert info["server_minor"] == expected["server_minor"]
    assert info["server_patch"] == expected["server_patch"]
    assert info["server_update"] == expected["server_update"]
    assert info["server_distribution"] == expected["server_distribution"]


def test_backend_information_uses_version_with_update(monkeypatch: pytest.MonkeyPatch) -> None:
    version, expected = test_version[2]
    shell = SimpleNamespace(
        version="Ver 26.10.0-com for Linux on x86_64 - for MySQL 9.7.2 (Source distribution)",
        version_with_update=version,
    )
    monkeypatch.setattr(Info, "mysqlsh", SimpleNamespace(globals=SimpleNamespace(shell=shell)))

    assert Info.get_backend_information() == expected


@pytest.mark.parametrize("shell_version, server_version, update, server_update", [
    ("26.10.0-com", "9.7.2.3", "0", "3"),
    ("26.10.0.1-com", "9.7.2", "1", "0"),
])
def test_parse_shell_version_defaults_missing_updates(
    shell_version: str, server_version: str, update: str, server_update: str
) -> None:
    version = f"Ver {shell_version} for Linux on x86_64 - for MySQL {server_version} (Source distribution)"
    expected = {**test_version[2][1], "update": update, "server_update": server_update}

    assert Info.parse_shell_version(version) == expected


def test_backend_information_falls_back_to_version(monkeypatch: pytest.MonkeyPatch) -> None:
    version, expected = test_version[3]
    shell = SimpleNamespace(version=version)
    monkeypatch.setattr(Info, "mysqlsh", SimpleNamespace(globals=SimpleNamespace(shell=shell)))

    assert Info.get_backend_information() == expected
