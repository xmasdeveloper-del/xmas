/**
 * One rule for a phone number, so the checkout and the account page cannot
 * disagree about what a good one looks like.
 *
 * The shop reaches its customers by telephone — there is no e-mail on the
 * profile any more — so the number is the one thing it cannot do without. The
 * settings page was treating it as optional and saying "saved" over an empty
 * field; the checkout asked for six of anything, which "000000" satisfies.
 *
 * Mongolian numbers are eight digits. People write them with spaces, dashes or
 * a +976 in front, and all of that is fine: it is stripped before counting.
 */
export const phoneDigits = (raw: string): string => {
  const digits = String(raw || "").replace(/\D/g, "");
  return digits.startsWith("976") && digits.length > 8 ? digits.slice(3) : digits;
};

export const isPhone = (raw: string): boolean => {
  const d = phoneDigits(raw);
  return d.length === 8 && /^[5-9]/.test(d);
};
