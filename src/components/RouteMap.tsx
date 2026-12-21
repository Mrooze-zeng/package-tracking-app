import React, { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import { LocateFixed, MapPin, Navigation, Layers } from 'lucide-react';
import type { MapTileMode, TrackingEvent } from '../types/tracking';
import { STATUS_META } from '../services/trackingParser';

interface RouteMapProps {
  events: TrackingEvent[];
  originCity?: string;
  destinationCity?: string;
  tileMode: MapTileMode;
  className?: string;
}

interface RoutePoint {
  lat: number;
  lng: number;
  city: string;
  time: string;
  description: string;
  isStart: boolean;
  isCurrent: boolean;
  statusColor: string;
}

const TILE_CONFIGS: Record<
  Exclude<MapTileMode, 'schematic'>,
  { url: string; attribution: string; label: string }
> = {
  amap: {
    url: 'https://webrd0{s}.is.autonavi.com/appmaptile?lang=zh_cn&size=1&scale=1&style=8&x={x}&y={y}&z={z}',
    attribution: '&copy; 高德地图',
    label: '高德底图',
  },
  osm: {
    url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
    attribution: '&copy; OpenStreetMap',
    label: 'OSM 底图',
  },
  auto: {
    url: 'https://webrd0{s}.is.autonavi.com/appmaptile?lang=zh_cn&size=1&scale=1&style=8&x={x}&y={y}&z={z}',
    attribution: '&copy; 高德地图',
    label: '自动底图',
  },
};

export const RouteMap: React.FC<RouteMapProps> = ({
  events,
  originCity,
  destinationCity,
  tileMode,
  className = 'h-64',
}) => {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);
  const [viewMode, setViewMode] = useState<'map' | 'schematic'>(
    tileMode === 'schematic' ? 'schematic' : 'map'
  );

  // 按时间升序整理有坐标的节点（同一坐标相邻去重，保留最新描述）
  const points = useMemo<RoutePoint[]>(() => {
    const asc = [...events].reverse();
    const withCoords = asc.filter(
      (e): e is TrackingEvent & { lat: number; lng: number } =>
        typeof e.lat === 'number' && typeof e.lng === 'number'
    );

    const deduped: typeof withCoords = [];
    for (const evt of withCoords) {
      const prev = deduped[deduped.length - 1];
      if (
        prev &&
        Math.abs(prev.lat - evt.lat) < 0.01 &&
        Math.abs(prev.lng - evt.lng) < 0.01
      ) {
        deduped[deduped.length - 1] = evt;
      } else {
        deduped.push(evt);
      }
    }

    return deduped.map((evt, idx) => ({
      lat: evt.lat,
      lng: evt.lng,
      city: evt.city || '途径节点',
      time: evt.time,
      description: evt.description,
      isStart: idx === 0,
      isCurrent: idx === deduped.length - 1,
      statusColor: evt.status ? STATUS_META[evt.status].accentColor : '#2563eb',
    }));
  }, [events]);

  useEffect(() => {
    setViewMode(tileMode === 'schematic' ? 'schematic' : 'map');
  }, [tileMode]);

  useEffect(() => {
    if (viewMode !== 'map' || !mapContainerRef.current) return;

    if (!mapRef.current) {
      mapRef.current = L.map(mapContainerRef.current, {
        zoomControl: false,
        attributionControl: false,
        center: [31.2304, 114.3055],
        zoom: 5,
      });
      layerGroupRef.current = L.layerGroup().addTo(mapRef.current);
    }

    const map = mapRef.current;
    const layerGroup = layerGroupRef.current!;

    // 清理旧图层
    map.eachLayer((layer) => {
      if (layer instanceof L.TileLayer) {
        map.removeLayer(layer);
      }
    });
    layerGroup.clearLayers();

    const activeTileKey: Exclude<MapTileMode, 'schematic'> =
      tileMode === 'osm' ? 'osm' : tileMode === 'amap' ? 'amap' : 'auto';
    const tileCfg = TILE_CONFIGS[activeTileKey];

    const subdomains = activeTileKey === 'osm' ? ['a', 'b', 'c'] : ['1', '2', '3', '4'];
    L.tileLayer(tileCfg.url, {
      subdomains,
      maxZoom: 18,
    }).addTo(map);

    if (points.length > 0) {
      const latLngs: L.LatLngExpression[] = points.map((p) => [p.lat, p.lng]);

      if (latLngs.length >= 2) {
        // 底层白色描边
        L.polyline(latLngs, {
          color: '#ffffff',
          weight: 7,
          opacity: 0.9,
          lineCap: 'round',
          lineJoin: 'round',
        }).addTo(layerGroup);

        // 主运输路线
        L.polyline(latLngs, {
          color: '#2563eb',
          weight: 4,
          opacity: 0.95,
          dashArray: '8 6',
          lineCap: 'round',
          lineJoin: 'round',
        }).addTo(layerGroup);
      }

      points.forEach((pt, idx) => {
        let html = '';
        if (pt.isCurrent) {
          html = `<div class="route-pulse-marker">
            <span class="route-pulse-ring" style="background:${pt.statusColor}44"></span>
            <span style="width:16px;height:16px;border-radius:9999px;background:${pt.statusColor};border:3px solid #fff;box-shadow:0 2px 8px rgba(0,0,0,0.28);display:block;position:relative;z-index:2;"></span>
          </div>`;
        } else if (pt.isStart) {
          html = `<div style="width:14px;height:14px;border-radius:9999px;background:#0f172a;border:3px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,0.25);"></div>`;
        } else {
          html = `<div style="width:11px;height:11px;border-radius:9999px;background:#2563eb;border:2px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,0.2);"></div>`;
        }

        const icon = L.divIcon({
          html,
          className: '',
          iconSize: [28, 28],
          iconAnchor: [14, 14],
        });

        const marker = L.marker([pt.lat, pt.lng], { icon }).addTo(layerGroup);
        marker.bindTooltip(
          `<div style="font-size:12px;font-weight:600;color:#0f172a;">${
            pt.isStart ? '起 · ' : pt.isCurrent ? '当前 · ' : `${idx + 1} · `
          }${pt.city}</div>`,
          { direction: 'top', offset: [0, -10], permanent: pt.isStart || pt.isCurrent }
        );
        marker.bindPopup(
          `<div style="max-width:220px;line-height:1.45;">
            <div style="font-weight:600;color:#0f172a;margin-bottom:2px;">${pt.city}</div>
            <div style="font-size:11px;color:#64748b;margin-bottom:4px;">${pt.time}</div>
            <div style="font-size:12px;color:#334155;">${pt.description}</div>
          </div>`
        );
      });

      const bounds = L.latLngBounds(latLngs);
      map.fitBounds(bounds, { padding: [38, 38], maxZoom: 11 });
    }

    const timer = setTimeout(() => map.invalidateSize(), 150);
    return () => clearTimeout(timer);
  }, [points, tileMode, viewMode]);

  useEffect(() => {
    return () => {
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
        layerGroupRef.current = null;
      }
    };
  }, []);

  const handleRecenter = () => {
    if (!mapRef.current || points.length === 0) return;
    const bounds = L.latLngBounds(points.map((p) => [p.lat, p.lng] as L.LatLngExpression));
    mapRef.current.fitBounds(bounds, { padding: [38, 38], maxZoom: 11 });
  };

  if (points.length === 0) {
    return (
      <div
        className={`${className} flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-slate-50 text-slate-400`}
      >
        <MapPin className="mb-2 h-7 w-7 opacity-60" />
        <p className="text-sm font-medium">暂无可解析的城市轨迹坐标</p>
        <p className="mt-1 text-xs">刷新最新物流轨迹后将自动生成路径地图</p>
      </div>
    );
  }

  return (
    <div className={`relative overflow-hidden rounded-2xl border border-slate-200 bg-slate-100 ${className}`}>
      {viewMode === 'map' ? (
        <div ref={mapContainerRef} className="h-full w-full" />
      ) : (
        <SchematicRouteMap points={points} />
      )}

      {/* 顶部起止摘要胶囊 */}
      <div className="pointer-events-none absolute left-3 top-3 z-[400] flex items-center gap-1.5 rounded-full bg-white/95 px-3 py-1.5 text-xs font-semibold text-slate-800 shadow-sm ring-1 ring-slate-200/80 backdrop-blur">
        <Navigation className="h-3.5 w-3.5 text-blue-600" />
        <span>{originCity || points[0]?.city}</span>
        <span className="text-slate-400">→</span>
        <span>{destinationCity || points[points.length - 1]?.city}</span>
        <span className="ml-1 rounded-full bg-blue-50 px-1.5 py-0.5 text-[10px] font-medium text-blue-700">
          {points.length} 节点
        </span>
      </div>

      {/* 右上角控制按钮 */}
      <div className="absolute right-3 top-3 z-[400] flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => setViewMode((v) => (v === 'map' ? 'schematic' : 'map'))}
          className="flex h-8 items-center gap-1 rounded-lg bg-white/95 px-2.5 text-xs font-medium text-slate-700 shadow-sm ring-1 ring-slate-200/80 transition hover:bg-slate-50"
          title="切换地图/路线示意图"
        >
          <Layers className="h-3.5 w-3.5" />
          <span>{viewMode === 'map' ? '示意图' : '底图'}</span>
        </button>
        {viewMode === 'map' && (
          <button
            type="button"
            onClick={handleRecenter}
            className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/95 text-slate-700 shadow-sm ring-1 ring-slate-200/80 transition hover:bg-slate-50"
            title="重置视野"
          >
            <LocateFixed className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* 底部当前位置条 */}
      <div className="pointer-events-none absolute bottom-3 left-3 right-3 z-[400] flex items-center justify-between gap-2 rounded-xl bg-white/95 px-3 py-2 text-xs shadow-sm ring-1 ring-slate-200/80 backdrop-blur">
        <div className="flex min-w-0 items-center gap-2">
          <span
            className="h-2.5 w-2.5 shrink-0 rounded-full"
            style={{ backgroundColor: points[points.length - 1]?.statusColor }}
          />
          <span className="truncate font-medium text-slate-800">
            最新：{points[points.length - 1]?.city}
          </span>
          <span className="hidden truncate text-slate-500 sm:inline">
            {points[points.length - 1]?.time}
          </span>
        </div>
        <span className="shrink-0 text-[11px] text-slate-500">
          {viewMode === 'schematic'
            ? '离线拓扑模式'
            : tileMode === 'osm'
              ? 'OSM 底图'
              : '高德底图'}
        </span>
      </div>
    </div>
  );
};

