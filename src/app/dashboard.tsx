import { router } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from "react-native";

import { clearAuthToken } from "@/lib/auth";
import type { UserRole } from "@/lib/auth";
import {
  createAdminCoupon,
  getStaffDashboardOverview,
  getStaffOrders,
  getAdminCoupons,
  getMedicines,
  setAdminCouponActive,
  updateStaffMedicineStock,
  updateStaffOrderFulfillment,
  verifyStaffCashPayment,
  type AdminCoupon,
  type CouponDiscountType,
  type MedicineInventoryItem,
  type StaffDashboardOverview,
  type StaffOrder,
} from "@/lib/api";
import { AppIcon, type AppIconName } from "@/components/app-icon";
import { auth } from "@/Firebase/firebase.init";
import { RoleGuard } from "@/components/role-guard";

const palette = {
  background: "#f3fbf7",
  white: "#ffffff",
  text: "#123129",
  muted: "#668179",
  border: "#e0eee8",
  emerald: "#0e9d77",
  emeraldDark: "#087457",
  mint: "#dff8ee",
  orange: "#f2a65a",
  orangeSoft: "#fff1df",
  blue: "#648bd8",
  blueSoft: "#e9efff",
  red: "#d86c61",
};

type DashboardStat = { label: string; value: string; change: string; tone: string; icon: AppIconName };

const stats: DashboardStat[] = [
  { label: "Total sales", value: "৳18,450", change: "+12.8%", tone: palette.emerald, icon: "Banknote" },
  { label: "Orders today", value: "128", change: "+8.4%", tone: palette.blue, icon: "ShoppingBag" },
  { label: "Customers", value: "2,840", change: "+4.6%", tone: palette.red, icon: "Users" },
];

const orders = [
  { id: "#PC-1048", customer: "Amina Rahman", items: "3 items", amount: "৳42.80", status: "Paid", tone: palette.mint },
  { id: "#PC-1047", customer: "Daniel Smith", items: "5 items", amount: "৳86.20", status: "Processing", tone: palette.blueSoft },
  { id: "#PC-1046", customer: "Nadia Khan", items: "2 items", amount: "৳19.50", status: "Paid", tone: palette.mint },
  { id: "#PC-1045", customer: "James Wilson", items: "7 items", amount: "৳124.90", status: "Pending", tone: palette.orangeSoft },
];

const footerItems: { label: string; icon: AppIconName; tab: string }[] = [
  { label: "Home", icon: "Home", tab: "Overview" },
  { label: "Inventory", icon: "Package", tab: "Inventory" },
  { label: "Orders", icon: "ClipboardList", tab: "Orders" },
  { label: "Customers", icon: "Users", tab: "Customers" },
];

const staffRoles: UserRole[] = ["admin", "staff"];

function BrandMark() {
  return (
    <View style={styles.logoBadge}>
      <View style={styles.logoPill}>
        <View style={styles.logoCrossHorizontal} />
        <View style={styles.logoCrossVertical} />
      </View>
    </View>
  );
}

function CouponManagement() {
  const [coupons, setCoupons] = useState<AdminCoupon[]>([]);
  const [discountType, setDiscountType] = useState<CouponDiscountType>("percentage");
  const [code, setCode] = useState("");
  const [value, setValue] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [updatingCouponId, setUpdatingCouponId] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [messageIsError, setMessageIsError] = useState(false);

  useEffect(() => {
    let active = true;
    const loadCoupons = async () => {
      try {
        const user = auth.currentUser;
        if (!user) throw new Error("Please sign in as an admin to manage coupons.");
        const result = await getAdminCoupons(await user.getIdToken());
        if (active) setCoupons(result.coupons);
      } catch (error) {
        if (active) {
          setMessage(error instanceof Error ? error.message : "Unable to load coupons.");
          setMessageIsError(true);
        }
      } finally {
        if (active) setLoading(false);
      }
    };
    void loadCoupons();
    return () => {
      active = false;
    };
  }, []);

  const submitCoupon = async () => {
    const normalizedCode = code.trim().toUpperCase();
    if (!normalizedCode || !value.trim()) {
      setMessage("Enter a coupon code and discount value.");
      setMessageIsError(true);
      return;
    }
    setSaving(true);
    setMessage("");
    try {
      const user = auth.currentUser;
      if (!user) throw new Error("Please sign in again to create a coupon.");
      const result = await createAdminCoupon(await user.getIdToken(), {
        code: normalizedCode,
        discountType,
        value: value.trim(),
      });
      setCoupons((current) => [result.coupon, ...current]);
      setCode("");
      setValue("");
      setMessage(`Coupon ${result.coupon.code} created and activated.`);
      setMessageIsError(false);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to create coupon.");
      setMessageIsError(true);
    } finally {
      setSaving(false);
    }
  };

  const toggleCoupon = async (coupon: AdminCoupon) => {
    setUpdatingCouponId(coupon.id);
    setMessage("");
    try {
      const user = auth.currentUser;
      if (!user) throw new Error("Please sign in again to update this coupon.");
      const result = await setAdminCouponActive(
        await user.getIdToken(),
        coupon.id,
        !coupon.active,
      );
      setCoupons((current) => current.map((item) =>
        item.id === result.coupon.id ? result.coupon : item));
      setMessage(`Coupon ${result.coupon.code} ${result.coupon.active ? "activated" : "deactivated"}.`);
      setMessageIsError(false);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to update coupon.");
      setMessageIsError(true);
    } finally {
      setUpdatingCouponId(null);
    }
  };

  return (
    <View style={styles.couponManager}>
      <View style={styles.greetingRow}>
        <View>
          <Text style={styles.eyebrow}>PROMOTIONS</Text>
          <Text style={styles.title}>Coupon codes</Text>
          <Text style={styles.subtitle}>Create and activate discounts for customer orders.</Text>
        </View>
      </View>
      <View style={styles.panel}>
        <Text style={styles.panelTitle}>Create a coupon</Text>
        <Text style={styles.panelHint}>Codes are stored in the database and checked at checkout.</Text>
        <TextInput
          accessibilityLabel="Coupon code"
          autoCapitalize="characters"
          autoCorrect={false}
          maxLength={20}
          onChangeText={(text) => setCode(text.toUpperCase())}
          placeholder="Example: WELCOME10"
          placeholderTextColor={palette.muted}
          value={code}
          style={styles.couponAdminInput}
        />
        <View style={styles.couponTypeRow}>
          <Pressable
            accessibilityRole="radio"
            accessibilityState={{ checked: discountType === "percentage" }}
            onPress={() => setDiscountType("percentage")}
            style={[
              styles.couponTypeButton,
              discountType === "percentage" && styles.couponTypeButtonSelected,
            ]}
          >
            <Text style={[
              styles.couponTypeText,
              discountType === "percentage" && styles.couponTypeTextSelected,
            ]}>Percentage off</Text>
          </Pressable>
          <Pressable
            accessibilityRole="radio"
            accessibilityState={{ checked: discountType === "fixed" }}
            onPress={() => setDiscountType("fixed")}
            style={[
              styles.couponTypeButton,
              discountType === "fixed" && styles.couponTypeButtonSelected,
            ]}
          >
            <Text style={[
              styles.couponTypeText,
              discountType === "fixed" && styles.couponTypeTextSelected,
            ]}>Fixed ৳ discount</Text>
          </Pressable>
        </View>
        <TextInput
          accessibilityLabel={discountType === "percentage" ? "Discount percentage" : "Discount amount in taka"}
          keyboardType="decimal-pad"
          onChangeText={setValue}
          placeholder={discountType === "percentage" ? "Discount percent (1–100)" : "Amount in taka"}
          placeholderTextColor={palette.muted}
          value={value}
          style={styles.couponAdminInput}
        />
        <Text style={styles.couponHelp}>
          {discountType === "percentage"
            ? "Enter a whole-number percentage from 1 to 100."
            : "Enter an amount with up to two decimal places."}
        </Text>
        <Pressable
          accessibilityRole="button"
          disabled={saving}
          onPress={() => void submitCoupon()}
          style={[styles.primaryButton, saving && styles.couponButtonDisabled]}
        >
          {saving
            ? <ActivityIndicator size="small" color={palette.white} />
            : <Text style={styles.primaryButtonText}>Create coupon</Text>}
        </Pressable>
        {message ? (
          <Text style={[styles.couponFeedback, messageIsError && styles.couponFeedbackError]}>
            {message}
          </Text>
        ) : null}
      </View>

      <View style={styles.panel}>
        <View style={styles.panelHeader}>
          <View>
            <Text style={styles.panelTitle}>Saved coupons</Text>
            <Text style={styles.panelHint}>Inactive coupons cannot be used at checkout.</Text>
          </View>
          <Text style={styles.alertCount}>{coupons.length}</Text>
        </View>
        {loading ? (
          <View style={styles.couponLoading}>
            <ActivityIndicator color={palette.emeraldDark} />
            <Text style={styles.inventoryMessage}>Loading coupons...</Text>
          </View>
        ) : coupons.length === 0 ? (
          <Text style={styles.inventoryMessage}>No coupons have been created yet.</Text>
        ) : coupons.map((coupon) => (
          <View key={coupon.id} style={styles.couponRow}>
            <View style={styles.couponInfo}>
              <Text style={styles.couponCode}>{coupon.code}</Text>
              <Text style={styles.inventoryDetail}>
                {coupon.discountType === "percentage"
                  ? `${coupon.value}% off`
                  : `৳${coupon.value.toFixed(2)} off`}
              </Text>
            </View>
            <View style={styles.couponActions}>
              <Text style={[
                styles.couponStatus,
                coupon.active ? styles.couponStatusActive : styles.couponStatusInactive,
              ]}>{coupon.active ? "Active" : "Inactive"}</Text>
              <Pressable
                accessibilityRole="button"
                disabled={updatingCouponId === coupon.id}
                onPress={() => void toggleCoupon(coupon)}
                style={styles.couponToggle}
              >
                {updatingCouponId === coupon.id
                  ? <ActivityIndicator size="small" color={palette.emeraldDark} />
                  : <Text style={styles.couponToggleText}>
                      {coupon.active ? "Deactivate" : "Activate"}
                    </Text>}
              </Pressable>
            </View>
          </View>
        ))}
      </View>
    </View>
  );
}

