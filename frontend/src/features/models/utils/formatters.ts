export const toDisplayName = (value = '') => {
  const normalized = value.trim();
  if (!normalized) return '';

  const pretty = normalized
    .replace(/[-_]+/g, ' ')
    .replace(/\b\w/g, (char) => char.toUpperCase());

  return pretty
    .replace(/Claude Sonnet/g, 'Claude Sonnet')
    .replace(/Claude Opus/g, 'Claude Opus')
    .replace(/Claude Haiku/g, 'Claude Haiku')
    .replace(/Deepseek/g, 'DeepSeek')
    .replace(/Glm/g, 'GLM')
    .replace(/Qwen3/g, 'Qwen3')
    .replace(/Minimax/g, 'MiniMax');
};

export const providerLabel = (provider = 'kiro') => {
  if (provider === 'codex') return 'Codex';
  if (provider === 'antigravity') return 'Antigravity';
  return 'Kiro';
};
