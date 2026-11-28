"use server";
import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { currentMarketplaceUser } from "@/lib/marketplace/auth";
import { hasBoughtDelivered } from "@/lib/commerce/inventory";
import { addressSchema, idSchema } from "@/lib/domain/schemas";
import { directory } from "./catalog";
import { storySchema, updateCommunity } from "./state";

async function actor() {
  const user = await currentMarketplaceUser();
  if (!user) redirect("/account");
  return user;
}
function pageFor(key: string) {
  const [kind, id] = key.split("/");
  return (kind === "practice" ? "/shop/" : "/products/") + id;
}
export async function changeSaved(form: FormData) {
  const user = await actor();
  const key = z
    .string()
    .regex(/^(product|practice)\/[a-zA-Z0-9_-]{1,80}$/)
    .parse(form.get("key"));
  const save = form.get("save") === "yes";
  if (save && !(await directory("en")).listings.some((row) => row.key === key))
    redirect("/saved");
  await updateCommunity((s) => {
    const list = (s.saved[user.id] ?? []).filter((x) => x !== key);
    if (save && list.length >= 150) return;
    s.saved[user.id] = save ? [...list, key] : list;
  });
  revalidatePath("/saved");
  revalidatePath(pageFor(key));
}
export async function submitReview(form: FormData) {
  const user = await actor();
  const item = idSchema.parse(form.get("item"));
  if (!(await hasBoughtDelivered(user.id, item))) redirect("/products/" + item);
  const rating = z.coerce
    .number()
    .int()
    .min(1)
    .max(5)
    .parse(form.get("rating"));
  const text = z.string().trim().min(1).max(1000).parse(form.get("review"));
  await updateCommunity((s) => {
    const old = s.reviews.find((x) => x.buyer === user.id && x.item === item);
    if (old) {
      old.text = text;
      old.rating = rating;
      old.status = "pending";
    } else
      s.reviews.push({
        id: randomUUID(),
        buyer: user.id,
        item,
        rating,
        text,
        status: "pending",
        created: new Date().toISOString(),
      });
  });
  revalidatePath("/admin/community");
  revalidatePath("/products/" + item);
}
export async function submitReport(form: FormData) {
  const user = await actor();
  const address = addressSchema.parse(form.get("address"));
  const reason = z
    .enum(["incorrect", "consent", "inappropriate", "other"])
    .parse(form.get("reason"));
  const text = z.string().trim().min(1).max(1000).parse(form.get("message"));
  await updateCommunity((s) => {
    const open = s.reports.find(
      (x) => x.address === address && x.user === user.id && !x.closed,
    );
    if (open) {
      open.reason = reason;
      open.text = text;
    } else
      s.reports.push({
        id: randomUUID(),
        user: user.id,
        address,
        reason,
        text,
        created: new Date().toISOString(),
        closed: false,
      });
  });
  revalidatePath("/admin/community");
  redirect("/report/" + address);
}
export async function moderate(form: FormData) {
  const user = await actor();
  if (!["admin", "support", "verifier"].includes(user.role))
    redirect("/account");
  const id = z.uuid().parse(form.get("id"));
  const action = z.enum(["publish", "hide", "close"]).parse(form.get("action"));
  const note = z
    .string()
    .trim()
    .max(500)
    .parse(form.get("note") ?? "");
  const item = await updateCommunity((s) => {
    if (action === "close") {
      const report = s.reports.find((r) => r.id === id && !r.closed);
      if (report && note) {
        report.closed = true;
        report.resolution = note;
        report.moderator = user.id;
      }
      return;
    }
    const review = s.reviews.find((r) => r.id === id);
    if (review) {
      review.status = action === "publish" ? "published" : "hidden";
      return review.item;
    }
  });
  revalidatePath("/admin/community");
  if (item) revalidatePath("/products/" + item);
}
export async function editStory(form: FormData) {
  const user = await actor();
  if (user.role !== "admin") redirect("/account");
  const id = z.uuid().parse(form.get("id"));
  function story(lang: string) {
    return {
      title: form.get(lang + "Title"),
      summary: form.get(lang + "Summary"),
      body: form.get(lang + "Body"),
    };
  }
  const entry = storySchema.parse({
    id,
    en: story("en"),
    am: story("am"),
    published: form.has("published"),
    featured: form.has("featured"),
    editedBy: user.id,
    updated: new Date().toISOString(),
  });
  await updateCommunity((s) => {
    if (entry.featured && entry.published)
      s.stories.forEach((x) => {
        x.featured = false;
      });
    s.stories = [entry, ...s.stories.filter((x) => x.id !== id)];
  });
  revalidatePath("/stories");
  revalidatePath("/");
  revalidatePath("/admin/community");
}
