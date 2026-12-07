/** Only two application roles. Legacy profile roles never grant privileges. */
export type AccountRole = "user" | "admin";
export function accountRole(admin: boolean | undefined): AccountRole {
  return admin === true ? "admin" : "user";
}
