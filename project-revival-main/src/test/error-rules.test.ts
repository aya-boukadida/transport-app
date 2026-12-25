import { describe, expect, it } from "vitest";
import { ApiError, errorMessage } from "@/lib/api";
import { en } from "@/lib/yalla/en";

const msg = (status: number, ctx?: "register" | "seat") => errorMessage(new ApiError(status), en, ctx);

describe("error status mapping", () => {
  it("maps each contract status to its own message", () => {
    expect(msg(400)).toBe(en.errors.invalid);
    expect(msg(401)).toBe(en.errors.session);
    expect(msg(403)).toBe(en.errors.forbidden);
    expect(msg(404)).toBe(en.errors.notFound);
    expect(msg(409)).toBe(en.errors.conflict);
    expect(msg(429)).toBe(en.errors.tooMany);
    expect(msg(500)).toBe(en.errors.server);
  });
  it("lets a screen override the 409 text", () => {
    expect(msg(409, "register")).toBe(en.errors.conflicts.register);
    expect(msg(409, "register")).not.toBe(en.errors.conflict);
  });
});
