import { hashStoryDocument } from "../domain/canonical";
import {
  addressSchema,
  checkIds,
  idSchema,
  signatureSchema,
  storyDocumentSchema,
  verificationReportSchema,
} from "../domain/schemas";
import type {
  CheckId,
  CheckResult,
  CheckStatus,
  VerificationReport,
} from "../domain/types";
import { verifyVouch, vouchMessage } from "../domain/vouch";
import { getPublicEnv } from "../env-public";
import {
  fetchStoryText,
  isRawStory,
  storyUrl,
  allowLocalStories,
  UnsafeStoryError,
} from "../security/story-fetch";
import { getStore } from "../store";
import { readPassportOnChain } from "./passport";

type Asset = NonNullable<Awaited<ReturnType<typeof readPassportOnChain>>>;
type Proof = VerificationReport["proof"];

const explanations = {
  recorded: ["This passport is recorded on Solana.", "ይህ ፓስፖርት በሶላና ተመዝግቧል።"],
  missing: [
    "No Tibeb passport was found at this address.",
    "በዚህ አድራሻ የጥበብ ፓስፖርት አልተገኘም።",
  ],
  unavailable: [
    "We couldn’t reach the public record. Try again shortly.",
    "ይፋዊውን መዝገብ ማግኘት አልተቻለም። ትንሽ ቆይተው ይሞክሩ።",
  ],
  noRecord: [
    "A passport record is needed for this check.",
    "ለዚህ ማጣራት የፓስፖርት መዝገብ ያስፈልጋል።",
  ],
  issuer: [
    "This passport comes from a cooperative verified by Tibeb.",
    "ይህን ፓስፖርት የሰጠው በጥበብ የተረጋገጠ ማኅበር ነው።",
  ],
  revoked: ["Tibeb revoked this passport.", "ጥበብ ይህን ፓስፖርት ሰርዟል።"],
  suspended: [
    "The issuing cooperative is suspended.",
    "ፓስፖርቱን የሰጠው ማኅበር ታግዷል።",
  ],
  inactive: [
    "The cooperative’s approval is no longer current.",
    "የማኅበሩ ማረጋገጫ ጊዜው አልፏል።",
  ],
  issuerFail: [
    "The issuer does not match a cooperative verified by Tibeb.",
    "ይህን ፓስፖርት የሰጠው አካል ጥበብ ካረጋገጠው ማኅበር ጋር አይዛመድም።",
  ],
  registryOffline: [
    "We couldn’t check Tibeb’s list of cooperatives.",
    "የጥበብን የማኅበራት ዝርዝር ማጣራት አልተቻለም።",
  ],
  story: [
    "The story you see matches the one originally recorded.",
    "እዚህ የሚያነቡት ታሪክ በመጀመሪያ ከተመዘገበው ጋር ይዛመዳል።",
  ],
  changed: [
    "The published story does not match the recorded story.",
    "የታተመው ታሪክ ከተመዘገበው ታሪክ ጋር አይዛመድም።",
  ],
  invalid: [
    "The story document could not be validated.",
    "የታሪኩን ሰነድ ማረጋገጥ አልተቻለም።",
  ],
  storyOffline: [
    "The story could not be retrieved. Try again shortly.",
    "ታሪኩን ማግኘት አልተቻለም። ትንሽ ቆይተው ይሞክሩ።",
  ],
  signed: [
    "The cooperative signed this maker's story for this passport.",
    "ማኅበሩ ለዚህ ፓስፖርት የሙያተኛውን ታሪክ ፈርሟል።",
  ],
  badSignature: [
    "The cooperative's signature could not be confirmed.",
    "የማኅበሩን ፊርማ ማረጋገጥ አልተቻለም።",
  ],
} as const;

function check(
  id: CheckId,
  status: CheckStatus,
  reason: keyof typeof explanations,
): CheckResult {
  const [en, am] = explanations[reason];
  return { id, status, explanation: { en, am } };
}

type CryptoResult = {
  storedHash?: string;
  computedHash?: string;
  vouchSignature?: string;
  itemId?: string;
  checks: CheckResult[];
};
function parseStory(text: string) {
  const raw: unknown = JSON.parse(text);
  if (!isRawStory(raw)) throw new UnsafeStoryError("Invalid story document.");
  const parsed = storyDocumentSchema.safeParse(raw);
  return { raw, tibeb: parsed.success ? parsed.data.tibeb : undefined };
}

const cache = new Map<
  string,
  { text: string; expires: number; parsed: ReturnType<typeof parseStory> }
>();
export function invalidateVerification(address: string) {
  cache.delete(address);
}

function parsedStory(address: string, text: string) {
  const existing = cache.get(address);
  if (existing && existing.expires > Date.now() && existing.text === text)
    return existing.parsed;
  const parsed = parseStory(text);
  cache.delete(address);
  while (cache.size >= 32) cache.delete(cache.keys().next().value!);
  cache.set(address, { text, expires: Date.now() + 5000, parsed });
  return parsed;
}

