import "server-only";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import {
  activeActor,
  readIdentity,
  changeIdentity,
  validCoop,
  event,
} from "./data";
import {
  privateDetails,
  addressSchema,
  contactValue,
  requireThat,
  roleSchema,
} from "./model";
import type { Account, CooperativeApplication, IdentityState } from "./model";
import {
  loadDocument,
  prepareDocument,
  privateFingerprint,
  saveDocument,
  seal,
  unseal,
} from "./files";
import { requireAccount } from "./session";

const currentApplication = (s: IdentityState, u: Account) =>
  Object.values(s.applications).find(
    (a) => a.ownerId === u.id && a.status !== "rejected",
  );
const canReview = (u: Account) => u.role === "verifier" || u.role === "admin";
export async function addAddress(form: FormData) {
  const actor = await requireAccount(),
    address = addressSchema.parse({
      ...Object.fromEntries(form),
      phone: contactValue(form.get("phone")),
      id: randomUUID(),
    });
  await changeIdentity((s) => {
    activeActor(s, actor);
    const addresses = s.users[actor.id]!.addresses;
    requireThat(
      addresses.length < 12,
      "Remove an address before adding another.",
      "አዲስ አድራሻ ከመጨመርዎ በፊት አንዱን ያስወግዱ።",
    );
    addresses.push(address);
    event(s, actor.id, "address_saved", address.id);
  });
}
export async function removeAddress(id: unknown) {
  const actor = await requireAccount(),
    key = z.uuid().parse(id);
  await changeIdentity((s) => {
    activeActor(s, actor);
    const u = s.users[actor.id]!;
    u.addresses = u.addresses.filter((a) => a.id !== key);
    event(s, u.id, "address_removed", key);
  });
}
function publicCoop(app: CooperativeApplication) {
  const { id, name, region, status, verifiedLevel, reviewedAt, recheckBy } =
    app;
  return { id, name, region, status, verifiedLevel, reviewedAt, recheckBy };
}
export async function getCooperativeTrust(id: string) {
  if (!z.uuid().safeParse(id).success) return null;
  const app = (await readIdentity()).applications[id];
  return app ? publicCoop(app) : null;
}
export async function getApprovedCooperative(id: string) {
  const app = await getCooperativeTrust(id);
  return app?.status === "approved" &&
    app.recheckBy &&
    Date.parse(app.recheckBy) > Date.now()
    ? app
    : null;
}
export async function myApplications(actor: Account) {
  return Object.values((await readIdentity()).applications)
    .filter((a) => a.ownerId === actor.id)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}
