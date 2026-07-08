import { Icon } from '@iconify/react';
import type { CreditStatus } from '../../../../types';
import { formatDate, formatPercentNullable, formatResetLabel } from '../../utils/account-formatters';

type QuotaRowData = {
  key: string;
  label: string;
  percent: number | null;
  resetAt?: string | number | null;
};

function getPercentTone(percent: number | null) {
  if (percent == null) return { text: 'text-slate-500', track: 'bg-slate-100', bar: 'bg-slate-300' };
  if (percent >= 70) return { text: 'text-emerald-700', track: 'bg-emerald-100', bar: 'bg-emerald-500' };
  if (percent >= 30) return { text: 'text-amber-700', track: 'bg-amber-100', bar: 'bg-amber-500' };
  return { text: 'text-rose-700', track: 'bg-rose-100', bar: 'bg-rose-500' };
}

function normalizeQuotaRows(credit?: CreditStatus | null): QuotaRowData[] {
  const rows: QuotaRowData[] = [];

  if (credit?.monthlyRemainingPercent != null) {
    rows.push({ key: 'monthly', label: 'Monthly', percent: credit.monthlyRemainingPercent, resetAt: credit.resetAtMonthly });
    return rows;
  }

  if (credit?.primaryRemainingPercent != null) {
    rows.push({ key: 'primary', label: 'Primary', percent: credit.primaryRemainingPercent, resetAt: credit.resetAtPrimary });
  }

  if (credit?.secondaryRemainingPercent != null) {
    rows.push({
      key: 'secondary',
      label: credit.primaryRemainingPercent == null ? 'Weekly' : 'Secondary',
      percent: credit.secondaryRemainingPercent,
      resetAt: credit.resetAtSecondary,
    });
  }

  return rows;
}

function QuotaRow({ label, percent, resetAt }: { label: string; percent: number | null; resetAt?: string | number | null }) {
  const safe = percent == null ? 0 : Math.max(0, Math.min(100, percent));
  const tone = getPercentTone(percent);
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between text-[11px]">
        <span className="text-slate-500 font-medium">{label} remaining</span>
        <span className={`font-semibold tabular-nums ${tone.text}`}>{formatPercentNullable(percent)}</span>
      </div>
      <div className={`h-1.5 w-full rounded-full overflow-hidden ${tone.track}`}>
        <div className={`h-full rounded-full transition-all ${tone.bar}`} style={{ width: `${safe}%` }} />
      </div>
      <div className="flex items-center gap-1 text-[11px] text-slate-400">
        <Icon icon="solar:clock-circle-line-duotone" className="text-xs" />
        <span>{formatResetLabel(resetAt)}</span>
      </div>
    </div>
  );
}

function AdditionalQuotaRows({ credit }: { credit?: CreditStatus | null }) {
  if (!credit?.additionalQuotas?.length) return null;

  return (
    <div className="space-y-2 pt-1">
      {credit.additionalQuotas.map((quota, index) => {
        const primaryUsed = quota.primaryWindow?.usedPercent;
        const secondaryUsed = quota.secondaryWindow?.usedPercent;
        const percent = primaryUsed != null ? Math.max(0, 100 - primaryUsed) : secondaryUsed != null ? Math.max(0, 100 - secondaryUsed) : null;
        const resetAt = quota.primaryWindow?.resetAt ?? quota.secondaryWindow?.resetAt ?? null;
        const label = quota.displayLabel || quota.limitName || quota.quotaKey || `Additional ${index + 1}`;
        return <QuotaRow key={`${label}-${index}`} label={label} percent={percent} resetAt={resetAt} />;
      })}
    </div>
  );
}

export function CodexQuotaPanel({ credit }: { credit?: CreditStatus | null }) {
  const quotaRows = normalizeQuotaRows(credit);

  if (!credit) {
    return <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 px-3 py-3 text-xs text-slate-500">Chưa kiểm tra gói và quota.</div>;
  }

  if (credit.error) {
    return <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-3 text-xs text-rose-600">Không lấy được quota. Hãy kiểm tra lại tài khoản Codex.</div>;
  }

  return (
    <div className="grid w-full gap-3 pt-2">
      <div className="rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2.5">
        <div className="grid gap-1.5 md:grid-cols-[minmax(0,1fr)_auto] md:items-start md:justify-between">
          <div className="min-w-0">
            <span className="text-[11px] text-slate-500 font-medium">Plan</span>
            <div className="mt-1 flex min-w-0 items-center gap-2">
              <span className="font-semibold tabular-nums text-slate-700 truncate">{credit.plan || 'ChatGPT'}</span>
            </div>
            <div className="mt-1 text-[11px] text-slate-400 truncate">{credit.email || 'No email from provider'}</div>
          </div>
          <div className="text-[11px] md:text-right flex flex-col items-end gap-1">
            <span className="text-slate-400">{credit.checkedAt ? `Checked ${formatDate(credit.checkedAt)}` : '—'}</span>
            {credit.resetCreditsAvailable != null && (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 font-semibold text-emerald-700 border border-emerald-200">
                <Icon icon="solar:restart-circle-line-duotone" />
                Resets: {credit.resetCreditsAvailable}
              </span>
            )}
          </div>
        </div>
      </div>

      {quotaRows.length > 0 ? (
        <div className={`grid gap-3 ${quotaRows.length === 1 ? 'grid-cols-1' : 'grid-cols-1 md:grid-cols-2'}`}>
          {quotaRows.map((row) => <QuotaRow key={row.key} label={row.label} percent={row.percent} resetAt={row.resetAt} />)}
        </div>
      ) : (
        <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 px-3 py-3 text-xs text-slate-500">
          API Codex hiện chỉ trả về thông tin plan. Không có dữ liệu quota chi tiết từ backend hiện tại.
        </div>
      )}

      <AdditionalQuotaRows credit={credit} />
    </div>
  );
}
