import type { CarrierInfo } from '../types/tracking';

export const CARRIERS: CarrierInfo[] = [
  {
    code: 'shunfeng',
    name: '顺丰速运',
    shortName: '顺丰',
    color: '#1e293b',
    bgClass: 'bg-slate-900',
    textClass: 'text-white',
    phone: '95338',
    requiresPhoneLast4: true,
    patterns: [/^SF\d{12,15}$/i],
  },
  {
    code: 'jd',
    name: '京东物流',
    shortName: '京东',
    color: '#e11d48',
    bgClass: 'bg-rose-600',
    textClass: 'text-white',
    phone: '950616',
    patterns: [/^JD[A-Z0-9]{10,16}$/i],
  },
  {
    code: 'zhongtong',
    name: '中通快递',
    shortName: '中通',
    color: '#2563eb',
    bgClass: 'bg-blue-600',
    textClass: 'text-white',
    phone: '95311',
    patterns: [/^(73|75|78|76|77|54|52)\d{12}$/],
  },
  {
    code: 'yuantong',
    name: '圆通速递',
    shortName: '圆通',
    color: '#7c3aed',
    bgClass: 'bg-violet-600',
    textClass: 'text-white',
    phone: '95554',
    patterns: [/^YT\d{13}$/i, /^(80|88|60|G)\d{10,14}$/i],
  },
  {
    code: 'yunda',
    name: '韵达速递',
    shortName: '韵达',
    color: '#d97706',
    bgClass: 'bg-amber-500',
    textClass: 'text-white',
    phone: '95546',
    patterns: [/^(43|46|31|39|10|12)\d{11,13}$/],
  },
  {
    code: 'shentong',
    name: '申通快递',
    shortName: '申通',
    color: '#ea580c',
    bgClass: 'bg-orange-500',
    textClass: 'text-white',
    phone: '95543',
    patterns: [/^(77|33|22|26)\d{11,13}$/],
  },
  {
    code: 'jtexpress',
    name: '极兔速递',
    shortName: '极兔',
    color: '#dc2626',
    bgClass: 'bg-red-600',
    textClass: 'text-white',
    phone: '956025',
    requiresPhoneLast4: true,
    patterns: [/^JT\d{12,15}$/i],
  },
  {
    code: 'ems',
    name: 'EMS 邮政速递',
    shortName: 'EMS',
    color: '#059669',
    bgClass: 'bg-emerald-600',
    textClass: 'text-white',
    phone: '11183',
    patterns: [/^[A-Z]{2}\d{9}[A-Z]{2}$/i, /^1\d{12}$/],
  },
  {
    code: 'debangkuaidi',
    name: '德邦快递',
    shortName: '德邦',
    color: '#0284c7',
    bgClass: 'bg-sky-600',
    textClass: 'text-white',
    phone: '95353',
    patterns: [/^DPK\d{12}$/i],
  },
  {
    code: 'danniao',
    name: '丹鸟 / 菜鸟速递',
    shortName: '丹鸟',
    color: '#0891b2',
    bgClass: 'bg-cyan-600',
    textClass: 'text-white',
    phone: '400-178-7878',
    patterns: [/^61\d{13}$/],
  },
];

export function detectCarrier(trackingNumber: string): CarrierInfo | undefined {
  const normalized = trackingNumber.trim().toUpperCase();
  if (!normalized) return undefined;
  return CARRIERS.find((carrier) =>
    carrier.patterns.some((pattern) => pattern.test(normalized))
  );
}

export function getCarrierByCode(code: string): CarrierInfo {
  return (
    CARRIERS.find((c) => c.code === code) ?? {
      code,
      name: '其他快递',
      shortName: '快递',
      color: '#475569',
      bgClass: 'bg-slate-600',
      textClass: 'text-white',
      patterns: [],
    }
  );
}
