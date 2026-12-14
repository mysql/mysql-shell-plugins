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

import enum
import re


def is_secure_mysql_transport(connection_options: dict) -> bool:
    """Returns whether a MySQL connection uses TLS or a direct local transport."""
    ssl_mode = str(connection_options.get("ssl-mode", "")).upper()
    if ssl_mode in {"REQUIRED", "VERIFY_CA", "VERIFY_IDENTITY"}:
        return True

    if any(connection_options.get(option) for option in (
        "ssh", "mysql-db-system-id", "bastion-id",
    )):
        return False

    host = str(connection_options.get("host", "")).lower()
    return bool(connection_options.get("socket")) or host in {"localhost", "127.0.0.1", "::1"}


def is_mariadb(version: str, version_comment: str = "") -> bool:
    """Returns whether the given server version details belong to a MariaDB server."""
    return "mariadb" in f"{version} {version_comment}".lower()


_MARIADB_ESCAPES = {"0": "\0", "n": "\n", "r": "\r"}


def normalize_mariadb_default(default: str | None, version: str) -> str | None:
    """
    Converts a MariaDB `information_schema.COLUMNS.COLUMN_DEFAULT` value to what MySQL reports for the same column.

    Starting with 10.2.7 MariaDB returns the default as SQL expression: strings are quoted, a NULL default is the text
    NULL and the current timestamp is written as function call. Used as they are, these would be taken for the actual
    values (e.g. the text "NULL" would be stored instead of an SQL NULL).
    """
    match = re.match(r"(\d+)\.(\d+)\.(\d+)", version)
    if default is None or match is None or tuple(map(int, match.groups())) < (10, 2, 7):
        return default

    if default == "NULL":
        return None

    if re.fullmatch(r"'(?:[^'\\]|''|\\.)*'", default, re.DOTALL):
        return re.sub(
            r"''|\\(.)",
            lambda m: "'" if m.group(1) is None else _MARIADB_ESCAPES.get(m.group(1), m.group(1)),
            default[1:-1],
            flags=re.DOTALL,
        )

    match = re.fullmatch(r"current_timestamp\((\d*)\)", default, re.IGNORECASE)
    if match:
        return f"CURRENT_TIMESTAMP({match.group(1)})" if match.group(1) else "CURRENT_TIMESTAMP"

    return default


class MySQLData(enum.Enum):
    CONNECTION_ID = 1
    VERSION_INFO = 2
    SQL_MODE = 3
    HEATWAVE_AVAILABLE = 4
    BASTION_SESSION = 5
    MLE_AVAILABLE = 6
    IS_CLOUD_INSTANCE = 7
    HAS_EXPLAIN_ERROR = 8
    VERSION_COMMENT = 9
