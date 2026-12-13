CREATE TABLE public.exam_credit_ledger (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.exam_workspaces(id) ON DELETE CASCADE,
  kind text NOT NULL,
  credits integer NOT NULL,
  description text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX exam_credit_ledger_workspace_idx ON public.exam_credit_ledger (workspace_id, created_at DESC);
ALTER TABLE public.exam_credit_ledger ENABLE ROW LEVEL SECURITY;
GRANT ALL ON public.exam_credit_ledger TO service_role;
INSERT INTO public.exam_credit_ledger (workspace_id, kind, credits, description)
SELECT id, 'grant', 100, 'Saldo inicial de desenvolvimento' FROM public.exam_workspaces;