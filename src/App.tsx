import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Package,
  PackageCheck,
  Plus,
  Search,
  Settings,
  Truck,
} from 'lucide-react';
import { DEMO_PARCELS } from './data/mockParcels';
import type { ApiSettings, ParcelItem, TrackingStatus } from './types/tracking';
import { ParcelCard } from './components/ParcelCard';
import { ParcelDetailView } from './components/ParcelDetailView';
import { PickupCenterView } from './components/PickupCenterView';
import { SettingsView } from './components/SettingsView';
import { AddParcelModal } from './components/AddParcelModal';
import { queryShipmentViaBridge } from './services/tauriBridge';
import {
  extractPickupInfo,
  formatNow,
  mapProviderStateToStatus,
  normalizeRawEvents,
} from './services/trackingParser';

type NavTab = 'parcels' | 'pickup' | 'settings';
type FilterTab = 'all' | TrackingStatus;

const STORAGE_PARCELS_KEY = 'kuaidihub_parcels_v1';
const STORAGE_SETTINGS_KEY = 'kuaidihub_settings_v1';

const DEFAULT_SETTINGS: ApiSettings = {
  provider: 'demo',
  kuaidi100Customer: '',
  kuaidi100Key: '',
  kdniaoBusinessId: '',
  kdniaoAppKey: '',
  customEndpoint: '',
  customApiKey: '',
  mapTileMode: 'amap',
};

