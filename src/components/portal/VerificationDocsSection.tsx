import { useState } from 'react';
import { Check, Clock, FileText, ShieldCheck, Upload, XCircle } from 'lucide-react';
import { t } from '../../data/i18n.ts';
import { uploadVerifiedAsset } from '../../lib/firebase.ts';
import {
  recordVerificationEvent,
  reviewBusinessDocument,
  submitBusinessDocument,
  updateShopSettings,
} from '../../services/firestoreService.ts';
import {
  BusinessDocument,
  BusinessDocumentType,
  BusinessVerificationEvent,
  Language,
  Shop,
  UserProfile,
  VerificationStatus,
} from '../../types/optics.ts';

interface VerificationDocsSectionProps {
  lang: Language;
  activeShop: Shop;
  user: UserProfile;
  isAdmin: boolean;
  documents: BusinessDocument[];
  events: BusinessVerificationEvent[];
  runAction: (label: string, fn: () => Promise<void>) => Promise<void>;
  onSubmitDocument?: (
    docData: Omit<BusinessDocument, 'id' | 'status' | 'createdAt'>
  ) => Promise<BusinessDocument>;
  onReviewDocument?: (
    docId: string,
    status: 'approved' | 'rejected',
    reviewedById: string,
    notes?: string
  ) => Promise<void>;
  onAddVerificationEvent?: (
    event: Omit<BusinessVerificationEvent, 'id' | 'createdAt'>
  ) => Promise<BusinessVerificationEvent>;
  onUpdateBusinessVerification?: (
    shopId: string,
    updates: Partial<Shop>
  ) => Promise<void>;
}

const DOC_TYPE_LABELS: Record<BusinessDocumentType, { en: string; ar: string }> = {
  commercial_registration: {
    en: 'Commercial Registration (MOIT)',
    ar: 'السجل التجاري (وزارة الصناعة والتجارة)',
  },
  optical_syndicate_license: {
    en: 'Jordan Optical Syndicate License',
    ar: 'رخصة نقابة أصحاب محلات البصريات',
  },
  tax_vat_certificate: {
    en: 'Tax / VAT Registration Certificate',
    ar: 'شهادة التسجيل الضريبي (ISTD)',
  },
  national_id: {
    en: 'Authorized Signatory National ID',
    ar: 'الهوية الوطنية للمفوض بالتوقيع',
  },
};

