-- SEC.1B.7.3G
-- Explicit CRUD privileges for admin push subscriptions.
-- Preserve RLS and non-CRUD privileges.

DO $acl$
DECLARE
    v_role text;
    v_privilege text;
BEGIN
    PERFORM set_config('lock_timeout', '5s', true);

    IF current_user <> 'postgres' THEN
        RAISE EXCEPTION 'Unexpected migration role: %', current_user;
    END IF;

    IF NOT EXISTS (
        SELECT 1
        FROM pg_catalog.pg_class c
        JOIN pg_catalog.pg_namespace n
          ON n.oid = c.relnamespace
        WHERE n.nspname = 'public'
          AND c.relname = 'admin_push_subscriptions'
          AND c.relkind = 'r'
          AND c.relowner = 'postgres'::regrole
          AND c.relrowsecurity
    ) THEN
        RAISE EXCEPTION 'Missing or unexpected admin push table';
    END IF;

    GRANT SELECT, INSERT, UPDATE, DELETE
        ON TABLE public.admin_push_subscriptions
        TO service_role;

    REVOKE SELECT, INSERT, UPDATE, DELETE
        ON TABLE public.admin_push_subscriptions
        FROM anon, authenticated
        RESTRICT;

    FOREACH v_privilege IN ARRAY
        ARRAY['SELECT', 'INSERT', 'UPDATE', 'DELETE']
    LOOP
        IF NOT has_table_privilege(
            'service_role',
            'public.admin_push_subscriptions',
            v_privilege
        ) THEN
            RAISE EXCEPTION
                'Missing service_role privilege: %',
                v_privilege;
        END IF;

        FOREACH v_role IN ARRAY
            ARRAY['anon', 'authenticated']
        LOOP
            IF has_table_privilege(
                v_role,
                'public.admin_push_subscriptions',
                v_privilege
            ) THEN
                RAISE EXCEPTION
                    'Unexpected privilege: % %',
                    v_role, v_privilege;
            END IF;

            IF v_privilege <> 'DELETE' THEN
                IF has_any_column_privilege(
                    v_role,
                    'public.admin_push_subscriptions',
                    v_privilege
                ) THEN
                    RAISE EXCEPTION
                        'Unexpected column privilege: % %',
                        v_role, v_privilege;
                END IF;
            END IF;
        END LOOP;
    END LOOP;

    RAISE NOTICE 'Admin push CRUD ACL verification: PASS';
END;
$acl$;
