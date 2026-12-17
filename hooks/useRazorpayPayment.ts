/* eslint-disable @typescript-eslint/no-explicit-any */
import { orderScopedFetch } from '@/lib/orderFetch';
import { useCallback, useState } from 'react';

declare global {
  interface Window {
    Razorpay: any;
  }
}

interface InitializePaymentArgs {
  orderId: string;
  userEmail?: string;
  userPhone?: string;
  userName?: string;
}

function loadRazorpayScript(): Promise<void> {
  return new Promise((resolve, reject) => {
    if (window.Razorpay) return resolve();
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error('Failed to load payment gateway. Check your connection and try again.'));
    document.body.appendChild(script);
  });
}

export function useRazorpayPayment() {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const initializePayment = useCallback(
    async ({ orderId, userEmail, userPhone, userName }: InitializePaymentArgs) => {
      setIsLoading(true);
      setError(null);

      try {
        const initRes = await orderScopedFetch(orderId, '/api/payments/init', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ order_id: orderId }),
        });
        const init = await initRes.json().catch(() => ({}));
        if (!initRes.ok) throw new Error(init.error || 'Failed to initialize payment');

        sessionStorage.setItem(`order_token_${orderId}`, init.orderToken);
        await loadRazorpayScript();

        return await new Promise((resolve, reject) => {
          const razorpay = new window.Razorpay({
            key: init.razorpayKeyId,
            amount: init.amount,
            currency: 'INR',
            name: 'Froodeo',
            description: `Order #${orderId}`,
            order_id: init.razorpayOrderId,
            prefill: { name: userName, email: userEmail, contact: userPhone },
            handler: async (response: any) => {
              try {
                const res = await fetch(`/api/payments/${init.paymentId}/verify`, {
                  method: 'POST',
                  headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${init.orderToken}`,
                  },
                  body: JSON.stringify(response),
                });
                const body = await res.json().catch(() => ({}));
                if (!res.ok) throw new Error(body.error || 'Payment verification failed');
                resolve(body.data);
              } catch (err) {
                reject(err);
              }
            },
            modal: { ondismiss: () => reject(new Error('Payment cancelled')) },
          });
          razorpay.open();
        });
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Payment failed');
        throw err;
      } finally {
        setIsLoading(false);
      }
    },
    []
  );

  return { initializePayment, isLoading, error };
}