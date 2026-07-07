import { useState, useEffect } from 'react';
import { Row, Col } from 'antd';
import { API_URL } from '../lib/api';
import { useAccountStore } from '../lib/stores/useAccountStore';
import { useApiKeyStore } from '../lib/stores/useApiKeyStore';
import { DashboardChart } from '../features/dashboard/components/dashboard-chart';
import { DashboardStats } from '../features/dashboard/components/dashboard-stats';
import { DashboardMetrics } from '../features/dashboard/components/dashboard-metrics';
import { DashboardRouting } from '../features/dashboard/components/dashboard-routing';
import { DashboardDistribution } from '../features/dashboard/components/dashboard-distribution';


type SystemStats = {
  totalRequests: number;
  successRequests: number;
  failedRequests: number;
  totalTokens: number;
  providerStats: Array<{
    provider: string;
    requests: number;
    successRequests?: number;
    failedRequests?: number;
    totalTokens?: number;
    accounts?: number;
    activeAccounts?: number;
  }>;
};

export default function Dashboard() {
  const { accounts, credits } = useAccountStore();
  const { apiKeys } = useApiKeyStore();

  const [analyticsData, setAnalyticsData] = useState([]);
  const [providerDist, setProviderDist] = useState([]);
  const [modelDist, setModelDist] = useState([]);
  const [loadingAnalytics, setLoadingAnalytics] = useState(true);
  const [timeRange, setTimeRange] = useState('24h');
  const [systemStats, setSystemStats] = useState<SystemStats>({
    totalRequests: 0,
    successRequests: 0,
    failedRequests: 0,
    totalTokens: 0,
    providerStats: [],
  });

  const fetchAnalytics = async (range: string) => {
    setLoadingAnalytics(true);
    try {
      const res = await fetch(`${API_URL}/api/stats/analytics?range=${range}`);
      if (res.ok) {
        const json = await res.json();
        if (json.success) {
          setAnalyticsData(json.data || []);
          setProviderDist(json.providerDistribution || []);
          setModelDist(json.modelDistribution || []);
        }
      }
    } catch (e) {
      console.error('Error fetching analytics:', e);
    } finally {
      setLoadingAnalytics(false);
    }
  };

  const fetchSystemStats = async () => {
    try {
      const res = await fetch(`${API_URL}/v1/stats`);
      if (res.ok) {
        const data = await res.json();
        setSystemStats({
          totalRequests: Number(data.totalRequests || 0),
          successRequests: Number(data.successRequests || 0),
          failedRequests: Number(data.failedRequests || 0),
          totalTokens: Number(data.totalTokens || 0),
          providerStats: Array.isArray(data.providerStats) ? data.providerStats : [],
        });
      }
    } catch (e) {
      console.error('Error fetching system stats:', e);
    }
  };

  useEffect(() => {
    fetchAnalytics(timeRange);
    fetchSystemStats();
    
    // Poll analytics and summary stats every 30 seconds
    const interval = setInterval(() => {
      fetchAnalytics(timeRange);
      fetchSystemStats();
    }, 30000);
    return () => clearInterval(interval);
  }, [timeRange]);


  // Neutral account/provider calculations
  let errorCount = 0;
  const providerSet = new Set<string>();

  accounts.forEach(acc => {
    providerSet.add(acc.provider || 'kiro');
    const cred = credits[acc.id];
    if (cred?.error) errorCount++;
  });

  const providerCount = providerSet.size;
  const activeCount = accounts.length - errorCount;

  // Routing groups statistics
  const groupCounts = {};
  accounts.forEach(acc => {
    (acc.groups || ['default']).forEach(g => {
      groupCounts[g] = (groupCounts[g] || 0) + 1;
    });
  });

  // API Key statistics
  let totalApiKeyRequests = 0;
  let totalApiKeyTokens = 0;
  let activeApiKeysCount = 0;
  apiKeys.forEach(k => {
    totalApiKeyRequests += (k.usedRequests || 0);
    totalApiKeyTokens += (k.usedTokens || 0);
    if (k.active !== false) activeApiKeysCount++;
  });

  const totalRequests = systemStats.totalRequests || totalApiKeyRequests;
  const totalTokens = systemStats.totalTokens || totalApiKeyTokens;
  const successRequests = systemStats.successRequests;
  const failedRequests = systemStats.failedRequests;

  // Analytics calculations

  return (
    <div className="space-y-6">
      {/* Visual KPI Stats Row */}
      <DashboardStats 
        activeCount={activeCount} 
        totalAccounts={accounts.length} 
        providerCount={providerCount}
        activeApiKeysCount={activeApiKeysCount} 
        totalApiKeys={apiKeys.length}
        totalRequests={totalRequests}
        totalTokens={totalTokens} 
      />

      {/* Analytics Line Chart & Distribution */}
      <Row gutter={[16, 16]}>
        <Col xs={24} lg={16}>
          <DashboardChart analyticsData={analyticsData} loadingAnalytics={loadingAnalytics} timeRange={timeRange} onTimeRangeChange={setTimeRange} />
        </Col>
        <Col xs={24} lg={8}>
          <DashboardDistribution providerDist={providerDist} modelDist={modelDist} loading={loadingAnalytics} />
        </Col>
      </Row>

      {/* Analytics & Metrics Area */}
      <Row gutter={[16, 16]}>
        {/* Credit Pool Usage */}
        <Col span={24}>
          <DashboardMetrics 
            accounts={accounts}
            providerStats={systemStats.providerStats}
            totalRequests={totalRequests}
            totalTokens={totalTokens}
            successRequests={successRequests}
            failedRequests={failedRequests}
          />
        </Col>
      </Row>

      <Row gutter={[16, 16]}>
        <Col span={24}>
          <DashboardRouting 
            groupCounts={groupCounts} 
            totalAccounts={accounts.length} 
          />
        </Col>
      </Row>

    </div>
  );
}
