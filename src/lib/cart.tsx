import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { toast } from "sonner";
import type { Product } from "./types";

export type CartItem = {
  productId: string;
  slug: string;
  name: string;
  brand: string;
  price: number;
  imageUrl: string;
  color: string;
  colorHex: string;
  qty: number;
};

type CartContextValue = {
  items: CartItem[];
  hydrated: boolean;
  add: (product: Product, colorName: string, qty?: number) => void;
  remove: (productId: string, color: string) => void;
  setQty: (productId: string, color: string, qty: number) => void;
  clear: () => void;
  count: number;
  subtotal: number;
  drawerOpen: boolean;
  setDrawerOpen: (open: boolean) => void;
};

const CartContext = createContext<CartContextValue | null>(null);
const STORAGE_KEY = "douglas-oakports-cart-v2";

export function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [hydrated, setHydrated] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          setItems(parsed.filter((i) => i && i.productId && i.qty > 0));
        }
      }
    } catch {}
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch {}
  }, [items, hydrated]);

  function add(product: Product, colorName: string, qty = 1) {
    if (product.stock <= 0) {
      toast.error("Este produto está temporariamente esgotado.");
      return;
    }
    const colorObj =
      product.colors.find((c) => c.name === colorName) ??
      product.colors[0] ?? { name: colorName || "Padrão", hex: "#0a0a0a" };

    setItems((prev) => {
      const idx = prev.findIndex(
        (i) => i.productId === product.id && i.color === colorObj.name,
      );
      if (idx >= 0) {
        const next = [...prev];
        const nextQty = Math.min(product.stock, next[idx].qty + qty);
        next[idx] = {
          ...next[idx],
          qty: nextQty,
          price: product.price,
          imageUrl: product.imageUrl,
        };
        return next;
      }
      return [
        ...prev,
        {
          productId: product.id,
          slug: product.slug,
          name: product.name,
          brand: product.brand,
          price: product.price,
          imageUrl: product.imageUrl,
          color: colorObj.name,
          colorHex: colorObj.hex,
          qty: Math.min(product.stock, qty),
        },
      ];
    });

    toast.success(`${product.name} adicionado ao carrinho`, {
      description: `Cor: ${colorObj.name} · Qtd: ${qty}`,
    });
  }

  function remove(productId: string, color: string) {
    setItems((prev) =>
      prev.filter((i) => !(i.productId === productId && i.color === color)),
    );
    toast.info("Item removido do carrinho.");
  }

  function setQty(productId: string, color: string, qty: number) {
    if (qty <= 0) return remove(productId, color);
    setItems((prev) =>
      prev.map((i) =>
        i.productId === productId && i.color === color ? { ...i, qty } : i,
      ),
    );
  }

  function clear() {
    setItems([]);
  }

  const count = items.reduce((s, i) => s + i.qty, 0);
  const subtotal = items.reduce((s, i) => s + i.price * i.qty, 0);

  return (
    <CartContext.Provider
      value={{
        items,
        hydrated,
        add,
        remove,
        setQty,
        clear,
        count,
        subtotal,
        drawerOpen,
        setDrawerOpen,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart must be used inside CartProvider");
  return ctx;
}
