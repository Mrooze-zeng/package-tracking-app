import { invoke } from '@tauri-apps/api/core';
import type { ApiSettings, QueryResponse } from '../types/tracking';

export function isTauriRuntime(): boolean {
  return (
    typeof window !== 'undefined' &&
    ('__TAURI_INTERNALS__' in window || '__TAURI__' in window)
  );
}

export async function queryShipmentViaBridge(params: {
  trackingNumber: string;
  carrierCode: string;
  phoneLast4?: string;
  config: ApiSettings;
}): Promise<QueryResponse> {
  if (params.config.provider === 'demo') {
    throw new Error('DEMO_MODE');
  }

  if (isTauriRuntime()) {
    return invoke<QueryResponse>('query_shipment', {
      req: {
        trackingNumber: params.trackingNumber,
        carrierCode: params.carrierCode,
        phoneLast4: params.phoneLast4 || null,
        config: {
          provider: params.config.provider,
          kuaidi100Customer: params.config.kuaidi100Customer || null,
          kuaidi100Key: params.config.kuaidi100Key || null,
          kdniaoBusinessId: params.config.kdniaoBusinessId || null,
          kdniaoAppKey: params.config.kdniaoAppKey || null,
          customEndpoint: params.config.customEndpoint || null,
          customApiKey: params.config.customApiKey || null,
        },
      },
    });
  }

  // Web 浏览器预览模式下，仅允许请求自定义 CORS 接口（快递100/快递鸟需要 Tauri Rust 后端避免密钥暴露与跨域）
  if (params.config.provider === 'custom' && params.config.customEndpoint.trim()) {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (params.config.customApiKey.trim()) {
      headers.Authorization = `Bearer ${params.config.customApiKey.trim()}`;
    }
    const resp = await fetch(params.config.customEndpoint.trim(), {
      method: 'POST',
      headers,
      body: JSON.stringify({
        trackingNumber: params.trackingNumber,
        carrierCode: params.carrierCode,
        phoneLast4: params.phoneLast4,
      }),
    });
    if (!resp.ok) {
      throw new Error(`自定义接口返回 HTTP ${resp.status}`);
    }
    const data = (await resp.json()) as QueryResponse;
    return data;
  }

  throw new Error(
    '当前处于浏览器预览模式。快递100 / 快递鸟官方签名请求需在 Tauri 桌面/移动 App 运行时中通过 Rust 后端安全发起（避免跨域与密钥泄露）。'
  );
}
