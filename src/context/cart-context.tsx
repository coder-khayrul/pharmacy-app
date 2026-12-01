import { onAuthStateChanged } from "firebase/auth";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

import { auth } from "@/Firebase/firebase.init";
import {
  getCustomerState,
  saveCustomerCart,
  saveCustomerWishlist,
  type CustomerCart,
} from "@/lib/api";
import { getAuthenticatedRole, type UserRole } from "@/lib/auth";

type CartContextValue = {
  cart: CustomerCart;
  wishlist: Set<string>;
  customerStateLoaded: boolean;
  customerRole: UserRole | null;
  persistenceError: string;
  updateQuantity: (medicineId: string, change: number) => void;
  toggleWishlist: (medicineId: string) => void;
  clearCart: () => void;
};

type PendingCartChange = { medicineId: string; change: number } | { clear: true };

const CartContext = createContext<CartContextValue | null>(null);

export function CartProvider({ children }: { children: ReactNode }) {
  const [cart, setCart] = useState<CustomerCart>({});
  const [wishlist, setWishlist] = useState<Set<string>>(() => new Set());
  const [customerStateLoaded, setCustomerStateLoaded] = useState(false);
  const [customerRole, setCustomerRole] = useState<UserRole | null>(null);
  const [persistenceError, setPersistenceError] = useState("");
  const cartRef = useRef<CustomerCart>({});
  const wishlistRef = useRef<Set<string>>(new Set());
  const activeUidRef = useRef<string | null>(auth.currentUser?.uid || null);
  const stateLoadedRef = useRef(false);
  const cartDirtyRef = useRef(false);
  const wishlistDirtyRef = useRef(false);
  const pendingCartChangesRef = useRef<PendingCartChange[]>([]);
  const pendingWishlistTogglesRef = useRef<string[]>([]);
  const loadGenerationRef = useRef(0);
  const saveQueueRef = useRef<Promise<void>>(Promise.resolve());

  const queueSave = useCallback((
    uid: string,
    description: string,
    save: (idToken: string) => Promise<void>,
  ) => {
    if (!stateLoadedRef.current || activeUidRef.current !== uid) return;
    const queuedSave = saveQueueRef.current
      .catch(() => undefined)
      .then(async () => {
        const user = auth.currentUser;
        if (!user || user.uid !== uid) return;
        await save(await user.getIdToken());
      });
    saveQueueRef.current = queuedSave;
    void queuedSave.then(
      () => {
        if (activeUidRef.current === uid) setPersistenceError("");
      },
      (error: unknown) => {
        if (activeUidRef.current !== uid) return;
        const detail = error instanceof Error ? error.message : "Please try again.";
        setPersistenceError(`Unable to save ${description}. ${detail}`);
      },
    );
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      const uid = user?.uid || null;
      const generation = ++loadGenerationRef.current;
      const userChanged = activeUidRef.current !== uid;
      activeUidRef.current = uid;
      if (userChanged) {
        cartDirtyRef.current = false;
        wishlistDirtyRef.current = false;
        pendingCartChangesRef.current = [];
        pendingWishlistTogglesRef.current = [];
        cartRef.current = {};
        wishlistRef.current = new Set();
        setCart({});
        setWishlist(new Set());
        setPersistenceError("");
      }
      stateLoadedRef.current = !user;
      setCustomerRole(null);
      setCustomerStateLoaded(!user);
      if (!user) return;

      void (async () => {
        try {
          const idToken = await user.getIdToken();
          const role = await getAuthenticatedRole(idToken);
          if (generation !== loadGenerationRef.current || auth.currentUser?.uid !== uid) return;
          setCustomerRole(role);
          if (role !== "customer") {
            cartRef.current = {};
            wishlistRef.current = new Set();
            stateLoadedRef.current = true;
            setCustomerStateLoaded(true);
            pendingCartChangesRef.current = [];
            pendingWishlistTogglesRef.current = [];
            return;
          }
          const savedState = await getCustomerState(idToken);
          if (generation !== loadGenerationRef.current || auth.currentUser?.uid !== uid) return;
          let restoredCart = savedState.cart;
          for (const change of pendingCartChangesRef.current) {
            if ("clear" in change) {
              restoredCart = {};
              continue;
            }
            const nextQuantity = (restoredCart[change.medicineId] || 0) + change.change;
            if (nextQuantity <= 0) {
              const { [change.medicineId]: _removed, ...remaining } = restoredCart;
              restoredCart = remaining;
            } else {
              restoredCart = { ...restoredCart, [change.medicineId]: nextQuantity };
            }
          }
          cartRef.current = restoredCart;
          setCart(restoredCart);
          cartDirtyRef.current = pendingCartChangesRef.current.length > 0;
          pendingCartChangesRef.current = [];

          const restoredWishlist = new Set(savedState.wishlist);
          for (const medicineId of pendingWishlistTogglesRef.current) {
            if (restoredWishlist.has(medicineId)) restoredWishlist.delete(medicineId);
            else restoredWishlist.add(medicineId);
          }
          wishlistRef.current = restoredWishlist;
          setWishlist(restoredWishlist);
          wishlistDirtyRef.current = pendingWishlistTogglesRef.current.length > 0;
          pendingWishlistTogglesRef.current = [];
        } catch (error) {
          if (generation === loadGenerationRef.current && auth.currentUser?.uid === uid) {
            const detail = error instanceof Error ? error.message : "Please try again.";
            setPersistenceError(`Unable to load saved cart and wishlist. ${detail}`);
          }
        } finally {
          if (generation === loadGenerationRef.current && auth.currentUser?.uid === uid) {
            stateLoadedRef.current = true;
            setCustomerStateLoaded(true);
            pendingCartChangesRef.current = [];
            pendingWishlistTogglesRef.current = [];
            if (cartDirtyRef.current) {
              const latestCart = cartRef.current;
              queueSave(uid, "your cart", (idToken) => saveCustomerCart(idToken, latestCart));
            }
            if (wishlistDirtyRef.current) {
              const latestWishlist = [...wishlistRef.current];
              queueSave(uid, "your wishlist", (idToken) => saveCustomerWishlist(idToken, latestWishlist));
            }
          }
        }
      })();
    });

    return () => {
      loadGenerationRef.current += 1;
      unsubscribe();
    };
  }, [queueSave]);

  const updateQuantity = useCallback((medicineId: string, change: number) => {
    if (!stateLoadedRef.current) pendingCartChangesRef.current.push({ medicineId, change });
    const nextQuantity = (cartRef.current[medicineId] || 0) + change;
    let nextCart: CustomerCart;
    if (nextQuantity <= 0) {
      const { [medicineId]: _removed, ...remaining } = cartRef.current;
      nextCart = remaining;
    } else {
      nextCart = { ...cartRef.current, [medicineId]: nextQuantity };
    }
    cartRef.current = nextCart;
    cartDirtyRef.current = true;
    setCart(nextCart);
    const uid = activeUidRef.current;
    if (uid) queueSave(uid, "your cart", (idToken) => saveCustomerCart(idToken, nextCart));
  }, [queueSave]);

  const toggleWishlist = useCallback((medicineId: string) => {
    if (!stateLoadedRef.current) pendingWishlistTogglesRef.current.push(medicineId);
    const nextWishlist = new Set(wishlistRef.current);
    if (nextWishlist.has(medicineId)) nextWishlist.delete(medicineId);
    else nextWishlist.add(medicineId);
    wishlistRef.current = nextWishlist;
    wishlistDirtyRef.current = true;
    setWishlist(nextWishlist);
    const uid = activeUidRef.current;
    if (uid) {
      queueSave(uid, "your wishlist", (idToken) =>
        saveCustomerWishlist(idToken, [...nextWishlist]));
    }
  }, [queueSave]);

  const clearCart = useCallback(() => {
    if (!stateLoadedRef.current) pendingCartChangesRef.current.push({ clear: true });
    cartRef.current = {};
    cartDirtyRef.current = true;
    setCart({});
    const uid = activeUidRef.current;
    if (uid) queueSave(uid, "your cart", (idToken) => saveCustomerCart(idToken, {}));
  }, [queueSave]);

  const value = useMemo<CartContextValue>(() => ({
    cart,
    wishlist,
    customerStateLoaded,
    customerRole,
    persistenceError,
    updateQuantity,
    toggleWishlist,
    clearCart,
  }), [
    cart,
    wishlist,
    customerStateLoaded,
    customerRole,
    persistenceError,
    updateQuantity,
    toggleWishlist,
    clearCart,
  ]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const context = useContext(CartContext);
  if (!context) throw new Error("useCart must be used within a CartProvider.");
  return context;
}
