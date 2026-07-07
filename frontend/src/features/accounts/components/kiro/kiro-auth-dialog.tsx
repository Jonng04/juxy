import type { FormInstance } from 'antd';
import { Alert, Button, Card, Form, Input, Modal, Select, Typography } from 'antd';
import { Icon } from '@iconify/react';

const { Text } = Typography;

type BuilderSession = {
  userCode: string;
  verificationUri: string;
};

type IamSession = Record<string, unknown>;

type KiroAuthDialogProps = {
  open: boolean;
  form: FormInstance;
  authMethod: string;
  setAuthMethod: (value: string) => void;
  authBusy: boolean;
  builderSession: BuilderSession | null;
  setBuilderSession: (value: BuilderSession | null) => void;
  iamSession: IamSession | null;
  setIamSession: (value: IamSession | null) => void;
  onClose: () => void;
  onBuilderStart: () => void;
  onBuilderPoll: () => void;
  onIamStart: () => void;
  onIamComplete: () => void;
  onSsoImport: () => void;
  onLocalImport: () => void;
  onCredentialsImport: () => void;
  onCookieImport: () => void;
};

export function KiroAuthDialog({
  open,
  form,
  authMethod,
  setAuthMethod,
  authBusy,
  builderSession,
  setBuilderSession,
  iamSession,
  setIamSession,
  onClose,
  onBuilderStart,
  onBuilderPoll,
  onIamStart,
  onIamComplete,
  onSsoImport,
  onLocalImport,
  onCredentialsImport,
  onCookieImport,
}: KiroAuthDialogProps) {
  return (
<Modal
  title="Thêm tài khoản Kiro"
  open={open}
  forceRender
  width={760}
  onCancel={onClose}
  footer={null}
>
  <Form form={form} layout="vertical" initialValues={{ region: 'us-east-1' }}>
    <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mb-5">
      {[
        { key: 'builderid', icon: 'solar:user-id-line-duotone', title: 'Builder ID', desc: 'Device code login.' },
        { key: 'iam', icon: 'solar:key-minimalistic-square-2-line-duotone', title: 'IAM Identity Center', desc: 'Start URL → callback.' },
        { key: 'sso', icon: 'solar:shield-keyhole-minimalistic-line-duotone', title: 'SSO Token', desc: 'Import bearer token.' },
        { key: 'local', icon: 'solar:folder-with-files-line-duotone', title: 'Local Cache', desc: 'Dán token/client JSON.' },
        { key: 'credentials', icon: 'solar:code-file-line-duotone', title: 'Credentials JSON', desc: 'Import JSON or batch lines.' },
        { key: 'cookie', icon: 'lucide:cookie', title: 'Cookie Refresh', desc: 'Google/GitHub refresh token.' },
      ].map((item) => (
        <button
          key={item.key}
          type="button"
          onClick={() => { setAuthMethod(item.key); setBuilderSession(null); setIamSession(null); }}
          className={`text-left rounded-2xl border p-4 transition-all ${authMethod === item.key ? 'border-emerald-500 bg-emerald-50' : 'border-slate-200 bg-white hover:border-emerald-300 hover:bg-slate-50'}`}
        >
          <div className="w-10 h-10 rounded-xl bg-white border border-slate-200 flex items-center justify-center mb-3 text-emerald-600">
            <Icon icon={item.icon} className="text-xl" />
          </div>
          <div className="font-bold text-slate-800">{item.title}</div>
          <div className="text-xs text-slate-500 mt-1 leading-5">{item.desc}</div>
        </button>
      ))}
    </div>

    {authMethod === 'builderid' && (
      <div className="rounded-2xl border border-slate-200 p-5 bg-linear-to-br from-white to-emerald-50/40">
        <Text className="block text-slate-600 mb-4">Builder ID dùng device login: bấm bắt đầu, mở URL, nhập code, rồi bấm kiểm tra hoàn tất.</Text>
        {!builderSession ? (
          <>
            <Form.Item name="region" label="Region">
              <Input placeholder="us-east-1" />
            </Form.Item>
            <div className="flex justify-end gap-2">
              <Button disabled={authBusy} onClick={onClose}>Hủy</Button>
              <Button type="primary" className="bg-emerald-600" loading={authBusy} onClick={onBuilderStart}>Bắt đầu đăng nhập</Button>
            </div>
          </>
        ) : (
          <>
            <Card size="small" className="bg-white border-emerald-200 mb-4">
              <Text type="secondary">Mã xác minh</Text>
              <div className="text-3xl font-bold tracking-widest text-emerald-700 my-2">{builderSession.userCode}</div>
              <Text copyable className="font-mono text-xs">{builderSession.verificationUri}</Text>
            </Card>
            <Form.Item name="email" label="Tên hiển thị / Email (để trống sẽ tự động lấy)"><Input placeholder="Chưa nhập (tự động lấy)" /></Form.Item>
            <div className="flex justify-end gap-2">
              <Button disabled={authBusy} onClick={() => window.open(builderSession.verificationUri, '_blank')}>Mở trang login</Button>
              <Button type="primary" className="bg-emerald-600" loading={authBusy} onClick={onBuilderPoll}>Tôi đã đăng nhập xong</Button>
            </div>
          </>
        )}
      </div>
    )}

    {authMethod === 'iam' && (
      <div className="rounded-2xl border border-slate-200 p-5 bg-linear-to-br from-white to-violet-50/40">
        <Text className="block text-slate-600 mb-4">IAM SSO: nhập Start URL, mở login URL, sau đó dán callback URL có code.</Text>
        <Form.Item name="startUrl" label="Start URL" rules={[{ required: true, message: 'Nhập Start URL' }]}>
          <Input placeholder="https://xxx.awsapps.com/start" />
        </Form.Item>
        <Form.Item name="region" label="Region"><Input placeholder="us-east-1" /></Form.Item>
        {!iamSession ? (
          <div className="flex justify-end gap-2">
            <Button disabled={authBusy} onClick={onClose}>Hủy</Button>
            <Button type="primary" className="bg-violet-600" loading={authBusy} onClick={onIamStart}>Tạo login URL</Button>
          </div>
        ) : (
          <>
            <Alert message="Login URL đã được tạo" type="success" showIcon className="mb-4" />
            <Form.Item name="callbackUrl" label="Callback URL" rules={[{ required: true, message: 'Dán callback URL' }]}>
              <Input placeholder="https://.../callback?code=..." />
            </Form.Item>
            <Form.Item name="email" label="Email hiển thị (tuỳ chọn)"><Input placeholder="Email gợi nhớ" /></Form.Item>
            <div className="flex justify-end gap-2">
              <Button disabled={authBusy} onClick={onClose}>Hủy</Button>
              <Button type="primary" className="bg-violet-600" loading={authBusy} onClick={onIamComplete}>Hoàn tất</Button>
            </div>
          </>
        )}
      </div>
    )}

    {authMethod === 'sso' && (
      <div className="rounded-2xl border border-slate-200 p-5 bg-linear-to-br from-white to-amber-50/40">
        <Text className="block text-slate-600 mb-4">Dán bearer token từ SSO vào đây.</Text>
        <Form.Item name="bearerToken" label="Bearer Token" rules={[{ required: true, message: 'Nhập bearer token' }]}>
          <Input.TextArea rows={4} placeholder="x-amz-sso_authn..." />
        </Form.Item>
        <Form.Item name="region" label="Region"><Input placeholder="us-east-1" /></Form.Item>
        <Form.Item name="email" label="Email hiển thị (tuỳ chọn)"><Input placeholder="Email gợi nhớ" /></Form.Item>
        <div className="flex justify-end gap-2">
          <Button disabled={authBusy} onClick={onClose}>Hủy</Button>
          <Button type="primary" className="bg-amber-600" loading={authBusy} onClick={onSsoImport}>Import token</Button>
        </div>
      </div>
    )}

    {authMethod === 'local' && (
      <div className="rounded-2xl border border-slate-200 p-5 bg-linear-to-br from-white to-cyan-50/40 space-y-4">
        <Text className="block text-slate-600">Nhập file/token JSON local cache.</Text>
        <Form.Item name="localProvider" label="Provider" initialValue="BuilderId">
          <Select
            options={[
              { value: 'BuilderId', label: 'Builder ID' },
              { value: 'Enterprise', label: 'Enterprise' },
              { value: 'Google', label: 'Google' },
              { value: 'Github', label: 'Github' },
            ]}
          />
        </Form.Item>
        <Form.Item name="localTokenJson" label="Token JSON" rules={[{ required: true, message: 'Nhập token JSON' }]}>
          <Input.TextArea rows={4} placeholder='{"refreshToken":"...","accessToken":"..."}' />
        </Form.Item>
        <Form.Item name="localClientJson" label="Client JSON">
          <Input.TextArea rows={4} placeholder='{"clientId":"...","clientSecret":"..."}' />
        </Form.Item>
        <Form.Item name="email" label="Email hiển thị (tuỳ chọn)"><Input placeholder="Email gợi nhớ" /></Form.Item>
        <div className="flex justify-end gap-2">
          <Button disabled={authBusy} onClick={onClose}>Hủy</Button>
          <Button type="primary" className="bg-cyan-600" loading={authBusy} onClick={onLocalImport}>Import</Button>
        </div>
      </div>
    )}

    {authMethod === 'credentials' && (
      <div className="rounded-2xl border border-slate-200 p-5 bg-linear-to-br from-white to-slate-50">
        <Text className="block text-slate-600 mb-4">Import JSON hoặc batch lines.</Text>
        <Form.Item name="credentialsRaw" label="Credentials JSON / Lines" rules={[{ required: true, message: 'Nhập credentials' }]}>
          <Input.TextArea rows={6} placeholder='[{"refreshToken":"xxx","provider":"BuilderID"}] or email----password----refreshToken----clientId----clientSecret' />
        </Form.Item>
        <div className="flex justify-end gap-2">
          <Button disabled={authBusy} onClick={onClose}>Hủy</Button>
          <Button type="primary" className="bg-slate-700" loading={authBusy} onClick={onCredentialsImport}>Import</Button>
        </div>
      </div>
    )}

    {authMethod === 'cookie' && (
      <div className="rounded-2xl border border-slate-200 p-5 bg-linear-to-br from-white to-orange-50/40 space-y-4">
        <Text className="block text-slate-600 mb-4">Nhập refresh token Google/GitHub.</Text>
        <Form.Item name="cookieProvider" label="Provider" initialValue="Google">
          <Select options={[{ value: 'Google', label: 'Google' }, { value: 'Github', label: 'Github' }]} />
        </Form.Item>
        <Form.Item name="cookieRefreshToken" label="Refresh Token" rules={[{ required: true, message: 'Nhập refresh token' }]}>
          <Input.TextArea rows={4} placeholder="refresh token..." />
        </Form.Item>
        <Form.Item name="email" label="Email hiển thị (tuỳ chọn)"><Input placeholder="Email gợi nhớ" /></Form.Item>
        <div className="flex justify-end gap-2">
          <Button disabled={authBusy} onClick={onClose}>Hủy</Button>
          <Button type="primary" className="bg-orange-600" loading={authBusy} onClick={onCookieImport}>Import</Button>
        </div>
      </div>
    )}
  </Form>
</Modal>
  );
}
