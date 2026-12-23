import { Order, OrderWithItems } from '@/app/api/types';
import { apiFetch } from '@/context/AuthContext';
import { orderScopedFetch } from '@/lib/orderFetch';
import { useMutation, useQuery } from '@tanstack/react-query';

const API_URL = '/api/orders';

const orderKeys = {
  all: ['orders'] as const,
  detail: (id: string) => [...orderKeys.all, 'detail', id] as const,
};

interface CreateOrderPayload {
  customer_name: string;
  customer_phone: string;
  items: Array<{ product_id: string; quantity: number }>;
  delivery_address: string;
  delivery_pincode: string;
  payment_method?: 'online' | 'cod';
  coupon_code?: string;
  idempotency_key: string;
  need_invoice?: boolean;
  gst_number?: string;
}

interface CreateOrderResponse {
  data: Order;
  orderToken: string;
}

export function useCreateOrder() {
  return useMutation({
    mutationFn: async (body: CreateOrderPayload) => {
      const res = await apiFetch(API_URL, { method: 'POST', body: JSON.stringify(body) });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || 'Failed to create order');
      return json as CreateOrderResponse;
    },
    onSuccess: ({ data, orderToken }) => {
      sessionStorage.setItem(`order_token_${data.id}`, orderToken);
    },
  });
}

export function useOrder(id: string) {
  return useQuery({
    queryKey: orderKeys.detail(id),
    queryFn: async () => {
      const res = await orderScopedFetch(id, `${API_URL}/${id}`);
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || 'Failed to fetch order');
      return json.data as OrderWithItems;
    },
    enabled: !!id,
    refetchInterval: (query) =>
      ['delivered', 'cancelled'].includes(query.state.data?.status ?? '') ? false : 20_000,
  });
}