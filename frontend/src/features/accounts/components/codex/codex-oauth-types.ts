export type Stage = 'intro' | 'browser' | 'success' | 'error';
export type Method = 'browser' | null;

export interface FlowData {
  flow_id: string;
  method: string;
  authorization_url?: string;
  callback_url?: string;
  interval_seconds?: number;
  expires_in_seconds?: number;
}
