import { describe, expect, it } from "vitest";
import { homeFor } from "@/lib/yalla/roles";

describe("role homes", () => {
  it("sends a passenger to /where", () =>{  expect(homeFor("passager")).toBe("/where"); });
  it("sends a driver to the driver area", () =>{  expect(homeFor("chauffeur")).toBe("/driver"); });
  it("sends a mechanic to the mechanic area", () =>{  expect(homeFor("mecanicien")).toBe("/mechanic"); });
  it("sends an admin to the admin area", () =>{  expect(homeFor("administrateur")).toBe("/admin"); });
});
