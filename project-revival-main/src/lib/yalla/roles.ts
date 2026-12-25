import type { Role } from "@/lib/api";

export type RoleHome = "/where" | "/driver" | "/mechanic" | "/admin";

// Where each role lands after login, and the only area it may open.
export function homeFor(role: Role): RoleHome {
  if (role === "chauffeur") {return "/driver";}
  if (role === "mecanicien") {return "/mechanic";}
  if (role === "administrateur") {return "/admin";}
  return "/where";
}
