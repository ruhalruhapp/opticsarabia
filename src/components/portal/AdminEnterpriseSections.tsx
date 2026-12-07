import { useState } from 'react';
import { Activity, Building2, Coins, Layers, PackageCheck, Percent } from 'lucide-react';
import { t } from '../../data/i18n.ts';
import {
  assignBusinessSubscription,
  createPayoutStatement,
  saveCommissionRule,
  updatePayoutStatus,
  updateShopSettings,
} from '../../services/firestoreService.ts';
import {
  AuditLog,
  B2BOrder,
  BusinessSubscription,
  CommissionAdjustment,
  CommissionLedger,
  CommissionRule,
  Language,
  Payout,
  Shop,
  SubscriptionPlan,
} from '../../types/optics.ts';
import { formatAmmanDateTime, formatJOD, getB2BStatusLabel, roundJOD } from '../../utils/jordanOptics.ts';

interface AdminEnterpriseSectionsProps {
  lang: Language;
  isSupportOnly: boolean;
  allShops: Shop[];
  b2bOrders: B2BOrder[];
  plans: SubscriptionPlan[];
  subscriptions: BusinessSubscription[];
  auditLogs: AuditLog[];
  ledgerEntries?: CommissionLedger[];
  commissionAdjustments?: CommissionAdjustment[];
  commissionRules?: CommissionRule[];
  payouts?: Payout[];
  runAction: (label: string, fn: () => Promise<void>) => Promise<void>;
  onAssignSubscription?: (sub: BusinessSubscription) => Promise<void>;
  onUpdateShopSettings?: (shopId: string, updates: Partial<Shop>) => Promise<void>;
  onSaveCommissionRule?: (rule: CommissionRule, isNew: boolean) => Promise<void>;
  onCreatePayout?: (payout: Payout) => Promise<void>;
  onUpdatePayoutStatus?: (
    payoutId: string,
    updates: { status: Payout['status']; method?: Payout['method']; reference?: string }
  ) => Promise<void>;
}