type StaffDashboardTab = "Home" | "Medicines" | "Inventory" | "Orders" | "Profile";
type StaffOrderFilter = "all" | "payments";

const staffNavigation: { label: StaffDashboardTab; icon: AppIconName }[] = [
  { label: "Home", icon: "Home" },
  { label: "Medicines", icon: "Pill" },
  { label: "Inventory", icon: "Package" },
  { label: "Orders", icon: "ClipboardList" },
  { label: "Profile", icon: "UserRound" },
];

const nextStaffFulfillment = (order: StaffOrder) => {
  if (!["due", "paid"].includes(order.paymentStatus)) return null;
  const nextStatus: Record<string, "processing" | "ready" | "completed"> = {
    pending: "processing",
    not_started: "processing",
    processing: "ready",
    ready: "completed",
  };
  return nextStatus[order.fulfillmentStatus] || null;
};

const getFulfillmentActionLabel = (status: "processing" | "ready" | "completed") => ({
  processing: "Process order",
  ready: "Mark ready",
  completed: "Complete order",
})[status];

const formatStaffStatus = (value: string) =>
  value.replace(/_/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase());

const formatExpiryDate = (value?: string | null) => {
  if (!value) return "Expiry date not recorded";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Expiry date unavailable" : `Expires ${date.toLocaleDateString()}`;
};

function StaffOrderCard({
  order,
  busy,
  onAdvance,
  onVerifyPayment,
}: {
  order: StaffOrder;
  busy: boolean;
  onAdvance: (orderId: string, nextStatus: "processing" | "ready" | "completed") => void;
  onVerifyPayment: (orderId: string) => void;
}) {
  const nextStatus = nextStaffFulfillment(order);
  const canVerifyCash = order.paymentMethod === "cash" && order.paymentStatus === "due";
  const itemCount = order.items.reduce((total, item) => total + item.quantity, 0);

  return (
    <View style={styles.staffOrderCard}>
      <View style={styles.staffOrderHeader}>
        <View style={styles.staffOrderCopy}>
          <Text style={styles.staffOrderNumber}>Order #{order.orderNumber}</Text>
          <Text style={styles.staffOrderDate}>{new Date(order.createdAt).toLocaleString()}</Text>
        </View>
        <View style={styles.staffStatusBadge}>
          <Text style={styles.staffStatusText}>{formatStaffStatus(order.fulfillmentStatus)}</Text>
        </View>
      </View>
      <Text style={styles.staffOrderCustomer}>
        Customer: {order.customer.name} · {itemCount} {itemCount === 1 ? "medicine" : "medicines"}
      </Text>
      <Text numberOfLines={2} style={styles.staffOrderItems}>
        {order.items.map((item) => `${item.name} × ${item.quantity}`).join(" · ") || "Order items unavailable"}
      </Text>
      <View style={styles.staffOrderFooter}>
        <View>
          <Text style={styles.staffOrderTotal}>৳{order.total.toFixed(2)}</Text>
          <Text style={styles.staffPaymentStatus}>
            {formatStaffStatus(order.paymentMethod)} · {formatStaffStatus(order.paymentStatus)}
          </Text>
        </View>
        <View style={styles.staffOrderActions}>
          {canVerifyCash ? (
            <Pressable
              accessibilityRole="button"
              disabled={busy}
              onPress={() => onVerifyPayment(order.id)}
              style={[styles.staffSecondaryAction, busy && styles.staffDisabled]}
            >
              {busy
                ? <ActivityIndicator size="small" color={palette.emeraldDark} />
                : <Text style={styles.staffSecondaryActionText}>Verify cash</Text>}
            </Pressable>
          ) : null}
          {nextStatus ? (
            <Pressable
              accessibilityRole="button"
              disabled={busy}
              onPress={() => onAdvance(order.id, nextStatus)}
              style={[styles.staffPrimaryAction, busy && styles.staffDisabled]}
            >
              {busy
                ? <ActivityIndicator size="small" color={palette.white} />
                : <Text style={styles.staffPrimaryActionText}>{getFulfillmentActionLabel(nextStatus)}</Text>}
            </Pressable>
          ) : order.paymentStatus === "pending" ? (
            <Text style={styles.staffAwaitingPayment}>Awaiting provider confirmation</Text>
          ) : null}
        </View>
      </View>
    </View>
  );
}

