import { useState } from 'react';
import {
  Briefcase,
  Check,
  Copy,
  Headphones,
  KeyRound,
  LogIn,
  Package,
  ShieldCheck,
  Store,
  User,
  Users,
  X,
} from 'lucide-react';
import { SAMPLE_CREDENTIALS, SampleCredential } from '../data/demoCredentials.ts';
import { Language } from '../types/optics.ts';

interface AccessCredentialsModalProps {
  isOpen: boolean;
  lang: Language;
  activeEmail?: string | null;
  isLiveGoogleUser: boolean;
  onClose: () => void;
  onSelectCredential: (cred: SampleCredential) => void;
  onGoogleSignIn: () => void;
}

export function AccessCredentialsModal({
  isOpen,
  lang,
  activeEmail,
  isLiveGoogleUser,
  onClose,
  onSelectCredential,
  onGoogleSignIn,
}: AccessCredentialsModalProps) {
  const [emailInput, setEmailInput] = useState('');
  const [passcodeInput, setPasscodeInput] = useState('');
  const [loginError, setLoginError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1800);
    } catch {
      // Fallback if clipboard API is restricted
      setCopiedId(id);
    }
  };

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    const normalizedEmail = emailInput.trim().toLowerCase();
    const normalizedPass = passcodeInput.trim();
    const matched = SAMPLE_CREDENTIALS.find(
      (c) => c.email.toLowerCase() === normalizedEmail && c.passcode === normalizedPass
    );
    if (!matched) {
      setLoginError(
        lang === 'ar'
          ? 'بيانات الدخول التجريبية غير مطابقة. انسخ أي بريد إلكتروني ورمز مرور من البطاقات أدناه.'
          : 'Invalid sample credentials. Copy an email and passcode from the role cards below.'
      );
      return;
    }
    onSelectCredential(matched);
    onClose();
  };

  const roleIcon = (role: SampleCredential['role']) => {
    if (role === 'admin') return <ShieldCheck className="w-4 h-4 text-[#FF6845]" />;
    if (role === 'support') return <Headphones className="w-4 h-4 text-[#0B4A6F]" />;
    if (role === 'supplier_owner' || role === 'supplier_manager' || role === 'supplier_staff') {
      return <Package className="w-4 h-4 text-[#FF6845]" />;
    }
    if (role === 'shop_owner') return <Store className="w-4 h-4 text-[#0B4A6F]" />;
    if (role === 'shop_manager') return <Briefcase className="w-4 h-4 text-[#0B4A6F]" />;
    if (role === 'shop_staff') return <Users className="w-4 h-4 text-[#0B4A6F]" />;
    return <User className="w-4 h-4 text-[#0B4A6F]" />;
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white border border-zinc-200 rounded-xl max-w-4xl w-full max-h-[92vh] overflow-y-auto shadow-xl">
        <div className="sticky top-0 z-10 bg-zinc-50 border-b border-zinc-200 px-6 py-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <KeyRound className="w-5 h-5 text-[#0B4A6F]" />
            <div>
              <h2 className="font-display text-2xl font-semibold text-[#0B4A6F]">
                {lang === 'ar'
                  ? 'بيانات الدخول التجريبية لمراجعة جميع اللوحات'
                  : 'Sample Access Credentials & Dashboard Switcher'}
              </h2>
              <p className="text-xs text-zinc-600">
                {lang === 'ar'
                  ? 'استخدم بيانات الاعتماد أدناه أو التبديل الفوري لاختبار لوحة الإدارة، التاجر، الموظف، والعميل.'
                  : 'Test every Optics Arabia dashboard with sample credentials or instant 1-click role access.'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close credentials"
            className="p-2 rounded-lg text-zinc-600 hover:bg-zinc-200/60 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-6">
          {/* Manual Credential Sign-In Form + Live Google Auth Option */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
            <form
              onSubmit={handleManualSubmit}
              className="lg:col-span-8 bg-zinc-50 border border-zinc-200 rounded-xl p-4 space-y-3"
            >
              <p className="text-xs font-semibold text-[#0B4A6F]">
                {lang === 'ar'
                  ? 'تسجيل الدخول ببيانات الاختبار'
                  : 'Sign In With Sample Access Credentials'}
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="email"
                  required
                  value={emailInput}
                  onChange={(e) => setEmailInput(e.target.value)}
                  placeholder="owner.abdoun@opticsarabia.jo"
                  className="px-3 py-2 bg-white border border-zinc-200 rounded-lg text-xs font-mono"
                />
                <input
                  type="text"
                  required
                  value={passcodeInput}
                  onChange={(e) => setPasscodeInput(e.target.value)}
                  placeholder="OA-VENDOR-2026"
                  className="px-3 py-2 bg-white border border-zinc-200 rounded-lg text-xs font-mono"
                />
              </div>
              {loginError && <p className="text-xs text-red-700 font-medium">{loginError}</p>}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] text-zinc-600">
                  {lang === 'ar'
                    ? 'يمكنك أيضاً الضغط على "تعبئة" أو "دخول مباشر" على أي بطاقة دور بالأسفل.'
                    : 'Click Fill or Launch on any role card below for instant testing.'}
                </span>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-[#FF6845] text-[#111315] text-xs font-semibold hover:bg-[#F25430] whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {lang === 'ar' ? 'دخول بالبيانات التجريبية' : 'Sign In with Credentials'}
                </button>
              </div>
            </form>

            <div className="lg:col-span-4 bg-zinc-50 border border-zinc-200 rounded-xl p-4 flex flex-col justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-[#0B4A6F]">
                  {lang === 'ar' ? 'حساب جوجل المباشر (Firestore)' : 'Live Google Account (Firestore)'}
                </p>
                <p className="text-[11px] text-zinc-700 mt-1 leading-relaxed">
                  {isLiveGoogleUser
                    ? lang === 'ar'
                      ? `متصل بحساب Google (${activeEmail}) لحفظ البيانات في السحابة.`
                      : `Connected with Google (${activeEmail}) for live Firestore persistence.`
                    : lang === 'ar'
                      ? 'سجّل بحساب Google للحفظ الدائم في قاعدة بيانات Firestore.'
                      : 'Sign in with Google for live Firestore database persistence.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onGoogleSignIn();
                }}
                className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-[#0B4A6F] text-white text-xs font-semibold hover:bg-[#083854] cursor-pointer"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>{lang === 'ar' ? 'تسجيل بحساب Google' : 'Google Sign-In'}</span>
              </button>
            </div>
          </div>

          {/* 4 Sample Credential Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {SAMPLE_CREDENTIALS.map((cred) => {
              const isCurrent = activeEmail?.toLowerCase() === cred.email.toLowerCase();
              return (
                <div
                  key={cred.id}
                  className={`rounded-xl border p-5 space-y-3.5 transition-colors ${
                    isCurrent
                      ? 'bg-white border-[#FF6845] ring-1 ring-[#FF6845]/40'
                      : 'bg-white border-zinc-200'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2 text-xs font-semibold text-[#0B4A6F]">
                        {roleIcon(cred.role)}
                        <span>{lang === 'ar' ? cred.titleAr : cred.titleEn}</span>
                      </div>
                      <p className="text-sm font-semibold text-zinc-900 mt-1">{cred.fullName}</p>
                      {cred.assignedShopNameEn && (
                        <p className="text-[11px] text-zinc-600">
                          {lang === 'ar' ? cred.assignedShopNameAr : cred.assignedShopNameEn}
                        </p>
                      )}
                    </div>
                    {isCurrent && (
                      <span className="px-2 py-0.5 rounded bg-[#FF6845] text-[#111315] text-[11px] font-semibold shrink-0">
                        {lang === 'ar' ? 'نشط الآن' : 'Active'}
                      </span>
                    )}
                  </div>

                  <p className="text-xs text-zinc-700 leading-relaxed">
                    {lang === 'ar' ? cred.summaryAr : cred.summaryEn}
                  </p>

                  {/* Copyable Credentials Box */}
                  <div className="bg-zinc-50 border border-zinc-200 rounded-lg p-3 space-y-1.5 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-zinc-600">Email:</span>
                      <div className="flex items-center gap-2">
                        <code className="font-mono text-zinc-900 font-medium">{cred.email}</code>
                        <button
                          type="button"
                          onClick={() => handleCopy(`${cred.id}_email`, cred.email)}
                          className="text-[#0B4A6F] hover:text-[#FF6845] cursor-pointer"
                          title="Copy email"
                        >
                          {copiedId === `${cred.id}_email` ? (
                            <Check className="w-3.5 h-3.5" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-zinc-600">Passcode:</span>
                      <div className="flex items-center gap-2">
                        <code className="font-mono text-zinc-900 font-semibold">
                          {cred.passcode}
                        </code>
                        <button
                          type="button"
                          onClick={() => handleCopy(`${cred.id}_pass`, cred.passcode)}
                          className="text-[#0B4A6F] hover:text-[#FF6845] cursor-pointer"
                          title="Copy passcode"
                        >
                          {copiedId === `${cred.id}_pass` ? (
                            <Check className="w-3.5 h-3.5" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Scope list (unboxed) */}
                  <p className="text-[11px] text-zinc-600">
                    {(lang === 'ar' ? cred.dashboardsAr : cred.dashboardsEn).join(' · ')}
                  </p>

                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setEmailInput(cred.email);
                        setPasscodeInput(cred.passcode);
                        setLoginError(null);
                      }}
                      className="px-3 py-2 rounded-lg border border-zinc-200 bg-white text-xs font-medium text-[#0B4A6F] hover:bg-zinc-50 cursor-pointer"
                    >
                      {lang === 'ar' ? 'تعبئة النموذج' : 'Fill Form'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onSelectCredential(cred);
                        onClose();
                      }}
                      className="flex-1 px-4 py-2 rounded-lg bg-[#FF6845] text-[#111315] text-xs font-semibold hover:bg-[#F25430] cursor-pointer"
                    >
                      {lang === 'ar' ? 'فتح لوحة هذا الدور' : `Launch ${cred.titleEn}`}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
