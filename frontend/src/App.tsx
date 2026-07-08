import { useEffect, useState } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { Icon } from '@iconify/react';
import { Modal, Form, Input, Select, Button, Typography } from 'antd';

import Sidebar from './components/layout/Sidebar';
import Header from './components/layout/Header';
import Footer from './components/layout/Footer';
import Dashboard from './pages/Dashboard';
import Accounts from './pages/Accounts';
import ApiKeys from './pages/ApiKeys';
import Docs from './pages/Docs';
import Settings from './pages/Settings';
import Models from './pages/Models';
import Logs from './pages/Logs';
import ProxyProviders from './pages/ProxyProviders';
import Login from './pages/Login';
import SystemUpdate from './pages/SystemUpdate';

import { useAccountStore } from './lib/stores/useAccountStore';
import { useApiKeyStore } from './lib/stores/useApiKeyStore';
import { useAuthStore } from './lib/stores/useAuthStore';

const { Title, Paragraph, Text } = Typography;

export default function App() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [form] = Form.useForm();

  // Stores
  const { accounts, loadAccounts } = useAccountStore();
  const { loadApiKeys } = useApiKeyStore();
  const {
    isModalOpen, authMethod, submitting, deviceCodeData,
    closeModal, setAuthMethod, handleConnectSubmit,
  } = useAuthStore();

  // Bootstrap data on mount
  useEffect(() => {
    loadAccounts();
    loadApiKeys();
    const interval = setInterval(loadAccounts, 20000);
    return () => clearInterval(interval);
  }, [loadAccounts, loadApiKeys]);


  return (
    <Router>
      <div className="min-h-screen bg-slate-50 font-sans flex flex-col lg:flex-row">
        {/* Sidebar */}
        <Sidebar
          mobileOpen={mobileOpen}
          onMobileToggle={() => setMobileOpen(!mobileOpen)}
        />

        {/* Main Content */}
        <div className="flex-1 flex flex-col min-h-screen min-w-0">
          <Header onMenuToggle={() => setMobileOpen(true)} />

          <main className="flex-1 p-4 lg:p-8">
            <Routes>
              <Route path="/login" element={<Login />} />
              <Route path="/dashboard" element={<Dashboard />} />
              <Route path="/accounts/*" element={<Accounts />} />
              <Route path="/models/*" element={<Models />} />
              <Route path="/apikeys" element={<ApiKeys />} />
              <Route path="/proxy-providers" element={<ProxyProviders />} />
              <Route path="/docs" element={<Docs />} />
              <Route path="/logs" element={<Logs />} />
              <Route path="/settings" element={<Settings />} />
              <Route path="/system/update" element={<SystemUpdate />} />
              <Route path="/" element={<Navigate to="/dashboard" replace />} />
              <Route path="*" element={<Navigate to="/dashboard" replace />} />
            </Routes>
          </main>
          <Footer />
        </div>

        {/* Connect Modal */}
        <Modal
          title={
            <div className="flex items-center gap-2 pb-2 border-b border-slate-100">
              <Icon icon="solar:lock-keyhole-line-duotone" className="text-xl text-emerald-600" />
              <span className="font-bold text-slate-800 text-lg">Connect Kiro Account</span>
            </div>
          }
          open={isModalOpen}
          onCancel={closeModal}
          footer={null}
          destroyOnHidden
          width={500}
        >
          <div style={{ display: !deviceCodeData ? 'block' : 'none' }}>
            <Form
              form={form}
              layout="vertical"
              onFinish={handleConnectSubmit}
              initialValues={{ email: '' }}
              className="mt-4"
            >
              <Form.Item label={<span className="font-semibold text-slate-700">Phương thức kết nối</span>}>
                <Select
                  value={authMethod}
                  onChange={(val) => {
                    setAuthMethod(val);
                    form.resetFields(['data']);
                  }}
                  className="w-full"
                  options={[
                    { value: 'web', label: 'AWS SSO / Builder ID (Đề xuất)' },
                    { value: 'api_key', label: 'Kiro API Key' },
                    { value: 'token', label: 'Refresh Token' },
                    { value: 'json', label: 'Import CLIProxyAPI JSON' }
                  ]}
                />
              </Form.Item>

              <Form.Item
                name="email"
                label={
                  <div className="flex justify-between items-center w-full">
                    <span className="font-semibold text-slate-700">Tên gợi nhớ</span>
                  </div>
                }
              >
                <Input
                  placeholder={`Account ${accounts.length + 1}`}
                  prefix={<Icon icon="solar:letter-linear" className="text-slate-400" />}
                />
              </Form.Item>

              {authMethod !== 'web' && (
                <Form.Item
                  name="data"
                  label={<span className="font-semibold text-slate-700">Dữ liệu xác thực</span>}
                  rules={[{ required: true, message: 'Vui lòng nhập dữ liệu token/key xác thực!' }]}
                >
                  <Input.TextArea
                    rows={4}
                    placeholder={
                      authMethod === 'api_key' ? 'Dán API Key dài hạn vào đây...' :
                      authMethod === 'token' ? 'Dán refresh token lấy từ IDE (aor...)...' :
                      'Dán toàn bộ nội dung JSON xác thực từ Microsoft/CLIProxyAPI vào đây...'
                    }
                  />
                </Form.Item>
              )}

              <div className="flex justify-end gap-2 mt-6 pt-4 border-t border-slate-100">
                <Button onClick={closeModal}>Hủy</Button>
                <Button
                  type="primary"
                  htmlType="submit"
                  className="bg-emerald-600 hover:bg-emerald-700"
                  loading={submitting}
                >
                  {authMethod === 'web' ? 'Bắt đầu đăng nhập SSO' : 'Kết nối'}
                </Button>
              </div>
            </Form>
          </div>
          {deviceCodeData && (
            <div className="py-6 text-center">
              <Icon icon="solar:clock-circle-line-duotone" className="text-5xl text-amber-500 animate-spin mb-4" />
              <Title level={4} style={{ margin: '0 0 8px 0' }} className="text-slate-800 font-bold">Xác nhận trên AWS</Title>
              <Paragraph className="text-slate-500 text-sm max-w-sm mx-auto">
                Hãy truy cập liên kết AWS và điền mã code xác nhận dưới đây để hoàn tất đăng nhập.
              </Paragraph>

              <div className="bg-slate-50 border border-slate-150 py-3 px-6 rounded-xl inline-block my-4">
                <Text className="text-3xl font-bold tracking-widest text-emerald-600 font-mono select-all">
                  {deviceCodeData.userCode}
                </Text>
              </div>

              <div className="mt-4">
                <Button
                  type="primary"
                  size="large"
                  className="bg-emerald-600 hover:bg-emerald-700 font-bold"
                  icon={<Icon icon="solar:link-round-bold" className="align-middle inline-block mr-1" />}
                  href={deviceCodeData.verificationUriComplete}
                  target="_blank"
                >
                  Mở trang liên kết AWS
                </Button>
              </div>

              <div className="mt-6 pt-6 border-t border-slate-100 flex flex-col items-center">
                <Text type="secondary" className="text-xs">
                  Đang chờ bạn cấp quyền xác thực trên trình duyệt...
                </Text>
                <Button type="text" danger className="mt-3" onClick={closeModal}>
                  Hủy liên kết AWS
                </Button>
              </div>
            </div>
          )}
        </Modal>
      </div>
    </Router>
  );
}
