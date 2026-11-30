export interface Product {
  id: number; sku: string; barcode: string | null; name: string; name_ar: string;
  category_id: number | null; category?: string; category_ar?: string;
  unit: string; cost: number; price: number; stock: number; reorder_level: number;
}
export interface Category { id: number; name: string; name_ar: string; products: number }
export interface Sale {
  id: number; receipt_no: string; customer_name: string | null; subtotal: number; discount: number; tax: number;
  total: number; paid: number; change_due: number; payment_method: 'cash' | 'card' | 'wallet';
  status: 'completed' | 'refunded'; created_at: string; cashier?: string; items?: number;
}
export interface SaleItem { id: number; name: string; qty: number; unit_price: number; line_total: number }
export interface Supplier { id: number; name: string; contact: string | null; phone: string | null; email: string | null; purchases: number; spend: number }
export interface Purchase { id: number; supplier: string | null; invoice_no: string | null; total: number; created_at: string; lines: number }
export interface Movement { id: number; kind: 'in' | 'out' | 'sale' | 'adjust' | 'return'; qty: number; note: string | null; name: string; name_ar: string; user: string | null; created_at: string }
