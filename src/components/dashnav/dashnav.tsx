import { Bell, Menu, Plus, Search, Ticket, Share2, CalendarDays, FileText, Copy, Check, ChevronDown, Sparkles, Coins, ArrowRight, Zap } from 'lucide-react';
import { useSidebar } from '@/components/ui/sidebar';
import { useEffect, useState, useRef, useCallback } from 'react';
import api from '@/api';
import { getResumeTemplates } from '@/services/resumeServices';
import { buildSharedResumeUrl } from '@/pages/ResumeSharedPreview';
interface ProfileData {
    name: {
        first_name: string;
        middle_name?: string;
        last_name: string;
    };
    image?: string;
    isWelcomeBonusRedeemed?: boolean;
    credits?: number;
    purchased_credits?: number;
    coupon_code?: string;
}

// ── credit pack config (single source of truth for pricing + bonus math) ───
const CREDIT_PACKS = [
    { amount: 50, base: 50, bonusPct: 10, icon: 'sm' as const, popular: false },
    { amount: 100, base: 100, bonusPct: 10, icon: 'md' as const, popular: true },
    { amount: 250, base: 250, bonusPct: 10, icon: 'lg' as const, popular: false },
];

interface DashNavProps {
    heading: string;
    zindex?: number;
    dashboardSearch?: string;
    onDashboardSearch?: (value: string) => void;
    onUpcomingInterviewClick?: () => void;
    hasUpcomingInterview?: boolean;
    onGreetingNameChange?: (name: string) => void;
}

