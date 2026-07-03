// ============================================================
// BrickChad - Recherche d'annonces avec pagination
// Filtres par mot-clé, ville, type de brique
// ============================================================
import React, { useState, useCallback, useRef, useMemo } from 'react';
import {
  View, Text, TextInput, StyleSheet, TouchableOpacity, SafeAreaView,
  StatusBar, FlatList, ActivityIndicator, ScrollView,
} from 'react-native';
import { router } from 'expo-router';
import { useSearchAnnonces } from '../../hooks/useAnnonces';
import Colors from '../../constants/Colors';

const ITEM_HEIGHT = 240; // Hauteur estimée d'une carte
const VILLES = ['', "N'Djamena", 'Moundou', 'Sarh', 'Abeche', 'Autre'];
const TYPES_BRIQUE = ['', 'Ciment', 'Terre cuite'];

export default function RechercheScreen() {
  const [query, setQuery] = useState('');
  const [selectedVille, setSelectedVille] = useState('');
  const [selectedType, setSelectedType] = useState('');
  const [showVillePicker, setShowVillePicker] = useState(false);
  const [showTypePicker, setShowTypePicker] = useState(false);
  const [searchPage, setSearchPage] = useState(0);

  const { results, loading, error, totalCount, hasSearched, search, reset } = useSearchAnnonces();
  const flatListRef = useRef(null);
  const allResultsRef = useRef([]); // Accumule tous les résultats paginés

  // ---------------------------------------------------------------
  // Recherche (réinitialise la pagination)
  // ---------------------------------------------------------------
  const handleSearch = useCallback((page = 0) => {
    setSearchPage(page);
    search({
      query: query.trim() || undefined,
      ville: selectedVille || undefined,
      typeBrique: selectedType || undefined,
      limit: 20,
      page,
    });
  }, [query, selectedVille, selectedType, search]);

  // ---------------------------------------------------------------
  // Pagination : charger plus de résultats
  // ---------------------------------------------------------------
  const handleLoadMore = useCallback(() => {
    if (!loading && hasSearched && results.length < totalCount) {
      const nextPage = searchPage + 1;
      handleSearch(nextPage);
    }
  }, [loading, hasSearched, results.length, totalCount, searchPage, handleSearch]);

  // ---------------------------------------------------------------
  // Mémorisation : accumulateur de résultats
  // ---------------------------------------------------------------
  const displayData = useMemo(() => {
    return results;
  }, [results]);

  // ---------------------------------------------------------------
  // Rendu d'une carte annonce
  // ---------------------------------------------------------------
  const renderAnnonce = useCallback(({ item }) => {
    const prixTotal = item.quantite * parseFloat(item.prix_unitaire);
    return (
      <TouchableOpacity
        style={styles.card}
        onPress={() => router.push(`/annonce/${item.id}`)}
        activeOpacity={0.92}
      >
        {item.is_premium && (
          <View style={styles.premiumBadge}><Text style={styles.premiumBadgeText}>⭐ Premium</Text></View>
        )}
        <View style={styles.cardHeader}>
          <Text style={styles.cardTitle} numberOfLines={1}>{item.titre}</Text>
          <Text style={styles.cardType}>{item.type_brique}</Text>
        </View>
        <View style={styles.cardInfo}>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Quantité</Text>
            <Text style={styles.infoValue}>{item.quantite.toLocaleString('fr-FR')} unités</Text>
          </View>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Prix</Text>
            <Text style={styles.infoValue}>{parseFloat(item.prix_unitaire).toLocaleString('fr-FR', { minimumFractionDigits: 0, maximumFractionDigits: 0 })} FCFA/unité</Text>
          </View>
          <View style={[styles.infoRow, styles.infoRowTotal]}>
            <Text style={styles.infoLabelTotal}>Total</Text>
            <Text style={styles.infoValueTotal}>{prixTotal.toLocaleString('fr-FR', { minimumFractionDigits: 0, maximumFractionDigits: 0 })} FCFA</Text>
          </View>
        </View>
        <Text style={styles.locationText}>📍 {item.quartier}, {item.ville}</Text>
      </TouchableOpacity>
    );
  }, []);

  // ---------------------------------------------------------------
  // Optimisation FlatList : clé et layout
  // ---------------------------------------------------------------
  const keyExtractor = useCallback((item) => item.id, []);
  const getItemLayout = useCallback(
    (_, index) => ({ length: ITEM_HEIGHT, offset: ITEM_HEIGHT * index, index }),
    []
  );

  // ---------------------------------------------------------------
  // Sélecteurs personnalisés
  // ---------------------------------------------------------------
  const renderPicker = (label, value, options, isOpen, onToggle, onSelect, placeholder) => (
    <View style={styles.pickerGroup}>
      <TouchableOpacity style={styles.pickerButton} onPress={onToggle} activeOpacity={0.8}>
        <Text style={[styles.pickerText, !value && styles.pickerPlaceholder]}>{value || placeholder}</Text>
        <Text style={styles.pickerArrow}>{isOpen ? '▲' : '▼'}</Text>
      </TouchableOpacity>
      {isOpen && (
        <View style={styles.pickerOptions}>
          <ScrollView nestedScrollEnabled keyboardShouldPersistTaps="handled" style={styles.pickerScroll}>
            {options.map((opt) => (
              <TouchableOpacity
                key={opt}
                style={[styles.pickerOption, value === opt && styles.pickerOptionSelected]}
                onPress={() => { onSelect(opt); onToggle(); }}
              >
                <Text style={[styles.pickerOptionText, value === opt && styles.pickerOptionTextSelected]}>
                  {opt || `Tous les ${label.toLowerCase()}`}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>
      )}
    </View>
  );

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor={Colors.background} />

      <View style={styles.header}>
        <Text style={styles.headerTitle}>🔍 Recherche</Text>
        <Text style={styles.headerSubtitle}>
          {hasSearched ? `${totalCount} résultat${totalCount > 1 ? 's' : ''}` : 'Trouvez les meilleures briques'}
        </Text>
      </View>

      {/* Filtres */}
      <View style={styles.filtersSection}>
        <TextInput
          style={styles.searchInput}
          value={query}
          onChangeText={setQuery}
          placeholder="Rechercher par mot-clé..."
          placeholderTextColor={Colors.textLight}
          returnKeyType="search"
          onSubmitEditing={() => handleSearch(0)}
        />

        <View style={styles.filtersRow}>
          <View style={styles.filterHalf}>
            {renderPicker('Ville', selectedVille, VILLES, showVillePicker, 
              () => { setShowVillePicker(!showVillePicker); setShowTypePicker(false); }, 
              setSelectedVille, 'Toutes les villes')}
          </View>
          <View style={styles.filterHalf}>
            {renderPicker('Type', selectedType, TYPES_BRIQUE, showTypePicker, 
              () => { setShowTypePicker(!showTypePicker); setShowVillePicker(false); }, 
              setSelectedType, 'Tous les types')}
          </View>
        </View>

        <TouchableOpacity style={styles.searchButton} onPress={() => handleSearch(0)} activeOpacity={0.85}>
          {loading && searchPage === 0 ? (
            <ActivityIndicator color={Colors.white} size="small" />
          ) : (
            <Text style={styles.searchButtonText}>Rechercher</Text>
          )}
        </TouchableOpacity>

        {hasSearched && (
          <TouchableOpacity style={styles.resetButton} onPress={() => { reset(); setSearchPage(0); }}>
            <Text style={styles.resetButtonText}>Réinitialiser les filtres</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Résultats */}
      {loading && searchPage === 0 ? (
        <View style={styles.centerContent}>
          <ActivityIndicator size="large" color={Colors.primary} />
          <Text style={styles.loadingText}>Recherche en cours...</Text>
        </View>
      ) : hasSearched && results.length === 0 ? (
        <View style={styles.emptyState}>
          <Text style={styles.emptyIcon}>🔍</Text>
          <Text style={styles.emptyTitle}>Aucun résultat</Text>
          <Text style={styles.emptyText}>Essayez de modifier vos critères de recherche.</Text>
        </View>
      ) : (
        <FlatList
          ref={flatListRef}
          data={displayData}
          renderItem={renderAnnonce}
          keyExtractor={keyExtractor}
          getItemLayout={getItemLayout}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          initialNumToRender={6}
          maxToRenderPerBatch={8}
          windowSize={5}
          removeClippedSubviews={true}
          onEndReached={handleLoadMore}
          onEndReachedThreshold={0.5}
          ListFooterComponent={
            loading && searchPage > 0 ? (
              <View style={styles.footerLoader}>
                <ActivityIndicator size="small" color={Colors.primary} />
                <Text style={styles.footerText}>Chargement...</Text>
              </View>
            ) : hasSearched && results.length < totalCount ? (
              <TouchableOpacity style={styles.loadMoreButton} onPress={handleLoadMore}>
                <Text style={styles.loadMoreText}>Charger plus d'annonces</Text>
              </TouchableOpacity>
            ) : null
          }
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  centerContent: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  header: { paddingHorizontal: 20, paddingTop: 12, paddingBottom: 8 },
  headerTitle: { fontSize: 24, fontWeight: '800', color: Colors.textDark },
  headerSubtitle: { fontSize: 13, color: Colors.textLight, marginTop: 2 },
  filtersSection: { paddingHorizontal: 16, paddingBottom: 12, gap: 10 },
  searchInput: { backgroundColor: Colors.white, borderWidth: 1.5, borderColor: Colors.border, borderRadius: 14, paddingHorizontal: 16, paddingVertical: 14, fontSize: 15, color: Colors.textDark },
  filtersRow: { flexDirection: 'row', gap: 10 },
  filterHalf: { flex: 1 },
  pickerGroup: { zIndex: 10 },
  pickerButton: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: Colors.white, borderWidth: 1.5, borderColor: Colors.border, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 12 },
  pickerText: { fontSize: 13, color: Colors.textDark },
  pickerPlaceholder: { color: Colors.textLight },
  pickerArrow: { fontSize: 10, color: Colors.textLight },
  pickerOptions: { backgroundColor: Colors.white, borderWidth: 1.5, borderColor: Colors.border, borderRadius: 10, maxHeight: 160, overflow: 'hidden', marginTop: 2, elevation: 8, shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.15, shadowRadius: 8 },
  pickerScroll: { maxHeight: 160 },
  pickerOption: { paddingHorizontal: 14, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: Colors.border },
  pickerOptionSelected: { backgroundColor: '#FFF5F0' },
  pickerOptionText: { fontSize: 14, color: Colors.textDark },
  pickerOptionTextSelected: { color: Colors.primary, fontWeight: '600' },
  searchButton: { backgroundColor: Colors.primary, paddingVertical: 14, borderRadius: 12, alignItems: 'center', minHeight: 48, shadowColor: Colors.primary, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 8, elevation: 6 },
  searchButtonText: { fontSize: 15, fontWeight: '700', color: Colors.white },
  resetButton: { alignItems: 'center', paddingVertical: 6 },
  resetButtonText: { fontSize: 13, color: Colors.textLight, textDecorationLine: 'underline' },
  listContent: { paddingHorizontal: 16, paddingBottom: 24 },
  card: { backgroundColor: Colors.white, borderRadius: 16, padding: 16, marginBottom: 12, shadowColor: '#000', shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.08, shadowRadius: 8, elevation: 4, position: 'relative', height: ITEM_HEIGHT - 12 },
  premiumBadge: { position: 'absolute', top: 10, right: 10, backgroundColor: Colors.premium, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6, zIndex: 1 },
  premiumBadgeText: { fontSize: 10, fontWeight: '700', color: Colors.white },
  cardHeader: { marginBottom: 8, paddingRight: 60 },
  cardTitle: { fontSize: 16, fontWeight: '700', color: Colors.textDark },
  cardType: { fontSize: 12, color: Colors.primary, fontWeight: '600', marginTop: 2 },
  cardInfo: { backgroundColor: Colors.background, borderRadius: 10, padding: 10, marginBottom: 6 },
  infoRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 2 },
  infoRowTotal: { borderTopWidth: 1, borderTopColor: Colors.border, marginTop: 4, paddingTop: 6 },
  infoLabel: { fontSize: 12, color: Colors.textLight },
  infoValue: { fontSize: 12, fontWeight: '600', color: Colors.textDark },
  infoLabelTotal: { fontSize: 13, fontWeight: '700', color: Colors.textDark },
  infoValueTotal: { fontSize: 14, fontWeight: '800', color: Colors.primary },
  locationText: { fontSize: 12, color: Colors.textLight },
  emptyState: { alignItems: 'center', paddingTop: 40, paddingHorizontal: 32 },
  emptyIcon: { fontSize: 48, marginBottom: 12 },
  emptyTitle: { fontSize: 18, fontWeight: '700', color: Colors.textDark, marginBottom: 4 },
  emptyText: { fontSize: 14, color: Colors.textLight, textAlign: 'center' },
  loadingText: { marginTop: 12, fontSize: 14, color: Colors.textLight },
  footerLoader: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', paddingVertical: 16, gap: 8 },
  footerText: { fontSize: 13, color: Colors.textLight },
  loadMoreButton: { alignItems: 'center', paddingVertical: 14 },
  loadMoreText: { fontSize: 14, fontWeight: '600', color: Colors.primary },
});