import { CONTACT_EMAIL } from '../site';

/** Operator data as /api/public/info serves it (read by the API from haxurus.com/piva.json). */
export type Operator = {
  brandName: string | null;
  legalName: string | null;
  contactEmail: string;
  privacyEmail: string;
  pec: string | null;
  address: string | null;
  vatNumber: string | null;
};

const apiOrigin = process.env.INTERNAL_API_URL || 'http://api:3001';
const str = (value: unknown) => (typeof value === 'string' && value ? value : null);

/** Request time, like the pricing page; the hosted defaults when the API or the file is unavailable. */
export async function loadOperator(): Promise<Operator> {
  let raw: Record<string, unknown> = {};
  try {
    const response = await fetch(`${apiOrigin}/api/public/info`, { cache: 'no-store', signal: AbortSignal.timeout(4_000) });
    const body = response.ok ? await response.json() as { operator?: unknown } : null;
    if (body?.operator && typeof body.operator === 'object') raw = body.operator as Record<string, unknown>;
  } catch { /* defaults below */ }
  const contactEmail = str(raw.contactEmail) ?? CONTACT_EMAIL;
  return {
    brandName: str(raw.brandName) ?? 'Haxurus',
    legalName: str(raw.legalName),
    contactEmail,
    privacyEmail: str(raw.privacyEmail) ?? contactEmail,
    pec: str(raw.pec),
    address: str(raw.address),
    vatNumber: str(raw.vatNumber)
  };
}
