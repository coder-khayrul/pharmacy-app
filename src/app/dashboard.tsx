import { router, type Href } from "expo-router";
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
  createAdminMedicine,
  createAdminStaffMember,
  createAdminCoupon,
  getAdminDashboardOverview,
  getAdminMedicines,
  getAdminOrders,
  getAdminReport,
  getAdminStaff,
  getStaffDashboardOverview,
  getStaffOrders,
  getAdminCoupons,
  getMedicines,
  setAdminMedicineActive,
  setAdminStaffActive,
  setAdminCouponActive,
  updateAdminMedicine,
  updateStaffMedicineStock,
  updateStaffOrderFulfillment,
  retryStaffOrderInvoice,
  reviewStaffBkashPayment,
  verifyStaffCashPayment,
  type AdminDashboardOverview,
  type AdminCoupon,
  type AdminMedicine,
  type AdminReport,
  type AdminStaffMember,
  type CouponDiscountType,
  type MedicineInventoryItem,
  type StaffDashboardOverview,
  type StaffOrder,
} from "@/lib/api";
import { AppIcon, type AppIconName } from "@/components/app-icon";
import { auth } from "@/Firebase/firebase.init";
import { RoleGuard } from "@/components/role-guard";
import { AppPalette as palette } from "@/constants/theme";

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

type StaffDashboardTab = "Home" | "Medicines" | "Inventory" | "Orders";
type StaffOrderFilter = "all" | "payments";

