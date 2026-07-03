-- ============================================================
-- BrickChad - Script d'initialisation de la base de données
-- Application de vente de briques au Tchad
-- Basé sur Supabase (PostgreSQL)
-- ============================================================

-- 0. Extensions utiles (optionnelles)
CREATE EXTENSION IF NOT EXISTS "pgcrypto";    -- pour gen_random_uuid() etc.
CREATE EXTENSION IF NOT EXISTS "pg_trgm";    -- pour la recherche full-text

-- ============================================================
-- 1. TABLE : profiles
--    Liée à auth.users de Supabase
-- ============================================================
CREATE TABLE public.profiles (
    id          UUID        PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    email       TEXT        NOT NULL,
    full_name   TEXT        NOT NULL,
    phone       TEXT,
    role        TEXT        NOT NULL DEFAULT 'acheteur'
                            CHECK (role IN ('acheteur', 'vendeur', 'admin')),
    push_token  TEXT,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Index sur le rôle pour les requêtes de filtrage
CREATE INDEX idx_profiles_role ON public.profiles(role);

-- Trigger pour mettre à jour updated_at automatiquement
CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER trg_profiles_updated_at
    BEFORE UPDATE ON public.profiles
    FOR EACH ROW
    EXECUTE FUNCTION public.handle_updated_at();

-- Fonction pour créer automatiquement un profil lors de l'inscription
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
    INSERT INTO public.profiles (id, email, full_name, phone)
    VALUES (
        NEW.id,
        NEW.email,
        COALESCE(NEW.raw_user_meta_data ->> 'full_name', 'Utilisateur'),
        NEW.raw_user_meta_data ->> 'phone'
    );
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Trigger activé après chaque inscription
CREATE OR REPLACE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW
    EXECUTE FUNCTION public.handle_new_user();

-- --- RLS : profiles ---
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

-- Politique 1 : lecture de son propre profil (et les admins voient tout)
CREATE POLICY "Les utilisateurs voient leur propre profil"
    ON public.profiles
    FOR SELECT
    USING (
        auth.uid() = id
        OR EXISTS (
            SELECT 1 FROM public.profiles
            WHERE id = auth.uid() AND role = 'admin'
        )
    );

-- Politique 2 : modification de son propre profil uniquement
CREATE POLICY "Les utilisateurs modifient leur propre profil"
    ON public.profiles
    FOR UPDATE
    USING (auth.uid() = id)
    WITH CHECK (auth.uid() = id);

-- Politique 3 : insertion uniquement via le trigger (pas d'insert manuel)
CREATE POLICY "Insertion automatique via le trigger"
    ON public.profiles
    FOR INSERT
    WITH CHECK (auth.uid() = id);

-- Politique 4 : suppression réservée aux admins
CREATE POLICY "Seuls les admins peuvent supprimer un profil"
    ON public.profiles
    FOR DELETE
    USING (
        EXISTS (
            SELECT 1 FROM public.profiles
            WHERE id = auth.uid() AND role = 'admin'
        )
    );


-- ============================================================
-- 2. TABLE : annonces
--    Annonces de vente de briques
-- ============================================================
CREATE TABLE public.annonces (
    id                  UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    vendeur_id          UUID        NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    titre               TEXT        NOT NULL,
    type_brique         TEXT        NOT NULL,
    quantite            INTEGER     NOT NULL CHECK (quantite > 0),
    prix_unitaire       NUMERIC(12, 2) NOT NULL CHECK (prix_unitaire >= 0),
    description         TEXT,
    quartier            TEXT        NOT NULL,
    ville               TEXT        NOT NULL,
    is_premium          BOOLEAN     NOT NULL DEFAULT false,
    premium_expires_at  TIMESTAMPTZ,
    is_verified         BOOLEAN     NOT NULL DEFAULT false,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Index pour les recherches fréquentes
CREATE INDEX idx_annonces_vendeur    ON public.annonces(vendeur_id);
CREATE INDEX idx_annonces_ville      ON public.annonces(ville);
CREATE INDEX idx_annonces_quartier   ON public.annonces(quartier);
CREATE INDEX idx_annonces_type       ON public.annonces(type_brique);
CREATE INDEX idx_annonces_premium    ON public.annonces(is_premium) WHERE is_premium = true;
CREATE INDEX idx_annonces_verified   ON public.annonces(is_verified) WHERE is_verified = true;
CREATE INDEX idx_annonces_created_at ON public.annonces(created_at DESC);

-- Trigger updated_at
CREATE TRIGGER trg_annonces_updated_at
    BEFORE UPDATE ON public.annonces
    FOR EACH ROW
    EXECUTE FUNCTION public.handle_updated_at();

-- --- RLS : annonces ---
ALTER TABLE public.annonces ENABLE ROW LEVEL SECURITY;

-- Politique 1 : tout le monde peut lire les annonces (y compris les non-connectés)
CREATE POLICY "Tout le monde peut voir les annonces"
    ON public.annonces
    FOR SELECT
    USING (true);

-- Politique 2 : un vendeur peut créer une annonce (uniquement pour lui-même)
CREATE POLICY "Un vendeur peut créer une annonce"
    ON public.annonces
    FOR INSERT
    WITH CHECK (
        auth.uid() = vendeur_id
        AND EXISTS (
            SELECT 1 FROM public.profiles
            WHERE id = auth.uid() AND role IN ('vendeur', 'admin')
        )
    );

-- Politique 3 : le vendeur propriétaire peut modifier son annonce
CREATE POLICY "Le vendeur modifie sa propre annonce"
    ON public.annonces
    FOR UPDATE
    USING (auth.uid() = vendeur_id)
    WITH CHECK (auth.uid() = vendeur_id);

-- Politique 4 : le vendeur propriétaire peut supprimer son annonce
CREATE POLICY "Le vendeur supprime sa propre annonce"
    ON public.annonces
    FOR DELETE
    USING (auth.uid() = vendeur_id);

-- Politique 5 : les admins peuvent tout modifier / supprimer
CREATE POLICY "Les admins gèrent toutes les annonces"
    ON public.annonces
    FOR ALL
    USING (
        EXISTS (
            SELECT 1 FROM public.profiles
            WHERE id = auth.uid() AND role = 'admin'
        )
    );


-- ============================================================
-- 3. TABLE : publicites
--    Publicités des partenaires
-- ============================================================
CREATE TABLE public.publicites (
    id                UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    partenaire_name   TEXT        NOT NULL,
    type_partenaire   TEXT        NOT NULL,
    image_url         TEXT,
    lien_contact      TEXT,
    zone_cible        TEXT        NOT NULL DEFAULT 'nationale'
                                 CHECK (zone_cible IN ('nationale', 'NDjamena', 'Moundou', 'Sarh', 'Abeche', 'Kelo', 'Koumra', 'Pala', 'AmTiman', 'Bongor', 'Mongo', 'Doba', 'Ati', 'Lai', 'OumHadjer', 'Bitkine', 'Mao', 'Massaguet', 'Dourbali', 'Mbikou')),
    est_actif         BOOLEAN     NOT NULL DEFAULT true,
    expire_le         TIMESTAMPTZ NOT NULL,
    created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Index pour les publicités actives
CREATE INDEX idx_publicites_actives ON public.publicites(est_actif) WHERE est_actif = true;
CREATE INDEX idx_publicites_zone   ON public.publicites(zone_cible);
CREATE INDEX idx_publicites_expire ON public.publicites(expire_le) WHERE expire_le > now();

-- Trigger updated_at
CREATE TRIGGER trg_publicites_updated_at
    BEFORE UPDATE ON public.publicites
    FOR EACH ROW
    EXECUTE FUNCTION public.handle_updated_at();

-- --- RLS : publicites ---
ALTER TABLE public.publicites ENABLE ROW LEVEL SECURITY;

-- Politique 1 : tout le monde peut voir les publicités actives
CREATE POLICY "Tout le monde voit les publicités actives"
    ON public.publicites
    FOR SELECT
    USING (est_actif = true OR EXISTS (
        SELECT 1 FROM public.profiles
        WHERE id = auth.uid() AND role = 'admin'
    ));

-- Politique 2 : seuls les admins peuvent gérer les publicités (insert, update, delete)
CREATE POLICY "Seuls les admins gèrent les publicités"
    ON public.publicites
    FOR ALL
    USING (
        EXISTS (
            SELECT 1 FROM public.profiles
            WHERE id = auth.uid() AND role = 'admin'
        )
    );


-- ============================================================
-- 4. Fonctions utilitaires supplémentaires
-- ============================================================

-- Fonction : récupérer les annonces premium actives
CREATE OR REPLACE FUNCTION public.get_premium_annonces()
RETURNS SETOF public.annonces
LANGUAGE sql
STABLE
AS $$
    SELECT *
    FROM public.annonces
    WHERE is_premium = true
      AND (premium_expires_at IS NULL OR premium_expires_at > now())
    ORDER BY created_at DESC;
$$;

-- Fonction : compter les annonces d'un vendeur
CREATE OR REPLACE FUNCTION public.count_vendeur_annonces(vendeur_uuid UUID)
RETURNS INTEGER
LANGUAGE sql
STABLE
AS $$
    SELECT COUNT(*)::INTEGER
    FROM public.annonces
    WHERE vendeur_id = vendeur_uuid;
$$;

-- ============================================================
-- 5. Politique de stockage pour les uploads d'images (bucket)
--    Décommenter si vous utilisez le storage Supabase
-- ============================================================
-- INSERT INTO storage.buckets (id, name, public)
-- VALUES ('annonces_images', 'annonces_images', true)
-- ON CONFLICT (id) DO NOTHING;
--
-- CREATE POLICY "Tout le monde peut voir les images"
--     ON storage.objects FOR SELECT
--     USING (bucket_id = 'annonces_images');
--
-- CREATE POLICY "Les vendeurs peuvent uploader des images"
--     ON storage.objects FOR INSERT
--     WITH CHECK (
--         bucket_id = 'annonces_images'
--         AND auth.role() = 'authenticated'
--         AND EXISTS (
--             SELECT 1 FROM public.profiles
--             WHERE id = auth.uid() AND role IN ('vendeur', 'admin')
--         )
--     );

-- ============================================================
-- Fin du script d'initialisation
-- ============================================================