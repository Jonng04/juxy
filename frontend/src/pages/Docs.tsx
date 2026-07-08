import { useMemo, useState } from 'react';
import { Button, Card, Empty, Input, Modal, Space, Spin, Tag, message } from 'antd';
import { Icon } from '@iconify/react';
import { API_URL } from '../lib/api';
import { formatNumber, formatCompactNumber, formatCredits, formatTime } from '../utils/format';

const familyOrder = ['claude', 'openai', 'deepseek', 'qwen', 'zhipu', 'minimax', 'mistral', 'gemini', 'meta', 'proxy', 'other'];

function getModelFamily(id = '') {
  const value = String(id).toLowerCase();
  if (value.includes('claude')) return 'claude';
  if (value.includes('gpt') || value.includes('o1') || value.includes('o3') || value.includes('o4')) return 'openai';
  if (value.includes('deepseek')) return 'deepseek';
  if (value.includes('qwen')) return 'qwen';
  if (value.includes('glm') || value.includes('zhipu')) return 'zhipu';
  if (value.includes('minimax')) return 'minimax';
  if (value.includes('mistral')) return 'mistral';
  if (value.includes('gemini')) return 'gemini';
  if (value.includes('llama') || value.includes('meta')) return 'meta';
  if (value.includes('proxy')) return 'proxy';
  return 'other';
}

function getFamilyMeta(family) {
  const meta = {
    claude: { label: 'Claude', icon: 'solar:stars-line-duotone', tone: 'text-orange-600 bg-orange-50 border-orange-100' },
    openai: { label: 'OpenAI', icon: 'solar:chat-round-line-duotone', tone: 'text-emerald-600 bg-emerald-50 border-emerald-100' },
    deepseek: { label: 'DeepSeek', icon: 'solar:target-line-duotone', tone: 'text-blue-600 bg-blue-50 border-blue-100' },
    qwen: { label: 'Qwen', icon: 'solar:bolt-circle-line-duotone', tone: 'text-violet-600 bg-violet-50 border-violet-100' },
    zhipu: { label: 'Zhipu / GLM', icon: 'solar:planet-line-duotone', tone: 'text-indigo-600 bg-indigo-50 border-indigo-100' },
    minimax: { label: 'MiniMax', icon: 'solar:soundwave-line-duotone', tone: 'text-rose-600 bg-rose-50 border-rose-100' },
    mistral: { label: 'Mistral', icon: 'solar:wind-line-duotone', tone: 'text-amber-600 bg-amber-50 border-amber-100' },
    gemini: { label: 'Gemini', icon: 'solar:moon-stars-line-duotone', tone: 'text-sky-600 bg-sky-50 border-sky-100' },
    meta: { label: 'Meta / Llama', icon: 'solar:widget-4-line-duotone', tone: 'text-cyan-600 bg-cyan-50 border-cyan-100' },
    proxy: { label: 'Proxy', icon: 'solar:shield-network-line-duotone', tone: 'text-slate-600 bg-slate-100 border-slate-200' },
    other: { label: 'Khác', icon: 'solar:layers-line-duotone', tone: 'text-slate-600 bg-slate-100 border-slate-200' },
  };
  return meta[family] || meta.other;
}

function supportsVision(model) {
  const source = `${model.id || ''} ${model.displayName || ''} ${model.targetModelId || ''}`.toLowerCase();
  return source.includes('vision') || source.includes('image') || source.includes('multimodal');
}

function isThinkingModel(model) {
  const value = `${model.id || ''} ${model.displayName || ''} ${model.targetModelId || ''}`.toLowerCase();
  return value.includes('thinking');
}

