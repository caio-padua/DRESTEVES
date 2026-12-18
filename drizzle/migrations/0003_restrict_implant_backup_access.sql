ALTER TABLE public.implant_version_backups ENABLE ROW LEVEL SECURITY;
ALTER POLICY "Usuários autenticados leem backups de implantes"
  ON public.implant_version_backups
  USING (false);
REVOKE ALL PRIVILEGES ON TABLE public.implant_version_backups FROM PUBLIC, anon, authenticated;
COMMENT ON POLICY "Usuários autenticados leem backups de implantes" ON public.implant_version_backups IS 'Direct application-user access is denied. Internal version recovery uses the existing privileged maintenance role.';

-- Regression assertions: effective privileges include inherited and PUBLIC grants.
DO $$
DECLARE
  app_role text;
  action text;
BEGIN
  FOREACH app_role IN ARRAY ARRAY['anon', 'authenticated'] LOOP
    FOREACH action IN ARRAY ARRAY['SELECT', 'INSERT', 'UPDATE', 'DELETE', 'TRUNCATE', 'REFERENCES', 'TRIGGER'] LOOP
      IF has_table_privilege(app_role, 'public.implant_version_backups', action) THEN
        RAISE EXCEPTION 'Backup access regression: role % retains %', app_role, action;
      END IF;
    END LOOP;
  END LOOP;
  IF NOT has_table_privilege('service_role', 'public.implant_version_backups', 'SELECT') THEN
    RAISE EXCEPTION 'Internal backup recovery access must be preserved';
  END IF;
  IF NOT (SELECT relrowsecurity FROM pg_class WHERE oid = 'public.implant_version_backups'::regclass) THEN
    RAISE EXCEPTION 'Backup row security must remain enabled';
  END IF;
END;
$$;