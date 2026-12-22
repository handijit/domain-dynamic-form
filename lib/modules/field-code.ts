import { LIMITS } from "../constants/dynamic-form.constants";

/** The longest code made of a label; the rest of the limit is left for a number after it. */
const LENGTH = Math.min(40, LIMITS.code);

/**
 * A field's (an option's, a column's, a template's) code out of its label, unlike those `taken`:
 * "Uyku süresi (saat)" → `uyku_suresi_saat`. What another part of the program names the field by,
 * so it is made once and stays when the words change.
 */
const fieldCode = (label: string, taken: readonly string[] = []): string => {
  const plain = label
    .toLocaleLowerCase("tr-TR")
    .replaceAll("ı", "i")
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+/, "")
    .slice(0, LENGTH)
    .replace(/_+$/, "");
  const base = /^[a-z]/.test(plain) ? plain : `s_${plain || "soru"}`;
  if (!taken.includes(base)) return base;
  let at = 2;
  while (taken.includes(`${base}_${String(at)}`)) at += 1;
  return `${base}_${String(at)}`;
};

export default fieldCode;
