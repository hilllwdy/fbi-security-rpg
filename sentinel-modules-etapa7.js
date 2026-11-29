--============================================================================
-- ATUALIZAÇÃO DE SCHEMA & CORREÇÃO DE CACHE — SENTINEL INTRANET (ETAPA 6)
-- ============================================================================

-- 1. Adicionar coluna custom_ranks na tabela profiles
ALTER TABLE public.profiles
ADD COLUMN IF NOT EXISTS custom_ranks TEXT[] NOT NULL DEFAULT '{}'::TEXT[];

-- Garantir também colunas auxiliares de cargos/divisões em profiles
ALTER TABLE public.profiles
ADD COLUMN IF NOT EXISTS assigned_roles TEXT[] NOT NULL DEFAULT '{}'::TEXT[],
ADD COLUMN IF NOT EXISTS secondary_divisions TEXT[] NOT NULL DEFAULT '{}'::TEXT[],
ADD COLUMN IF NOT EXISTS assigned_areas TEXT[] NOT NULL DEFAULT '{}'::TEXT[];

-- 2. Adicionar catálogos customizáveis na tabela site_appearance
ALTER TABLE public.site_appearance
ADD COLUMN IF NOT EXISTS custom_divisions TEXT[] NOT NULL DEFAULT ARRAY['USDOJ', 'CID', 'HRT', 'Inteligência', 'Forense', 'Força-Tarefa Conjunta']::TEXT[],
ADD COLUMN IF NOT EXISTS custom_ranks TEXT[] NOT NULL DEFAULT ARRAY['Promotora Federal', 'Comandante Geral', 'Diretor de Divisão', 'Agente Especial Supervisor (SSA)', 'Agente Especial', 'Operador Tático HRT', 'Investigador CID', 'Analista de Inteligência', 'Perito Forense']::TEXT[];

-- 3. Criar ou atualizar a tabela public.police_occurrences (BO, TCO, APF, IP, CP)
CREATE TABLE IF NOT EXISTS public.police_occurrences (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    protocol_number TEXT NOT NULL UNIQUE,
    procedure_type TEXT NOT NULL CHECK (procedure_type IN ('BO', 'TCO', 'APF', 'IP', 'CP')),
    status TEXT NOT NULL DEFAULT 'INSTAURADO',
    title TEXT NOT NULL,
    division TEXT NOT NULL DEFAULT 'CID',
    legal_basis TEXT DEFAULT '',
    involved_parties TEXT DEFAULT '',
    location TEXT DEFAULT '',
    narrative TEXT NOT NULL,
    created_by UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    updated_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Garantir todas as colunas caso police_occurrences já existisse parcialmente
ALTER TABLE public.police_occurrences
ADD COLUMN IF NOT EXISTS protocol_number TEXT,
ADD COLUMN IF NOT EXISTS procedure_type TEXT,
ADD COLUMN IF NOT EXISTS status TEXT DEFAULT 'INSTAURADO',
ADD COLUMN IF NOT EXISTS title TEXT,
ADD COLUMN IF NOT EXISTS division TEXT DEFAULT 'CID',
ADD COLUMN IF NOT EXISTS legal_basis TEXT DEFAULT '',
ADD COLUMN IF NOT EXISTS involved_parties TEXT DEFAULT '',
ADD COLUMN IF NOT EXISTS location TEXT DEFAULT '',
ADD COLUMN IF NOT EXISTS narrative TEXT,
ADD COLUMN IF NOT EXISTS created_by UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
ADD COLUMN IF NOT EXISTS updated_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

ALTER TABLE public.police_occurrences ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "police_occurrences_select_authenticated" ON public.police_occurrences;
CREATE POLICY "police_occurrences_select_authenticated"
ON public.police_occurrences FOR SELECT
TO authenticated
USING (true);

DROP POLICY IF EXISTS "police_occurrences_insert_authenticated" ON public.police_occurrences;
CREATE POLICY "police_occurrences_insert_authenticated"
ON public.police_occurrences FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = created_by);

