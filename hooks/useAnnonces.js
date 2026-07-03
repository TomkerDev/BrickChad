// ============================================================
// BrickChad - Hook : Annonces
// Gère le chargement, la pagination et les actions sur les annonces
// ============================================================
import { useState, useEffect, useCallback } from 'react';
import { fetchAnnoncesVerifiees, fetchAnnonceById, fetchAnnoncesByVendeur, searchAnnonces } from '../services/annonces';

// ---------------------------------------------------------------
// Hook : Liste des annonces vérifiées avec pagination
// ---------------------------------------------------------------
export const useAnnonces = ({ page = 0, limit = 20, autoLoad = true } = {}) => {
  const [annonces, setAnnonces] = useState([]);
  const [loading, setLoading] = useState(autoLoad);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const [totalCount, setTotalCount] = useState(0);
  const [currentPage, setCurrentPage] = useState(page);
  const [hasMore, setHasMore] = useState(true);

  const loadAnnonces = useCallback(async (pageNum = 0, append = false) => {
    try {
      setError(null);
      if (!append) setLoading(true);

      const { data, count } = await fetchAnnoncesVerifiees({ page: pageNum, limit });

      if (append) {
        setAnnonces((prev) => [...prev, ...data]);
      } else {
        setAnnonces(data);
      }

      setTotalCount(count);
      setCurrentPage(pageNum);
      setHasMore((pageNum + 1) * limit < count);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [limit]);

  useEffect(() => {
    if (autoLoad) {
      loadAnnonces(0);
    }
  }, [autoLoad, loadAnnonces]);

  const refresh = useCallback(() => {
    setRefreshing(true);
    loadAnnonces(0);
  }, [loadAnnonces]);

  const loadMore = useCallback(() => {
    if (!loading && hasMore) {
      loadAnnonces(currentPage + 1, true);
    }
  }, [loading, hasMore, currentPage, loadAnnonces]);

  return {
    annonces,
    loading,
    refreshing,
    error,
    totalCount,
    currentPage,
    hasMore,
    refresh,
    loadMore,
    setAnnonces,
  };
};

// ---------------------------------------------------------------
// Hook : Détail d'une annonce
// ---------------------------------------------------------------
export const useAnnonceDetail = (id) => {
  const [annonce, setAnnonce] = useState(null);
  const [vendeur, setVendeur] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadAnnonce = useCallback(async () => {
    if (!id) return;
    try {
      setLoading(true);
      setError(null);

      const data = await fetchAnnonceById(id);
      setAnnonce(data);

      // Charger les infos du vendeur
      const { fetchProfileById } = await import('../services/profiles');
      try {
        const vendeurData = await fetchProfileById(data.vendeur_id);
        setVendeur(vendeurData);
      } catch {
        // Vendeur non trouvé
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadAnnonce();
  }, [loadAnnonce]);

  return { annonce, vendeur, loading, error, refresh: loadAnnonce };
};

// ---------------------------------------------------------------
// Hook : Annonces d'un vendeur
// ---------------------------------------------------------------
export const useAnnoncesVendeur = (vendeurId) => {
  const [annonces, setAnnonces] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadAnnonces = useCallback(async () => {
    if (!vendeurId) return;
    try {
      setLoading(true);
      setError(null);
      const data = await fetchAnnoncesByVendeur(vendeurId);
      setAnnonces(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [vendeurId]);

  useEffect(() => {
    loadAnnonces();
  }, [loadAnnonces]);

  return { annonces, loading, error, refresh: loadAnnonces };
};

// ---------------------------------------------------------------
// Hook : Recherche d'annonces
// ---------------------------------------------------------------
export const useSearchAnnonces = () => {
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [totalCount, setTotalCount] = useState(0);
  const [hasSearched, setHasSearched] = useState(false);

  const search = useCallback(async (params) => {
    try {
      setLoading(true);
      setError(null);
      setHasSearched(true);

      const { data, count } = await searchAnnonces(params);
      setResults(data);
      setTotalCount(count);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  const reset = useCallback(() => {
    setResults([]);
    setTotalCount(0);
    setHasSearched(false);
    setError(null);
  }, []);

  return { results, loading, error, totalCount, hasSearched, search, reset };
};