function EndpointRow({ icon, title, method, code, allowView = false, onView }) {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
      <div className="mb-3 flex items-center gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-slate-100 text-slate-700">
          <Icon icon={icon} className="text-xl" />
        </span>
        <div>
          <p className="mb-0.5 text-sm font-semibold text-slate-800">{title}</p>
          <p className="mb-0 text-xs font-semibold uppercase tracking-wide text-slate-500">{method}</p>
        </div>
      </div>

      <div className="flex items-center gap-2 rounded-2xl border border-slate-200 bg-slate-50 px-3 py-2">
        <div className="min-w-0 flex-1">
          <code className="block overflow-x-auto whitespace-nowrap text-xs font-mono text-slate-700">{code}</code>
        </div>
        {allowView && (
          <Button size="small" type="text" className="text-slate-600 hover:text-slate-900" icon={<Icon icon="solar:eye-line-duotone" />} onClick={onView} />
        )}
        <Button
          size="small"
          type="text"
          className="text-slate-600 hover:text-slate-900"
          icon={<Icon icon="solar:copy-line-duotone" />}
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(code);
              message.success('Đã copy vào clipboard');
            } catch {
              message.error('Không copy được nội dung');
            }
          }}
        />
      </div>
    </section>
  );
}

function ApiSection({ baseUrl, onOpenModels, onOpenStats }) {
  const endpoints = useMemo(() => ([
    {
      icon: 'solar:chat-square-line-duotone',
      title: 'Claude',
      method: 'POST',
      code: `${baseUrl}/v1/messages`,
    },
    {
      icon: 'solar:magic-stick-2-line-duotone',
      title: 'OpenAI',
      method: 'POST',
      code: `${baseUrl}/v1/chat/completions`,
    },
    {
      icon: 'solar:chat-round-line-duotone',
      title: 'OpenAI Responses',
      method: 'POST',
      code: `${baseUrl}/v1/responses`,
      copyLabel: 'Copy OpenAI Responses endpoint',
    },
    {
      icon: 'solar:layers-line-duotone',
      title: 'Models',
      method: 'GET',
      code: `${baseUrl}/v1/models`,
      copyLabel: 'Copy Models endpoint',
      allowView: true,
      onView: onOpenModels,
    },
    {
      icon: 'solar:chart-square-line-duotone',
      title: 'Service Statistics',
      method: 'GET',
      code: `${baseUrl}/v1/stats`,
      copyLabel: 'Copy Stats endpoint',
      allowView: true,
      onView: onOpenStats,
    },
  ]), [baseUrl, onOpenModels, onOpenStats]);

  return (
    <Card className="rounded-2xl border-slate-200" styles={{ body: { padding: 16 } }}>
      <div className="mb-4 flex items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Icon icon="solar:code-square-line-duotone" className="text-lg text-emerald-600" />
            <span className="text-base font-bold text-slate-800">API Endpoints</span>
          </div>
          <p className="mb-0 mt-1 text-xs text-slate-500">Standard API endpoints for Juxy gateway integrations.</p>
        </div>
        <Tag className="m-0 rounded-full border-emerald-200 bg-emerald-50 px-3 py-1 font-semibold text-emerald-700">HTTP</Tag>
      </div>

      <div className="space-y-3">
        {endpoints.map((endpoint) => (
          <EndpointRow
            key={endpoint.code}
            icon={endpoint.icon}
            title={endpoint.title}
            method={endpoint.method}
            code={endpoint.code}
            allowView={endpoint.allowView}
            onView={endpoint.onView}
          />
        ))}
      </div>
    </Card>
  );
}

