"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { currentMarketplaceUser } from "@/lib/marketplace/auth";
import { saveCommissionRule } from "@/lib/community/commission";
import { setOrderTemplate } from "@/lib/community/templates";
import { changeIdentity, activeActor, event } from "@/lib/identity/data";
import type { Account } from "@/lib/identity/model";
async function admin() {
  const user = await currentMarketplaceUser();
  if (user?.role !== "admin") redirect("/account");
  return user;
}
async function audit(user: Account, action: string, subject: string) {
  await changeIdentity((s) => {
    activeActor(s, user);
    event(s, user.id, action, subject);
  });
  revalidatePath("/admin/operations");
}
export async function updateRate(form: FormData) {
  const user = await admin();
  const kind = z.enum(["cooperative", "category"]).parse(form.get("kind"));
  const key = z.string().parse(form.get("key"));
  const rate = z.string().trim().parse(form.get("percent"));
  const amount =
    rate === ""
      ? null
      : Math.round(z.coerce.number().min(0).max(100).parse(rate) * 100);
  await saveCommissionRule(kind, key, amount);
  await audit(user, "commission_changed", key);
}
export async function updateTemplate(form: FormData) {
  const user = await admin();
  const step = z.string().parse(form.get("step"));
  await setOrderTemplate(
    step,
    z.string().parse(form.get("en")),
    z.string().parse(form.get("am")),
  );
  await audit(user, "order_template_changed", step);
}
