/** Minimal RFC 4180 CSV parser: quoted fields, doubled quotes, commas and newlines inside quotes, BOM. */
export function parseCsv(input: string): string[][] {
  const s = input.replace(/^﻿/, "");
  const rows: string[][] = [];
  let row: string[] = []; let field = ""; let q = false;
  for (let i = 0; i < s.length; i++) {
    const c = s[i]!;
    if (q) {
      if (c === '"') { if (s[i + 1] === '"') { field += '"'; i++; } else q = false; }
      else field += c;
    } else if (c === '"') q = true;
    else if (c === ",") { row.push(field); field = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && s[i + 1] === "\n") i++;
      row.push(field); field = "";
      if (row.some((x) => x.trim() !== "")) rows.push(row);
      row = [];
    } else field += c;
  }
  row.push(field);
  if (row.some((x) => x.trim() !== "")) rows.push(row);
  return rows;
}

/** Fields an import can fill, with header names recognised automatically (lowercase letters only). */
export const IMPORT_FIELDS: { key: string; label: string; aliases: string[]; required?: boolean }[] = [
  { key: "name", label: "Name", aliases: ["name", "businessname", "listingname", "title", "churchname", "mosquename"], required: true },
  { key: "category", label: "Category", aliases: ["category", "type", "denomination"] },
  { key: "city", label: "City", aliases: ["city", "town"] },
  { key: "state", label: "State / province", aliases: ["state", "province", "region"] },
  { key: "country", label: "Country", aliases: ["country"] },
  { key: "address", label: "Address", aliases: ["address", "street", "streetaddress"] },
  { key: "online", label: "Online only (yes/no)", aliases: ["online", "onlineonly"] },
  { key: "phone", label: "Phone", aliases: ["phone", "telephone", "tel", "phonenumber"] },
  { key: "website", label: "Website", aliases: ["website", "url", "web", "site"] },
  { key: "email", label: "Public email", aliases: ["email", "emailaddress"] },
  { key: "blurb", label: "Short description", aliases: ["description", "blurb", "about", "summary"] },
  { key: "keywords", label: "Keywords", aliases: ["keywords", "tags"] },
  { key: "lat", label: "Latitude", aliases: ["lat", "latitude"] },
  { key: "lon", label: "Longitude", aliases: ["lon", "lng", "long", "longitude"] },
  { key: "photo_source", label: "Photo source", aliases: ["photosource", "imagesource", "photocredit"] },
  { key: "image_label", label: "Image label (owner / illustrative)", aliases: ["imagelabel", "photolabel", "illustrative"] },
];
