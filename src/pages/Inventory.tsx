import { useEffect, useState } from 'react';
import { AlertTriangle, SlidersHorizontal } from 'lucide-react';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useI18n } from '@/lib/i18n';
import { formatDateTime } from '@/lib/format';
import { pname } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TBody, TD, TH, THead, TR } from '@/components/ui/table';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { PageHeader } from '@/components/layout/page-header';
import { useToast } from '@/components/ui/toast';
import type { Movement, Product } from '@/lib/types';

export default function Inventory() {
  const { t, lang } = useI18n();
  const { user } = useAuth();
  const { push } = useToast();
  const canEdit = user?.role !== 'cashier';
  const [products, setProducts] = useState<Product[]>([]);
  const [moves, setMoves] = useState<Movement[]>([]);
  const [target, setTarget] = useState<Product | null>(null);
  const [kind, setKind] = useState<'in' | 'out' | 'adjust'>('in');
  const [qty, setQty] = useState('');
  const [note, setNote] = useState('');

  const load = () => { api.get<Product[]>('/products').then(setProducts); api.get<Movement[]>('/stock/movements?limit=14').then(setMoves); };
  useEffect(load, []);

  const alerts = products.filter((p) => p.stock <= p.reorder_level).sort((a, b) => a.stock - b.stock);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!target) return;
    try {
      await api.post('/stock', { product_id: target.id, kind, qty: Number(qty), note: note || undefined });
      push(t('common.saved')); setTarget(null); setQty(''); setNote(''); load();
    } catch (err) { push((err as Error).message, 'error'); }
  }

  return (
    <div>
      <PageHeader title={t('inv.title')} subtitle={t('inv.subtitle')} />
      {alerts.length > 0 && (
        <Card className="mb-4 border-amber-300/60 bg-amber-50/60 dark:border-amber-900/50 dark:bg-amber-950/20">
          <CardHeader className="flex-row items-center gap-2"><AlertTriangle className="h-4 w-4 text-amber-700 dark:text-amber-300" /><CardTitle>{t('inv.alerts')} · {alerts.length}</CardTitle></CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            {alerts.map((p) => (
              <span key={p.id} className="rounded-md border border-amber-300/70 bg-card px-2.5 py-1 text-xs dark:border-amber-900/50">
                {pname(p, lang)} <span className={p.stock <= 0 ? 'font-semibold text-destructive' : 'font-semibold'}>{p.stock}</span>
                <span className="text-muted-foreground"> · {t('inv.reorderAt', { n: p.reorder_level })}</span>
              </span>
            ))}
          </CardContent>
        </Card>
      )}
      <div className="grid gap-4 xl:grid-cols-3">
        <Card className="overflow-hidden xl:col-span-2">
          <div className="overflow-x-auto">
            <Table>
              <THead><TR><TH>{t('inv.product')}</TH><TH>{t('prod.category')}</TH><TH className="text-end">{t('common.stock')}</TH><TH>{t('common.status')}</TH>{canEdit && <TH />}</TR></THead>
              <TBody>
                {products.map((p) => (
                  <TR key={p.id}>
                    <TD className="font-medium">{pname(p, lang)}</TD>
                    <TD className="text-muted-foreground">{lang === 'ar' ? p.category_ar : p.category}</TD>
                    <TD className="text-end tabular">{p.stock} <span className="text-[11px] text-muted-foreground">{p.unit}</span></TD>
                    <TD><Badge variant={p.stock <= 0 ? 'red' : p.stock <= p.reorder_level ? 'amber' : 'green'}>{p.stock <= 0 ? t('inv.outBadge') : p.stock <= p.reorder_level ? t('inv.low') : t('inv.ok')}</Badge></TD>
                    {canEdit && <TD className="text-end"><Button variant="ghost" size="sm" onClick={() => { setTarget(p); setKind('in'); }}><SlidersHorizontal className="h-3.5 w-3.5" />{t('inv.adjust')}</Button></TD>}
                  </TR>
                ))}
              </TBody>
            </Table>
          </div>
        </Card>
        <Card>
          <CardHeader><CardTitle>{t('inv.movements')}</CardTitle></CardHeader>
          <CardContent className="p-0">
            <ul className="divide-y divide-border">
              {moves.map((m) => (
                <li key={m.id} className="flex items-center gap-3 px-4 py-2.5">
                  <div className="min-w-0 flex-1"><p className="truncate text-xs font-medium">{lang === 'ar' ? m.name_ar : m.name}</p><p className="truncate text-[11px] text-muted-foreground">{t(`inv.kind.${m.kind}` as 'inv.kind.in')} · {formatDateTime(m.created_at, lang)}</p></div>
                  <span className={`text-sm font-semibold tabular ${m.qty < 0 ? 'text-destructive' : 'text-emerald-700 dark:text-emerald-300'}`}>{m.qty > 0 ? '+' : ''}{m.qty}</span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      </div>

      <Dialog open={!!target} onOpenChange={(o) => !o && setTarget(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>{t('inv.adjust')}{target ? ` · ${pname(target, lang)}` : ''}</DialogTitle></DialogHeader>
          <form onSubmit={submit} className="space-y-3">
            <div className="space-y-1.5"><Label>{t('common.status')}</Label>
              <Select value={kind} onChange={(e) => setKind(e.target.value as 'in')}><option value="in">{t('inv.in')}</option><option value="out">{t('inv.out')}</option><option value="adjust">{t('inv.adjustKind')}</option></Select></div>
            <div className="space-y-1.5"><Label>{t('common.qty')}</Label><Input type="number" required step="any" value={qty} onChange={(e) => setQty(e.target.value)} /></div>
            <div className="space-y-1.5"><Label>{t('inv.note')}</Label><Input value={note} onChange={(e) => setNote(e.target.value)} /></div>
            <DialogFooter><Button type="button" variant="outline" onClick={() => setTarget(null)}>{t('common.cancel')}</Button><Button type="submit">{t('common.save')}</Button></DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
