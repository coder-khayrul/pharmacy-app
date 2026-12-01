import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  AppState,
  Pressable,
  Platform,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";

import { AppIcon } from "@/components/app-icon";
import { RoleGuard } from "@/components/role-guard";
import { AppPalette } from "@/constants/theme";
import { useCart } from "@/context/cart-context";
import { auth } from "@/Firebase/firebase.init";
import { getCheckoutOrder, type CheckoutOrder } from "@/lib/api";
import type { UserRole } from "@/lib/auth";

const customerRoles: UserRole[] = ["customer"];

function OrderResult() {
  const { orderId, from } = useLocalSearchParams<{ orderId?: string; from?: string }>();
  const { clearCart } = useCart();
  const [order, setOrder] = useState<CheckoutOrder | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    let requestInProgress = false;
    const loadOrder = async () => {
      if (requestInProgress) return;
      if (!orderId || !auth.currentUser) {
        setError("This order confirmation link is incomplete. Check your order history or contact the pharmacy.");
        setLoading(false);
        return;
      }
      requestInProgress = true;
      setError("");
      try {
        const result = await getCheckoutOrder(await auth.currentUser.getIdToken(), orderId);
        if (!active) return;
        setOrder(result.order);
        if (
          from !== "orders" &&
          (result.order.status === "placed" || result.order.status === "paid")
        ) {
          clearCart();
        }
      } catch (loadError) {
        if (active) setError(loadError instanceof Error ? loadError.message : "Unable to load the order.");
      } finally {
        requestInProgress = false;
        if (active) setLoading(false);
      }
    };
    void loadOrder();
    const appStateSubscription = AppState.addEventListener("change", (nextState) => {
      if (nextState === "active") void loadOrder();
    });
    const handleWebFocus = () => void loadOrder();
    if (Platform.OS === "web") window.addEventListener("focus", handleWebFocus);
    return () => {
      active = false;
      appStateSubscription.remove();
      if (Platform.OS === "web") window.removeEventListener("focus", handleWebFocus);
    };
  }, [clearCart, from, orderId]);

  const isComplete = order?.status === "placed" || order?.status === "paid";
  return (
    <SafeAreaView style={styles.screen}>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <View style={styles.card}>
        {loading ? (
          <ActivityIndicator color={AppPalette.emeraldDark} />
        ) : error ? (
          <Text style={styles.error}>{error}</Text>
        ) : (
          <>
            <View style={[styles.icon, !isComplete && styles.pendingIcon]}>
              <AppIcon name={isComplete ? "CircleCheck" : "Clock3"} size={28} color={AppPalette.emeraldDark} />
            </View>
            <Text style={styles.title}>
              {isComplete
                ? "Order confirmed"
                : order?.paymentStatus === "pending_verification"
                  ? "Payment submitted"
                  : order?.paymentStatus === "rejected"
                    ? "Payment rejected"
                : order?.paymentStatus === "failed"
                  ? "Payment failed"
                  : order?.status === "cancelled"
                    ? "Payment cancelled"
                    : "Payment processing"}
            </Text>
            <Text style={styles.copy}>
              {isComplete
                ? order?.paymentMethod === "cash"
                  ? "Your order is placed. Please pay cash when it is delivered."
                  : "Your payment is confirmed and your order is placed."
                : order?.paymentStatus === "pending_verification"
                  ? "Your bKash details were submitted. Pharmacy staff will manually verify the transaction before confirming your order."
                  : order?.paymentStatus === "rejected"
                    ? "Pharmacy staff could not verify this bKash payment. The order was cancelled and its reserved stock was released."
                : order?.status === "cancelled" || order?.paymentStatus === "failed"
                  ? "No payment was completed. The reserved stock has been released, and your cart is still available in the shop."
                  : "We are waiting for confirmation from the payment provider. Refresh in a moment if you have completed payment."}
            </Text>
            {order ? (
              <View style={styles.summary}>
                <Text style={styles.summaryTitle}>Invoice</Text>
                <Text style={styles.detail}>Invoice: {order.id.slice(-8).toUpperCase()}</Text>
                <Text style={styles.detail}>Date: {new Date(order.createdAt).toLocaleString()}</Text>
                <Text style={styles.detail}>Payment: {order.paymentMethod === "bkash" ? "bKash" : order.paymentMethod === "stripe" ? "Stripe" : "Cash on delivery"}</Text>
                <Text style={styles.detail}>Payment status: {order.paymentStatus}</Text>
                <Text style={styles.detail}>Fulfillment: {order.fulfillmentStatus}</Text>
                {order.customer ? (
                  <View style={styles.customerDetails}>
                    <Text style={styles.customerName}>{order.customer.name}</Text>
                    <Text style={styles.detail}>{order.customer.phone}</Text>
                    <Text style={styles.detail}>{order.customer.address}</Text>
                  </View>
                ) : null}
                <Text style={styles.itemsTitle}>Items</Text>
                {order.items.map((item, index) => (
                  <View key={`${item.name}-${index}`} style={styles.invoiceItem}>
                    <View style={styles.invoiceItemCopy}>
                      <Text style={styles.itemName}>{item.name}</Text>
                      <Text style={styles.detail}>
                        {item.quantity} × ৳ {item.unitPrice.toFixed(2)}
                      </Text>
                    </View>
                    <Text style={styles.itemTotal}>
                      ৳ {(item.quantity * item.unitPrice).toFixed(2)}
                    </Text>
                  </View>
                ))}
                <Text style={styles.detail}>
                  Subtotal: ৳ {(order.subtotal ?? order.total).toFixed(2)}
                </Text>
                {order.discount ? (
                  <Text style={styles.detail}>
                    {order.discountSource === "coupon" && order.couponCode
                      ? `Coupon ${order.couponCode}`
                      : order.discountSource === "automatic"
                        ? "20% offer"
                        : "Discount"}: −৳ {order.discount.toFixed(2)}
                  </Text>
                ) : null}
                <View style={styles.totalRow}>
                  <Text style={styles.totalLabel}>Order total</Text>
                  <Text style={styles.total}>৳ {order.total.toFixed(2)}</Text>
                </View>
                {order.paymentCurrency !== "bdt" ? (
                  <Text style={styles.detail}>
                    Stripe charge: {order.paymentCurrency.toUpperCase()} {(order.paymentAmountMinor / 100).toFixed(2)}
                  </Text>
                ) : null}
              </View>
            ) : null}
            <Pressable
              onPress={() => router.replace(from === "orders" ? "/customer-orders" : "/shop")}
              style={styles.button}
            >
              <Text style={styles.buttonText}>
                {from === "orders" ? "Back to order history" : "Back to shop"}
              </Text>
            </Pressable>
            {!isComplete && order?.status !== "cancelled" ? (
              <Pressable
                onPress={() => router.replace({
                  pathname: "/checkout-result",
                  params: { orderId, ...(from === "orders" ? { from: "orders" } : {}) },
                })}
                style={styles.refreshButton}
              >
                <Text style={styles.refreshText}>Refresh order status</Text>
              </Pressable>
            ) : null}
          </>
        )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

export default function CheckoutResultScreen() {
  return <RoleGuard allowedRoles={customerRoles} render={() => <OrderResult />} />;
}

const styles = StyleSheet.create({
  screen: { flex: 1, alignItems: "center", justifyContent: "center", padding: 20, backgroundColor: AppPalette.background },
  scrollContent: { flexGrow: 1, justifyContent: "center", alignItems: "center", paddingVertical: 20 },
  card: { width: "100%", maxWidth: 520, alignItems: "center", borderWidth: 1, borderColor: AppPalette.border, borderRadius: 16, padding: 24, backgroundColor: AppPalette.white },
  icon: { width: 58, height: 58, alignItems: "center", justifyContent: "center", borderRadius: 29, backgroundColor: AppPalette.emeraldSoft },
  pendingIcon: { backgroundColor: AppPalette.pending },
  title: { marginTop: 16, color: AppPalette.text, fontSize: 22, fontWeight: "800", textAlign: "center" },
  copy: { marginTop: 8, color: AppPalette.muted, fontSize: 13, lineHeight: 20, textAlign: "center" },
  summary: { width: "100%", marginTop: 20, borderTopWidth: 1, borderTopColor: AppPalette.border, paddingTop: 14 },
  summaryTitle: { marginBottom: 8, color: AppPalette.text, fontSize: 13, fontWeight: "800" },
  detail: { marginTop: 5, color: AppPalette.muted, fontSize: 12 },
  customerDetails: { marginTop: 12, borderTopWidth: 1, borderTopColor: AppPalette.border, paddingTop: 10 },
  customerName: { color: AppPalette.text, fontSize: 12, fontWeight: "800" },
  itemsTitle: { marginTop: 15, marginBottom: 4, color: AppPalette.text, fontSize: 12, fontWeight: "800" },
  invoiceItem: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12, borderBottomWidth: 1, borderBottomColor: AppPalette.border, paddingVertical: 9 },
  invoiceItemCopy: { flex: 1 },
  itemName: { color: AppPalette.text, fontSize: 12, fontWeight: "700" },
  itemTotal: { color: AppPalette.text, fontSize: 12, fontWeight: "700" },
  totalRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 10 },
  totalLabel: { color: AppPalette.text, fontSize: 14, fontWeight: "800" },
  total: { marginTop: 10, color: AppPalette.emeraldDark, fontSize: 17, fontWeight: "800" },
  button: { minHeight: 46, alignSelf: "stretch", alignItems: "center", justifyContent: "center", marginTop: 20, borderRadius: 9, backgroundColor: AppPalette.emeraldDark },
  buttonText: { color: AppPalette.white, fontSize: 13, fontWeight: "800" },
  refreshButton: { paddingVertical: 12 },
  refreshText: { color: AppPalette.emeraldDark, fontSize: 13, fontWeight: "700" },
  error: { color: AppPalette.red, fontSize: 13, textAlign: "center" },
});
