/** Hosts collect each player's share in their own mobile wallet. */
export const WALLETS = { JAZZCASH: "JazzCash", EASYPAISA: "Easypaisa" } as const;
export type Wallet = keyof typeof WALLETS;
export const isWallet = (v: unknown): v is Wallet => typeof v === "string" && v in WALLETS;

/** A Pakistani mobile number as 03XXXXXXXXX, from forms like "0300-1234567", "+92 300 1234567" or "923001234567". Null if it is not one. */
export function pkMobile(v: string): string | null {
  let d = v.replace(/[\s\-()]/g, "");
  if (d.startsWith("+")) d = d.slice(1);
  if (d.startsWith("92")) d = "0" + d.slice(2);
  return /^03\d{9}$/.test(d) ? d : null;
}

/** 03001234567 -> 0300-1234567 */
export const fmtMobile = (n: string) => `${n.slice(0, 4)}-${n.slice(4)}`;

/** WhatsApp chat link for a 03XXXXXXXXX number, with a message ready to send. */
export const whatsappLink = (n: string, text: string) => `https://wa.me/92${n.slice(1)}?text=${encodeURIComponent(text)}`;