function StaffDashboardContent() {
  const { width } = useWindowDimensions();
  const [activeTab, setActiveTab] = useState<StaffDashboardTab>("Home");
  const [orderFilter, setOrderFilter] = useState<StaffOrderFilter>("all");
  const [overview, setOverview] = useState<StaffDashboardOverview>({
    todayOrders: 0,
    pendingOrders: 0,
    lowStockMedicines: 0,
    expiringMedicines: 0,
  });
  const [medicines, setMedicines] = useState<MedicineInventoryItem[]>([]);
  const [orders, setOrders] = useState<StaffOrder[]>([]);
  const [stockDrafts, setStockDrafts] = useState<Record<string, string>>({});
  const [medicineSearch, setMedicineSearch] = useState("");
  const [dashboardLoading, setDashboardLoading] = useState(true);
  const [ordersLoading, setOrdersLoading] = useState(true);
  const [updatingMedicineId, setUpdatingMedicineId] = useState<string | null>(null);
  const [updatingOrderId, setUpdatingOrderId] = useState<string | null>(null);
  const [dashboardError, setDashboardError] = useState("");
  const [ordersError, setOrdersError] = useState("");
  const [notice, setNotice] = useState("");
  const isWide = width >= 760;
  const user = auth.currentUser;
  const firstName = user?.displayName?.trim().split(/\s+/)[0] || "Staff";

  const loadDashboard = useCallback(async (showLoading = true) => {
    if (showLoading) setDashboardLoading(true);
    setDashboardError("");
    try {
      if (!auth.currentUser) throw new Error("Please sign in again to load the staff dashboard.");
      const idToken = await auth.currentUser.getIdToken();
      const [summary, inventory] = await Promise.all([
        getStaffDashboardOverview(idToken, new Date().getTimezoneOffset()),
        getMedicines(idToken),
      ]);
      setOverview(summary);
      setMedicines(inventory);
      setStockDrafts(Object.fromEntries(
        inventory.map((medicine) => [medicine.id, String(medicine.currentStock)]),
      ));
    } catch (error) {
      setDashboardError(error instanceof Error ? error.message : "Unable to load the staff dashboard.");
    } finally {
      if (showLoading) setDashboardLoading(false);
    }
  }, []);

  const loadOrders = useCallback(async () => {
    setOrdersLoading(true);
    setOrdersError("");
    try {
      if (!auth.currentUser) throw new Error("Please sign in again to load customer orders.");
      const result = await getStaffOrders(await auth.currentUser.getIdToken(), {
        limit: 100,
        paymentOnly: orderFilter === "payments",
      });
      setOrders(result.orders);
    } catch (error) {
      setOrdersError(error instanceof Error ? error.message : "Unable to load customer orders.");
    } finally {
      setOrdersLoading(false);
    }
  }, [orderFilter]);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  useEffect(() => {
    void loadOrders();
  }, [loadOrders]);

  const filteredMedicines = medicines.filter((medicine) =>
    medicine.name.toLowerCase().includes(medicineSearch.trim().toLowerCase()));

  const changeTab = (tab: StaffDashboardTab) => {
    setActiveTab(tab);
    if (tab === "Orders") setOrderFilter("all");
    setNotice("");
  };

  const openPaymentQueue = () => {
    setActiveTab("Orders");
    setOrderFilter("payments");
    setNotice("");
  };

  const updateStock = async (medicine: MedicineInventoryItem) => {
    const targetStock = Number(stockDrafts[medicine.id] ?? medicine.currentStock);
    if (!Number.isSafeInteger(targetStock) || targetStock < 0 || targetStock > 1_000_000_000) {
      setDashboardError("Enter a whole-number stock quantity between 0 and 1,000,000,000.");
      return;
    }
    if (targetStock === medicine.currentStock) {
      setNotice("Stock is already up to date.");
      return;
    }
    setUpdatingMedicineId(medicine.id);
    setDashboardError("");
    setNotice("");
    try {
      if (!auth.currentUser) throw new Error("Please sign in again to update stock.");
      const result = await updateStaffMedicineStock(
        await auth.currentUser.getIdToken(),
        medicine.id,
        medicine.currentStock,
        targetStock,
      );
      setMedicines((current) => current.map((item) =>
        item.id === medicine.id ? result.medicine : item));
      setStockDrafts((current) => ({ ...current, [medicine.id]: String(result.medicine.currentStock) }));
      setNotice(`${medicine.name} stock updated.`);
      await loadDashboard(false);
    } catch (error) {
      setDashboardError(error instanceof Error ? error.message : "Unable to update medicine stock.");
      if (error instanceof Error && error.message.includes("Stock changed")) {
        await loadDashboard(false);
      }
    } finally {
      setUpdatingMedicineId(null);
    }
  };

  const advanceOrder = async (
    orderId: string,
    fulfillmentStatus: "processing" | "ready" | "completed",
  ) => {
    setUpdatingOrderId(orderId);
    setOrdersError("");
    setNotice("");
    try {
      if (!auth.currentUser) throw new Error("Please sign in again to process orders.");
      const result = await updateStaffOrderFulfillment(
        await auth.currentUser.getIdToken(),
        orderId,
        fulfillmentStatus,
      );
      setOrders((current) => current.map((order) =>
        order.id === orderId ? result.order : order));
      setNotice(`Order #${result.order.orderNumber} updated.`);
      await loadDashboard(false);
    } catch (error) {
      setOrdersError(error instanceof Error ? error.message : "Unable to update this order.");
      if (error instanceof Error && error.message.includes("changed")) {
        await loadOrders();
      }
    } finally {
      setUpdatingOrderId(null);
    }
  };

  const verifyCashPayment = async (orderId: string) => {
    setUpdatingOrderId(orderId);
    setOrdersError("");
    setNotice("");
    try {
      if (!auth.currentUser) throw new Error("Please sign in again to verify payments.");
      const result = await verifyStaffCashPayment(await auth.currentUser.getIdToken(), orderId);
      setOrders((current) => current.map((order) =>
        order.id === orderId ? result.order : order));
      setNotice(`Cash payment for order #${result.order.orderNumber} verified.`);
      await loadDashboard(false);
    } catch (error) {
      setOrdersError(error instanceof Error ? error.message : "Unable to verify this cash payment.");
    } finally {
      setUpdatingOrderId(null);
    }
  };

  const stats: { label: string; value: number; icon: AppIconName; color: string }[] = [
    { label: "Today's orders", value: overview.todayOrders, icon: "ClipboardList", color: palette.emerald },
    { label: "Pending orders", value: overview.pendingOrders, icon: "Clock3", color: palette.orange },
    { label: "Low stock medicines", value: overview.lowStockMedicines, icon: "AlertCircle", color: palette.red },
    { label: "Expiring medicines", value: overview.expiringMedicines, icon: "Clock3", color: palette.blue },
  ];

  const renderMedicineList = (manageStock: boolean) => {
    if (dashboardLoading) {
      return (
        <View style={styles.staffStateCard}>
          <ActivityIndicator color={palette.emeraldDark} />
          <Text style={styles.staffStateText}>Loading medicine inventory...</Text>
        </View>
      );
    }
    if (filteredMedicines.length === 0) {
      return (
        <View style={styles.staffStateCard}>
          <AppIcon name="Search" size={22} color={palette.emeraldDark} />
          <Text style={styles.staffStateText}>
            {medicines.length === 0 ? "No medicines are available." : "No medicines match your search."}
          </Text>
        </View>
      );
    }
    return filteredMedicines.map((medicine) => {
      const draft = stockDrafts[medicine.id] ?? String(medicine.currentStock);
      const isUpdating = updatingMedicineId === medicine.id;
      return (
        <View key={medicine.id} style={styles.staffMedicineCard}>
          <View style={styles.staffMedicineHeader}>
            <View style={styles.staffMedicineCopy}>
              <Text style={styles.staffMedicineName}>{medicine.name}</Text>
              <Text style={styles.staffMedicineMeta}>
                {medicine.currentStock} units · reorder at {medicine.reorderLevel}
              </Text>
              <Text style={styles.staffMedicineExpiry}>{formatExpiryDate(medicine.expiryDate)}</Text>
            </View>
            <View style={[
              styles.staffStockBadge,
              medicine.currentStock <= medicine.reorderLevel && styles.staffStockBadgeLow,
            ]}>
              <Text style={[
                styles.staffStockBadgeText,
                medicine.currentStock <= medicine.reorderLevel && styles.staffStockBadgeTextLow,
              ]}>
                {medicine.currentStock <= medicine.reorderLevel ? "Low stock" : "In stock"}
              </Text>
            </View>
          </View>
          {manageStock ? (
            <View style={styles.staffStockEditor}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Decrease ${medicine.name} stock`}
                disabled={isUpdating || Number(draft) <= 0}
                onPress={() => setStockDrafts((current) => ({
                  ...current,
                  [medicine.id]: String(Math.max(0, Number(draft) - 1)),
                }))}
                style={styles.staffStockStep}
              >
                <AppIcon name="Minus" size={15} color={palette.emeraldDark} />
              </Pressable>
              <TextInput
                accessibilityLabel={`${medicine.name} stock quantity`}
                keyboardType="number-pad"
                onChangeText={(text) => setStockDrafts((current) => ({
                  ...current,
                  [medicine.id]: text.replace(/\D/g, "").slice(0, 10),
                }))}
                value={draft}
                style={styles.staffStockInput}
              />
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Increase ${medicine.name} stock`}
                disabled={isUpdating || Number(draft) >= 1_000_000_000}
                onPress={() => setStockDrafts((current) => ({
                  ...current,
                  [medicine.id]: String(Number(draft || 0) + 1),
                }))}
                style={styles.staffStockStep}
              >
                <AppIcon name="Plus" size={15} color={palette.emeraldDark} />
              </Pressable>
              <Pressable
                accessibilityRole="button"
                disabled={isUpdating}
                onPress={() => void updateStock(medicine)}
                style={[styles.staffSaveStock, isUpdating && styles.staffDisabled]}
              >
                {isUpdating
                  ? <ActivityIndicator size="small" color={palette.white} />
                  : <Text style={styles.staffPrimaryActionText}>Save stock</Text>}
              </Pressable>
            </View>
          ) : (
            <Pressable onPress={() => changeTab("Inventory")} style={styles.staffTextAction}>
              <Text style={styles.staffTextActionLabel}>Manage stock</Text>
              <AppIcon name="ArrowRight" size={14} color={palette.emeraldDark} />
            </Pressable>
          )}
        </View>
      );
    });
  };

  const renderOrderList = () => {
    if (ordersLoading) {
      return (
        <View style={styles.staffStateCard}>
          <ActivityIndicator color={palette.emeraldDark} />
          <Text style={styles.staffStateText}>Loading customer orders...</Text>
        </View>
      );
    }
    if (orders.length === 0) {
      return (
        <View style={styles.staffStateCard}>
          <AppIcon name={orderFilter === "payments" ? "ShieldCheck" : "ClipboardList"} size={22} color={palette.emeraldDark} />
          <Text style={styles.staffStateText}>
            {orderFilter === "payments" ? "No payments are waiting for verification." : "No customer orders yet."}
          </Text>
        </View>
      );
    }
    return orders.map((order) => (
      <StaffOrderCard
        key={order.id}
        order={order}
        busy={updatingOrderId === order.id}
        onAdvance={(orderId, nextStatus) => void advanceOrder(orderId, nextStatus)}
        onVerifyPayment={(orderId) => void verifyCashPayment(orderId)}
      />
    ));
  };

  const profileName = user?.displayName?.trim() || "Staff";
  const profileEmail = user?.email || "No email address";

  return (
    <SafeAreaView style={styles.staffSafeArea}>
      <ScrollView
        contentContainerStyle={styles.staffScrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <View style={[styles.staffShell, isWide && styles.staffWideShell]}>
          <View style={styles.staffHeader}>
            <View style={styles.brandRow}>
              <BrandMark />
              <View>
                <Text style={styles.brand}>PharmaCare</Text>
                <Text style={styles.brandCaption}>STAFF WORKSPACE</Text>
              </View>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Refresh dashboard data"
              disabled={dashboardLoading || ordersLoading}
              onPress={() => {
                void loadDashboard();
                void loadOrders();
              }}
              style={styles.staffRefreshButton}
            >
              {(dashboardLoading || ordersLoading)
                ? <ActivityIndicator size="small" color={palette.emeraldDark} />
                : <AppIcon name="Clock3" size={17} color={palette.emeraldDark} />}
              <Text style={styles.staffRefreshText}>Refresh</Text>
            </Pressable>
          </View>

          {dashboardError ? <Text style={styles.staffError}>{dashboardError}</Text> : null}
          {ordersError ? <Text style={styles.staffError}>{ordersError}</Text> : null}
          {notice ? <Text style={styles.staffNotice}>{notice}</Text> : null}

          {activeTab === "Home" ? (
            <>
              <View style={styles.staffGreeting}>
                <Text style={styles.staffEyebrow}>PHARMACY OVERVIEW</Text>
                <Text style={styles.staffTitle}>Good morning, {firstName} 👋</Text>
                <Text style={styles.staffSubtitle}>Here&apos;s your pharmacy overview today.</Text>
              </View>
              <View style={styles.staffSectionHeader}>
                <Text style={styles.staffSectionTitle}>Today&apos;s Overview</Text>
                {dashboardLoading ? <ActivityIndicator size="small" color={palette.emeraldDark} /> : null}
              </View>
              <View style={styles.staffStatsGrid}>
                {stats.map((stat) => (
                  <View key={stat.label} style={styles.staffStatCard}>
                    <View style={[styles.staffStatIcon, { backgroundColor: `${stat.color}18` }]}>
                      <AppIcon name={stat.icon} size={18} color={stat.color} />
                    </View>
                    <Text style={styles.staffStatValue}>{String(stat.value).padStart(2, "0")}</Text>
                    <Text style={styles.staffStatLabel}>{stat.label}</Text>
                  </View>
                ))}
              </View>
              <View style={styles.staffSectionHeader}>
                <Text style={styles.staffSectionTitle}>Quick Actions</Text>
              </View>
              <View style={styles.staffQuickGrid}>
                {[
                  { title: "Search Medicine", description: "Find medicine information", icon: "Search" as const, tab: "Medicines" as const },
                  { title: "Manage Stock", description: "Update medicine quantities", icon: "Package" as const, tab: "Inventory" as const },
                  { title: "Manage Orders", description: "Process customer orders", icon: "ClipboardList" as const, tab: "Orders" as const },
                  { title: "Verify Payments", description: "Check payment status", icon: "ShieldCheck" as const, tab: "Payments" as const },
                ].map((action) => (
                  <Pressable
                    key={action.title}
                    accessibilityRole="button"
                    onPress={() => action.tab === "Payments" ? openPaymentQueue() : changeTab(action.tab)}
                    style={({ pressed }) => [styles.staffQuickCard, pressed && styles.staffPressed]}
                  >
                    <View style={styles.staffQuickIcon}>
                      <AppIcon name={action.icon} size={18} color={palette.emeraldDark} />
                    </View>
                    <Text style={styles.staffQuickTitle}>{action.title}</Text>
                    <Text style={styles.staffQuickDescription}>{action.description}</Text>
                  </Pressable>
                ))}
              </View>
              <View style={styles.staffSectionHeader}>
                <Text style={styles.staffSectionTitle}>Recent Orders</Text>
                <Pressable accessibilityRole="button" onPress={() => changeTab("Orders")}>
                  <Text style={styles.staffSeeAll}>View all</Text>
                </Pressable>
              </View>
              {ordersLoading ? (
                <View style={styles.staffStateCard}>
                  <ActivityIndicator color={palette.emeraldDark} />
                  <Text style={styles.staffStateText}>Loading recent orders...</Text>
                </View>
              ) : orders.length === 0 ? (
                <View style={styles.staffStateCard}>
                  <Text style={styles.staffStateText}>No customer orders yet.</Text>
                </View>
              ) : orders.slice(0, 4).map((order) => (
                <StaffOrderCard
                  key={order.id}
                  order={order}
                  busy={updatingOrderId === order.id}
                  onAdvance={(orderId, nextStatus) => void advanceOrder(orderId, nextStatus)}
                  onVerifyPayment={(orderId) => void verifyCashPayment(orderId)}
                />
              ))}
            </>
          ) : null}

          {activeTab === "Medicines" || activeTab === "Inventory" ? (
            <>
              <View style={styles.staffPageHeading}>
                <Text style={styles.staffEyebrow}>{activeTab === "Inventory" ? "STOCK CONTROL" : "MEDICINE CATALOG"}</Text>
                <Text style={styles.staffTitle}>{activeTab === "Inventory" ? "Manage Stock" : "Search Medicine"}</Text>
                <Text style={styles.staffSubtitle}>
                  {activeTab === "Inventory"
                    ? "Adjust quantities and save the latest stock count."
                    : "Search medicine names, stock levels, and expiry dates."}
                </Text>
              </View>
              <View style={styles.staffSearchBox}>
                <AppIcon name="Search" size={18} color={palette.muted} />
                <TextInput
                  accessibilityLabel="Search medicines"
                  onChangeText={setMedicineSearch}
                  placeholder="Search medicines..."
                  placeholderTextColor={palette.muted}
                  value={medicineSearch}
                  style={styles.staffSearchInput}
                />
                {medicineSearch ? (
                  <Pressable accessibilityRole="button" accessibilityLabel="Clear search" onPress={() => setMedicineSearch("")}>
                    <AppIcon name="X" size={17} color={palette.muted} />
                  </Pressable>
                ) : null}
              </View>
              {renderMedicineList(activeTab === "Inventory")}
            </>
          ) : null}

          {activeTab === "Orders" ? (
            <>
              <View style={styles.staffPageHeading}>
                <Text style={styles.staffEyebrow}>{orderFilter === "payments" ? "PAYMENT REVIEW" : "ORDER MANAGEMENT"}</Text>
                <Text style={styles.staffTitle}>{orderFilter === "payments" ? "Verify Payments" : "Manage Orders"}</Text>
                <Text style={styles.staffSubtitle}>
                  Online payment status is verified automatically by the payment provider. Staff can verify cash received.
                </Text>
              </View>
              <View style={styles.staffFilterRow}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{ selected: orderFilter === "all" }}
                  onPress={() => setOrderFilter("all")}
                  style={[styles.staffFilterButton, orderFilter === "all" && styles.staffFilterButtonSelected]}
                >
                  <Text style={[styles.staffFilterText, orderFilter === "all" && styles.staffFilterTextSelected]}>All orders</Text>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{ selected: orderFilter === "payments" }}
                  onPress={() => setOrderFilter("payments")}
                  style={[styles.staffFilterButton, orderFilter === "payments" && styles.staffFilterButtonSelected]}
                >
                  <Text style={[styles.staffFilterText, orderFilter === "payments" && styles.staffFilterTextSelected]}>Awaiting payment</Text>
                </Pressable>
              </View>
              {renderOrderList()}
            </>
          ) : null}

          {activeTab === "Profile" ? (
            <>
              <View style={styles.staffPageHeading}>
                <Text style={styles.staffEyebrow}>ACCOUNT</Text>
                <Text style={styles.staffTitle}>Profile</Text>
                <Text style={styles.staffSubtitle}>Your staff sign-in details.</Text>
              </View>
              <View style={styles.staffProfileCard}>
                <View style={styles.staffProfileAvatar}>
                  <AppIcon name="UserRound" size={24} color={palette.emeraldDark} />
                </View>
                <Text style={styles.staffProfileName}>{profileName}</Text>
                <Text style={styles.staffProfileRole}>PHARMACY STAFF</Text>
                <View style={styles.staffProfileDetails}>
                  <Text style={styles.staffProfileLabel}>Email</Text>
                  <Text style={styles.staffProfileValue}>{profileEmail}</Text>
                  <Text style={styles.staffProfileLabel}>Role</Text>
                  <Text style={styles.staffProfileValue}>Staff</Text>
                </View>
                <Pressable
                  accessibilityRole="button"
                  onPress={async () => {
                    await clearAuthToken();
                    router.replace("/login");
                  }}
                  style={styles.staffLogoutButton}
                >
                  <AppIcon name="LogOut" size={16} color={palette.red} />
                  <Text style={styles.staffLogoutText}>Log out</Text>
                </Pressable>
              </View>
            </>
          ) : null}
        </View>
      </ScrollView>

      <View style={styles.staffBottomNav}>
        {staffNavigation.map((item) => (
          <Pressable
            key={item.label}
            accessibilityRole="button"
            accessibilityLabel={item.label}
            accessibilityState={{ selected: activeTab === item.label }}
            onPress={() => changeTab(item.label)}
            style={styles.staffBottomNavItem}
          >
            <View style={[
              styles.staffBottomIcon,
              activeTab === item.label && styles.staffBottomIconActive,
            ]}>
              <AppIcon
                name={item.icon}
                size={18}
                color={activeTab === item.label ? palette.emeraldDark : palette.muted}
              />
            </View>
            <Text style={[
              styles.staffBottomLabel,
              activeTab === item.label && styles.staffBottomLabelActive,
            ]}>{item.label}</Text>
          </Pressable>
        ))}
      </View>
    </SafeAreaView>
  );
}

