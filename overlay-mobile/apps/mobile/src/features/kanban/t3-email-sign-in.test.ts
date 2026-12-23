import { describe, expect, it, vi } from "vite-plus/test";

import {
  sendEmailCode,
  signInFailure,
  signInProblemMessage,
  verifyEmailCode,
  verifySecondFactor,
  type EmailSignIn,
} from "./t3-email-sign-in";

const ok = () => vi.fn(async () => ({ error: null }));

function fakeSignIn(status: EmailSignIn["status"]) {
  return {
    status,
    finalize: ok(),
    emailCode: { sendCode: ok(), verifyCode: ok() },
    mfa: { verifyTOTP: ok(), verifyBackupCode: ok() },
  };
}

function refusal(code: string, longMessage?: string) {
  return Object.assign(new Error("refused"), { errors: [{ code, message: "short", longMessage }] });
}

describe("T3 email sign-in", () => {
  it("sends a code to the trimmed address", async () => {
    const signIn = fakeSignIn("needs_first_factor");
    expect(await sendEmailCode(signIn, " me@example.com ")).toEqual({ next: "code" });
    expect(signIn.emailCode.sendCode).toHaveBeenCalledWith({ emailAddress: "me@example.com" });
  });

  it("starts the session once the code completes the sign-in", async () => {
    const signIn = fakeSignIn("complete");
    expect(await verifyEmailCode(signIn, "123456")).toEqual({ next: "done" });
    expect(signIn.finalize).toHaveBeenCalledOnce();
  });

  it("asks for a second factor without starting a session", async () => {
    const signIn = fakeSignIn("needs_second_factor");
    expect(await verifyEmailCode(signIn, "123456")).toEqual({ next: "second-factor" });
    expect(signIn.finalize).not.toHaveBeenCalled();
  });

  it("says so when the account needs a step this screen lacks", async () => {
    expect(await verifyEmailCode(fakeSignIn("needs_new_password"), "123456")).toEqual({
      problem: "unsupported",
    });
  });

  it("does not start a session after a wrong code", async () => {
    const signIn = fakeSignIn("complete");
    signIn.emailCode.verifyCode.mockResolvedValue({
      error: refusal("form_code_incorrect"),
    } as never);
    expect(await verifyEmailCode(signIn, "000000")).toEqual({ problem: "wrong-code" });
    expect(signIn.finalize).not.toHaveBeenCalled();
  });

  it("reports a session that fails to start", async () => {
    const signIn = fakeSignIn("complete");
    signIn.finalize.mockRejectedValue(new Error("no session"));
    expect(await verifyEmailCode(signIn, "123456")).toEqual({
      problem: "unknown",
      detail: "no session",
    });
  });

  it("tells authenticator codes from backup codes", async () => {
    const signIn = fakeSignIn("complete");
    await verifySecondFactor(signIn, "123 456");
    expect(signIn.mfa.verifyTOTP).toHaveBeenCalledWith({ code: "123456" });
    await verifySecondFactor(signIn, " ab12cd34 ");
    expect(signIn.mfa.verifyBackupCode).toHaveBeenCalledWith({ code: "ab12cd34" });
  });

  it("recognises refusals and keeps the detail of the rest", () => {
    expect(signInFailure(refusal("form_identifier_not_found"))).toEqual({ problem: "no-account" });
    expect(signInFailure(Object.assign(new Error("x"), { code: "network_error" }))).toEqual({
      problem: "offline",
    });
    expect(signInFailure(refusal("something_new", "The long version."))).toEqual({
      problem: "unknown",
      detail: "The long version.",
    });
    expect(signInProblemMessage("en", "unknown", "The long version.")).toBe("The long version.");
  });
});
