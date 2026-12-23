import { Image } from "expo-image";
import type { ReactNode } from "react";
import { View } from "react-native";

import { T3_CODE_BRAND_MARK_SOURCE } from "../../components/brandAssets";

/** Stands in for T3 Code's launch animation, which is built around their logo. */
export function KanbanWelcomeIntro({ children }: { readonly children: ReactNode }) {
  return (
    <>
      <Image
        source={T3_CODE_BRAND_MARK_SOURCE}
        accessible={false}
        accessibilityIgnoresInvertColors
        style={{ width: 112, height: 112, borderRadius: 26 }}
      />
      <View className="mt-8 w-full max-w-[432px] items-center px-6">{children}</View>
    </>
  );
}
