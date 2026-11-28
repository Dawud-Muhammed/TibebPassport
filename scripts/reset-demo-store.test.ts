import { expect, test } from "vitest";
import { initialState } from "../src/lib/identity/model";
import { onlyDemoAdministrator } from "./reset-demo-store";

const admin = {
  id: "be40d10f-60cc-44d7-bb15-30be165cf84a",
  role: "admin",
  demoAdmin: true,
  displayName: "Presenter",
  language: "am",
  calendar: "ethiopic",
  addresses: [],
  version: 4,
};
const buyer = {
  ...admin,
  id: "d178efe3-7284-4f79-ac26-80edbfae130e",
  role: "buyer",
  demoAdmin: undefined,
};
test("retains the exact admin profile and clears other users and account activity", () => {
  const original = {
    ...initialState(),
    users: { [admin.id]: admin, [buyer.id]: buyer },
    rates: { site: { count: 3, end: 1000 } },
  };
  expect(onlyDemoAdministrator(JSON.stringify(original))).toEqual({
    ...initialState(),
    users: { [admin.id]: admin },
  });
});
test("refuses ambiguous, missing, or inconsistent administrator records", () => {
  for (const users of [
    {},
    { [buyer.id]: admin },
    { [buyer.id]: { ...admin, id: buyer.id }, [admin.id]: admin },
  ]) {
    expect(() =>
      onlyDemoAdministrator(JSON.stringify({ ...initialState(), users })),
    ).toThrow();
  }
});