export function VerificationDocsSection({
  lang,
  activeShop,
  user,
  isAdmin,
  documents,
  events,
  runAction,
  onSubmitDocument,
  onReviewDocument,
  onAddVerificationEvent,
  onUpdateBusinessVerification,
}: VerificationDocsSectionProps) {
  const dict = t(lang);
  const [docType, setDocType] = useState<BusinessDocumentType>('commercial_registration');
  const [fileName, setFileName] = useState('');
  const [fileUrl, setFileUrl] = useState('');
  const [mimeType, setMimeType] = useState<string | undefined>(undefined);
  const [fileSize, setFileSize] = useState<number | undefined>(undefined);
  const [uploadingFile, setUploadingFile] = useState(false);
  const [uploadNotice, setUploadNotice] = useState<string | null>(null);
  const [refNumber, setRefNumber] = useState('');
  const [expiryDate, setExpiryDate] = useState('');
  const [notes, setNotes] = useState('');
  const [adminReason, setAdminReason] = useState('');

  const handleFilePicked = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadNotice(null);
    setUploadingFile(true);
    try {
      const uploaded = await uploadVerifiedAsset(`kyc/${activeShop.id}`, file);
      setFileUrl(uploaded.url);
      setFileName(uploaded.fileName);
      setMimeType(uploaded.mimeType);
      setFileSize(uploaded.sizeBytes);
      setUploadNotice(`Uploaded ${uploaded.fileName} (${Math.round(uploaded.sizeBytes / 1024)} KB)`);
    } catch (err) {
      setFileName(file.name);
      setMimeType(file.type || undefined);
      setFileSize(file.size);
      setUploadNotice(
        err instanceof Error
          ? `${err.message} You can still paste an HTTPS document URL manually.`
          : 'Storage upload unavailable in demo session; paste an HTTPS document URL or submit metadata.'
      );
    } finally {
      setUploadingFile(false);
    }
  };

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fileName.trim()) return;
    await runAction(
      lang === 'ar' ? 'جاري رفع مستند التوثيق...' : 'Submitting KYC document...',
      async () => {
        await (onSubmitDocument ?? submitBusinessDocument)({
          businessId: activeShop.id,
          documentType: docType,
          fileName: fileName.trim(),
          fileUrl:
            fileUrl.trim() ||
            `https://docs.opticsarabia.jo/kyc/${activeShop.slug}-${docType}.pdf`,
          mimeType,
          fileSize,
          referenceNumber: refNumber.trim() || undefined,
          expiryDate: expiryDate.trim() || undefined,
          uploadedById: user.uid,
          uploadedByName: user.fullName,
          notes: notes.trim() || undefined,
        });
        await (onAddVerificationEvent ?? recordVerificationEvent)({
          businessId: activeShop.id,
          eventType: 'document_uploaded',
          fromStatus: activeShop.verificationStatus || (activeShop.isVerified ? 'verified' : 'pending'),
          toStatus: activeShop.isVerified ? 'verified' : 'under_review',
          performedBy: user.uid,
          performedByName: user.fullName,
          notes: `Uploaded ${DOC_TYPE_LABELS[docType].en}: ${fileName.trim()}`,
        });
        setFileName('');
        setFileUrl('');
        setMimeType(undefined);
        setFileSize(undefined);
        setUploadNotice(null);
        setRefNumber('');
        setExpiryDate('');
        setNotes('');
      }
    );
  };

  const handleBusinessDecision = async (nextStatus: VerificationStatus) => {
    await runAction('Updating business verification status...', async () => {
      const fromStatus =
        activeShop.verificationStatus || (activeShop.isVerified ? 'verified' : 'pending');
      const nowIso = new Date().toISOString();
      await (onUpdateBusinessVerification ?? updateShopSettings)(activeShop.id, {
        isVerified: nextStatus === 'verified' || nextStatus === 'approved',
        verificationStatus: nextStatus,
        suspendedAt:
          nextStatus === 'suspended' || nextStatus === 'revoked' ? nowIso : undefined,
      });
      await (onAddVerificationEvent ?? recordVerificationEvent)({
        businessId: activeShop.id,
        eventType:
          nextStatus === 'verified' || nextStatus === 'approved'
            ? 'business_verified'
            : nextStatus === 'rejected'
              ? 'business_rejected'
              : nextStatus === 'suspended'
                ? 'business_suspended'
                : nextStatus === 'revoked'
                  ? 'business_revoked'
                  : 'under_review',
        fromStatus,
        toStatus: nextStatus,
        performedBy: user.uid,
        performedByName: user.fullName,
        notes:
          adminReason.trim() ||
          (nextStatus === 'verified'
            ? 'Business KYC approved by platform admin.'
            : nextStatus === 'suspended'
              ? 'Business temporarily suspended pending compliance update.'
              : nextStatus === 'revoked'
                ? 'Business trading privileges revoked by platform admin.'
                : nextStatus === 'rejected'
                  ? 'Verification rejected pending document resubmission.'
                  : 'Moved to active admin compliance review.'),
      });
      setAdminReason('');
    });
  };

  const currentStatus =
    activeShop.verificationStatus || (activeShop.isVerified ? 'verified' : 'pending');

  return (
    <div className="space-y-6">
      <div className="bg-zinc-50 border border-zinc-200 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-[#0B4A6F] flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-[#FF6845]" />
            <span>
              {lang === 'ar' ? 'حالة التوثيق التجاري والترخيص' : 'Business KYC & Licensing Status'}
            </span>
          </p>
          <p className="text-sm font-semibold text-zinc-900 mt-1">
            {activeShop.legalNameEn || activeShop.nameEn} ·{' '}
            <span className="uppercase font-mono text-[#0B4A6F]">{currentStatus}</span>
          </p>
          {activeShop.capabilities && (
            <p className="text-xs text-zinc-600 mt-0.5">
              Capabilities: {activeShop.capabilities.join(' + ')}
            </p>
          )}
        </div>

        {isAdmin && (
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={adminReason}
              onChange={(e) => setAdminReason(e.target.value)}
              placeholder="Verification note / reason..."
              className="px-3 py-1.5 bg-white border border-zinc-200 rounded-lg text-xs w-56"
            />
            <button
              type="button"
              onClick={() => handleBusinessDecision('under_review')}
              className="px-3 py-1.5 rounded-lg border border-zinc-200 bg-white text-xs font-medium text-zinc-800 hover:bg-zinc-100 whitespace-nowrap shrink-0 cursor-pointer"
            >
              Under Review
            </button>
            <button
              type="button"
              onClick={() => handleBusinessDecision('verified')}
              className="px-3.5 py-1.5 rounded-lg bg-[#0B4A6F] text-white text-xs font-semibold hover:bg-[#083854] whitespace-nowrap shrink-0 cursor-pointer"
            >
              Verify Business
            </button>
            <button
              type="button"
              onClick={() => handleBusinessDecision('suspended')}
              className="px-3 py-1.5 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 text-xs font-semibold hover:bg-amber-100 whitespace-nowrap shrink-0 cursor-pointer"
            >
              Suspend
            </button>
            <button
              type="button"
              onClick={() => handleBusinessDecision('revoked')}
              className="px-3 py-1.5 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs font-semibold hover:bg-red-100 whitespace-nowrap shrink-0 cursor-pointer"
            >
              Revoke
            </button>
            <button
              type="button"
              onClick={() => handleBusinessDecision('rejected')}
              className="px-3 py-1.5 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs font-semibold hover:bg-red-100 whitespace-nowrap shrink-0 cursor-pointer"
            >
              Reject
            </button>
          </div>
        )}
      </div>

      {/* Upload KYC Document Form */}
      <form
        onSubmit={handleUpload}
        className="bg-white border border-zinc-200 rounded-xl p-5 space-y-4"
      >
        <p className="text-xs font-semibold text-[#0B4A6F] flex items-center gap-1.5">
          <Upload className="w-3.5 h-3.5 text-[#FF6845]" />
          <span>
            {lang === 'ar'
              ? 'إرفاق مستند ترخيص أو سجل تجاري'
              : 'Submit Business Verification Document'}
          </span>
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <select
            value={docType}
            onChange={(e) => setDocType(e.target.value as BusinessDocumentType)}
            className="px-3 py-2 bg-white border border-zinc-200 rounded-lg text-xs"
          >
            {(Object.keys(DOC_TYPE_LABELS) as BusinessDocumentType[]).map((k) => (
              <option key={k} value={k}>
                {lang === 'ar' ? DOC_TYPE_LABELS[k].ar : DOC_TYPE_LABELS[k].en}
              </option>
            ))}
          </select>
          <input
            type="text"
            required
            value={fileName}
            onChange={(e) => setFileName(e.target.value)}
            placeholder="Document File Name (e.g. Syndicate_2026.pdf)"
            className="px-3 py-2 bg-white border border-zinc-200 rounded-lg text-xs"
          />
          <input
            type="text"
            value={refNumber}
            onChange={(e) => setRefNumber(e.target.value)}
            placeholder="License / Registration #"
            className="px-3 py-2 bg-white border border-zinc-200 rounded-lg text-xs font-mono"
          />
          <input
            type="date"
            value={expiryDate}
            onChange={(e) => setExpiryDate(e.target.value)}
            aria-label="Document Expiry Date"
            className="px-3 py-2 bg-white border border-zinc-200 rounded-lg text-xs font-mono"
          />
          <input
            type="url"
            value={fileUrl}
            onChange={(e) => setFileUrl(e.target.value)}
            placeholder="Document URL (optional)"
            className="px-3 py-2 bg-white border border-zinc-200 rounded-lg text-xs font-mono"
          />
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <label className="inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-zinc-200 bg-zinc-50 text-xs font-medium text-[#0B4A6F] hover:bg-zinc-100 cursor-pointer shrink-0">
            <Upload className="w-3.5 h-3.5" />
            <span>{uploadingFile ? 'Uploading...' : dict.uploadFile}</span>
            <input
              type="file"
              accept=".pdf,image/png,image/jpeg,image/webp"
              onChange={handleFilePicked}
              className="sr-only"
            />
          </label>
          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Additional notes for compliance team..."
            className="flex-1 min-w-[220px] px-3 py-2 bg-white border border-zinc-200 rounded-lg text-xs"
          />
          <button
            type="submit"
            disabled={uploadingFile}
            className="px-4 py-2 rounded-lg bg-[#FF6845] text-[#111315] text-xs font-semibold hover:bg-[#F25430] whitespace-nowrap shrink-0 cursor-pointer"
          >
            {lang === 'ar' ? 'إرسال للمراجعة' : 'Submit Document'}
          </button>
        </div>
        {uploadNotice && (
          <p className="text-[11px] text-[#0B4A6F] bg-zinc-50 border border-zinc-200 rounded px-3 py-1.5">
            {uploadNotice}
          </p>
        )}
      </form>

      {/* Documents & Timeline Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-zinc-200 rounded-xl p-5 space-y-3">
          <h3 className="text-xs font-semibold text-[#0B4A6F] flex items-center gap-1.5">
            <FileText className="w-4 h-4" />
            <span>Submitted Documents ({documents.length})</span>
          </h3>
          {documents.length === 0 ? (
            <p className="text-xs text-zinc-600">No verification documents uploaded yet.</p>
          ) : (
            documents.map((docItem) => (
              <div
                key={docItem.id}
                className="p-3.5 rounded-lg bg-zinc-50 border border-zinc-200 text-xs space-y-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-semibold text-zinc-900">
                      {lang === 'ar'
                        ? DOC_TYPE_LABELS[docItem.documentType].ar
                        : DOC_TYPE_LABELS[docItem.documentType].en}
                    </p>
                    <p className="font-mono text-[11px] text-zinc-600">
                      {docItem.fileName}
                      {docItem.referenceNumber ? ` · Ref: ${docItem.referenceNumber}` : ''}
                      {docItem.expiryDate ? ` · Exp: ${docItem.expiryDate}` : ''}
                    </p>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded border text-[11px] font-semibold capitalize ${
                      docItem.status === 'approved'
                        ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                        : docItem.status === 'rejected'
                          ? 'bg-red-50 text-red-700 border-red-200'
                          : 'bg-amber-50 text-amber-800 border-amber-200'
                    }`}
                  >
                    {docItem.status}
                  </span>
                </div>
                {docItem.notes && <p className="text-zinc-600">{docItem.notes}</p>}

                {isAdmin && docItem.status === 'pending' && (
                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() =>
                        runAction('Approving document...', async () => {
                          await (onReviewDocument ?? reviewBusinessDocument)(
                            docItem.id,
                            'approved',
                            user.uid,
                            'Approved by compliance review.'
                          );
                          await (onAddVerificationEvent ?? recordVerificationEvent)({
                            businessId: activeShop.id,
                            eventType: 'document_approved',
                            fromStatus: currentStatus,
                            toStatus: currentStatus,
                            performedBy: user.uid,
                            performedByName: user.fullName,
                            notes: `Approved ${docItem.fileName}`,
                          });
                        })
                      }
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#0B4A6F] text-white text-[11px] font-semibold cursor-pointer"
                    >
                      <Check className="w-3 h-3" />
                      <span>Approve</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        runAction('Rejecting document...', async () => {
                          await (onReviewDocument ?? reviewBusinessDocument)(
                            docItem.id,
                            'rejected',
                            user.uid,
                            'Document unclear or expired.'
                          );
                          await (onAddVerificationEvent ?? recordVerificationEvent)({
                            businessId: activeShop.id,
                            eventType: 'document_rejected',
                            fromStatus: currentStatus,
                            toStatus: currentStatus,
                            performedBy: user.uid,
                            performedByName: user.fullName,
                            notes: `Rejected ${docItem.fileName}`,
                          });
                        })
                      }
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-red-200 bg-red-50 text-red-700 text-[11px] font-semibold cursor-pointer"
                    >
                      <XCircle className="w-3 h-3" />
                      <span>Reject</span>
                    </button>
                  </div>
                )}
              </div>
            ))
          )}
        </div>

        <div className="bg-white border border-zinc-200 rounded-xl p-5 space-y-3">
          <h3 className="text-xs font-semibold text-[#0B4A6F] flex items-center gap-1.5">
            <Clock className="w-4 h-4" />
            <span>Verification Audit Timeline ({events.length})</span>
          </h3>
          {events.length === 0 ? (
            <p className="text-xs text-zinc-600">No verification events recorded yet.</p>
          ) : (
            events.map((ev) => (
              <div
                key={ev.id}
                className="p-3.5 rounded-lg bg-zinc-50 border border-zinc-200 text-xs space-y-1"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-[#0B4A6F]">{ev.eventType}</span>
                  <span className="font-mono text-[11px] text-zinc-500">
                    {ev.createdAt?.slice(0, 16).replace('T', ' ') || ''}
                  </span>
                </div>
                <p className="text-[11px] text-zinc-600">
                  {ev.fromStatus ? `${ev.fromStatus} → ` : ''}
                  <span className="font-semibold text-zinc-800">{ev.toStatus}</span>
                  {ev.performedByName ? ` · By ${ev.performedByName}` : ''}
                </p>
                {ev.notes && <p className="text-zinc-700">{ev.notes}</p>}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