const staffNavigation: { label: StaffDashboardTab | "Profile"; icon: AppIconName }[] = [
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
  onReviewBkashPayment,
  onRetryInvoice,
}: {
  order: StaffOrder;
  busy: boolean;
  onAdvance: (orderId: string, nextStatus: "processing" | "ready" | "completed") => void;
  onVerifyPayment: (orderId: string) => void;
  onReviewBkashPayment: (orderId: string, decision: "approve" | "reject") => void;
  onRetryInvoice: (orderId: string) => void;
}) {
  const nextStatus = nextStaffFulfillment(order);
  const canVerifyCash = order.paymentMethod === "cash" && order.paymentStatus === "due";
  const canReviewBkash = order.paymentMethod === "bkash" && order.paymentStatus === "pending_verification";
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
      {canReviewBkash ? (
        <View style={styles.staffBkashDetails}>
          <Text style={styles.staffBkashHeading}>bKash payment submitted</Text>
          <Text style={styles.staffBkashDetail}>Sender: {order.bkashSenderNumber || "Not provided"}</Text>
          <Text style={styles.staffBkashDetail}>TrxID: {order.bkashTransactionId || "Not provided"}</Text>
          <Text style={styles.staffBkashDetail}>
            Submitted: ৳{(order.bkashSubmittedAmount ?? order.total).toFixed(2)}
          </Text>
        </View>
      ) : null}
      {order.invoiceEmailStatus ? (
        <Text style={styles.staffInvoiceStatus}>
          Invoice email: {formatStaffStatus(order.invoiceEmailStatus)}
        </Text>
      ) : null}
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
          {canReviewBkash ? (
            <>
              <Pressable
                accessibilityRole="button"
                disabled={busy}
                onPress={() => onReviewBkashPayment(order.id, "reject")}
                style={[styles.staffRejectAction, busy && styles.staffDisabled]}
              >
                {busy
                  ? <ActivityIndicator size="small" color={palette.red} />
                  : <Text style={styles.staffRejectActionText}>Reject</Text>}
              </Pressable>
              <Pressable
                accessibilityRole="button"
                disabled={busy}
                onPress={() => onReviewBkashPayment(order.id, "approve")}
                style={[styles.staffPrimaryAction, busy && styles.staffDisabled]}
              >
                {busy
                  ? <ActivityIndicator size="small" color={palette.white} />
                  : <Text style={styles.staffPrimaryActionText}>Approve payment</Text>}
              </Pressable>
            </>
          ) : null}
          {order.invoiceEmailStatus === "failed" ? (
            <Pressable
              accessibilityRole="button"
              disabled={busy}
              onPress={() => onRetryInvoice(order.id)}
              style={[styles.staffSecondaryAction, busy && styles.staffDisabled]}
            >
              {busy
                ? <ActivityIndicator size="small" color={palette.emeraldDark} />
                : <Text style={styles.staffSecondaryActionText}>Retry invoice email</Text>}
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
          ) : order.paymentStatus === "pending_verification" ? (
            <Text style={styles.staffAwaitingPayment}>Awaiting staff verification</Text>
          ) : order.paymentStatus === "pending" ? (
            <Text style={styles.staffAwaitingPayment}>
              {order.paymentMethod === "bkash" ? "Awaiting customer submission" : "Awaiting provider confirmation"}
            </Text>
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
      const message = error instanceof Error ? error.message : "Unable to update this order.";
      if (
        error instanceof Error &&
        (message.includes("changed") || message.includes("invoice email could not be sent"))
      ) {
        await loadOrders();
      }
      setOrdersError(message);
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

  const reviewBkashPayment = async (orderId: string, decision: "approve" | "reject") => {
    setUpdatingOrderId(orderId);
    setOrdersError("");
    setNotice("");
    try {
      if (!auth.currentUser) throw new Error("Please sign in again to review payments.");
      const result = await reviewStaffBkashPayment(
        await auth.currentUser.getIdToken(),
        orderId,
        decision,
      );
      setOrders((current) => current.map((order) =>
        order.id === orderId ? result.order : order));
      setNotice(`bKash payment for order #${result.order.orderNumber} ${decision === "approve" ? "approved" : "rejected"}.`);
      await Promise.all([loadDashboard(false), loadOrders()]);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to review this bKash payment.";
      setOrdersError(message);
    } finally {
      setUpdatingOrderId(null);
    }
  };

  const retryInvoiceEmail = async (orderId: string) => {
    setUpdatingOrderId(orderId);
    setOrdersError("");
    setNotice("");
    try {
      if (!auth.currentUser) throw new Error("Please sign in again to resend invoices.");
      const result = await retryStaffOrderInvoice(
        await auth.currentUser.getIdToken(),
        orderId,
      );
      setOrders((current) => current.map((order) =>
        order.id === orderId ? result.order : order));
      setNotice(`Invoice emailed to the customer for order #${result.order.orderNumber}.`);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to resend this invoice.";
      await loadOrders();
      setOrdersError(message);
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
        onReviewBkashPayment={(orderId, decision) => void reviewBkashPayment(orderId, decision)}
        onRetryInvoice={(orderId) => void retryInvoiceEmail(orderId)}
      />
    ));
  };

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
                  onReviewBkashPayment={(orderId, decision) => void reviewBkashPayment(orderId, decision)}
                  onRetryInvoice={(orderId) => void retryInvoiceEmail(orderId)}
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

        </View>
      </ScrollView>

      <View style={styles.staffBottomNav}>
        {staffNavigation.map((item) => (
          <Pressable
            key={item.label}
            accessibilityRole="button"
            accessibilityLabel={item.label}
            accessibilityState={{ selected: activeTab === item.label }}
            onPress={() => item.label === "Profile" ? router.push("/profile" as Href) : changeTab(item.label)}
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

type AdminDashboardTab = "Home" | "Medicines" | "Inventory" | "Staff" | "Reports" | "Orders" | "Payments" | "Coupons";
type AdminMedicineDraft = {
  name: string;
  price: string;
  currentStock: string;
  reorderLevel: string;
  expiryDate: string;
};

const emptyAdminMedicineDraft: AdminMedicineDraft = {
  name: "",
  price: "",
  currentStock: "0",
  reorderLevel: "5",
  expiryDate: "",
};

const formatTaka = (amount: number) =>
  `৳${amount.toLocaleString("en-BD", { maximumFractionDigits: 2 })}`;
const formatCompactTaka = (amount: number) =>
  amount >= 1000 ? `৳${(amount / 1000).toFixed(1)}k` : formatTaka(amount);
const formatAdminDate = (value: string) =>
  new Date(value).toLocaleDateString(undefined, { month: "short", day: "numeric" });

function AdminDashboardContent() {
  const { width } = useWindowDimensions();
  const [activeTab, setActiveTab] = useState<AdminDashboardTab>("Home");
  const [overview, setOverview] = useState<AdminDashboardOverview>({
    totalMedicines: 0,
    staffMembers: 0,
    todayOrders: 0,
    todaySales: 0,
    lowStockMedicines: 0,
    expiringMedicines: 0,
    recentOrders: [],
  });
  const [medicines, setMedicines] = useState<AdminMedicine[]>([]);
  const [staffMembers, setStaffMembers] = useState<AdminStaffMember[]>([]);
  const [orders, setOrders] = useState<StaffOrder[]>([]);
  const [report, setReport] = useState<AdminReport | null>(null);
  const [reportDays, setReportDays] = useState(7);
  const [medicineSearch, setMedicineSearch] = useState("");
  const [medicineFormOpen, setMedicineFormOpen] = useState(false);
  const [editingMedicineId, setEditingMedicineId] = useState<string | null>(null);
  const [medicineDraft, setMedicineDraft] = useState<AdminMedicineDraft>(emptyAdminMedicineDraft);
  const [newStaffName, setNewStaffName] = useState("");
  const [newStaffEmail, setNewStaffEmail] = useState("");
  const [overviewLoading, setOverviewLoading] = useState(true);
  const [medicinesLoading, setMedicinesLoading] = useState(false);
  const [staffLoading, setStaffLoading] = useState(false);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [reportLoading, setReportLoading] = useState(false);
  const [savingMedicine, setSavingMedicine] = useState(false);
  const [savingStaff, setSavingStaff] = useState(false);
  const [updatingMedicineId, setUpdatingMedicineId] = useState<string | null>(null);
  const [updatingStaffEmail, setUpdatingStaffEmail] = useState<string | null>(null);
  const [updatingOrderId, setUpdatingOrderId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const isWide = width >= 760;
  const currentUser = auth.currentUser;
  const firstName = currentUser?.displayName?.trim().split(/\s+/)[0] || "Admin";

  const getToken = async (action: string) => {
    if (!auth.currentUser) throw new Error(`Please sign in again to ${action}.`);
    return auth.currentUser.getIdToken();
  };

  const loadOverview = useCallback(async (showLoading = true) => {
    if (showLoading) setOverviewLoading(true);
    setError("");
    try {
      const result = await getAdminDashboardOverview(
        await getToken("load the admin dashboard"),
        new Date().getTimezoneOffset(),
      );
      setOverview(result);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Unable to load the admin dashboard.");
    } finally {
      if (showLoading) setOverviewLoading(false);
    }
  }, []);

  const loadMedicines = useCallback(async () => {
    setMedicinesLoading(true);
    setError("");
    try {
      const result = await getAdminMedicines(await getToken("load medicines"));
      setMedicines(result.medicines);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Unable to load medicines.");
    } finally {
      setMedicinesLoading(false);
    }
  }, []);

  const loadStaffMembers = useCallback(async () => {
    setStaffLoading(true);
    setError("");
    try {
      const result = await getAdminStaff(await getToken("load staff members"));
      setStaffMembers(result.staffMembers);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Unable to load staff members.");
    } finally {
      setStaffLoading(false);
    }
  }, []);

  const loadOrders = useCallback(async () => {
    setOrdersLoading(true);
    setError("");
    try {
      const result = await getAdminOrders(await getToken("load orders"), {
        limit: 100,
        paymentOnly: activeTab === "Payments",
      });
      setOrders(result.orders);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Unable to load orders.");
    } finally {
      setOrdersLoading(false);
    }
  }, [activeTab]);

  const loadReport = useCallback(async () => {
    setReportLoading(true);
    setError("");
    try {
      const result = await getAdminReport(
        await getToken("load reports"),
        reportDays,
        new Date().getTimezoneOffset(),
      );
      setReport(result);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Unable to load reports.");
    } finally {
      setReportLoading(false);
    }
  }, [reportDays]);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  useEffect(() => {
    if (activeTab === "Medicines" || activeTab === "Inventory") void loadMedicines();
    if (activeTab === "Staff") void loadStaffMembers();
    if (activeTab === "Orders" || activeTab === "Payments") void loadOrders();
    if (activeTab === "Reports") void loadReport();
  }, [activeTab, loadMedicines, loadOrders, loadReport, loadStaffMembers]);

  const navigate = (tab: AdminDashboardTab) => {
    setActiveTab(tab);
    setError("");
    setNotice("");
  };

  const filteredMedicines = medicines.filter((medicine) =>
    medicine.name.toLowerCase().includes(medicineSearch.trim().toLowerCase()));
  const lowStockMedicines = medicines.filter((medicine) =>
    medicine.active && medicine.currentStock <= medicine.reorderLevel);
  const expiringMedicines = medicines.filter((medicine) => {
    if (!medicine.active || !medicine.expiryDate) return false;
    const expiry = new Date(medicine.expiryDate).getTime();
    const now = Date.now();
    return expiry >= now && expiry <= now + 30 * 24 * 60 * 60 * 1000;
  });

  const editMedicine = (medicine: AdminMedicine) => {
    setEditingMedicineId(medicine.id);
    setMedicineDraft({
      name: medicine.name,
      price: medicine.price === null ? "" : String(medicine.price),
      currentStock: String(medicine.currentStock),
      reorderLevel: String(medicine.reorderLevel),
      expiryDate: medicine.expiryDate?.slice(0, 10) || "",
    });
    setMedicineFormOpen(true);
  };

  const saveMedicine = async () => {
    const name = medicineDraft.name.trim();
    const price = Number(medicineDraft.price);
    const currentStock = Number(medicineDraft.currentStock);
    const reorderLevel = Number(medicineDraft.reorderLevel);
    if (!name || !Number.isFinite(price) || price <= 0 ||
      !medicineDraft.reorderLevel.trim() ||
      !Number.isSafeInteger(reorderLevel) || reorderLevel < 0 ||
      (!editingMedicineId && (
        !medicineDraft.currentStock.trim() ||
        !Number.isSafeInteger(currentStock) ||
        currentStock < 0
      ))) {
      setError("Enter a medicine name, valid price, and whole-number stock values.");
      return;
    }
    setSavingMedicine(true);
    setError("");
    setNotice("");
    try {
      const idToken = await getToken("save this medicine");
      const payload = {
        name,
        price,
        reorderLevel,
        expiryDate: medicineDraft.expiryDate.trim() || null,
      };
      if (editingMedicineId) {
        await updateAdminMedicine(idToken, editingMedicineId, payload);
        setNotice(`${name} details updated.`);
      } else {
        await createAdminMedicine(idToken, {
          ...payload,
          currentStock,
        });
        setNotice(`${name} added to the medicine catalog.`);
      }
      setMedicineFormOpen(false);
      setEditingMedicineId(null);
      setMedicineDraft(emptyAdminMedicineDraft);
      await Promise.all([loadMedicines(), loadOverview(false)]);
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Unable to save this medicine.");
    } finally {
      setSavingMedicine(false);
    }
  };

  const toggleMedicineActive = async (medicine: AdminMedicine) => {
    setUpdatingMedicineId(medicine.id);
    setError("");
    setNotice("");
    try {
      const result = await setAdminMedicineActive(
        await getToken("update medicine availability"),
        medicine.id,
        !medicine.active,
      );
      setMedicines((current) => current.map((item) =>
        item.id === result.medicine.id ? result.medicine : item));
      setNotice(`${medicine.name} ${result.medicine.active ? "listed" : "hidden from the shop"}.`);
      await loadOverview(false);
    } catch (updateError) {
      setError(updateError instanceof Error ? updateError.message : "Unable to update medicine availability.");
    } finally {
      setUpdatingMedicineId(null);
    }
  };

  const updateStock = async (medicine: AdminMedicine, targetStock: number) => {
    if (!Number.isSafeInteger(targetStock) || targetStock < 0 || targetStock > 1_000_000_000) {
      setError("Stock must be a whole number between 0 and 1,000,000,000.");
      return;
    }
    if (targetStock === medicine.currentStock) return;
    setUpdatingMedicineId(medicine.id);
    setError("");
    setNotice("");
    try {
      const result = await updateStaffMedicineStock(
        await getToken("update inventory"),
        medicine.id,
        medicine.currentStock,
        targetStock,
      );
      setMedicines((current) => current.map((item) =>
        item.id === medicine.id ? { ...item, ...result.medicine } : item));
      setNotice(`${medicine.name} stock updated.`);
      await loadOverview(false);
    } catch (updateError) {
      setError(updateError instanceof Error ? updateError.message : "Unable to update stock.");
      if (updateError instanceof Error && updateError.message.includes("Stock changed")) {
        await loadMedicines();
      }
    } finally {
      setUpdatingMedicineId(null);
    }
  };

  const addStaffMember = async () => {
    const email = newStaffEmail.trim().toLowerCase();
    if (!email) {
      setError("Enter the staff member's email address.");
      return;
    }
    setSavingStaff(true);
    setError("");
    setNotice("");
    try {
      const result = await createAdminStaffMember(
        await getToken("assign staff access"),
        { email, name: newStaffName.trim() },
      );
      setStaffMembers((current) => [
        result.staffMember,
        ...current.filter((member) => member.email !== result.staffMember.email),
      ]);
      setNewStaffName("");
      setNewStaffEmail("");
      setNotice(`Staff access enabled for ${result.staffMember.email}. They can sign in with that verified email.`);
      await loadOverview(false);
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Unable to assign staff access.");
    } finally {
      setSavingStaff(false);
    }
  };

  const toggleStaffActive = async (member: AdminStaffMember) => {
    setUpdatingStaffEmail(member.email);
    setError("");
    setNotice("");
    try {
      const result = await setAdminStaffActive(
        await getToken("update staff access"),
        member.email,
        !member.active,
      );
      setStaffMembers((current) => current.map((item) =>
        item.email === result.staffMember.email ? result.staffMember : item));
      setNotice(`${member.email} staff access ${result.staffMember.active ? "enabled" : "disabled"}.`);
      await loadOverview(false);
    } catch (updateError) {
      setError(updateError instanceof Error ? updateError.message : "Unable to update staff access.");
    } finally {
      setUpdatingStaffEmail(null);
    }
  };

  const advanceOrder = async (
    orderId: string,
    fulfillmentStatus: "processing" | "ready" | "completed",
  ) => {
    setUpdatingOrderId(orderId);
    setError("");
    setNotice("");
    try {
      const result = await updateStaffOrderFulfillment(
        await getToken("process customer orders"),
        orderId,
        fulfillmentStatus,
      );
      setOrders((current) => current.map((order) =>
        order.id === orderId ? result.order : order));
      setNotice(`Order #${result.order.orderNumber} updated.`);
      await loadOverview(false);
    } catch (updateError) {
      const message = updateError instanceof Error ? updateError.message : "Unable to update this order.";
      if (
        updateError instanceof Error &&
        (message.includes("changed") || message.includes("invoice email could not be sent"))
      ) await loadOrders();
      setError(message);
    } finally {
      setUpdatingOrderId(null);
    }
  };

  const verifyCashPayment = async (orderId: string) => {
    setUpdatingOrderId(orderId);
    setError("");
    setNotice("");
    try {
      const result = await verifyStaffCashPayment(
        await getToken("verify this cash payment"),
        orderId,
      );
      setOrders((current) => current.map((order) =>
        order.id === orderId ? result.order : order));
      setNotice(`Cash payment for order #${result.order.orderNumber} verified.`);
      await loadOverview(false);
    } catch (updateError) {
      setError(updateError instanceof Error ? updateError.message : "Unable to verify this payment.");
    } finally {
      setUpdatingOrderId(null);
    }
  };

  const reviewBkashPayment = async (orderId: string, decision: "approve" | "reject") => {
    setUpdatingOrderId(orderId);
    setError("");
    setNotice("");
    try {
      const result = await reviewStaffBkashPayment(
        await getToken("review this bKash payment"),
        orderId,
        decision,
      );
      setOrders((current) => current.map((order) =>
        order.id === orderId ? result.order : order));
      setNotice(`bKash payment for order #${result.order.orderNumber} ${decision === "approve" ? "approved" : "rejected"}.`);
      await Promise.all([loadOverview(false), loadOrders()]);
    } catch (updateError) {
      const message = updateError instanceof Error ? updateError.message : "Unable to review this bKash payment.";
      setError(message);
    } finally {
      setUpdatingOrderId(null);
    }
  };

  const retryInvoiceEmail = async (orderId: string) => {
    setUpdatingOrderId(orderId);
    setError("");
    setNotice("");
    try {
      const result = await retryStaffOrderInvoice(
        await getToken("resend this order invoice"),
        orderId,
      );
      setOrders((current) => current.map((order) =>
        order.id === orderId ? result.order : order));
      setNotice(`Invoice emailed to the customer for order #${result.order.orderNumber}.`);
    } catch (updateError) {
      const message = updateError instanceof Error ? updateError.message : "Unable to resend this invoice.";
      await loadOrders();
      setError(message);
    } finally {
      setUpdatingOrderId(null);
    }
  };

  const refreshCurrentTab = () => {
    void loadOverview();
    if (activeTab === "Medicines" || activeTab === "Inventory") void loadMedicines();
    if (activeTab === "Staff") void loadStaffMembers();
    if (activeTab === "Orders" || activeTab === "Payments") void loadOrders();
    if (activeTab === "Reports") void loadReport();
  };

  const adminStats: { label: string; value: string; icon: AppIconName; color: string; hint: string }[] = [
    { label: "Total medicines", value: String(overview.totalMedicines).padStart(2, "0"), icon: "Pill", color: palette.emerald, hint: "Active catalog" },
    { label: "Staff members", value: String(overview.staffMembers).padStart(2, "0"), icon: "Users", color: palette.blue, hint: "With access" },
    { label: "Today's orders", value: String(overview.todayOrders).padStart(2, "0"), icon: "ClipboardList", color: palette.orange, hint: "Orders received" },
    { label: "Today's sales", value: formatCompactTaka(overview.todaySales), icon: "Banknote", color: palette.red, hint: "Paid orders" },
  ];
  const adminNavigation: { label: AdminDashboardTab | "Profile"; icon: AppIconName }[] = [
    { label: "Home", icon: "Home" },
    { label: "Medicines", icon: "Pill" },
    { label: "Inventory", icon: "Package" },
    { label: "Staff", icon: "Users" },
    { label: "Reports", icon: "Activity" },
    { label: "Profile", icon: "UserRound" },
  ];

  const renderMedicineForm = () => (
    <View style={styles.adminFormCard}>
      <View style={styles.adminFormHeader}>
        <View style={styles.adminFormIntro}>
          <Text style={styles.adminFormTitle}>{editingMedicineId ? "Edit medicine details" : "Add a medicine"}</Text>
          <Text style={styles.adminFormHint}>
            {editingMedicineId ? "Update catalog details; use Inventory to change stock." : "New medicines are added to the customer shop."}
          </Text>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close medicine form"
          onPress={() => {
            setMedicineFormOpen(false);
            setEditingMedicineId(null);
            setMedicineDraft(emptyAdminMedicineDraft);
          }}
        >
          <AppIcon name="X" color={palette.muted} />
        </Pressable>
      </View>
      <Text style={styles.adminFieldLabel}>Medicine name</Text>
      <TextInput
        accessibilityLabel="Medicine name"
        onChangeText={(name) => setMedicineDraft((current) => ({ ...current, name }))}
        placeholder="e.g. Paracetamol 500 mg"
        placeholderTextColor={palette.muted}
        value={medicineDraft.name}
        style={styles.adminTextInput}
      />
      <View style={styles.adminFieldRow}>
        <View style={styles.adminField}>
          <Text style={styles.adminFieldLabel}>Price (৳)</Text>
          <TextInput
            accessibilityLabel="Medicine price in taka"
            keyboardType="decimal-pad"
            onChangeText={(price) => setMedicineDraft((current) => ({ ...current, price }))}
            placeholder="0.00"
            placeholderTextColor={palette.muted}
            value={medicineDraft.price}
            style={styles.adminTextInput}
          />
        </View>
        {!editingMedicineId ? (
          <View style={styles.adminField}>
            <Text style={styles.adminFieldLabel}>Opening stock</Text>
            <TextInput
              accessibilityLabel="Opening stock quantity"
              keyboardType="number-pad"
              onChangeText={(currentStock) => setMedicineDraft((current) => ({ ...current, currentStock }))}
              placeholder="0"
              placeholderTextColor={palette.muted}
              value={medicineDraft.currentStock}
              style={styles.adminTextInput}
            />
          </View>
        ) : null}
      </View>
      <View style={styles.adminFieldRow}>
        <View style={styles.adminField}>
          <Text style={styles.adminFieldLabel}>Reorder level</Text>
          <TextInput
            accessibilityLabel="Reorder level"
            keyboardType="number-pad"
            onChangeText={(reorderLevel) => setMedicineDraft((current) => ({ ...current, reorderLevel }))}
            placeholder="5"
            placeholderTextColor={palette.muted}
            value={medicineDraft.reorderLevel}
            style={styles.adminTextInput}
          />
        </View>
        <View style={styles.adminField}>
          <Text style={styles.adminFieldLabel}>Expiry date (optional)</Text>
          <TextInput
            accessibilityLabel="Expiry date"
            onChangeText={(expiryDate) => setMedicineDraft((current) => ({ ...current, expiryDate }))}
            placeholder="YYYY-MM-DD"
            placeholderTextColor={palette.muted}
            value={medicineDraft.expiryDate}
            style={styles.adminTextInput}
          />
        </View>
      </View>
      <View style={styles.adminFormButtons}>
        <Pressable
          accessibilityRole="button"
          disabled={savingMedicine}
          onPress={() => void saveMedicine()}
          style={[styles.adminPrimaryButton, savingMedicine && styles.adminDisabled]}
        >
          {savingMedicine
            ? <ActivityIndicator size="small" color={palette.white} />
            : <Text style={styles.adminPrimaryButtonText}>{editingMedicineId ? "Save changes" : "Add medicine"}</Text>}
        </Pressable>
      </View>
    </View>
  );

  const renderMedicineRows = (forInventory: boolean) => {
    if (medicinesLoading) {
      return <AdminLoading message="Loading medicine catalog..." />;
    }
    const displayedMedicines = forInventory
      ? filteredMedicines.filter((medicine) => medicine.active)
      : filteredMedicines;
    if (displayedMedicines.length === 0) {
      return <AdminEmpty message={forInventory ? "No active medicines to manage." : "No medicines match your search."} />;
    }
    return displayedMedicines.map((medicine) => {
      const isLow = medicine.active && medicine.currentStock <= medicine.reorderLevel;
      return (
        <View key={medicine.id} style={styles.adminMedicineCard}>
          <View style={styles.adminMedicineTop}>
            <View style={styles.adminMedicineDetails}>
              <Text style={styles.adminMedicineName}>{medicine.name}</Text>
              <Text style={styles.adminMedicineSubline}>
                {medicine.price === null ? "Price not set" : formatTaka(medicine.price)} · {medicine.currentStock} in stock · reorder at {medicine.reorderLevel}
              </Text>
              <Text style={styles.adminMedicineExpiry}>
                {medicine.expiryDate ? `Expires ${formatAdminDate(medicine.expiryDate)}` : "Expiry date not recorded"}
              </Text>
            </View>
            <View style={[
              styles.adminStatusPill,
              !medicine.active && styles.adminStatusPillInactive,
              isLow && styles.adminStatusPillWarning,
            ]}>
              <Text style={[
                styles.adminStatusPillText,
                !medicine.active && styles.adminStatusTextInactive,
                isLow && styles.adminStatusTextWarning,
              ]}>
                {!medicine.active ? "Hidden" : isLow ? "Low stock" : "Active"}
              </Text>
            </View>
          </View>
          {forInventory ? (
            <InventoryStockControl
              medicine={medicine}
              busy={updatingMedicineId === medicine.id}
              onSave={(targetStock) => void updateStock(medicine, targetStock)}
            />
          ) : (
            <View style={styles.adminMedicineActions}>
              <Pressable
                accessibilityRole="button"
                onPress={() => editMedicine(medicine)}
                style={styles.adminTextButton}
              >
                <AppIcon name="Settings" size={14} color={palette.emeraldDark} />
                <Text style={styles.adminTextButtonLabel}>Edit details</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                disabled={updatingMedicineId === medicine.id}
                onPress={() => void toggleMedicineActive(medicine)}
                style={styles.adminTextButton}
              >
                {updatingMedicineId === medicine.id
                  ? <ActivityIndicator size="small" color={palette.emeraldDark} />
                  : <AppIcon name={medicine.active ? "X" : "Check"} size={14} color={palette.emeraldDark} />}
                <Text style={styles.adminTextButtonLabel}>{medicine.active ? "Hide" : "Restore"}</Text>
              </Pressable>
            </View>
          )}
        </View>
      );
    });
  };

  const renderOrders = () => {
    if (ordersLoading) return <AdminLoading message="Loading customer orders..." />;
    if (orders.length === 0) {
      return <AdminEmpty message={activeTab === "Payments" ? "No payments are awaiting review." : "No customer orders yet."} />;
    }
    return orders.map((order) => (
      <StaffOrderCard
        key={order.id}
        order={order}
        busy={updatingOrderId === order.id}
        onAdvance={(orderId, nextStatus) => void advanceOrder(orderId, nextStatus)}
        onVerifyPayment={(orderId) => void verifyCashPayment(orderId)}
        onReviewBkashPayment={(orderId, decision) => void reviewBkashPayment(orderId, decision)}
        onRetryInvoice={(orderId) => void retryInvoiceEmail(orderId)}
      />
    ));
  };

  const renderStaffRows = () => {
    if (staffLoading) return <AdminLoading message="Loading staff access..." />;
    if (staffMembers.length === 0) return <AdminEmpty message="No staff members are assigned yet." />;
    return staffMembers.map((member) => (
      <View key={member.email} style={styles.adminStaffCard}>
        <View style={styles.adminStaffAvatar}>
          <AppIcon name="UserRound" size={19} color={palette.emeraldDark} />
        </View>
        <View style={styles.adminStaffDetails}>
          <Text style={styles.adminStaffName}>{member.name || member.email.split("@")[0]}</Text>
          <Text style={styles.adminStaffEmail}>{member.email}</Text>
          <Text style={styles.adminStaffSource}>
            {member.source === "configuration" ? "Configured on server" : "Managed by admin"}
          </Text>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ disabled: updatingStaffEmail === member.email }}
          disabled={updatingStaffEmail === member.email}
          onPress={() => void toggleStaffActive(member)}
          style={[
            styles.adminStaffToggle,
            member.active && styles.adminStaffToggleActive,
            updatingStaffEmail === member.email && styles.adminDisabled,
          ]}
        >
          {updatingStaffEmail === member.email
            ? <ActivityIndicator size="small" color={palette.emeraldDark} />
            : <Text style={[
              styles.adminStaffToggleText,
              member.active && styles.adminStaffToggleTextActive,
            ]}>{member.active ? "Disable" : "Enable"}</Text>}
        </Pressable>
      </View>
    ));
  };

  const renderReport = () => {
    if (reportLoading) return <AdminLoading message="Preparing your report..." />;
    if (!report) return <AdminEmpty message="Report data is unavailable. Try refreshing." />;
    const maxSales = Math.max(...report.dailyTotals.map((day) => day.sales), 1);
    return (
      <>
        <View style={styles.adminReportSummary}>
          <ReportSummary label="Sales" value={formatTaka(report.totalSales)} />
          <ReportSummary label="Orders" value={String(report.totalOrders)} />
          <ReportSummary label="Paid" value={String(report.paidOrders)} />
        </View>
        <View style={styles.adminPanel}>
          <View style={styles.adminSectionHeader}>
            <View>
              <Text style={styles.adminSectionTitle}>Sales by day</Text>
              <Text style={styles.adminSectionHint}>Sales count only orders with confirmed payment.</Text>
            </View>
            <View style={styles.adminReportRange}>
              {[7, 30].map((days) => (
                <Pressable
                  key={days}
                  accessibilityRole="button"
                  accessibilityState={{ selected: reportDays === days }}
                  onPress={() => setReportDays(days)}
                  style={[styles.adminRangeButton, reportDays === days && styles.adminRangeButtonSelected]}
                >
                  <Text style={[styles.adminRangeText, reportDays === days && styles.adminRangeTextSelected]}>
                    {days}d
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>
          {report.dailyTotals.map((day) => (
            <View key={day.date} style={styles.adminReportDay}>
              <Text style={styles.adminReportDate}>
                {new Date(`${day.date}T00:00:00Z`).toLocaleDateString(undefined, {
                  weekday: "short",
                  day: "numeric",
                  timeZone: "UTC",
                })}
              </Text>
              <View style={styles.adminReportTrack}>
                <View style={[
                  styles.adminReportBar,
                  { width: `${Math.max(3, (day.sales / maxSales) * 100)}%` },
                ]} />
              </View>
              <Text style={styles.adminReportAmount}>{formatCompactTaka(day.sales)}</Text>
              <Text style={styles.adminReportOrderCount}>{day.orders} orders</Text>
            </View>
          ))}
        </View>
      </>
    );
  };

  const renderHome = () => (
    <>
      <View style={styles.adminPageHeading}>
        <Text style={styles.adminEyebrow}>PHARMACY OVERVIEW</Text>
        <Text style={styles.adminTitle}>Good morning, {firstName} 👋</Text>
        <Text style={styles.adminSubtitle}>Your pharmacy at a glance, with the tools to keep it moving.</Text>
      </View>
      <View style={styles.adminSectionHeader}>
        <Text style={styles.adminSectionTitle}>Today&apos;s performance</Text>
        {overviewLoading ? <ActivityIndicator size="small" color={palette.emeraldDark} /> : null}
      </View>
      <View style={styles.adminStatsGrid}>
        {adminStats.map((stat) => (
          <View key={stat.label} style={styles.adminStatCard}>
            <View style={[styles.adminStatIcon, { backgroundColor: `${stat.color}18` }]}>
              <AppIcon name={stat.icon} size={18} color={stat.color} />
            </View>
            <Text style={styles.adminStatLabel}>{stat.label}</Text>
            <Text numberOfLines={1} adjustsFontSizeToFit style={styles.adminStatValue}>{stat.value}</Text>
            <Text style={styles.adminStatHint}>{stat.hint}</Text>
          </View>
        ))}
      </View>

      <View style={styles.adminSectionHeader}>
        <Text style={styles.adminSectionTitle}>Inventory alerts</Text>
      </View>
      <View style={styles.adminAlertGrid}>
        <Pressable
          accessibilityRole="button"
          onPress={() => navigate("Inventory")}
          style={({ pressed }) => [styles.adminAlertCard, pressed && styles.adminPressed]}
        >
          <View style={styles.adminAlertIconOrange}><AppIcon name="AlertCircle" color={palette.orange} /></View>
          <Text style={styles.adminAlertCount}>{String(overview.lowStockMedicines).padStart(2, "0")}</Text>
          <Text style={styles.adminAlertTitle}>Low stock medicines</Text>
          <Text style={styles.adminAlertDescription}>Medicines requiring restocking</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          onPress={() => navigate("Inventory")}
          style={({ pressed }) => [styles.adminAlertCard, pressed && styles.adminPressed]}
        >
          <View style={styles.adminAlertIconBlue}><AppIcon name="Clock3" color={palette.blue} /></View>
          <Text style={styles.adminAlertCount}>{String(overview.expiringMedicines).padStart(2, "0")}</Text>
          <Text style={styles.adminAlertTitle}>Expiring medicines</Text>
          <Text style={styles.adminAlertDescription}>Expiry within the next 30 days</Text>
        </Pressable>
      </View>

      <View style={styles.adminSectionHeader}>
        <Text style={styles.adminSectionTitle}>Management shortcuts</Text>
      </View>
      <View style={styles.adminShortcutGrid}>
        {[
          { label: "Manage Medicines", description: "Open management", icon: "Pill" as const, tab: "Medicines" as const },
          { label: "Manage Staff", description: "Open management", icon: "Users" as const, tab: "Staff" as const },
          { label: "Manage Inventory", description: "Open management", icon: "Package" as const, tab: "Inventory" as const },
          { label: "Manage Orders", description: "Process customer orders", icon: "ClipboardList" as const, tab: "Orders" as const },
          { label: "Manage Payments", description: "Review pending payments", icon: "ShieldCheck" as const, tab: "Payments" as const },
          { label: "View Reports", description: "Sales and order trends", icon: "Activity" as const, tab: "Reports" as const },
          { label: "Manage Coupons", description: "Create checkout offers", icon: "Star" as const, tab: "Coupons" as const },
        ].map((item) => (
          <Pressable
            key={item.label}
            accessibilityRole="button"
            onPress={() => navigate(item.tab)}
            style={({ pressed }) => [styles.adminShortcutCard, pressed && styles.adminPressed]}
          >
            <View style={styles.adminShortcutIcon}><AppIcon name={item.icon} size={18} color={palette.emeraldDark} /></View>
            <View style={styles.adminShortcutCopy}>
              <Text style={styles.adminShortcutTitle}>{item.label}</Text>
              <Text style={styles.adminShortcutDescription}>{item.description}</Text>
            </View>
            <AppIcon name="ArrowRight" size={15} color={palette.emeraldDark} />
          </Pressable>
        ))}
      </View>

      <View style={styles.adminSectionHeader}>
        <Text style={styles.adminSectionTitle}>Recent orders</Text>
        <Pressable accessibilityRole="button" onPress={() => navigate("Orders")}>
          <Text style={styles.adminSeeAll}>View all</Text>
        </Pressable>
      </View>
      {overviewLoading
        ? <AdminLoading message="Loading recent orders..." />
        : overview.recentOrders.length === 0
          ? <AdminEmpty message="New customer orders will appear here." />
          : overview.recentOrders.map((order) => (
            <View key={order.id} style={styles.adminRecentOrder}>
              <View style={styles.adminRecentIcon}><AppIcon name="ShoppingBag" color={palette.emeraldDark} size={17} /></View>
              <View style={styles.adminRecentCopy}>
                <Text style={styles.adminRecentOrderId}>#{order.orderNumber}</Text>
                <Text style={styles.adminRecentCustomer}>
                  Customer: {order.customer.name} · {formatTaka(order.total)}
                </Text>
              </View>
              <View style={[
                styles.adminStatusPill,
                order.fulfillmentStatus === "pending" && styles.adminStatusPillWarning,
              ]}>
                <Text style={[
                  styles.adminStatusPillText,
                  order.fulfillmentStatus === "pending" && styles.adminStatusTextWarning,
                ]}>{formatStaffStatus(order.fulfillmentStatus)}</Text>
              </View>
            </View>
          ))}
    </>
  );

  const renderMedicinesPage = (forInventory = false) => (
    <>
      <View style={styles.adminPageHeading}>
        <Text style={styles.adminEyebrow}>{forInventory ? "STOCK CONTROL" : "PRODUCT CATALOG"}</Text>
        <Text style={styles.adminTitle}>{forInventory ? "Manage inventory" : "Manage medicines"}</Text>
        <Text style={styles.adminSubtitle}>
          {forInventory
            ? "Update stock quantities safely. Changes are checked against concurrent orders."
            : "Add medicines to the shop, edit details, or temporarily hide a product."}
        </Text>
      </View>
      {!forInventory ? (
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            setEditingMedicineId(null);
            setMedicineDraft(emptyAdminMedicineDraft);
            setMedicineFormOpen((open) => !open);
          }}
          style={styles.adminPrimaryButton}
        >
          <AppIcon name={medicineFormOpen ? "X" : "Plus"} color={palette.white} size={16} />
          <Text style={styles.adminPrimaryButtonText}>{medicineFormOpen ? "Close form" : "Add medicine"}</Text>
        </Pressable>
      ) : null}
      {medicineFormOpen && !forInventory ? renderMedicineForm() : null}
      <View style={styles.adminSearchBox}>
        <AppIcon name="Search" size={17} color={palette.muted} />
        <TextInput
          accessibilityLabel="Search medicine catalog"
          onChangeText={setMedicineSearch}
          placeholder="Search medicines..."
          placeholderTextColor={palette.muted}
          value={medicineSearch}
          style={styles.adminSearchInput}
        />
        {medicineSearch ? (
          <Pressable accessibilityRole="button" accessibilityLabel="Clear search" onPress={() => setMedicineSearch("")}>
            <AppIcon name="X" size={16} color={palette.muted} />
          </Pressable>
        ) : null}
      </View>
      {renderMedicineRows(forInventory)}
    </>
  );

  const renderStaffPage = () => (
    <>
      <View style={styles.adminPageHeading}>
        <Text style={styles.adminEyebrow}>TEAM ACCESS</Text>
        <Text style={styles.adminTitle}>Manage staff</Text>
        <Text style={styles.adminSubtitle}>Assign or disable staff access by verified email address.</Text>
      </View>
      <View style={styles.adminFormCard}>
        <Text style={styles.adminFormTitle}>Add a staff member</Text>
        <Text style={styles.adminFormHint}>They can use an existing account or sign up with this verified email.</Text>
        <TextInput
          accessibilityLabel="Staff member name"
          onChangeText={setNewStaffName}
          placeholder="Full name (optional)"
          placeholderTextColor={palette.muted}
          value={newStaffName}
          style={styles.adminTextInput}
        />
        <TextInput
          accessibilityLabel="Staff member email"
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="email-address"
          onChangeText={setNewStaffEmail}
          placeholder="name@example.com"
          placeholderTextColor={palette.muted}
          value={newStaffEmail}
          style={styles.adminTextInput}
        />
        <Pressable
          accessibilityRole="button"
          disabled={savingStaff}
          onPress={() => void addStaffMember()}
          style={[styles.adminPrimaryButton, savingStaff && styles.adminDisabled]}
        >
          {savingStaff
            ? <ActivityIndicator size="small" color={palette.white} />
            : <Text style={styles.adminPrimaryButtonText}>Grant staff access</Text>}
        </Pressable>
      </View>
      <View style={styles.adminSectionHeader}>
        <Text style={styles.adminSectionTitle}>Staff members</Text>
        <Text style={styles.adminSectionHint}>{staffMembers.filter((member) => member.active).length} active</Text>
      </View>
      {staffLoading ? <AdminLoading message="Loading staff access..." /> : renderStaffRows()}
    </>
  );

  const renderOrdersPage = () => (
    <>
      <View style={styles.adminPageHeading}>
        <Text style={styles.adminEyebrow}>{activeTab === "Payments" ? "PAYMENT REVIEW" : "ORDER MANAGEMENT"}</Text>
        <Text style={styles.adminTitle}>{activeTab === "Payments" ? "Manage payments" : "Manage orders"}</Text>
        <Text style={styles.adminSubtitle}>
          Review submitted bKash transactions, verify cash received, and track card payments.
        </Text>
      </View>
      <View style={styles.adminPanel}>
        <View style={styles.adminSectionHeader}>
          <Text style={styles.adminSectionTitle}>{activeTab === "Payments" ? "Awaiting payment" : "Recent customer orders"}</Text>
          {ordersLoading ? <ActivityIndicator size="small" color={palette.emeraldDark} /> : null}
        </View>
        {renderOrders()}
      </View>
    </>
  );

  return (
    <SafeAreaView style={styles.adminSafeArea}>
      <ScrollView
        contentContainerStyle={styles.adminScrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={[styles.adminShell, isWide && styles.adminWideShell]}>
          <View style={styles.adminHeader}>
            <View style={styles.brandRow}>
              <BrandMark />
              <View>
                <Text style={styles.brand}>PharmaCare</Text>
                <Text style={styles.brandCaption}>ADMIN WORKSPACE</Text>
              </View>
            </View>
            <View style={styles.adminHeaderActions}>
              {isWide ? <Text style={styles.adminHeaderName}>{currentUser?.displayName || "Administrator"}</Text> : null}
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Refresh dashboard data"
                disabled={overviewLoading || medicinesLoading || staffLoading || ordersLoading || reportLoading}
                onPress={refreshCurrentTab}
                style={styles.adminRefreshButton}
              >
                {(overviewLoading || medicinesLoading || staffLoading || ordersLoading || reportLoading)
                  ? <ActivityIndicator size="small" color={palette.emeraldDark} />
                  : <AppIcon name="Activity" size={16} color={palette.emeraldDark} />}
                <Text style={styles.adminRefreshText}>Refresh</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                onPress={async () => {
                  await clearAuthToken();
                  router.replace("/login");
                }}
                style={styles.adminLogoutButton}
              >
                <AppIcon name="LogOut" size={16} color={palette.muted} />
                {isWide ? <Text style={styles.adminLogoutText}>Log out</Text> : null}
              </Pressable>
            </View>
          </View>

          {error ? <Text accessibilityRole="alert" style={styles.adminError}>{error}</Text> : null}
          {notice ? <Text style={styles.adminNotice}>{notice}</Text> : null}

          {activeTab === "Home" ? renderHome() : null}
          {activeTab === "Medicines" ? renderMedicinesPage() : null}
          {activeTab === "Inventory" ? renderMedicinesPage(true) : null}
          {activeTab === "Staff" ? renderStaffPage() : null}
          {activeTab === "Orders" || activeTab === "Payments" ? renderOrdersPage() : null}
          {activeTab === "Reports" ? (
            <>
              <View style={styles.adminPageHeading}>
                <Text style={styles.adminEyebrow}>BUSINESS INSIGHTS</Text>
                <Text style={styles.adminTitle}>Reports</Text>
                <Text style={styles.adminSubtitle}>Track sales and customer order activity over time.</Text>
              </View>
              {renderReport()}
            </>
          ) : null}
          {activeTab === "Coupons" ? <CouponManagement /> : null}
        </View>
      </ScrollView>
      <View style={styles.adminBottomNav}>
        {adminNavigation.map((item) => (
          <Pressable
            key={item.label}
            accessibilityRole="button"
            accessibilityLabel={item.label}
            accessibilityState={{ selected: activeTab === item.label }}
            onPress={() => item.label === "Profile" ? router.push("/profile" as Href) : navigate(item.label)}
            style={styles.adminBottomNavItem}
          >
            <View style={[styles.adminBottomIcon, activeTab === item.label && styles.adminBottomIconActive]}>
              <AppIcon
                name={item.icon}
                size={18}
                color={activeTab === item.label ? palette.emeraldDark : palette.muted}
              />
            </View>
            <Text style={[styles.adminBottomLabel, activeTab === item.label && styles.adminBottomLabelActive]}>
              {item.label}
            </Text>
          </Pressable>
        ))}
      </View>
    </SafeAreaView>
  );
}

function AdminLoading({ message }: { message: string }) {
  return (
    <View style={styles.adminEmpty}>
      <ActivityIndicator color={palette.emeraldDark} />
      <Text style={styles.adminEmptyText}>{message}</Text>
    </View>
  );
}

function AdminEmpty({ message }: { message: string }) {
  return (
    <View style={styles.adminEmpty}>
      <AppIcon name="Info" color={palette.muted} size={20} />
      <Text style={styles.adminEmptyText}>{message}</Text>
    </View>
  );
}

function ReportSummary({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.adminReportSummaryCard}>
      <Text style={styles.adminReportSummaryLabel}>{label}</Text>
      <Text style={styles.adminReportSummaryValue}>{value}</Text>
    </View>
  );
}

function InventoryStockControl({
  medicine,
  busy,
  onSave,
}: {
  medicine: AdminMedicine;
  busy: boolean;
  onSave: (targetStock: number) => void;
}) {
  const [draft, setDraft] = useState(String(medicine.currentStock));
  useEffect(() => {
    setDraft(String(medicine.currentStock));
  }, [medicine.currentStock]);
  return (
    <View style={styles.adminStockEditor}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Decrease ${medicine.name} stock`}
        disabled={busy || Number(draft) <= 0}
        onPress={() => setDraft(String(Math.max(0, Number(draft) - 1)))}
        style={styles.adminStockStep}
      >
        <AppIcon name="Minus" size={14} color={palette.emeraldDark} />
      </Pressable>
      <TextInput
        accessibilityLabel={`${medicine.name} stock quantity`}
        keyboardType="number-pad"
        onChangeText={(value) => setDraft(value.replace(/\D/g, "").slice(0, 10))}
        value={draft}
        style={styles.adminStockInput}
      />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Increase ${medicine.name} stock`}
        disabled={busy || Number(draft) >= 1_000_000_000}
        onPress={() => setDraft(String(Number(draft || 0) + 1))}
        style={styles.adminStockStep}
      >
        <AppIcon name="Plus" size={14} color={palette.emeraldDark} />
      </Pressable>
      <Pressable
        accessibilityRole="button"
        disabled={busy}
        onPress={() => onSave(draft.trim() ? Number(draft) : Number.NaN)}
        style={[styles.adminPrimaryButton, styles.adminStockSave, busy && styles.adminDisabled]}
      >
        {busy
          ? <ActivityIndicator size="small" color={palette.white} />
          : <Text style={styles.adminPrimaryButtonText}>Save stock</Text>}
      </Pressable>
    </View>
  );
}

function DashboardContent({ role }: { role: UserRole }) {
  if (role === "staff") return <StaffDashboardContent />;
  return <AdminDashboardContent />;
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
  staffInvoiceStatus: { marginTop: 9, color: palette.muted, fontSize: 10, fontWeight: "700" },
  staffBkashDetails: {
    gap: 4,
    marginTop: 11,
    borderRadius: 10,
    padding: 10,
    backgroundColor: "#fff3f8",
  },
  staffBkashHeading: { marginBottom: 2, color: "#b60f59", fontSize: 10, fontWeight: "800" },
  staffBkashDetail: { color: palette.text, fontSize: 10, lineHeight: 15 },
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
  staffRejectAction: {
    minHeight: 36,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: palette.red,
    borderRadius: 9,
    paddingHorizontal: 10,
  },
  staffRejectActionText: { color: palette.red, fontSize: 10, fontWeight: "800" },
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
  adminSafeArea: { flex: 1, backgroundColor: palette.background },
  adminScrollContent: { flexGrow: 1, alignItems: "center", paddingBottom: 112 },
  adminShell: { width: "100%", maxWidth: 850, flex: 1, paddingHorizontal: 18 },
  adminWideShell: { maxWidth: 1100, paddingHorizontal: 28 },
  adminHeader: {
    minHeight: 72,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderBottomWidth: 1,
    borderBottomColor: palette.border,
  },
  adminHeaderActions: { flexDirection: "row", alignItems: "center", gap: 12 },
  adminHeaderName: { color: palette.text, fontSize: 12, fontWeight: "700" },
  adminRefreshButton: {
    minHeight: 36,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    borderWidth: 1,
    borderColor: palette.border,
    borderRadius: 9,
    paddingHorizontal: 9,
    backgroundColor: palette.white,
  },
  adminRefreshText: { color: palette.emeraldDark, fontSize: 10, fontWeight: "800" },
  adminLogoutButton: {
    minHeight: 36,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingHorizontal: 5,
  },
  adminLogoutText: { color: palette.muted, fontSize: 11, fontWeight: "700" },
  adminError: {
    marginTop: 12,
    borderRadius: 9,
    padding: 11,
    color: palette.red,
    backgroundColor: "#fff0ee",
    fontSize: 11,
    lineHeight: 16,
  },
  adminNotice: {
    marginTop: 12,
    borderRadius: 9,
    padding: 11,
    color: palette.emeraldDark,
    backgroundColor: palette.mint,
    fontSize: 11,
    lineHeight: 16,
  },
  adminPageHeading: { paddingTop: 25, paddingBottom: 12 },
  adminEyebrow: { color: palette.emerald, fontSize: 10, fontWeight: "800", letterSpacing: 1.2 },
  adminTitle: { marginTop: 7, color: palette.text, fontSize: 26, fontWeight: "800" },
  adminSubtitle: { marginTop: 6, color: palette.muted, fontSize: 12, lineHeight: 18 },
  adminSectionHeader: {
    minHeight: 42,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
    marginTop: 12,
    marginBottom: 9,
  },
  adminSectionTitle: { color: palette.text, fontSize: 15, fontWeight: "800" },
  adminSectionHint: { color: palette.muted, fontSize: 10 },
  adminStatsGrid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  adminStatCard: {
    flexGrow: 1,
    flexBasis: 155,
    minHeight: 137,
    borderWidth: 1,
    borderColor: palette.border,
    borderRadius: 15,
    padding: 14,
    backgroundColor: palette.white,
  },
  adminStatIcon: {
    width: 34,
    height: 34,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 11,
  },
  adminStatLabel: { marginTop: 10, color: palette.muted, fontSize: 10, fontWeight: "700" },
  adminStatValue: { marginTop: 4, color: palette.text, fontSize: 24, fontWeight: "800" },
  adminStatHint: { marginTop: 3, color: palette.muted, fontSize: 9 },
  adminAlertGrid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  adminAlertCard: {
    flexGrow: 1,
    flexBasis: 155,
    minHeight: 154,
    borderWidth: 1,
    borderColor: palette.border,
    borderRadius: 15,
    padding: 14,
    backgroundColor: palette.white,
  },
  adminAlertIconOrange: {
    width: 34,
    height: 34,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 11,
    backgroundColor: palette.orangeSoft,
  },
  adminAlertIconBlue: {
    width: 34,
    height: 34,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 11,
    backgroundColor: palette.blueSoft,
  },
  adminAlertCount: { marginTop: 9, color: palette.text, fontSize: 21, fontWeight: "800" },
  adminAlertTitle: { marginTop: 2, color: palette.text, fontSize: 11, fontWeight: "800" },
  adminAlertDescription: { marginTop: 5, color: palette.muted, fontSize: 9, lineHeight: 14 },
  adminShortcutGrid: { flexDirection: "row", flexWrap: "wrap", gap: 9 },
  adminShortcutCard: {
    flexGrow: 1,
    flexBasis: 225,
    minHeight: 74,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderWidth: 1,
    borderColor: palette.border,
    borderRadius: 13,
    paddingHorizontal: 12,
    paddingVertical: 11,
    backgroundColor: palette.white,
  },
  adminShortcutIcon: {
    width: 36,
    height: 36,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 11,
    backgroundColor: palette.mint,
  },
  adminShortcutCopy: { flex: 1 },
  adminShortcutTitle: { color: palette.text, fontSize: 11, fontWeight: "800" },
  adminShortcutDescription: { marginTop: 4, color: palette.muted, fontSize: 9 },
  adminSeeAll: { color: palette.emeraldDark, fontSize: 10, fontWeight: "800" },
  adminRecentOrder: {
    minHeight: 70,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: palette.border,
    borderRadius: 13,
    padding: 12,
    backgroundColor: palette.white,
  },
  adminRecentIcon: {
    width: 35,
    height: 35,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 11,
    backgroundColor: palette.mint,
  },
  adminRecentCopy: { flex: 1 },
  adminRecentOrderId: { color: palette.text, fontSize: 11, fontWeight: "800" },
  adminRecentCustomer: { marginTop: 5, color: palette.muted, fontSize: 9 },
  adminPressed: { opacity: 0.76 },
  adminFormCard: {
    marginTop: 12,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: palette.border,
    borderRadius: 15,
    padding: 15,
    backgroundColor: palette.white,
  },
  adminFormHeader: { flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", gap: 10 },
  adminFormIntro: { flex: 1 },
  adminFormTitle: { color: palette.text, fontSize: 14, fontWeight: "800" },
  adminFormHint: { marginTop: 5, color: palette.muted, fontSize: 10, lineHeight: 15 },
  adminFieldLabel: { marginTop: 12, marginBottom: 5, color: palette.text, fontSize: 10, fontWeight: "700" },
  adminTextInput: {
    minHeight: 42,
    borderWidth: 1,
    borderColor: palette.border,
    borderRadius: 9,
    paddingHorizontal: 11,
    color: palette.text,
    fontSize: 12,
    backgroundColor: "#fbfefc",
  },
  adminFieldRow: { flexDirection: "row", gap: 10 },
  adminField: { flex: 1 },
  adminFormButtons: { flexDirection: "row", justifyContent: "flex-end", marginTop: 13 },
  adminPrimaryButton: {
    minHeight: 40,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
    alignSelf: "flex-start",
    borderRadius: 10,
    paddingHorizontal: 14,
    backgroundColor: palette.emeraldDark,
  },
  adminPrimaryButtonText: { color: palette.white, fontSize: 10, fontWeight: "800" },
  adminDisabled: { opacity: 0.6 },
  adminSearchBox: {
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: 12,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: palette.border,
    borderRadius: 11,
    paddingHorizontal: 11,
    backgroundColor: palette.white,
  },
  adminSearchInput: { flex: 1, minHeight: 42, color: palette.text, fontSize: 12 },
  adminMedicineCard: {
    marginBottom: 9,
    borderWidth: 1,
    borderColor: palette.border,
    borderRadius: 14,
    padding: 13,
    backgroundColor: palette.white,
  },
  adminMedicineTop: { flexDirection: "row", alignItems: "flex-start", gap: 9 },
  adminMedicineDetails: { flex: 1 },
  adminMedicineName: { color: palette.text, fontSize: 12, fontWeight: "800" },
  adminMedicineSubline: { marginTop: 5, color: palette.muted, fontSize: 9, lineHeight: 14 },
  adminMedicineExpiry: { marginTop: 3, color: palette.muted, fontSize: 9 },
  adminStatusPill: {
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 5,
    backgroundColor: palette.mint,
  },
  adminStatusPillWarning: { backgroundColor: palette.orangeSoft },
  adminStatusPillInactive: { backgroundColor: "#edf1ef" },
  adminStatusPillText: { color: palette.emeraldDark, fontSize: 8, fontWeight: "800" },
  adminStatusTextWarning: { color: "#a75d13" },
  adminStatusTextInactive: { color: palette.muted },
  adminMedicineActions: {
    flexDirection: "row",
    gap: 16,
    marginTop: 11,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: palette.border,
  },
  adminTextButton: { minHeight: 30, flexDirection: "row", alignItems: "center", gap: 6 },
  adminTextButtonLabel: { color: palette.emeraldDark, fontSize: 10, fontWeight: "800" },
  adminStockEditor: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    marginTop: 11,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: palette.border,
  },
  adminStockStep: {
    width: 32,
    height: 35,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 8,
    backgroundColor: palette.mint,
  },
  adminStockInput: {
    minWidth: 48,
    height: 35,
    borderWidth: 1,
    borderColor: palette.border,
    borderRadius: 8,
    paddingHorizontal: 5,
    color: palette.text,
    fontSize: 11,
    fontWeight: "800",
    textAlign: "center",
  },
  adminStockSave: { flex: 1, alignSelf: "stretch", minHeight: 35, paddingHorizontal: 8 },
  adminStaffCard: {
    minHeight: 76,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: palette.border,
    borderRadius: 13,
    padding: 11,
    backgroundColor: palette.white,
  },
  adminStaffAvatar: {
    width: 35,
    height: 35,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 11,
    backgroundColor: palette.mint,
  },
  adminStaffDetails: { flex: 1 },
  adminStaffName: { color: palette.text, fontSize: 11, fontWeight: "800" },
  adminStaffEmail: { marginTop: 3, color: palette.muted, fontSize: 9 },
  adminStaffSource: { marginTop: 3, color: palette.muted, fontSize: 8 },
  adminStaffToggle: {
    minWidth: 66,
    minHeight: 32,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: palette.border,
    borderRadius: 8,
    paddingHorizontal: 8,
  },
  adminStaffToggleActive: { borderColor: "#f0d7d4" },
  adminStaffToggleText: { color: palette.emeraldDark, fontSize: 9, fontWeight: "800" },
  adminStaffToggleTextActive: { color: palette.red },
  adminPanel: {
    marginTop: 12,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: palette.border,
    borderRadius: 15,
    padding: 14,
    backgroundColor: palette.white,
  },
  adminReportSummary: { flexDirection: "row", gap: 8, marginTop: 8 },
  adminReportSummaryCard: {
    flex: 1,
    minHeight: 74,
    justifyContent: "center",
    borderWidth: 1,
    borderColor: palette.border,
    borderRadius: 12,
    paddingHorizontal: 10,
    backgroundColor: palette.white,
  },
  adminReportSummaryLabel: { color: palette.muted, fontSize: 9, fontWeight: "700" },
  adminReportSummaryValue: { marginTop: 5, color: palette.text, fontSize: 14, fontWeight: "800" },
  adminReportRange: { flexDirection: "row", gap: 5 },
  adminRangeButton: {
    minWidth: 36,
    minHeight: 29,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 7,
    backgroundColor: "#f1f6f3",
  },
  adminRangeButtonSelected: { backgroundColor: palette.mint },
  adminRangeText: { color: palette.muted, fontSize: 9, fontWeight: "700" },
  adminRangeTextSelected: { color: palette.emeraldDark },
  adminReportDay: { minHeight: 41, flexDirection: "row", alignItems: "center", gap: 8, borderTopWidth: 1, borderTopColor: palette.border },
  adminReportDate: { width: 45, color: palette.muted, fontSize: 9 },
  adminReportTrack: { flex: 1, height: 8, overflow: "hidden", borderRadius: 5, backgroundColor: "#edf5f1" },
  adminReportBar: { height: "100%", borderRadius: 5, backgroundColor: palette.emerald },
  adminReportAmount: { width: 48, color: palette.text, fontSize: 9, fontWeight: "800", textAlign: "right" },
  adminReportOrderCount: { width: 42, color: palette.muted, fontSize: 8, textAlign: "right" },
  adminEmpty: {
    minHeight: 98,
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: palette.border,
    borderRadius: 13,
    padding: 16,
    backgroundColor: palette.white,
  },
  adminEmptyText: { color: palette.muted, fontSize: 10, textAlign: "center" },
  adminBottomNav: {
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
  adminBottomNavItem: { flex: 1, alignItems: "center", justifyContent: "center", gap: 2 },
  adminBottomIcon: { width: 34, height: 29, alignItems: "center", justifyContent: "center", borderRadius: 10 },
  adminBottomIconActive: { backgroundColor: palette.mint },
  adminBottomLabel: { color: palette.muted, fontSize: 9, fontWeight: "600" },
  adminBottomLabelActive: { color: palette.emeraldDark, fontWeight: "800" },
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