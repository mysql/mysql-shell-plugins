# Copyright (c) 2022, 2026, Oracle and/or its affiliates.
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

import pytest

from gui_plugin.core.dbms.DbMySQLSessionCommon import is_mariadb


@pytest.mark.parametrize(
    "version, comment, expected",
    [
        ("10.3.39-MariaDB-1:10.3.39+maria~ubu2004", "mariadb.org binary distribution", True),
        ("11.8.10", "mariadb.org binary distribution", True),
        ("11.8.10-MariaDB", "", True),
        ("8.4.13", "MySQL Community Server - GPL", False),
        ("8.0.36-28", "Percona Server (GPL)", False),
    ],
)
def test_is_mariadb(version, comment, expected):
    assert is_mariadb(version, comment) is expected
