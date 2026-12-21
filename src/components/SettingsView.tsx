import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Database,
  Download,
  Globe,
  Map,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Terminal,
} from 'lucide-react';
import type { ApiSettings, MapTileMode, ProviderType } from '../types/tracking';
import { isTauriRuntime } from '../services/tauriBridge';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

interface SettingsViewProps {
  settings: ApiSettings;
  onChange: (next: ApiSettings) => void;
  onResetDemo: () => void;
  onExportJson: () => void;
}

const PROVIDER_OPTIONS: {
  id: ProviderType;
  name: string;
  desc: string;
  tag: string;
}[] = [
  {
    id: 'demo',
    name: '内置演示模式',
    desc: '无需 API Key，开箱体验多省路径地图、时间轴与取件码流程',
    tag: '推荐预览',
  },
  {
    id: 'kuaidi100',
    name: '快递100 开放接口',
    desc: '实时查询 API，由 Tauri Rust 后端完成 MD5 签名，支持顺丰/中通/京东等',
    tag: '主流商用',
  },
  {
    id: 'kdniao',
    name: '快递鸟 开放接口',
    desc: '即时查询 API（RequestType 1002），Rust 后端自动生成 DataSign',
    tag: '免费额度',
  },
  {
    id: 'custom',
    name: '自定义聚合代理',
    desc: '对接自建后端、阿里云市场或聚合数据转发接口（POST JSON）',
    tag: '高可扩展',
  },
];

const TILE_OPTIONS: { id: MapTileMode; name: string; desc: string }[] = [
  { id: 'amap', name: '高德地图底图', desc: '国内访问流畅、中文地名清晰' },
  { id: 'osm', name: 'OpenStreetMap', desc: '全球开源底图，无需国内 Key' },
  { id: 'schematic', name: '离线拓扑示意图', desc: '零网络依赖，纯矢量城市路线图' },
];