function verifyDocument(asset: Asset, text: string): CryptoResult {
  const {
    story_sha256: storedHash,
    maker_id: makerId,
    cooperative_id: cooperativeId,
  } = asset.attributes;
  const { raw, tibeb } = parsedStory(asset.address, text);
  const computedHash = hashStoryDocument(raw);
  const digestMatches = computedHash === storedHash;
  // Bind the signature to all three on-chain identifiers and the actual collection authority.
  const signatureOk = Boolean(
    tibeb &&
    storedHash &&
    makerId &&
    asset.updateAuthority &&
    tibeb.maker.id === makerId &&
    tibeb.cooperative.id === cooperativeId &&
    tibeb.cooperative.wallet === asset.updateAuthority &&
    verifyVouch(
      tibeb.vouch,
      vouchMessage(asset.address, storedHash, makerId),
      asset.updateAuthority,
    ),
  );
  return {
    ...(storedHash && /^[0-9a-f]{64}$/.test(storedHash) ? { storedHash } : {}),
    computedHash,
    ...(tibeb?.vouch ? { vouchSignature: tibeb.vouch.signature } : {}),
    ...(tibeb ? { itemId: tibeb.craft.id } : {}),
    checks: [
      check(
        "story_untampered",
        digestMatches ? "pass" : "fail",
        digestMatches ? "story" : "changed",
      ),
      check(
        "vouch_signature",
        signatureOk ? "pass" : "fail",
        signatureOk ? "signed" : "badSignature",
      ),
    ],
  };
}

async function storyChecks(asset: Asset, proof: Proof) {
  try {
    const origin = getPublicEnv().NEXT_PUBLIC_APP_URL;
    const { url } = storyUrl(asset.uri, origin, allowLocalStories());
    proof.metadataUri = url.href;
    const text = await fetchStoryText(url.href, origin);
    let results: CryptoResult;
    try {
      results = verifyDocument(asset, text);
    } catch {
      throw new UnsafeStoryError("Invalid story document.");
    }
    if (results.storedHash) proof.storedHash = results.storedHash;
    if (results.computedHash) proof.computedHash = results.computedHash;
    if (results.vouchSignature) proof.vouchSignature = results.vouchSignature;
    if (results.itemId) {
      const item = await getStore()
        .get("items", results.itemId)
        .catch(() => null);
      if (
        item?.assetAddress === asset.address &&
        signatureSchema.safeParse(item.mintSignature).success
      )
        proof.mintSignature = item.mintSignature;
    }
    return results.checks;
  } catch (error) {
    const blocked = error instanceof UnsafeStoryError;
    return [
      check(
        "story_untampered",
        blocked ? "fail" : "unknown",
        blocked ? "invalid" : "storyOffline",
      ),
      check("vouch_signature", "unknown", blocked ? "invalid" : "storyOffline"),
    ];
  }
}

async function issuerCheck(asset: Asset) {
  const id = idSchema.safeParse(asset.attributes.cooperative_id);
  if (!id.success || !asset.collectionAddress || !asset.updateAuthority)
    return check("issuer_verified", "fail", "issuerFail");
  try {
    const coop = await getStore().get("cooperatives", id.data);
    if (coop && !coop.sampleData) {
      const { passportStanding } = await import("../marketplace/products");
      const standing = await passportStanding(coop.id, asset.address);
      if (
        standing === "revoked" ||
        standing === "suspended" ||
        standing === "inactive"
      )
        return check("issuer_verified", "fail", standing);
    }
    const known =
      coop?.status === "verified" &&
      coop.wallet === asset.updateAuthority &&
      (!coop.collectionAddress ||
        coop.collectionAddress === asset.collectionAddress);
    return check(
      "issuer_verified",
      known ? "pass" : "fail",
      known ? "issuer" : "issuerFail",
    );
  } catch {
    return check("issuer_verified", "unknown", "registryOffline");
  }
}

export async function verifyPassport(
  input: string,
): Promise<VerificationReport> {
  const address = addressSchema.parse(input);
  const checkedAt = new Date().toISOString();
  let asset: Asset | null;
  try {
    asset = await readPassportOnChain(address);
  } catch {
    return {
      address,
      owner: null,
      verdict: "unavailable",
      checkedAt,
      proof: {},
      checks: checkIds.map((id) => check(id, "unknown", "unavailable")),
    };
  }
  if (!asset)
    return {
      address,
      owner: null,
      verdict: "unverified",
      checkedAt,
      proof: {},
      checks: checkIds.map((id) =>
        id === "asset_on_chain"
          ? check(id, "fail", "missing")
          : check(id, "unknown", "noRecord"),
      ),
    };
  const proof: Proof = {};
  if (asset.collectionAddress)
    proof.collectionAddress = asset.collectionAddress;
  if (asset.updateAuthority) proof.issuerWallet = asset.updateAuthority;
  const storedHash = asset.attributes.story_sha256;
  if (storedHash && /^[0-9a-f]{64}$/.test(storedHash))
    proof.storedHash = storedHash;
  const isPassport =
    asset.attributes.schema_version === "1" &&
    Boolean(
      asset.attributes.maker_id &&
      asset.attributes.craft &&
      asset.attributes.cooperative_id &&
      proof.storedHash,
    );
  const [issuer, story] = await Promise.all([
    issuerCheck(asset),
    storyChecks(asset, proof),
  ]);
  const checks = [
    check(
      "asset_on_chain",
      isPassport ? "pass" : "fail",
      isPassport ? "recorded" : "missing",
    ),
    issuer,
    ...story,
  ];
  return verificationReportSchema.parse({
    address,
    owner: asset.owner,
    checkedAt,
    checks,
    proof,
    verdict: checks.every((row) => row.status === "pass")
      ? "verified"
      : "unverified",
  });
}