function CliGuideSection({ onOpenCli }) {
  const guides = [
    {
      key: 'claude',
      title: 'Claude Code',
      desc: 'Configure Claude Code settings.json to use Juxy gateway and custom Claude model aliases.',
      icon: 'solar:stars-line-duotone',
      tone: 'border-orange-100 bg-orange-50 text-orange-600',
    },
    {
      key: 'openai',
      title: 'Codex CLI / App',
      desc: 'Create Codex config.toml and auth.json for OpenAI-compatible responses through Juxy.',
      icon: 'solar:magic-stick-2-line-duotone',
      tone: 'border-blue-100 bg-blue-50 text-blue-600',
    },
  ];

  return (
    <Card className="rounded-2xl border-slate-200" styles={{ body: { padding: 20 } }}>
      <div className="mb-4 flex items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Icon icon="solar:book-bookmark-line-duotone" className="text-lg text-blue-600" />
            <span className="text-base font-bold text-slate-800">CLI / App Configuration Guides</span>
          </div>
          <p className="mb-0 mt-1 text-xs text-slate-500">Open a ready-to-copy setup guide for your local coding tools.</p>
        </div>
        <Tag className="m-0 rounded-full border-blue-200 bg-blue-50 px-3 py-1 font-semibold text-blue-700">Guides</Tag>
      </div>

      <div className="grid gap-5 md:grid-cols-2">
        {guides.map((guide) => (
          <button
            key={guide.key}
            type="button"
            onClick={() => onOpenCli(guide.key)}
            className="group flex w-full items-start gap-4 rounded-2xl border border-slate-200 bg-white p-5 text-left transition-colors hover:border-blue-200 hover:bg-slate-50"
          >
            <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border ${guide.tone}`}>
              <Icon icon={guide.icon} className="text-2xl" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-bold text-slate-800">{guide.title}</span>
              <span className="mt-1 block text-xs leading-relaxed text-slate-500">{guide.desc}</span>
            </span>
            <Icon icon="solar:eye-line-duotone" className="mt-1 text-lg text-slate-400 transition-colors group-hover:text-blue-600" />
          </button>
        ))}
      </div>
    </Card>
  );
}

function MetricCard({ icon, label, value, tone = 'slate' }) {
  const toneMap = {
    slate: 'border-slate-200 bg-slate-50 text-slate-800',
    emerald: 'border-emerald-200 bg-emerald-50 text-emerald-700',
    rose: 'border-rose-200 bg-rose-50 text-rose-700',
    blue: 'border-blue-200 bg-blue-50 text-blue-700',
    amber: 'border-amber-200 bg-amber-50 text-amber-700',
    violet: 'border-violet-200 bg-violet-50 text-violet-700',
  };

  return (
    <div className={`rounded-2xl border p-4 ${toneMap[tone] || toneMap.slate}`}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-400">{label}</div>
          <div className="mt-1.5 text-xl font-bold tracking-tight">{value}</div>
        </div>
        <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-white/70 bg-white/70 text-xl">
          <Icon icon={icon} />
        </div>
      </div>
    </div>
  );
}

export default function Docs() {


  const [modelsOpen, setModelsOpen] = useState(false);
  const [modelsLoading, setModelsLoading] = useState(false);
  const [modelsError, setModelsError] = useState('');
  const [modelsSearch, setModelsSearch] = useState('');
  const [modelsList, setModelsList] = useState([]);

  const [cliOpen, setCliOpen] = useState(null);

  const [statsOpen, setStatsOpen] = useState(false);
  const [statsLoading, setStatsLoading] = useState(false);
  const [statsError, setStatsError] = useState('');
  const [statsList, setStatsList] = useState([]);
  const [statsMeta, setStatsMeta] = useState({
    version: '-',
    uptime: 0,
    totalAccounts: 0,
    availableAccounts: 0,
    totalTokens: 0,
    totalCredits: 0,
    totalRequests: 0,
    successRequests: 0,
    failedRequests: 0,
  });

  const baseUrl = API_URL;

  const filteredModels = useMemo(() => {
    const keyword = modelsSearch.trim().toLowerCase();
    if (!keyword) return modelsList;
    return modelsList.filter((model) => {
      const haystack = `${model.id || ''} ${model.displayName || ''} ${model.targetModelId || ''} ${model.provider || ''} ${model.source || ''}`.toLowerCase();
      return haystack.includes(keyword);
    });
  }, [modelsList, modelsSearch]);

  const groupedModels = useMemo(() => {
    const groups = {};
    for (const model of filteredModels) {
      const family = getModelFamily(model.id || model.targetModelId || '');
      if (!groups[family]) groups[family] = [];
      groups[family].push(model);
    }
    return familyOrder
      .filter((family) => groups[family]?.length)
      .map((family) => ({
        family,
        meta: getFamilyMeta(family),
        models: groups[family].sort((a, b) => String(a.id || '').localeCompare(String(b.id || ''))),
      }));
  }, [filteredModels]);

  const cliConfigs = useMemo(() => ({
    claude: {
      title: 'Claude Code Setup',
      icon: 'solar:stars-line-duotone',
      desc: 'Use Juxy as Claude-compatible gateway for Claude Code. Paste this config into ~/.claude/settings.json and replace YOUR_JUXY_API_KEY with your sk-... key.',
      settingsPath: '~/.claude/settings.json  |  Windows: %USERPROFILE%\\.claude\\settings.json',
      settingsJson: JSON.stringify({
        env: {
          ANTHROPIC_AUTH_TOKEN: 'YOUR_JUXY_API_KEY',
          ANTHROPIC_BASE_URL: `${baseUrl}/v1`,
          ANTHROPIC_DEFAULT_HAIKU_MODEL: 'claude-haiku-4.5',
          ANTHROPIC_DEFAULT_OPUS_MODEL: 'claude-opus-4.8',
          ANTHROPIC_DEFAULT_SONNET_MODEL: 'claude-sonnet-4.6',
          ANTHROPIC_DEFAULT_FABLE_MODEL: 'claude-fable-5',
        },
        permissions: {
          defaultMode: 'bypassPermissions',
          skipDangerousModePermissionPrompt: true,
        },
        model: 'opus',
        availableModels: [
          'claude-opus-4.8',
          'claude-sonnet-4.6',
          'claude-fable-5',
          'claude-haiku-4.5',
        ],
        fallbackModels: [
          'claude-sonnet-4.6',
          'claude-haiku-4.5',
        ],
        theme: 'dark',
      }, null, 2),
      modelMap: [
        ['Claude Opus', 'claude-opus-4.8'],
        ['Claude Sonnet', 'claude-sonnet-4.6'],
        ['Claude Fable', 'claude-fable-5'],
        ['Claude Haiku', 'claude-haiku-4.5'],
      ],
      commands: [
        `export ANTHROPIC_BASE_URL="${baseUrl}/"`,
        'export ANTHROPIC_AUTH_TOKEN="YOUR_JUXY_API_KEY"',
      ],
      powershell: [
        `$env:ANTHROPIC_BASE_URL="${baseUrl}/"`,
        '$env:ANTHROPIC_AUTH_TOKEN="YOUR_JUXY_API_KEY"',
      ],
    },
    openai: {
      title: 'Codex CLI Setup',
      icon: 'solar:magic-stick-2-line-duotone',
      desc: 'Use Juxy as an OpenAI-compatible gateway for Codex CLI. Create both files below and replace YOUR_JUXY_API_KEY with your sk-... key.',
      configPath: '~/.codex/config.toml',
      authPath: '~/.codex/auth.json',
      configToml: `# Juxy Configuration for Codex CLI
model = "gpt-5.5"
model_provider = "juxy"

[model_providers.juxy]
name = "Juxy"
base_url = "${baseUrl}/v1"
wire_api = "responses"

[agents.subagent]
model = "gpt-5.5"`,
      authJson: JSON.stringify({
        auth_mode: 'apikey',
        OPENAI_API_KEY: 'YOUR_JUXY_API_KEY',
      }, null, 2),
      modelMap: [
        ['Main model', 'gpt-5.5'],
        ['Provider', 'juxy'],
        ['Wire API', 'responses'],
      ],
    },
  }), [baseUrl]);

  const statsSummary = useMemo(() => ({
    successCount: statsMeta.successRequests,
    errorCount: statsMeta.failedRequests,
    totalRequests: statsMeta.totalRequests,
  }), [statsMeta]);


  const loadModels = async () => {
    try {
      setModelsLoading(true);
      setModelsError('');
      const res = await fetch(`${API_URL}/api/models`);
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Không tải được danh sách model');
      }
      setModelsList(Array.isArray(data.models) ? data.models : []);
    } catch (error) {
      setModelsError(error.message || 'Không tải được danh sách model');
      setModelsList([]);
    } finally {
      setModelsLoading(false);
    }
  };

  const loadStats = async () => {
    try {
      setStatsLoading(true);
      setStatsError('');
      const [statsRes, v1StatsRes] = await Promise.all([
        fetch(`${API_URL}/api/stats`),
        fetch(`${API_URL}/v1/stats`),
      ]);

      const [statsData, v1Data] = await Promise.all([
        statsRes.json(),
        v1StatsRes.json(),
      ]);

      if (!statsRes.ok || !statsData.success) {
        throw new Error(statsData.error || 'Không tải được thống kê dịch vụ');
      }
      if (!v1StatsRes.ok) {
        throw new Error('Không tải được trạng thái dịch vụ');
      }

      setStatsList(Array.isArray(statsData.stats) ? statsData.stats : []);
      setStatsMeta({
        version: v1Data.version || '-',
        uptime: Number(v1Data.uptime || 0),
        totalAccounts: Number(v1Data.accounts || 0),
        availableAccounts: Number(v1Data.available || 0),
        totalTokens: Number(v1Data.totalTokens || 0),
        totalCredits: Number(v1Data.totalCredits || 0),
        totalRequests: Number(v1Data.totalRequests || 0),
        successRequests: Number(v1Data.successRequests || 0),
        failedRequests: Number(v1Data.failedRequests || 0),
      });
    } catch (error) {
      setStatsError(error.message || 'Không tải được thống kê dịch vụ');
      setStatsList([]);
      setStatsMeta({
        version: '-',
        uptime: 0,
        totalAccounts: 0,
        availableAccounts: 0,
        totalTokens: 0,
        totalCredits: 0,
        totalRequests: 0,
        successRequests: 0,
        failedRequests: 0,
      });
    } finally {
      setStatsLoading(false);
    }
  };

  const openModelsModal = async () => {
    setModelsOpen(true);
    if (!modelsList.length) {
      await loadModels();
    }
  };

  const openStatsModal = async () => {
    setStatsOpen(true);
    if (!statsList.length) {
      await loadStats();
    }
  };

  return (
    <div className="flex w-full flex-col gap-7">
      <CliGuideSection onOpenCli={setCliOpen} />

      <ApiSection baseUrl={baseUrl} onOpenModels={openModelsModal} onOpenStats={openStatsModal} />

      <Modal
        title={
          cliOpen && (
            <div className="flex items-center gap-2">
              <Icon icon={cliConfigs[cliOpen]?.icon} className="text-lg text-slate-700" />
              <span className="font-bold text-slate-800">{cliConfigs[cliOpen]?.title}</span>
            </div>
          )
        }
        open={Boolean(cliOpen)}
        onCancel={() => setCliOpen(null)}
        footer={null}
        width={680}
        centered
        styles={{ body: { maxHeight: '68vh', overflowY: 'auto', paddingTop: 12 } }}
      >
        {cliOpen && (
          <div className="space-y-3">
            <div className="rounded-2xl border border-blue-100 bg-blue-50 p-3">
              <div className="flex items-start gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-blue-100 bg-white text-blue-600">
                  <Icon icon="solar:info-circle-line-duotone" className="text-xl" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-bold text-slate-800">CLI setup guide</div>
                  <p className="m-0 mt-1 text-xs leading-relaxed text-slate-500">{cliConfigs[cliOpen]?.desc}</p>
                  {cliConfigs[cliOpen]?.modelMap && (
                    <div className="mt-3 grid gap-2 sm:grid-cols-2">
                      {cliConfigs[cliOpen].modelMap.map(([label, model]) => (
                        <div key={model} className="flex items-center justify-between gap-2 rounded-xl border border-blue-100 bg-white px-3 py-2 text-xs">
                          <span className="font-semibold text-slate-700">{label}</span>
                          <Icon icon="solar:arrow-right-line-duotone" className="shrink-0 text-slate-400" />
                          <code className="break-all font-mono text-blue-700">{model}</code>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {cliConfigs[cliOpen]?.settingsJson && (
              <section className="rounded-2xl border border-slate-200 bg-white p-3">
                <div className="mb-2 flex items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 text-sm font-bold text-slate-800">
                      <Icon icon="solar:document-text-line-duotone" className="text-lg text-orange-600" />
                      Claude Code settings.json
                    </div>
                    <div className="mt-1 font-mono text-[11px] text-slate-400">{cliConfigs[cliOpen].settingsPath}</div>
                  </div>
                  <Button
                    size="small"
                    className="rounded-xl border-slate-200"
                    icon={<Icon icon="solar:copy-line-duotone" />}
                    onClick={async () => {
                      await navigator.clipboard.writeText(cliConfigs[cliOpen].settingsJson);
                      message.success('Đã copy settings.json');
                    }}
                  >
                    Copy
                  </Button>
                </div>
                <pre className="m-0 max-h-[260px] overflow-auto rounded-xl bg-slate-950 p-3 text-[11px] leading-relaxed text-slate-100">{cliConfigs[cliOpen].settingsJson}</pre>
              </section>
            )}

            {cliConfigs[cliOpen]?.configToml && (
              <section className="rounded-2xl border border-slate-200 bg-white p-3">
                <div className="mb-2 flex items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 text-sm font-bold text-slate-800">
                      <Icon icon="solar:document-text-line-duotone" className="text-lg text-blue-600" />
                      Codex config.toml
                    </div>
                    <div className="mt-1 font-mono text-[11px] text-slate-400">{cliConfigs[cliOpen].configPath}</div>
                  </div>
                  <Button
                    size="small"
                    className="rounded-xl border-slate-200"
                    icon={<Icon icon="solar:copy-line-duotone" />}
                    onClick={async () => {
                      await navigator.clipboard.writeText(cliConfigs[cliOpen].configToml);
                      message.success('Đã copy config.toml');
                    }}
                  >
                    Copy
                  </Button>
                </div>
                <pre className="m-0 max-h-[220px] overflow-auto rounded-xl bg-slate-950 p-3 text-[11px] leading-relaxed text-slate-100">{cliConfigs[cliOpen].configToml}</pre>
              </section>
            )}

            {cliConfigs[cliOpen]?.authJson && (
              <section className="rounded-2xl border border-slate-200 bg-white p-3">
                <div className="mb-2 flex items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 text-sm font-bold text-slate-800">
                      <Icon icon="solar:key-minimalistic-line-duotone" className="text-lg text-emerald-600" />
                      Codex auth.json
                    </div>
                    <div className="mt-1 font-mono text-[11px] text-slate-400">{cliConfigs[cliOpen].authPath}</div>
                  </div>
                  <Button
                    size="small"
                    className="rounded-xl border-slate-200"
                    icon={<Icon icon="solar:copy-line-duotone" />}
                    onClick={async () => {
                      await navigator.clipboard.writeText(cliConfigs[cliOpen].authJson);
                      message.success('Đã copy auth.json');
                    }}
                  >
                    Copy
                  </Button>
                </div>
                <pre className="m-0 max-h-[160px] overflow-auto rounded-xl bg-slate-950 p-3 text-[11px] leading-relaxed text-slate-100">{cliConfigs[cliOpen].authJson}</pre>
              </section>
            )}
          </div>
        )}
      </Modal>

      <Modal
        title={
          <div className="flex items-center gap-2">
            <Icon icon="solar:layers-line-duotone" className="text-lg text-primary-600" />
            <span className="font-bold text-slate-800">Models AI khả dụng trong Kiro</span>
          </div>
        }
        open={modelsOpen}
        onCancel={() => setModelsOpen(false)}
        footer={null}
        width={980}
        styles={{ body: { maxHeight: '74vh', overflowY: 'auto', paddingTop: 16 } }}
      >
        <div className="space-y-4">
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <div>
                <div className="flex items-center gap-2 text-slate-800">
                  <Icon icon="solar:server-square-line-duotone" className="text-base text-slate-600" />
                  <span className="font-semibold">GET {baseUrl}/v1/models</span>
                </div>
              </div>

              <Space wrap>
                <Tag className="m-0 rounded-full border-slate-200 bg-white px-3 py-1 text-slate-600">{modelsList.length} models</Tag>
                <Button className="rounded-xl border-slate-200" icon={<Icon icon="solar:refresh-line-duotone" />} loading={modelsLoading} onClick={loadModels}>
                  Làm mới
                </Button>
              </Space>
            </div>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="text-sm font-medium text-slate-500">
              {modelsLoading ? 'Đang tải model...' : `Hiển thị ${filteredModels.length} model${modelsSearch ? ' phù hợp' : ''}`}
            </div>
            <Input
              allowClear
              value={modelsSearch}
              onChange={(event) => setModelsSearch(event.target.value)}
              placeholder="Tìm model, target, provider..."
              prefix={<Icon icon="solar:magnifer-line-duotone" className="text-slate-400" />}
              className="max-w-xs rounded-xl"
            />
          </div>

          {modelsError && (
            <div className="rounded-2xl border border-rose-100 bg-rose-50 p-4 text-sm text-rose-700">
              <div className="flex items-start gap-2">
                <Icon icon="solar:danger-circle-line-duotone" className="mt-0.5 text-lg text-rose-600" />
                <div>
                  <div className="font-bold">Không tải được models</div>
                  <div className="mt-1 text-xs leading-relaxed">{modelsError}</div>
                </div>
              </div>
            </div>
          )}

          {modelsLoading ? (
            <div className="flex h-56 items-center justify-center rounded-2xl border border-slate-200 bg-white">
              <div className="flex flex-col items-center gap-3 text-slate-500">
                <Spin />
                <span className="text-sm">Đang tải danh sách models...</span>
              </div>
            </div>
          ) : groupedModels.length === 0 ? (
            <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={<span className="text-slate-500">{modelsSearch ? 'Không có model phù hợp bộ lọc.' : 'Chưa có danh sách model hiển thị trong Docs.'}</span>} />
          ) : (
            <div className="space-y-5">
              {groupedModels.map((group) => (
                <section key={group.family} className="rounded-2xl border border-slate-200 bg-white p-4">
                  <div className="mb-4 flex items-center gap-3 border-b border-slate-100 pb-3">
                    <div className={`flex h-10 w-10 items-center justify-center rounded-2xl border ${group.meta.tone}`}>
                      <Icon icon={group.meta.icon} className="text-lg" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-bold text-slate-800">{group.meta.label}</div>
                      <div className="text-xs text-slate-400">{group.models.length} model</div>
                    </div>
                    <Tag className="m-0 rounded-full border-slate-200 bg-slate-50 px-2.5 py-0.5 text-xs text-slate-500">{group.models.length}</Tag>
                  </div>

                  <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                    {group.models.map((model) => (
                      <div key={model.id} className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 transition-colors hover:border-primary-200 hover:bg-white">
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0 flex-1">
                            <div className="truncate text-sm font-semibold text-slate-800">{model.displayName || model.id}</div>
                            <div className="mt-1 break-all font-mono text-[11px] text-slate-500">{model.id}</div>
                          </div>
                          {model.active !== false ? <span className="mt-0.5 h-2.5 w-2.5 shrink-0 rounded-full bg-emerald-500" /> : <span className="mt-0.5 h-2.5 w-2.5 shrink-0 rounded-full bg-slate-300" />}
                        </div>

                        <div className="mt-3 flex flex-wrap gap-2">
                          {isThinkingModel(model) && <Tag className="m-0 rounded-full border-violet-200 bg-violet-50 text-violet-700">thinking</Tag>}
                          {supportsVision(model) && <Tag className="m-0 rounded-full border-sky-200 bg-sky-50 text-sky-700">vision</Tag>}
                          {model.source && <Tag className="m-0 rounded-full border-slate-200 bg-white text-slate-600">{model.source}</Tag>}
                        </div>

                        <div className="mt-3 space-y-1 text-xs text-slate-500">
                          <div className="flex items-center justify-between gap-3">
                            <span>Provider</span>
                            <span className="font-medium text-slate-700">{model.provider || 'default'}</span>
                          </div>
                          {model.targetModelId && (
                            <div className="flex items-start justify-between gap-3">
                              <span className="shrink-0">Target</span>
                              <span className="text-right font-mono text-[11px] text-slate-700">{model.targetModelId}</span>
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              ))}
            </div>
          )}
        </div>
      </Modal>

      <Modal
        title={
          <div className="flex items-center gap-2">
            <Icon icon="solar:chart-square-line-duotone" className="text-lg text-emerald-600" />
            <span className="font-bold text-slate-800">Service Statistics</span>
          </div>
        }
        open={statsOpen}
        onCancel={() => setStatsOpen(false)}
        footer={null}
        width={1040}
        styles={{ body: { maxHeight: '74vh', overflowY: 'auto', paddingTop: 16 } }}
      >
        <div className="space-y-4">
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <div>
                <div className="flex items-center gap-2 text-slate-800">
                  <Icon icon="solar:pulse-2-line-duotone" className="text-base text-slate-600" />
                  <span className="font-semibold">GET {baseUrl}/v1/stats</span>
                </div>
              </div>

              <Space wrap>
                <Tag className="m-0 rounded-full border-slate-200 bg-white px-3 py-1 text-slate-600">{formatNumber(statsSummary.totalRequests)} requests</Tag>
                <Button className="rounded-xl border-slate-200" icon={<Icon icon="solar:refresh-line-duotone" />} loading={statsLoading} onClick={loadStats}>
                  Làm mới
                </Button>
              </Space>
            </div>
          </div>

          {statsError && (
            <div className="rounded-2xl border border-rose-100 bg-rose-50 p-4 text-sm text-rose-700">
              <div className="flex items-start gap-2">
                <Icon icon="solar:danger-circle-line-duotone" className="mt-0.5 text-lg text-rose-600" />
                <div>
                  <div className="font-bold">Không tải được thống kê dịch vụ</div>
                  <div className="mt-1 text-xs leading-relaxed">{statsError}</div>
                </div>
              </div>
            </div>
          )}

          {statsLoading ? (
            <div className="flex h-56 items-center justify-center rounded-2xl border border-slate-200 bg-white">
              <div className="flex flex-col items-center gap-3 text-slate-500">
                <Spin />
                <span className="text-sm">Đang tải Service Statistics...</span>
              </div>
            </div>
          ) : (
            <>
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                <MetricCard icon="solar:widget-3-line-duotone" label="Version" value={statsMeta.version} tone="slate" />
                <MetricCard icon="solar:users-group-rounded-line-duotone" label="Total Accounts" value={formatNumber(statsMeta.totalAccounts)} tone="slate" />
                <MetricCard icon="solar:shield-check-line-duotone" label="Available" value={formatNumber(statsMeta.availableAccounts)} tone="emerald" />
                <MetricCard icon="solar:server-square-line-duotone" label="Total Requests" value={formatNumber(statsSummary.totalRequests)} tone="blue" />
                <MetricCard icon="solar:check-circle-line-duotone" label="Successful" value={formatNumber(statsSummary.successCount)} tone="emerald" />
                <MetricCard icon="solar:danger-triangle-line-duotone" label="Failed" value={formatNumber(statsSummary.errorCount)} tone="rose" />
                <MetricCard icon="solar:database-line-duotone" label="Total Tokens" value={formatCompactNumber(statsMeta.totalTokens)} tone="slate" />
                <MetricCard icon="solar:wallet-money-line-duotone" label="Total Credits" value={formatCredits(statsMeta.totalCredits)} tone="blue" />
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-4">
                <div className="flex items-center justify-center gap-3 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-4 text-slate-700">
                  <Icon icon="solar:clock-circle-line-duotone" className="text-lg text-emerald-600" />
                  <span className="text-sm font-medium text-slate-500">Uptime:</span>
                  <span className="text-base font-bold text-slate-900">{formatTime(statsMeta.uptime)}</span>
                </div>
              </div>
            </>
          )}
        </div>
      </Modal>
    </div>
  );
}