export async function applyForCooperative(form: FormData) {
  const actor = await requireAccount();
  const details = privateDetails.parse(Object.fromEntries(form));
  const name = z.string().trim().min(2).max(120).parse(form.get("name")),
    region = z.string().trim().min(2).max(100).parse(form.get("region"));
  requireThat(
    form.get("consent") === "on",
    "Confirm your permission to share these papers with Tibeb.",
    "ሰነዶቹን ለጥበብ ለመስጠት ፈቃድዎን ያረጋግጡ።",
  );
  function canApply(s: IdentityState) {
    const u = activeActor(s, actor);
    requireThat(
      u.role === "buyer" && u.email && u.phone && !currentApplication(s, u),
      "Verify both contact methods and check your current application.",
      "ሁለቱንም አድራሻዎች ያረጋግጡና ነባሩን ማመልከቻ ይመልከቱ።",
    );
  }
  canApply(await readIdentity());
  const id = randomUUID(),
    secret = seal(Buffer.from(JSON.stringify(details)), id);
  const [papers, chair] = await Promise.all([
    prepareDocument(form.get("papers")),
    prepareDocument(form.get("chairId")),
  ]);
  await Promise.all([saveDocument(papers), saveDocument(chair)]);
  await changeIdentity((s) => {
    canApply(s);
    s.applications[id] = {
      id,
      ownerId: actor.id,
      name,
      region,
      secret,
      taxFingerprint: privateFingerprint("tax", details.taxNumber),
      payoutFingerprint: privateFingerprint(
        "payout",
        details.payoutBank,
        details.payoutAccount,
      ),
      papers: papers.id,
      chairId: chair.id,
      status: "applied",
      createdAt: new Date().toISOString(),
    };
    event(s, actor.id, "cooperative_applied", id);
  });
}
function duplicateApplications(s: IdentityState, a: CooperativeApplication) {
  return Object.values(s.applications)
    .filter(
      (other) =>
        other.id !== a.id &&
        other.ownerId !== a.ownerId &&
        ((!!a.taxFingerprint && a.taxFingerprint === other.taxFingerprint) ||
          (!!a.payoutFingerprint &&
            a.payoutFingerprint === other.payoutFingerprint)),
    )
    .map((other) => ({
      id: other.id,
      name: other.name,
      status: other.status,
      sameTax: !!a.taxFingerprint && a.taxFingerprint === other.taxFingerprint,
    }));
}
export const reviewTransitions = {
  review: ["applied", "visit_scheduled", "approved", "suspended"],
  schedule: ["under_review"],
  visit: ["visit_scheduled"],
  approve: ["under_review", "visit_scheduled"],
  reject: ["applied", "under_review", "visit_scheduled"],
  suspend: ["approved"],
} as const;
export async function reviewCooperative(form: FormData) {
  const actor = await requireAccount(),
    id = z.uuid().parse(form.get("id")),
    decision = z
      .enum(["review", "schedule", "visit", "approve", "reject", "suspend"])
      .parse(form.get("decision"));
  const note = z
      .string()
      .trim()
      .max(500)
      .parse(form.get("notes") ?? ""),
    date =
      decision === "schedule"
        ? z.iso.date().parse(form.get("visitDate"))
        : undefined;
  if (date)
    requireThat(
      date >= new Date().toISOString().slice(0, 10),
      "Choose today or a later visit date.",
      "የዛሬን ወይም የወደፊት ቀን ይምረጡ።",
    );
  function permitted(s: IdentityState) {
    const u = activeActor(s, actor),
      a = s.applications[id];
    requireThat(
      a &&
        a.ownerId !== u.id &&
        canReview(u) &&
        (["review", "schedule", "visit"].includes(decision) ||
          u.role === "admin"),
      "This review needs an authorized reviewer.",
      "ለዚህ ግምገማ ፈቃድ ያለው ገምጋሚ ያስፈልጋል።",
    );
    requireThat(
      (reviewTransitions[decision] as readonly string[]).includes(a.status),
      "This application changed. Refresh the page.",
      "ማመልከቻው ተቀይሯል። ገጹን ያድሱ።",
    );
    if (decision === "review" && a.status === "approved")
      requireThat(
        u.role === "admin",
        "An administrator must reopen an approval.",
        "የጸደቀ ማመልከቻ የሚከፍተው አስተዳዳሪ ነው።",
      );
    if (decision === "visit") {
      requireThat(
        a.visitDate &&
          a.visitDate <= new Date().toISOString().slice(0, 10) &&
          note &&
          ["makersSeen", "workplaceSeen", "recordsSeen"].every(
            (k) => form.get(k) === "on",
          ),
        "Complete the checklist on or after the visit date and add your notes.",
        "በጉብኝቱ ቀን ወይም ከዚያ በኋላ ዝርዝሩንና ማስታወሻውን ይሙሉ።",
      );
    }
    if (decision === "approve")
      requireThat(
        form.get("papersChecked") === "on",
        "Confirm that you checked the registration and identity papers.",
        "የምዝገባና የመታወቂያ ሰነዶቹን ማየትዎን ያረጋግጡ።",
      );
    if (decision === "approve") {
      const matches = duplicateApplications(s, a);
      requireThat(
        !matches.some((m) => m.sameTax && m.status === "approved"),
        "An approved cooperative already uses this tax number.",
        "ይህንን የግብር ቁጥር የሚጠቀም የጸደቀ ማኅበር አለ።",
      );
      requireThat(
        matches.length === 0 || form.get("duplicatesChecked") === "on",
        "Review the matching applications before approving.",
        "ከማጽደቅዎ በፊት የሚመሳሰሉትን ማመልከቻዎች ይገምግሙ።",
      );
    }
    if (decision === "reject" || decision === "suspend")
      requireThat(note, "Give the cooperative a reason.", "ለማኅበሩ ምክንያቱን ይግለጹ።");
    return a;
  }
  permitted(await readIdentity());
  const photo =
    decision === "visit"
      ? await prepareDocument(form.get("photo"), true)
      : null;
  if (photo) await saveDocument(photo);
  const publish = await changeIdentity((s) => {
    const app = permitted(s),
      previous = app.status,
      now = new Date();
    if (decision === "review") {
      app.status = "under_review";
      delete app.visit;
      delete app.visitDate;
    }
    if (decision === "schedule") {
      app.status = "visit_scheduled";
      app.visitDate = date;
      delete app.visit;
    }
    if (decision === "visit" && photo) {
      app.visit = {
        verifier: actor.id,
        date: now.toISOString(),
        photo: photo.id,
        notes: note,
        workplaceSeen: true,
        makersSeen: true,
        recordsSeen: true,
      };
    }
    if (decision === "approve") {
      const owner = s.users[app.ownerId];
      requireThat(
        owner &&
          owner.phone &&
          owner.email &&
          ["buyer", "cooperative_owner"].includes(owner.role) &&
          (!owner.cooperativeId || owner.cooperativeId === id),
        "The owner account must have two verified contacts and be available.",
        "የባለቤቱ መለያ ሁለት የተረጋገጡ አድራሻዎች ያስፈልጉታል።",
      );
      app.status = "approved";
      app.verifiedLevel = app.visit ? "field_verified" : "documents_checked";
      app.reviewedAt = now.toISOString();
      const next = new Date(now);
      next.setUTCFullYear(now.getUTCFullYear() + 1);
      app.recheckBy = next.toISOString();
      owner.role = "cooperative_owner";
      owner.cooperativeId = id;
      owner.version++;
    }
    if (decision === "reject") app.status = "rejected";
    if (decision === "suspend") app.status = "suspended";
    if (app.status !== "approved" && decision !== "visit") {
      for (const user of Object.values(s.users)) {
        if (user.cooperativeId === id) {
          user.role = "buyer";
          delete user.cooperativeId;
          user.version++;
        }
      }
      delete app.verifiedLevel;
      delete app.recheckBy;
    }
    if (decision !== "visit") app.notes = note;
    event(s, actor.id, "cooperative_" + decision, id);
    return previous !== app.status && !!app.reviewedAt;
  });
  if (publish) {
    // Keep the private decision effective during a network outage. The review desk
    // reads the live public record and offers a retry when it differs.
    await import("@/lib/solana/issuer-registry")
      .then(({ syncCooperativeRegistry }) => syncCooperativeRegistry(id))
      .catch(() => undefined);
  }
}
export async function reviewDesk(actor: Account) {
  const s = await readIdentity();
  const reviewer = activeActor(s, actor);
  requireThat(
    canReview(reviewer),
    "Reviewer access required.",
    "የገምጋሚ ፈቃድ ያስፈልጋል።",
  );
  return {
    applications: Object.values(s.applications)
      .map((a) => ({
        ...a,
        duplicates: duplicateApplications(s, a),
        reviewDue: !!a.recheckBy && Date.parse(a.recheckBy) < Date.now(),
      }))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    users: reviewer.role === "admin" ? Object.values(s.users) : [],
    audit: reviewer.role === "admin" ? s.audit.slice(-100).reverse() : [],
  };
}
export function reviewDetails(app: CooperativeApplication, actor: Account) {
  requireThat(
    canReview(actor) || actor.id === app.ownerId,
    "Access denied.",
    "ፈቃድ የለም።",
  );
  const details = privateDetails.parse(
    JSON.parse(unseal(app.secret, app.id).toString()),
  );
  return {
    ...details,
    payoutAccount:
      actor.role === "admin" || actor.id === app.ownerId
        ? details.payoutAccount
        : undefined,
  };
}
export async function authorizedDocument(id: string, actor: Account) {
  if (!z.uuid().safeParse(id).success) return null;
  const s = await readIdentity(),
    user = activeActor(s, actor);
  const app = Object.values(s.applications).find(
    (a) =>
      (a.papers === id || a.chairId === id || a.visit?.photo === id) &&
      (a.ownerId === user.id || canReview(user)),
  );
  if (!app) return null;
  return loadDocument(id);
}
export async function setAccountRole(form: FormData) {
  const actor = await requireAccount(),
    contact = contactValue(form.get("contact")),
    role = roleSchema.parse(form.get("role"));
  await changeIdentity((s) => {
    const user = activeActor(s, actor),
      target = Object.values(s.users).find(
        (u) => u.email === contact || u.phone === contact,
      );
    requireThat(
      target && target.id !== user.id,
      "Choose another registered account.",
      "ሌላ የተመዘገበ መለያ ይምረጡ።",
    );
    const owner =
      user.role === "cooperative_owner" && validCoop(s, user.cooperativeId);
    requireThat(
      user.role === "admin" || owner,
      "You do not have permission to manage accounts.",
      "መለያዎችን የማስተዳደር ፈቃድ የለዎትም።",
    );
    if (owner)
      requireThat(
        (role === "cooperative_staff" && target.role === "buyer") ||
          (role === "buyer" &&
            target.role === "cooperative_staff" &&
            target.cooperativeId === user.cooperativeId),
        "Select a buyer to add or a member of your staff to remove.",
        "ለመጨመር ገዢ፣ ለማስወገድ የማኅበርዎን ሠራተኛ ይምረጡ።",
      );
    else
      requireThat(
        ["buyer", "verifier", "support", "admin"].includes(role) &&
          target.role !== "cooperative_owner" &&
          !(
            target.role === "admin" &&
            target.email === process.env.TIBEB_ADMIN_EMAIL?.trim().toLowerCase()
          ),
        "Use cooperative review for owners. This role change is unavailable.",
        "ለማኅበር ባለቤቶች የማመልከቻ ግምገማን ይጠቀሙ። ሚናውን መቀየር አይቻልም።",
      );
    requireThat(
      role === "buyer" || (target.phone && target.email),
      "Ask the member to verify both phone and email first.",
      "አባሉ መጀመሪያ ስልኩንና ኢሜይሉን ያረጋግጥ።",
    );
    target.role = role;
    target.cooperativeId =
      role === "cooperative_staff" ? user.cooperativeId : undefined;
    target.version++;
    event(s, user.id, "role_" + role, target.id);
  });
}