function loadInitialParcels(): ParcelItem[] {
  try {
    const raw = localStorage.getItem(STORAGE_PARCELS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as ParcelItem[];
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {
    // ignore storage errors
  }
  return DEMO_PARCELS;
}

function loadInitialSettings(): ApiSettings {
  try {
    const raw = localStorage.getItem(STORAGE_SETTINGS_KEY);
    if (raw) {
      return { ...DEFAULT_SETTINGS, ...(JSON.parse(raw) as Partial<ApiSettings>) };
    }
  } catch {
    // ignore storage errors
  }
  return DEFAULT_SETTINGS;
}

export const App: React.FC = () => {
  const [navTab, setNavTab] = useState<NavTab>('parcels');
  const [parcels, setParcels] = useState<ParcelItem[]>(loadInitialParcels);
  const [settings, setSettings] = useState<ApiSettings>(loadInitialSettings);
  const [selectedId, setSelectedId] = useState<string | null>(
    () => loadInitialParcels()[0]?.id ?? null
  );
  const [mobileDetailOpen, setMobileDetailOpen] = useState(false);
  const [filterTab, setFilterTab] = useState<FilterTab>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [refreshingId, setRefreshingId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_PARCELS_KEY, JSON.stringify(parcels));
    } catch {
      // ignore
    }
  }, [parcels]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_SETTINGS_KEY, JSON.stringify(settings));
    } catch {
      // ignore
    }
  }, [settings]);

  const showToast = (msg: string) => {
    setToast(msg);
    window.clearTimeout((window as unknown as { __khToast?: number }).__khToast);
    (window as unknown as { __khToast?: number }).__khToast = window.setTimeout(
      () => setToast(null),
      2400
    );
  };

  const handleCopy = async (text: string, label = '内容') => {
    try {
      await navigator.clipboard.writeText(text);
      showToast(`已复制${label}：${text}`);
    } catch {
      showToast(`${label}：${text}`);
    }
  };

  const stats = useMemo(() => {
    const awaiting = parcels.filter((p) => p.status === 'awaiting_pickup').length;
    const transit = parcels.filter(
      (p) => p.status === 'in_transit' || p.status === 'collected'
    ).length;
    const delivering = parcels.filter((p) => p.status === 'out_for_delivery').length;
    const exception = parcels.filter((p) => p.status === 'exception').length;
    const delivered = parcels.filter((p) => p.status === 'delivered').length;
    return { awaiting, transit, delivering, exception, delivered };
  }, [parcels]);

  const filteredParcels = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return parcels.filter((p) => {
      if (filterTab !== 'all' && p.status !== filterTab) return false;
      if (!q) return true;
      return (
        p.title.toLowerCase().includes(q) ||
        p.trackingNumber.toLowerCase().includes(q) ||
        p.carrierName.toLowerCase().includes(q) ||
        (p.pickup?.pickupCode || '').toLowerCase().includes(q)
      );
    });
  }, [parcels, filterTab, searchQuery]);

  const selectedParcel = useMemo(
    () => parcels.find((p) => p.id === selectedId) ?? filteredParcels[0] ?? null,
    [parcels, selectedId, filteredParcels]
  );

  const handleSelectParcel = (parcel: ParcelItem) => {
    setSelectedId(parcel.id);
    setNavTab('parcels');
    setMobileDetailOpen(true);
  };

  const handleAdded = (parcel: ParcelItem) => {
    setParcels((prev) => [parcel, ...prev]);
    setSelectedId(parcel.id);
    setNavTab('parcels');
    setFilterTab('all');
    showToast(`已添加：${parcel.title}`);
  };

  const handleDelete = (id: string) => {
    setParcels((prev) => {
      const next = prev.filter((p) => p.id !== id);
      if (selectedId === id) {
        setSelectedId(next[0]?.id ?? null);
        setMobileDetailOpen(false);
      }
      return next;
    });
    showToast('已删除该包裹');
  };

  const handleTogglePickedUp = (parcel: ParcelItem) => {
    const now = formatNow();
    setParcels((prev) =>
      prev.map((item) => {
        if (item.id !== parcel.id) return item;
        const currentlyDone =
          item.status === 'delivered' || item.pickup?.isPickedUp === true;
        if (currentlyDone) {
          return {
            ...item,
            status: item.pickup?.pickupCode ? 'awaiting_pickup' : 'out_for_delivery',
            estimatedDelivery: item.pickup?.pickupCode ? '待领取' : '派送中',
            pickup: item.pickup
              ? { ...item.pickup, isPickedUp: false, pickedUpAt: undefined }
              : undefined,
          };
        }
        return {
          ...item,
          status: 'delivered',
          estimatedDelivery: '已领取',
          pickup: {
            stationName: item.pickup?.stationName || '本人签收 / 自提点',
            pickupCode: item.pickup?.pickupCode,
            lockerDoor: item.pickup?.lockerDoor,
            address: item.pickup?.address,
            arrivedAt: item.pickup?.arrivedAt || now,
            isPickedUp: true,
            pickedUpAt: now,
            receiverName: item.pickup?.receiverName || '已手动确认领取',
          },
        };
      })
    );
    showToast(
      parcel.status === 'delivered' || parcel.pickup?.isPickedUp
        ? '已撤回为待领取状态'
        : '已标记为已领取'
    );
  };

  const handleUpdatePickup = (
    id: string,
    patch: { stationName: string; pickupCode: string; lockerDoor: string; address: string }
  ) => {
    setParcels((prev) =>
      prev.map((item) => {
        if (item.id !== id) return item;
        const hasCode = Boolean(patch.pickupCode);
        return {
          ...item,
          status:
            item.status === 'delivered'
              ? 'delivered'
              : hasCode
                ? 'awaiting_pickup'
                : item.status,
          pickup: {
            stationName: patch.stationName,
            pickupCode: patch.pickupCode || undefined,
            lockerDoor: patch.lockerDoor || undefined,
            address: patch.address || undefined,
            arrivedAt: item.pickup?.arrivedAt || formatNow(),
            isPickedUp: item.pickup?.isPickedUp ?? false,
            pickedUpAt: item.pickup?.pickedUpAt,
            receiverName: item.pickup?.receiverName,
          },
        };
      })
    );
    showToast('已更新取件信息');
  };

  const handleRefresh = async (parcel: ParcelItem) => {
    setRefreshingId(parcel.id);
    try {
      if (settings.provider === 'demo') {
        await new Promise((r) => setTimeout(r, 450));
        setParcels((prev) =>
          prev.map((p) => (p.id === parcel.id ? { ...p, lastSyncedAt: formatNow() } : p))
        );
        showToast('演示数据已同步至最新时间');
        return;
      }

      const resp = await queryShipmentViaBridge({
        trackingNumber: parcel.trackingNumber,
        carrierCode: parcel.carrierCode,
        phoneLast4: parcel.phoneLast4,
        config: settings,
      });

      if (!resp.ok) {
        throw new Error(resp.message || '接口返回失败');
      }

      const events = normalizeRawEvents(resp.events);
      const status = mapProviderStateToStatus(resp.stateCode, events);
      const pickup = extractPickupInfo(events, parcel.pickup);
      const cityEvents = events.filter((ev) => ev.city);

      setParcels((prev) =>
        prev.map((p) =>
          p.id === parcel.id
            ? {
                ...p,
                status,
                events: events.length > 0 ? events : p.events,
                pickup,
                originCity: cityEvents[cityEvents.length - 1]?.city || p.originCity,
                destinationCity: cityEvents[0]?.city || p.destinationCity,
                lastSyncedAt: formatNow(),
                source: settings.provider,
              }
            : p
        )
      );
      showToast('已从开放接口刷新最新轨迹');
    } catch (err) {
      showToast(err instanceof Error ? err.message : '刷新失败');
    } finally {
      setRefreshingId(null);
    }
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(parcels, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `kuaidi-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('已导出 JSON 备份文件');
  };

  const handleResetDemo = () => {
    setParcels(DEMO_PARCELS);
    setSelectedId(DEMO_PARCELS[0].id);
    showToast('已恢复默认演示数据');
  };

  const navItems: { id: NavTab; label: string; icon: React.FC<{ className?: string }>; badge?: number }[] = [
    { id: 'parcels', label: '快递总览', icon: Package },
    { id: 'pickup', label: '取件中心', icon: PackageCheck, badge: stats.awaiting },
    { id: 'settings', label: '接口设置', icon: Settings },
  ];

  const filterChips: { id: FilterTab; label: string; count: number }[] = [
    { id: 'all', label: '全部', count: parcels.length },
    { id: 'awaiting_pickup', label: '待取件', count: stats.awaiting },
    { id: 'out_for_delivery', label: '派送中', count: stats.delivering },
    { id: 'in_transit', label: '运输中', count: stats.transit },
    { id: 'exception', label: '异常', count: stats.exception },
    { id: 'delivered', label: '已领取', count: stats.delivered },
  ];

  return (
    <div className="flex h-full w-full flex-col bg-slate-50 lg:flex-row">
      {/* 桌面端左侧导航栏 */}
      <aside className="hidden w-60 shrink-0 flex-col border-r border-slate-200 bg-white lg:flex">
        <div className="flex items-center gap-3 px-5 py-5">
          <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-600 to-sky-500 text-white shadow-sm">
            <Truck className="h-5 w-5" />
          </div>
          <div>
            <div className="text-base font-bold text-slate-900">速递聚合</div>
            <div className="text-[11px] font-medium text-slate-400">
              中国大陆快递追踪
            </div>
          </div>
        </div>

        <nav className="flex-1 space-y-1 px-3">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = navTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setNavTab(item.id)}
                className={`flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-semibold transition ${
                  active
                    ? 'bg-blue-50 text-blue-700'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon className="h-4 w-4" />
                  {item.label}
                </span>
                {typeof item.badge === 'number' && item.badge > 0 && (
                  <span className="rounded-full bg-amber-500 px-2 py-0.5 text-[11px] font-bold text-white">
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-4">
          <button
            type="button"
            onClick={() => setAddModalOpen(true)}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700"
          >
            <Plus className="h-4 w-4" />
            添加快递单号
          </button>
          <div className="mt-3 rounded-xl bg-slate-50 px-3 py-2 text-[11px] text-slate-500">
            数据源：
            <span className="font-semibold text-slate-700">
              {settings.provider === 'demo'
                ? '演示模拟'
                : settings.provider === 'kuaidi100'
                  ? '快递100'
                  : settings.provider === 'kdniao'
                    ? '快递鸟'
                    : '自定义接口'}
            </span>
          </div>
        </div>
      </aside>

      {/* 主内容区 */}
      <main className="relative flex min-h-0 flex-1 flex-col overflow-hidden">
        {navTab === 'parcels' && (
          <div className="flex min-h-0 flex-1">
            {/* 包裹列表列 */}
            <div
              className={`flex min-h-0 w-full flex-col border-r border-slate-200 bg-slate-50 lg:w-[410px] lg:shrink-0 xl:w-[450px] ${
                mobileDetailOpen ? 'hidden lg:flex' : 'flex'
              }`}
            >
              {/* 顶部标题与搜索 */}
              <div className="shrink-0 space-y-3 border-b border-slate-200/80 bg-white px-4 py-4">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h1 className="text-lg font-bold text-slate-900">我的快递</h1>
                    <p className="text-xs text-slate-500">
                      共 {parcels.length} 个包裹 · {stats.awaiting} 个待取件
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setAddModalOpen(true)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-blue-700 lg:hidden"
                  >
                    <Plus className="h-4 w-4" />
                    添加
                  </button>
                </div>

                {/* 状态统计迷你卡片 */}
                <div className="grid grid-cols-4 gap-2">
                  <button
                    type="button"
                    onClick={() => setFilterTab('awaiting_pickup')}
                    className="rounded-xl bg-amber-50 px-2.5 py-2 text-center transition hover:bg-amber-100/80"
                  >
                    <div className="text-lg font-extrabold leading-none text-amber-700">
                      {stats.awaiting}
                    </div>
                    <div className="mt-1 text-[11px] font-medium text-amber-800">
                      待取件
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => setFilterTab('out_for_delivery')}
                    className="rounded-xl bg-sky-50 px-2.5 py-2 text-center transition hover:bg-sky-100/80"
                  >
                    <div className="text-lg font-extrabold leading-none text-sky-700">
                      {stats.delivering}
                    </div>
                    <div className="mt-1 text-[11px] font-medium text-sky-800">
                      派送中
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => setFilterTab('in_transit')}
                    className="rounded-xl bg-blue-50 px-2.5 py-2 text-center transition hover:bg-blue-100/80"
                  >
                    <div className="text-lg font-extrabold leading-none text-blue-700">
                      {stats.transit}
                    </div>
                    <div className="mt-1 text-[11px] font-medium text-blue-800">
                      运输中
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => setFilterTab('exception')}
                    className="rounded-xl bg-rose-50 px-2.5 py-2 text-center transition hover:bg-rose-100/80"
                  >
                    <div className="flex items-center justify-center gap-0.5 text-lg font-extrabold leading-none text-rose-700">
                      {stats.exception > 0 && (
                        <AlertTriangle className="h-3.5 w-3.5" />
                      )}
                      {stats.exception}
                    </div>
                    <div className="mt-1 text-[11px] font-medium text-rose-800">
                      异常件
                    </div>
                  </button>
                </div>

                {/* 搜索框 */}
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="搜索单号、快递公司、备注或取件码"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm text-slate-900 outline-none transition focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-500/20"
                  />
                </div>

                {/* 筛选胶囊 */}
                <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-0.5">
                  {filterChips.map((chip) => {
                    const active = filterTab === chip.id;
                    return (
                      <button
                        key={chip.id}
                        type="button"
                        onClick={() => setFilterTab(chip.id)}
                        className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold transition ${
                          active
                            ? 'bg-slate-900 text-white'
                            : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                        }`}
                      >
                        {chip.label} ({chip.count})
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 列表 */}
              <div className="flex-1 space-y-3 overflow-y-auto p-3.5 sm:p-4">
                {filteredParcels.length === 0 ? (
                  <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white py-14 text-slate-400">
                    <Package className="mb-2 h-8 w-8 opacity-60" />
                    <p className="text-sm font-medium">没有匹配的包裹</p>
                    <button
                      type="button"
                      onClick={() => {
                        setFilterTab('all');
                        setSearchQuery('');
                      }}
                      className="mt-2 text-xs font-semibold text-blue-600 hover:underline"
                    >
                      重置筛选条件
                    </button>
                  </div>
                ) : (
                  filteredParcels.map((parcel) => (
                    <ParcelCard
                      key={parcel.id}
                      parcel={parcel}
                      isSelected={selectedParcel?.id === parcel.id}
                      onSelect={handleSelectParcel}
                      onCopyCode={(code) => handleCopy(code, '取件码')}
                      onTogglePickedUp={handleTogglePickedUp}
                    />
                  ))
                )}
              </div>
            </div>

            {/* 详情与路径地图面板 */}
            <div
              className={`min-h-0 flex-1 flex-col ${
                mobileDetailOpen ? 'flex' : 'hidden lg:flex'
              }`}
            >
              {selectedParcel ? (
                <ParcelDetailView
                  parcel={selectedParcel}
                  settings={settings}
                  refreshing={refreshingId === selectedParcel.id}
                  onBack={() => setMobileDetailOpen(false)}
                  onRefresh={handleRefresh}
                  onDelete={handleDelete}
                  onCopy={handleCopy}
                  onTogglePickedUp={handleTogglePickedUp}
                  onUpdatePickup={handleUpdatePickup}
                />
              ) : (
                <div className="flex h-full flex-col items-center justify-center bg-white text-slate-400">
                  <Truck className="mb-3 h-10 w-10 opacity-40" />
                  <p className="text-sm font-medium">选择一个包裹查看路径地图与进度</p>
                </div>
              )}
            </div>
          </div>
        )}

        {navTab === 'pickup' && (
          <div className="flex-1 overflow-y-auto">
            <PickupCenterView
              parcels={parcels}
              onCopy={handleCopy}
              onTogglePickedUp={handleTogglePickedUp}
              onSelectParcel={handleSelectParcel}
            />
          </div>
        )}

        {navTab === 'settings' && (
          <div className="flex-1 overflow-y-auto">
            <SettingsView
              settings={settings}
              onChange={setSettings}
              onResetDemo={handleResetDemo}
              onExportJson={handleExportJson}
            />
          </div>
        )}
      </main>

      {/* 移动端底部导航栏 */}
      <nav className="pb-safe flex shrink-0 items-center justify-around border-t border-slate-200 bg-white pt-1.5 lg:hidden">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = navTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setNavTab(item.id);
                setMobileDetailOpen(false);
              }}
              className={`relative flex flex-col items-center gap-0.5 px-5 py-1 text-[11px] font-semibold transition ${
                active ? 'text-blue-600' : 'text-slate-500'
              }`}
            >
              <Icon className="h-5 w-5" />
              <span>{item.label}</span>
              {typeof item.badge === 'number' && item.badge > 0 && (
                <span className="absolute right-3 top-0 flex h-4 min-w-4 items-center justify-center rounded-full bg-amber-500 px-1 text-[10px] font-bold text-white">
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* 添加快递弹窗 */}
      <AddParcelModal
        open={addModalOpen}
        settings={settings}
        onClose={() => setAddModalOpen(false)}
        onAdded={handleAdded}
      />

      {/* Toast 提示 */}
      {toast && (
        <div className="fixed bottom-20 left-1/2 z-[60] flex -translate-x-1/2 items-center gap-2 rounded-full bg-slate-900/95 px-4 py-2 text-xs font-medium text-white shadow-lg backdrop-blur lg:bottom-6">
          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
};

export default App;
