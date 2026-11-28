"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getT } from "@/lib/i18n/server";
import {
  beginLogin,
  signInDemoAdmin,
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
import {
  accountEntryPath,
  accountReturnPath,
  IdentityError,
} from "@/lib/identity/model";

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
        "register",
        "demoAdminLogin",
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
      case "demoAdminLogin":
        await signInDemoAdmin(form.get("email"), form.get("password"));
        next = "/admin";
        break;
      case "login":
      case "register":
        await beginLogin(form.get("contact"), task, form.get("displayName"));
        break;
      case "link":
        await beginLink(form.get("contact"));
        break;
      case "check": {
        const result = await finishCode(form.get("code"));
        const target = accountReturnPath(form.get("next"));
        if (result === "session") next = target || "/account";
        if (result === "unregistered") {
          const path = accountEntryPath("register", target);
          next = path + (target ? "&" : "?") + "first=1";
        }
        break;
      }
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
    revalidatePath("/account/[mode]", "page");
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
