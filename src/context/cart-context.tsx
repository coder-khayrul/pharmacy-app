import { onAuthStateChanged } from "firebase/auth";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { auth } from "@/Firebase/firebase.init";

type Cart = Record<string, number>;

type CartContextValue = {
  cart: Cart;
  updateQuantity: (medicineId: string, change: number) => void;
  clearCart: () => void;
};

const CartContext = createContext<CartContextValue | null>(null);

export function CartProvider({ children }: { children: ReactNode }) {
  const [cart, setCart] = useState<Cart>({});
  const previousUid = useRef(auth.currentUser?.uid || null);

  useEffect(() => onAuthStateChanged(auth, (user) => {
    const uid = user?.uid || null;
    if (uid !== previousUid.current) setCart({});
    previousUid.current = uid;
  }), []);

  const updateQuantity = useCallback((medicineId: string, change: number) => {
    setCart((currentCart) => {
      const nextQuantity = (currentCart[medicineId] || 0) + change;
      if (nextQuantity <= 0) {
        const { [medicineId]: _removed, ...remaining } = currentCart;
        return remaining;
      }
      return { ...currentCart, [medicineId]: nextQuantity };
    });
  }, []);
  const clearCart = useCallback(() => setCart({}), []);
  const value = useMemo<CartContextValue>(() => ({ cart, updateQuantity, clearCart }), [
    cart,
    clearCart,
    updateQuantity,
  ]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const context = useContext(CartContext);
  if (!context) throw new Error("useCart must be used within a CartProvider.");
  return context;
}
