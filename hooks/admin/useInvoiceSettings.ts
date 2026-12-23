import { adminFetch } from '@/lib/adminApi';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

export interface InvoiceSettings {
  id: number;
  business_name: string;
  business_address: string;
  gstin: string | null;
  pan: string | null;
  fssai_license: string | null;
  support_email: string | null;
  support_phone: string | null;
  bank_account_name: string | null;
  bank_account_number: string | null;
  bank_ifsc: string | null;
  bank_name: string | null;
  invoice_prefix: string;
  next_invoice_seq: number;
  logo_url: string | null;
}

export function useInvoiceSettings() {
  return useQuery({
    queryKey: ['admin', 'invoice-settings'],
    queryFn: () => adminFetch<{ data: InvoiceSettings }>('/api/admin/invoice-settings').then((r) => r.data),
  });
}

export function useUpdateInvoiceSettings() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (updates: Partial<InvoiceSettings>) =>
      adminFetch<{ data: InvoiceSettings }>('/api/admin/invoice-settings', {
        method: 'PUT',
        body: JSON.stringify(updates),
      }).then((r) => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin', 'invoice-settings'] }),
  });
}