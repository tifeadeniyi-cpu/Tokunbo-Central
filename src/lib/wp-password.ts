import { createHash, createHmac } from "node:crypto";
import bcrypt from "bcryptjs";

/**
 * Checks a password against a hash copied from WordPress, so members keep their existing password.
 *  - "$wp$2y$..."  WordPress 6.8+: bcrypt of base64(HMAC-SHA384(password, "wp-sha384")). All 39 current members use this.
 *  - "$2y$..."     plain bcrypt (plugins, imports)
 *  - "$P$" / "$H$" phpass portable hashes from WordPress before 6.8
 */
export function isWpHash(hash: string) {
  return /^(\$wp\$2[aby]\$|\$2[aby]\$|\$[PH]\$)/.test(hash);
}

export async function verifyWpPassword(password: string, hash: string): Promise<boolean> {
  if (hash.startsWith("$wp$")) {
    const pre = createHmac("sha384", "wp-sha384").update(password).digest("base64");
    return bcrypt.compare(pre, normalizeBcrypt(hash.slice(3)));
  }
  if (/^\$2[aby]\$/.test(hash)) return bcrypt.compare(password, normalizeBcrypt(hash));
  if (/^\$[PH]\$/.test(hash)) return phpassCheck(password, hash);
  return false;
}

// bcryptjs reads $2a$/$2b$; PHP writes $2y$, which is the same algorithm.
const normalizeBcrypt = (h: string) => h.replace(/^\$2y\$/, "$2b$");

const ITOA64 = "./0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";

function encode64(input: Buffer, count: number) {
  let out = "";
  let i = 0;
  do {
    let value = input[i++]!;
    out += ITOA64[value & 0x3f];
    if (i < count) value |= input[i]! << 8;
    out += ITOA64[(value >> 6) & 0x3f];
    if (i++ >= count) break;
    if (i < count) value |= input[i]! << 16;
    out += ITOA64[(value >> 12) & 0x3f];
    if (i++ >= count) break;
    out += ITOA64[(value >> 18) & 0x3f];
  } while (i < count);
  return out;
}

function phpassCheck(password: string, stored: string) {
  const countLog2 = ITOA64.indexOf(stored[3]!);
  if (countLog2 < 7 || countLog2 > 30) return false;
  const salt = stored.slice(4, 12);
  if (salt.length !== 8) return false;
  const pw = Buffer.from(password, "utf8");
  let hash = createHash("md5").update(Buffer.concat([Buffer.from(salt, "binary"), pw])).digest();
  for (let n = 1 << countLog2; n > 0; n--) hash = createHash("md5").update(Buffer.concat([hash, pw])).digest();
  const computed = stored.slice(0, 12) + encode64(hash, 16);
  return computed.length === stored.length && computed === stored;
}