export default function DashNav({
    heading,
    zindex,
    dashboardSearch,
    onDashboardSearch,
    onUpcomingInterviewClick,
    hasUpcomingInterview = false,
    onGreetingNameChange,
}: DashNavProps) {
    const { toggleSidebar } = useSidebar();
    const [showProfileDropdown, setShowProfileDropdown] = useState(false);
    const [showCreditsDropdown, setShowCreditsDropdown] = useState(false);
    const [profileData, setProfileData] = useState<ProfileData | null>(null);
    const [profileLoading, setProfileLoading] = useState(false);
    const [imgError, setImgError] = useState(false);
    const dropdownRef = useRef<HTMLDivElement | null>(null);

    // ── fetch profile (single source of truth for profile + credits) ───────────
    const loadProfile = useCallback(async () => {
        try {
            const userData = JSON.parse(localStorage.getItem('user') || 'null');
            const token = userData?.token;
            if (!token) return;

            setProfileLoading(true);
            const resp = await api.get('/personal-details/profile-data', {
                headers: { Authorization: `Bearer ${token}` },
            });
            const data = resp?.data ?? resp;
            if (data) {
                setProfileData(data);
                const firstName = data?.name?.first_name?.trim();
                if (firstName) onGreetingNameChange?.(firstName);
            }
        } catch (err) {
            console.warn('Failed to load profile data', err);
        } finally {
            setProfileLoading(false);
        }
    }, [onGreetingNameChange]);

    useEffect(() => {
        loadProfile();
    }, [loadProfile]);

    useEffect(() => {
        const handleCreditsRefresh = () => {
            loadProfile();
        };

        window.addEventListener('credits:refresh', handleCreditsRefresh);
        return () => window.removeEventListener('credits:refresh', handleCreditsRefresh);
    }, [loadProfile]);

    // ── close dropdown on outside click ───────────────────────────────────────
    useEffect(() => {
        const onDocClick = (e: MouseEvent) => {
            if (!dropdownRef.current) return;
            if (dropdownRef.current.contains(e.target as Node)) return;
            setShowProfileDropdown(false);
        };
        if (showProfileDropdown) document.addEventListener('mousedown', onDocClick);
        return () => document.removeEventListener('mousedown', onDocClick);
    }, [showProfileDropdown]);

    // ── share modal ────────────────────────────────────────────────────────────
    const [showShareModal, setShowShareModal] = useState(false);
    const [templates, setTemplates] = useState<any[]>([]);
    const [templatesLoading, setTemplatesLoading] = useState(false);
    const [copyStatus, setCopyStatus] = useState<string | null>(null);
    const [copiedId, setCopiedId] = useState<string | null>(null);
    const [couponCopied, setCouponCopied] = useState(false);
    const [showBuyCreditsModal, setShowBuyCreditsModal] = useState(false);
    const [selectedPack, setSelectedPack] = useState<number>(100);

    const fetchTemplates = async () => {
        try {
            const userData = JSON.parse(localStorage.getItem('user') || 'null');
            const userId = userData?.user_id;
            const token = userData?.token;
            if (!userId || !token) return;
            setTemplatesLoading(true);
            const list = await getResumeTemplates(userId, token);
            setTemplates(Array.isArray(list) ? list : []);
        } catch (err) {
            console.warn('Failed to load resume templates', err);
            setTemplates([]);
        } finally {
            setTemplatesLoading(false);
        }
    };

    // ── derived values ─────────────────────────────────────────────────────────
    const displayName = profileData
        ? [profileData.name.first_name, profileData.name.last_name].filter(Boolean).join(' ')
        : null;

    const hasValidImage = !!profileData?.image && !imgError;

    const formattedCredits =
        profileData?.credits != null
            ? Number(profileData.credits).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
            : '0.00';

    const formattedPurchasedCredits =
        profileData?.purchased_credits != null
            ? Number(profileData.purchased_credits).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
            : '0.00';

    return (
        <>
            <nav className={`relative z-[${zindex || 50}] flex items-center justify-between gap-5 border-b border-orange-100 bg-white px-4 py-3.5 sm:px-6`}>
                <div className="flex min-w-0 flex-1 items-center">
                    {!onDashboardSearch && (
                        <div className="text-lg font-medium text-gray-700">{heading}</div>
                    )}
                    {onDashboardSearch && (
                        <label className="relative hidden w-full max-w-[680px] md:block">
                            <Search
                                aria-hidden="true"
                                className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#76665b]"
                            />
                            <input
                                type="search"
                                value={dashboardSearch ?? ""}
                                onChange={(event) => onDashboardSearch(event.target.value)}
                                placeholder="Search dashboard actions..."
                                aria-label="Search dashboard actions"
                                className="h-10 w-full rounded-full border border-[#eee2d8] bg-[#fffdfb] pl-11 pr-4 text-sm text-[#30251d] outline-none transition placeholder:text-[#9b8b7f] focus:border-[#e85b00] focus:ring-2 focus:ring-[#e85b00]/15"
                            />
                        </label>
                    )}
                </div>

                <div className="flex items-center gap-2">
                    {onUpcomingInterviewClick && (
                        <button
                            type="button"
                            onClick={onUpcomingInterviewClick}
                            aria-label={
                                hasUpcomingInterview
                                    ? "View upcoming interview reminder"
                                    : "Go to interview schedule"
                            }
                            title={
                                hasUpcomingInterview
                                    ? "Upcoming interview"
                                    : "Interview schedule"
                            }
                            className="relative flex h-10 w-10 items-center justify-center rounded-full text-[#493a30] transition hover:bg-orange-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e85b00]"
                        >
                            <Bell size={19} />
                            {hasUpcomingInterview && (
                                <span
                                    aria-hidden="true"
                                    className="absolute right-1 top-1 h-2.5 w-2.5 rounded-full border-2 border-white bg-[#c94d00]"
                                />
                            )}
                        </button>
                    )}
                    {/* Profile pill + dropdown */}
                    <div className="relative" ref={dropdownRef}>
                        <button
                            onClick={() => setShowProfileDropdown((s) => !s)}
                            className="flex items-center gap-2 pl-1 pr-3 h-9 rounded-full border border-gray-200 bg-white hover:bg-gray-50 transition"
                            aria-expanded={showProfileDropdown}
                            aria-haspopup="true"
                        >
                            <span className="w-7 h-7 rounded-full overflow-hidden bg-gradient-to-br from-orange-400 to-orange-500 flex items-center justify-center flex-shrink-0">
                                {hasValidImage ? (
                                    <img
                                        src={profileData!.image}
                                        alt={displayName ?? 'Profile'}
                                        onError={() => setImgError(true)}
                                        className="w-full h-full object-cover"
                                    />
                                ) : (
                                    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="white" className="w-4 h-4">
                                        <path d="M12 12c2.7 0 4.8-2.1 4.8-4.8S14.7 2.4 12 2.4 7.2 4.5 7.2 7.2 9.3 12 12 12zm0 2.4c-3.2 0-9.6 1.6-9.6 4.8v2.4h19.2v-2.4c0-3.2-6.4-4.8-9.6-4.8z" />
                                    </svg>
                                )}
                            </span>

                            <span className="text-sm text-gray-700 hidden sm:block">
                                {profileLoading ? (
                                    <span className="inline-block w-24 h-3 bg-gray-200 rounded animate-pulse" />
                                ) : displayName ? (
                                    <>
                                        <span className="text-gray-400 font-normal">Hi, </span>
                                        <span className="font-medium">{displayName}</span>
                                    </>
                                ) : (
                                    'My Profile'
                                )}
                            </span>

                            <svg
                                className={`w-3 h-3 text-gray-400 ml-0.5 transition-transform ${showProfileDropdown ? 'rotate-180' : ''}`}
                                viewBox="0 0 10 6"
                                fill="none"
                            >
                                <path d="M1 1l4 4 4-4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                            </svg>
                        </button>

                        {showProfileDropdown && (
                            <div className="absolute right-0 mt-2 w-56 z-[110] animate-in fade-in slide-in-from-top-1 duration-150">
                                <div className="absolute right-5 -top-1.5 w-3 h-3 bg-white border-l border-t border-gray-200 transform rotate-45 z-10" />

                                <div className="relative rounded-xl shadow-lg border border-gray-100 bg-white overflow-hidden">
                                    <div className="px-4 py-3 bg-gradient-to-br from-orange-50 to-orange-100 border-b border-orange-100 flex items-center gap-3">
                                        <span className="w-9 h-9 rounded-full overflow-hidden bg-gradient-to-br from-orange-400 to-orange-500 flex items-center justify-center flex-shrink-0 shadow">
                                            {hasValidImage ? (
                                                <img src={profileData!.image} alt={displayName ?? 'Profile'} className="w-full h-full object-cover" />
                                            ) : (
                                                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="white" className="w-5 h-5">
                                                    <path d="M12 12c2.7 0 4.8-2.1 4.8-4.8S14.7 2.4 12 2.4 7.2 4.5 7.2 7.2 9.3 12 12 12zm0 2.4c-3.2 0-9.6 1.6-9.6 4.8v2.4h19.2v-2.4c0-3.2-6.4-4.8-9.6-4.8z" />
                                                </svg>
                                            )}
                                        </span>
                                        <div className="min-w-0">
                                            <div className="text-sm font-semibold text-gray-800 truncate">{displayName ?? '—'}</div>
                                            <div className="text-xs text-gray-500">Your Profile</div>
                                        </div>
                                    </div>

                                    <div>
                                        <button
                                            onClick={() => { setShowProfileDropdown(false); setShowShareModal(true); fetchTemplates(); }}
                                            className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-gray-700 hover:bg-gray-50 transition group"
                                        >
                                            <span className="w-7 h-7 rounded-full bg-blue-50 group-hover:bg-blue-100 flex items-center justify-center transition">
                                                <Share2 size={14} className="text-blue-500" />
                                            </span>
                                            Share Resume
                                        </button>

                                        <button
                                            onClick={() => window.open('https://nammaqa.com/meetups/', '_blank')}
                                            className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-gray-700 hover:bg-gray-50 transition group"
                                        >
                                            <span className="w-7 h-7 rounded-full bg-purple-50 group-hover:bg-purple-100 flex items-center justify-center transition">
                                                <CalendarDays size={14} className="text-purple-500" />
                                            </span>
                                            View Events
                                        </button>

                                        <div className="flex flex-col">
                                            <button
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    e.preventDefault();
                                                    setShowCreditsDropdown(!showCreditsDropdown);
                                                }}
                                                className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-gray-700 hover:bg-gray-50 transition group"
                                            >
                                                <span className="w-7 h-7 rounded-full bg-orange-50 group-hover:bg-orange-100 flex items-center justify-center transition flex-shrink-0">
                                                    <Plus size={14} className="text-orange-500" />
                                                </span>
                                                <span className="flex items-center justify-between w-full">
                                                    Credits
                                                    <ChevronDown size={14} className={`text-gray-400 transition-transform ${showCreditsDropdown ? 'rotate-180' : ''}`} />
                                                </span>
                                            </button>

                                            {showCreditsDropdown && (
                                                <div className="bg-gray-50/50 px-5 py-2.5 text-sm flex flex-col gap-2.5 border-y border-gray-100 animate-in fade-in slide-in-from-top-1 duration-150">
                                                    <div className="flex items-center justify-between">
                                                        <span className="text-gray-600">Purchased credits</span>
                                                        {profileData?.purchased_credits && profileData.purchased_credits > 0 ? (
                                                            <div className="flex items-center gap-2">
                                                                <span className="text-xs font-semibold bg-orange-100 text-orange-600 px-2 py-0.5 rounded-full">
                                                                    {profileLoading ? '…' : formattedPurchasedCredits}
                                                                </span>
                                                            </div>
                                                        ) : (
                                                            <button
                                                                onClick={() => {
                                                                    setShowCreditsDropdown(false);
                                                                    setShowProfileDropdown(false);
                                                                    setShowBuyCreditsModal(true);
                                                                }}
                                                                className="bg-orange-500 hover:bg-orange-600 text-white text-[10px] font-bold px-3 py-1 rounded-full transition shadow-sm"
                                                            >
                                                                Buy
                                                            </button>
                                                        )}
                                                    </div>
                                                    <div className="flex items-center justify-between">
                                                        <span className="text-gray-600">Bonus credits</span>
                                                        <span className="text-xs font-semibold bg-orange-100 text-orange-600 px-2 py-0.5 rounded-full">
                                                            {profileLoading ? '…' : formattedCredits}
                                                        </span>
                                                    </div>
                                                </div>
                                            )}
                                        </div>

                                        <div className="px-4 py-2.5">
                                            <div className="flex items-center gap-3 mb-1.5">
                                                <span className="w-7 h-7 rounded-full bg-green-50 flex items-center justify-center flex-shrink-0">
                                                    <Ticket size={14} className="text-green-500" />
                                                </span>
                                                <span className="text-sm text-gray-700">Coupon</span>
                                            </div>
                                            {profileData?.coupon_code ? (
                                                <div className="ml-10 flex items-center gap-2">
                                                    <div className="flex-1 flex items-center gap-1.5 bg-green-50 border border-green-200 border-dashed rounded-lg px-2.5 py-1.5 min-w-0">
                                                        <span className="text-xs font-mono font-semibold text-green-700 tracking-widest truncate">
                                                            {profileData.coupon_code}
                                                        </span>
                                                    </div>
                                                    <button
                                                        onClick={async () => {
                                                            try {
                                                                await navigator.clipboard.writeText(profileData.coupon_code!);
                                                                setCouponCopied(true);
                                                                setTimeout(() => setCouponCopied(false), 2000);
                                                            } catch { console.error('Failed to copy coupon'); }
                                                        }}
                                                        className={`flex-shrink-0 flex items-center gap-1 px-2 py-1.5 rounded-lg text-xs font-medium transition ${
                                                            couponCopied
                                                                ? 'bg-green-500 text-white'
                                                                : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                                                        }`}
                                                    >
                                                        {couponCopied ? <><Check size={12} />Copied</> : <><Copy size={12} />Copy</>}
                                                    </button>
                                                </div>
                                            ) : (
                                                <div className="ml-10 text-xs text-gray-400">No coupon available</div>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>

                    <button
                        onClick={() => toggleSidebar()}
                        className="w-9 h-9 flex items-center justify-center rounded-full border border-gray-200 bg-white hover:bg-gray-100 transition lg:hidden"
                    >
                        <Menu size={18} />
                    </button>
                </div>

                {/* Share Modal */}
                {showShareModal && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
                        <div className="absolute inset-0 bg-black/40" style={{ backdropFilter: 'blur(4px)' }} onClick={() => setShowShareModal(false)} />
                        <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-4xl p-4 z-20 overflow-hidden">
                            <div className="flex items-center justify-between mb-3">
                                <h3 className="text-lg font-semibold">Share Resume</h3>
                                <button onClick={() => setShowShareModal(false)} className="text-gray-500 hover:text-gray-700">✕</button>
                            </div>
                            <div className="max-h-[70vh] overflow-auto">
                                {templatesLoading ? (
                                    <div className="text-sm text-gray-500">Loading templates…</div>
                                ) : templates.length === 0 ? (
                                    <div className="text-sm text-gray-500">No templates found.</div>
                                ) : (
                                    <div className="grid grid-cols-1 gap-3 p-4">
                                        {templates.map((t) => {
                                            const templateId = t.resume_template_id || t.template_id;
                                            const isCopied = copiedId === templateId;
                                            return (
                                                <div key={templateId} className="flex flex-col md:flex-row items-start gap-3 p-4 border border-gray-200 rounded-lg hover:border-orange-300 hover:bg-orange-50 transition group">
                                                    <div className="flex items-center gap-3 w-full">
                                                        <span className="w-10 h-10 rounded-lg bg-red-100 flex items-center justify-center flex-shrink-0">
                                                            <FileText size={20} className="text-red-500" />
                                                        </span>
                                                        <div className="flex-1 min-w-0">
                                                            <div className="text-sm font-semibold text-gray-800 truncate">{t.template_name}</div>
                                                            <div className="text-xs text-gray-500">Resume</div>
                                                        </div>
                                                    </div>
                                                    <button
                                                        onClick={async () => {
                                                            try {
                                                                await navigator.clipboard.writeText(buildSharedResumeUrl(t.template_file_url));
                                                                setCopiedId(templateId);
                                                                setTimeout(() => setCopiedId(null), 2000);
                                                            } catch {
                                                                setCopyStatus('Copy failed');
                                                                setTimeout(() => setCopyStatus(null), 2000);
                                                            }
                                                        }}
                                                        className={`w-full items-center justify-center gap-2 px-3 py-2 rounded-lg text-sm font-medium transition ${isCopied ? 'bg-green-100 text-green-600' : 'bg-orange-500 text-white hover:bg-orange-600'}`}
                                                    >
                                                        {isCopied ? (
                                                            <><Check size={16} />Copied</>
                                                        ) : (
                                                            <div className="flex items-center justify-center gap-2"><Copy size={16} /><span>Copy URL</span></div>
                                                        )}
                                                    </button>
                                                </div>
                                            );
                                        })}
                                    </div>
                                )}
                            </div>
                            {copyStatus && <div className="mt-3 text-sm text-green-600">{copyStatus}</div>}
                        </div>
                    </div>
                )}

                {/* Buy Credits Modal */}
                {showBuyCreditsModal && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
                        <div
                            className="absolute inset-0 bg-black/50"
                            style={{ backdropFilter: 'blur(6px)' }}
                            onClick={() => setShowBuyCreditsModal(false)}
                        />

                        <div className="relative bg-white rounded-[28px] shadow-2xl w-full max-w-md z-20 overflow-hidden animate-in fade-in zoom-in-95 duration-200">
                            {/* Header banner */}
                            <div className="relative px-6 pt-6 pb-8 bg-gradient-to-br from-orange-500 via-orange-500 to-amber-400 overflow-hidden">
                                {/* soft decorative glows */}
                                <div className="absolute -top-8 -right-8 w-32 h-32 rounded-full bg-white/10 blur-2xl" />
                                <div className="absolute -bottom-10 left-10 w-24 h-24 rounded-full bg-white/10 blur-2xl" />

                                <button
                                    onClick={() => setShowBuyCreditsModal(false)}
                                    className="absolute top-4 right-4 w-8 h-8 rounded-full bg-white/20 hover:bg-white/30 text-white flex items-center justify-center transition backdrop-blur-sm"
                                    aria-label="Close"
                                >
                                    ✕
                                </button>

                                <div className="relative flex items-center gap-2 text-white/90 text-xs font-semibold tracking-wide uppercase mb-2">
                                    <Sparkles size={14} />
                                    Top up
                                </div>
                                <h3 className="relative text-2xl font-bold text-white mb-1">Buy Credits</h3>
                                <p className="relative text-sm text-white/85">
                                    Every pack includes a bonus, added to your balance instantly.
                                </p>
                            </div>

                            {/* Pack list */}
                            <div className="px-5 -mt-4 pb-2 flex flex-col gap-3 relative">
                                {CREDIT_PACKS.map((pack) => {
                                    const bonus = Math.round((pack.amount * pack.bonusPct) / 100);
                                    const total = pack.base + bonus;
                                    const isSelected = selectedPack === pack.amount;
                                    const sizeMap = { sm: 'w-9 h-9', md: 'w-10 h-10', lg: 'w-11 h-11' } as const;
                                    const iconSizeMap = { sm: 16, md: 18, lg: 20 } as const;

                                    return (
                                        <button
                                            key={pack.amount}
                                            onClick={() => setSelectedPack(pack.amount)}
                                            className={`relative w-full text-left rounded-2xl border-2 bg-white p-4 flex items-center gap-3 transition-all ${
                                                isSelected
                                                    ? 'border-orange-500 shadow-[0_8px_24px_-8px_rgba(249,115,22,0.45)] -translate-y-0.5'
                                                    : 'border-gray-100 hover:border-orange-200 hover:-translate-y-0.5 hover:shadow-md'
                                            }`}
                                        >
                                            {pack.popular && (
                                                <span className="absolute -top-2.5 left-4 bg-gray-900 text-white text-[10px] font-bold tracking-wide uppercase px-2.5 py-0.5 rounded-full shadow">
                                                    Most popular
                                                </span>
                                            )}

                                            <span
                                                className={`${sizeMap[pack.icon]} rounded-xl flex items-center justify-center flex-shrink-0 ${
                                                    isSelected
                                                        ? 'bg-gradient-to-br from-orange-400 to-amber-500 text-white'
                                                        : 'bg-orange-50 text-orange-500'
                                                }`}
                                            >
                                                <Coins size={iconSizeMap[pack.icon]} />
                                            </span>

                                            <div className="flex-1 min-w-0">
                                                <div className="flex items-baseline gap-1.5">
                                                    <span className="text-lg font-bold text-gray-900">₹{pack.amount}</span>
                                                    <span className="text-xs text-gray-400">pack</span>
                                                </div>
                                                <div className="flex items-center gap-1.5 mt-0.5">
                                                    <span className="text-xs text-gray-500">{pack.base} credits</span>
                                                    <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-emerald-600 bg-emerald-50 px-1.5 py-0.5 rounded-full">
                                                        <Zap size={9} className="fill-emerald-600" />
                                                        +{bonus} bonus
                                                    </span>
                                                </div>
                                            </div>

                                            <div className="flex flex-col items-end flex-shrink-0">
                                                <span className="text-sm font-extrabold text-gray-900 tabular-nums">{total}</span>
                                                <span className="text-[10px] text-gray-400 uppercase tracking-wide">total</span>
                                            </div>
                                        </button>
                                    );
                                })}
                            </div>

                            {/* Footer / CTA */}
                            <div className="px-5 pt-2 pb-5">
                                <button
                                    onClick={() => {
                                        setShowBuyCreditsModal(false);
                                        window.location.href = `/credits?pack=${selectedPack}`;
                                    }}
                                    className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 text-white font-bold text-sm flex items-center justify-center gap-2 shadow-lg shadow-orange-500/25 transition"
                                >
                                    Continue with ₹{selectedPack} pack
                                    <ArrowRight size={16} />
                                </button>
                                <p className="text-center text-[11px] text-gray-400 mt-3">
                                    Secure checkout · Credits are added to your account instantly
                                </p>
                            </div>
                        </div>
                    </div>
                )}
            </nav>
        </>
    );
}