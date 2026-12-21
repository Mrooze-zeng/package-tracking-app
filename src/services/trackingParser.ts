import { matchCityFromText } from '../data/chinaCities';
import type {
  PickupInfo,
  RawTrackingEvent,
  TrackingEvent,
  TrackingStatus,
} from '../types/tracking';

const PICKUP_CODE_PATTERNS = [
  /取件码[：:\s为]*([A-Za-z0-9]{1,4}(?:-[A-Za-z0-9]{1,5}){1,3})/,
  /取件码[：:\s为]*([0-9A-Za-z]{4,10})/,
  /凭\s*([0-9]{4,8})\s*(?:取件|领取)/,
];

const STATION_PATTERN =
  /【([^】]*(?:驿站|丰巢|快递柜|菜鸟|代收|速递易|妈妈驿站|兔喜|自提|智能柜)[^】]*)】/;

export function inferEventStatus(description: string): TrackingStatus {
  if (/已签收|已取出|本人签收|已完成取件/.test(description)) return 'delivered';
  if (/异常|破损|退回|拒收|滞留|遗失|无法联系|暂停/.test(description)) return 'exception';
  if (/取件码|代收|已存入|菜鸟驿站|丰巢|智能柜|待领取|自提/.test(description))
    return 'awaiting_pickup';
  if (/派送|派件|正在投递|派件员/.test(description)) return 'out_for_delivery';
  if (/揽收|已收取|已揽件|打包完成/.test(description)) return 'collected';
  return 'in_transit';
}

export function extractPickupInfo(
  events: TrackingEvent[],
  existing?: PickupInfo
): PickupInfo | undefined {
  for (const evt of events) {
    const isPickupEvent =
      evt.status === 'awaiting_pickup' ||
      /取件码|驿站|丰巢|智能柜|快递柜|代收/.test(evt.description);
    if (!isPickupEvent) continue;

    let pickupCode = existing?.pickupCode;
    for (const pattern of PICKUP_CODE_PATTERNS) {
      const m = evt.description.match(pattern);
      if (m?.[1]) {
        pickupCode = m[1];
        break;
      }
    }

    const stationMatch = evt.description.match(STATION_PATTERN);
    const stationName =
      stationMatch?.[1] || existing?.stationName || '代收点 / 快递柜';

    const pickedUp =
      existing?.isPickedUp ||
      events.some((e) => e.status === 'delivered' && /取出|签收/.test(e.description));

    return {
      stationName,
      pickupCode,
      lockerDoor: existing?.lockerDoor,
      address: existing?.address,
      arrivedAt: existing?.arrivedAt || evt.time,
      isPickedUp: pickedUp,
      pickedUpAt: existing?.pickedUpAt,
      receiverName: existing?.receiverName,
    };
  }
  return existing;
}

export function normalizeRawEvents(rawEvents: RawTrackingEvent[]): TrackingEvent[] {
  return rawEvents.map((raw, idx) => {
    const city = matchCityFromText(raw.description);
    return {
      id: `evt-${Date.now()}-${idx}`,
      time: raw.time,
      description: raw.description,
      city: city?.name,
      lat: city?.lat,
      lng: city?.lng,
      status: inferEventStatus(raw.description),
    };
  });
}

export function mapProviderStateToStatus(
  stateCode?: string,
  events?: TrackingEvent[]
): TrackingStatus {
  if (events && events.length > 0) {
    const latest = events[0].status;
    if (latest) return latest;
  }
  switch (stateCode) {
    case '3':
    case '301':
    case '302':
    case '303':
      return 'delivered';
    case '1':
    case '101':
      return 'collected';
    case '2':
    case '201':
    case '202':
      return 'out_for_delivery';
    case '4':
    case '6':
    case '14':
      return 'exception';
    case '5':
      return 'out_for_delivery';
    default:
      return 'in_transit';
  }
}

export const STATUS_META: Record<
  TrackingStatus,
  {
    label: string;
    shortLabel: string;
    badgeClass: string;
    dotClass: string;
    accentColor: string;
  }
> = {
  awaiting_pickup: {
    label: '待取件',
    shortLabel: '待取件',
    badgeClass: 'bg-amber-50 text-amber-700 ring-1 ring-amber-200',
    dotClass: 'bg-amber-500',
    accentColor: '#f59e0b',
  },
  out_for_delivery: {
    label: '派送中',
    shortLabel: '派送中',
    badgeClass: 'bg-sky-50 text-sky-700 ring-1 ring-sky-200',
    dotClass: 'bg-sky-500',
    accentColor: '#0ea5e9',
  },
  in_transit: {
    label: '运输中',
    shortLabel: '运输中',
    badgeClass: 'bg-blue-50 text-blue-700 ring-1 ring-blue-200',
    dotClass: 'bg-blue-500',
    accentColor: '#2563eb',
  },
  collected: {
    label: '已揽收',
    shortLabel: '已揽收',
    badgeClass: 'bg-indigo-50 text-indigo-700 ring-1 ring-indigo-200',
    dotClass: 'bg-indigo-500',
    accentColor: '#6366f1',
  },
  exception: {
    label: '异常件',
    shortLabel: '异常',
    badgeClass: 'bg-rose-50 text-rose-700 ring-1 ring-rose-200',
    dotClass: 'bg-rose-500',
    accentColor: '#e11d48',
  },
  delivered: {
    label: '已签收',
    shortLabel: '已领取',
    badgeClass: 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200',
    dotClass: 'bg-emerald-500',
    accentColor: '#10b981',
  },
};

export function formatNow(): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ${pad(
    now.getHours()
  )}:${pad(now.getMinutes())}`;
}
