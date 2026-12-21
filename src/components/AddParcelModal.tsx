import React, { useMemo, useState } from 'react';
import { Loader2, PackagePlus, Sparkles, X } from 'lucide-react';
import { CARRIERS, detectCarrier } from '../data/carriers';
import type { ApiSettings, ParcelItem } from '../types/tracking';
import { queryShipmentViaBridge } from '../services/tauriBridge';
import {
  extractPickupInfo,
  formatNow,
  mapProviderStateToStatus,
  normalizeRawEvents,
} from '../services/trackingParser';

interface AddParcelModalProps {
  open: boolean;
  settings: ApiSettings;
  onClose: () => void;
  onAdded: (parcel: ParcelItem) => void;
}

export const AddParcelModal: React.FC<AddParcelModalProps> = ({
  open,
  settings,
  onClose,
  onAdded,
}) => {
  const [trackingNumber, setTrackingNumber] = useState('');
  const [selectedCarrierCode, setSelectedCarrierCode] = useState('auto');
  const [title, setTitle] = useState('');
  const [phoneLast4, setPhoneLast4] = useState('');
  const [stationName, setStationName] = useState('');
  const [pickupCode, setPickupCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const detected = useMemo(
    () => detectCarrier(trackingNumber),
    [trackingNumber]
  );

  const activeCarrier = useMemo(() => {
    if (selectedCarrierCode !== 'auto') {
      return CARRIERS.find((c) => c.code === selectedCarrierCode);
    }
    return detected;
  }, [selectedCarrierCode, detected]);

  if (!open) return null;

  const resetForm = () => {
    setTrackingNumber('');
    setSelectedCarrierCode('auto');
    setTitle('');
    setPhoneLast4('');
    setStationName('');
    setPickupCode('');
    setError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const num = trackingNumber.trim().toUpperCase();
    if (!num || num.length < 6) {
      setError('请输入有效的快递单号（至少 6 位字符）');
      return;
    }

    const carrierCode = activeCarrier?.code || 'shunfeng';
    const carrierName = activeCarrier?.name || '自动识别快递';

    setLoading(true);
    setError(null);

    try {
      let parcel: ParcelItem;

      if (settings.provider === 'demo') {
        const now = formatNow();
        const events = [
          pickupCode.trim()
            ? {
                id: `evt-${Date.now()}-2`,
                time: now,
                description: `快件已存入【${stationName.trim() || '菜鸟驿站（示例站点）'}】，取件码 ${pickupCode.trim()}，请及时领取。`,
                city: '上海',
                lat: 31.2304,
                lng: 121.4737,
                status: 'awaiting_pickup' as const,
              }
            : {
                id: `evt-${Date.now()}-2`,
                time: now,
                description: `快件已到达【上海虹桥转运中心】，正在分拣发往目的地网点。`,
                city: '上海',
                lat: 31.2304,
                lng: 121.4737,
                status: 'in_transit' as const,
              },
          {
            id: `evt-${Date.now()}-1`,
            time: now,
            description: `【杭州市】${carrierName}已收取快件，开始运输。`,
            city: '杭州',
            lat: 30.2741,
            lng: 120.1551,
            status: 'collected' as const,
          },
        ];

        parcel = {
          id: `parcel-${Date.now()}`,
          trackingNumber: num,
          carrierCode,
          carrierName,
          title: title.trim() || `${carrierName}包裹`,
          phoneLast4: phoneLast4.trim() || undefined,
          status: pickupCode.trim() ? 'awaiting_pickup' : 'in_transit',
          estimatedDelivery: pickupCode.trim() ? '已到达 · 待领取' : '演示模式已添加',
          originCity: '杭州',
          destinationCity: '上海',
          events,
          pickup: pickupCode.trim()
            ? {
                stationName: stationName.trim() || '菜鸟驿站（示例站点）',
                pickupCode: pickupCode.trim(),
                arrivedAt: now,
                isPickedUp: false,
              }
            : undefined,
          lastSyncedAt: now,
          source: 'demo',
        };
      } else {
        const resp = await queryShipmentViaBridge({
          trackingNumber: num,
          carrierCode,
          phoneLast4: phoneLast4.trim() || undefined,
          config: settings,
        });
        if (!resp.ok) {
          throw new Error(resp.message || '开放接口查询失败');
        }
        const events = normalizeRawEvents(resp.events);
        const status = mapProviderStateToStatus(resp.stateCode, events);
        const extractedPickup = extractPickupInfo(
          events,
          pickupCode.trim() || stationName.trim()
            ? {
                stationName: stationName.trim() || '代收点 / 快递柜',
                pickupCode: pickupCode.trim() || undefined,
                isPickedUp: false,
              }
            : undefined
        );
        const cityEvents = events.filter((ev) => ev.city);
        parcel = {
          id: `parcel-${Date.now()}`,
          trackingNumber: num,
          carrierCode,
          carrierName,
          title: title.trim() || `${carrierName}包裹`,
          phoneLast4: phoneLast4.trim() || undefined,
          status,
          originCity: cityEvents[cityEvents.length - 1]?.city,
          destinationCity: cityEvents[0]?.city,
          events,
          pickup: extractedPickup,
          lastSyncedAt: formatNow(),
          source: settings.provider,
        };
      }

      onAdded(parcel);
      resetForm();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : '添加失败，请稍后重试');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/45 p-0 backdrop-blur-sm sm:items-center sm:p-4">
      <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-white p-5 shadow-2xl sm:rounded-3xl sm:p-6">
        <div className="flex items-center justify-between border-b border-slate-100 pb-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
              <PackagePlus className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">添加快递单号</h2>
              <p className="text-xs text-slate-500">
                当前数据源：
                {settings.provider === 'demo'
                  ? '演示模拟模式（可在设置中切换真实接口）'
                  : settings.provider === 'kuaidi100'
                    ? '快递100 开放接口'
                    : settings.provider === 'kdniao'
                      ? '快递鸟 开放接口'
                      : '自定义聚合接口'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              resetForm();
              onClose();
            }}
            className="flex h-8 w-8 items-center justify-center rounded-full text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">
              快递单号 <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              value={trackingNumber}
              onChange={(e) => setTrackingNumber(e.target.value)}
              placeholder="例如：SF1489023456712 或 78819203456128"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 font-mono text-sm text-slate-900 outline-none transition focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-500/20"
            />
            {detected && selectedCarrierCode === 'auto' && (
              <div className="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-emerald-700">
                <Sparkles className="h-3.5 w-3.5" />
                已自动识别为：{detected.name}
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                快递公司
              </label>
              <select
                value={selectedCarrierCode}
                onChange={(e) => setSelectedCarrierCode(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-900 outline-none transition focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-500/20"
              >
                <option value="auto">
                  自动识别{detected ? `（${detected.name}）` : ''}
                </option>
                {CARRIERS.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                手机号后四位
                {activeCarrier?.requiresPhoneLast4 && (
                  <span className="ml-1 font-normal text-amber-600">（建议填写）</span>
                )}
              </label>
              <input
                type="text"
                maxLength={4}
                value={phoneLast4}
                onChange={(e) => setPhoneLast4(e.target.value.replace(/\D/g, ''))}
                placeholder="顺丰 / 极兔等校验"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 font-mono text-sm text-slate-900 outline-none transition focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-500/20"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">
              包裹备注（可选）
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="例如：蓝牙耳机、办公室咖啡豆"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-500/20"
            />
          </div>

          <div className="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-3.5">
            <div className="mb-2 text-xs font-semibold text-slate-700">
              预设取件信息（可选，查询到驿站/快递柜时也会自动提取）
            </div>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <input
                type="text"
                value={stationName}
                onChange={(e) => setStationName(e.target.value)}
                placeholder="驿站/丰巢名称"
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 outline-none focus:border-blue-500"
              />
              <input
                type="text"
                value={pickupCode}
                onChange={(e) => setPickupCode(e.target.value)}
                placeholder="取件码（如 3829-04）"
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 font-mono text-xs text-slate-900 outline-none focus:border-blue-500"
              />
            </div>
          </div>

          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
              {error}
            </div>
          )}

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => {
                resetForm();
                onClose();
              }}
              className="rounded-xl px-4 py-2.5 text-sm font-medium text-slate-600 transition hover:bg-slate-100"
            >
              取消
            </button>
            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 disabled:opacity-60"
            >
              {loading && <Loader2 className="h-4 w-4 animate-spin" />}
              {loading ? '正在查询...' : '查询并添加'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
