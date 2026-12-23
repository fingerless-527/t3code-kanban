import { Pressable, View } from "react-native";

import { SymbolView } from "../../components/ui/AppSymbol";
import { AppText as Text } from "../../components/ui/AppText";
import { Menu } from "../../components/ui/Menu";
import { relativeTime } from "../../lib/time";
import type { PendingNewTask } from "../../state/use-pending-new-tasks";
import { tk, type KanbanLang } from "./kanban-i18n";

/** An unsent task: a draft, or one waiting for its environment to come back. */
export function KanbanTodoCard(props: {
  readonly task: PendingNewTask;
  readonly projectTitle: string;
  readonly nowMs: number;
  readonly lang: KanbanLang;
  readonly onOpen: () => void;
  readonly onDelete: () => void;
}) {
  const { task, lang } = props;
  const queued = task.kind === "pending";
  const age = relativeTime(task.createdAt, props.nowMs);
  const remove = queued ? tk(lang, "删除", "Delete") : tk(lang, "放弃草稿", "Discard draft");
  return (
    <Menu
      shouldOpenOnLongPress
      actions={[{ id: "delete", title: remove, image: "trash", attributes: { destructive: true } }]}
      onPressAction={props.onDelete}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${task.title}, ${props.projectTitle}, ${age}`}
        accessibilityActions={[{ name: "delete", label: remove }]}
        onAccessibilityAction={props.onDelete}
        onPress={props.onOpen}
        className="gap-1.5 rounded-[18px] border border-continuous border-border-subtle bg-card px-3.5 py-3 active:opacity-60"
      >
        <Text numberOfLines={3} className="font-t3-bold text-sm text-foreground">
          {task.title}
        </Text>
        <View className="flex-row items-center gap-1.5">
          <SymbolView
            name={queued ? "clock" : "square.and.pencil"}
            size={12}
            tintColorClassName="accent-icon-muted"
          />
          <Text numberOfLines={1} className="min-w-0 shrink text-2xs text-foreground-muted">
            {queued
              ? tk(
                  lang,
                  `${props.projectTitle} · 等待连接`,
                  `${props.projectTitle} · Waiting to send`,
                )
              : props.projectTitle}
          </Text>
          <Text numberOfLines={1} className="ml-auto text-2xs text-foreground-tertiary">
            {age}
          </Text>
        </View>
      </Pressable>
    </Menu>
  );
}
