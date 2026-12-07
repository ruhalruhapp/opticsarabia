import { useState } from 'react';
import { Shield, Trash2, UserPlus, Users } from 'lucide-react';
import {
  removeBusinessMembership,
  sanitizeId,
  saveBusinessMembership,
} from '../../services/firestoreService.ts';
import {
  BusinessMembership,
  BusinessPermissions,
  Language,
  Shop,
  UserProfile,
} from '../../types/optics.ts';

interface StaffPermissionsSectionProps {
  lang: Language;
  activeShop: Shop;
  user: UserProfile;
  memberships: BusinessMembership[];
  maxStaff?: number;
  canManageStaff: boolean;
  runAction: (label: string, fn: () => Promise<void>) => Promise<void>;
  onSaveMembership?: (membership: BusinessMembership, isNew: boolean) => Promise<void>;
  onDeleteMembership?: (membershipId: string) => Promise<void>;
}

const DEFAULT_ROLE_PERMISSIONS: Record<BusinessMembership['role'], BusinessPermissions> = {
  owner: {
    manageCatalog: true,
    manageOrders: true,
    manageWholesale: true,
    manageStaff: true,
    viewFinance: true,
    manageSettings: true,
  },
  manager: {
    manageCatalog: true,
    manageOrders: true,
    manageWholesale: true,
    manageStaff: false,
    viewFinance: true,
    manageSettings: false,
  },
  staff: {
    manageCatalog: true,
    manageOrders: true,
    manageWholesale: false,
    manageStaff: false,
    viewFinance: false,
    manageSettings: false,
  },
};

const PERMISSION_KEYS: { key: keyof BusinessPermissions; labelEn: string; labelAr: string }[] = [
  { key: 'manageCatalog', labelEn: 'Catalog & Stock', labelAr: 'الكتالوج والمخزون' },
  { key: 'manageOrders', labelEn: 'Orders', labelAr: 'الطلبات' },
  { key: 'manageWholesale', labelEn: 'B2B Wholesale', labelAr: 'الجملة B2B' },
  { key: 'viewFinance', labelEn: 'Finance & Ledger', labelAr: 'المالية والعمولات' },
  { key: 'manageSettings', labelEn: 'Settings & Zones', labelAr: 'الإعدادات والشحن' },
  { key: 'manageStaff', labelEn: 'Manage Staff', labelAr: 'إدارة الفريق' },
];