function AdminDashboardContent({ role }: { role: UserRole }) {
  const { width } = useWindowDimensions();
  const [activeTab, setActiveTab] = useState("Overview");
  const [medicines, setMedicines] = useState<MedicineInventoryItem[]>([]);
  const [medicinesLoading, setMedicinesLoading] = useState(true);
  const [medicineError, setMedicineError] = useState<string | null>(null);
  const isWide = width >= 800;
  const lowStockMedicines = medicines.filter((medicine) => medicine.currentStock <= medicine.reorderLevel);

  useEffect(() => {
    let isMounted = true;

    const loadMedicines = async () => {
      try {
        const user = auth.currentUser;
        if (!user) throw new Error("Please log in to view medicine inventory.");
        const inventory = await getMedicines(await user.getIdToken());
        if (isMounted) setMedicines(inventory);
      } catch (error) {
        if (isMounted) {
          setMedicineError(error instanceof Error ? error.message : "Unable to load medicine inventory.");
        }
      } finally {
        if (isMounted) setMedicinesLoading(false);
      }
    };

    void loadMedicines();
    return () => {
      isMounted = false;
    };
  }, []);

  const dashboardStats: DashboardStat[] = [
    stats[0],
    stats[1],
    {
      label: "Low stock items",
      value: String(lowStockMedicines.length),
      change: "Needs attention",
      tone: palette.orange,
      icon: "AlertCircle",
    },
    stats[2],
  ];

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <View style={[styles.shell, isWide && styles.wideShell]}>
          <View style={styles.header}>
            <View style={styles.brandRow}>
              <BrandMark />
              <View>
                <Text style={styles.brand}>PharmaCare</Text>
                <Text style={styles.brandCaption}>PHARMACY MANAGEMENT</Text>
              </View>
            </View>
            <View style={styles.headerActions}>
              <Pressable style={styles.iconButton} accessibilityLabel="Notifications">
                <AppIcon name="Bell" size={17} color={palette.emeraldDark} />
                <View style={styles.notificationDot} />
              </Pressable>
              <View style={styles.avatar}><Text style={styles.avatarText}>{role === "admin" ? "AD" : "ST"}</Text></View>
              {isWide ? <Text style={styles.userName}>{role === "admin" ? "Admin" : "Staff"}</Text> : null}
              <Pressable
                onPress={async () => {
                  await clearAuthToken();
                  router.replace("/login");
                }}
                style={styles.logoutButton}
              >
                <Text style={styles.logoutText}>Log out</Text>
              </Pressable>
            </View>
          </View>

          <View style={[styles.navigation, role === "admin" && styles.navigationAdmin]}>
            {["Overview", "Inventory", "Orders", "Customers", ...(role === "admin" ? ["Coupons"] : [])].map((tab) => (
              <Pressable key={tab} onPress={() => setActiveTab(tab)} style={[styles.navItem, activeTab === tab && styles.navItemActive]}>
                <Text style={[styles.navText, activeTab === tab && styles.navTextActive]}>{tab}</Text>
              </Pressable>
            ))}
          </View>

          {role === "admin" && activeTab === "Coupons" ? <CouponManagement /> : null}
          <View style={activeTab === "Coupons" ? styles.hiddenDashboardContent : undefined}>
          <View style={styles.greetingRow}>
            <View>
              <Text style={styles.eyebrow}>MONDAY, 06 SEPTEMBER 2026</Text>
              <Text style={styles.title}>Good morning, {role === "admin" ? "Admin" : "Staff"}</Text>
              <Text style={styles.subtitle}>Here&apos;s what&apos;s happening at your pharmacy today.</Text>
            </View>
            <Pressable style={styles.primaryButton}>
              <AppIcon name="Plus" size={17} color={palette.white} />
              <Text style={styles.primaryButtonText}>New sale</Text>
            </Pressable>
          </View>

          <View style={styles.statsGrid}>
            {dashboardStats.map((stat) => (
              <View key={stat.label} style={styles.statCard}>
                <View style={[styles.statIcon, { backgroundColor: stat.tone + "18" }]}>
                  <AppIcon name={stat.icon} size={17} color={stat.tone} />
                </View>
                <Text style={styles.statLabel}>{stat.label}</Text>
                <Text style={styles.statValue}>{stat.value}</Text>
                <Text style={[styles.statChange, { color: stat.tone }]}>{stat.change}</Text>
              </View>
            ))}
          </View>

          <View style={[styles.contentGrid, isWide && styles.contentGridWide]}>
            <View style={styles.mainColumn}>
              <View style={styles.panel}>
                <View style={styles.panelHeader}>
                  <View><Text style={styles.panelTitle}>Sales overview</Text><Text style={styles.panelHint}>Revenue performance this week</Text></View>
                  <Pressable style={styles.periodButton}>
                    <View style={styles.periodRow}>
                      <Text style={styles.periodText}>This week</Text>
                      <AppIcon name="ChevronDown" size={13} color={palette.muted} />
                    </View>
                  </Pressable>
                </View>
                <View style={styles.chartSummary}><Text style={styles.chartTotal}>৳4,280</Text><Text style={styles.chartChange}>+18.2% from last week</Text></View>
                <View style={styles.chart}>
                  {[42, 62, 50, 76, 58, 92, 70].map((height, index) => (
                    <View key={index} style={styles.chartColumn}>
                      <View style={[styles.chartBar, { height, backgroundColor: index === 5 ? palette.emerald : palette.mint }]} />
                      <Text style={styles.chartDay}>{["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"][index]}</Text>
                    </View>
                  ))}
                </View>
              </View>

              <View style={styles.panel}>
                <View style={styles.panelHeader}><View><Text style={styles.panelTitle}>Recent orders</Text><Text style={styles.panelHint}>Your latest pharmacy transactions</Text></View><Pressable><Text style={styles.viewAll}>View all</Text></Pressable></View>
                {orders.map((order) => (
                  <View key={order.id} style={styles.orderRow}>
                  <View style={[styles.orderIcon, { backgroundColor: order.tone }]}><AppIcon name="ShoppingBag" size={16} color={palette.emeraldDark} /></View>
                    <View style={styles.orderCustomer}><Text style={styles.orderId}>{order.id}</Text><Text style={styles.orderMeta}>{order.customer} · {order.items}</Text></View>
                    <Text style={styles.orderAmount}>{order.amount}</Text>
                    <Text style={[styles.orderStatus, { color: order.status === "Pending" ? palette.orange : palette.emeraldDark }]}>{order.status}</Text>
                  </View>
                ))}
              </View>
            </View>

            <View style={styles.sideColumn}>
              <View style={styles.panel}>
                <View style={styles.panelHeader}><View><Text style={styles.panelTitle}>Low stock alert</Text><Text style={styles.panelHint}>Items that need replenishing</Text></View><Text style={styles.alertCount}>{lowStockMedicines.length}</Text></View>
                {medicinesLoading ? (
                  <Text style={styles.inventoryMessage}>Loading medicine inventory...</Text>
                ) : medicineError ? (
                  <Text style={styles.inventoryError}>{medicineError}</Text>
                ) : lowStockMedicines.length === 0 ? (
                  <Text style={styles.inventoryMessage}>
                    {medicines.length === 0 ? "No medicines found in the database." : "No medicines are currently low on stock."}
                  </Text>
                ) : lowStockMedicines.slice(0, 5).map((item) => {
                  const stockRatio = item.reorderLevel > 0 ? item.currentStock / item.reorderLevel : 0;
                  const tone = stockRatio <= 0.5 ? palette.red : palette.orange;
                  const level = Math.max(0, Math.min(100, stockRatio * 100));
                  return (
                    <View key={item.id} style={styles.inventoryRow}>
                      <View style={styles.inventoryCopy}>
                        <Text style={styles.inventoryName}>{item.name}</Text>
                        <Text style={styles.inventoryDetail}>{item.currentStock} units left · reorder at {item.reorderLevel}</Text>
                        <View style={styles.progressTrack}>
                          <View style={[styles.progressFill, { width: `${level}%`, backgroundColor: tone }]} />
                        </View>
                      </View>
                      <AppIcon name="ChevronRight" size={18} color={tone} />
                    </View>
                  );
                })}
                <Pressable style={styles.outlineButton}><Text style={styles.outlineButtonText}>Review inventory</Text></Pressable>
              </View>
              <View style={styles.tipPanel}><Text style={styles.tipLabel}>QUICK TIP</Text><Text style={styles.tipTitle}>Keep your shelves ready.</Text><Text style={styles.tipCopy}>Review low stock items before the afternoon rush to avoid missed sales.</Text><Pressable style={styles.tipLinkRow}><Text style={styles.tipLink}>Open inventory</Text><AppIcon name="ArrowRight" size={14} color={palette.white} /></Pressable></View>
            </View>
          </View>
          </View>
        </View>
      </ScrollView>
      <View style={styles.footerMenu}>
        <View style={styles.footerMenuInner}>
          {(role === "admin"
            ? [...footerItems, { label: "Coupons", icon: "Star" as const, tab: "Coupons" }]
            : footerItems).map((item) => (
            <Pressable
              key={item.label}
              accessibilityRole="button"
              accessibilityLabel={item.label}
              onPress={() => setActiveTab(item.tab)}
              style={styles.footerItem}
            >
              <View style={[styles.footerIconWrap, activeTab === item.tab && styles.footerIconWrapActive]}>
                <AppIcon name={item.icon} size={17} color={activeTab === item.tab ? palette.emeraldDark : palette.muted} />
              </View>
              <Text style={[styles.footerLabel, activeTab === item.tab && styles.footerLabelActive]}>{item.label}</Text>
            </Pressable>
          ))}
        </View>
      </View>
    </SafeAreaView>
  );
}

