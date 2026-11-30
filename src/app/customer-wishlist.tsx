import { router } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";

import { AppIcon } from "@/components/app-icon";
import { RoleGuard } from "@/components/role-guard";
import { useCart } from "@/context/cart-context";
import { getShopMedicines, type ShopMedicine } from "@/lib/api";
import type { UserRole } from "@/lib/auth";

const customerRoles: UserRole[] = ["customer"];

const getPrice = (medicine: ShopMedicine) => {
  for (const key of ["price", "sellingPrice", "salePrice", "unitPrice"]) {
    const value = medicine[key];
    const price = typeof value === "number" ? value : typeof value === "string" ? Number(value) : NaN;
    if (Number.isFinite(price) && price > 0) return price;
  }
  return null;
};

function CustomerWishlist() {
  const { cart, customerStateLoaded, persistenceError, toggleWishlist, updateQuantity, wishlist } = useCart();
  const [medicines, setMedicines] = useState<ShopMedicine[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reloadCount, setReloadCount] = useState(0);

  useEffect(() => {
    let active = true;
    void getShopMedicines()
      .then((catalog) => {
        if (active) setMedicines(catalog);
      })
      .catch((loadError: unknown) => {
        if (active) setError(loadError instanceof Error ? loadError.message : "Unable to load medicines.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [reloadCount]);

  const wishlistItems = useMemo(
    () => [...wishlist].flatMap((medicineId) => {
      const medicine = medicines.find((item) => item.id === medicineId);
      return medicine ? [medicine] : [];
    }),
    [medicines, wishlist],
  );
  const unavailableIds = useMemo(
    () => [...wishlist].filter((medicineId) => !medicines.some((item) => item.id === medicineId)),
    [medicines, wishlist],
  );

  return (
    <SafeAreaView style={styles.screen}>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <View style={styles.shell}>
          <View style={styles.header}>
            <Pressable accessibilityRole="button" accessibilityLabel="Back to dashboard" onPress={() => router.back()} style={styles.headerButton}>
              <AppIcon name="ArrowLeft" size={18} color={colors.green} />
            </Pressable>
            <Text style={styles.brand}>Wishlist products</Text>
            <View style={styles.headerButton} />
          </View>

          <View style={styles.content}>
            <Text style={styles.title}>Saved medicines</Text>
            <Text style={styles.subtitle}>Your wishlist is saved to your customer account.</Text>

            {persistenceError ? (
              <Text accessibilityRole="alert" style={styles.error}>{persistenceError}</Text>
            ) : null}
            {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}

            {loading || !customerStateLoaded ? (
              <View style={styles.stateCard}>
                <ActivityIndicator color={colors.green} />
                <Text style={styles.stateCopy}>Loading saved products…</Text>
              </View>
            ) : error && medicines.length === 0 ? (
              <View style={styles.stateCard}>
                <Text style={styles.stateCopy}>{error}</Text>
                <Pressable onPress={() => setReloadCount((count) => count + 1)} style={styles.primaryButton}>
                  <Text style={styles.primaryButtonText}>Try again</Text>
                </Pressable>
              </View>
            ) : wishlist.size === 0 ? (
              <View style={styles.stateCard}>
                <AppIcon name="Heart" size={25} color={colors.green} />
                <Text style={styles.emptyTitle}>Your wishlist is empty</Text>
                <Text style={styles.stateCopy}>Save medicines from the shop and they will appear here.</Text>
                <Pressable onPress={() => router.push("/shop")} style={styles.primaryButton}>
                  <Text style={styles.primaryButtonText}>Browse medicines</Text>
                </Pressable>
              </View>
            ) : wishlistItems.length === 0 && unavailableIds.length > 0 ? (
              <View style={styles.stateCard}>
                <Text style={styles.emptyTitle}>Saved products are no longer in the catalog</Text>
                <Text style={styles.stateCopy}>Remove unavailable products from your wishlist to clear them.</Text>
                {unavailableIds.map((medicineId) => (
                  <Pressable
                    key={medicineId}
                    onPress={() => toggleWishlist(medicineId)}
                    style={styles.removeButton}
                  >
                    <Text style={styles.removeButtonText}>Remove saved item</Text>
                  </Pressable>
                ))}
              </View>
            ) : (
              wishlistItems.map((medicine) => {
                const price = getPrice(medicine);
                const quantity = cart[medicine.id] || 0;
                return (
                  <View key={medicine.id} style={styles.productCard}>
                    <View style={styles.productIcon}>
                      <AppIcon name="Pill" size={18} color={colors.green} />
                    </View>
                    <View style={styles.productCopy}>
                      <Text style={styles.productName}>{medicine.name}</Text>
                      <Text style={styles.productMeta}>
                        {price === null ? "Price unavailable" : `৳ ${price.toFixed(2)}`}
                        {" · "}
                        {medicine.inStock ? "In stock" : "Out of stock"}
                      </Text>
                      {quantity > 0 ? (
                        <Text style={styles.productMeta}>In cart: {quantity}</Text>
                      ) : null}
                    </View>
                    <View style={styles.productActions}>
                      <Pressable
                        accessibilityRole="button"
                        disabled={!medicine.inStock || !customerStateLoaded}
                        onPress={() => updateQuantity(medicine.id, 1)}
                        style={[styles.addButton, (!medicine.inStock || !customerStateLoaded) && styles.disabledButton]}
                      >
                        <Text style={styles.addButtonText}>Add to cart</Text>
                      </Pressable>
                      <Pressable
                        accessibilityRole="button"
                        onPress={() => toggleWishlist(medicine.id)}
                        style={styles.removeButton}
                      >
                        <Text style={styles.removeButtonText}>Remove</Text>
                      </Pressable>
                    </View>
                  </View>
                );
              })
            )}

            {wishlistItems.length > 0 ? (
              <Pressable onPress={() => router.push("/shop")} style={styles.secondaryButton}>
                <Text style={styles.secondaryButtonText}>Continue shopping</Text>
              </Pressable>
            ) : null}
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

export default function CustomerWishlistScreen() {
  return <RoleGuard allowedRoles={customerRoles} render={() => <CustomerWishlist />} />;
}

const colors = {
  background: "#f3fbf7",
  white: "#ffffff",
  text: "#123129",
  muted: "#668179",
  border: "#e0eee8",
  green: "#087457",
  mint: "#eafaf3",
  red: "#a42d25",
};

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  scrollContent: { flexGrow: 1, alignItems: "center", paddingBottom: 30 },
  shell: { width: "100%", maxWidth: 850, flex: 1 },
  header: {
    minHeight: 64,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    backgroundColor: colors.white,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  headerButton: { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
  brand: { color: colors.text, fontSize: 16, fontWeight: "800" },
  content: { padding: 20 },
  title: { color: colors.text, fontSize: 25, fontWeight: "800" },
  subtitle: { marginTop: 6, marginBottom: 18, color: colors.muted, fontSize: 13 },
  stateCard: {
    minHeight: 180,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 14,
    padding: 22,
    backgroundColor: colors.white,
  },
  stateCopy: { marginTop: 10, color: colors.muted, fontSize: 13, lineHeight: 19, textAlign: "center" },
  emptyTitle: { marginTop: 12, color: colors.text, fontSize: 16, fontWeight: "800", textAlign: "center" },
  error: { marginBottom: 12, color: colors.red, fontSize: 12, lineHeight: 18 },
  productCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginBottom: 11,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 13,
    padding: 14,
    backgroundColor: colors.white,
  },
  productIcon: { width: 38, height: 38, alignItems: "center", justifyContent: "center", borderRadius: 11, backgroundColor: colors.mint },
  productCopy: { flex: 1 },
  productName: { color: colors.text, fontSize: 13, fontWeight: "800" },
  productMeta: { marginTop: 4, color: colors.muted, fontSize: 11 },
  productActions: { alignItems: "flex-end", gap: 5 },
  addButton: { borderRadius: 7, paddingHorizontal: 9, paddingVertical: 7, backgroundColor: colors.green },
  addButtonText: { color: colors.white, fontSize: 10, fontWeight: "800" },
  removeButton: { paddingHorizontal: 8, paddingVertical: 5 },
  removeButtonText: { color: colors.red, fontSize: 10, fontWeight: "700" },
  disabledButton: { opacity: 0.55 },
  primaryButton: { minHeight: 42, justifyContent: "center", marginTop: 15, borderRadius: 9, paddingHorizontal: 15, backgroundColor: colors.green },
  primaryButtonText: { color: colors.white, fontSize: 12, fontWeight: "800" },
  secondaryButton: { minHeight: 44, alignItems: "center", justifyContent: "center", marginTop: 5, borderWidth: 1, borderColor: colors.green, borderRadius: 9, backgroundColor: colors.white },
  secondaryButtonText: { color: colors.green, fontSize: 12, fontWeight: "800" },
});
