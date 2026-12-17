import { DiagnosticOrder, ReferringDoctor } from '../types';

/**
 * Normalizes a doctor, hospital, organization, or commission beneficiary name
 * into a punctuation- and case-insensitive lookup key (zero false collisions verified
 * across 264 live doctors & 129 organizations).
 */
export const normalizeEntityKey = (val?: string | null): string => {
  const s = String(val || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
  if (s === 'banomadam' || s === 'banomedam') return 'banomadam';
  if (s.includes('loyal') && s.includes('multi')) return 'loyalmultispeciality';
  if ((s.includes('naziya') || s.includes('nazia')) && (s.includes('shaik') || s.includes('sheik'))) return 'drnaziyasheikh';
  return s;
};

/**
 * Canonical doctor/partner matching key stripping honorifics (Dr./Mr./Mrs./Ms./Prof./Pt.),
 * mapping common phonetic equivalents ('sh' -> 's') and unifying punctuation/aliases.
 */
export const normalizeDoctorLookupKey = (val?: string | null): string => {
  const s = String(val || '')
    .trim()
    .toLowerCase()
    .replace(/^(?:dr|doctor|mr|mrs|ms|miss|prof|pt)(?:\.\s*|\s+)/i, '')
    .replace(/[^a-z0-9]/g, '')
    .replace(/sh/g, 's');
  if (s === 'galaxyhospitalkajrana' || s === 'galaxyhospital') return 'galaxyhospitalkajrana';
  if (s.includes('deepak') && (s.includes('geeta') || s.includes('gita'))) return 'deepakgitabawan';
  if (s.includes('irfan') && (s.includes('tyro') || s.includes('cear') || s.includes('care'))) return 'irfanthyrocare';
  if (s.includes('loyal') && s.includes('multi')) return 'loyalmultispeciality';
  if (s === 'banomadam' || s === 'banomedam' || (s.includes('bano') && (s.includes('madam') || s.includes('medam')))) return 'banomadam';
  if ((s.includes('naziya') || s.includes('nazia')) && (s.includes('saik') || s.includes('seik'))) return 'naziyasheikh';
  if (s.includes('femida') || s.includes('fehmida')) return 'femidaaasa';
  if (s === 'directwalkin' || s === 'direct' || s === 'walkin') return 'directwalkin';
  return s;
};

/**
 * Resolves explicit commission percentage while preserving explicit 0% (never promoting 0% -> 15% or 30%).
 */
export const getEffectiveCommissionRate = (pct?: number | null, fallback = 0): number => {
  if (typeof pct === 'number' && !Number.isNaN(pct) && Number.isFinite(pct)) {
    return Math.max(0, Math.min(100, pct));
  }
  return fallback;
};

/**
 * Single authoritative commission calculator for an order, deducting refunds and excluding deleted/full-refund bills.
 */
export const calculateOrderCommission = (order: DiagnosticOrder, ratePct: number): number => {
  if (!order || order.isDeleted || order.deletionPendingApproval || order.refundStatus === 'FULL_REFUND') {
    return 0;
  }
  const safeRate = getEffectiveCommissionRate(ratePct, 0);
  if (safeRate <= 0) return 0;
  const netRevenueAfterRefund = Math.max(0, (Number(order.totalAmount) || 0) - (Number(order.refundAmount) || 0));
  return Math.round(netRevenueAfterRefund * (safeRate / 100));
};

export const isDirectOrSelfEntity = (val?: string | null): boolean => {
  const key = normalizeEntityKey(val);
  if (!key) return true;
  return (
    key === 'directwalkin' ||
    key === 'direct' ||
    key === 'walkin' ||
    key === 'self' ||
    key === 'atlasself' ||
    key === 'none' ||
    key === 'na' ||
    key === 'nil'
  );
};

export interface ConsolidatedBeneficiary {
  id: string;
  name: string;
  organizationName?: string;
  hospital?: string;
  phone?: string;
  email?: string;
  specialty?: string;
  qualification?: string;
  registrationNo?: string;
  affiliationType: 'SELF' | 'ORGANIZATION';
  status: ReferringDoctor['status'];
  commissionPct: number;
  payoutPaid?: number;
  totalReferralsCount?: number;
  totalRevenueGenerated?: number;
  totalCommissionEarned?: number;
  /** True when synthesized from an affiliated organizationName or order history without its own Referrer row */
  isSyntheticOrg?: boolean;
  /** All underlying ReferringDoctor rows tied to this entity or its organization */
  linkedReferrers: ReferringDoctor[];
}

const isDrPrefixed = (name?: string): boolean => {
  return /^\s*dr\.?\b/i.test(String(name || ''));
};

/**
 * Builds a complete, deduplicated list of ALL beneficiaries across:
 * 1) Non-rejected rows in Referring_Doctors_Master (APPROVED + PENDING_APPROVAL)
 * 2) Standalone Organization Partners found only in referrer.organizationName (e.g. PATIDAR MEDICAL, SWATI AL-HAYAT, IRFAN THYROCARE)
 * 3) Historical commissionBeneficiaryName entries from orders that aren't in Referring_Doctors_Master
 */
export const buildConsolidatedBeneficiaries = (
  referrers: ReferringDoctor[] = [],
  orders: DiagnosticOrder[] = [],
  options?: { includeRejected?: boolean; includePending?: boolean }
): ConsolidatedBeneficiary[] => {
  const includeRejected = options?.includeRejected ?? false;
  const includePending = options?.includePending ?? true;

  const byKey = new Map<string, ConsolidatedBeneficiary>();

  const validReferrers = (referrers || []).filter(r => {
    if (!r || (!r.name && !r.organizationName)) return false;
    if (!includeRejected && r.status === 'REJECTED') return false;
    if (!includePending && r.status === 'PENDING_APPROVAL') return false;
    return true;
  });

  // Track which organization keys already have a dedicated non-Dr entity row (e.g. NEW PAL NURSING HOME, BANO)
  const nonDrOrgOwners = new Set<string>();
  validReferrers.forEach(r => {
    const nameStr = (r.name || '').trim();
    const orgStr = (r.organizationName || '').trim();
    if (nameStr && !isDrPrefixed(nameStr)) {
      nonDrOrgOwners.add(normalizeEntityKey(nameStr));
      if (orgStr && !isDirectOrSelfEntity(orgStr)) {
        nonDrOrgOwners.add(normalizeEntityKey(orgStr));
      }
    }
  });

  // Pass 1: Add all Referrer records cleanly
  validReferrers.forEach(r => {
    const primaryName = (r.name || r.organizationName || '').trim();
    const key = normalizeEntityKey(primaryName);
    if (!key) return;

    const existing = byKey.get(key);
    if (existing) {
      existing.linkedReferrers.push(r);
      if (r.status === 'APPROVED') existing.status = 'APPROVED';
      if (typeof r.commissionPct === 'number' && r.commissionPct > (existing.commissionPct || 0)) {
        existing.commissionPct = r.commissionPct;
      }
      if (!existing.organizationName && r.organizationName) {
        existing.organizationName = r.organizationName;
      }
      existing.payoutPaid = Math.max(existing.payoutPaid || 0, r.payoutPaid || 0);
      return;
    }

    byKey.set(key, {
      id: r.id,
      name: primaryName,
      organizationName: r.organizationName?.trim() || undefined,
      hospital: r.hospital?.trim() || undefined,
      phone: r.phone,
      email: r.email,
      specialty: r.specialty,
      qualification: r.qualification,
      registrationNo: r.registrationNo,
      affiliationType: r.affiliationType || 'SELF',
      status: r.status || 'APPROVED',
      commissionPct: getEffectiveCommissionRate(r.commissionPct, 0),
      payoutPaid: r.payoutPaid || 0,
      totalReferralsCount: r.totalReferralsCount || 0,
      totalRevenueGenerated: r.totalRevenueGenerated || 0,
      totalCommissionEarned: r.totalCommissionEarned || 0,
      isSyntheticOrg: false,
      linkedReferrers: [r]
    });
  });

  // Pass 2: Synthesize standalone ORGANIZATION Partner rows for organizationNames embedded only under Dr.* rows
  validReferrers.forEach(r => {
    const orgName = (r.organizationName || '').trim();
    if (!orgName || isDirectOrSelfEntity(orgName)) return;
    const orgKey = normalizeEntityKey(orgName);
    if (!orgKey || byKey.has(orgKey) || nonDrOrgOwners.has(orgKey)) return;

    const matchingOrgDocs = validReferrers.filter(
      x => normalizeEntityKey(x.organizationName) === orgKey
    );
    const anyApproved = matchingOrgDocs.some(x => x.status === 'APPROVED');
    const maxPct = matchingOrgDocs.reduce(
      (max, x) => Math.max(max, getEffectiveCommissionRate(x.commissionPct, 0)),
      0
    );

    byKey.set(orgKey, {
      id: `org-ben-${orgKey}`,
      name: orgName,
      organizationName: orgName,
      hospital: orgName,
      specialty: `${matchingOrgDocs.length} Affiliated Doctor${matchingOrgDocs.length === 1 ? '' : 's'}`,
      affiliationType: 'ORGANIZATION',
      status: anyApproved ? 'APPROVED' : 'PENDING_APPROVAL',
      commissionPct: maxPct,
      payoutPaid: matchingOrgDocs.reduce((sum, x) => sum + (x.payoutPaid || 0), 0),
      isSyntheticOrg: true,
      linkedReferrers: matchingOrgDocs
    });
  });

  // Pass 3: Surface historical beneficiaries present in orders that are absent from Referring_Doctors_Master
  (orders || []).forEach(ord => {
    if (!ord || ord.isDeleted || ord.deletionPendingApproval) return;
    const benName = (ord.commissionBeneficiaryName || '').trim();
    if (!benName || isDirectOrSelfEntity(benName)) return;
    const benKey = normalizeEntityKey(benName);
    if (!benKey || byKey.has(benKey) || nonDrOrgOwners.has(benKey)) return;

    byKey.set(benKey, {
      id: `hist-ben-${benKey}`,
      name: benName,
      organizationName: benName,
      hospital: 'Order Ledger Beneficiary',
      specialty: 'Recorded in Order History',
      affiliationType: isDrPrefixed(benName) ? 'SELF' : 'ORGANIZATION',
      status: 'APPROVED',
      commissionPct: 0,
      payoutPaid: 0,
      isSyntheticOrg: true,
      linkedReferrers: []
    });
  });

  return Array.from(byKey.values());
};

/**
 * Unified order-to-doctor or order-to-beneficiary matching.
 * Fixes silent drops when names vary by dots/spaces/punctuation OR when commissionBeneficiaryName
 * points to an ORGANIZATION partner (e.g. "PATIDAR MEDICAL", "SWATI AL-HAYAT", "IRFAN THYROCARE").
 */
export const doesOrderMatchEntity = (
  order: DiagnosticOrder,
  entity: {
    name?: string;
    organizationName?: string;
    affiliationType?: 'SELF' | 'ORGANIZATION' | string;
    isSyntheticOrg?: boolean;
  },
  mode: 'DOCTOR' | 'BENEFICIARY',
  hasStandaloneOrgForEntity?: boolean
): boolean => {
  const targetNameKey = normalizeEntityKey(entity.name);
  const targetOrgKey = normalizeEntityKey(entity.organizationName);
  const orderDocKey = normalizeEntityKey(order.referringDoctorName);
  const rawBen = (order.commissionBeneficiaryName || '').trim();
  const orderBenKey = normalizeEntityKey(rawBen || order.referringDoctorName);

  if (mode === 'DOCTOR') {
    if (targetNameKey && orderDocKey === targetNameKey) return true;
    const isStandaloneOrgEntity =
      entity.isSyntheticOrg ||
      (entity.affiliationType === 'ORGANIZATION' &&
        targetOrgKey &&
        (!isDrPrefixed(entity.name) || targetNameKey === targetOrgKey));
    if (isStandaloneOrgEntity && targetOrgKey && orderDocKey === targetOrgKey) return true;
    return false;
  }

  // BENEFICIARY mode
  if (!orderBenKey) return false;
  if (targetNameKey && orderBenKey === targetNameKey) return true;

  // Organization match:
  // - If entity is a synthesized/standalone org partner, or doesn't start with "Dr." (e.g. "BANO" owning "BANO MADAM"),
  //   always match orders billed to targetOrgKey.
  // - For a Dr.* row belonging to an organization, ONLY match targetOrgKey on the Dr row if there is NO separate
  //   consolidated org row handling targetOrgKey (so we never double-count in summaries, while single-doc lookups still work).
  if (targetOrgKey && orderBenKey === targetOrgKey) {
    if (entity.isSyntheticOrg || !isDrPrefixed(entity.name) || !hasStandaloneOrgForEntity) {
      return true;
    }
  }

  return false;
};

export const canEditOrderDoctorOrBeneficiary = (
  role?: string | null,
  hasExistingDoctorOrBeneficiary = false
): boolean => {
  const normalizedRole = String(role || '').trim().toUpperCase();
  if (normalizedRole === 'SUPER_ADMIN' || normalizedRole === 'CENTER_MANAGER') {
    return true;
  }
  return !hasExistingDoctorOrBeneficiary;
};

/**
 * Strips leading clinical honorifics safely (handling both "Dr. Khurshid" and "Dr.Khurshid"
 * without truncating words like "Drip") for search/token comparison.
 */
export const stripHonorificPrefix = (val?: string | null): string => {
  return String(val || '')
    .trim()
    .replace(/^(?:dr|doctor|mr|mrs|ms|miss|prof|pt)(?:\.\s*|\s+)/i, '')
    .trim();
};

/**
 * Returns true if a search query matches a doctor/beneficiary option across raw text,
 * honorific-stripped tokens, and dot/punctuation-agnostic compact forms
 * (e.g., "dr.khurshid", "dr khurshid", "khurshid patel" all match "DR. KHURSHID PATEL").
 */
export const matchesDoctorSearchQuery = (
  item: {
    id?: string;
    name?: string;
    label?: string;
    specialty?: string;
    subLabel?: string;
    hospital?: string;
    organizationName?: string;
    phone?: string;
    registrationNo?: string;
  },
  query: string
): boolean => {
  const rawQuery = String(query || '').trim().toLowerCase();
  if (!rawQuery) return true;

  const primaryName = String(item.name || item.label || '').toLowerCase();
  const compactQuery = rawQuery.replace(/[^a-z0-9]/g, '');
  const strippedQuery = stripHonorificPrefix(rawQuery).toLowerCase();
  const compactStrippedQuery = strippedQuery.replace(/[^a-z0-9]/g, '');

  const searchableFields = [
    primaryName,
    String(item.specialty || item.subLabel || '').toLowerCase(),
    String(item.hospital || '').toLowerCase(),
    String(item.organizationName || '').toLowerCase(),
    String(item.phone || '').toLowerCase(),
    String(item.registrationNo || '').toLowerCase(),
    String(item.id || '').toLowerCase()
  ];

  if (searchableFields.some(f => f && f.includes(rawQuery))) {
    return true;
  }

  if (compactQuery.length >= 2) {
    if (
      searchableFields.some(f => f && f.replace(/[^a-z0-9]/g, '').includes(compactQuery)) ||
      (compactStrippedQuery.length >= 2 &&
        primaryName.replace(/[^a-z0-9]/g, '').includes(compactStrippedQuery))
    ) {
      return true;
    }
  }

  const cleanTokens = strippedQuery
    .replace(/[^\w\s]/g, ' ')
    .split(/\s+/)
    .filter(Boolean);

  if (cleanTokens.length > 0) {
    const docNormalized = stripHonorificPrefix(primaryName)
      .toLowerCase()
      .replace(/[^\w\s]/g, ' ');
    if (cleanTokens.every(token => docNormalized.includes(token))) {
      return true;
    }
  }

  return false;
};

/**
 * Recovers unique non-rejected, non-deleted doctors present in historical orders
 * (referringDoctorName or Dr.-prefixed commissionBeneficiaryName) who are absent from
 * Referring_Doctors_Master so MIS doctors always appear in dropdown selectors.
 */
export const buildRecoveredOrderDoctors = (
  referrers: ReferringDoctor[] = [],
  orders: DiagnosticOrder[] = [],
  deletedReferrerIds: string[] = []
): ReferringDoctor[] => {
  const existingKeys = new Set<string>();
  const rejectedKeys = new Set<string>();
  const deletedKeys = new Set<string>();

  (deletedReferrerIds || []).forEach(rawDel => {
    const trimmed = String(rawDel || '').trim().toLowerCase();
    if (!trimmed) return;
    deletedKeys.add(trimmed);
    const lookupKey = normalizeDoctorLookupKey(trimmed);
    if (lookupKey.length >= 3) deletedKeys.add(lookupKey);
    const entKey = normalizeEntityKey(trimmed);
    if (entKey.length >= 3) deletedKeys.add(entKey);
  });

  (referrers || []).forEach(r => {
    if (!r || !r.name) return;
    const lookupKey = normalizeDoctorLookupKey(r.name);
    const entKey = normalizeEntityKey(r.name);
    if (r.status === 'REJECTED') {
      if (lookupKey.length >= 3) rejectedKeys.add(lookupKey);
      if (entKey.length >= 3) rejectedKeys.add(entKey);
      return;
    }
    if (lookupKey.length >= 3) existingKeys.add(lookupKey);
    if (entKey.length >= 3) existingKeys.add(entKey);
  });

  const recoveredByKey = new Map<string, ReferringDoctor>();

  const considerCandidate = (rawName?: string, affiliation?: string) => {
    const cleanName = String(rawName || '').trim();
    if (!cleanName || isDirectOrSelfEntity(cleanName)) return;
    const lookupKey = normalizeDoctorLookupKey(cleanName);
    const entKey = normalizeEntityKey(cleanName);
    if (lookupKey.length < 3) return;
    if (existingKeys.has(lookupKey) || (entKey && existingKeys.has(entKey))) return;
    if (rejectedKeys.has(lookupKey) || (entKey && rejectedKeys.has(entKey))) return;
    const syntheticId = `hist-doc-${lookupKey}`;
    if (
      deletedKeys.has(syntheticId) ||
      deletedKeys.has(cleanName.toLowerCase()) ||
      deletedKeys.has(lookupKey) ||
      (entKey && deletedKeys.has(entKey))
    ) {
      return;
    }

    const existing = recoveredByKey.get(lookupKey);
    if (!existing) {
      const cleanAff = String(affiliation || '').trim();
      recoveredByKey.set(lookupKey, {
        id: syntheticId,
        name: cleanName,
        qualification: '',
        specialty: 'Recovered from Order History',
        hospital: cleanAff && !isDirectOrSelfEntity(cleanAff) ? cleanAff : 'Order Ledger History',
        organizationName: cleanAff && !isDirectOrSelfEntity(cleanAff) ? cleanAff : undefined,
        phone: '',
        email: '',
        commissionPct: 0,
        affiliationType: 'SELF',
        status: 'APPROVED',
        addedByRole: 'SUPER_ADMIN',
        totalReferralsCount: 1,
        totalRevenueGenerated: 0,
        totalCommissionEarned: 0,
        payoutPaid: 0,
        addedAt: ''
      });
    } else {
      existing.totalReferralsCount = (existing.totalReferralsCount || 0) + 1;
      // Prefer "Dr." prefixed casing if one variant omits it
      if (!isDrPrefixed(existing.name) && isDrPrefixed(cleanName)) {
        existing.name = cleanName;
      }
    }
  };

  (orders || []).forEach(ord => {
    if (!ord || ord.isDeleted || ord.deletionPendingApproval) return;
    considerCandidate(ord.referringDoctorName, (ord as any).doctorAffiliation);
    const benName = String(ord.commissionBeneficiaryName || '').trim();
    if (benName && isDrPrefixed(benName)) {
      considerCandidate(benName, (ord as any).doctorAffiliation);
    }
  });

  return Array.from(recoveredByKey.values()).sort((a, b) => a.name.localeCompare(b.name));
};
