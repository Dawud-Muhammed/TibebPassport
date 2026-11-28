import "server-only";
import { createHash, randomUUID } from "node:crypto";
import {
  readPrivateState,
  updatePrivateState,
} from "@/lib/store/private-state";
import { stateSchema, initialState, requireThat } from "./model";
import type { IdentityState, Account } from "./model";
export const readIdentity = () =>
  readPrivateState("identity", stateSchema, initialState);
export const changeIdentity = <T>(fn: (s: IdentityState) => T) =>
  updatePrivateState("identity", stateSchema, initialState, fn);
export const digest = (s: string) =>
  createHash("sha256").update(s).digest("hex");
export function event(
  s: IdentityState,
  actor: string,
  action: string,
  target: string,
) {
  s.audit.push({
    id: randomUUID(),
    actor,
    action,
    target,
    at: new Date().toISOString(),
  });
}
export function activeActor(s: IdentityState, user: Account) {
  const actor = s.users[user.id];
  requireThat(
    actor &&
      actor.version === user.version &&
      (actor.role === user.role ||
        (user.role === "buyer" &&
          actor.role.startsWith("cooperative_") &&
          !validCoop(s, actor.cooperativeId))),
    "Sign in again to continue.",
    "ለመቀጠል እንደገና ይግቡ።",
  );
  return actor.role === user.role
    ? actor
    : { ...actor, role: user.role, cooperativeId: undefined };
}
export function validCoop(s: IdentityState, id: string | undefined) {
  const app = id ? s.applications[id] : undefined;
  return (
    !!app &&
    app.status === "approved" &&
    !!app.recheckBy &&
    Date.parse(app.recheckBy) > Date.now()
  );
}
