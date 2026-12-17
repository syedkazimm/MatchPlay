import { describe, it, expect } from "vitest";
import { pkMobile, fmtMobile, whatsappLink } from "@/lib/wallet";

describe("wallet numbers", () => {
  it("accepts the usual ways of writing a mobile number", () => {
    for (const v of ["03001234567", "0300-1234567", "+92 300 1234567", "923001234567", "(0300) 123 4567"]) expect(pkMobile(v)).toBe("03001234567");
  });
  it("rejects anything that is not a Pakistani mobile number", () => {
    for (const v of ["", "0300123456", "030012345678", "02134567890", "abc"]) expect(pkMobile(v)).toBeNull();
  });
  it("formats and links", () => {
    expect(fmtMobile("03001234567")).toBe("0300-1234567");
    expect(whatsappLink("03001234567", "hi there")).toBe("https://wa.me/923001234567?text=hi%20there");
  });
});
