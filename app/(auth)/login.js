// ============================================================
// BrickChad - Écran de connexion / inscription
// Authentification par SMS (OTP) via Supabase Auth
// ============================================================
import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  TouchableOpacity,
  SafeAreaView,
  StatusBar,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  Alert,
  Keyboard,
} from 'react-native';
import { router } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase } from '../../supabase';
import Colors from '../../constants/Colors';

// ---------------------------------------------------------------
// Écran de connexion
// ---------------------------------------------------------------
export default function LoginScreen() {
  // --- État du formulaire ---
  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState(['', '', '', '', '', '']);
  const [step, setStep] = useState('phone'); // 'phone' | 'otp'
  const [loading, setLoading] = useState(false);
  const [resendTimer, setResendTimer] = useState(0);

  // --- Refs pour les champs OTP ---
  const otpRefs = useRef([]);

  // --- Timer pour le renvoi du code ---
  useEffect(() => {
    let interval;
    if (resendTimer > 0) {
      interval = setInterval(() => {
        setResendTimer((prev) => prev - 1);
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [resendTimer]);

  // ---------------------------------------------------------------
  // Formate le numéro de téléphone (supprime tout sauf + et chiffres)
  // ---------------------------------------------------------------
  const formatPhone = (text) => {
    // Garde uniquement +, chiffres
    const cleaned = text.replace(/[^0-9+]/g, '');
    // Limite à 15 caractères (format international max)
    return cleaned.slice(0, 15);
  };

  // ---------------------------------------------------------------
  // Étape 1 : Envoi du code OTP par SMS
  // ---------------------------------------------------------------
  const handleSendOtp = async () => {
    Keyboard.dismiss();

    // Validation basique
    const cleanedPhone = phone.replace(/\s/g, '');
    if (cleanedPhone.length < 8) {
      Alert.alert(
        'Numéro invalide',
        'Veuillez entrer un numéro de téléphone valide au format international (ex: +235XXXXXXXXX).'
      );
      return;
    }

    setLoading(true);
    try {
      const { error } = await supabase.auth.signInWithOtp({
        phone: cleanedPhone,
      });

      if (error) {
        Alert.alert('Erreur', error.message);
        return;
      }

      // Passage à l'étape OTP
      setStep('otp');
      setResendTimer(60); // 60 secondes avant renvoi
      Alert.alert(
        'Code envoyé !',
        `Un code de vérification à 6 chiffres a été envoyé au ${cleanedPhone}.`
      );
    } catch (err) {
      Alert.alert('Erreur réseau', 'Impossible de contacter le serveur. Vérifiez votre connexion.');
    } finally {
      setLoading(false);
    }
  };

  // ---------------------------------------------------------------
  // Gestion de la saisie des chiffres OTP
  // ---------------------------------------------------------------
  const handleOtpChange = (text, index) => {
    // Ne garder que les chiffres
    const digit = text.replace(/[^0-9]/g, '').slice(-1);

    const newOtp = [...otp];
    newOtp[index] = digit;
    setOtp(newOtp);

    // Passer automatiquement au champ suivant
    if (digit && index < 5) {
      otpRefs.current[index + 1]?.focus();
    }
  };

  const handleOtpKeyPress = (key, index) => {
    // Revenir au champ précédent sur backspace
    if (key === 'Backspace' && !otp[index] && index > 0) {
      otpRefs.current[index - 1]?.focus();
    }
  };

  // ---------------------------------------------------------------
  // Étape 2 : Vérification du code OTP
  // ---------------------------------------------------------------
  const handleVerifyOtp = async () => {
    Keyboard.dismiss();

    const otpCode = otp.join('');
    if (otpCode.length !== 6) {
      Alert.alert('Code incomplet', 'Veuillez entrer les 6 chiffres du code reçu par SMS.');
      return;
    }

    setLoading(true);
    try {
      const cleanedPhone = phone.replace(/\s/g, '');
      const { error } = await supabase.auth.verifyOtp({
        phone: cleanedPhone,
        token: otpCode,
        type: 'sms',
      });

      if (error) {
        Alert.alert('Code invalide', error.message);
        return;
      }

      // ---------------------------------------------------------------
      // Connexion réussie → upsert du profil avec le rôle onboarding
      // ---------------------------------------------------------------
      await upsertUserProfile();

      // Redirection vers l'application principale
      router.replace('/(tabs)');
    } catch (err) {
      Alert.alert('Erreur réseau', 'Impossible de vérifier le code. Vérifiez votre connexion.');
    } finally {
      setLoading(false);
    }
  };

  // ---------------------------------------------------------------
  // Upsert du profil utilisateur avec le rôle choisi à l'onboarding
  // ---------------------------------------------------------------
  const upsertUserProfile = async () => {
    try {
      // Récupérer l'utilisateur connecté
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        console.error('Aucun utilisateur connecté après vérification OTP');
        return;
      }

      // Récupérer le rôle choisi à l'onboarding
      const onboardingRole = await AsyncStorage.getItem('onboarding_role');
      const role = onboardingRole || 'acheteur'; // fallback

      // Nettoyer les données onboarding
      await AsyncStorage.multiRemove(['onboarding_role', 'onboarding_completed']);

      // Insérer ou mettre à jour le profil
      const { error } = await supabase.from('profiles').upsert(
        {
          id: user.id,
          email: user.email || '',
          full_name: user.user_metadata?.full_name || 'Utilisateur',
          phone: user.phone || phone.replace(/\s/g, ''),
          role: role,
          push_token: null,
        },
        { onConflict: 'id' }
      );

      if (error) {
        console.error('Erreur lors de la mise à jour du profil :', error.message);
      }
    } catch (err) {
      console.error('Erreur upsert profil :', err);
    }
  };

  // ---------------------------------------------------------------
  // Renvoi du code OTP
  // ---------------------------------------------------------------
  const handleResendOtp = async () => {
    if (resendTimer > 0) return;

    setLoading(true);
    try {
      const cleanedPhone = phone.replace(/\s/g, '');
      const { error } = await supabase.auth.signInWithOtp({
        phone: cleanedPhone,
      });

      if (error) {
        Alert.alert('Erreur', error.message);
        return;
      }

      setResendTimer(60);
      Alert.alert('Code renvoyé !', 'Un nouveau code de vérification vous a été envoyé.');
    } catch (err) {
      Alert.alert('Erreur réseau', 'Impossible de renvoyer le code.');
    } finally {
      setLoading(false);
    }
  };

  // ---------------------------------------------------------------
  // Retour à l'étape du numéro de téléphone
  // ---------------------------------------------------------------
  const handleBackToPhone = () => {
    setStep('phone');
    setOtp(['', '', '', '', '', '']);
  };

  // ---------------------------------------------------------------
  // Rendu
  // ---------------------------------------------------------------
  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor={Colors.background} />

      <KeyboardAvoidingView
        style={styles.inner}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        {/* ---------- Logo / Titre ---------- */}
        <View style={styles.header}>
          <Text style={styles.logo}>🧱</Text>
          <Text style={styles.title}>BrickChad</Text>
          <Text style={styles.subtitle}>
            {step === 'phone'
              ? 'Connectez-vous pour acheter ou vendre des briques'
              : 'Entrez le code reçu par SMS'}
          </Text>
        </View>

        {/* ---------- Étape 1 : Saisie du téléphone ---------- */}
        {step === 'phone' && (
          <View style={styles.form}>
            <View style={styles.inputGroup}>
              <Text style={styles.label}>Numéro de téléphone</Text>
              <TextInput
                style={styles.phoneInput}
                placeholder="+235 XX XX XX XX"
                placeholderTextColor={Colors.textLight}
                value={phone}
                onChangeText={(text) => setPhone(formatPhone(text))}
                keyboardType="phone-pad"
                autoComplete="tel"
                textContentType="telephoneNumber"
                editable={!loading}
              />
              <Text style={styles.hint}>
                Format international : +235 suivi de votre numéro
              </Text>
            </View>

            <TouchableOpacity
              style={[styles.primaryButton, loading && styles.buttonDisabled]}
              onPress={handleSendOtp}
              disabled={loading}
              activeOpacity={0.85}
            >
              {loading ? (
                <ActivityIndicator color={Colors.white} size="small" />
              ) : (
                <Text style={styles.primaryButtonText}>
                  Recevoir le code par SMS
                </Text>
              )}
            </TouchableOpacity>
          </View>
        )}

        {/* ---------- Étape 2 : Saisie du code OTP ---------- */}
        {step === 'otp' && (
          <View style={styles.form}>
            <View style={styles.inputGroup}>
              <Text style={styles.label}>Code de vérification</Text>
              <Text style={styles.otpSentTo}>
                Envoyé au {phone.replace(/\s/g, '')}
              </Text>

              {/* 6 champs OTP */}
              <View style={styles.otpContainer}>
                {otp.map((digit, index) => (
                  <TextInput
                    key={index}
                    ref={(ref) => (otpRefs.current[index] = ref)}
                    style={[
                      styles.otpInput,
                      digit ? styles.otpInputFilled : null,
                    ]}
                    value={digit}
                    onChangeText={(text) => handleOtpChange(text, index)}
                    onKeyPress={({ nativeEvent }) =>
                      handleOtpKeyPress(nativeEvent.key, index)
                    }
                    keyboardType="number-pad"
                    maxLength={1}
                    editable={!loading}
                    selectTextOnFocus
                  />
                ))}
              </View>
            </View>

            <TouchableOpacity
              style={[styles.primaryButton, loading && styles.buttonDisabled]}
              onPress={handleVerifyOtp}
              disabled={loading}
              activeOpacity={0.85}
            >
              {loading ? (
                <ActivityIndicator color={Colors.white} size="small" />
              ) : (
                <Text style={styles.primaryButtonText}>Se connecter</Text>
              )}
            </TouchableOpacity>

            {/* Renvoi du code */}
            <TouchableOpacity
              style={styles.resendButton}
              onPress={handleResendOtp}
              disabled={resendTimer > 0 || loading}
              activeOpacity={0.7}
            >
              <Text
                style={[
                  styles.resendText,
                  resendTimer > 0 && styles.resendTextDisabled,
                ]}
              >
                {resendTimer > 0
                  ? `Renvoyer le code dans ${resendTimer}s`
                  : 'Renvoyer le code'}
              </Text>
            </TouchableOpacity>

            {/* Modifier le numéro */}
            <TouchableOpacity
              style={styles.backButton}
              onPress={handleBackToPhone}
              disabled={loading}
              activeOpacity={0.7}
            >
              <Text style={styles.backText}>Modifier le numéro</Text>
            </TouchableOpacity>
          </View>
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

// ---------------------------------------------------------------
// Styles
// ---------------------------------------------------------------
const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  inner: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 28,
  },

  // --- Header ---
  header: {
    alignItems: 'center',
    marginBottom: 40,
  },
  logo: {
    fontSize: 64,
    marginBottom: 8,
  },
  title: {
    fontSize: 32,
    fontWeight: '800',
    color: Colors.textDark,
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 15,
    color: Colors.textLight,
    textAlign: 'center',
    lineHeight: 22,
    paddingHorizontal: 16,
  },

  // --- Formulaire ---
  form: {
    gap: 20,
  },
  inputGroup: {
    gap: 8,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.textDark,
    marginLeft: 4,
  },
  hint: {
    fontSize: 12,
    color: Colors.textLight,
    marginLeft: 4,
  },

  // --- Champ téléphone ---
  phoneInput: {
    backgroundColor: Colors.white,
    borderWidth: 1.5,
    borderColor: Colors.border,
    borderRadius: 14,
    paddingHorizontal: 18,
    paddingVertical: 16,
    fontSize: 17,
    color: Colors.textDark,
    fontWeight: '500',
  },

  // --- Champs OTP ---
  otpSentTo: {
    fontSize: 13,
    color: Colors.textLight,
    marginLeft: 4,
    marginBottom: 4,
  },
  otpContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
  },
  otpInput: {
    flex: 1,
    aspectRatio: 1,
    backgroundColor: Colors.white,
    borderWidth: 1.5,
    borderColor: Colors.border,
    borderRadius: 12,
    textAlign: 'center',
    fontSize: 22,
    fontWeight: '700',
    color: Colors.textDark,
  },
  otpInputFilled: {
    borderColor: Colors.primary,
    backgroundColor: '#FFF5F0',
  },

  // --- Bouton principal ---
  primaryButton: {
    backgroundColor: Colors.primary,
    paddingVertical: 16,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 54,
    shadowColor: Colors.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 6,
  },
  primaryButtonText: {
    fontSize: 17,
    fontWeight: '700',
    color: Colors.white,
  },
  buttonDisabled: {
    opacity: 0.7,
  },

  // --- Renvoi ---
  resendButton: {
    alignItems: 'center',
    paddingVertical: 8,
  },
  resendText: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.primary,
  },
  resendTextDisabled: {
    color: Colors.textLight,
  },

  // --- Retour ---
  backButton: {
    alignItems: 'center',
    paddingVertical: 4,
  },
  backText: {
    fontSize: 14,
    color: Colors.textLight,
    textDecorationLine: 'underline',
  },
});