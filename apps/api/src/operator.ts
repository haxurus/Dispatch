import { z } from 'zod';

/*
 * Owner and contact data of the hosted instance, read from a public JSON file
 * (haxurus.com/piva.json) and served to the legal page through /api/public/info:
 * the web container has no Internet egress. Self-hosted instances set
 * OPERATOR_INFO_URL to their own file, or to an empty value to disable it.
 */
const SOURCE_URL = (process.env.OPERATOR_INFO_URL ?? 'https://haxurus.com/piva.json').trim();
const TTL_MS = 60 * 60_000;
const RETRY_MS = 5 * 60_000;
const MAX_BYTES = 16 * 1024;

const text = (max: number) => z.string().trim().min(1).max(max).nullish().transform((value) => value ?? null);
const email = z.string().trim().email().max(254).nullish().transform((value) => value ?? null);

const schema = z.object({
  brand: z.object({ name: text(80), contactEmail: email }),
  owner: z.object({
    legalName: text(120),
    email,
    pec: email,
    address: z.object({
      street: text(200), postalCode: text(20), city: text(100), province: text(10), country: text(60)
    }).nullish()
  }),
  tax: z.object({ vatNumber: text(40) }).nullish(),
  privacy: z.object({ email }).nullish()
});

export type OperatorInfo = {
  brandName: string | null;
  legalName: string | null;
  contactEmail: string | null;
  privacyEmail: string | null;
  pec: string | null;
  address: string | null;
  vatNumber: string | null;
};

/** Validates the published file; null when it is not usable. */
export function parseOperatorInfo(raw: unknown): OperatorInfo | null {
  const parsed = schema.safeParse(raw);
  if (!parsed.success) return null;
  const { brand, owner, tax, privacy } = parsed.data;
  const a = owner.address;
  const address = a?.street && a.city
    ? `${a.street}, ${[a.postalCode, a.city].filter(Boolean).join(' ')}${a.province ? ` (${a.province})` : ''}${a.country ? `, ${a.country}` : ''}`
    : null;
  return {
    brandName: brand.name,
    legalName: owner.legalName,
    contactEmail: brand.contactEmail,
    privacyEmail: privacy?.email ?? owner.email,
    pec: owner.pec,
    address,
    vatNumber: tax?.vatNumber ?? null
  };
}

let cache: { value: OperatorInfo | null; expires: number } = { value: null, expires: 0 };

/** Cached for an hour; a failed read keeps the last good value and retries in five minutes. */
export async function operatorInfo(): Promise<OperatorInfo | null> {
  if (!SOURCE_URL || cache.expires > Date.now()) return cache.value;
  try {
    const response = await fetch(SOURCE_URL, { signal: AbortSignal.timeout(4_000), headers: { accept: 'application/json' } });
    const body = response.ok ? await response.text() : '';
    const value = body && body.length <= MAX_BYTES ? parseOperatorInfo(JSON.parse(body)) : null;
    if (!value) throw new Error('INVALID_OPERATOR_INFO');
    cache = { value, expires: Date.now() + TTL_MS };
  } catch {
    cache = { value: cache.value, expires: Date.now() + RETRY_MS };
  }
  return cache.value;
}