export const SettingsView: React.FC<SettingsViewProps> = ({
  settings,
  onChange,
  onResetDemo,
  onExportJson,
}) => {
  const inTauri = isTauriRuntime();
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [pwaInstalled, setPwaInstalled] = useState(
    () =>
      typeof window !== 'undefined' &&
      window.matchMedia('(display-mode: standalone)').matches
  );

  useEffect(() => {
    if (inTauri) return;
    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };
    const onInstalled = () => {
      setPwaInstalled(true);
      setInstallPrompt(null);
    };
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, [inTauri]);

  const handleInstallPwa = async () => {
    if (!installPrompt) return;
    await installPrompt.prompt();
    const { outcome } = await installPrompt.userChoice;
    if (outcome === 'accepted') {
      setPwaInstalled(true);
    }
    setInstallPrompt(null);
  };

  const update = <K extends keyof ApiSettings>(key: K, value: ApiSettings[K]) => {
    onChange({ ...settings, [key]: value });
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6 p-4 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">开放接口与地图设置</h1>
          <p className="mt-1 text-sm text-slate-500">
            配置快递聚合 API 密钥、地图底图模式与本地数据备份
          </p>
        </div>

        <div
          className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
            inTauri
              ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200'
              : 'bg-blue-50 text-blue-700 ring-1 ring-blue-200'
          }`}
        >
          {inTauri ? (
            <>
              <ShieldCheck className="h-3.5 w-3.5" />
              Tauri 原生后端已就绪
            </>
          ) : (
            <>
              <Globe className="h-3.5 w-3.5" />
              浏览器预览模式
            </>
          )}
        </div>
      </div>

      {/* 快递数据源选择 */}
      <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
        <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
          <Database className="h-4 w-4 text-blue-600" />
          快递查询开放接口适配器
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {PROVIDER_OPTIONS.map((opt) => {
            const active = settings.provider === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => update('provider', opt.id)}
                className={`flex flex-col items-start rounded-xl border p-3.5 text-left transition ${
                  active
                    ? 'border-blue-500 bg-blue-50/70 ring-2 ring-blue-500/15'
                    : 'border-slate-200 bg-white hover:border-slate-300'
                }`}
              >
                <div className="flex w-full items-center justify-between gap-2">
                  <span className="text-sm font-bold text-slate-900">{opt.name}</span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                      active
                        ? 'bg-blue-600 text-white'
                        : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {opt.tag}
                  </span>
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-500">
                  {opt.desc}
                </p>
              </button>
            );
          })}
        </div>

        {settings.provider === 'kuaidi100' && (
          <div className="mt-3 space-y-3 rounded-xl bg-slate-50 p-3.5">
            <div className="text-xs font-semibold text-slate-700">
              快递100 凭证配置（poll.kuaidi100.com）
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <input
                type="text"
                value={settings.kuaidi100Customer}
                onChange={(e) => update('kuaidi100Customer', e.target.value)}
                placeholder="Customer ID"
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 font-mono text-xs outline-none focus:border-blue-500"
              />
              <input
                type="password"
                value={settings.kuaidi100Key}
                onChange={(e) => update('kuaidi100Key', e.target.value)}
                placeholder="授权 Key"
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 font-mono text-xs outline-none focus:border-blue-500"
              />
            </div>
          </div>
        )}

        {settings.provider === 'kdniao' && (
          <div className="mt-3 space-y-3 rounded-xl bg-slate-50 p-3.5">
            <div className="text-xs font-semibold text-slate-700">
              快递鸟凭证配置（api.kdniao.com）
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <input
                type="text"
                value={settings.kdniaoBusinessId}
                onChange={(e) => update('kdniaoBusinessId', e.target.value)}
                placeholder="EBusinessID"
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 font-mono text-xs outline-none focus:border-blue-500"
              />
              <input
                type="password"
                value={settings.kdniaoAppKey}
                onChange={(e) => update('kdniaoAppKey', e.target.value)}
                placeholder="AppKey"
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 font-mono text-xs outline-none focus:border-blue-500"
              />
            </div>
          </div>
        )}

        {settings.provider === 'custom' && (
          <div className="mt-3 space-y-3 rounded-xl bg-slate-50 p-3.5">
            <div className="text-xs font-semibold text-slate-700">
              自定义聚合 API 地址（POST JSON）
            </div>
            <input
              type="url"
              value={settings.customEndpoint}
              onChange={(e) => update('customEndpoint', e.target.value)}
              placeholder="https://your-api.example.com/v1/tracking/query"
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 font-mono text-xs outline-none focus:border-blue-500"
            />
            <input
              type="password"
              value={settings.customApiKey}
              onChange={(e) => update('customApiKey', e.target.value)}
              placeholder="Bearer Token（可选）"
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 font-mono text-xs outline-none focus:border-blue-500"
            />
          </div>
        )}
      </section>

      {/* 地图底图 */}
      <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
        <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
          <Map className="h-4 w-4 text-blue-600" />
          路径地图底图模式
        </div>
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
          {TILE_OPTIONS.map((opt) => {
            const active = settings.mapTileMode === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => update('mapTileMode', opt.id)}
                className={`rounded-xl border p-3 text-left transition ${
                  active
                    ? 'border-blue-500 bg-blue-50/70 ring-2 ring-blue-500/15'
                    : 'border-slate-200 hover:border-slate-300'
                }`}
              >
                <div className="flex items-center justify-between text-xs font-bold text-slate-900">
                  <span>{opt.name}</span>
                  {active && <CheckCircle2 className="h-3.5 w-3.5 text-blue-600" />}
                </div>
                <p className="mt-1 text-[11px] text-slate-500">{opt.desc}</p>
              </button>
            );
          })}
        </div>
      </section>

      {/* PWA 安装提示（仅 Web 浏览器环境显示） */}
      {!inTauri && (
        <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-blue-200 bg-blue-50/60 p-4 sm:p-5">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-600 text-white">
              <Smartphone className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                {pwaInstalled ? '已作为 PWA 独立应用运行' : '安装为 PWA 桌面 / 手机应用'}
              </h3>
              <p className="mt-0.5 text-xs text-slate-600">
                {pwaInstalled
                  ? '离线缓存与地图瓦片缓存已启用，支持无网查看历史包裹与离线拓扑图。'
                  : '支持添加到桌面或手机主屏幕；iOS Safari 请点击底部分享按钮 →「添加到主屏幕」。'}
              </p>
            </div>
          </div>
          {!pwaInstalled && installPrompt && (
            <button
              type="button"
              onClick={handleInstallPwa}
              className="shrink-0 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-blue-700"
            >
              立即安装 PWA
            </button>
          )}
        </section>
      )}

      {/* 多平台打包提示 */}
      <section className="space-y-2.5 rounded-2xl border border-slate-200 bg-slate-900 p-4 text-slate-100 sm:p-5">
        <div className="flex items-center gap-2 text-sm font-bold">
          <Terminal className="h-4 w-4 text-sky-400" />
          多平台构建命令（Tauri v2 + PWA）
        </div>
        <div className="space-y-1.5 font-mono text-xs text-slate-300">
          <div><span className="text-sky-400">$</span> npm run build:pwa <span className="text-slate-500"># 打包 PWA 静态站点（dist/）</span></div>
          <div><span className="text-sky-400">$</span> npm run preview:pwa <span className="text-slate-500"># 本地预览 PWA 与离线缓存</span></div>
          <div><span className="text-sky-400">$</span> npm run tauri:dev <span className="text-slate-500"># 桌面端联调</span></div>
          <div><span className="text-sky-400">$</span> npm run tauri:build <span className="text-slate-500"># Windows / macOS / Linux 安装包</span></div>
          <div><span className="text-sky-400">$</span> npm run tauri:android:init && npm run tauri:android:build <span className="text-slate-500"># Android APK/AAB</span></div>
          <div><span className="text-sky-400">$</span> npm run tauri:ios:init && npm run tauri:ios:build <span className="text-slate-500"># iOS (需 macOS + Xcode)</span></div>
        </div>
      </section>

      {/* 数据管理 */}
      <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
        <div>
          <h3 className="text-sm font-bold text-slate-900">本地包裹数据管理</h3>
          <p className="mt-0.5 text-xs text-slate-500">
            数据保存在本地设备，可随时导出备份或恢复默认演示包裹
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onExportJson}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
          >
            <Download className="h-3.5 w-3.5" />
            导出 JSON
          </button>
          <button
            type="button"
            onClick={onResetDemo}
            className="inline-flex items-center gap-1.5 rounded-xl bg-slate-100 px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-200"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            恢复演示数据
          </button>
        </div>
      </section>
    </div>
  );
};
