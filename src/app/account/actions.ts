"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getT } from "@/lib/i18n/server";
import {
  beginLogin,
  beginLink,
  finishCode,
  endSession,
  cancelCode,
  updateProfile,
  setCalendar,
} from "@/lib/identity/session";
import {
  addAddress,
  removeAddress,
  applyForCooperative,
  reviewCooperative,
  setAccountRole,
} from "@/lib/identity/service";
import { markThreadRead, sendMessage } from "@/lib/identity/messages";
import { requireAccount } from "@/lib/identity/session";
import { redirect } from "next/navigation";
import { accountReturnPath, IdentityError } from "@/lib/identity/model";

export async function submitIdentity(
  _previous: { message: string; error: boolean },
  form: FormData,
) {
  const { t } = await getT();
  let next: string | null = null;
  try {
    const task = z
      .enum([
        "login",
        "link",
        "check",
        "cancel",
        "logout",
        "profile",
        "messageSend",
        "messageRead",
        "calendar",
        "address",
        "removeAddress",
        "apply",
        "review",
        "role",
      ])
      .parse(form.get("task"));
    switch (task) {
      case "login":
        await beginLogin(form.get("contact"));
        break;
      case "link":
        await beginLink(form.get("contact"));
        break;
      case "check":
        if ((await finishCode(form.get("code"))) === "session")
          next = accountReturnPath(form.get("next"));
        break;
      case "cancel":
        await cancelCode();
        break;
      case "logout":
        await endSession();
        break;
      case "calendar":
        await setCalendar(form.get("calendar"));
        break;
      case "messageSend":
      case "messageRead": {
        const u = await requireAccount(),
          id = z.uuid().parse(form.get("id"));
        if (task === "messageSend")
          await sendMessage(u, id, form.get("requestId"), form.get("body"));
        else await markThreadRead(u, id, form.get("last"));
        revalidatePath("/messages/" + id);
        revalidatePath("/messages");
        break;
      }
      case "profile":
        await updateProfile(form.get("displayName"), form.get("language"));
        break;
      case "address":
        await addAddress(form);
        break;
      case "removeAddress":
        await removeAddress(form.get("id"));
        break;
      case "apply":
        await applyForCooperative(form);
        break;
      case "review":
        await reviewCooperative(form);
        break;
      case "role":
        await setAccountRole(form);
        break;
    }
    revalidatePath("/account");
    revalidatePath("/apply");
    revalidatePath("/admin");
  } catch (error) {
    const message =
      error instanceof IdentityError
        ? t(error.en, error.am)
        : error instanceof z.ZodError
          ? t(
              "Check your entries. Use a valid phone number or email, and complete each required field.",
              "ቅጹን ያረጋግጡ። ትክክለኛ ስልክ ወይም ኢሜይል ይጠቀሙና አስፈላጊዎቹን መስኮች ይሙሉ።",
            )
          : t(
              "This request could not be completed. Please try again shortly.",
              "ጥያቄው አልተጠናቀቀም። ቆይተው ይሞክሩ።",
            );
    return { message, error: true };
  }
  if (next) redirect(next);
  return { message: t("Saved.", "ተቀምጧል።"), error: false };
}
