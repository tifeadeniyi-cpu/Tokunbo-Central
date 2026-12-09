// Place of origin at sign-up (WordPress snippet 223). Tokunbo Central is for Africans abroad and their families.
export const AFRICAN_COUNTRIES = ["Algeria", "Angola", "Benin", "Botswana", "Burkina Faso", "Burundi", "Cabo Verde", "Cameroon", "Central African Republic", "Chad", "Comoros", "Congo (Brazzaville)", "Congo (DRC)", "Côte d'Ivoire", "Djibouti", "Egypt", "Equatorial Guinea", "Eritrea", "Eswatini", "Ethiopia", "Gabon", "Gambia", "Ghana", "Guinea", "Guinea-Bissau", "Kenya", "Lesotho", "Liberia", "Libya", "Madagascar", "Malawi", "Mali", "Mauritania", "Mauritius", "Morocco", "Mozambique", "Namibia", "Niger", "Nigeria", "Rwanda", "São Tomé and Príncipe", "Senegal", "Seychelles", "Sierra Leone", "Somalia", "South Africa", "South Sudan", "Sudan", "Tanzania", "Togo", "Tunisia", "Uganda", "Zambia", "Zimbabwe"];
export const RELATIONSHIPS = ["Spouse or partner", "Parent", "Child", "Brother or sister", "Grandparent or grandchild", "Other relative"];

export type Origin = { country: string; town: string | null; basis: "self" | "family"; relationship: string | null };
/** Reads the origin fields; returns the origin, a decline, or the message to show. */
export function parseOrigin(form: FormData): { origin: Origin } | { declined: true } | { error: string } {
  const str = (k: string, max: number) => String(form.get(k) ?? "").trim().slice(0, max);
  const country = str("tc_origin", 80), town = str("tc_origin_town", 60), yn = str("tc_origin_yn", 5);
  const rel = str("tc_origin_rel", 60), fam = str("tc_origin_fam", 80), famTown = str("tc_origin_famtown", 60);
  if (AFRICAN_COUNTRIES.includes(country)) {
    if (town.length < 2) return { error: "Please add your town or city of origin." };
    return { origin: { country, town, basis: "self", relationship: null } };
  }
  if (country === "__none") {
    if (yn === "no") return { declined: true };
    if (yn !== "yes") return { error: "Please tell us if you are married to, or related to, someone of African origin." };
    if (!RELATIONSHIPS.includes(rel) || !AFRICAN_COUNTRIES.includes(fam)) return { error: "Please choose your relationship and their country of origin." };
    return { origin: { country: fam, town: famTown || null, basis: "family", relationship: rel } };
  }
  return { error: "Please choose your country of origin." };
}
