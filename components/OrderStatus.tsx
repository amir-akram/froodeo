'use client';

import { useOrder } from '@/hooks/useOrders';
import Link from 'next/link';
import { useEffect, useState } from 'react';

const LABELS: Record<string, string> = {
  pending: 'Waiting for payment',
  confirmed: 'Order confirmed',
  preparing: 'Preparing your order',
  out_for_delivery: 'Out for delivery',
  delivered: 'Delivered',
  cancelled: 'Order cancelled',
};

export function OrderStatus({ orderId }: { orderId: string }) {
  const { data: order } = useOrder(orderId);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 15_000);
    return () => clearInterval(timer);
  }, []);

  if (!order) return null;

  const active = ['confirmed', 'preparing', 'out_for_delivery'].includes(order.status);
  const minutes = order.estimated_ready_at
    ? Math.ceil((new Date(order.estimated_ready_at).getTime() - now) / 60_000)
    : null;

  return (
    <div className="rounded-2xl border border-zinc-200 bg-white p-4 text-center">
      <p className="text-sm font-semibold text-black">{LABELS[order.status]}</p>
      {active && minutes !== null && (
        <p className="mt-1 text-2xl font-bold text-orange-500">
          {minutes > 0 ? `${minutes} min` : 'Arriving any moment'}
        </p>
      )}
      {order.status === 'pending' && (
        <Link href={`/orders/${orderId}/pay`} className="text-sm text-orange-600 underline">
          Complete payment
        </Link>
      )}
    </div>
  );
}