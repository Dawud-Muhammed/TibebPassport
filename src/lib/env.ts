import "server-only";
import { readServerEnv } from "./env-schema";

export function getServerEnv() {
  return readServerEnv(process.env);
}
