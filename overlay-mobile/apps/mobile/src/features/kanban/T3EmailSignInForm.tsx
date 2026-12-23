import { useSignIn } from "@clerk/expo";
import { useRef, useState } from "react";
import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AppText as Text } from "../../components/ui/AppText";
import { Button } from "../../components/ui/Button";
import { ErrorBanner } from "../../components/ui/ErrorBanner";
import { ScreenScrollView } from "../../components/ui/ScreenScrollView";
import { SheetHeader } from "../../components/ui/SheetHeader";
import { ConnectionFormField } from "../connection/ConnectionFormField";
import { tk, useKanbanLang } from "./kanban-i18n";
import {
  sendEmailCode,
  signInProblemMessage,
  verifyEmailCode,
  verifySecondFactor,
  type SignInResult,
} from "./t3-email-sign-in";

type Step = "email" | "code" | "second-factor";

/**
 * Signs in to T3 Connect with an emailed code. Clerk's own form also offers Apple, GitHub, Google
 * and Microsoft, which it refuses for any app T3 Tools has not registered, and it cannot hide them.
 */
export function T3EmailSignInForm(props: { readonly onCancel: () => void }) {
  const lang = useKanbanLang();
  const insets = useSafeAreaInsets();
  const { signIn } = useSignIn();
  const [step, setStep] = useState<Step>("email");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [resent, setResent] = useState(false);
  // A code filled in by iOS can submit again before the busy state has rendered.
  const running = useRef(false);

  const run = async (task: () => Promise<SignInResult>): Promise<boolean> => {
    if (running.current) return false;
    running.current = true;
    setBusy(true);
    setError(null);
    setResent(false);
    const result = await task();
    running.current = false;
    if ("problem" in result) {
      setError(signInProblemMessage(lang, result.problem, result.detail));
      setBusy(false);
      return false;
    }
    // The screen closes itself once the session is active, so stay busy until then.
    if (result.next === "done") return true;
    if (result.next !== step) setCode("");
    setStep(result.next);
    setBusy(false);
    return true;
  };

  const submitEmail = () => {
    if (email.trim()) void run(() => sendEmailCode(signIn, email));
  };
  const submitCode = (value: string) => {
    if (!value.trim()) return;
    void run(() =>
      step === "code" ? verifyEmailCode(signIn, value) : verifySecondFactor(signIn, value),
    );
  };
  const changeEmailCode = (value: string) => {
    const digits = value.replace(/\D/g, "").slice(0, 6);
    setCode(digits);
    if (digits.length === 6 && digits !== code) submitCode(digits);
  };
  const resend = async () => {
    setCode("");
    if (await run(() => sendEmailCode(signIn, email))) setResent(true);
  };
  const changeAddress = () => {
    setStep("email");
    setCode("");
    setError(null);
    setResent(false);
  };

  const description = {
    email: tk(
      lang,
      "输入你的 T3 账号邮箱，我们会通过 T3 发送验证码。即使你平时用 Google、GitHub 等方式登录也可以。",
      "Enter the email on your T3 account and T3 will send you a code. This works even if you usually sign in with Google, GitHub, Microsoft or Apple.",
    ),
    code: tk(
      lang,
      `输入发送到 ${email.trim()} 的 6 位验证码。`,
      `Enter the 6-digit code sent to ${email.trim()}.`,
    ),
    "second-factor": tk(
      lang,
      "输入验证器 App 中的验证码，或一个备用码。",
      "Enter the code from your authenticator app, or a backup code.",
    ),
  }[step];

  return (
    <View className="flex-1">
      <SheetHeader
        presentation="inline"
        title={tk(lang, "登录 T3 Connect", "Sign in to T3 Connect")}
        onCancel={props.onCancel}
      />
      <ScreenScrollView
        automaticallyAdjustKeyboardInsets
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingBottom: Math.max(insets.bottom, 18) }}
      >
        <View className="w-full max-w-[480px] gap-5 self-center px-5 pt-3">
          <Text className="text-base leading-normal text-foreground-secondary">{description}</Text>
          {step === "email" ? (
            <ConnectionFormField
              key="email"
              label={tk(lang, "邮箱", "Email")}
              value={email}
              onChangeText={setEmail}
              onSubmitEditing={submitEmail}
              editable={!busy}
              autoFocus
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="email"
              keyboardType="email-address"
              textContentType="emailAddress"
              placeholder="you@example.com"
              returnKeyType="go"
            />
          ) : step === "code" ? (
            <ConnectionFormField
              key="code"
              label={tk(lang, "验证码", "Code")}
              value={code}
              onChangeText={changeEmailCode}
              autoFocus
              autoComplete="one-time-code"
              keyboardType="number-pad"
              textContentType="oneTimeCode"
            />
          ) : (
            <ConnectionFormField
              key="second-factor"
              label={tk(lang, "验证码或备用码", "Code or backup code")}
              value={code}
              onChangeText={setCode}
              onSubmitEditing={() => submitCode(code)}
              autoFocus
              autoCapitalize="none"
              autoCorrect={false}
              textContentType="oneTimeCode"
              returnKeyType="go"
            />
          )}
          {error ? <ErrorBanner message={error} /> : null}
          <Button
            fullWidth
            tone="primary"
            label={
              step === "email" ? tk(lang, "发送验证码", "Send code") : tk(lang, "登录", "Sign in")
            }
            loading={busy}
            disabled={!(step === "email" ? email : code).trim()}
            onPress={step === "email" ? submitEmail : () => submitCode(code)}
          />
          {step === "code" ? (
            <View className="items-center gap-1">
              {resent ? (
                <Text
                  accessibilityLiveRegion="polite"
                  className="text-center text-sm text-foreground-muted"
                >
                  {tk(lang, "已发送新的验证码。", "A new code is on its way.")}
                </Text>
              ) : null}
              <View className="flex-row flex-wrap justify-center">
                <Button
                  tone="text"
                  label={tk(lang, "重新发送", "Send a new code")}
                  disabled={busy}
                  onPress={() => void resend()}
                />
                <Button
                  tone="text"
                  label={tk(lang, "更换邮箱", "Change email")}
                  disabled={busy}
                  onPress={changeAddress}
                />
              </View>
            </View>
          ) : null}
        </View>
      </ScreenScrollView>
    </View>
  );
}
