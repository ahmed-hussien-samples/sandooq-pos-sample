import { useEffect, useState } from 'react';
import { Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useI18n } from '@/lib/i18n';
import { formatMoney } from '@/lib/format';
import { pname } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Card } from '@/components/ui/card';
import { Table, TBody, TD, TH, THead, TR } from '@/components/ui/table';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { PageHeader } from '@/components/layout/page-header';
import { useToast } from '@/components/ui/toast';
import type { Category, Product } from '@/lib/types';

const blank = { sku: '', barcode: '', name: '', name_ar: '', category_id: 0, unit: 'piece', cost: '', price: '', stock: '', reorder_level: '' };

export default function Products() {
  const { t, lang } = useI18n();
  const { user } = useAuth();
  const { push } = useToast();
  const canEdit = user?.role !== 'cashier';
  const [rows, setRows] = useState<Product[]>([]);
  const [cats, setCats] = useState<Category[]>([]);
  const [q, setQ] = useState('');
  const [low, setLow] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(blank);

  const load = () => api.get<Product[]>(`/products?q=${encodeURIComponent(q)}${low ? '&low=1' : ''}`).then(setRows);
  useEffect(() => { load(); }, [q, low]);
  useEffect(() => { api.get<Category[]>('/categories').then(setCats); }, []);

  function openNew() { setEditing(null); setForm(blank); setOpen(true); }
  function openEdit(p: Product) {
    setEditing(p);
    setForm({ sku: p.sku, barcode: p.barcode || '', name: p.name, name_ar: p.name_ar, category_id: p.category_id || 0, unit: p.unit, cost: String(p.cost), price: String(p.price), stock: String(p.stock), reorder_level: String(p.reorder_level) });
    setOpen(true);
  }
  async function save(e: React.FormEvent) {
    e.preventDefault();
    const body = { sku: form.sku, barcode: form.barcode || null, name: form.name, name_ar: form.name_ar, category_id: form.category_id || null, unit: form.unit, cost: Number(form.cost) || 0, price: Number(form.price) || 0, reorder_level: Number(form.reorder_level) || 0, ...(editing ? {} : { stock: Number(form.stock) || 0 }) };
    try {
      if (editing) await api.patch(`/products/${editing.id}`, body); else await api.post('/products', body);
      push(t('common.saved')); setOpen(false); load();
    } catch (err) { push((err as Error).message, 'error'); }
  }
  async function remove(p: Product) {
    if (!window.confirm(t('prod.deleteConfirm'))) return;
    await api.del(`/products/${p.id}`); load();
  }
  const set = (k: keyof typeof blank, v: string) => setForm((f) => ({ ...f, [k]: k === 'category_id' ? Number(v) : v }));

  return (
    <div>
      <PageHeader title={t('prod.title')} subtitle={t('prod.subtitle')} actions={canEdit && <Button size="sm" onClick={openNew}><Plus className="h-4 w-4" />{t('prod.new')}</Button>} />
      <div className="mb-4 flex flex-col gap-2 sm:flex-row">
        <div className="relative flex-1"><Search className="pointer-events-none absolute start-3 top-2.5 h-4 w-4 text-muted-foreground" /><Input className="ps-9" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('sell.search')} /></div>
        <label className="flex items-center gap-2 text-xs text-muted-foreground"><input type="checkbox" checked={low} onChange={(e) => setLow(e.target.checked)} />{t('prod.lowOnly')}</label>
      </div>
      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <Table>
            <THead><TR><TH>{t('common.name')}</TH><TH>{t('prod.sku')}</TH><TH>{t('prod.category')}</TH><TH className="text-end">{t('common.cost')}</TH><TH className="text-end">{t('common.price')}</TH><TH className="text-end">{t('prod.margin')}</TH><TH className="text-end">{t('common.stock')}</TH>{canEdit && <TH />}</TR></THead>
            <TBody>
              {rows.map((p) => {
                const margin = p.price ? Math.round(((p.price - p.cost) / p.price) * 100) : 0;
                return (
                  <TR key={p.id}>
                    <TD className="font-medium">{pname(p, lang)}</TD>
                    <TD className="font-mono text-xs text-muted-foreground">{p.sku}</TD>
                    <TD className="text-muted-foreground">{lang === 'ar' ? p.category_ar : p.category}</TD>
                    <TD className="text-end tabular">{formatMoney(p.cost, lang)}</TD>
                    <TD className="text-end tabular">{formatMoney(p.price, lang)}</TD>
                    <TD className="text-end tabular text-muted-foreground">{margin}%</TD>
                    <TD className="text-end"><Badge variant={p.stock <= 0 ? 'red' : p.stock <= p.reorder_level ? 'amber' : 'green'}>{p.stock}</Badge></TD>
                    {canEdit && <TD className="text-end"><Button variant="ghost" size="icon" onClick={() => openEdit(p)} aria-label={t('common.edit')}><Pencil className="h-3.5 w-3.5" /></Button><Button variant="ghost" size="icon" onClick={() => remove(p)} aria-label={t('common.delete')}><Trash2 className="h-3.5 w-3.5" /></Button></TD>}
                  </TR>
                );
              })}
              {rows.length === 0 && <TR><TD colSpan={8} className="py-10 text-center text-xs text-muted-foreground">{t('common.noResults')}</TD></TR>}
            </TBody>
          </Table>
        </div>
      </Card>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle>{editing ? t('prod.edit') : t('prod.new')}</DialogTitle></DialogHeader>
          <form onSubmit={save} className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5"><Label>{t('prod.nameEn')}</Label><Input required value={form.name} onChange={(e) => set('name', e.target.value)} /></div>
            <div className="space-y-1.5"><Label>{t('prod.nameAr')}</Label><Input required dir="rtl" value={form.name_ar} onChange={(e) => set('name_ar', e.target.value)} /></div>
            <div className="space-y-1.5"><Label>{t('prod.sku')}</Label><Input required value={form.sku} onChange={(e) => set('sku', e.target.value)} /></div>
            <div className="space-y-1.5"><Label>{t('prod.barcode')}</Label><Input value={form.barcode} onChange={(e) => set('barcode', e.target.value)} /></div>
            <div className="space-y-1.5"><Label>{t('prod.category')}</Label>
              <Select value={form.category_id} onChange={(e) => set('category_id', e.target.value)}><option value={0}>—</option>{cats.map((c) => <option key={c.id} value={c.id}>{pname(c, lang)}</option>)}</Select></div>
            <div className="space-y-1.5"><Label>{t('prod.unit')}</Label><Input value={form.unit} onChange={(e) => set('unit', e.target.value)} /></div>
            <div className="space-y-1.5"><Label>{t('common.cost')}</Label><Input type="number" min="0" step="0.01" value={form.cost} onChange={(e) => set('cost', e.target.value)} /></div>
            <div className="space-y-1.5"><Label>{t('common.price')}</Label><Input type="number" min="0" step="0.01" required value={form.price} onChange={(e) => set('price', e.target.value)} /></div>
            {!editing && <div className="space-y-1.5"><Label>{t('prod.openingStock')}</Label><Input type="number" min="0" value={form.stock} onChange={(e) => set('stock', e.target.value)} /></div>}
            <div className="space-y-1.5"><Label>{t('prod.reorder')}</Label><Input type="number" min="0" value={form.reorder_level} onChange={(e) => set('reorder_level', e.target.value)} /></div>
            <DialogFooter className="sm:col-span-2"><Button type="button" variant="outline" onClick={() => setOpen(false)}>{t('common.cancel')}</Button><Button type="submit">{t('common.save')}</Button></DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
