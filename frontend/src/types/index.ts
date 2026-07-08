export type AccountProvider = 'kiro' | 'codex' | 'aws' | 'antigravity' | string;

export interface Account {
  id: string;
  email?: string;
  type?: string;
  plan?: string;
  provider?: AccountProvider;
  enabled?: boolean;
  quotaCooldownUntil?: number;
  banned?: boolean;
  banStatus?: string;
  addedAt?: number | string;
  lastRefresh?: number | string;
  requestCount?: number;
  totalTokens?: number;
  lastError?: string;
  errorCount?: number;
  authMethod?: string;
  // Shared properties for different providers
  groups?: string[];
  proxyProviderId?: string;
  proxyURL?: string;
  machineId?: string;
  weight?: number;
  models?: any[];
}

export interface KiroModel {
  id?: string;
  modelId?: string;
  description?: string;
  rateMultiplier?: number;
}

export interface KiroAccount extends Account {
  provider?: AccountProvider;
  machineId?: string;
  weight?: number;
  proxyURL?: string;
  proxyProviderId?: string;
  groups?: string[];
  expiresAt?: number;
  usageLimit?: number;
  usageCurrent?: number;
  usagePercent?: number;
  profileArn?: string;
  models?: KiroModel[];
  subscriptionType?: string;
  trialStatus?: string;
  trialUsageLimit?: number;
  trialUsageCurrent?: number;
  trialUsagePercent?: number;
  trialExpiresAt?: number;
  overageStatus?: string;
  overageLimit?: number;
  overageCurrent?: number;
  overagePercent?: number;
  userId?: string;
  region?: string;
  authMethod?: string;
  nextResetDate?: string;
  errorCount?: number;
  totalCredits?: number;
}

export interface CodexAccount extends Account {
  provider: 'codex';
  accessToken?: string;
  refreshToken?: string;
  idToken?: string;
  authMethod?: string;
  chatgptAccountId?: string | null;
  workspaceId?: string | null;
  workspaceLabel?: string | null;
  seatType?: string | null;
  codexCredit?: CreditStatus;
}

export interface AntigravityAccount extends Account {
  provider: 'antigravity';
  accessToken?: string;
  refreshToken?: string;
  projectId?: string | null;
  expiresAt?: number;
  antigravityCredit?: CreditStatus;
}

export interface CreditStatus {
  total: number;
  used: number;
  error?: boolean | string | any;
  plan?: string;
  email?: string;
  checkedAt?: number;
  models?: any[];
  primaryRemainingPercent?: number | null;
  secondaryRemainingPercent?: number | null;
  monthlyRemainingPercent?: number | null;
  resetAtPrimary?: string | null;
  resetAtSecondary?: string | null;
  resetAtMonthly?: string | null;
  additionalQuotas?: Array<{
    quotaKey?: string | null;
    limitName?: string;
    displayLabel?: string | null;
    primaryWindow?: {
      usedPercent?: number;
      resetAt?: number | null;
    } | null;
    secondaryWindow?: {
      usedPercent?: number;
      resetAt?: number | null;
    } | null;
  }>;
  resetCreditsAvailable?: number | null;
}

export interface ApiKey {
  id: string;
  name: string;
  key?: string;
  maskedKey?: string;
  createdAt: number;
  active: boolean;
  usageCount: number;
  usedRequests?: number;
  usedTokens?: number;
  token?: string;
  lastUsedAt?: number;
  allowedModels?: string[];
  rateLimit?: number;
}

export interface Model {
  id: string;
  displayName?: string;
  isVision: boolean;
  active: boolean;
  provider: string; // 'anthropic', 'openai', 'kiro'
  targetModelId?: string;
  source?: string;
  targets?: Array<{
    targetModelId: string;
    weight: number;
  }>;
}

export interface LogEntry {
  time: number;
  status: string; // 'success' | 'error'
  endpoint: string;
  model: string;
  account: string;
  duration: number;
  message?: string;
}

export interface ProxyProvider {
  id: string;
  name: string;
  type: 'manual' | string;
  active: boolean;
  proxyURL?: string;
  currentProxyURL?: string;
  note?: string;
  createdAt?: string;
  updatedAt?: string;
  lastTestAt?: string;
  lastTestSuccess?: boolean;
  lastLatencyMs?: number;
  lastPublicIP?: string;
  lastCountry?: string;
  lastCountryCode?: string;
  lastError?: string;
}
