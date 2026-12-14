import { cookies } from "next/headers";

/**
 * Editing is open to anyone with the link unless EDIT_PASSWORD is set.
 * When it is set, a person enters it once and the browser remembers it for a year.
 */
export const EDIT_COOKIE = "radar_edit";

export async function editCookieValue(): Promise<string> {
  const data = new TextEncoder().encode(`cc-radar:${process.env.EDIT_PASSWORD ?? ""}`);
  const hash = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(hash), (b) => b.toString(16).padStart(2, "0")).join("");
}

export async function editAllowed(): Promise<boolean> {
  if (!process.env.EDIT_PASSWORD) return true;
  const c = (await cookies()).get(EDIT_COOKIE)?.value;
  return c === (await editCookieValue());
}

export const editCodeRequired = () => Boolean(process.env.EDIT_PASSWORD);