export function StaffPermissionsSection({
  lang,
  activeShop,
  user,
  memberships,
  maxStaff,
  canManageStaff,
  runAction,
  onSaveMembership,
  onDeleteMembership,
}: StaffPermissionsSectionProps) {
  const [userName, setUserName] = useState('');
  const [userEmail, setUserEmail] = useState('');
  const [role, setRole] = useState<BusinessMembership['role']>('staff');
  const [permissions, setPermissions] = useState<BusinessPermissions>(DEFAULT_ROLE_PERMISSIONS.staff);
  const [limitError, setLimitError] = useState<string | null>(null);

  const activeCount = memberships.filter((m) => m.isActive).length;

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    setLimitError(null);
    if (!userEmail.trim() || !userName.trim()) return;
    if (typeof maxStaff === 'number' && activeCount >= maxStaff) {
      setLimitError(
        lang === 'ar'
          ? `تم بلوغ الحد الأقصى للفريق (${maxStaff}) حسب خطة الاشتراك (${activeShop.subscriptionPlan}). يرجى ترقية الخطة.`
          : `Active staff limit reached (${activeCount}/${maxStaff}) on your ${activeShop.subscriptionPlan} plan. Upgrade subscription to add more staff.`
      );
      return;
    }
    const staffUid = sanitizeId(`usr_${userEmail.trim().toLowerCase()}`);
    const id = sanitizeId(`${activeShop.id}__${staffUid}`);
    const newMember: BusinessMembership = {
      id,
      businessId: activeShop.id,
      userId: staffUid,
      userEmail: userEmail.trim().toLowerCase(),
      userName: userName.trim(),
      role,
      permissions,
      isActive: true,
      invitedById: user.uid,
      joinedAt: new Date().toISOString().slice(0, 10),
    };
    await runAction(
      lang === 'ar' ? 'جاري إضافة عضو الفريق...' : 'Adding team member...',
      async () => {
        await (onSaveMembership ?? saveBusinessMembership)(newMember, true);
        setUserName('');
        setUserEmail('');
      }
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-[#0B4A6F] flex items-center gap-2">
            <Users className="w-4 h-4 text-[#FF6845]" />
            <span>
              {lang === 'ar'
                ? 'أعضاء الفريق والصلاحيات التفصيلية (RBAC)'
                : 'Business Staff Memberships & Granular Permissions (RBAC)'}
            </span>
          </h2>
          <p className="text-xs text-zinc-600 mt-0.5">
            {lang === 'ar'
              ? 'إدارة صلاحيات الموظفين والمديرين على الكتالوج، الطلبات، الجملة، والمالية.'
              : 'Assign owner, manager, and staff roles with per-capability permission controls.'}
          </p>
        </div>
      </div>

      {canManageStaff && (
        <form
          onSubmit={handleInvite}
          className="bg-zinc-50 border border-zinc-200 rounded-xl p-5 space-y-4"
        >
          <p className="text-xs font-semibold text-[#0B4A6F] flex items-center gap-1.5">
            <UserPlus className="w-3.5 h-3.5" />
            <span>{lang === 'ar' ? 'إضافة موظف أو مدير جديد' : 'Add Staff or Manager'}</span>
          </p>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <input
              type="text"
              required
              value={userName}
              onChange={(e) => setUserName(e.target.value)}
              placeholder={lang === 'ar' ? 'الاسم الكامل' : 'Full Name'}
              className="px-3 py-2 bg-white border border-zinc-200 rounded-lg text-xs"
            />
            <input
              type="email"
              required
              value={userEmail}
              onChange={(e) => setUserEmail(e.target.value)}
              placeholder="staff.member@opticsarabia.jo"
              className="px-3 py-2 bg-white border border-zinc-200 rounded-lg text-xs font-mono"
            />
            <select
              value={role}
              onChange={(e) => {
                const nextRole = e.target.value as BusinessMembership['role'];
                setRole(nextRole);
                setPermissions(DEFAULT_ROLE_PERMISSIONS[nextRole]);
              }}
              className="px-3 py-2 bg-white border border-zinc-200 rounded-lg text-xs"
            >
              <option value="staff">Staff</option>
              <option value="manager">Manager</option>
              <option value="owner">Co-Owner</option>
            </select>
          </div>

          <div className="flex flex-wrap gap-4 pt-1">
            {PERMISSION_KEYS.map((perm) => (
              <label
                key={perm.key}
                className="flex items-center gap-2 text-xs text-zinc-700 cursor-pointer"
              >
                <input
                  type="checkbox"
                  checked={permissions[perm.key]}
                  onChange={(e) =>
                    setPermissions((prev) => ({ ...prev, [perm.key]: e.target.checked }))
                  }
                />
                <span>{lang === 'ar' ? perm.labelAr : perm.labelEn}</span>
              </label>
            ))}
          </div>

          {limitError && (
            <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
              {limitError}
            </p>
          )}

          <button
            type="submit"
            className="px-4 py-2 rounded-lg bg-[#FF6845] text-[#111315] text-xs font-semibold hover:bg-[#F25430] cursor-pointer"
          >
            {lang === 'ar' ? 'حفظ العضو والصلاحيات' : 'Add Team Member'}
          </button>
        </form>
      )}

      <div className="bg-white border border-zinc-200 rounded-xl overflow-x-auto">
        <table className="w-full text-xs">
          <thead className="bg-zinc-50 border-b border-zinc-200 text-zinc-800">
            <tr>
              <th className="text-start px-4 py-3 font-medium">Member</th>
              <th className="text-start px-4 py-3 font-medium">Role</th>
              <th className="text-start px-4 py-3 font-medium">Granted Permissions</th>
              <th className="text-start px-4 py-3 font-medium">Status</th>
              {canManageStaff && <th className="text-end px-4 py-3 font-medium">Actions</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-200">
            {memberships.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-zinc-600">
                  No team memberships configured for this business yet.
                </td>
              </tr>
            ) : (
              memberships.map((m) => (
                <tr key={m.id} className="hover:bg-zinc-50">
                  <td className="px-4 py-3">
                    <p className="font-semibold text-zinc-900">{m.userName}</p>
                    <p className="font-mono text-[11px] text-zinc-500">{m.userEmail}</p>
                  </td>
                  <td className="px-4 py-3">
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#0B4A6F]/10 text-[#0B4A6F] font-semibold capitalize">
                      <Shield className="w-3 h-3" />
                      {m.role}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-1.5">
                      {PERMISSION_KEYS.map((perm) => {
                        const enabled = m.permissions[perm.key];
                        if (canManageStaff && m.role !== 'owner') {
                          return (
                            <button
                              key={perm.key}
                              type="button"
                              onClick={() =>
                                runAction('Updating permission...', () =>
                                  (onSaveMembership ?? saveBusinessMembership)(
                                    {
                                      ...m,
                                      permissions: {
                                        ...m.permissions,
                                        [perm.key]: !enabled,
                                      },
                                    },
                                    false
                                  )
                                )
                              }
                              className={`px-2 py-0.5 rounded border text-[11px] cursor-pointer ${
                                enabled
                                  ? 'bg-[#0B4A6F] text-white border-[#0B4A6F]'
                                  : 'bg-zinc-50 text-zinc-500 border-zinc-200'
                              }`}
                            >
                              {lang === 'ar' ? perm.labelAr : perm.labelEn}
                            </button>
                          );
                        }
                        return enabled ? (
                          <span
                            key={perm.key}
                            className="px-2 py-0.5 rounded bg-zinc-100 text-zinc-800 text-[11px]"
                          >
                            {lang === 'ar' ? perm.labelAr : perm.labelEn}
                          </span>
                        ) : null;
                      })}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    {canManageStaff && m.role !== 'owner' ? (
                      <button
                        type="button"
                        onClick={() =>
                          runAction('Toggling member status...', () =>
                            (onSaveMembership ?? saveBusinessMembership)(
                              { ...m, isActive: !m.isActive },
                              false
                            )
                          )
                        }
                        className={`px-2 py-0.5 rounded border text-[11px] font-semibold cursor-pointer ${
                          m.isActive
                            ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                            : 'bg-zinc-100 text-zinc-600 border-zinc-200'
                        }`}
                      >
                        {m.isActive ? 'Active' : 'Suspended'}
                      </button>
                    ) : (
                      <span className="text-emerald-700 font-semibold">
                        {m.isActive ? 'Active' : 'Suspended'}
                      </span>
                    )}
                  </td>
                  {canManageStaff && (
                    <td className="px-4 py-3 text-end">
                      {m.role !== 'owner' && (
                        <button
                          type="button"
                          onClick={() =>
                            runAction('Removing team member...', () =>
                              (onDeleteMembership ?? removeBusinessMembership)(m.id)
                            )
                          }
                          className="text-red-600 hover:underline inline-flex items-center cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </td>
                  )}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
