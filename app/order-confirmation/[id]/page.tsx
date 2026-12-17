/* eslint-disable @typescript-eslint/no-explicit-any */
'use client';

import { InvoiceDownloadButton } from '@/components/InvoiceDownloadButton';
import { OrderStatus } from '@/components/OrderStatus';
import { ActionButton } from '@/components/ui/action-button';
import { useOrder } from '@/hooks/useOrders';
import { useParams, useRouter } from 'next/navigation';
import { JSXElementConstructor, Key, ReactElement, ReactNode, ReactPortal } from 'react';

export default function OrderConfirmationPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { data: order, isLoading } = useOrder(id);

  const goToMenu = async () => {
    router.push('/menu');
  };

  if (isLoading) {
    return <div className="px-4 py-24 text-center text-black/60">Loading your order...</div>;
  }

  if (!order) {
    return (
      <div className="max-w-md mx-auto px-4 py-24 text-center">
        <h1 className="text-xl font-bold text-black mb-2">Order details unavailable</h1>
        <p className="text-black/60 mb-6">
          We can&apos;t find this order in your current session. This link may have been opened on a different device.
        </p>
        <ActionButton
          onAction={goToMenu}
          idleLabel="Back to Menu"
          loadingLabel="Redirecting..."
          successTitle="Heading to menu"
          className="max-w-xs mx-auto"
        />
      </div>
    );
  }

  const discount = order.discount + order.coupon_discount + order.points_discount;

  return (
    <div className="max-w-2xl mx-auto px-4 py-8 md:py-12 space-y-6">
      <div className="text-center">
        <h1 className="text-2xl font-bold text-black">Your Order</h1>
        <p className="text-black/60 mt-1">#{order.id.slice(0, 8).toUpperCase()}</p>
      </div>

      <OrderStatus orderId={id} />

      <div className="bg-zinc-50 rounded-xl p-4 text-sm">
        {order.order_items.map((item: { id: Key | null | undefined; products: { name: any; }; quantity: string | number | bigint | boolean | ReactElement<unknown, string | JSXElementConstructor<any>> | Iterable<ReactNode> | ReactPortal | Promise<string | number | bigint | boolean | ReactPortal | ReactElement<unknown, string | JSXElementConstructor<any>> | Iterable<ReactNode> | null | undefined> | null | undefined; total_price: string | number | bigint | boolean | ReactElement<unknown, string | JSXElementConstructor<any>> | Iterable<ReactNode> | ReactPortal | Promise<string | number | bigint | boolean | ReactPortal | ReactElement<unknown, string | JSXElementConstructor<any>> | Iterable<ReactNode> | null | undefined> | null | undefined; }) => (
          <div key={item.id} className="flex justify-between py-1">
            <span>
              {item.products?.name ?? 'Item'} × {item.quantity}
            </span>
            <span>₹{item.total_price}</span>
          </div>
        ))}
        <div className="border-t border-zinc-200 mt-2 pt-2 flex justify-between">
          <span>Subtotal</span>
          <span>₹{order.subtotal}</span>
        </div>
        <div className="flex justify-between text-black/60">
          <span>Delivery</span>
          <span>{order.delivery_charge === 0 ? 'Free' : `₹${order.delivery_charge}`}</span>
        </div>
        {discount > 0 && (
          <div className="flex justify-between text-green-600">
            <span>Discount</span>
            <span>−₹{discount}</span>
          </div>
        )}
        <div className="flex justify-between text-black/60">
          <span>Tax</span>
          <span>₹{order.tax_amount}</span>
        </div>
        <div className="flex justify-between font-bold mt-2 pt-2 border-t border-zinc-200">
          <span>Total</span>
          <span>₹{order.total}</span>
        </div>
      </div>

      <div className="text-sm text-black/70 space-y-1">
        <div>
          <span className="font-medium text-black">Delivering to:</span> {order.customer_name}, {order.customer_phone}
        </div>
        <div>{order.delivery_address}</div>
      </div>

      <div className="flex justify-center">
        <InvoiceDownloadButton orderId={id} />
      </div>

      <ActionButton onAction={goToMenu} idleLabel="Order More" loadingLabel="Redirecting..." successTitle="Heading to menu" />
    </div>
  );
}