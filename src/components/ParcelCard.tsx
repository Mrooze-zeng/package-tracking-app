import React from 'react';
import {
  CheckCircle2,
  ChevronRight,
  Copy,
  MapPin,
  Package,
} from 'lucide-react';
import type { ParcelItem } from '../types/tracking';
import { getCarrierByCode } from '../data/carriers';
import { STATUS_META } from '../services/trackingParser';

interface ParcelCardProps {
  parcel: ParcelItem;
  isSelected?: boolean;
  onSelect: (parcel: ParcelItem) => void;
  onCopyCode: (code: string) => void;
  onTogglePickedUp?: (parcel: ParcelItem) => void;
}

export const ParcelCard: React.FC<ParcelCardProps> = ({
  parcel,
  isSelected = false,
  onSelect,
  onCopyCode,
  onTogglePickedUp,
}) => {
  const carrier = getCarrierByCode(parcel.carrierCode);
  const statusMeta = STATUS_META[parcel.status];
  const latestEvent = parcel.events[0];
  const showPickupCode =
    parcel.pickup?.pickupCode && !parcel.pickup.isPickedUp && parcel.status === 'awaiting_pickup';

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => onSelect(parcel)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelect(parcel);
        }
      }}
      className={`group relative flex cursor-pointer flex-col gap-3 rounded-2xl border bg-white p-4 text-left shadow-sm transition hover:border-blue-300 hover:shadow-md ${
        isSelected
          ? 'border-blue-500 ring-2 ring-blue-500/20'
          : 'border-slate-200/90'
      }`}
    >
      {/* 头部：快递公司 + 标题 + 状态 */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <div
            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-xs font-bold shadow-sm ${carrier.bgClass} ${carrier.textClass}`}
          >
            {carrier.shortName}
          </div>
          <div className="min-w-0">
            <h3 className="truncate text-[15px] font-semibold text-slate-900">
              {parcel.title || `${carrier.name}包裹`}
            </h3>
            <div className="mt-0.5 flex items-center gap-2 text-xs text-slate-500">
              <span>{parcel.carrierName}</span>
              <span className="text-slate-300">·</span>
              <span className="truncate font-mono">{parcel.trackingNumber}</span>
            </div>
          </div>
        </div>

        <span
          className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold ${statusMeta.badgeClass}`}
        >
          <span className={`h-1.5 w-1.5 rounded-full ${statusMeta.dotClass}`} />
          {statusMeta.label}
        </span>
      </div>

      {/* 取件码快捷条 */}
      {showPickupCode && parcel.pickup && (
        <div
          onClick={(e) => e.stopPropagation()}
          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50/90 px-3 py-2"
        >
          <div className="flex min-w-0 items-center gap-2">
            <Package className="h-4 w-4 shrink-0 text-amber-600" />
            <div className="min-w-0">
              <div className="truncate text-xs font-medium text-amber-800">
                {parcel.pickup.stationName}
              </div>
              <div className="flex items-baseline gap-2">
                <span className="font-mono text-base font-bold tracking-wide text-amber-950">
                  {parcel.pickup.pickupCode}
                </span>
                {parcel.pickup.lockerDoor && (
                  <span className="text-[11px] text-amber-700">
                    {parcel.pickup.lockerDoor}
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => onCopyCode(parcel.pickup!.pickupCode!)}
              className="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1.5 text-xs font-semibold text-amber-800 shadow-sm ring-1 ring-amber-200 transition hover:bg-amber-100"
            >
              <Copy className="h-3.5 w-3.5" />
              复制
            </button>
            {onTogglePickedUp && (
              <button
                type="button"
                onClick={() => onTogglePickedUp(parcel)}
                className="inline-flex items-center gap-1 rounded-lg bg-amber-600 px-2.5 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:bg-amber-700"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                已领取
              </button>
            )}
          </div>
        </div>
      )}

      {/* 最新轨迹描述 */}
      {latestEvent && (
        <div className="rounded-xl bg-slate-50 px-3 py-2 text-xs leading-relaxed text-slate-600">
          <div className="line-clamp-2">{latestEvent.description}</div>
          <div className="mt-1.5 flex items-center justify-between text-[11px] text-slate-400">
            <span className="flex items-center gap-1">
              <MapPin className="h-3 w-3" />
              {parcel.originCity && parcel.destinationCity
                ? `${parcel.originCity} → ${parcel.destinationCity}`
                : latestEvent.city || '物流更新中'}
            </span>
            <span>{latestEvent.time}</span>
          </div>
        </div>
      )}

      {/* 底部预计送达 / 详情提示 */}
      <div className="flex items-center justify-between border-t border-slate-100 pt-2 text-xs">
        <span className="font-medium text-slate-600">
          {parcel.estimatedDelivery || `更新于 ${parcel.lastSyncedAt}`}
        </span>
        <span className="inline-flex items-center font-medium text-blue-600 transition group-hover:translate-x-0.5">
          轨迹与地图
          <ChevronRight className="h-3.5 w-3.5" />
        </span>
      </div>
    </div>
  );
};