function DashboardContent({ role }: { role: UserRole }) {
  if (role === "staff") return <StaffDashboardContent />;
  return <AdminDashboardContent role={role} />;
}

const styles = StyleSheet.create({
  staffSafeArea: { flex: 1, backgroundColor: palette.background },
  staffScrollContent: { flexGrow: 1, alignItems: "center", paddingBottom: 112 },
  staffShell: { width: "100%", maxWidth: 850, flex: 1, paddingHorizontal: 18 },
  staffWideShell: { maxWidth: 1040, paddingHorizontal: 28 },
  staffHeader: {
    minHeight: 72,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderBottomWidth: 1,
    borderBottomColor: palette.border,
  },
  staffRefreshButton: {
    minHeight: 38,
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    borderWidth: 1,
    borderColor: palette.border,
    borderRadius: 10,
    paddingHorizontal: 10,
    backgroundColor: palette.white,
  },
  staffRefreshText: { color: palette.emeraldDark, fontSize: 11, fontWeight: "700" },
  staffGreeting: { paddingTop: 25, paddingBottom: 8 },
  staffPageHeading: { paddingTop: 26, paddingBottom: 10 },
  staffEyebrow: { color: palette.emerald, fontSize: 10, fontWeight: "800", letterSpacing: 1.2 },
  staffTitle: { marginTop: 6, color: palette.text, fontSize: 25, fontWeight: "800" },
  staffSubtitle: { marginTop: 6, color: palette.muted, fontSize: 13, lineHeight: 19 },
  staffSectionHeader: {
    minHeight: 42,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 14,
    marginBottom: 9,
  },
  staffSectionTitle: { color: palette.text, fontSize: 16, fontWeight: "800" },
  staffStatsGrid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  staffStatCard: {
    flexGrow: 1,
    flexBasis: 155,
    minHeight: 130,
    borderWidth: 1,
    borderColor: palette.border,
    borderRadius: 16,
    padding: 14,
    backgroundColor: palette.white,
  },
  staffStatIcon: {
    width: 34,
    height: 34,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 11,
  },
  staffStatValue: { marginTop: 10, color: palette.text, fontSize: 25, fontWeight: "800" },
  staffStatLabel: { marginTop: 3, color: palette.muted, fontSize: 11, fontWeight: "600" },
  staffQuickGrid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  staffQuickCard: {
    flexGrow: 1,
    flexBasis: 155,
    minHeight: 126,
    borderWidth: 1,
    borderColor: palette.border,
    borderRadius: 15,
    padding: 14,
    backgroundColor: palette.white,
  },
  staffQuickIcon: {
    width: 34,
    height: 34,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 11,
    backgroundColor: palette.mint,
  },
  staffQuickTitle: { marginTop: 11, color: palette.text, fontSize: 12, fontWeight: "800" },
  staffQuickDescription: { marginTop: 4, color: palette.muted, fontSize: 10, lineHeight: 15 },
  staffSeeAll: { color: palette.emeraldDark, fontSize: 11, fontWeight: "800" },
  staffOrderCard: {
    marginBottom: 11,
    borderWidth: 1,
    borderColor: palette.border,
    borderRadius: 15,
    padding: 14,
    backgroundColor: palette.white,
  },
  staffOrderHeader: { flexDirection: "row", alignItems: "flex-start", gap: 9 },
  staffOrderCopy: { flex: 1 },
  staffOrderNumber: { color: palette.text, fontSize: 13, fontWeight: "800" },
  staffOrderDate: { marginTop: 4, color: palette.muted, fontSize: 10 },
  staffStatusBadge: {
    borderRadius: 9,
    paddingHorizontal: 8,
    paddingVertical: 5,
    backgroundColor: palette.mint,
  },
  staffStatusText: { color: palette.emeraldDark, fontSize: 9, fontWeight: "800" },
  staffOrderCustomer: { marginTop: 12, color: palette.text, fontSize: 11, fontWeight: "700" },
  staffOrderItems: { marginTop: 5, color: palette.muted, fontSize: 10, lineHeight: 15 },
  staffOrderFooter: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
    marginTop: 12,
    paddingTop: 11,
    borderTopWidth: 1,
    borderTopColor: palette.border,
  },
  staffOrderTotal: { color: palette.text, fontSize: 15, fontWeight: "800" },
  staffPaymentStatus: { marginTop: 4, color: palette.muted, fontSize: 9 },
  staffOrderActions: { flexDirection: "row", flexWrap: "wrap", justifyContent: "flex-end", gap: 7 },
  staffPrimaryAction: {
    minHeight: 36,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 9,
    paddingHorizontal: 10,
    backgroundColor: palette.emeraldDark,
  },
  staffPrimaryActionText: { color: palette.white, fontSize: 10, fontWeight: "800" },
  staffSecondaryAction: {
    minHeight: 36,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: palette.emerald,
    borderRadius: 9,
    paddingHorizontal: 10,
  },
  staffSecondaryActionText: { color: palette.emeraldDark, fontSize: 10, fontWeight: "800" },
  staffAwaitingPayment: { maxWidth: 120, color: palette.orange, fontSize: 9, fontWeight: "700", textAlign: "right" },
  staffDisabled: { opacity: 0.6 },
  staffSearchBox: {
    minHeight: 46,
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
    borderWidth: 1,
    borderColor: palette.border,
    borderRadius: 12,
    paddingHorizontal: 12,
    marginTop: 9,
    marginBottom: 14,
    backgroundColor: palette.white,
  },
  staffSearchInput: { flex: 1, minHeight: 44, color: palette.text, fontSize: 13 },
  staffMedicineCard: {
    marginBottom: 10,
    borderWidth: 1,
    borderColor: palette.border,
    borderRadius: 14,
    padding: 14,
    backgroundColor: palette.white,
  },
  staffMedicineHeader: { flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", gap: 10 },
  staffMedicineCopy: { flex: 1 },
  staffMedicineName: { color: palette.text, fontSize: 13, fontWeight: "800" },
  staffMedicineMeta: { marginTop: 5, color: palette.muted, fontSize: 10 },
  staffMedicineExpiry: { marginTop: 4, color: palette.muted, fontSize: 10 },
  staffStockBadge: { borderRadius: 8, paddingHorizontal: 8, paddingVertical: 5, backgroundColor: palette.mint },
  staffStockBadgeLow: { backgroundColor: palette.orangeSoft },
  staffStockBadgeText: { color: palette.emeraldDark, fontSize: 9, fontWeight: "800" },
  staffStockBadgeTextLow: { color: palette.red },
  staffTextAction: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 12, paddingVertical: 4 },
  staffTextActionLabel: { color: palette.emeraldDark, fontSize: 11, fontWeight: "800" },
  staffStockEditor: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    marginTop: 12,
    paddingTop: 11,
    borderTopWidth: 1,
    borderTopColor: palette.border,
  },
  staffStockStep: {
    width: 34,
    height: 36,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 9,
    backgroundColor: palette.mint,
  },
  staffStockInput: {
    minWidth: 48,
    height: 36,
    borderWidth: 1,
    borderColor: palette.border,
    borderRadius: 8,
    paddingHorizontal: 5,
    color: palette.text,
    fontSize: 12,
    fontWeight: "800",
    textAlign: "center",
  },
  staffSaveStock: {
    flex: 1,
    minHeight: 36,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 9,
    paddingHorizontal: 9,
    backgroundColor: palette.emeraldDark,
  },
  staffStateCard: {
    minHeight: 110,
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    borderWidth: 1,
    borderColor: palette.border,
    borderRadius: 14,
    padding: 18,
    marginBottom: 12,
    backgroundColor: palette.white,
  },
  staffStateText: { color: palette.muted, fontSize: 12, textAlign: "center" },
  staffFilterRow: { flexDirection: "row", gap: 8, marginTop: 8, marginBottom: 14 },
  staffFilterButton: {
    minHeight: 36,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: palette.border,
    borderRadius: 9,
    paddingHorizontal: 11,
    backgroundColor: palette.white,
  },
  staffFilterButtonSelected: { borderColor: palette.emerald, backgroundColor: palette.mint },
  staffFilterText: { color: palette.muted, fontSize: 10, fontWeight: "700" },
  staffFilterTextSelected: { color: palette.emeraldDark },
  staffProfileCard: {
    alignItems: "center",
    borderWidth: 1,
    borderColor: palette.border,
    borderRadius: 16,
    padding: 20,
    backgroundColor: palette.white,
  },
  staffProfileAvatar: {
    width: 64,
    height: 64,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 32,
    backgroundColor: palette.mint,
  },
  staffProfileName: { marginTop: 12, color: palette.text, fontSize: 17, fontWeight: "800" },
  staffProfileRole: { marginTop: 4, color: palette.emeraldDark, fontSize: 9, fontWeight: "800", letterSpacing: 1 },
  staffProfileDetails: { alignSelf: "stretch", marginTop: 18, borderTopWidth: 1, borderTopColor: palette.border, paddingTop: 14 },
  staffProfileLabel: { marginTop: 8, color: palette.muted, fontSize: 10 },
  staffProfileValue: { marginTop: 4, color: palette.text, fontSize: 12, fontWeight: "700" },
  staffLogoutButton: {
    minHeight: 42,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    alignSelf: "stretch",
    marginTop: 20,
    borderWidth: 1,
    borderColor: "#f0d7d4",
    borderRadius: 10,
  },
  staffLogoutText: { color: palette.red, fontSize: 12, fontWeight: "800" },
  staffError: { marginTop: 10, color: palette.red, fontSize: 11, lineHeight: 16 },
  staffNotice: {
    marginTop: 10,
    borderRadius: 9,
    padding: 10,
    color: palette.emeraldDark,
    backgroundColor: palette.mint,
    fontSize: 11,
  },
  staffBottomNav: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    minHeight: 70,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-around",
    paddingHorizontal: 6,
    paddingTop: 5,
    paddingBottom: 9,
    borderTopWidth: 1,
    borderTopColor: palette.border,
    backgroundColor: palette.white,
  },
  staffBottomNavItem: { flex: 1, alignItems: "center", justifyContent: "center", gap: 2 },
  staffBottomIcon: { width: 34, height: 29, alignItems: "center", justifyContent: "center", borderRadius: 10 },
  staffBottomIconActive: { backgroundColor: palette.mint },
  staffBottomLabel: { color: palette.muted, fontSize: 9, fontWeight: "600" },
  staffBottomLabelActive: { color: palette.emeraldDark, fontWeight: "800" },
  staffPressed: { opacity: 0.76 },
  safeArea: { flex: 1, backgroundColor: palette.background },
  scrollContent: { paddingBottom: 124 },
  shell: { width: "100%", paddingHorizontal: 20 },
  wideShell: { maxWidth: 1180, alignSelf: "center", paddingHorizontal: 32 },
  header: { minHeight: 82, flexDirection: "row", alignItems: "center", justifyContent: "space-between", borderBottomWidth: 1, borderBottomColor: palette.border },
  brandRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  logoBadge: { width: 38, height: 38, borderRadius: 13, backgroundColor: palette.mint, justifyContent: "center", alignItems: "center" },
  logoPill: { width: 22, height: 17, borderRadius: 12, backgroundColor: palette.emerald, transform: [{ rotate: "-28deg" }], justifyContent: "center", alignItems: "center" },
  logoCrossHorizontal: { position: "absolute", width: 10, height: 3, borderRadius: 2, backgroundColor: palette.white },
  logoCrossVertical: { position: "absolute", width: 3, height: 10, borderRadius: 2, backgroundColor: palette.white },
  brand: { color: palette.emeraldDark, fontSize: 21, fontWeight: "800" },
  brandCaption: { color: palette.muted, fontSize: 8, fontWeight: "700", letterSpacing: 1 },
  headerActions: { flexDirection: "row", alignItems: "center", gap: 12 },
  iconButton: { width: 34, height: 34, borderRadius: 17, backgroundColor: palette.white, borderWidth: 1, borderColor: palette.border, alignItems: "center", justifyContent: "center" },
  notificationDot: { position: "absolute", top: 7, right: 8, width: 5, height: 5, borderRadius: 3, backgroundColor: palette.orange },
  avatar: { width: 34, height: 34, borderRadius: 17, backgroundColor: palette.emerald, justifyContent: "center", alignItems: "center" },
  avatarText: { color: palette.white, fontSize: 11, fontWeight: "800" },
  userName: { color: palette.text, fontSize: 14, fontWeight: "700", marginLeft: -5 },
  logoutButton: { paddingVertical: 8, paddingLeft: 2 },
  logoutText: { color: palette.muted, fontSize: 13, fontWeight: "700" },
  navigation: { flexDirection: "row", gap: 22, borderBottomWidth: 1, borderBottomColor: palette.border },
  navigationAdmin: { gap: 12 },
  hiddenDashboardContent: { display: "none" },
  navItem: { paddingVertical: 15, borderBottomWidth: 2, borderBottomColor: "transparent" },
  navItemActive: { borderBottomColor: palette.emerald },
  navText: { color: palette.muted, fontSize: 13, fontWeight: "700" },
  navTextActive: { color: palette.emeraldDark },
  greetingRow: { flexDirection: "row", alignItems: "flex-end", justifyContent: "space-between", paddingTop: 32, paddingBottom: 25, gap: 16 },
  eyebrow: { color: palette.emerald, fontSize: 10, fontWeight: "800", letterSpacing: 1.2, marginBottom: 7 },
  title: { color: palette.text, fontSize: 28, fontWeight: "800" },
  subtitle: { color: palette.muted, fontSize: 14, marginTop: 6 },
  primaryButton: { flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: palette.emerald, borderRadius: 10, paddingVertical: 12, paddingHorizontal: 16 },
  primaryButtonText: { color: palette.white, fontSize: 13, fontWeight: "800" },
  statsGrid: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  statCard: { flexGrow: 1, flexBasis: 190, minHeight: 142, backgroundColor: palette.white, borderWidth: 1, borderColor: palette.border, borderRadius: 12, padding: 16 },
  statIcon: { width: 32, height: 32, borderRadius: 9, alignItems: "center", justifyContent: "center", marginBottom: 12 },
  statLabel: { color: palette.muted, fontSize: 12, fontWeight: "700" },
  statValue: { color: palette.text, fontSize: 24, fontWeight: "800", marginTop: 5 },
  statChange: { fontSize: 11, fontWeight: "700", marginTop: 7 },
  contentGrid: { gap: 14, marginTop: 14 },
  contentGridWide: { flexDirection: "row", alignItems: "flex-start" },
  couponManager: { gap: 14, paddingBottom: 124 },
  couponAdminInput: {
    minHeight: 44,
    borderWidth: 1,
    borderColor: palette.border,
    borderRadius: 9,
    paddingHorizontal: 12,
    marginTop: 14,
    color: palette.text,
    fontSize: 13,
    backgroundColor: "#fbfefc",
  },
  couponTypeRow: { flexDirection: "row", gap: 9, marginTop: 12 },
  couponTypeButton: {
    flex: 1,
    minHeight: 40,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: palette.border,
    borderRadius: 9,
    paddingHorizontal: 8,
  },
  couponTypeButtonSelected: { borderColor: palette.emerald, backgroundColor: palette.mint },
  couponTypeText: { color: palette.muted, fontSize: 11, fontWeight: "700", textAlign: "center" },
  couponTypeTextSelected: { color: palette.emeraldDark },
  couponHelp: { color: palette.muted, fontSize: 11, lineHeight: 16, marginTop: 8 },
  couponButtonDisabled: { opacity: 0.6 },
  couponFeedback: { color: palette.emeraldDark, fontSize: 12, lineHeight: 18, marginTop: 10 },
  couponFeedbackError: { color: palette.red },
  couponLoading: { flexDirection: "row", alignItems: "center", gap: 10, marginTop: 16 },
  couponRow: {
    minHeight: 62,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
    borderTopWidth: 1,
    borderTopColor: palette.border,
    marginTop: 13,
    paddingTop: 12,
  },
  couponInfo: { flex: 1 },
  couponCode: { color: palette.text, fontSize: 13, fontWeight: "800" },
  couponActions: { flexDirection: "row", alignItems: "center", gap: 9 },
  couponStatus: { fontSize: 10, fontWeight: "800" },
  couponStatusActive: { color: palette.emeraldDark },
  couponStatusInactive: { color: palette.red },
  couponToggle: {
    minWidth: 80,
    minHeight: 34,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: palette.border,
    borderRadius: 8,
    paddingHorizontal: 8,
  },
  couponToggleText: { color: palette.emeraldDark, fontSize: 10, fontWeight: "800" },
  mainColumn: { flex: 1, gap: 14 },
  sideColumn: { flex: 0.62, gap: 14 },
  panel: { backgroundColor: palette.white, borderRadius: 12, borderWidth: 1, borderColor: palette.border, padding: 18 },
  panelHeader: { flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", gap: 10 },
  panelTitle: { color: palette.text, fontSize: 16, fontWeight: "800" },
  panelHint: { color: palette.muted, fontSize: 11, marginTop: 4 },
  periodButton: { borderWidth: 1, borderColor: palette.border, borderRadius: 7, paddingHorizontal: 9, paddingVertical: 7 },
  periodRow: { flexDirection: "row", alignItems: "center", gap: 5 },
  periodText: { color: palette.muted, fontSize: 11, fontWeight: "700" },
  chartSummary: { flexDirection: "row", alignItems: "baseline", gap: 10, marginTop: 22 },
  chartTotal: { color: palette.text, fontSize: 25, fontWeight: "800" },
  chartChange: { color: palette.emerald, fontSize: 11, fontWeight: "700" },
  chart: { height: 150, flexDirection: "row", alignItems: "flex-end", justifyContent: "space-around", marginTop: 6, paddingTop: 25 },
  chartColumn: { height: "100%", alignItems: "center", justifyContent: "flex-end", gap: 7 },
  chartBar: { width: 22, borderRadius: 6 },
  chartDay: { color: palette.muted, fontSize: 10 },
  viewAll: { color: palette.emeraldDark, fontSize: 12, fontWeight: "800" },
  orderRow: { minHeight: 62, flexDirection: "row", alignItems: "center", borderTopWidth: 1, borderTopColor: palette.border, marginTop: 14, paddingTop: 13, gap: 10 },
  orderIcon: { width: 32, height: 32, borderRadius: 9, alignItems: "center", justifyContent: "center" },
  orderCustomer: { flex: 1 },
  orderId: { color: palette.text, fontSize: 12, fontWeight: "800" },
  orderMeta: { color: palette.muted, fontSize: 11, marginTop: 4 },
  orderAmount: { color: palette.text, fontSize: 12, fontWeight: "800" },
  orderStatus: { width: 64, fontSize: 11, fontWeight: "800", textAlign: "right" },
  alertCount: { color: palette.orange, backgroundColor: palette.orangeSoft, borderRadius: 8, paddingHorizontal: 9, paddingVertical: 6, fontSize: 12, fontWeight: "800" },
  inventoryRow: { flexDirection: "row", alignItems: "center", gap: 10, borderTopWidth: 1, borderTopColor: palette.border, marginTop: 15, paddingTop: 14 },
  inventoryCopy: { flex: 1 },
  inventoryName: { color: palette.text, fontSize: 12, fontWeight: "800" },
  inventoryDetail: { color: palette.muted, fontSize: 11, marginTop: 4 },
  inventoryMessage: { color: palette.muted, fontSize: 12, lineHeight: 18, marginTop: 16 },
  inventoryError: { color: palette.red, fontSize: 12, lineHeight: 18, marginTop: 16 },
  progressTrack: { height: 5, backgroundColor: palette.background, borderRadius: 3, marginTop: 9, overflow: "hidden" },
  progressFill: { height: "100%", borderRadius: 3 },
  outlineButton: { alignItems: "center", borderWidth: 1, borderColor: palette.border, borderRadius: 8, paddingVertical: 10, marginTop: 18 },
  outlineButtonText: { color: palette.emeraldDark, fontSize: 12, fontWeight: "800" },
  tipPanel: { backgroundColor: palette.emeraldDark, borderRadius: 12, padding: 19 },
  tipLabel: { color: palette.mint, fontSize: 9, fontWeight: "800", letterSpacing: 1.2 },
  tipTitle: { color: palette.white, fontSize: 18, fontWeight: "800", marginTop: 12 },
  tipCopy: { color: "#bce6d7", fontSize: 12, lineHeight: 18, marginTop: 8 },
  tipLinkRow: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 18 },
  tipLink: { color: palette.white, fontSize: 12, fontWeight: "800" },
  footerMenu: { position: "absolute", left: 0, right: 0, bottom: 0, paddingHorizontal: 16, paddingBottom: 12, paddingTop: 8, backgroundColor: "rgba(243, 251, 247, 0.96)", borderTopWidth: 1, borderTopColor: palette.border },
  footerMenuInner: { width: "100%", maxWidth: 620, alignSelf: "center", minHeight: 62, flexDirection: "row", alignItems: "center", justifyContent: "space-around", backgroundColor: palette.white, borderWidth: 1, borderColor: palette.border, borderRadius: 18, paddingHorizontal: 8, shadowColor: palette.emeraldDark, shadowOffset: { width: 0, height: -4 }, shadowOpacity: 0.08, shadowRadius: 12, elevation: 8 },
  footerItem: { minWidth: 66, alignItems: "center", justifyContent: "center", paddingVertical: 6, gap: 3 },
  footerIconWrap: { width: 32, height: 27, borderRadius: 9, alignItems: "center", justifyContent: "center" },
  footerIconWrapActive: { backgroundColor: palette.mint },
  footerLabel: { color: palette.muted, fontSize: 10, fontWeight: "700" },
  footerLabelActive: { color: palette.emeraldDark },
});

export default function DashboardScreen() {
  return (
    <RoleGuard
      allowedRoles={staffRoles}
      render={(role) => <DashboardContent role={role} />}
    />
  );
}