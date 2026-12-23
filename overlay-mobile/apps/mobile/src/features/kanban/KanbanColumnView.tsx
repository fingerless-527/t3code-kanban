import type { ReactNode } from "react";
import { LegendList } from "@legendapp/list/react-native";
import { Pressable, View } from "react-native";

import { SymbolView } from "../../components/ui/AppSymbol";
import { AppText as Text } from "../../components/ui/AppText";
import { NativeScrollView } from "../../native/NativeScrollViewMarker";
import type { BoardColumnId } from "./kanban-layout";
import { tk, type KanbanLang } from "./kanban-i18n";

export function columnTitle(id: BoardColumnId, lang: KanbanLang, archived: boolean): string {
  switch (id) {
    case "todo":
      return tk(lang, "待处理", "Todo");
    case "running":
      return tk(lang, "正在处理", "Running");
    case "review":
      return tk(lang, "待确认", "Needs review");
    case "done":
      return archived ? tk(lang, "已归档", "Archived") : tk(lang, "已查看", "Viewed");
  }
}

const DOT: Readonly<Record<BoardColumnId, string>> = {
  todo: "bg-foreground-tertiary",
  running: "bg-adaptive-sky-600-400",
  review: "bg-adaptive-emerald-600-400",
  done: "bg-foreground-tertiary",
};

function emptyText(id: BoardColumnId, lang: KanbanLang, archived: boolean): string {
  switch (id) {
    case "todo":
      return tk(lang, "未发送的草稿会保存在这里。", "Tasks you write but don't send wait here.");
    case "running":
      return tk(lang, "没有正在运行的线程。", "Nothing is running.");
    case "review":
      return tk(lang, "全部处理完了。", "You're all caught up.");
    case "done":
      return archived
        ? tk(lang, "最近 7 天没有归档。", "Nothing archived in the last 7 days.")
        : tk(lang, "看过的线程会出现在这里。", "Threads you've looked at land here.");
  }
}

const CARD_GAP = 10;

/** The gap goes in the cell, because the list places cells itself and has no row to space. */
function cellStyle(index: number, cardsPerRow: 1 | 2) {
  if (cardsPerRow === 1) return { paddingBottom: CARD_GAP };
  const left = index % 2 === 0;
  return {
    paddingBottom: CARD_GAP,
    paddingLeft: left ? 0 : CARD_GAP / 2,
    paddingRight: left ? CARD_GAP / 2 : 0,
  };
}

export interface KanbanColumnAction {
  readonly label: string;
  readonly icon: "checkmark" | "archivebox" | "plus";
  readonly onPress: () => void;
}

/** One column. `header` is off where a switcher above already names it. */
export function KanbanColumnView<Item extends { readonly key: string }>(props: {
  readonly id: BoardColumnId;
  readonly lang: KanbanLang;
  readonly archived: boolean;
  readonly items: ReadonlyArray<Item>;
  readonly renderItem: (item: Item) => ReactNode;
  readonly searching: boolean;
  readonly header: boolean;
  readonly action: KanbanColumnAction | null;
  readonly cardsPerRow: 1 | 2;
  readonly bottomInset: number;
}) {
  const { id, lang, action } = props;
  const title = columnTitle(id, lang, props.archived);
  return (
    <View className="flex-1">
      {props.header ? (
        <View className="min-h-11 flex-row items-center gap-2 px-1">
          <View className={`size-2 rounded-full ${DOT[id]}`} />
          <Text
            accessibilityRole="header"
            accessibilityLabel={`${title}, ${props.items.length}`}
            numberOfLines={1}
            className="min-w-0 shrink font-t3-bold text-sm text-foreground"
          >
            {title}
          </Text>
          <Text className="text-sm text-foreground-muted">{props.items.length}</Text>
          {action ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={action.label}
              onPress={action.onPress}
              className="ml-auto size-11 items-center justify-center active:opacity-50"
            >
              <SymbolView
                name={action.icon}
                size={16}
                weight="semibold"
                tintColorClassName="accent-icon-muted"
              />
            </Pressable>
          ) : null}
        </View>
      ) : null}
      <LegendList
        renderScrollComponent={NativeScrollView}
        // Its column count is fixed for the life of the list.
        key={props.cardsPerRow}
        data={props.items}
        extraData={props.renderItem}
        keyExtractor={(item) => item.key}
        renderItem={({ item, index }) => (
          <View style={cellStyle(index, props.cardsPerRow)}>{props.renderItem(item)}</View>
        )}
        numColumns={props.cardsPerRow}
        estimatedItemSize={104}
        recycleItems
        contentContainerStyle={{ paddingBottom: props.bottomInset }}
        contentInsetAdjustmentBehavior="never"
        showsVerticalScrollIndicator={false}
        alwaysBounceVertical
        keyboardDismissMode="on-drag"
        keyboardShouldPersistTaps="handled"
        ListEmptyComponent={
          <View className="items-center rounded-[18px] border border-dashed border-border px-4 py-6">
            <Text className="text-center text-xs text-foreground-muted">
              {props.searching
                ? tk(lang, "没有匹配的结果。", "No matches.")
                : emptyText(id, lang, props.archived)}
            </Text>
          </View>
        }
      />
    </View>
  );
}
