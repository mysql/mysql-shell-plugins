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

from asyncio import current_task

import mysqlsh
from mysqlsh import mysql

import gui_plugin.core.dbms.DbMySQLSessionCommon as common
from gui_plugin.core.dbms.DbSessionSetupTask import DbSessionSetupTask
from gui_plugin.core.dbms.DbSessionUtils import DbSessionData
from gui_plugin.core.lib.OciUtils import BastionSessionRegistry, BASTION_SETUP_OPTIONS


class SqlModeTask(DbSessionSetupTask):
    def __init__(self, session) -> None:
        super().__init__(session)
        self._sql_mode = None

    def on_connect(self):
        sql_mode = self.extract_option("sql-mode", None)
        if sql_mode is not None:
            if not isinstance(sql_mode, list) or not all(isinstance(mode, str) for mode in sql_mode):
                raise ValueError("sql-mode must be a list of strings")
            self._sql_mode = ",".join(sql_mode)

    def on_connected(self):
        if self._sql_mode is not None:
            self.execute("SET SESSION sql_mode = ?", [self._sql_mode])


class SessionInfoTask(DbSessionSetupTask):
    def __init__(self, session, progress_cb=None) -> None:
        super().__init__(session, progress_cb)

    def on_connected(self):
        result = self.execute("""SELECT connection_id(),
                        @@version,
                        @@version_comment,
                        @@SESSION.sql_mode""").fetch_all()[0]

        self.define_data(common.MySQLData.CONNECTION_ID, result[0])
        self.define_data(common.MySQLData.VERSION_INFO, result[1])
        self.define_data(common.MySQLData.VERSION_COMMENT, result[2])
        self.define_data(common.MySQLData.SQL_MODE, result[3])


class ExplainJsonFormatVersionTask(DbSessionSetupTask):
    def __init__(self, session, progress_cb=None) -> None:
        super().__init__(session, progress_cb)

    def on_connected(self):
        if not self.has_data(common.MySQLData.VERSION_INFO):
            return

        version = self.get_data(common.MySQLData.VERSION_INFO)
        major, minor, _ = version.split(".", 2)
        if int(major) < 8 or int(major) == 8 and int(minor) < 3:
            return

        try:
            self.execute("SET SESSION explain_json_format_version=2")
        except mysqlsh.DBError as e:
            # The version number alone does not tell if the variable exists: MariaDB reports 10.x or higher but does
            # not have it. It is only needed for Visual Explain, so it must not make the connection fail.
            if e.code != mysql.ErrorCode.ER_UNKNOWN_SYSTEM_VARIABLE:
                raise


class HeatWaveCheckTask(DbSessionSetupTask):
    def __init__(self, session) -> None:
        super().__init__(session)

    def on_connected(self):
        if not self.has_data(common.MySQLData.HEATWAVE_AVAILABLE):
            # Check if HeatWave is available
            result = self.execute("""
                SELECT TABLE_NAME, @@version AS version
                    FROM `information_schema`.`TABLES`
                    WHERE TABLE_SCHEMA = 'performance_schema'
                        AND TABLE_NAME = 'rpd_nodes'
                """).fetch_all()
            if len(result) == 1:
                self.define_data(common.MySQLData.HEATWAVE_AVAILABLE, True)
                self.define_data(
                    common.MySQLData.IS_CLOUD_INSTANCE, result[0][1].endswith("cloud")
                )
            else:
                self.define_data(common.MySQLData.HEATWAVE_AVAILABLE, False)
                self.define_data(common.MySQLData.IS_CLOUD_INSTANCE, False)

        # MLE is available independently of HeatWave.
        if not self.has_data(common.MySQLData.MLE_AVAILABLE):
            result = self.execute("SHOW STATUS LIKE 'mle_status'").fetch_all()
            self.define_data(common.MySQLData.MLE_AVAILABLE, len(result) > 0)

        if (self.get_data(common.MySQLData.HEATWAVE_AVAILABLE)
                and not self.has_data(common.MySQLData.HAS_EXPLAIN_ERROR)):
            # Check the HeatWave-specific sys.mle_explain_error procedure only
            # after the HeatWave availability probe succeeds.
            result = self.execute("""
                                  SELECT ROUTINE_NAME
                                  FROM information_schema.routines
                                  WHERE ROUTINE_SCHEMA='sys'
                                    AND ROUTINE_NAME='mle_explain_error'
                                    AND ROUTINE_TYPE='PROCEDURE'
                                  """).fetch_all()
            self.define_data(common.MySQLData.HAS_EXPLAIN_ERROR, len(result) > 0)
        elif not self.has_data(common.MySQLData.HAS_EXPLAIN_ERROR):
            self.define_data(common.MySQLData.HAS_EXPLAIN_ERROR, False)


class BastionHandlerTask(DbSessionSetupTask):
    _OPT = "mysql-db-system-id"

    def __init__(self, session, progress_cb=None) -> None:
        super().__init__(session, progress_cb=progress_cb)
        # The check is enabled if the value is not known
        self._setup_bastion = self.has_option(self._OPT)

    def on_connect(self):
        # If check is enabled, verify if it was not disabled by user settings
        if self._setup_bastion:
            # Adds timer for ping interval if not already defined
            if not self.has_data(DbSessionData.PING_INTERVAL):
                self.define_data(DbSessionData.PING_INTERVAL, 60)

            bastion_session = None
            # If the bastion session was previously registered, reuses it
            if self.has_data(common.MySQLData.BASTION_SESSION):
                bastion_session = BastionSessionRegistry().get_bastion_session(
                    self.get_data(common.MySQLData.BASTION_SESSION)
                )

            else:
                bastion_session = BastionSessionRegistry().create_bastion_session(
                    self.connection_options
                )

            bastion_session.ensure_active(self.report_progress)

            for option in BASTION_SETUP_OPTIONS:
                self.extract_option(option)

            for option in bastion_session.options.keys():
                self.define_option(option, bastion_session.options[option])

            # Adds metadata the Bastion Session ID to the Session metadata
            self.define_data(common.MySQLData.BASTION_SESSION, bastion_session.id)

    def on_connected(self):
        # Restores to restore the original connection options but excludes
        # the data as it is needed by the DB Ping Handler
        self.reset(include_data=False)

    def on_failed_connection(self):
        self.reset(include_data=False)


class RemoveExternalOptionsTask(DbSessionSetupTask):
    def __init__(self, session) -> None:
        super().__init__(session)

    def on_connect(self):
        self.extract_option("mrs-service-host", False)

        authentication_hints = self.extract_option("authentication_hints", None)

        if isinstance(authentication_hints, dict):
            shell = getattr(self.session, "_shell", None)
            if shell is not None:
                for hint, option in (("plugin_dir", "mysqlPluginDir"),):
                    value = authentication_hints.get(hint)
                    if isinstance(value, str) and value:
                        shell.options.set(option, value)

        # The extra-options is an invalid option on the shell context, instead,
        # the contained options should be part of the main dictionary
        extra_options = self.extract_option("extra-options", None)
        if extra_options is not None:
            for option, value in extra_options.items():
                self.define_option(option, value)

    def clear_password_options(self):
        extra_options = self.input_options.get("extra-options")
        if isinstance(extra_options, dict):
            for option in ("password", "password2", "password3"):
                if option in extra_options:
                    extra_options[option] = None
