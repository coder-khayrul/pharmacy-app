import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, SafeAreaView, StyleSheet, Text, View } from "react-native";

import { AppIcon } from "@/components/app-icon";
import { RoleGuard } from "@/components/role-guard";
import { useCart } from "@/context/cart-context";
import { auth } from "@/Firebase/firebase.init";
import { getCheckoutOrder, type CheckoutOrder } from "@/lib/api";
import type { UserRole } from "@/lib/auth";

const customerRoles: UserRole[] = ["customer"];

function OrderResult() {
  const { orderId } = useLocalSearchParams<{ orderId?: string }>();
  const { clearCart } = useCart();
  const [order, setOrder] = useState<CheckoutOrder | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const loadOrder = async () => {
      if (!orderId || !auth.currentUser) {
        setError("This order confirmation link is incomplete. Check your order history or contact the pharmacy.");
        setLoading(false);
        return;
      }
      try {
        const result = await getCheckoutOrder(await auth.currentUser.getIdToken(), orderId);
        if (!active) return;
        setOrder(result.order);
        if (result.order.status === "placed" || result.order.status === "paid") clearCart();
      } catch (loadError) {
        if (active) setError(loadError instanceof Error ? loadError.message : "Unable to load the order.");
      } finally {
        if (active) setLoading(false);
      }
    };
    void loadOrder();
    return () => {
      active = false;
    };
  }, [clearCart, orderId]);

  const isComplete = order?.status === "placed" || order?.status === "paid";
  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.card}>
        {loading ? (
          <ActivityIndicator color="#087457" />
        ) : error ? (
          <Text style={styles.error}>{error}</Text>
        ) : (
          <>
            <View style={[styles.icon, !isComplete && styles.pendingIcon]}>
              <AppIcon name={isComplete ? "CircleCheck" : "Clock3"} size={28} color="#087457" />
            </View>
            <Text style={styles.title}>
              {isComplete
                ? "Order confirmed"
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
                : order?.status === "cancelled" || order?.paymentStatus === "failed"
                  ? "No payment was completed. The reserved stock has been released, and your cart is still available in the shop."
                  : "We are waiting for confirmation from the payment provider. Refresh in a moment if you have completed payment."}
            </Text>
            {order ? (
              <View style={styles.summary}>
                <Text style={styles.summaryTitle}>Order details</Text>
                <Text style={styles.detail}>Order: {order.id.slice(-8).toUpperCase()}</Text>
                <Text style={styles.detail}>Payment: {order.paymentMethod === "bkash" ? "bKash" : order.paymentMethod === "stripe" ? "Stripe" : "Cash on delivery"}</Text>
                <Text style={styles.detail}>Payment status: {order.paymentStatus}</Text>
                <Text style={styles.detail}>Fulfillment: {order.fulfillmentStatus}</Text>
                {order.subtotal !== undefined ? (
                  <Text style={styles.detail}>Subtotal: ৳ {order.subtotal.toFixed(2)}</Text>
                ) : null}
                {order.discount ? (
                  <Text style={styles.detail}>20% discount: −৳ {order.discount.toFixed(2)}</Text>
                ) : null}
                <Text style={styles.total}>৳ {order.total.toFixed(2)}</Text>
                {order.paymentCurrency !== "bdt" ? (
                  <Text style={styles.detail}>
                    Stripe charge: {order.paymentCurrency.toUpperCase()} {(order.paymentAmountMinor / 100).toFixed(2)}
                  </Text>
                ) : null}
              </View>
            ) : null}
            <Pressable onPress={() => router.replace("/shop")} style={styles.button}>
              <Text style={styles.buttonText}>Back to shop</Text>
            </Pressable>
            {!isComplete && order?.status !== "cancelled" ? (
              <Pressable onPress={() => router.replace({ pathname: "/checkout-result", params: { orderId } })} style={styles.refreshButton}>
                <Text style={styles.refreshText}>Refresh order status</Text>
              </Pressable>
            ) : null}
          </>
        )}
      </View>
    </SafeAreaView>
  );
}

export default function CheckoutResultScreen() {
  return <RoleGuard allowedRoles={customerRoles} render={() => <OrderResult />} />;
}

const styles = StyleSheet.create({
  screen: { flex: 1, alignItems: "center", justifyContent: "center", padding: 20, backgroundColor: "#f3fbf7" },
  card: { width: "100%", maxWidth: 520, alignItems: "center", borderWidth: 1, borderColor: "#e0eee8", borderRadius: 16, padding: 24, backgroundColor: "#ffffff" },
  icon: { width: 58, height: 58, alignItems: "center", justifyContent: "center", borderRadius: 29, backgroundColor: "#eafaf3" },
  pendingIcon: { backgroundColor: "#fff5e3" },
  title: { marginTop: 16, color: "#123129", fontSize: 22, fontWeight: "800", textAlign: "center" },
  copy: { marginTop: 8, color: "#668179", fontSize: 13, lineHeight: 20, textAlign: "center" },
  summary: { width: "100%", marginTop: 20, borderTopWidth: 1, borderTopColor: "#e0eee8", paddingTop: 14 },
  summaryTitle: { marginBottom: 8, color: "#123129", fontSize: 13, fontWeight: "800" },
  detail: { marginTop: 5, color: "#668179", fontSize: 12 },
  total: { marginTop: 10, color: "#087457", fontSize: 17, fontWeight: "800" },
  button: { minHeight: 46, alignSelf: "stretch", alignItems: "center", justifyContent: "center", marginTop: 20, borderRadius: 9, backgroundColor: "#087457" },
  buttonText: { color: "#ffffff", fontSize: 13, fontWeight: "800" },
  refreshButton: { paddingVertical: 12 },
  refreshText: { color: "#087457", fontSize: 13, fontWeight: "700" },
  error: { color: "#a42d25", fontSize: 13, textAlign: "center" },
});
