import { useEffect, useMemo, useState } from 'react';
import { Check, Minus, Plus, Search, ShoppingBasket, Trash2 } from 'lucide-react';
import { api } from '@/lib/api';
import { useI18n } from '@/lib/i18n';
import { formatMoney } from '@/lib/format';
import { cn, pname } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useToast } from '@/components/ui/toast';
import type { Category, Product } from '@/lib/types';

type Method = 'cash' | 'card' | 'wallet';
interface CartLine { product: Product; qty: number }

export default function Sell() {
  const { t, lang } = useI18n();
  const { push } = useToast();
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [settings, setSettings] = useState<Record<string, string>>({});
  const [q, setQ] = useState('');
  const [cat, setCat] = useState(0);
  const [cart, setCart] = useState<CartLine[]>([]);
  const [discount, setDiscount] = useState('');
  const [method, setMethod] = useState<Method>('cash');
  const [received, setReceived] = useState('');
  const [customer, setCustomer] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<{ receipt_no: string; total: number; change_due: number } | null>(null);
  const [cartOpen, setCartOpen] = useState(false);

  const load = () => api.get<Product[]>('/products').then(setProducts);
  useEffect(() => {
    load();
    api.get<Category[]>('/categories').then(setCategories);
    api.get<Record<string, string>>('/settings').then(setSettings);
  }, []);

  const shown = useMemo(() => products.filter((p) => {
    const hay = `${p.name} ${p.name_ar} ${p.sku} ${p.barcode || ''}`.toLowerCase();
    return (!q || hay.includes(q.toLowerCase())) && (!cat || p.category_id === cat);
  }), [products, q, cat]);

  const taxRate = Number(settings.tax_rate || 0);
  const subtotal = cart.reduce((s, l) => s + l.product.price * l.qty, 0);
  const disc = Math.min(Number(discount) || 0, subtotal);
  const tax = Math.round(((subtotal - disc) * taxRate)) / 100;
  const total = Math.round((subtotal - disc + tax) * 100) / 100;
  const paid = method === 'cash' && received ? Number(received) : total;
  const change = Math.max(0, Math.round((paid - total) * 100) / 100);
  const count = cart.reduce((s, l) => s + l.qty, 0);

  function add(p: Product) {
    if (p.stock <= 0) return;
    setCart((c) => {
      const i = c.findIndex((l) => l.product.id === p.id);
      if (i === -1) return [...c, { product: p, qty: 1 }];
      const next = [...c];
      next[i] = { ...next[i], qty: Math.min(p.stock, next[i].qty + 1) };
      return next;
    });
  }
  function bump(id: number, delta: number) {
    setCart((c) => c.flatMap((l) => {
      if (l.product.id !== id) return [l];
      const qty = Math.min(l.product.stock, l.qty + delta);
      return qty <= 0 ? [] : [{ ...l, qty }];
    }));
  }

  async function charge() {
    if (!cart.length) return;
    setBusy(true);
    try {
      const res = await api.post<{ receipt_no: string; total: number; change_due: number }>('/sales', {
        items: cart.map((l) => ({ product_id: l.product.id, qty: l.qty })),
        discount: disc, payment_method: method, paid, customer_name: customer || null,
      });
      setDone(res); setCart([]); setDiscount(''); setReceived(''); setCustomer(''); setCartOpen(false);
      load();
    } catch (e) { push((e as Error).message, 'error'); }
    finally { setBusy(false); }
  }

  const cartPanel = (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between border-b border-border px-4 py-3">
        <h2 className="text-sm font-semibold">{t('sell.cart')}</h2>
        {cart.length > 0 && <button onClick={() => setCart([])} className="text-xs text-muted-foreground hover:text-foreground">{t('sell.clear')}</button>}
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto">
        {cart.length === 0 ? (
          <div className="flex flex-col items-center gap-2 px-6 py-14 text-center text-xs text-muted-foreground"><ShoppingBasket className="h-6 w-6" />{t('sell.empty')}</div>
        ) : (
          <ul className="divide-y divide-border">
            {cart.map((l) => (
              <li key={l.product.id} className="flex items-center gap-3 px-4 py-2.5">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm">{pname(l.product, lang)}</p>
                  <p className="text-[11px] tabular text-muted-foreground">{formatMoney(l.product.price, lang)}</p>
                </div>
                <div className="flex items-center gap-1">
                  <Button variant="outline" size="icon" className="h-7 w-7" onClick={() => bump(l.product.id, -1)} aria-label="-"><Minus className="h-3 w-3" /></Button>
                  <span className="w-6 text-center text-sm tabular">{l.qty}</span>
                  <Button variant="outline" size="icon" className="h-7 w-7" onClick={() => bump(l.product.id, 1)} aria-label="+"><Plus className="h-3 w-3" /></Button>
                </div>
                <span className="w-16 text-end text-sm font-medium tabular">{formatMoney(l.product.price * l.qty, lang)}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
      <div className="space-y-3 border-t border-border p-4">
        <div className="grid grid-cols-2 gap-2">
          <div className="space-y-1"><Label className="text-[11px]">{t('sell.discount')}</Label><Input type="number" min="0" value={discount} onChange={(e) => setDiscount(e.target.value)} className="h-8" /></div>
          <div className="space-y-1"><Label className="text-[11px]">{t('sell.customer')}</Label><Input value={customer} onChange={(e) => setCustomer(e.target.value)} className="h-8" /></div>
        </div>
        <div className="grid grid-cols-3 gap-1.5">
          {(['cash', 'card', 'wallet'] as Method[]).map((m) => (
            <button key={m} onClick={() => setMethod(m)} className={cn('rounded-md border px-2 py-1.5 text-xs font-medium', method === m ? 'border-primary bg-primary-soft text-accent-foreground' : 'border-border text-muted-foreground hover:bg-muted')}>{t(`sell.${m}` as 'sell.cash')}</button>
          ))}
        </div>
        {method === 'cash' && (
          <div className="space-y-1"><Label className="text-[11px]">{t('sell.received')}</Label><Input type="number" min="0" placeholder={String(total)} value={received} onChange={(e) => setReceived(e.target.value)} className="h-8" /></div>
        )}
        <dl className="space-y-1 text-xs">
          <div className="flex justify-between text-muted-foreground"><dt>{t('sell.subtotal')}</dt><dd className="tabular">{formatMoney(subtotal, lang)}</dd></div>
          {disc > 0 && <div className="flex justify-between text-muted-foreground"><dt>{t('sell.discount')}</dt><dd className="tabular">-{formatMoney(disc, lang)}</dd></div>}
          <div className="flex justify-between text-muted-foreground"><dt>{t('sell.tax')} ({taxRate}%)</dt><dd className="tabular">{formatMoney(tax, lang)}</dd></div>
          <div className="flex justify-between text-base font-semibold"><dt>{t('sell.total')}</dt><dd className="tabular">{formatMoney(total, lang)}</dd></div>
          {method === 'cash' && change > 0 && <div className="flex justify-between text-emerald-700 dark:text-emerald-300"><dt>{t('sell.change')}</dt><dd className="tabular">{formatMoney(change, lang)}</dd></div>}
        </dl>
        <Button className="w-full" size="lg" disabled={!cart.length || busy || paid < total} onClick={charge}>{t('sell.charge')} · {formatMoney(total, lang)}</Button>
      </div>
    </div>
  );

  return (
    <div className="lg:grid lg:grid-cols-[1fr_380px] lg:gap-5">
      <div className="min-w-0">
        <div className="relative">
          <Search className="pointer-events-none absolute start-3 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('sell.search')} className="ps-9" aria-label={t('common.search')} />
        </div>
        <div className="-mx-4 mt-3 flex gap-1.5 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0">
          {[{ id: 0, name: t('sell.allCategories'), name_ar: t('sell.allCategories') }, ...categories].map((c) => (
            <button key={c.id} onClick={() => setCat(c.id)} className={cn('shrink-0 rounded-full border px-3 py-1 text-xs font-medium', cat === c.id ? 'border-primary bg-primary text-primary-foreground' : 'border-border text-muted-foreground hover:bg-muted')}>{pname(c, lang)}</button>
          ))}
        </div>
        <div className="mt-4 grid grid-cols-2 gap-2.5 pb-24 sm:grid-cols-3 lg:pb-0 xl:grid-cols-4">
          {shown.map((p) => {
            const out = p.stock <= 0;
            return (
              <button key={p.id} onClick={() => add(p)} disabled={out}
                className={cn('flex min-w-0 flex-col rounded-lg border border-border bg-card p-3 text-start transition-colors', out ? 'opacity-50' : 'hover:border-primary/60 hover:bg-primary-soft/40')}>
                <span className="line-clamp-2 min-h-[2.5rem] text-sm font-medium leading-tight">{pname(p, lang)}</span>
                <span className="mt-2 text-sm font-semibold tabular">{formatMoney(p.price, lang)}</span>
                <span className={cn('mt-0.5 text-[11px]', out ? 'text-destructive' : p.stock <= p.reorder_level ? 'text-amber-700 dark:text-amber-300' : 'text-muted-foreground')}>
                  {out ? t('sell.outOfStock') : t('sell.inStock', { n: p.stock })}
                </span>
              </button>
            );
          })}
          {shown.length === 0 && <p className="col-span-full py-10 text-center text-xs text-muted-foreground">{t('common.noResults')}</p>}
        </div>
      </div>

      <aside className="sticky top-20 hidden h-[calc(100vh-7rem)] overflow-hidden rounded-lg border border-border bg-card lg:block">{cartPanel}</aside>

      {cart.length > 0 && (
        <button onClick={() => setCartOpen(true)} className="fixed inset-x-4 bottom-16 z-30 flex items-center justify-between rounded-lg bg-primary px-4 py-3 text-sm font-medium text-primary-foreground shadow-lg lg:hidden">
          <span>{t('sell.view')} · {t('sell.cartCount', { n: count })}</span><span className="tabular">{formatMoney(total, lang)}</span>
        </button>
      )}
      <Dialog open={cartOpen} onOpenChange={setCartOpen}>
        <DialogContent className="top-auto bottom-0 flex max-h-[85vh] translate-y-0 flex-col p-0 sm:top-1/2 sm:bottom-auto sm:-translate-y-1/2">
          <DialogHeader className="sr-only"><DialogTitle>{t('sell.cart')}</DialogTitle></DialogHeader>
          {cartPanel}
        </DialogContent>
      </Dialog>

      <Dialog open={!!done} onOpenChange={(o) => !o && setDone(null)}>
        <DialogContent className="max-w-sm text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300"><Check className="h-6 w-6" /></div>
          <DialogHeader><DialogTitle className="text-center">{t('sell.done')}</DialogTitle></DialogHeader>
          {done && (
            <div className="space-y-1 text-sm">
              <p className="text-muted-foreground">{done.receipt_no}</p>
              <p className="text-2xl font-semibold tabular">{formatMoney(done.total, lang)}</p>
              {done.change_due > 0 && <p className="text-xs text-muted-foreground">{t('sell.change')}: {formatMoney(done.change_due, lang)}</p>}
            </div>
          )}
          <Button onClick={() => setDone(null)}>{t('sell.newSale')}</Button>
        </DialogContent>
      </Dialog>
    </div>
  );
}
