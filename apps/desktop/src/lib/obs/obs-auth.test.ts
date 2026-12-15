import { describe, expect, it } from "bun:test";
import { obsAuthentication } from "./obs-auth";

describe("obsAuthentication", () => {
  it("matches the obs-websocket protocol example, hashed independently with Python's hashlib", async () => {
    expect(
      await obsAuthentication("supersecretpassword", {
        salt: "lM1GncleQOaCu9lT1yeUZhFYnqhsLLP1G5lAGo3ixaI=",
        challenge: "+IxH4CnCiqpX1rM9scsNynZzbOe4KhDeYcTNS3PDaeY=",
      }),
    ).toBe("1Ct943GAT+6YQUUX47Ia/ncufilbe6+oD6lY+5kaCu4=");
  });
});