const SchematicRouteMap: React.FC<{ points: RoutePoint[] }> = ({ points }) => {
  const projected = useMemo(() => {
    const lats = points.map((p) => p.lat);
    const lngs = points.map((p) => p.lng);
    const minLat = Math.min(...lats);
    const maxLat = Math.max(...lats);
    const minLng = Math.min(...lngs);
    const maxLng = Math.max(...lngs);
    const latSpan = Math.max(maxLat - minLat, 1);
    const lngSpan = Math.max(maxLng - minLng, 1);

    return points.map((pt) => {
      const x = 60 + ((pt.lng - minLng) / lngSpan) * 480;
      const y = 175 - ((pt.lat - minLat) / latSpan) * 115;
      return { ...pt, x, y };
    });
  }, [points]);

  const pathD = projected
    .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(' ');

  return (
    <div className="h-full w-full bg-gradient-to-br from-slate-900 via-slate-800 to-blue-950">
      <svg viewBox="0 0 600 240" className="h-full w-full">
        <defs>
          <pattern id="grid" width="30" height="30" patternUnits="userSpaceOnUse">
            <path
              d="M 30 0 L 0 0 0 30"
              fill="none"
              stroke="rgba(148,163,184,0.12)"
              strokeWidth="1"
            />
          </pattern>
        </defs>
        <rect width="600" height="240" fill="url(#grid)" />

        <path
          d={pathD}
          fill="none"
          stroke="rgba(59,130,246,0.28)"
          strokeWidth="10"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d={pathD}
          fill="none"
          stroke="#60a5fa"
          strokeWidth="3"
          strokeDasharray="7 6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {projected.map((pt, idx) => (
          <g key={`${pt.city}-${idx}`}>
            {pt.isCurrent && (
              <circle
                cx={pt.x}
                cy={pt.y}
                r="14"
                fill={pt.statusColor}
                opacity="0.25"
              />
            )}
            <circle
              cx={pt.x}
              cy={pt.y}
              r={pt.isCurrent ? 7 : pt.isStart ? 6 : 5}
              fill={pt.isCurrent ? pt.statusColor : pt.isStart ? '#f8fafc' : '#3b82f6'}
              stroke="#0f172a"
              strokeWidth="2.5"
            />
            <text
              x={pt.x}
              y={pt.y - 12}
              textAnchor="middle"
              fill="#f1f5f9"
              fontSize="12"
              fontWeight={pt.isStart || pt.isCurrent ? '700' : '500'}
            >
              {pt.city}
            </text>
          </g>
        ))}
      </svg>
    </div>
  );
};
