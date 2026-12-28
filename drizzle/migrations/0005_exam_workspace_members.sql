CREATE TABLE public.exam_workspace_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES public.exam_workspaces(id) ON DELETE CASCADE,
  user_id UUID NOT NULL,
  session_hash TEXT UNIQUE,
  session_expires_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (workspace_id, user_id)
);

CREATE INDEX exam_workspace_members_user_id_idx ON public.exam_workspace_members (user_id);

GRANT SELECT ON public.exam_workspace_members TO authenticated;
GRANT ALL ON public.exam_workspace_members TO service_role;

ALTER TABLE public.exam_workspace_members ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Members can view their own workspace access"
  ON public.exam_workspace_members
  FOR SELECT
  TO authenticated
  USING ((SELECT auth.uid()) = user_id);