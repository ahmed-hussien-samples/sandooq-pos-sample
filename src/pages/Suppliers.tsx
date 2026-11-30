import { useEffect, useState } from 'react';
import { PackagePlus, Plus, Trash2 } from 'lucide-react';
import { api } from '@/lib/api';
import { useI18n } from '@/lib/i18n';
import { formatDate, formatMoney } from '@/lib/format';
import { pname } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TBody, TD, TH, THead, TR } from '@/components/ui/table';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { PageHeader } from '@/components/layout/page-header';
import { useToast } from '@/components/ui/toast';
import type { Product, Purchase, Supplier } from '@/lib/types';

interface Line { product_id: number; qty: string; unit_cost: string }

export default function Suppliers() {
  const { t, lang } = useI18n();
  const { push } = useToast();
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [purchases, setPurchases] = useState<Purchase[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [supOpen, setSupOpen] = useState(false);
  const [supForm, setSupForm] = useState({ name: '', contact: '', phone: '', email: '' });
  const [poOpen, setPoOpen] = useState(false);
  const [poSupplier, setPoSupplier] = useState(0);
  const [poInvoice, setPoInvoice] = useState('');
  const [lines, setLines] = useState<Line[]>([{ product_id: 0, qty: '', unit_cost: '' }]);

  const load = () => { api.get<Supplier[]>('/suppliers').then(setSuppliers); api.get<Purchase[]>('/purchases').then(setPurchases); };
  useEffect(() => { load(); api.get<Product[]>('/products').then(setProducts); }, []);

  async function saveSupplier(e: React.FormEvent) {
    e.preventDefault();
    try { await api.post('/suppliers', supForm); push(t('common.saved')); setSupOpen(false); setSupForm({ name: '', contact: '', phone: '', email: '' }); load(); }
    catch (err) { push((err as Error).message, 'error'); }
  }
  function setLine(i: number, patch: Partial<Line>) {
    setLines((ls) => ls.map((l, idx) => {
      if (idx !== i) return l;
      const next = { ...l, ...patch };
      if (patch.product_id) { const p = products.find((x) => x.id === patch.product_id); if (p && !l.unit_cost) next.unit_cost = String(p.cost); }
      return next;
    }));
  }
  async function receive(e: React.FormEvent) {
    e.preventDefault();
    const items = lines.filter((l) => l.product_id && Number(l.qty) > 0).map((l) => ({ product_id: l.product_id, qty: Number(l.qty), unit_cost: Number(l.unit_cost) || 0 }));
    try {
      await api.post('/purchases', { supplier_id: poSupplier || null, invoice_no: poInvoice || undefined, items });
      push(t('common.saved')); setPoOpen(false); setLines([{ product_id: 0, qty: '', unit_cost: '' }]); setPoInvoice(''); load();
      api.get<Product[]>('/products').then(setProducts);
    } catch (err) { push((err as Error).message, 'error'); }
  }

  return (
    <div>
      <PageHeader title={t('sup.title')} subtitle={t('sup.subtitle')} actions={<>
        <Button size="sm" variant="outline" onClick={() => setSupOpen(true)}><Plus className="h-4 w-4" />{t('sup.new')}</Button>
        <Button size="sm" onClick={() => setPoOpen(true)}><PackagePlus className="h-4 w-4" />{t('sup.newPurchase')}</Button></>} />
      <div className="grid gap-4 xl:grid-cols-2">
        <Card className="overflow-hidden">
          <div className="overflow-x-auto"><Table>
            <THead><TR><TH>{t('common.name')}</TH><TH>{t('sup.contact')}</TH><TH className="text-end">{t('sup.purchases')}</TH><TH className="text-end">{t('sup.spend')}</TH></TR></THead>
            <TBody>{suppliers.map((s) => (
              <TR key={s.id}><TD className="font-medium">{s.name}<span className="block text-[11px] font-normal text-muted-foreground">{s.email}</span></TD><TD className="text-muted-foreground">{s.contact}<span className="block text-[11px]" dir="ltr">{s.phone}</span></TD><TD className="text-end tabular">{s.purchases}</TD><TD className="text-end tabular">{formatMoney(s.spend, lang)}</TD></TR>
            ))}</TBody>
          </Table></div>
        </Card>
        <Card>
          <CardHeader><CardTitle>{t('sup.history')}</CardTitle></CardHeader>
          <CardContent className="p-0"><ul className="divide-y divide-border">
            {purchases.map((p) => (
              <li key={p.id} className="flex items-center gap-3 px-4 py-3">
                <div className="min-w-0 flex-1"><p className="truncate text-sm font-medium">{p.invoice_no || `#${p.id}`} <span className="font-normal text-muted-foreground">· {p.supplier || '—'}</span></p><p className="text-[11px] text-muted-foreground">{formatDate(p.created_at, lang)} · {t('sup.lines', { n: p.lines })}</p></div>
                <span className="text-sm font-semibold tabular">{formatMoney(p.total, lang)}</span>
              </li>
            ))}
          </ul></CardContent>
        </Card>
      </div>

      <Dialog open={supOpen} onOpenChange={setSupOpen}>
        <DialogContent><DialogHeader><DialogTitle>{t('sup.new')}</DialogTitle></DialogHeader>
          <form onSubmit={saveSupplier} className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5 sm:col-span-2"><Label>{t('common.name')}</Label><Input required value={supForm.name} onChange={(e) => setSupForm({ ...supForm, name: e.target.value })} /></div>
            <div className="space-y-1.5"><Label>{t('sup.contact')}</Label><Input value={supForm.contact} onChange={(e) => setSupForm({ ...supForm, contact: e.target.value })} /></div>
            <div className="space-y-1.5"><Label>{t('common.phone')}</Label><Input dir="ltr" value={supForm.phone} onChange={(e) => setSupForm({ ...supForm, phone: e.target.value })} /></div>
            <div className="space-y-1.5 sm:col-span-2"><Label>{t('common.email')}</Label><Input dir="ltr" value={supForm.email} onChange={(e) => setSupForm({ ...supForm, email: e.target.value })} /></div>
            <DialogFooter className="sm:col-span-2"><Button type="button" variant="outline" onClick={() => setSupOpen(false)}>{t('common.cancel')}</Button><Button type="submit">{t('common.save')}</Button></DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={poOpen} onOpenChange={setPoOpen}>
        <DialogContent className="max-h-[90vh] max-w-xl overflow-y-auto"><DialogHeader><DialogTitle>{t('sup.newPurchase')}</DialogTitle></DialogHeader>
          <form onSubmit={receive} className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5"><Label>{t('sup.supplier')}</Label><Select value={poSupplier} onChange={(e) => setPoSupplier(Number(e.target.value))}><option value={0}>—</option>{suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Select></div>
              <div className="space-y-1.5"><Label>{t('sup.invoice')}</Label><Input value={poInvoice} onChange={(e) => setPoInvoice(e.target.value)} /></div>
            </div>
            {lines.map((l, i) => (
              <div key={i} className="grid grid-cols-[1fr_72px_88px_32px] items-end gap-2">
                <div className="space-y-1.5"><Label className="text-[11px]">{t('inv.product')}</Label><Select value={l.product_id} onChange={(e) => setLine(i, { product_id: Number(e.target.value) })}><option value={0}>—</option>{products.map((p) => <option key={p.id} value={p.id}>{pname(p, lang)}</option>)}</Select></div>
                <div className="space-y-1.5"><Label className="text-[11px]">{t('common.qty')}</Label><Input type="number" min="0" value={l.qty} onChange={(e) => setLine(i, { qty: e.target.value })} /></div>
                <div className="space-y-1.5"><Label className="text-[11px]">{t('sup.unitCost')}</Label><Input type="number" min="0" step="0.01" value={l.unit_cost} onChange={(e) => setLine(i, { unit_cost: e.target.value })} /></div>
                <Button type="button" variant="ghost" size="icon" disabled={lines.length === 1} onClick={() => setLines((ls) => ls.filter((_, idx) => idx !== i))} aria-label={t('common.delete')}><Trash2 className="h-3.5 w-3.5" /></Button>
              </div>
            ))}
            <Button type="button" variant="outline" size="sm" onClick={() => setLines((ls) => [...ls, { product_id: 0, qty: '', unit_cost: '' }])}><Plus className="h-3.5 w-3.5" />{t('sup.addLine')}</Button>
            <DialogFooter><Button type="button" variant="outline" onClick={() => setPoOpen(false)}>{t('common.cancel')}</Button><Button type="submit">{t('sup.receive')}</Button></DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
