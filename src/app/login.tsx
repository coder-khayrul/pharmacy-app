import { Link, router, useLocalSearchParams } from "expo-router";
import { useEffect, useRef, useState } from "react";
import {
    Animated,
    Easing,
    KeyboardAvoidingView,
    Platform,
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    View,
} from "react-native";

import { FormToast, PasswordField } from "@/components/auth-ui";
import { AppPalette as palette } from "@/constants/theme";
import { authenticate, requestPasswordReset } from "@/lib/auth";

export default function LoginScreen() {
  const { medicineId, guestAction, guestIntentId } = useLocalSearchParams<{
    medicineId?: string;
    guestAction?: string;
    guestIntentId?: string;
  }>();
  const rise = useRef(new Animated.Value(28)).current;
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [toast, setToast] = useState("");
  const [toastKind, setToastKind] = useState<"error" | "success">("error");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const returnToShop = guestAction && guestIntentId
    ? {
        pathname: "/shop" as const,
        params: {
          guestAction,
          guestIntentId,
          ...(medicineId ? { medicineId } : {}),
        },
      }
    : null;

  useEffect(() => {
    Animated.timing(rise, {
      toValue: 0,
      duration: 500,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [rise]);

  return (
    <KeyboardAvoidingView
      style={styles.screen}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <FormToast message={toast} kind={toastKind} onDismiss={() => setToast("")} />
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
      >
        <Animated.View
          style={[styles.card, { transform: [{ translateY: rise }] }]}
        >
          <View style={styles.brandRow}>
            <View style={styles.logoBadge}>
              <View style={styles.logoPill}>
                <View style={styles.logoBody} />
                <View style={styles.logoCrossH} />
                <View style={styles.logoCrossV} />
              </View>
            </View>
            <Text style={styles.brand}>PharmaCare</Text>
          </View>

          <Text style={styles.header}>Welcome back</Text>
          <Text style={styles.subheader}>
            Login to continue your pharmacy workflow
          </Text>

          <View style={styles.formGroup}>
            <Text style={styles.label}>Username or email</Text>
            <TextInput
              style={styles.input}
              placeholder="Enter your email"
              placeholderTextColor={palette.muted}
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="email-address"
              autoComplete="email"
              value={email}
              onChangeText={setEmail}
            />
          </View>

          <PasswordField label="Password" placeholder="Enter your password" value={password} onChangeText={setPassword} autoComplete="current-password" />

          <View style={styles.rowBetween}>
            <View style={styles.checkWrap}>
              <View style={styles.checkbox} />
              <Text style={styles.checkText}>Remember me</Text>
            </View>
            <Pressable
              accessibilityRole="button"
              disabled={isSubmitting}
              onPress={async () => {
                setToast("");
                setToastKind("error");
                if (!/^\S+@\S+\.\S+$/.test(email.trim())) {
                  setToast("Enter your email address first to reset your password.");
                  return;
                }
                setIsSubmitting(true);
                try {
                  await requestPasswordReset(email.trim().toLowerCase());
                  setToastKind("success");
                  setToast("If an account exists for this email, a password reset link has been sent.");
                } catch (resetError) {
                  setToastKind("error");
                  setToast(resetError instanceof Error ? resetError.message : "Unable to send a reset email.");
                } finally {
                  setIsSubmitting(false);
                }
              }}
            >
              <Text style={styles.linkText}>Forgot password?</Text>
            </Pressable>
          </View>

          <Pressable
            style={[styles.primaryButton, isSubmitting && styles.disabledButton]}
            disabled={isSubmitting}
            onPress={async () => {
              setToast("");
              setToastKind("error");
              if (!email.trim()) {
                setToast("Enter your email address.");
                return;
              }
              if (!/^\S+@\S+\.\S+$/.test(email.trim())) {
                setToast("Enter a valid email address.");
                return;
              }
              if (!password) {
                setToast("Enter your password.");
                return;
              }
              setIsSubmitting(true);
              try {
                const user = await authenticate(email.trim().toLowerCase(), password);
                router.replace(
                  (user.role === "customer" && returnToShop
                    ? returnToShop
                    : user.role === "customer"
                      ? "/customer-dashboard"
                      : "/dashboard") as never,
                );
              } catch (submitError) {
                setToast(submitError instanceof Error ? submitError.message : "Unable to log in.");
              } finally {
                setIsSubmitting(false);
              }
            }}
          >
            <Text style={styles.primaryButtonText}>{isSubmitting ? "Logging in..." : "Login"}</Text>
          </Pressable>

          <View style={styles.dividerRow}>
            <View style={styles.divider} />
            <Text style={styles.dividerText}>or continue with</Text>
            <View style={styles.divider} />
          </View>

          <View style={styles.socialRow}>
            <Pressable style={styles.socialButton}>
              <Text style={styles.socialText}>Google</Text>
            </Pressable>
            <Pressable style={styles.socialButton}>
              <Text style={styles.socialText}>Apple</Text>
            </Pressable>
          </View>

          <View style={styles.footerRow}>
            <Text style={styles.footerText}>Don’t have an account?</Text>
            <Link
              href={returnToShop
                ? { pathname: "/signup", params: returnToShop.params }
                : "/signup"}
              asChild
            >
              <Pressable>
                <Text style={styles.footerLink}>Sign up</Text>
              </Pressable>
            </Link>
          </View>
        </Animated.View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: palette.background,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: 24,
    paddingTop: 60,
    paddingBottom: 36,
    justifyContent: "center",
  },
  card: {
    backgroundColor: palette.white,
    borderRadius: 32,
    paddingHorizontal: 22,
    paddingTop: 26,
    paddingBottom: 24,
    shadowColor: palette.shadow,
    shadowOffset: { width: 0, height: 18 },
    shadowOpacity: 0.18,
    shadowRadius: 22,
    elevation: 10,
  },
  brandRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 10,
    gap: 10,
  },
  logoBadge: {
    width: 52,
    height: 52,
    borderRadius: 18,
    backgroundColor: palette.greenPastel,
    alignItems: "center",
    justifyContent: "center",
  },
  logoPill: {
    width: 30,
    height: 24,
    borderRadius: 15,
    backgroundColor: palette.emerald,
    borderWidth: 4,
    borderColor: "#f5fffb",
    transform: [{ rotate: "-28deg" }],
    justifyContent: "center",
    alignItems: "center",
  },
  logoBody: {
    width: 14,
    height: 10,
    borderRadius: 8,
    backgroundColor: "#ffffff",
    position: "absolute",
  },
  logoCrossH: {
    width: 12,
    height: 4,
    backgroundColor: "#ffffff",
    borderRadius: 3,
    position: "absolute",
  },
  logoCrossV: {
    width: 4,
    height: 12,
    backgroundColor: "#ffffff",
    borderRadius: 3,
    position: "absolute",
  },
  brand: {
    fontSize: 30,
    fontWeight: "800",
    color: palette.emeraldDark,
    letterSpacing: -0.7,
  },
  header: {
    fontSize: 32,
    fontWeight: "800",
    color: palette.text,
    textAlign: "center",
    marginTop: 8,
  },
  subheader: {
    fontSize: 15,
    color: palette.muted,
    textAlign: "center",
    marginTop: 8,
    marginBottom: 24,
  },
  formGroup: {
    marginBottom: 16,
  },
  label: {
    color: palette.text,
    fontSize: 13,
    fontWeight: "700",
    marginBottom: 8,
  },
  input: {
    backgroundColor: "#f5faf7",
    borderWidth: 1,
    borderColor: palette.border,
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 14,
    fontSize: 15,
    color: palette.text,
  },
  rowBetween: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 2,
    marginBottom: 22,
  },
  checkWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  checkbox: {
    width: 18,
    height: 18,
    borderRadius: 6,
    backgroundColor: palette.emeraldSoft,
    borderWidth: 1,
    borderColor: palette.emerald,
  },
  checkText: {
    color: palette.muted,
    fontSize: 13,
    fontWeight: "600",
  },
  linkText: {
    color: palette.emeraldDark,
    fontWeight: "700",
    fontSize: 13,
  },
  primaryButton: {
    backgroundColor: palette.emerald,
    borderRadius: 18,
    paddingVertical: 16,
    alignItems: "center",
    shadowColor: palette.emerald,
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.2,
    shadowRadius: 18,
    elevation: 8,
  },
  primaryButtonText: {
    color: palette.white,
    fontSize: 17,
    fontWeight: "800",
  },
  disabledButton: {
    opacity: 0.65,
  },
  errorText: {
    color: "#c0392b",
    fontSize: 13,
    marginBottom: 12,
    textAlign: "center",
  },
  dividerRow: {
    flexDirection: "row",
    alignItems: "center",
    marginVertical: 24,
  },
  divider: {
    flex: 1,
    height: 1,
    backgroundColor: "#dfeee7",
  },
  dividerText: {
    marginHorizontal: 12,
    color: palette.muted,
    fontSize: 12,
    fontWeight: "700",
  },
  socialRow: {
    flexDirection: "row",
    gap: 12,
  },
  socialButton: {
    flex: 1,
    backgroundColor: "#f4faf7",
    borderWidth: 1,
    borderColor: palette.border,
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: "center",
  },
  socialText: {
    color: palette.text,
    fontWeight: "700",
    fontSize: 14,
  },
  footerRow: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    marginTop: 22,
    gap: 6,
  },
  footerText: {
    color: palette.muted,
    fontSize: 14,
  },
  footerLink: {
    color: palette.emeraldDark,
    fontWeight: "800",
    fontSize: 14,
  },
});
