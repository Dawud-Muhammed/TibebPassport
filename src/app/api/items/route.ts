import { api, readJson } from "@/lib/security/api";
import {
  registrationSchema,
  submitRegistration,
} from "@/lib/security/registration";
import { requireCooperative } from "@/lib/security/session";

export function POST(request: Request) {
  return api(request, async () => {
    await requireCooperative(request);
    const data = await readJson(request, registrationSchema, 225_000);
    return Response.json(await submitRegistration(request, data), {
      status: 201,
    });
  });
}
