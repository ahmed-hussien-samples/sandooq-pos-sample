import { useEffect, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useI18n } from '@/lib/i18n';
import { formatDateTime, formatMoney } from '@/lib/format';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Table, TBody, TD, TH, THead, TR } from '@/components/ui/table';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { PageHeader } from '@/components/layout/page-header';
import { useToast } from '@/components/ui/toast';
import type { Sale, SaleItem } from '@/lib/types';

export default function Sales() {
  const { t, lang } = useI18n();
  const { user } = useAuth();
  const { push } = useToast();
  const canRefund = user?.role !== 'cashier';
  const [rows, setRows] = useState<Sale[]>([]);
  const [detail, setDetail] = useState<{ sale: Sale; items: SaleItem[] } | null>(null);

  const load = () => api.get<Sale[]>('/sales?limit=60').then(setRows);
  useEffect(() => { load(); }, []);

  async function refund(id: number) {
    if (!window.confirm(t('sales.refundConfirm'))) return;
    try { await api.post(`/sales/${id}/refund`); push(t('common.saved')); setDetail(null); load(); }
    catch (e) { push((e as Error).message, 'error'); }
  }

  return (
    <div>
      <PageHeader title={t('sales.title')} subtitle={t('sales.subtitle')} />
      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <Table>
            <THead><TR><TH>{t('sales.receipt')}</TH><TH>{t('common.date')}</TH><TH>{t('sales.customer')}</TH><TH>{t('sales.method')}</TH><TH>{t('common.cashier')}</TH><TH className="text-end">{t('common.total')}</TH><TH>{t('common.status')}</TH></TR></THead>
            <TBody>
              {rows.map((s) => (
                <TR key={s.id} className="cursor-pointer" onClick={() => api.get<{ sale: Sale; items: SaleItem[] }>(`/sales/${s.id}`).then(setDetail)}>
                  <TD className="font-medium">{s.receipt_no}</TD>
                  <TD className="text-muted-foreground">{formatDateTime(s.created_at, lang)}</TD>
                  <TD>{s.customer_name || t('sales.walkIn')}</TD>
                  <TD>{t(`sell.${s.payment_method}` as 'sell.cash')}</TD>
                  <TD className="text-muted-foreground">{s.cashier}</TD>
                  <TD className="text-end tabular">{formatMoney(s.total, lang)}</TD>
                  <TD><Badge variant={s.status === 'refunded' ? 'slate' : 'green'}>{s.status === 'refunded' ? t('sales.refunded') : t('sales.completed')}</Badge></TD>
                </TR>
              ))}
            </TBody>
          </Table>
        </div>
      </Card>

      <Dialog open={!!detail} onOpenChange={(o) => !o && setDetail(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>{t('sales.detail')} · {detail?.sale.receipt_no}</DialogTitle></DialogHeader>
          {detail && (
            <div className="space-y-3 text-sm">
              <ul className="divide-y divide-border rounded-md border border-border">
                {detail.items.map((i) => (
                  <li key={i.id} className="flex justify-between gap-3 px-3 py-2"><span className="min-w-0 truncate">{i.name} <span className="text-muted-foreground">× {i.qty}</span></span><span className="tabular">{formatMoney(i.line_total, lang)}</span></li>
                ))}
              </ul>
              <dl className="space-y-1 text-xs text-muted-foreground">
                <div className="flex justify-between"><dt>{t('sell.subtotal')}</dt><dd className="tabular">{formatMoney(detail.sale.subtotal, lang)}</dd></div>
                {detail.sale.discount > 0 && <div className="flex justify-between"><dt>{t('sell.discount')}</dt><dd className="tabular">-{formatMoney(detail.sale.discount, lang)}</dd></div>}
                <div className="flex justify-between"><dt>{t('sell.tax')}</dt><dd className="tabular">{formatMoney(detail.sale.tax, lang)}</dd></div>
                <div className="flex justify-between text-sm font-semibold text-foreground"><dt>{t('sell.total')}</dt><dd className="tabular">{formatMoney(detail.sale.total, lang)}</dd></div>
              </dl>
              {canRefund && detail.sale.status === 'completed' && <Button variant="outline" size="sm" onClick={() => refund(detail.sale.id)}><RotateCcw className="h-3.5 w-3.5" />{t('sales.refund')}</Button>}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