DROP POLICY IF EXISTS "police_occurrences_update_owner_or_leader" ON public.police_occurrences;
CREATE POLICY "police_occurrences_update_owner_or_leader"
ON public.police_occurrences FOR UPDATE
TO authenticated
USING (
    auth.uid() = created_by
    OR EXISTS (
        SELECT 1 FROM public.profiles p
        WHERE p.id = auth.uid() AND (p.is_creator = true OR p.is_division_director = true)
    )
);

DROP POLICY IF EXISTS "police_occurrences_delete_owner_or_leader" ON public.police_occurrences;
CREATE POLICY "police_occurrences_delete_owner_or_leader"
ON public.police_occurrences FOR DELETE
TO authenticated
USING (
    auth.uid() = created_by
    OR EXISTS (
        SELECT 1 FROM public.profiles p
        WHERE p.id = auth.uid() AND (p.is_creator = true OR p.is_division_director = true)
    )
);

-- 4. Criar ou atualizar a tabela public.fbi_official_docs (garantindo a coluna body)
CREATE TABLE IF NOT EXISTS public.fbi_official_docs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    doc_number TEXT NOT NULL UNIQUE,
    doc_type TEXT NOT NULL DEFAULT 'COMUNICADO OFICIAL FBI',
    classification TEXT NOT NULL DEFAULT 'LAW ENFORCEMENT SENSITIVE',
    division TEXT NOT NULL DEFAULT 'USDOJ / CID / HRT',
    recipient TEXT NOT NULL DEFAULT 'TODAS AS DIVISÕES E FORÇAS-TAREFA',
    subject TEXT NOT NULL,
    body TEXT NOT NULL DEFAULT '',
    signatory_name TEXT NOT NULL DEFAULT '',
    signatory_rank TEXT NOT NULL DEFAULT '',
    created_by UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Caso a tabela fbi_official_docs já existisse sem a coluna 'body' ou outras colunas:
ALTER TABLE public.fbi_official_docs
ADD COLUMN IF NOT EXISTS doc_number TEXT,
ADD COLUMN IF NOT EXISTS doc_type TEXT DEFAULT 'COMUNICADO OFICIAL FBI',
ADD COLUMN IF NOT EXISTS classification TEXT DEFAULT 'LAW ENFORCEMENT SENSITIVE',
ADD COLUMN IF NOT EXISTS division TEXT DEFAULT 'USDOJ / CID / HRT',
ADD COLUMN IF NOT EXISTS recipient TEXT DEFAULT 'TODAS AS DIVISÕES E FORÇAS-TAREFA',
ADD COLUMN IF NOT EXISTS subject TEXT,
ADD COLUMN IF NOT EXISTS body TEXT NOT NULL DEFAULT '',
ADD COLUMN IF NOT EXISTS signatory_name TEXT DEFAULT '',
ADD COLUMN IF NOT EXISTS signatory_rank TEXT DEFAULT '',
ADD COLUMN IF NOT EXISTS created_by UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

ALTER TABLE public.fbi_official_docs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "fbi_official_docs_select_authenticated" ON public.fbi_official_docs;
CREATE POLICY "fbi_official_docs_select_authenticated"
ON public.fbi_official_docs FOR SELECT
TO authenticated
USING (true);

DROP POLICY IF EXISTS "fbi_official_docs_insert_authenticated" ON public.fbi_official_docs;
CREATE POLICY "fbi_official_docs_insert_authenticated"
ON public.fbi_official_docs FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = created_by);

DROP POLICY IF EXISTS "fbi_official_docs_update_owner_or_leader" ON public.fbi_official_docs;
CREATE POLICY "fbi_official_docs_update_owner_or_leader"
ON public.fbi_official_docs FOR UPDATE
TO authenticated
USING (
    auth.uid() = created_by
    OR EXISTS (
        SELECT 1 FROM public.profiles p
        WHERE p.id = auth.uid() AND (p.is_creator = true OR p.is_division_director = true)
    )
);