export function AdminEnterpriseSections({
  lang,
  isSupportOnly,
  allShops,
  b2bOrders,
  plans,
  subscriptions,
  auditLogs,
  ledgerEntries = [],
  commissionAdjustments = [],
  commissionRules = [],
  payouts = [],
  runAction,
  onAssignSubscription,
  onUpdateShopSettings,
  onSaveCommissionRule,
  onCreatePayout,
  onUpdatePayoutStatus,
}: AdminEnterpriseSectionsProps) {
  const dict = t(lang);
  const [auditSearch, setAuditSearch] = useState('');
  const [entityFilter, setEntityFilter] = useState('');

  // Commission Rules Engine draft state
  const [ruleScope, setRuleScope] = useState<CommissionRule['scope']>('shop');
  const [ruleScopeId, setRuleScopeId] = useState(allShops[0]?.id || 'platform');
  const [ruleRate, setRuleRate] = useState(10);
  const [ruleFrom, setRuleFrom] = useState('2026-01-01');
  const [ruleUntil, setRuleUntil] = useState('');

  // Monthly Payout Statement generator state
  const [payoutShopId, setPayoutShopId] = useState(allShops[0]?.id || '');
  const [payoutMonth, setPayoutMonth] = useState('2026-12');
  const [payoutRefDrafts, setPayoutRefDrafts] = useState<Record<string, string>>({});
  const [payoutMethodDrafts, setPayoutMethodDrafts] = useState<Record<string, Payout['method']>>({});

  const wholesaleGmv = b2bOrders
    .filter((o) => o.status !== 'cancelled' && o.status !== 'rejected')
    .reduce((sum, o) => sum + o.totalAmount, 0);

  const subByBusiness = new Map(subscriptions.map((s) => [s.businessId, s]));

  const filteredLogs = auditLogs.filter((log) => {
    if (entityFilter && log.entityType !== entityFilter) return false;
    if (auditSearch.trim()) {
      const q = auditSearch.toLowerCase();
      return (
        log.action.toLowerCase().includes(q) ||
        log.entityId.toLowerCase().includes(q) ||
        (log.actorName || '').toLowerCase().includes(q) ||
        (log.notes || '').toLowerCase().includes(q)
      );
    }
    return true;
  });

  const targetShop = allShops.find((s) => s.id === payoutShopId) || allShops[0];
  const previewLedger = targetShop
    ? ledgerEntries.filter(
        (l) => l.shopId === targetShop.id && (l.periodMonth === payoutMonth || !l.periodMonth)
      )
    : [];
  const previewAdjs = targetShop
    ? commissionAdjustments.filter((a) => a.shopId === targetShop.id)
    : [];
  const previewGrossSales = roundJOD(previewLedger.reduce((s, l) => s + l.orderTotal, 0));
  const previewGrossComm = roundJOD(previewLedger.reduce((s, l) => s + l.commissionAmount, 0));
  const previewAdjsTotal = roundJOD(previewAdjs.reduce((s, a) => s + a.adjustmentAmount, 0));
  const previewNetPayable = roundJOD(previewGrossComm + previewAdjsTotal);

  return (
    <div className="space-y-8">
      {/* Subscription Plans Overview & Business Assignments */}
      {!isSupportOnly && (
        <section className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {plans.map((plan) => (
              <div
                key={plan.id}
                className="bg-white border border-zinc-200 rounded-xl p-5 space-y-2"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase font-mono text-[#0B4A6F]">
                    {plan.code}
                  </span>
                  <span className="font-mono text-sm font-semibold text-zinc-900 tabular-nums">
                    {plan.priceMonthly} {dict.jod}/mo
                  </span>
                </div>
                <p className="text-sm font-semibold text-zinc-900">
                  {lang === 'ar' ? plan.nameAr : plan.nameEn}
                </p>
                <p className="text-[11px] text-zinc-600">
                  Max {plan.maxProducts} SKUs · {plan.maxStaff} Staff
                </p>
                <p className="text-[11px] text-zinc-700 leading-relaxed">
                  {plan.features.join(' · ')}
                </p>
              </div>
            ))}
          </div>

          <div className="bg-white border border-zinc-200 rounded-xl overflow-x-auto">
            <div className="px-5 py-4 border-b border-zinc-200 flex items-center gap-2">
              <Layers className="w-4 h-4 text-[#0B4A6F]" />
              <h2 className="text-sm font-semibold text-[#0B4A6F]">
                Active Business Subscriptions ({allShops.length})
              </h2>
            </div>
            <table className="w-full text-xs">
              <thead className="bg-zinc-50 border-b border-zinc-200 text-zinc-800">
                <tr>
                  <th className="text-start px-4 py-3 font-medium">Business</th>
                  <th className="text-start px-4 py-3 font-medium">Capabilities</th>
                  <th className="text-start px-4 py-3 font-medium">Plan</th>
                  <th className="text-start px-4 py-3 font-medium">Billing Status</th>
                  <th className="text-end px-4 py-3 font-medium">Term</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200">
                {allShops.map((shop) => {
                  const sub = subByBusiness.get(shop.id);
                  const activePlanCode = sub?.planCode || shop.subscriptionPlan;
                  const activeStatus = sub?.status || 'active';

                  return (
                    <tr key={shop.id}>
                      <td className="px-4 py-3 font-medium text-zinc-900">{shop.nameEn}</td>
                      <td className="px-4 py-3 font-mono text-[11px] text-zinc-600">
                        {(shop.capabilities || ['retail_shop']).join(', ')}
                      </td>
                      <td className="px-4 py-3">
                        <select
                          value={activePlanCode}
                          onChange={(e) => {
                            const code = e.target.value as 'basic' | 'pro' | 'enterprise';
                            const planObj = plans.find((p) => p.code === code) || plans[0];
                            runAction('Assigning subscription plan...', async () => {
                              await (onAssignSubscription ?? assignBusinessSubscription)({
                                id: sub?.id || `sub_${shop.id}`,
                                businessId: shop.id,
                                planId: planObj?.id || `plan_${code}`,
                                planCode: code,
                                status: activeStatus,
                                startsAt: sub?.startsAt || new Date().toISOString().slice(0, 10),
                                endsAt: sub?.endsAt || '2027-12-31',
                              });
                              await (onUpdateShopSettings ?? updateShopSettings)(shop.id, {
                                subscriptionPlan: code,
                              });
                            });
                          }}
                          className="px-2 py-1 bg-white border border-zinc-200 rounded text-xs"
                        >
                          <option value="basic">basic</option>
                          <option value="pro">pro</option>
                          <option value="enterprise">enterprise</option>
                        </select>
                      </td>
                      <td className="px-4 py-3">
                        <select
                          value={activeStatus}
                          onChange={(e) => {
                            const st = e.target.value as BusinessSubscription['status'];
                            const planObj =
                              plans.find((p) => p.code === activePlanCode) || plans[0];
                            runAction('Updating subscription status...', () =>
                              (onAssignSubscription ?? assignBusinessSubscription)({
                                id: sub?.id || `sub_${shop.id}`,
                                businessId: shop.id,
                                planId: planObj?.id || `plan_${activePlanCode}`,
                                planCode: activePlanCode,
                                status: st,
                                startsAt: sub?.startsAt || new Date().toISOString().slice(0, 10),
                                endsAt: sub?.endsAt || '2027-12-31',
                              })
                            );
                          }}
                          className="px-2 py-1 bg-white border border-zinc-200 rounded text-xs"
                        >
                          <option value="active">active</option>
                          <option value="trial">trial</option>
                          <option value="past_due">past_due</option>
                          <option value="cancelled">cancelled</option>
                        </select>
                      </td>
                      <td className="px-4 py-3 text-end font-mono text-zinc-600">
                        {sub?.startsAt || '2026-01-01'} → {sub?.endsAt || '2026-12-31'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Commission Rules Engine (Admin only) */}
      {!isSupportOnly && (
        <section className="bg-white border border-zinc-200 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-[#0B4A6F] flex items-center gap-2">
              <Percent className="w-4 h-4 text-[#FF6845]" />
              <span>{dict.commissionRulesTitle} ({commissionRules.length})</span>
            </h2>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              const matchedShop = allShops.find((s) => s.id === ruleScopeId);
              const nextRule: CommissionRule = {
                id: `crule_${ruleScope}_${ruleScopeId}_${Date.now().toString(36)}`,
                scope: ruleScope,
                scopeId: ruleScope === 'platform' ? 'platform' : ruleScopeId.trim() || 'platform',
                scopeLabel:
                  ruleScope === 'platform'
                    ? 'Platform Default'
                    : matchedShop?.nameEn || ruleScopeId.trim(),
                rate: Number(ruleRate),
                effectiveFrom: ruleFrom,
                effectiveUntil: ruleUntil.trim() || undefined,
                isActive: true,
                createdAt: new Date().toISOString(),
              };
              runAction('Saving commission rule...', () =>
                (onSaveCommissionRule ?? saveCommissionRule)(nextRule, true)
              );
            }}
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5 bg-zinc-50 border border-zinc-200 rounded-xl p-4"
          >
            <select
              value={ruleScope}
              onChange={(e) => setRuleScope(e.target.value as CommissionRule['scope'])}
              className="px-2.5 py-2 bg-white border border-zinc-200 rounded-lg text-xs"
            >
              <option value="shop">Shop Override</option>
              <option value="category">Category Override</option>
              <option value="platform">Platform Default</option>
            </select>
            {ruleScope === 'shop' ? (
              <select
                value={ruleScopeId}
                onChange={(e) => setRuleScopeId(e.target.value)}
                className="px-2.5 py-2 bg-white border border-zinc-200 rounded-lg text-xs"
              >
                {allShops.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.nameEn}
                  </option>
                ))}
              </select>
            ) : (
              <input
                type="text"
                value={ruleScope === 'platform' ? 'platform' : ruleScopeId}
                disabled={ruleScope === 'platform'}
                onChange={(e) => setRuleScopeId(e.target.value)}
                placeholder="cat_contact_lenses"
                className="px-2.5 py-2 bg-white border border-zinc-200 rounded-lg text-xs font-mono"
              />
            )}
            <input
              type="number"
              step="0.5"
              min={0}
              max={30}
              value={ruleRate}
              onChange={(e) => setRuleRate(Number(e.target.value))}
              aria-label="Commission rate percent"
              className="px-2.5 py-2 bg-white border border-zinc-200 rounded-lg text-xs font-mono"
            />
            <input
              type="date"
              value={ruleFrom}
              onChange={(e) => setRuleFrom(e.target.value)}
              aria-label="Effective from date"
              className="px-2.5 py-2 bg-white border border-zinc-200 rounded-lg text-xs font-mono"
            />
            <input
              type="date"
              value={ruleUntil}
              onChange={(e) => setRuleUntil(e.target.value)}
              aria-label="Effective until date"
              className="px-2.5 py-2 bg-white border border-zinc-200 rounded-lg text-xs font-mono"
            />
            <button
              type="submit"
              className="px-3.5 py-2 rounded-lg bg-[#0B4A6F] text-white text-xs font-semibold hover:bg-[#083854] cursor-pointer whitespace-nowrap shrink-0"
            >
              Add Rule
            </button>
          </form>

          {commissionRules.length > 0 && (
            <div className="overflow-x-auto border border-zinc-200 rounded-lg">
              <table className="w-full text-xs">
                <thead className="bg-zinc-50 border-b border-zinc-200 text-zinc-800">
                  <tr>
                    <th className="text-start px-3 py-2.5 font-medium">Scope</th>
                    <th className="text-start px-3 py-2.5 font-medium">Target</th>
                    <th className="text-end px-3 py-2.5 font-medium">Rate %</th>
                    <th className="text-start px-3 py-2.5 font-medium">Effective Window</th>
                    <th className="text-end px-3 py-2.5 font-medium">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-200">
                  {commissionRules.map((r) => (
                    <tr key={r.id}>
                      <td className="px-3 py-2.5 font-mono uppercase text-[#0B4A6F]">{r.scope}</td>
                      <td className="px-3 py-2.5">{r.scopeLabel || r.scopeId}</td>
                      <td className="px-3 py-2.5 text-end font-mono font-semibold">{r.rate.toFixed(2)}%</td>
                      <td className="px-3 py-2.5 font-mono text-zinc-600">
                        {r.effectiveFrom} → {r.effectiveUntil || 'open'}
                      </td>
                      <td className="px-3 py-2.5 text-end">
                        <button
                          type="button"
                          onClick={() =>
                            runAction('Updating commission rule...', () =>
                              (onSaveCommissionRule ?? saveCommissionRule)(
                                { ...r, isActive: !r.isActive },
                                false
                              )
                            )
                          }
                          className={`px-2 py-0.5 rounded border text-[11px] font-semibold cursor-pointer ${
                            r.isActive
                              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                              : 'bg-zinc-100 text-zinc-600 border-zinc-200'
                          }`}
                        >
                          {r.isActive ? 'Active' : 'Paused'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* Monthly Merchant Payout Statements & Settlements */}
      {!isSupportOnly && (
        <section className="bg-white border border-zinc-200 rounded-xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-[#0B4A6F] flex items-center gap-2">
              <Coins className="w-4 h-4 text-[#FF6845]" />
              <span>{dict.payoutsTitle} ({payouts.length})</span>
            </h2>
          </div>

          {targetShop && (
            <div className="bg-zinc-50 border border-zinc-200 rounded-xl p-4 flex flex-wrap items-end justify-between gap-4">
              <div className="flex flex-wrap items-center gap-3">
                <div>
                  <label className="block text-[11px] text-zinc-600 mb-1">Merchant Shop</label>
                  <select
                    value={targetShop.id}
                    onChange={(e) => setPayoutShopId(e.target.value)}
                    className="px-3 py-1.5 bg-white border border-zinc-200 rounded-lg text-xs"
                  >
                    {allShops.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.nameEn}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] text-zinc-600 mb-1">Period Month</label>
                  <input
                    type="month"
                    value={payoutMonth}
                    onChange={(e) => setPayoutMonth(e.target.value)}
                    className="px-3 py-1.5 bg-white border border-zinc-200 rounded-lg text-xs font-mono"
                  />
                </div>
                <div className="text-xs font-mono text-zinc-700 space-y-0.5 ps-2">
                  <div>Sales: {formatJOD(previewGrossSales)} {dict.jod} · Gross Comm: {formatJOD(previewGrossComm)}</div>
                  <div className="font-semibold text-[#0B4A6F]">
                    Net Payable: {formatJOD(previewNetPayable)} {dict.jod} (Adj: {formatJOD(previewAdjsTotal)})
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() =>
                  runAction('Generating monthly payout statement...', () =>
                    (onCreatePayout ?? createPayoutStatement)({
                      id: `pay_${targetShop.id}_${payoutMonth}`,
                      businessId: targetShop.id,
                      businessName: targetShop.nameEn,
                      shopOwnerId: targetShop.ownerId,
                      periodMonth: payoutMonth,
                      grossSales: previewGrossSales,
                      grossCommission: previewGrossComm,
                      adjustmentsTotal: previewAdjsTotal,
                      netPayable: previewNetPayable,
                      currency: 'JOD',
                      status: 'pending',
                      createdAt: new Date().toISOString(),
                    })
                  )
                }
                className="px-4 py-2 rounded-lg bg-[#FF6845] text-[#111315] text-xs font-semibold hover:bg-[#F25430] whitespace-nowrap shrink-0 cursor-pointer"
              >
                {dict.generatePayout}
              </button>
            </div>
          )}

          <div className="overflow-x-auto border border-zinc-200 rounded-lg">
            <table className="w-full text-xs">
              <thead className="bg-zinc-50 border-b border-zinc-200 text-zinc-800">
                <tr>
                  <th className="text-start px-3 py-2.5 font-medium">Business</th>
                  <th className="text-start px-3 py-2.5 font-medium">Period</th>
                  <th className="text-end px-3 py-2.5 font-medium">Net Payable JOD</th>
                  <th className="text-start px-3 py-2.5 font-medium">Status</th>
                  <th className="text-end px-3 py-2.5 font-medium">Settlement Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200">
                {payouts.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-6 text-center text-zinc-500">
                      No monthly statements issued yet.
                    </td>
                  </tr>
                ) : (
                  payouts.map((p) => (
                    <tr key={p.id}>
                      <td className="px-3 py-2.5 font-medium text-zinc-900">
                        {p.businessName || p.businessId}
                      </td>
                      <td className="px-3 py-2.5 font-mono">{p.periodMonth}</td>
                      <td className="px-3 py-2.5 text-end font-mono font-semibold text-[#0B4A6F]">
                        {p.netPayable.toFixed(3)}
                      </td>
                      <td className="px-3 py-2.5 font-mono capitalize">
                        <span>{p.status}</span>
                        {p.reference && (
                          <span className="text-[11px] text-zinc-500"> · {p.reference}</span>
                        )}
                      </td>
                      <td className="px-3 py-2.5 text-end">
                        {p.status !== 'paid' ? (
                          <div className="inline-flex items-center gap-1.5">
                            <select
                              value={payoutMethodDrafts[p.id] || 'cliq'}
                              onChange={(e) =>
                                setPayoutMethodDrafts((prev) => ({
                                  ...prev,
                                  [p.id]: e.target.value as Payout['method'],
                                }))
                              }
                              className="px-2 py-1 bg-white border border-zinc-200 rounded text-[11px]"
                            >
                              <option value="cliq">CliQ</option>
                              <option value="bank_transfer">Bank Transfer</option>
                            </select>
                            <input
                              type="text"
                              value={payoutRefDrafts[p.id] || ''}
                              onChange={(e) =>
                                setPayoutRefDrafts((prev) => ({ ...prev, [p.id]: e.target.value }))
                              }
                              placeholder="Transfer Ref #"
                              className="w-28 px-2 py-1 bg-white border border-zinc-200 rounded text-[11px] font-mono"
                            />
                            <button
                              type="button"
                              onClick={() =>
                                runAction('Marking payout settled...', () =>
                                  (onUpdatePayoutStatus ?? updatePayoutStatus)(p.id, {
                                    status: 'paid',
                                    method: payoutMethodDrafts[p.id] || 'cliq',
                                    reference:
                                      payoutRefDrafts[p.id]?.trim() ||
                                      `CLIQ-SETTLE-${p.periodMonth}`,
                                  })
                                )
                              }
                              className="px-2.5 py-1 rounded bg-[#0B4A6F] text-white text-[11px] font-semibold cursor-pointer"
                            >
                              Mark Paid
                            </button>
                          </div>
                        ) : (
                          <span className="text-[11px] text-emerald-700 font-semibold">
                            Settled ({p.method || 'cliq'})
                          </span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* B2B Wholesale Monitoring */}
      <section className="bg-white border border-zinc-200 rounded-xl overflow-x-auto">
        <div className="px-5 py-4 border-b border-zinc-200 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <PackageCheck className="w-4 h-4 text-[#0B4A6F]" />
            <h2 className="text-sm font-semibold text-[#0B4A6F]">
              Wholesale B2B Order Monitoring (0% Platform Commission)
            </h2>
          </div>
          <span className="font-mono text-xs font-semibold text-[#0B4A6F] tabular-nums">
            Wholesale B2B GMV: {wholesaleGmv.toFixed(3)} {dict.jod}
          </span>
        </div>
        <table className="w-full text-xs">
          <thead className="bg-zinc-50 border-b border-zinc-200 text-zinc-800">
            <tr>
              <th className="text-start px-4 py-3 font-medium">Order #</th>
              <th className="text-start px-4 py-3 font-medium">Buyer Shop</th>
              <th className="text-start px-4 py-3 font-medium">Supplier</th>
              <th className="text-end px-4 py-3 font-medium">Total JOD</th>
              <th className="text-start px-4 py-3 font-medium">Fulfillment</th>
              <th className="text-end px-4 py-3 font-medium">Payment</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-200">
            {b2bOrders.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-6 text-center text-zinc-600">
                  No B2B wholesale orders recorded yet.
                </td>
              </tr>
            ) : (
              b2bOrders.map((ord) => (
                <tr key={ord.id}>
                  <td className="px-4 py-3 font-mono font-semibold text-zinc-900">
                    {ord.orderNumber}
                  </td>
                  <td className="px-4 py-3">{ord.buyerShopName || ord.buyerShopId}</td>
                  <td className="px-4 py-3">{ord.supplierName || ord.supplierBusinessId || 'Verified Supplier'}</td>
                  <td className="px-4 py-3 text-end font-mono tabular-nums font-semibold">
                    {ord.totalAmount.toFixed(3)}
                  </td>
                  <td className="px-4 py-3 font-mono text-[#0B4A6F]">
                    {getB2BStatusLabel(ord.status, lang)}
                  </td>
                  <td className="px-4 py-3 text-end font-mono">{ord.paymentStatus || 'unpaid'}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </section>

      {/* Audit Log Viewer */}
      <section className="bg-white border border-zinc-200 rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-sm font-semibold text-[#0B4A6F] flex items-center gap-2">
            <Activity className="w-4 h-4 text-[#FF6845]" />
            <span>Platform Audit Trail ({filteredLogs.length})</span>
          </h2>
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={auditSearch}
              onChange={(e) => setAuditSearch(e.target.value)}
              placeholder="Search action, actor, or entity..."
              className="px-3 py-1.5 bg-zinc-50 border border-zinc-200 rounded-lg text-xs"
            />
            <select
              value={entityFilter}
              onChange={(e) => setEntityFilter(e.target.value)}
              className="px-3 py-1.5 bg-zinc-50 border border-zinc-200 rounded-lg text-xs"
            >
              <option value="">All Entities</option>
              <option value="business">business</option>
              <option value="wholesale_order">wholesale_order</option>
              <option value="retail_order">retail_order</option>
              <option value="subscription">subscription</option>
              <option value="commission">commission</option>
            </select>
          </div>
        </div>

        <div className="space-y-2.5 max-h-80 overflow-y-auto">
          {filteredLogs.length === 0 ? (
            <p className="text-xs text-zinc-600">No audit entries match the current filter.</p>
          ) : (
            filteredLogs.map((log) => (
              <div
                key={log.id}
                className="p-3.5 rounded-lg bg-zinc-50 border border-zinc-200 text-xs space-y-1"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Building2 className="w-3.5 h-3.5 text-[#0B4A6F]" />
                    <span className="font-mono font-semibold text-[#0B4A6F]">{log.action}</span>
                    <span className="text-zinc-500">
                      [{log.entityType}:{log.entityId}]
                    </span>
                  </div>
                  <span className="font-mono text-[11px] text-zinc-500">
                    {formatAmmanDateTime(log.createdAt, lang)}
                  </span>
                </div>
                <p className="text-zinc-700">
                  Actor: <span className="font-medium">{log.actorName || log.actorUserId || 'System'}</span>
                  {log.notes ? ` — ${log.notes}` : ''}
                </p>
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
}

