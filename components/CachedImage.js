// ============================================================
// BrickChad - Composant d'image avec cache
// Optimisé pour les performances avec placeholder
// ============================================================
import React, { useState } from 'react';
import { Image, View, ActivityIndicator, StyleSheet } from 'react-native';
import Colors from '../constants/Colors';

// Cache simple en mémoire
const imageCache = new Set();

/**
 * CachedImage - Image avec état de chargement et cache
 * Props : source, style, resizeMode, placeholderColor
 */
const CachedImage = ({ 
  uri, 
  style, 
  resizeMode = 'cover', 
  placeholderColor = Colors.border,
  width,
  height,
}) => {
  const [loaded, setLoaded] = useState(imageCache.has(uri));
  const [error, setError] = useState(false);

  const handleLoad = () => {
    if (uri) imageCache.add(uri);
    setLoaded(true);
  };

  if (!uri) {
    return (
      <View style={[styles.placeholder, style, { backgroundColor: placeholderColor }]}>
        <ActivityIndicator size="small" color={Colors.textLight} />
      </View>
    );
  }

  if (error) {
    return (
      <View style={[styles.placeholder, style, { backgroundColor: placeholderColor }]}>
        <ActivityIndicator size="small" color={Colors.textLight} />
      </View>
    );
  }

  return (
    <View style={style}>
      {!loaded && (
        <View style={[styles.placeholder, StyleSheet.absoluteFill, { backgroundColor: placeholderColor }]}>
          <ActivityIndicator size="small" color={Colors.textLight} />
        </View>
      )}
      <Image
        source={{ uri, cache: 'force-cache' }}
        style={[style, !loaded && styles.hidden]}
        resizeMode={resizeMode}
        onLoad={handleLoad}
        onError={() => setError(true)}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  placeholder: {
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
  },
  hidden: {
    opacity: 0,
    position: 'absolute',
  },
});

export default React.memo(CachedImage);