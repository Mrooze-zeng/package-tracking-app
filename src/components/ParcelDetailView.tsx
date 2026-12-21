import React, { useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  Copy,
  Edit3,
  MapPin,
  PackageCheck,
  Phone,
  RefreshCw,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import type { ApiSettings, ParcelItem } from '../types/tracking';
import { getCarrierByCode } from '../data/carriers';
import { STATUS_META } from '../services/trackingParser';
import { RouteMap } from './RouteMap';

interface ParcelDetailViewProps {
  parcel: ParcelItem;
  settings: ApiSettings;
  refreshing?: boolean;
  onBack?: () => void;
  onRefresh: (parcel: ParcelItem) => void;
  onDelete: (id: string) => void;
  onCopy: (text: string, label?: string) => void;
  onTogglePickedUp: (parcel: ParcelItem) => void;
  onUpdatePickup: (
    id: string,
    patch: { stationName: string; pickupCode: string; lockerDoor: string; address: string }
  ) => void;
}

export const ParcelDetailView: React.FC<ParcelDetailViewProps> = ({
  parcel,
  settings,
  refreshing = false,
  onBack,
  onRefresh,
  onDelete,
  onCopy,
  onTogglePickedUp,
  onUpdatePickup,
}) => {
  const carrier = getCarrierByCode(parcel.carrierCode);
  const statusMeta = STATUS_META[parcel.status];
  const [editingPickup, setEditingPickup] = useState(false);
  const [stationName, setStationName] = useState(parcel.pickup?.stationName || '');
  const [pickupCode, setPickupCode] = useState(parcel.pickup?.pickupCode || '');
  const [lockerDoor, setLockerDoor] = useState(parcel.pickup?.lockerDoor || '');
  const [address, setAddress] = useState(parcel.pickup?.address || '');

  const handleSavePickup = () => {
    onUpdatePickup(parcel.id, {
      stationName: stationName.trim() || '代收点 / 快递柜',
      pickupCode: pickupCode.trim(),
      lockerDoor: lockerDoor.trim(),
      address: address.trim(),
    });
    setEditingPickup(false);
  };

  return (
    <div className="flex h-full flex-col overflow-hidden bg-white">
      {/* 顶栏 */}
      <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-4 py-3.5 sm:px-5">
        <div className="flex min-w-0 items-center gap-2.5">
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-200 text-slate-600 transition hover:bg-slate-50 lg:hidden"
              title="返回列表"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
          )}
          <div
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-xs font-bold ${carrier.bgClass} ${carrier.textClass}`}
          >
            {carrier.shortName}
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h2 className="truncate text-base font-bold text-slate-900">
                {parcel.title}
              </h2>
              <span
                className={`hidden shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold sm:inline-flex ${statusMeta.badgeClass}`}
              >
                {statusMeta.label}
              </span>
            </div>
            <div className="flex items-center gap-1.5 text-xs text-slate-500">
              <span>{parcel.carrierName}</span>
              <span>·</span>
              <button
                type="button"
                onClick={() => onCopy(parcel.trackingNumber, '单号')}
                className="inline-flex items-center gap-1 font-mono transition hover:text-blue-600"
              >
                {parcel.trackingNumber}
                <Copy className="h-3 w-3" />
              </button>
            </div>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            disabled={refreshing}
            onClick={() => onRefresh(parcel)}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-60"
            title="刷新物流轨迹"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline">刷新</span>
          </button>
          <button
            type="button"
            onClick={() => onDelete(parcel.id)}
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 text-slate-500 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600"
            title="删除包裹"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* 内容滚动区 */}
      <div className="flex-1 space-y-5 overflow-y-auto p-4 sm:p-5">
        {/* 路径地图 */}
        <section>
          <div className="mb-2.5 flex items-center justify-between">
            <h3 className="flex items-center gap-1.5 text-sm font-bold text-slate-900">
              <MapPin className="h-4 w-4 text-blue-600" />
              运输路径地图
            </h3>
            <span className="text-xs text-slate-400">
              点击节点查看当时轨迹
            </span>
          </div>
          <RouteMap
            events={parcel.events}
            originCity={parcel.originCity}
            destinationCity={parcel.destinationCity}
            tileMode={settings.mapTileMode}
            className="h-64 sm:h-72"
          />
        </section>

        {/* 领取情况卡片 */}
        <section className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="flex items-center gap-1.5 text-sm font-bold text-slate-900">
              <PackageCheck className="h-4 w-4 text-amber-600" />
              领取情况
            </h3>
            <button
              type="button"
              onClick={() => {
                setStationName(parcel.pickup?.stationName || '');
                setPickupCode(parcel.pickup?.pickupCode || '');
                setLockerDoor(parcel.pickup?.lockerDoor || '');
                setAddress(parcel.pickup?.address || '');
                setEditingPickup((v) => !v);
              }}
              className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-blue-600 transition hover:bg-blue-50"
            >
              <Edit3 className="h-3.5 w-3.5" />
              {editingPickup ? '取消编辑' : parcel.pickup ? '编辑取件码' : '补充取件信息'}
            </button>
          </div>

          {editingPickup ? (
            <div className="mt-3 space-y-2.5">
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <input
                  type="text"
                  value={stationName}
                  onChange={(e) => setStationName(e.target.value)}
                  placeholder="驿站 / 快递柜名称"
                  className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs outline-none focus:border-blue-500"
                />
                <input
                  type="text"
                  value={pickupCode}
                  onChange={(e) => setPickupCode(e.target.value)}
                  placeholder="取件码"
                  className="rounded-xl border border-slate-200 bg-white px-3 py-2 font-mono text-xs outline-none focus:border-blue-500"
                />
                <input
                  type="text"
                  value={lockerDoor}
                  onChange={(e) => setLockerDoor(e.target.value)}
                  placeholder="格口/货架号（如 B08 中格）"
                  className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs outline-none focus:border-blue-500"
                />
                <input
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="详细地址"
                  className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs outline-none focus:border-blue-500"
                />
              </div>
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={handleSavePickup}
                  className="rounded-xl bg-blue-600 px-4 py-1.5 text-xs font-semibold text-white transition hover:bg-blue-700"
                >
                  保存取件信息
                </button>
              </div>
            </div>
          ) : parcel.pickup ? (
            <div className="mt-3 flex flex-col justify-between gap-3 rounded-xl border border-slate-200/80 bg-white p-3.5 sm:flex-row sm:items-center">
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-semibold text-slate-900">
                    {parcel.pickup.stationName}
                  </span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                      parcel.pickup.isPickedUp
                        ? 'bg-emerald-50 text-emerald-700'
                        : 'bg-amber-50 text-amber-700'
                    }`}
                  >
                    {parcel.pickup.isPickedUp ? '已领取' : '待领取'}
                  </span>
                </div>
                {parcel.pickup.pickupCode && (
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-2xl font-extrabold tracking-wider text-slate-900">
                      {parcel.pickup.pickupCode}
                    </span>
                    {parcel.pickup.lockerDoor && (
                      <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs text-slate-600">
                        {parcel.pickup.lockerDoor}
                      </span>
                    )}
                  </div>
                )}
                {parcel.pickup.address && (
                  <p className="text-xs text-slate-500">{parcel.pickup.address}</p>
                )}
                {parcel.pickup.isPickedUp && parcel.pickup.pickedUpAt && (
                  <p className="text-xs text-emerald-700">
                    领取时间：{parcel.pickup.pickedUpAt}
                    {parcel.pickup.receiverName ? `（${parcel.pickup.receiverName}）` : ''}
                  </p>
                )}
              </div>

              <div className="flex shrink-0 items-center gap-2">
                {parcel.pickup.pickupCode && (
                  <button
                    type="button"
                    onClick={() => onCopy(parcel.pickup!.pickupCode!, '取件码')}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
                  >
                    <Copy className="h-3.5 w-3.5" />
                    复制取件码
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onTogglePickedUp(parcel)}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold shadow-sm transition ${
                    parcel.pickup.isPickedUp
                      ? 'border border-slate-200 bg-slate-100 text-slate-700 hover:bg-slate-200'
                      : 'bg-emerald-600 text-white hover:bg-emerald-700'
                  }`}
                >
                  {parcel.pickup.isPickedUp ? (
                    <>
                      <RotateCcw className="h-3.5 w-3.5" />
                      撤回
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      标记已领取
                    </>
                  )}
                </button>
              </div>
            </div>
          ) : (
            <div className="mt-3 flex items-center justify-between gap-3 rounded-xl border border-dashed border-slate-300 bg-white/80 px-3.5 py-3 text-xs text-slate-500">
              <span>尚未检测到驿站/快递柜取件信息，派送入柜后将自动识别提取。</span>
              <button
                type="button"
                onClick={() => onTogglePickedUp(parcel)}
                className="shrink-0 rounded-lg bg-slate-900 px-3 py-1.5 font-semibold text-white transition hover:bg-slate-800"
              >
                {parcel.status === 'delivered' ? '已签收' : '直接标记签收'}
              </button>
            </div>
          )}
        </section>

        {/* 物流进度时间轴 */}
        <section>
          <div className="mb-3 flex items-center justify-between">
            <h3 className="flex items-center gap-1.5 text-sm font-bold text-slate-900">
              <Clock className="h-4 w-4 text-blue-600" />
              快递进度时间轴
            </h3>
            {carrier.phone && (
              <button
                type="button"
                onClick={() => onCopy(carrier.phone!, `${carrier.name}客服电话`)}
                className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 transition hover:text-blue-600"
              >
                <Phone className="h-3.5 w-3.5" />
                客服 {carrier.phone}
              </button>
            )}
          </div>

          <div className="relative pl-6">
            <div className="absolute bottom-3 left-[9px] top-3 w-0.5 bg-slate-200" />
            <div className="space-y-4">
              {parcel.events.map((evt, idx) => {
                const isLatest = idx === 0;
                const evtMeta = evt.status ? STATUS_META[evt.status] : STATUS_META.in_transit;
                return (
                  <div key={evt.id} className="relative">
                    <span
                      className={`absolute -left-6 top-1 flex h-5 w-5 items-center justify-center rounded-full border-2 border-white shadow-sm ${
                        isLatest ? evtMeta.dotClass : 'bg-slate-300'
                      }`}
                    >
                      {isLatest && <span className="h-2 w-2 rounded-full bg-white" />}
                    </span>
                    <div
                      className={`rounded-xl px-3.5 py-2.5 ${
                        isLatest
                          ? 'bg-blue-50/70 ring-1 ring-blue-100'
                          : 'bg-white'
                      }`}
                    >
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span
                          className={`font-mono ${
                            isLatest ? 'font-semibold text-blue-900' : 'text-slate-400'
                          }`}
                        >
                          {evt.time}
                        </span>
                        {evt.city && (
                          <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600">
                            {evt.city}
                          </span>
                        )}
                      </div>
                      <p
                        className={`mt-1 text-sm leading-relaxed ${
                          isLatest ? 'font-medium text-slate-900' : 'text-slate-600'
                        }`}
                      >
                        {evt.description}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        <div className="pb-4 text-center text-[11px] text-slate-400">
          上次同步：{parcel.lastSyncedAt} · 数据源：
          {parcel.source === 'demo'
            ? '内置演示数据'
            : parcel.source === 'kuaidi100'
              ? '快递100'
              : parcel.source === 'kdniao'
                ? '快递鸟'
                : '自定义接口'}
        </div>
      </div>
    </div>
  );
};
