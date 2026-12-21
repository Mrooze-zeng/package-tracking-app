import React from 'react';
import {
  CheckCircle2,
  Copy,
  MapPin,
  Package,
  PackageCheck,
  RotateCcw,
} from 'lucide-react';
import type { ParcelItem } from '../types/tracking';
import { getCarrierByCode } from '../data/carriers';

interface PickupCenterViewProps {
  parcels: ParcelItem[];
  onCopy: (text: string, label?: string) => void;
  onTogglePickedUp: (parcel: ParcelItem) => void;
  onSelectParcel: (parcel: ParcelItem) => void;
}

export const PickupCenterView: React.FC<PickupCenterViewProps> = ({
  parcels,
  onCopy,
  onTogglePickedUp,
  onSelectParcel,
}) => {
  const pendingPickups = parcels.filter(
    (p) => p.status === 'awaiting_pickup' || (p.pickup && !p.pickup.isPickedUp)
  );
  const completedPickups = parcels.filter(
    (p) => p.status === 'delivered' || p.pickup?.isPickedUp
  );

  return (
    <div className="mx-auto max-w-4xl space-y-6 p-4 sm:p-6">
      <div>
        <h1 className="text-xl font-bold text-slate-900">取件中心</h1>
        <p className="mt-1 text-sm text-slate-500">
          集中管理驿站 / 快递柜待领包裹、取件码与领取记录
        </p>
      </div>

      {/* 待取件区 */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-sm font-bold text-slate-800">
            <Package className="h-4 w-4 text-amber-500" />
            待领取包裹
            <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-800">
              {pendingPickups.length}
            </span>
          </h2>
        </div>

        {pendingPickups.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white py-12 text-center">
            <PackageCheck className="mx-auto mb-2 h-8 w-8 text-emerald-500 opacity-80" />
            <p className="text-sm font-medium text-slate-700">当前没有待取件包裹</p>
            <p className="mt-1 text-xs text-slate-400">
              新到达驿站或丰巢的快件将自动汇总到这里
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {pendingPickups.map((parcel) => {
              const carrier = getCarrierByCode(parcel.carrierCode);
              return (
                <div
                  key={parcel.id}
                  className="flex flex-col justify-between gap-4 rounded-2xl border border-amber-200 bg-gradient-to-br from-amber-50/80 via-white to-white p-4 shadow-sm"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <div
                        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-xs font-bold ${carrier.bgClass} ${carrier.textClass}`}
                      >
                        {carrier.shortName}
                      </div>
                      <div className="min-w-0">
                        <button
                          type="button"
                          onClick={() => onSelectParcel(parcel)}
                          className="truncate text-left text-sm font-bold text-slate-900 hover:text-blue-600"
                        >
                          {parcel.title}
                        </button>
                        <div className="truncate text-xs text-slate-500">
                          {parcel.pickup?.stationName || '代收点 / 快递柜'}
                        </div>
                      </div>
                    </div>
                  </div>

                  {parcel.pickup?.pickupCode ? (
                    <div className="rounded-xl bg-white px-4 py-3 ring-1 ring-amber-200/80">
                      <div className="flex items-center justify-between text-[11px] font-medium text-amber-700">
                        <span>取件码</span>
                        {parcel.pickup.lockerDoor && (
                          <span>{parcel.pickup.lockerDoor}</span>
                        )}
                      </div>
                      <div className="mt-1 font-mono text-3xl font-extrabold tracking-widest text-slate-900">
                        {parcel.pickup.pickupCode}
                      </div>
                    </div>
                  ) : (
                    <div className="rounded-xl bg-white px-3 py-2 text-xs text-slate-500 ring-1 ring-amber-200/60">
                      暂未识别到取件码，可在详情页手动补充
                    </div>
                  )}

                  {parcel.pickup?.address && (
                    <div className="flex items-start gap-1.5 text-xs text-slate-600">
                      <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
                      <span>{parcel.pickup.address}</span>
                    </div>
                  )}

                  <div className="flex items-center gap-2 pt-1">
                    {parcel.pickup?.pickupCode && (
                      <button
                        type="button"
                        onClick={() => onCopy(parcel.pickup!.pickupCode!, '取件码')}
                        className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-amber-200 bg-white py-2 text-xs font-semibold text-amber-900 transition hover:bg-amber-100"
                      >
                        <Copy className="h-3.5 w-3.5" />
                        复制取件码
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onTogglePickedUp(parcel)}
                      className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-600 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-emerald-700"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      确认已领取
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* 已领取历史 */}
      <section className="space-y-3">
        <h2 className="flex items-center gap-2 text-sm font-bold text-slate-800">
          <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          已领取 / 已签收记录
          <span className="rounded-full bg-slate-200 px-2 py-0.5 text-xs font-semibold text-slate-700">
            {completedPickups.length}
          </span>
        </h2>

        {completedPickups.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center text-xs text-slate-400">
            暂无已领取记录
          </div>
        ) : (
          <div className="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            {completedPickups.map((parcel) => (
              <div
                key={parcel.id}
                className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5 transition hover:bg-slate-50"
              >
                <button
                  type="button"
                  onClick={() => onSelectParcel(parcel)}
                  className="min-w-0 flex-1 text-left"
                >
                  <div className="flex items-center gap-2">
                    <span className="truncate text-sm font-semibold text-slate-800">
                      {parcel.title}
                    </span>
                    <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700">
                      已领取
                    </span>
                  </div>
                  <div className="mt-0.5 text-xs text-slate-500">
                    {parcel.pickup?.stationName || parcel.carrierName}
                    {parcel.pickup?.pickedUpAt ? ` · ${parcel.pickup.pickedUpAt}` : ''}
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => onTogglePickedUp(parcel)}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 transition hover:bg-slate-100"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  撤回
                </button>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
