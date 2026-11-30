import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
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
import { auth } from "@/Firebase/firebase.init";
import { getCheckoutOrders, type CheckoutOrder } from "@/lib/api";
import type { UserRole } from "@/lib/auth";

const customerRoles: UserRole[] = ["customer"];

const formatDate = (value: string) => {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Date unavailable" : date.toLocaleString();
};

const formatStatus = (value: string) =>
  value.replace(/_/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase());

function CustomerOrders() {
  const [orders, setOrders] = useState<CheckoutOrder[]>([]);
  const [page, setPage] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState("");

  const loadOrders = useCallback(async (targetPage = 0) => {
    const append = targetPage > 0;
    if (!auth.currentUser) {
      setError("Sign in to view your order history.");
      setLoading(false);
      return;
    }

    setError("");
    if (append) setLoadingMore(true);
    else setLoading(true);
    try {
      const result = await getCheckoutOrders(await auth.currentUser.getIdToken(), targetPage);
      setOrders((current) => append ? [...current, ...result.orders] : result.orders);
      setPage(targetPage);
      setHasMore(result.hasMore);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Unable to load your order history.");
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  }, []);

  useFocusEffect(useCallback(() => {
    void loadOrders();
  }, [loadOrders]));

  return (
    <SafeAreaView style={styles.screen}>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <View style={styles.shell}>
          <View style={styles.header}>
            <Pressable accessibilityRole="button" accessibilityLabel="Back to dashboard" onPress={() => router.back()} style={styles.headerButton}>
              <AppIcon name="ArrowLeft" size={18} color={colors.green} />
            </Pressable>
            <Text style={styles.brand}>Order history</Text>
            <Pressable accessibilityRole="button" accessibilityLabel="Refresh order history" onPress={() => void loadOrders()} style={styles.headerButton}>
              <Text style={styles.refreshText}>Refresh</Text>
            </Pressable>
          </View>

          <View style={styles.content}>
            <Text style={styles.title}>Your orders</Text>
            <Text style={styles.subtitle}>Review order status and open an itemized invoice.</Text>

            {loading ? (
              <View style={styles.stateCard}>
                <ActivityIndicator color={colors.green} />
                <Text style={styles.stateCopy}>Loading your orders…</Text>
              </View>
            ) : error && orders.length === 0 ? (
              <View style={styles.stateCard}>
                <Text style={styles.error}>{error}</Text>
                <Pressable onPress={() => void loadOrders()} style={styles.primaryButton}>
                  <Text style={styles.primaryButtonText}>Try again</Text>
                </Pressable>
              </View>
            ) : orders.length === 0 ? (
              <View style={styles.stateCard}>
                <AppIcon name="ClipboardList" size={26} color={colors.green} />
                <Text style={styles.emptyTitle}>No orders yet</Text>
                <Text style={styles.stateCopy}>Your orders and invoices will appear here after checkout.</Text>
                <Pressable onPress={() => router.push("/shop")} style={styles.primaryButton}>
                  <Text style={styles.primaryButtonText}>Browse medicines</Text>
                </Pressable>
              </View>
            ) : (
              <>
                {orders.map((order) => {
                  const shortItems = order.items.slice(0, 2)
                    .map((item) => `${item.name} × ${item.quantity}`)
                    .join(", ");
                  const remainingItems = Math.max(0, order.items.length - 2);
                  return (
                    <View key={order.id} style={styles.orderCard}>
                      <View style={styles.orderHeader}>
                        <View style={styles.orderIdentity}>
                          <Text style={styles.orderNumber}>Order #{order.id.slice(-8).toUpperCase()}</Text>
                          <Text style={styles.date}>{formatDate(order.createdAt)}</Text>
                        </View>
                        <View style={styles.statusBadge}>
                          <Text style={styles.statusText}>{formatStatus(order.paymentStatus)}</Text>
                        </View>
                      </View>
                      <Text style={styles.itemSummary} numberOfLines={2}>
                        {shortItems || "Order items unavailable"}
                        {remainingItems > 0 ? ` and ${remainingItems} more` : ""}
                      </Text>
                      <Text style={styles.orderMeta}>
                        {formatStatus(order.paymentMethod)} · {formatStatus(order.fulfillmentStatus)}
                      </Text>
                      {order.discount ? (
                        <Text style={styles.discount}>20% offer: −৳ {order.discount.toFixed(2)}</Text>
                      ) : null}
                      <View style={styles.orderFooter}>
                        <Text style={styles.total}>৳ {order.total.toFixed(2)}</Text>
                        <Pressable
                          accessibilityRole="button"
                          onPress={() => router.push({
                            pathname: "/checkout-result",
                            params: { orderId: order.id, from: "orders" },
                          })}
                          style={styles.invoiceButton}
                        >
                          <Text style={styles.invoiceButtonText}>View invoice</Text>
                        </Pressable>
                      </View>
                    </View>
                  );
                })}
                {error ? <Text style={styles.error}>{error}</Text> : null}
                {hasMore ? (
                  <Pressable
                    accessibilityRole="button"
                    disabled={loadingMore}
                    onPress={() => void loadOrders(page + 1)}
                    style={[styles.secondaryButton, loadingMore && styles.disabledButton]}
                  >
                    {loadingMore
                      ? <ActivityIndicator color={colors.green} />
                      : <Text style={styles.secondaryButtonText}>Load more orders</Text>}
                  </Pressable>
                ) : null}
              </>
            )}
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

export default function CustomerOrdersScreen() {
  return <RoleGuard allowedRoles={customerRoles} render={() => <CustomerOrders />} />;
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
  refreshText: { color: colors.green, fontSize: 11, fontWeight: "800" },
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
  emptyTitle: { marginTop: 12, color: colors.text, fontSize: 16, fontWeight: "800" },
  error: { marginTop: 10, color: colors.red, fontSize: 13, lineHeight: 19 },
  orderCard: {
    marginBottom: 12,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 14,
    padding: 16,
    backgroundColor: colors.white,
  },
  orderHeader: { flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", gap: 12 },
  orderIdentity: { flex: 1 },
  orderNumber: { color: colors.text, fontSize: 14, fontWeight: "800" },
  date: { marginTop: 5, color: colors.muted, fontSize: 11 },
  statusBadge: { borderRadius: 12, paddingHorizontal: 9, paddingVertical: 5, backgroundColor: colors.mint },
  statusText: { color: colors.green, fontSize: 10, fontWeight: "800" },
  itemSummary: { marginTop: 13, color: colors.text, fontSize: 12, lineHeight: 18 },
  orderMeta: { marginTop: 6, color: colors.muted, fontSize: 11 },
  discount: { marginTop: 10, color: colors.green, fontSize: 12, fontWeight: "700" },
  orderFooter: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 13,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: 12,
  },
  total: { color: colors.green, fontSize: 16, fontWeight: "800" },
  invoiceButton: { borderRadius: 8, paddingHorizontal: 12, paddingVertical: 9, backgroundColor: colors.green },
  invoiceButtonText: { color: colors.white, fontSize: 11, fontWeight: "800" },
  primaryButton: { minHeight: 42, justifyContent: "center", marginTop: 15, borderRadius: 9, paddingHorizontal: 15, backgroundColor: colors.green },
  primaryButtonText: { color: colors.white, fontSize: 12, fontWeight: "800" },
  secondaryButton: { minHeight: 44, alignItems: "center", justifyContent: "center", marginTop: 3, borderWidth: 1, borderColor: colors.green, borderRadius: 9, backgroundColor: colors.white },
  secondaryButtonText: { color: colors.green, fontSize: 12, fontWeight: "800" },
  disabledButton: { opacity: 0.6 },
});
