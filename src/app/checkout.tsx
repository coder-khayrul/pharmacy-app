import { router } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Linking,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

import { AppIcon } from "@/components/app-icon";
import { RoleGuard } from "@/components/role-guard";
import { AppPalette as palette } from "@/constants/theme";
import { useCart } from "@/context/cart-context";
import { auth } from "@/Firebase/firebase.init";
import {
  cancelCheckoutOrder,
  confirmUsdCheckout,
  createCheckoutOrder,
  CheckoutRequestError,
  getCheckoutPaymentOptions,
  getShopMedicines,
  requestBkashPaymentOtp,
  submitBkashPayment,
  validateCheckoutCoupon,
  type CheckoutCouponPreview,
  type CheckoutCurrencyQuote,
  type CheckoutPaymentMethod,
  type CheckoutPaymentOptions,
  type ShopMedicine,
} from "@/lib/api";
import type { UserRole } from "@/lib/auth";

const customerRoles: UserRole[] = ["customer"];
const maxCartQuantity = 50;
const createCheckoutKey = () =>
  `checkout-${Date.now()}-${Math.random().toString(36).slice(2, 14)}`;

const getPrice = (medicine: ShopMedicine) => {
  for (const key of ["price", "sellingPrice", "salePrice", "unitPrice"]) {
    const value = medicine[key];
    const price = typeof value === "number" ? value : typeof value === "string" ? Number(value) : NaN;
    if (Number.isFinite(price) && price > 0) return price;
  }
  return null;
};

