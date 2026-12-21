<?php

/*
 * ReslexCMS — based on Textpattern CMS 4.9.3
 * https://github.com/v3dot14-afk/ReslexCMS
 *
 * Copyright (C) 2026 ReslexCMS contributors
 *
 * This file is part of ReslexCMS.
 *
 * ReslexCMS is free software; you can redistribute it and/or
 * modify it under the terms of the GNU General Public License
 * as published by the Free Software Foundation, version 2.
 *
 * ReslexCMS is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the
 * GNU General Public License for more details.
 *
 * You should have received a copy of the GNU General Public License
 * along with ReslexCMS. If not, see <https://www.gnu.org/licenses/>.
 */

/**
 * Database tables of the support system: members, tickets, chat and wiki.
 *
 * New installations create the tables in setup. Sites installed before the
 * support system appeared get them on the first request that needs them.
 *
 * @since   ReslexCMS 1.0
 * @package Support
 */

namespace Textpattern\Support;

class Schema
{
    /**
     * Version of the support tables. Raise it when a table changes.
     */

    const VERSION = '6';

    /**
     * Tables of the support system.
     *
     * @var array
     */

    public static $tables = array(
        'txp_member',
        'txp_member_session',
        'txp_ticket',
        'txp_ticket_message',
        'txp_ticket_attachment',
        'txp_ticket_dept',
        'txp_ticket_canned',
        'txp_chat',
        'txp_chat_message',
        'txp_rate_limit',
        'txp_app_key',
        'txp_wiki_page',
    );

    /**
     * Checks that the tables exist, creating the missing ones.
     *
     * The check is cached in a hidden preference, so a normal request costs
     * nothing.
     *
     * @return bool
     */

    public static function ready()
    {
        static $ready = null;

        if ($ready !== null) {
            return $ready;
        }

        if (get_pref('support_schema') === self::VERSION) {
            return $ready = true;
        }

        $core = \Txp::get('\Textpattern\DB\Core');
        $existing = $core->existingTables();

        foreach (self::$tables as $table) {
            if (!in_array($table, $existing, true)) {
                safe_create($table, $core->getStructure($table));
            }
        }

        $ready = !array_diff(self::$tables, $core->existingTables());

        if ($ready) {
            self::seed();
            self::migrate((int) get_pref('support_schema', 0));
            set_pref('support_schema', self::VERSION, 'support', PREF_HIDDEN, 'text_input', 0);
        }

        return $ready;
    }

    /**
     * Updates data of an older support schema.
     *
     * @param int $from Previous schema version, 0 for a new install
     */

    protected static function migrate($from)
    {
        // 3: the chat is for registered members by default. Sites installed
        // before got guest chat on; switch it off once (it can be turned on
        // again in Preferences).
        if ($from > 0 && $from < 3) {
            safe_update('txp_prefs', "val = '0'", "name = 'support_guest_chat' AND user_name = ''");
        }

        // 4: tickets too are for registered members by default. Links to
        // tickets already sent to guests keep working.
        if ($from > 0 && $from < 4) {
            safe_update('txp_prefs', "val = '0'", "name = 'support_guest_tickets' AND user_name = ''");
        }
    }

    /**
     * Adds the default department, in the language of the site.
     */

    protected static function seed()
    {
        if (!safe_count('txp_ticket_dept', '1')) {
            safe_insert('txp_ticket_dept', "
                name = '".doSlash(Notify::txt('support_dept_general'))."',
                email = '',
                description = '',
                is_public = 1,
                ordinal = 1"
            );
        }
    }
}
