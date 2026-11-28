'use client';

import { useState, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import Image from 'next/image';
import { XMarkIcon, TrashIcon, PlusIcon, MinusIcon } from '@heroicons/react/24/outline';
import { formatPrice } from '@/utils/format';
import { useToast } from '@/contexts/ToastContext';
import { triggerCartUpdate } from '@/lib/cartEvents';
import CheckoutModal from './CheckoutModal';
import { useAuth } from '@/hooks/useAuth';
import * as cartStorage from '@/lib/cartStorage';

interface CartItem {
  id: number;
  productId: number;
  name: string;
  price: number;
  quantity: number;
  image: string;
  stock: number;
}

interface CartDrawerProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function CartDrawer({ isOpen, onClose }: CartDrawerProps) {
  const { session, loading: authLoading } = useAuth();
  const [cart, setCart] = useState<CartItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [subtotal, setSubtotal] = useState(0);
  const [updatingKey, setUpdatingKey] = useState<string | null>(null);
  const [checkoutModalOpen, setCheckoutModalOpen] = useState(false);
  const { showToast } = useToast();

  const userId = session?.userId ?? null;
  const isLoggedIn = !!userId;

  const getItemKey = (item: CartItem) => `${item.productId}-${item.id}`;

  const fetchCart = useCallback(
    async (options?: { silent?: boolean }) => {
      if (isLoggedIn) {
        try {
          if (!options?.silent) setLoading(true);
          const res = await fetch('/api/ClientApi/cart');
          if (!res.ok) throw new Error();
          const data: CartItem[] = await res.json();
          setCart(data);
          setSubtotal(data.reduce((sum, item) => sum + item.price * item.quantity, 0));
        } catch {
          showToast('Failed to load cart', 'error');
        } finally {
          setLoading(false);
        }
      } else {
        const guestCart = cartStorage.getGuestCart();
        setCart(guestCart);
        setSubtotal(guestCart.reduce((sum, item) => sum + item.price * item.quantity, 0));
        setLoading(false);
      }
    },
    [isLoggedIn, showToast]
  );

  useEffect(() => {
    if (isOpen && !authLoading) {
      fetchCart();
    }
  }, [isOpen, authLoading, userId, fetchCart]);

  const updateQuantity = async (e: React.MouseEvent, item: CartItem, newQuantity: number) => {
    e.stopPropagation();
    if (newQuantity < 1) return;
    if (item.stock > 0 && newQuantity > item.stock) {
      showToast(`Only ${item.stock} available in stock`, 'error');
      return;
    }

    const key = getItemKey(item);
    if (updatingKey === key) return;
    setUpdatingKey(key);

    if (isLoggedIn) {
      const previousCart = cart;
      const nextCart = cart.map((i) =>
        getItemKey(i) === key ? { ...i, quantity: newQuantity } : i
      );
      setCart(nextCart);
      setSubtotal(nextCart.reduce((sum, i) => sum + i.price * i.quantity, 0));

      try {
        const res = await fetch('/api/ClientApi/cart', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ cartItemId: item.id, quantity: newQuantity }),
        });
        if (!res.ok) {
          const error = await res.json().catch(() => ({}));
          throw new Error(error.error || 'Update failed');
        }
        triggerCartUpdate();
      } catch (err: any) {
        setCart(previousCart);
        setSubtotal(previousCart.reduce((sum, i) => sum + i.price * i.quantity, 0));
        showToast(err.message || 'Update failed', 'error');
      } finally {
        setUpdatingKey(null);
      }
    } else {
      const updatedCart = cartStorage.updateGuestCartQuantity(item.productId, newQuantity);
      setCart(updatedCart);
      setSubtotal(updatedCart.reduce((sum, i) => sum + i.price * i.quantity, 0));
      setUpdatingKey(null);
      triggerCartUpdate();
    }
  };

  const removeItem = async (e: React.MouseEvent, item: CartItem) => {
    e.stopPropagation();
    const key = getItemKey(item);
    if (updatingKey === key) return;
    setUpdatingKey(key);

    if (isLoggedIn) {
      const previousCart = cart;
      const nextCart = cart.filter((i) => getItemKey(i) !== key);
      setCart(nextCart);
      setSubtotal(nextCart.reduce((sum, i) => sum + i.price * i.quantity, 0));

      try {
        const res = await fetch(`/api/ClientApi/cart?cartItemId=${item.id}`, {
          method: 'DELETE',
        });
        if (!res.ok) {
          const error = await res.json().catch(() => ({}));
          throw new Error(error.error || 'Remove failed');
        }
        triggerCartUpdate();
      } catch (err: any) {
        setCart(previousCart);
        setSubtotal(previousCart.reduce((sum, i) => sum + i.price * i.quantity, 0));
        showToast(err.message || 'Remove failed', 'error');
      } finally {
        setUpdatingKey(null);
      }
    } else {
      const updatedCart = cartStorage.removeFromGuestCart(item.productId);
      setCart(updatedCart);
      setSubtotal(updatedCart.reduce((sum, i) => sum + i.price * i.quantity, 0));
      setUpdatingKey(null);
      triggerCartUpdate();
    }
  };

  const handleCheckoutClick = () => {
    if (cart.length === 0) {
      showToast('Your cart is empty', 'error');
      return;
    }
    setCheckoutModalOpen(true);
  };

  if (!isOpen) return null;
  if (typeof document === 'undefined') return null;

  return createPortal(
    <>
      <div className="fixed inset-0 z-[9999] overflow-hidden">
        <div
          className="absolute left-0 top-[64px] md:top-[80px] w-full h-[calc(100vh-64px)] md:h-[calc(100vh-80px)] bg-black/50 backdrop-blur-sm"
          onClick={onClose}
        />
        <div className="absolute right-0 top-[64px] md:top-[80px] h-[calc(100vh-64px)] md:h-[calc(100vh-80px)] w-full max-w-md bg-white/95 backdrop-blur-sm shadow-2xl border-l border-white/50 animate-slideIn">
          <div className="flex flex-col h-full">
            {/* Header */}
            <div className="flex justify-between items-center p-5 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <span className="w-1.5 h-5 bg-gradient-to-b from-amber-400 to-amber-600 rounded-full" />
                <h2 className="text-xl font-bold text-slate-800">My Cart</h2>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="p-2 rounded-full hover:bg-slate-100 transition"
              >
                <XMarkIcon className="w-6 h-6 text-slate-500" />
              </button>
            </div>

            {/* Content */}
            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              {authLoading || loading ? (
                <div className="text-center py-8 text-slate-500">Loading...</div>
              ) : cart.length === 0 ? (
                <div className="text-center py-8 text-slate-500">Your cart is empty</div>
              ) : (
                cart.map((item) => {
                  const key = getItemKey(item);
                  const isBusy = updatingKey === key;

                  return (
                    <div key={key} className="flex gap-3 pb-4 border-b border-slate-100">
                      <div className="w-20 h-20 relative bg-slate-100 rounded-xl overflow-hidden flex-shrink-0">
                        <Image src={item.image} alt={item.name} fill className="object-cover" sizes="80px" />
                      </div>
                      <div className="flex-1">
                        <h3 className="font-medium text-slate-800">{item.name}</h3>
                        <div className="text-sm text-amber-600">{formatPrice(item.price)}</div>
                        <div className="flex items-center justify-between mt-2">
                          <div className="flex items-center gap-2 border border-slate-200 rounded-full px-2 py-0.5">
                            <button
                              type="button"
                              onClick={(e) => updateQuantity(e, item, item.quantity - 1)}
                              disabled={isBusy || item.quantity <= 1}
                              className="p-1 text-slate-500 hover:text-amber-600 disabled:opacity-50"
                            >
                              <MinusIcon className="w-3 h-3" />
                            </button>
                            <span className="w-6 text-center text-sm">{item.quantity}</span>
                            <button
                              type="button"
                              onClick={(e) => updateQuantity(e, item, item.quantity + 1)}
                              disabled={isBusy || (item.stock > 0 && item.quantity >= item.stock)}
                              className="p-1 text-slate-500 hover:text-amber-600 disabled:opacity-50"
                            >
                              <PlusIcon className="w-3 h-3" />
                            </button>
                          </div>
                          <button
                            type="button"
                            onClick={(e) => removeItem(e, item)}
                            disabled={isBusy}
                            className="p-1 text-rose-500 hover:text-rose-700 transition disabled:opacity-50"
                          >
                            <TrashIcon className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                      <div className="font-semibold text-slate-800">
                        {formatPrice(item.price * item.quantity)}
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Footer – show only if cart has items */}
            {cart.length > 0 && (
              <div className="border-t border-slate-100 p-5 space-y-4 bg-white/80">
                <div className="flex justify-between text-lg font-bold text-slate-800">
                  <span>Total</span>
                  <span className="text-amber-600">{formatPrice(subtotal)}</span>
                </div>
                <button
                  type="button"
                  onClick={handleCheckoutClick}
                  className="w-full py-3 rounded-full bg-gradient-to-r from-amber-500 to-amber-600 text-white font-bold shadow-md hover:shadow-lg hover:-translate-y-0.5 transition-all"
                >
                  Checkout
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="w-full text-sm text-slate-500 hover:text-slate-700 transition"
                >
                  Continue shopping
                </button>
              </div>
            )}
          </div>
        </div>
        <style jsx>{`
          @keyframes slideIn {
            from {
              transform: translateX(100%);
            }
            to {
              transform: translateX(0);
            }
          }
          .animate-slideIn {
            animation: slideIn 0.3s ease-out;
          }
        `}</style>
      </div>
      <CheckoutModal
        isOpen={checkoutModalOpen}
        onClose={() => setCheckoutModalOpen(false)}
        onSuccess={() => {
          setCart([]);
          setSubtotal(0);
          setCheckoutModalOpen(false);
          triggerCartUpdate();
          onClose();
        }}
        subtotal={subtotal}
        itemsCount={cart.reduce((s, i) => s + i.quantity, 0)}
      />
    </>,
    document.body
  );
}