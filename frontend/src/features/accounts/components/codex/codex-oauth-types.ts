export type Stage = 'intro' | 'browser' | 'device' | 'success' | 'error';
export type Method = 'browser' | 'device' | null;

export interface FlowData {
  flow_id: string;
  method: string;
  authorization_url?: string;
  callback_url?: string;
  verification_url?: string;
  user_code?: string;
  device_auth_id?: string;
  interval_seconds?: number;
  expires_in_seconds?: number;
}
