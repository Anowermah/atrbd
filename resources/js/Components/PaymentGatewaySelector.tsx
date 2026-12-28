import { CheckCircle2, CreditCard, Lock, Wallet } from 'lucide-react';

export type GatewayId = 'bkash' | 'manual_mfs' | 'nagad' | 'rocket' | 'sslcommerz' | 'wallet';

export interface GatewayOption {
    id: GatewayId;
    label: string;
    subtitle: string;
    enabled: boolean;
}

interface BuildOptions {
    platformSettings?: Record<string, any>;
    enabledOverrides?: Partial<Record<GatewayId, boolean>>;
    includeWallet?: boolean;
    walletBalance?: number;
}

export function buildGatewayOptions({
    platformSettings,
    enabledOverrides,
    includeWallet = false,
    walletBalance = 0,
}: BuildOptions): GatewayOption[] {
    const isEnabled = (id: GatewayId, defaultValue: boolean): boolean => {
        if (enabledOverrides && typeof enabledOverrides[id] === 'boolean') {
            return Boolean(enabledOverrides[id]);
        }
        if (id === 'bkash') {
            return platformSettings?.bkash_enabled !== false;
        }
        if (id === 'manual_mfs') {
            return platformSettings?.manual_payment_enabled !== false;
        }
        if (id === 'wallet') {
            return platformSettings?.wallet_payment_enabled !== false;
        }
        if (id === 'nagad') {
            return Boolean(platformSettings?.nagad_enabled);
        }
        if (id === 'rocket') {
            return Boolean(platformSettings?.rocket_enabled);
        }
        if (id === 'sslcommerz') {
            return Boolean(platformSettings?.sslcommerz_enabled);
        }
        return defaultValue;
    };

    const options: GatewayOption[] = [
        {
            id: 'bkash',
            label: 'bKash',
            subtitle: 'তাৎক্ষণিক অনলাইন পেমেন্ট',
            enabled: isEnabled('bkash', true),
        },
        {
            id: 'manual_mfs',
            label: 'Send Money (TrxID)',
            subtitle: 'bKash / Nagad / Rocket ম্যানুয়াল',
            enabled: isEnabled('manual_mfs', true),
        },
        ...(includeWallet
            ? [
                  {
                      id: 'wallet' as const,
                      label: `ওয়ালেট (৳${Math.round(Number(walletBalance || 0))})`,
                      subtitle: 'আপনার ATRBD ওয়ালেট ব্যালেন্স',
                      enabled: isEnabled('wallet', true),
                  },
              ]
            : []),
        {
            id: 'nagad',
            label: 'Nagad',
            subtitle: 'নগদ মার্চেন্ট গেটওয়ে',
            enabled: isEnabled('nagad', false),
        },
        {
            id: 'rocket',
            label: 'Rocket',
            subtitle: 'রকেট মোবাইল ব্যাংকিং',
            enabled: isEnabled('rocket', false),
        },
        {
            id: 'sslcommerz',
            label: 'Card / SSLCommerz',
            subtitle: 'ভিসা, মাস্টারকার্ড ও ব্যাংক',
            enabled: isEnabled('sslcommerz', false),
        },
    ];

    return options;
}

export function resolveDefaultGateway(options: GatewayOption[]): GatewayId {
    return options.find((o) => o.enabled)?.id || 'bkash';
}

interface PaymentGatewaySelectorProps {
    options: GatewayOption[];
    value: GatewayId;
    onChange: (id: GatewayId) => void;
    variant?: 'pills' | 'list';
}

export default function PaymentGatewaySelector({
    options,
    value,
    onChange,
    variant = 'list',
}: PaymentGatewaySelectorProps) {
    if (variant === 'pills') {
        return (
            <div className="flex flex-wrap items-center justify-center gap-2">
                {options.map((g) => {
                    const selected = g.enabled && value === g.id;
                    return (
                        <button
                            key={g.id}
                            type="button"
                            disabled={!g.enabled}
                            title={g.enabled ? g.subtitle : `${g.label} পেমেন্ট বর্তমানে বন্ধ (API কী যুক্ত নেই)`}
                            onClick={() => g.enabled && onChange(g.id)}
                            className={`px-3.5 py-1.5 rounded-full text-xs font-extrabold border inline-flex items-center gap-1.5 transition-all ${
                                !g.enabled
                                    ? 'bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed opacity-75'
                                    : selected
                                        ? 'emerald-gradient text-white border-brand-600 shadow-xs'
                                        : 'bg-brand-50/50 text-slate-700 border-emerald-200 hover:bg-brand-50'
                            }`}
                        >
                            {g.id === 'wallet' ? (
                                <Wallet className="w-3.5 h-3.5" />
                            ) : !g.enabled ? (
                                <Lock className="w-3 h-3" />
                            ) : (
                                <CreditCard className="w-3.5 h-3.5" />
                            )}
                            <span>{g.label}</span>
                            {g.enabled ? (
                                <span
                                    className={`text-[9px] px-1.5 py-0.2 rounded-full font-black ${
                                        selected ? 'bg-white/25 text-white' : 'bg-emerald-100 text-emerald-700'
                                    }`}
                                >
                                    চালু
                                </span>
                            ) : (
                                <span className="text-[9px] px-1.5 py-0.2 rounded-full bg-slate-200 text-slate-500 font-bold">
                                    বন্ধ
                                </span>
                            )}
                        </button>
                    );
                })}
            </div>
        );
    }

    return (
        <div className="space-y-2">
            {options.map((g) => {
                const selected = g.enabled && value === g.id;
                return (
                    <button
                        key={g.id}
                        type="button"
                        disabled={!g.enabled}
                        title={g.enabled ? g.subtitle : `${g.label} পেমেন্ট বর্তমানে বন্ধ (API কী যুক্ত নেই)`}
                        onClick={() => g.enabled && onChange(g.id)}
                        className={`w-full px-4 py-2.5 rounded-2xl border text-left text-xs font-extrabold flex items-center justify-between transition-all ${
                            !g.enabled
                                ? 'bg-slate-50 border-slate-200 text-slate-400 cursor-not-allowed opacity-75'
                                : selected
                                    ? 'bg-brand-50 border-brand-600 text-brand-900 shadow-2xs'
                                    : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                        }`}
                    >
                        <span className="flex items-center gap-2.5">
                            {g.id === 'wallet' ? (
                                <Wallet className="w-4 h-4 text-brand-600 shrink-0" />
                            ) : !g.enabled ? (
                                <Lock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                            ) : (
                                <CreditCard className="w-4 h-4 text-pink-600 shrink-0" />
                            )}
                            <span>
                                <span className="block">{g.label}</span>
                                <span className="block text-[10px] font-medium text-slate-500">{g.subtitle}</span>
                            </span>
                        </span>

                        {g.enabled ? (
                            <span className="inline-flex items-center gap-1.5">
                                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700">
                                    চালু
                                </span>
                                {selected && <CheckCircle2 className="w-4 h-4 text-brand-600" />}
                            </span>
                        ) : (
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-200 text-slate-500">
                                বন্ধ (API নেই)
                            </span>
                        )}
                    </button>
                );
            })}
        </div>
    );
}