DROP POLICY IF EXISTS "fbi_official_docs_delete_owner_or_leader" ON public.fbi_official_docs;
CREATE POLICY "fbi_official_docs_delete_owner_or_leader"
ON public.fbi_official_docs FOR DELETE
TO authenticated
USING (
    auth.uid() = created_by
    OR EXISTS (
        SELECT 1 FROM public.profiles p
        WHERE p.id = auth.uid() AND (p.is_creator = true OR p.is_division_director = true)
    )
);

-- 5. Função RPC para renomear divisões e patentes globalmente na Gestão ADM
CREATE OR REPLACE FUNCTION public.rename_catalog_entry(
    p_kind TEXT,
    p_old_name TEXT,
    p_new_name TEXT
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_is_authorized BOOLEAN;
BEGIN
    SELECT EXISTS (
        SELECT 1 FROM public.profiles
        WHERE id = auth.uid() AND (is_creator = true OR is_division_director = true)
    ) INTO v_is_authorized;

    IF NOT v_is_authorized THEN
        RAISE EXCEPTION 'Acesso negado: apenas líderes ou administração podem renomear catálogos.';
    END IF;

    IF p_kind = 'division' THEN
        UPDATE public.site_appearance
        SET custom_divisions = ARRAY(
            SELECT DISTINCT CASE WHEN elem = p_old_name THEN p_new_name ELSE elem END
            FROM unnest(COALESCE(custom_divisions, ARRAY[]::TEXT[])) AS elem
        ),
        updated_by = auth.uid(),
        updated_at = NOW()
        WHERE id = 1;

        UPDATE public.profiles
        SET division = REPLACE(division, p_old_name, p_new_name),
            secondary_divisions = ARRAY(
                SELECT DISTINCT CASE WHEN elem = p_old_name THEN p_new_name ELSE elem END
                FROM unnest(COALESCE(secondary_divisions, ARRAY[]::TEXT[])) AS elem
            );
    ELSIF p_kind = 'rank' THEN
        UPDATE public.site_appearance
        SET custom_ranks = ARRAY(
            SELECT DISTINCT CASE WHEN elem = p_old_name THEN p_new_name ELSE elem END
            FROM unnest(COALESCE(custom_ranks, ARRAY[]::TEXT[])) AS elem
        ),
        updated_by = auth.uid(),
        updated_at = NOW()
        WHERE id = 1;

        UPDATE public.profiles
        SET rank = REPLACE(rank, p_old_name, p_new_name),
            assigned_roles = ARRAY(
                SELECT DISTINCT CASE WHEN elem = p_old_name THEN p_new_name ELSE elem END
                FROM unnest(COALESCE(assigned_roles, ARRAY[]::TEXT[])) AS elem
            ),
            custom_ranks = ARRAY(
                SELECT DISTINCT CASE WHEN elem = p_old_name THEN p_new_name ELSE elem END
                FROM unnest(COALESCE(custom_ranks, ARRAY[]::TEXT[])) AS elem
            );
    END IF;
END;
$$;

GRANT EXECUTE ON FUNCTION public.rename_catalog_entry(TEXT, TEXT, TEXT) TO authenticated;

-- 6. Habilitar Realtime nas novas tabelas (ignora erro se já estiverem adicionadas)
DO $$
BEGIN
    BEGIN
        ALTER PUBLICATION supabase_realtime ADD TABLE public.police_occurrences;
    EXCEPTION WHEN duplicate_object THEN NULL;
    END;
    BEGIN
        ALTER PUBLICATION supabase_realtime ADD TABLE public.fbi_official_docs;
    EXCEPTION WHEN duplicate_object THEN NULL;
    END;
END $$;

-- 7. Forçar recarregamento imediato do Schema Cache do PostgREST
NOTIFY pgrst, 'reload schema';


