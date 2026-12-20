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

/**
 * An address that could be delivered to.
 *
 * Every form in the shop used to accept a single character for a street or a
 * city, because the only question asked was whether the box was empty. A
 * courier cannot find "a".
 */
export const isText = (raw: string, min = 2): boolean =>
  String(raw || "").trim().replace(/\s+/g, " ").length >= min;

/**
 * An e-mail address, by the one rule the whole shop uses.
 *
 * The sign-in page checked the shape; the newsletter box took whatever was
 * typed and posted it, so a list meant for sending mail could fill with text
 * nobody can send mail to.
 */
export const isEmail = (raw: string): boolean =>
  /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(raw || "").trim());
