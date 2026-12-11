CREATE TABLE public.exam_workspaces (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), access_hash text NOT NULL UNIQUE, patient_label text NOT NULL, expires_at timestamptz NOT NULL, created_at timestamptz NOT NULL DEFAULT now());
GRANT ALL ON public.exam_workspaces TO service_role;
ALTER TABLE public.exam_workspaces ENABLE ROW LEVEL SECURITY;
CREATE TABLE public.clinical_exams (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), workspace_id uuid NOT NULL REFERENCES public.exam_workspaces(id) ON DELETE CASCADE, category text NOT NULL, title text NOT NULL, file_name text, storage_path text UNIQUE, byte_size bigint, status text NOT NULL DEFAULT 'requested', notes text NOT NULL DEFAULT '', created_at timestamptz NOT NULL DEFAULT now());
CREATE INDEX clinical_exams_workspace_created_idx ON public.clinical_exams(workspace_id, created_at DESC);
GRANT ALL ON public.clinical_exams TO service_role;
ALTER TABLE public.clinical_exams ENABLE ROW LEVEL SECURITY;
CREATE POLICY "No direct test exam reads" ON storage.objects FOR SELECT TO anon, authenticated USING (bucket_id <> 'clinical-exams' AND false);
COMMENT ON TABLE public.exam_workspaces IS 'Temporary capability-authorized testing only. Tokens are random, stored only as SHA-256 hashes, expire, and never appear in public responses.';