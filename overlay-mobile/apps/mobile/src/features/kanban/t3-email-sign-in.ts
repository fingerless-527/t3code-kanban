import type { useSignIn } from "@clerk/expo";

import { tk, type KanbanLang } from "./kanban-i18n";

type ClerkSignIn = ReturnType<typeof useSignIn>["signIn"];

/** The parts of Clerk's sign-in this uses. */
export type EmailSignIn = Pick<ClerkSignIn, "status" | "finalize"> & {
  readonly emailCode: Pick<ClerkSignIn["emailCode"], "sendCode" | "verifyCode">;
  readonly mfa: Pick<ClerkSignIn["mfa"], "verifyTOTP" | "verifyBackupCode">;
};

export type SignInProblem =
  | "bad-email"
  | "no-account"
  | "wrong-code"
  | "code-expired"
  | "too-many-tries"
  | "offline"
  | "email-not-allowed"
  | "unsupported"
  | "unknown";

export type SignInResult =
  | { readonly next: "code" | "second-factor" | "done" }
  | { readonly problem: SignInProblem; readonly detail?: string };

const PROBLEM_BY_CODE: Readonly<Record<string, SignInProblem>> = {
  form_param_format_invalid: "bad-email",
  form_identifier_not_found: "no-account",
  form_code_incorrect: "wrong-code",
  verification_expired: "code-expired",
  verification_failed: "too-many-tries",
  too_many_requests: "too-many-tries",
  user_locked: "too-many-tries",
  factor_not_found: "email-not-allowed",
  network_error: "offline",
  clerk_offline: "offline",
};

function text(value: unknown): string | undefined {
  return typeof value === "string" && value ? value : undefined;
}

/** Clerk puts server refusals in `errors[]`, and its own failures on the error itself. */
export function signInFailure(error: unknown): SignInResult {
  const outer = (error ?? {}) as { code?: unknown; message?: unknown; errors?: unknown };
  const first = (Array.isArray(outer.errors) ? outer.errors[0] : undefined) as
    | { code?: unknown; message?: unknown; longMessage?: unknown }
    | undefined;
  const code = text(first?.code) ?? text(outer.code);
  const problem = (code && PROBLEM_BY_CODE[code]) || "unknown";
  const detail = text(first?.longMessage) ?? text(first?.message) ?? text(outer.message);
  return problem === "unknown" && detail ? { problem, detail } : { problem };
}

async function attempt(
  run: () => Promise<{ error: unknown }>,
  then: () => SignInResult | Promise<SignInResult>,
): Promise<SignInResult> {
  try {
    const { error } = await run();
    return error ? signInFailure(error) : await then();
  } catch (error) {
    return signInFailure(error);
  }
}

function finish(signIn: EmailSignIn): SignInResult | Promise<SignInResult> {
  if (signIn.status === "complete") {
    return attempt(
      () => signIn.finalize(),
      () => ({ next: "done" }),
    );
  }
  return signIn.status === "needs_second_factor"
    ? { next: "second-factor" }
    : { problem: "unsupported" };
}

export function sendEmailCode(signIn: EmailSignIn, email: string): Promise<SignInResult> {
  return attempt(
    () => signIn.emailCode.sendCode({ emailAddress: email.trim() }),
    () => ({ next: "code" }),
  );
}

export function verifyEmailCode(signIn: EmailSignIn, code: string): Promise<SignInResult> {
  return attempt(
    () => signIn.emailCode.verifyCode({ code }),
    () => finish(signIn),
  );
}

/** Authenticator apps give six digits. Anything else is one of the account's backup codes. */
export function verifySecondFactor(signIn: EmailSignIn, input: string): Promise<SignInResult> {
  const code = input.trim();
  const digits = code.replace(/\s/g, "");
  return attempt(
    () =>
      /^\d{6}$/.test(digits)
        ? signIn.mfa.verifyTOTP({ code: digits })
        : signIn.mfa.verifyBackupCode({ code }),
    () => finish(signIn),
  );
}

export function signInProblemMessage(
  lang: KanbanLang,
  problem: SignInProblem,
  detail?: string,
): string {
  switch (problem) {
    case "bad-email":
      return tk(lang, "请输入有效的邮箱地址。", "Enter a valid email address.");
    case "no-account":
      return tk(
        lang,
        "这个邮箱没有对应的 T3 账号。请使用你在 T3 Code 中登录的账号邮箱。",
        "No T3 account uses this email. Use the email of the account you signed in to in T3 Code.",
      );
    case "wrong-code":
      return tk(
        lang,
        "验证码不正确。请检查后重试。",
        "That code isn't right. Check it and try again.",
      );
    case "code-expired":
      return tk(lang, "验证码已过期。请重新发送。", "That code has expired. Send a new one.");
    case "too-many-tries":
      return tk(
        lang,
        "尝试次数过多。请稍等片刻，再重新获取验证码。",
        "Too many tries. Wait a moment, then send a new code.",
      );
    case "offline":
      return tk(
        lang,
        "无法连接 T3 的登录服务。请检查网络后重试。",
        "Couldn't reach T3's sign-in service. Check your connection and try again.",
      );
    case "email-not-allowed":
      return tk(
        lang,
        "这个账号不能用邮箱验证码登录。你仍可在“添加环境”中直接配对电脑。",
        "This account can't sign in with an email code. You can still pair a computer from Add environment.",
      );
    case "unsupported":
      return tk(
        lang,
        "这个账号还需要一个 Kanban 不支持的登录步骤。你仍可在“添加环境”中直接配对电脑。",
        "This account needs a sign-in step Kanban doesn't support. You can still pair a computer from Add environment.",
      );
    case "unknown":
      return detail ?? tk(lang, "登录失败。请重试。", "Sign-in failed. Try again.");
  }
}
