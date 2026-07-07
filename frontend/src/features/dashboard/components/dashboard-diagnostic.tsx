import { Card, Button, Typography, Tag } from 'antd';
import { Icon } from '@iconify/react';
import type { Account } from '../../../types';
import { useMemo } from 'react';

const { Text, Paragraph } = Typography;

type DashboardDiagnosticProps = {
  accounts: Account[];
  testingConnection: boolean;
  testResult: any;
  onTestProxy: (provider: string) => void;
  onCheckAllCredits: (provider: string) => void;
};

const providerLabels: Record<string, string> = {
  kiro: 'Kiro',
  codex: 'Codex',
  antigravity: 'Antigravity',
};

const providerNotes: Record<string, string> = {
  kiro: 'Check quota Kiro/AWS riêng. Không dùng chung với Codex.',
  codex: 'Check quota Codex/OpenAI riêng. Logic token/quota khác Kiro.',
  antigravity: 'Check Antigravity riêng theo adapter provider.',
};

export function DashboardDiagnostic({
  accounts,
  testingConnection,
  testResult,
  onTestProxy,
  onCheckAllCredits,
}: DashboardDiagnosticProps) {
  const providers = useMemo(() => {
    const counts = new Map<string, number>();
    accounts.forEach((account) => {
      const provider = account.provider || 'kiro';
      counts.set(provider, (counts.get(provider) || 0) + 1);
    });

    return Array.from(counts.entries()).sort(([a], [b]) => {
      if (a === 'kiro') return -1;
      if (b === 'kiro') return 1;
      return a.localeCompare(b);
    });
  }, [accounts]);

  return (
    <Card
      className="border-slate-200 h-full"
      title={
        <div className="flex items-center gap-2">
          <Icon icon="solar:mask-haze-line-duotone" className="text-lg text-amber-500" />
          <span className="font-bold text-slate-800">Chẩn đoán & Công cụ theo Provider</span>
        </div>
      }
    >
      <div className="space-y-3 pt-1">
        {providers.length === 0 ? (
          <div className="text-center py-8 text-sm text-slate-400">Chưa có account để kiểm tra</div>
        ) : (
          providers.map(([provider, count]) => {
            const label = providerLabels[provider] || provider.toUpperCase();
            const isCurrentResult = testResult?.provider === provider;

            return (
              <div key={provider} className="rounded-xl border border-dashed border-slate-200 bg-slate-50/50 p-3">
                <div className="flex items-start justify-between gap-3 mb-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <Tag color={provider === 'kiro' ? 'blue' : 'purple'} className="m-0 font-semibold">
                        {label}
                      </Tag>
                      <Text className="text-xs text-slate-500">{count} accounts</Text>
                    </div>
                    <Paragraph className="text-[11px] text-slate-500 leading-relaxed m-0">
                      {providerNotes[provider] || 'Provider dùng luồng check riêng, không trộn với provider khác.'}
                    </Paragraph>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <Button
                    className="h-9 font-semibold border-slate-200"
                    icon={<Icon icon="solar:refresh-bold" />}
                    onClick={() => onCheckAllCredits(provider)}
                  >
                    Check quota {label}
                  </Button>
                  <Button
                    className="h-9 font-semibold border-slate-200"
                    loading={testingConnection}
                    icon={<Icon icon="solar:play-circle-line-duotone" />}
                    onClick={() => onTestProxy(provider)}
                  >
                    Test {label}
                  </Button>
                </div>

                {isCurrentResult && (
                  <div className="mt-3 p-2 rounded-lg bg-white border border-slate-100 text-xs">
                    {testResult.success ? (
                      <div className="space-y-1">
                        <span className="text-emerald-600 font-bold flex items-center gap-1">
                          <Icon icon="solar:check-circle-line-duotone" /> {testResult.message}
                        </span>
                        <div className="text-[10px] text-slate-400">
                          Trễ: <span className="text-slate-600 font-semibold">{testResult.latency}ms</span>
                          {testResult.modelsCount !== undefined && (
                            <> | Models: <span className="text-slate-600 font-semibold">{testResult.modelsCount}</span></>
                          )}
                        </div>
                      </div>
                    ) : (
                      <span className="text-red-500 font-semibold flex items-center gap-1">
                        <Icon icon="solar:close-circle-line-duotone" /> {testResult.message}
                      </span>
                    )}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </Card>
  );
}
