export type TrackingStatus =
  | 'collected'
  | 'in_transit'
  | 'out_for_delivery'
  | 'awaiting_pickup'
  | 'delivered'
  | 'exception';

export type ProviderType = 'demo' | 'kuaidi100' | 'kdniao' | 'custom';

export type MapTileMode = 'auto' | 'amap' | 'osm' | 'schematic';

export interface TrackingEvent {
  id: string;
  time: string;
  description: string;
  city?: string;
  lat?: number;
  lng?: number;
  status?: TrackingStatus;
}

export interface PickupInfo {
  stationName: string;
  pickupCode?: string;
  address?: string;
  lockerDoor?: string;
  arrivedAt?: string;
  isPickedUp: boolean;
  pickedUpAt?: string;
  receiverName?: string;
}

export interface ParcelItem {
  id: string;
  trackingNumber: string;
  carrierCode: string;
  carrierName: string;
  title: string;
  phoneLast4?: string;
  status: TrackingStatus;
  estimatedDelivery?: string;
  originCity?: string;
  destinationCity?: string;
  events: TrackingEvent[];
  pickup?: PickupInfo;
  lastSyncedAt: string;
  source: ProviderType;
}

export interface ApiSettings {
  provider: ProviderType;
  kuaidi100Customer: string;
  kuaidi100Key: string;
  kdniaoBusinessId: string;
  kdniaoAppKey: string;
  customEndpoint: string;
  customApiKey: string;
  mapTileMode: MapTileMode;
}

export interface CarrierInfo {
  code: string;
  name: string;
  shortName: string;
  color: string;
  bgClass: string;
  textClass: string;
  phone?: string;
  requiresPhoneLast4?: boolean;
  patterns: RegExp[];
}

export interface RawTrackingEvent {
  time: string;
  description: string;
  statusHint?: string;
}

export interface QueryResponse {
  ok: boolean;
  provider: string;
  trackingNumber: string;
  carrierCode: string;
  stateCode?: string;
  events: RawTrackingEvent[];
  message?: string;
}