function CustomerCheckout() {
  const { cart, clearCart, updateQuantity } = useCart();
  const user = auth.currentUser;
  const [medicines, setMedicines] = useState<ShopMedicine[]>([]);
  const [paymentOptions, setPaymentOptions] = useState<CheckoutPaymentOptions | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [checkoutStarted, setCheckoutStarted] = useState(false);
  const [createdOrderId, setCreatedOrderId] = useState<string | null>(null);
  const [bkashPayment, setBkashPayment] = useState<{
    orderId: string;
    receiverNumber: string;
    amountMinor: number;
    reference: string;
  } | null>(null);
  const [bkashSenderNumber, setBkashSenderNumber] = useState("");
  const [bkashTransactionId, setBkashTransactionId] = useState("");
  const [bkashOtp, setBkashOtp] = useState("");
  const [bkashOtpRequested, setBkashOtpRequested] = useState(false);
  const [bkashAction, setBkashAction] = useState<"request" | "submit" | "cancel" | null>(null);
  const [currencyQuote, setCurrencyQuote] = useState<CheckoutCurrencyQuote | null>(null);
  const [idempotencyKey, setIdempotencyKey] = useState(createCheckoutKey);
  const [error, setError] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<CheckoutPaymentMethod>("cash");
  const [name, setName] = useState(user?.displayName || "");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [couponCode, setCouponCode] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState<CheckoutCouponPreview | null>(null);
  const [couponMessage, setCouponMessage] = useState("");
  const [couponMessageIsError, setCouponMessageIsError] = useState(false);
  const [validatingCoupon, setValidatingCoupon] = useState(false);
  const cartFingerprint = JSON.stringify(cart);

  useEffect(() => {
    setIdempotencyKey(createCheckoutKey());
  }, [cartFingerprint]);

  useEffect(() => {
    let active = true;
    void Promise.all([getShopMedicines(), getCheckoutPaymentOptions()])
      .then(([catalog, options]) => {
        if (!active) return;
        setMedicines(catalog);
        setPaymentOptions(options);
      })
      .catch((loadError: unknown) => {
        if (active) setError(loadError instanceof Error ? loadError.message : "Unable to load checkout.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const items = useMemo(() => Object.entries(cart)
    .filter(([, quantity]) => quantity > 0)
    .map(([medicineId, quantity]) => {
      const medicine = medicines.find((item) => item.id === medicineId);
      return {
        medicineId,
        medicine: medicine || null,
        quantity,
        unitPrice: medicine ? getPrice(medicine) : null,
      };
    }), [cart, medicines]);
  const subtotalMinor = items.reduce(
    (total, item) => total + (item.medicine && item.unitPrice !== null
      ? Math.round(item.unitPrice * 100) * item.quantity
      : 0),
    0,
  );
  const subtotal = subtotalMinor / 100;
  const automaticDiscountMinor = subtotalMinor >= 10000 ? Math.round(subtotalMinor / 5) : 0;
  const couponDiscountMinor = appliedCoupon?.couponDiscountMinor || 0;
  const discountMinor = Math.max(automaticDiscountMinor, couponDiscountMinor);
  const discount = discountMinor / 100;
  const checkoutTotal = (subtotalMinor - discountMinor) / 100;
  const hasInvalidItem = items.length === 0 || items.some(
    (item) => !item.medicine || !item.medicine.inStock || item.unitPrice === null,
  );
  const applyCoupon = async () => {
    if (!user || validatingCoupon) return;
    if (subtotalMinor < 1 || items.length === 0) {
      setCouponMessage("Add medicines to your cart before applying a coupon.");
      setCouponMessageIsError(true);
      return;
    }
    if (!couponCode.trim()) {
      setCouponMessage("Enter a coupon code.");
      setCouponMessageIsError(true);
      return;
    }
    setValidatingCoupon(true);
    setCouponMessage("");
    setCouponMessageIsError(false);
    try {
      const preview = await validateCheckoutCoupon(await user.getIdToken(), {
        code: couponCode,
        subtotalMinor,
      });
      setAppliedCoupon(preview);
      setCouponCode(preview.code);
      setIdempotencyKey(createCheckoutKey());
      setCouponMessage(preview.discountSource === "coupon"
        ? "Coupon applied."
        : preview.discountSource === "automatic"
          ? "Coupon is valid, but the automatic 20% offer gives you an equal or bigger discount."
          : "Coupon is valid.");
    } catch (couponError) {
      setAppliedCoupon(null);
      setCouponMessage(couponError instanceof Error
        ? couponError.message
        : "Unable to validate this coupon.");
      setCouponMessageIsError(true);
    } finally {
      setValidatingCoupon(false);
    }
  };
  const submitOrder = async () => {
    if (!user || submitting) return;
    setError("");
    if (name.trim().length < 2 || phone.replace(/\D/g, "").length < 8 || address.trim().length < 8) {
      setError("Enter your name, a valid phone number, and a complete delivery address.");
      return;
    }
    if (hasInvalidItem) {
      setError("A cart item is unavailable or has no valid price. Update your cart before placing the order.");
      return;
    }
    if (checkoutTotal === 0 && paymentMethod !== "cash") {
      setError("This coupon covers your full cart. Select cash on delivery to place the order without online payment.");
      return;
    }
    if (paymentMethod === "bkash" && !paymentOptions?.bkash) {
      setError("Manual bKash payments are not configured on the server.");
      return;
    }
    if (paymentMethod === "stripe" && !paymentOptions?.stripe) {
      setError("Stripe test payments are not configured on the server.");
      return;
    }

    setSubmitting(true);
    try {
      const idToken = await user.getIdToken();
      const result = await createCheckoutOrder(idToken, {
        items: items.map((item) => ({
          medicineId: item.medicineId,
          quantity: item.quantity,
        })),
        paymentMethod,
        customer: { name: name.trim(), phone: phone.trim(), address: address.trim() },
        idempotencyKey,
        ...(appliedCoupon ? { couponCode: appliedCoupon.code } : {}),
      });
      if (paymentMethod === "cash") {
        clearCart();
        router.replace({ pathname: "/checkout-result", params: { orderId: result.orderId } });
        return;
      }
      if (paymentMethod === "bkash") {
        if (!result.bkashInstructions) {
          throw new Error("The server did not return the manual bKash payment instructions.");
        }
        setCreatedOrderId(result.orderId);
        setBkashPayment({
          orderId: result.orderId,
          ...result.bkashInstructions,
        });
        setCheckoutStarted(true);
        return;
      }
      if (result.requiresCurrencyConfirmation && result.currencyQuote) {
        setCreatedOrderId(result.orderId);
        setCurrencyQuote(result.currencyQuote);
        return;
      }
      if (!result.checkoutUrl) throw new Error("The payment provider did not return a checkout link.");
      setCreatedOrderId(result.orderId);
      setCheckoutStarted(true);
      await Linking.openURL(result.checkoutUrl);
      router.replace({ pathname: "/checkout-result", params: { orderId: result.orderId } });
    } catch (submitError) {
      if (submitError instanceof CheckoutRequestError && submitError.status === 409) {
        setIdempotencyKey(createCheckoutKey());
      }
      setError(submitError instanceof Error ? submitError.message : "Unable to place your order.");
    } finally {
      setSubmitting(false);
    }
  };
  const requestBkashOtp = async () => {
    if (!user || !bkashPayment || bkashAction) return;
    setError("");
    setBkashAction("request");
    try {
      await requestBkashPaymentOtp(await user.getIdToken(), bkashPayment.orderId, {
        senderNumber: bkashSenderNumber.trim(),
        transactionId: bkashTransactionId.trim(),
      });
      setBkashOtpRequested(true);
      setBkashOtp("");
    } catch (otpError) {
      setError(otpError instanceof Error ? otpError.message : "Unable to send the verification code.");
    } finally {
      setBkashAction(null);
    }
  };
  const submitBkashPaymentDetails = async () => {
    if (!user || !bkashPayment || bkashAction) return;
    setError("");
    setBkashAction("submit");
    try {
      await submitBkashPayment(await user.getIdToken(), bkashPayment.orderId, bkashOtp);
      clearCart();
      router.replace({ pathname: "/checkout-result", params: { orderId: bkashPayment.orderId } });
    } catch (paymentError) {
      setError(paymentError instanceof Error ? paymentError.message : "Unable to submit your payment details.");
    } finally {
      setBkashAction(null);
    }
  };
  const cancelManualBkashOrder = async () => {
    if (!user || !bkashPayment || bkashAction) return;
    setError("");
    setBkashAction("cancel");
    try {
      await cancelCheckoutOrder(await user.getIdToken(), bkashPayment.orderId);
      router.replace({ pathname: "/checkout-result", params: { orderId: bkashPayment.orderId } });
    } catch (cancelError) {
      setError(cancelError instanceof Error ? cancelError.message : "Unable to cancel this order.");
    } finally {
      setBkashAction(null);
    }
  };

  const confirmUsdConversion = async () => {
    if (!user || !createdOrderId || submitting) return;
    setSubmitting(true);
    setError("");
    try {
      const result = await confirmUsdCheckout(await user.getIdToken(), createdOrderId);
      setCurrencyQuote(null);
      setCheckoutStarted(true);
      await Linking.openURL(result.checkoutUrl);
      router.replace({ pathname: "/checkout-result", params: { orderId: result.orderId } });
    } catch (confirmError) {
      if (confirmError instanceof CheckoutRequestError && [404, 409, 410].includes(confirmError.status)) {
        setCurrencyQuote(null);
        setCreatedOrderId(null);
        setIdempotencyKey(createCheckoutKey());
      }
      setError(confirmError instanceof Error ? confirmError.message : "Unable to start USD checkout.");
    } finally {
      setSubmitting(false);
    }
  };

  const cancelCurrencyQuote = async () => {
    if (!user || !createdOrderId || submitting) return;
    setSubmitting(true);
    setError("");
    try {
      await cancelCheckoutOrder(await user.getIdToken(), createdOrderId);
      router.replace({ pathname: "/checkout-result", params: { orderId: createdOrderId } });
    } catch (cancelError) {
      setError(cancelError instanceof Error ? cancelError.message : "Unable to cancel this order.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={styles.screen}>
      <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
        <View style={styles.shell}>
          <View style={styles.header}>
            <Pressable onPress={() => router.back()} style={styles.backButton}>
              <AppIcon name="ArrowLeft" size={18} color={palette.emeraldDark} />
              <Text style={styles.backText}>Cart</Text>
            </Pressable>
            <Text style={styles.brand}>Checkout</Text>
            <View style={styles.headerSpacer} />
          </View>

          <View style={styles.content}>
            <Text style={styles.title}>Delivery details</Text>
            <Text style={styles.subtitle}>Where should we deliver your pharmacy order?</Text>
            <View style={styles.card}>
              <TextInput
                accessibilityLabel="Delivery name"
                placeholder="Full name"
                placeholderTextColor={palette.muted}
                value={name}
                editable={!currencyQuote && !checkoutStarted}
                onChangeText={(value) => {
                  setName(value);
                  setIdempotencyKey(createCheckoutKey());
                }}
                style={styles.input}
              />
              <TextInput
                accessibilityLabel="Delivery phone number"
                placeholder="Phone number"
                placeholderTextColor={palette.muted}
                value={phone}
                editable={!currencyQuote && !checkoutStarted}
                onChangeText={(value) => {
                  setPhone(value);
                  setIdempotencyKey(createCheckoutKey());
                }}
                keyboardType="phone-pad"
                style={styles.input}
              />
              <TextInput
                accessibilityLabel="Delivery address"
                placeholder="Full delivery address"
                placeholderTextColor={palette.muted}
                value={address}
                editable={!currencyQuote && !checkoutStarted}
                onChangeText={(value) => {
                  setAddress(value);
                  setIdempotencyKey(createCheckoutKey());
                }}
                multiline
                style={[styles.input, styles.addressInput]}
              />
            </View>

            <Text style={styles.sectionTitle}>Your order</Text>
            {loading ? (
              <View style={styles.loading}>
                <ActivityIndicator color={palette.emeraldDark} />
                <Text style={styles.mutedText}>Loading current prices and stock…</Text>
              </View>
            ) : items.length === 0 ? (
              <View style={styles.card}>
                <Text style={styles.mutedText}>Your cart is empty.</Text>
                <Pressable onPress={() => router.replace("/shop")} style={styles.textButton}>
                  <Text style={styles.textButtonText}>Browse medicines</Text>
                </Pressable>
              </View>
            ) : (
              <View style={styles.card}>
                {items.map((item, index) => (
                  <View
                    key={item.medicineId || `missing-${index}`}
                    style={[styles.orderRow, index > 0 && styles.dividedRow]}
                  >
                    <View style={styles.orderCopy}>
                      <Text style={styles.itemName}>{item.medicine?.name || "Unavailable medicine"}</Text>
                      <View style={styles.orderMeta}>
                        <CartQuantityControl
                          quantity={item.quantity}
                          disabled={Boolean(currencyQuote) || submitting || checkoutStarted || validatingCoupon}
                          increaseDisabled={
                            !item.medicine || !item.medicine.inStock || item.quantity >= maxCartQuantity
                          }
                          onDecrease={() => {
                            updateQuantity(item.medicineId, -1);
                            if (appliedCoupon) {
                              setAppliedCoupon(null);
                              setCouponMessage("Your cart changed. Apply the coupon again.");
                              setCouponMessageIsError(false);
                            }
                            setError("");
                          }}
                          onIncrease={() => {
                            updateQuantity(item.medicineId, 1);
                            if (appliedCoupon) {
                              setAppliedCoupon(null);
                              setCouponMessage("Your cart changed. Apply the coupon again.");
                              setCouponMessageIsError(false);
                            }
                            setError("");
                          }}
                        />
                        <Text style={styles.stockStatus}>
                          {item.medicine?.inStock ? "In stock" : "Out of stock"}
                        </Text>
                      </View>
                    </View>
                    <Text style={styles.itemPrice}>
                      {item.unitPrice === null || !item.medicine
                        ? "Price unavailable"
                        : `৳ ${(item.unitPrice * item.quantity).toFixed(2)}`}
                    </Text>
                  </View>
                ))}
                <View style={[styles.couponForm, styles.dividedRow]}>
                  <Text style={styles.couponTitle}>Coupon code</Text>
                  <View style={styles.couponInputRow}>
                    <TextInput
                      accessibilityLabel="Coupon code"
                      autoCapitalize="characters"
                      autoCorrect={false}
                      editable={!currencyQuote && !checkoutStarted}
                      placeholder="Enter code"
                      placeholderTextColor={palette.muted}
                      value={couponCode}
                      onChangeText={(value) => {
                        setCouponCode(value.toUpperCase());
                        setAppliedCoupon(null);
                        setIdempotencyKey(createCheckoutKey());
                        setCouponMessage("");
                        setCouponMessageIsError(false);
                      }}
                      style={styles.couponInput}
                    />
                    <Pressable
                      accessibilityRole="button"
                      disabled={validatingCoupon || submitting || checkoutStarted || Boolean(currencyQuote)}
                      onPress={() => void applyCoupon()}
                      style={[
                        styles.couponButton,
                        (validatingCoupon || submitting || checkoutStarted || Boolean(currencyQuote)) &&
                          styles.buttonDisabled,
                      ]}
                    >
                      {validatingCoupon
                        ? <ActivityIndicator size="small" color={palette.white} />
                        : <Text style={styles.couponButtonText}>Apply</Text>}
                    </Pressable>
                  </View>
                  {couponMessage ? (
                    <Text style={[
                      styles.couponMessage,
                      couponMessageIsError && styles.couponMessageError,
                    ]}>
                      {couponMessage}
                    </Text>
                  ) : null}
                </View>
                <View style={[styles.totalRow, styles.dividedRow]}>
                  <Text style={styles.totalLabel}>Subtotal</Text>
                  <Text style={styles.totalValue}>৳ {subtotal.toFixed(2)}</Text>
                </View>
                {discountMinor > 0 ? (
                  <View style={styles.totalRow}>
                    <Text style={styles.promoText}>
                      {appliedCoupon && couponDiscountMinor > automaticDiscountMinor
                        ? `Coupon ${appliedCoupon.code}`
                        : "20% offer discount"}
                    </Text>
                    <Text style={styles.promoText}>−৳ {discount.toFixed(2)}</Text>
                  </View>
                ) : null}
                <View style={styles.totalRow}>
                  <Text style={styles.totalLabel}>Total</Text>
                  <Text style={styles.totalValue}>৳ {checkoutTotal.toFixed(2)}</Text>
                </View>
                <Text style={styles.promoNote}>
                  {appliedCoupon && couponDiscountMinor > automaticDiscountMinor
                    ? `Coupon ${appliedCoupon.code} applied. Discounts do not stack.`
                    : automaticDiscountMinor > 0
                      ? "20% discount applied. Coupon discounts do not stack with this offer."
                    : "Offer: get 20% off your whole cart when your subtotal reaches ৳100."}
                </Text>
              </View>
            )}

            <Text style={styles.sectionTitle}>Payment method</Text>
            <View style={styles.paymentMethods}>
              <PaymentChoice
                title="Cash on delivery"
                subtitle="Pay when your order arrives"
                selected={paymentMethod === "cash"}
                disabled={Boolean(currencyQuote) || checkoutStarted}
                onPress={() => {
                  setPaymentMethod("cash");
                  setIdempotencyKey(createCheckoutKey());
                }}
              />
              <PaymentChoice
                title="bKash"
                subtitle={checkoutTotal === 0
                  ? "Not needed for a fully discounted cart"
                  : paymentOptions?.bkash
                    ? "Send Money · verified by pharmacy staff"
                    : "Set up the receiver number on the server"}
                selected={paymentMethod === "bkash"}
                disabled={!paymentOptions?.bkash || Boolean(currencyQuote) || checkoutTotal === 0 || checkoutStarted}
                onPress={() => {
                  setPaymentMethod("bkash");
                  setIdempotencyKey(createCheckoutKey());
                }}
              />
              <PaymentChoice
                title="Card with Stripe"
                subtitle={checkoutTotal === 0
                  ? "Not needed for a fully discounted cart"
                  : paymentOptions?.stripe
                    ? paymentOptions.stripeUsdFallback
                      ? "Stripe hosted checkout · BDT first, with a reviewed USD fallback if needed"
                      : "Stripe hosted checkout · BDT currency"
                    : "Set up Stripe keys, webhook secret, and public API URL"}
                selected={paymentMethod === "stripe"}
                disabled={!paymentOptions?.stripe || Boolean(currencyQuote) || checkoutTotal === 0 || checkoutStarted}
                onPress={() => {
                  setPaymentMethod("stripe");
                  setIdempotencyKey(createCheckoutKey());
                }}
              />
            </View>
            {paymentMethod === "stripe" ? (
              <Text style={styles.promoNote}>
                Stripe card payments require a payable total of about ৳65 after discounts. The exact minimum can vary with exchange rates.
              </Text>
            ) : null}

            {bkashPayment ? (
              <View style={styles.bkashPanel}>
                <View style={styles.bkashHeader}>
                  <Text style={styles.bkashBrand}>bKash</Text>
                  <Text style={styles.bkashHeaderLabel}>SEND MONEY</Text>
                </View>
                <Text style={styles.bkashTitle}>Pay with bKash</Text>
                <Text style={styles.bkashCopy}>
                  From your personal bKash account, choose Send Money and transfer the exact amount below.
                </Text>
                <View style={styles.bkashDetail}>
                  <Text style={styles.bkashLabel}>Receiver&apos;s bKash number</Text>
                  <Text selectable style={styles.bkashValue}>{bkashPayment.receiverNumber}</Text>
                </View>
                <View style={styles.bkashAmount}>
                  <Text style={styles.bkashLabel}>Exact payable amount</Text>
                  <TextInput
                    accessibilityLabel="Exact bKash payment amount"
                    editable={false}
                    value={`৳ ${(bkashPayment.amountMinor / 100).toFixed(2)}`}
                    style={styles.bkashAmountValue}
                  />
                </View>
                <View style={styles.bkashDetail}>
                  <Text style={styles.bkashLabel}>Order ID / Payment reference</Text>
                  <Text selectable style={styles.bkashValue}>{bkashPayment.reference}</Text>
                </View>
                <View style={styles.bkashSteps}>
                  <Text style={styles.bkashStep}>1. Open bKash and choose Send Money.</Text>
                  <Text style={styles.bkashStep}>2. Send the exact amount to the receiver number above.</Text>
                  <Text style={styles.bkashStep}>3. Use the Order ID as reference if bKash asks for one.</Text>
                  <Text style={styles.bkashStep}>4. Enter the sender number and TrxID from the confirmation.</Text>
                </View>
                <TextInput
                  accessibilityLabel="Sender's bKash number"
                  editable={!bkashAction && !bkashOtpRequested}
                  keyboardType="phone-pad"
                  onChangeText={setBkashSenderNumber}
                  placeholder="Sender's bKash number"
                  placeholderTextColor={palette.muted}
                  value={bkashSenderNumber}
                  style={styles.input}
                />
                <TextInput
                  accessibilityLabel="bKash transaction ID"
                  autoCapitalize="characters"
                  autoCorrect={false}
                  editable={!bkashAction && !bkashOtpRequested}
                  onChangeText={(value) => setBkashTransactionId(value.toUpperCase())}
                  placeholder="Transaction ID (TrxID)"
                  placeholderTextColor={palette.muted}
                  value={bkashTransactionId}
                  style={styles.input}
                />
                <Pressable
                  accessibilityRole="button"
                  disabled={Boolean(bkashAction)}
                  onPress={() => void requestBkashOtp()}
                  style={[styles.bkashButton, bkashAction && styles.buttonDisabled]}
                >
                  {bkashAction === "request"
                    ? <ActivityIndicator size="small" color={palette.white} />
                    : <Text style={styles.bkashButtonText}>
                        {bkashOtpRequested ? "Send code again" : "Verify email"}
                      </Text>}
                </Pressable>
                {bkashOtpRequested ? (
                  <>
                    <Text style={styles.bkashOtpNote}>
                      Enter the 6-digit code sent to {user?.email || "your registered email"}.
                    </Text>
                    <TextInput
                      accessibilityLabel="Email verification code"
                      autoComplete="one-time-code"
                      keyboardType="number-pad"
                      maxLength={6}
                      onChangeText={(value) => setBkashOtp(value.replace(/\D/g, ""))}
                      placeholder="6-digit email code"
                      placeholderTextColor={palette.muted}
                      value={bkashOtp}
                      style={styles.input}
                    />
                    <Pressable
                      accessibilityRole="button"
                      disabled={Boolean(bkashAction) || bkashOtp.length !== 6}
                      onPress={() => void submitBkashPaymentDetails()}
                      style={[
                        styles.bkashSubmitButton,
                        (Boolean(bkashAction) || bkashOtp.length !== 6) && styles.buttonDisabled,
                      ]}
                    >
                      {bkashAction === "submit"
                        ? <ActivityIndicator size="small" color={palette.white} />
                        : <Text style={styles.bkashButtonText}>Submit payment for verification</Text>}
                    </Pressable>
                  </>
                ) : null}
                <Text style={styles.bkashFootnote}>
                  PharmaCare staff will check the TrxID, sender number, and amount before confirming payment. Never share your bKash PIN.
                </Text>
                <Pressable
                  accessibilityRole="button"
                  disabled={Boolean(bkashAction)}
                  onPress={() => void cancelManualBkashOrder()}
                  style={styles.bkashCancelButton}
                >
                  {bkashAction === "cancel"
                    ? <ActivityIndicator size="small" color={palette.red} />
                    : <Text style={styles.bkashCancelText}>Cancel this order</Text>}
                </Pressable>
              </View>
            ) : null}

            {currencyQuote ? (
              <View style={styles.quoteCard}>
                <Text style={styles.quoteTitle}>Review currency conversion</Text>
                <Text style={styles.quoteText}>
                  Original total: ৳ {(currencyQuote.bdtTotalMinor / 100).toFixed(2)} BDT
                </Text>
                <Text style={styles.quoteText}>
                  Stripe charge: USD {(currencyQuote.usdAmountMinor / 100).toFixed(2)}
                </Text>
                <Text style={styles.quoteText}>
                  Configured rate: 1 BDT = USD {currencyQuote.rate}
                </Text>
                <Text style={styles.quoteNote}>
                  Direct BDT checkout was declined. No USD payment will start until you confirm this exact quote.
                </Text>
                <Pressable
                  accessibilityRole="button"
                  disabled={submitting}
                  onPress={() => void confirmUsdConversion()}
                  style={[styles.submitButton, submitting && styles.buttonDisabled]}
                >
                  {submitting
                    ? <ActivityIndicator color={palette.white} />
                    : <Text style={styles.submitButtonText}>Confirm USD amount and continue</Text>}
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  disabled={submitting}
                  onPress={() => void cancelCurrencyQuote()}
                  style={styles.textButton}
                >
                  <Text style={styles.textButtonText}>Cancel this order</Text>
                </Pressable>
              </View>
            ) : null}

            {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
            {!currencyQuote && !bkashPayment ? <Pressable
              accessibilityRole="button"
              disabled={
                loading || submitting || validatingCoupon || checkoutStarted ||
                hasInvalidItem || items.length === 0
              }
              onPress={() => void submitOrder()}
              style={[
                styles.submitButton,
                (loading || submitting || validatingCoupon || checkoutStarted ||
                  hasInvalidItem || items.length === 0) && styles.buttonDisabled,
              ]}
            >
              {submitting ? <ActivityIndicator color={palette.white} /> : (
                <Text style={styles.submitButtonText}>
                  {checkoutStarted
                    ? "Payment started"
                    : paymentMethod === "cash"
                      ? "Place cash-on-delivery order"
                      : paymentMethod === "bkash"
                        ? "Show bKash payment instructions"
                        : "Continue to Stripe"}
                </Text>
              )}
            </Pressable> : null}
            {createdOrderId && !bkashPayment ? (
              <Pressable
                onPress={() => router.replace({ pathname: "/checkout-result", params: { orderId: createdOrderId } })}
                style={styles.textButton}
              >
                <Text style={styles.textButtonText}>View payment status</Text>
              </Pressable>
            ) : null}
            <Text style={styles.disclaimer}>
              {paymentMethod === "bkash"
                ? "PharmaCare never collects your bKash PIN or wallet OTP. Email verification codes are only used to submit payment details."
                : paymentMethod === "stripe"
                  ? "Card payments are processed by Stripe. PharmaCare never collects your card number."
                  : "Pay cash only when your order is delivered."}
            </Text>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function CartQuantityControl({
  quantity,
  disabled,
  increaseDisabled,
  onDecrease,
  onIncrease,
}: {
  quantity: number;
  disabled: boolean;
  increaseDisabled: boolean;
  onDecrease: () => void;
  onIncrease: () => void;
}) {
  return (
    <View style={styles.quantityControl}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Decrease quantity"
        accessibilityState={{ disabled }}
        disabled={disabled}
        onPress={onDecrease}
        style={[styles.quantityButton, disabled && styles.quantityButtonDisabled]}
      >
        <AppIcon name="Minus" size={13} color={palette.emeraldDark} />
      </Pressable>
      <Text style={styles.quantityValue}>{quantity}</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Increase quantity"
        accessibilityState={{ disabled: disabled || increaseDisabled }}
        disabled={disabled || increaseDisabled}
        onPress={onIncrease}
        style={[
          styles.quantityButton,
          styles.quantityAddButton,
          (disabled || increaseDisabled) && styles.quantityButtonDisabled,
        ]}
      >
        <AppIcon name="Plus" size={13} color={palette.white} />
      </Pressable>
    </View>
  );
}

function PaymentChoice({
  title,
  subtitle,
  selected,
  disabled = false,
  onPress,
}: {
  title: string;
  subtitle: string;
  selected: boolean;
  disabled?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked: selected, disabled }}
      disabled={disabled}
      onPress={onPress}
      style={[styles.paymentChoice, selected && styles.paymentChoiceSelected, disabled && styles.paymentChoiceDisabled]}
    >
      <View style={[styles.radio, selected && styles.radioSelected]}>
        {selected ? <View style={styles.radioDot} /> : null}
      </View>
      <View style={styles.paymentCopy}>
        <Text style={[styles.paymentTitle, disabled && styles.disabledText]}>{title}</Text>
        <Text style={styles.mutedText}>{subtitle}</Text>
      </View>
    </Pressable>
  );
}

export default function CheckoutScreen() {
  return <RoleGuard allowedRoles={customerRoles} render={() => <CustomerCheckout />} />;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: palette.background },
  scrollContent: { flexGrow: 1, alignItems: "center", paddingBottom: 32 },
  shell: { width: "100%", maxWidth: 760 },
  header: {
    minHeight: 64, flexDirection: "row", alignItems: "center", justifyContent: "space-between",
    paddingHorizontal: 20, backgroundColor: palette.white, borderBottomWidth: 1, borderBottomColor: palette.border,
  },
  backButton: { minWidth: 70, flexDirection: "row", alignItems: "center", gap: 6, paddingVertical: 10 },
  backText: { color: palette.emeraldDark, fontSize: 13, fontWeight: "700" },
  brand: { color: palette.text, fontSize: 16, fontWeight: "800" },
  headerSpacer: { minWidth: 70 },
  content: { padding: 20 },
  title: { color: palette.text, fontSize: 24, fontWeight: "800" },
  subtitle: { marginTop: 6, marginBottom: 18, color: palette.muted, fontSize: 13 },
  sectionTitle: { marginTop: 22, marginBottom: 10, color: palette.text, fontSize: 15, fontWeight: "800" },
  card: { borderWidth: 1, borderColor: palette.border, borderRadius: 14, padding: 15, backgroundColor: palette.white },
  input: {
    minHeight: 46, borderWidth: 1, borderColor: palette.border, borderRadius: 9, paddingHorizontal: 12,
    marginBottom: 10, color: palette.text, fontSize: 14, backgroundColor: "#fbfefc",
  },
  addressInput: { minHeight: 78, paddingTop: 12, textAlignVertical: "top" },
  loading: { minHeight: 74, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10 },
  orderRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10, paddingVertical: 10 },
  dividedRow: { borderTopWidth: 1, borderTopColor: palette.border },
  orderCopy: { flex: 1 },
  orderMeta: { flexDirection: "row", alignItems: "center", gap: 9, marginTop: 7 },
  stockStatus: { color: palette.muted, fontSize: 11 },
  itemName: { color: palette.text, fontSize: 13, fontWeight: "700" },
  itemPrice: { color: palette.text, fontSize: 12, fontWeight: "700" },
  quantityControl: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    borderRadius: 9,
    padding: 3,
    backgroundColor: palette.mint,
  },
  quantityButton: {
    width: 27,
    height: 27,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 7,
    backgroundColor: palette.white,
  },
  quantityAddButton: { backgroundColor: palette.emeraldDark },
  quantityButtonDisabled: { opacity: 0.45 },
  quantityValue: {
    minWidth: 18,
    color: palette.text,
    fontSize: 12,
    fontWeight: "800",
    textAlign: "center",
  },
  mutedText: { marginTop: 4, color: palette.muted, fontSize: 12 },
  totalRow: { flexDirection: "row", justifyContent: "space-between", paddingTop: 13, marginTop: 3 },
  totalLabel: { color: palette.text, fontSize: 14, fontWeight: "800" },
  totalValue: { color: palette.emeraldDark, fontSize: 16, fontWeight: "800" },
  promoText: { color: palette.emeraldDark, fontSize: 13, fontWeight: "700" },
  promoNote: { marginTop: 10, color: palette.muted, fontSize: 12, lineHeight: 18 },
  couponForm: { paddingTop: 13, marginTop: 3 },
  couponTitle: { color: palette.text, fontSize: 12, fontWeight: "800", marginBottom: 8 },
  couponInputRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  couponInput: {
    flex: 1,
    minHeight: 42,
    borderWidth: 1,
    borderColor: palette.border,
    borderRadius: 9,
    paddingHorizontal: 11,
    color: palette.text,
    fontSize: 13,
    backgroundColor: "#fbfefc",
  },
  couponButton: {
    minWidth: 72,
    minHeight: 42,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 9,
    paddingHorizontal: 12,
    backgroundColor: palette.emeraldDark,
  },
  couponButtonText: { color: palette.white, fontSize: 12, fontWeight: "800" },
  couponMessage: { marginTop: 7, color: palette.emeraldDark, fontSize: 11, lineHeight: 16 },
  couponMessageError: { color: palette.red },
  paymentMethods: { gap: 9 },
  quoteCard: { marginTop: 16, borderWidth: 1, borderColor: palette.emerald, borderRadius: 12, padding: 15, backgroundColor: palette.mint },
  quoteTitle: { color: palette.text, fontSize: 15, fontWeight: "800" },
  quoteText: { marginTop: 8, color: palette.text, fontSize: 13, fontWeight: "700" },
  quoteNote: { marginTop: 10, color: palette.muted, fontSize: 12, lineHeight: 18 },
  bkashPanel: {
    marginTop: 16,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "#f0b5cd",
    borderRadius: 14,
    padding: 15,
    backgroundColor: "#fff8fb",
  },
  bkashHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginHorizontal: -15,
    marginTop: -15,
    marginBottom: 15,
    paddingHorizontal: 15,
    paddingVertical: 13,
    backgroundColor: "#e2136e",
  },
  bkashBrand: { color: palette.white, fontSize: 21, fontWeight: "900", fontStyle: "italic" },
  bkashHeaderLabel: { color: palette.white, fontSize: 11, fontWeight: "800", letterSpacing: 1.2 },
  bkashTitle: { color: "#33232b", fontSize: 17, fontWeight: "800" },
  bkashCopy: { marginTop: 6, marginBottom: 13, color: "#6d5661", fontSize: 12, lineHeight: 18 },
  bkashDetail: { marginBottom: 10 },
  bkashLabel: { color: "#806a75", fontSize: 11, fontWeight: "700" },
  bkashValue: { marginTop: 4, color: "#33232b", fontSize: 14, fontWeight: "800" },
  bkashAmount: {
    marginBottom: 10,
    borderWidth: 1,
    borderColor: "#f0b5cd",
    borderRadius: 9,
    padding: 10,
    backgroundColor: palette.white,
  },
  bkashAmountValue: { marginTop: 3, padding: 0, color: "#e2136e", fontSize: 20, fontWeight: "900" },
  bkashSteps: { gap: 6, marginBottom: 14 },
  bkashStep: { color: "#5b4650", fontSize: 12, lineHeight: 18 },
  bkashButton: {
    minHeight: 46,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 9,
    borderRadius: 9,
    paddingHorizontal: 14,
    backgroundColor: "#e2136e",
  },
  bkashSubmitButton: {
    minHeight: 48,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 8,
    borderRadius: 9,
    paddingHorizontal: 14,
    backgroundColor: "#b60f59",
  },
  bkashButtonText: { color: palette.white, fontSize: 13, fontWeight: "800", textAlign: "center" },
  bkashOtpNote: { marginBottom: 8, color: "#6d5661", fontSize: 12, lineHeight: 18 },
  bkashFootnote: { marginTop: 4, color: "#806a75", fontSize: 11, lineHeight: 17 },
  bkashCancelButton: { alignSelf: "center", minHeight: 38, justifyContent: "center", marginTop: 4, paddingHorizontal: 12 },
  bkashCancelText: { color: palette.red, fontSize: 12, fontWeight: "700" },
  paymentChoice: {
    flexDirection: "row", alignItems: "center", gap: 12, padding: 14, borderRadius: 12,
    borderWidth: 1, borderColor: palette.border, backgroundColor: palette.white,
  },
  paymentChoiceSelected: { borderColor: palette.emerald, backgroundColor: palette.mint },
  paymentChoiceDisabled: { opacity: 0.62 },
  paymentCopy: { flex: 1 },
  paymentTitle: { color: palette.text, fontSize: 13, fontWeight: "800" },
  disabledText: { color: palette.muted },
  radio: { width: 20, height: 20, borderRadius: 10, borderWidth: 2, borderColor: palette.muted, alignItems: "center", justifyContent: "center" },
  radioSelected: { borderColor: palette.emeraldDark },
  radioDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: palette.emeraldDark },
  error: { marginTop: 14, color: palette.red, fontSize: 13, lineHeight: 19 },
  submitButton: { minHeight: 50, alignItems: "center", justifyContent: "center", marginTop: 18, borderRadius: 10, paddingHorizontal: 14, backgroundColor: palette.emeraldDark },
  buttonDisabled: { opacity: 0.55 },
  submitButtonText: { color: palette.white, fontSize: 13, fontWeight: "800", textAlign: "center" },
  disclaimer: { marginTop: 12, color: palette.muted, fontSize: 11, lineHeight: 16, textAlign: "center" },
  textButton: { alignSelf: "flex-start", marginTop: 10 },
  textButtonText: { color: palette.emeraldDark, fontSize: 13, fontWeight: "700" },
});
