import type { MenuAction } from "@react-native-menu/menu";
import { Pressable, View } from "react-native";

import { ProjectFavicon } from "../../components/ProjectFavicon";
import { SymbolView, type AppSymbolName } from "../../components/ui/AppSymbol";
import { AppText as Text } from "../../components/ui/AppText";
import { Menu } from "../../components/ui/Menu";
import { cn } from "../../lib/cn";
import { relativeTime } from "../../lib/time";
import type { EnvironmentProject } from "@t3tools/client-runtime/state/shell";
import { PullRequestGlyph } from "../pull-requests/pullRequestGlyphs";
import { useVisibleSecondClock } from "../threads/use-visible-second-clock";
import { tk, type KanbanLang } from "./kanban-i18n";
import {
  canMarkViewed,
  formatElapsed,
  SLOW_RUN_MS,
  snippetLine,
  type KanbanCard,
  type KanbanCardStatus,
} from "./kanban-model";

export type KanbanCardAction =
  | "open"
  | "viewed"
  | "unread"
  | "archive"
  | "restore"
  | "pin"
  | "unpin"
  | "rename";

interface StatusStyle {
  readonly icon: AppSymbolName;
  readonly text: string;
  readonly fill: string;
  readonly tint: string;
  readonly zh: string;
  readonly en: string;
}

const AMBER = {
  text: "text-adaptive-amber-700-300",
  fill: "bg-adaptive-amber-500-a12-a16",
  tint: "accent-adaptive-amber-700-300",
};
const ROSE = {
  text: "text-adaptive-rose-700-300",
  fill: "bg-adaptive-rose-500-a12-a16",
  tint: "accent-adaptive-rose-700-300",
};

const STATUS: Readonly<Record<Exclude<KanbanCardStatus, "none">, StatusStyle>> = {
  approval: { ...AMBER, icon: "exclamationmark.triangle", zh: "待批准", en: "Approve" },
  question: { ...AMBER, icon: "text.bubble", zh: "待回答", en: "Answer" },
  plan: {
    icon: "list.number",
    text: "text-adaptive-violet-700-300",
    fill: "bg-adaptive-violet-500-a12-a16",
    tint: "accent-adaptive-violet-700-300",
    zh: "方案就绪",
    en: "Plan ready",
  },
  failed: { ...ROSE, icon: "xmark", zh: "失败", en: "Failed" },
  limited: { ...ROSE, icon: "timer", zh: "额度用尽", en: "Usage limit" },
  working: {
    icon: "timer",
    text: "text-adaptive-sky-700-300",
    fill: "bg-adaptive-sky-500-a12-a16",
    tint: "accent-adaptive-sky-700-300",
    zh: "运行中",
    en: "Running",
  },
  finished: {
    icon: "checkmark",
    text: "text-adaptive-emerald-700-300",
    fill: "bg-adaptive-emerald-500-a12-a16",
    tint: "accent-adaptive-emerald-700-300",
    zh: "已完成",
    en: "Done",
  },
};

/**
 * What the card says under its title. The badge already names the state, so this adds to it.
 * Replies can't be quoted: the server keeps message text out of the rows it sends for lists.
 */
function cardSnippet(card: KanbanCard): string | null {
  if (card.status === "failed" || card.status === "limited") {
    return snippetLine(card.thread.runtime?.lastError);
  }
  return snippetLine(card.thread.goal?.objective);
}

function StatusBadge(props: { readonly card: KanbanCard; readonly lang: KanbanLang }) {
  const { card, lang } = props;
  const now = useVisibleSecondClock(card.workingSince !== null);
  if (card.status === "none") return null;
  const startedMs = card.workingSince === null ? Number.NaN : Date.parse(card.workingSince);
  const elapsed = Number.isFinite(startedMs) ? now - startedMs : null;
  const slow = elapsed !== null && elapsed > SLOW_RUN_MS;
  const style = slow ? { ...STATUS.working, ...AMBER } : STATUS[card.status];
  return (
    <View className={cn("flex-row items-center gap-1 rounded-full px-2 py-1", style.fill)}>
      <SymbolView name={style.icon} size={11} weight="semibold" tintColorClassName={style.tint} />
      <Text
        numberOfLines={1}
        className={cn("font-t3-medium text-3xs", style.text)}
        style={elapsed === null ? undefined : { fontVariant: ["tabular-nums"] }}
      >
        {elapsed === null
          ? tk(lang, style.zh, style.en)
          : slow
            ? tk(lang, `较慢 ${formatElapsed(elapsed)}`, `Slow ${formatElapsed(elapsed)}`)
            : formatElapsed(elapsed)}
      </Text>
    </View>
  );
}

function cardMenu(card: KanbanCard, lang: KanbanLang): MenuAction[] {
  const pinned = card.thread.pinnedAt !== null;
  return [
    ...(canMarkViewed(card)
      ? [{ id: "viewed", title: tk(lang, "标为已查看", "Mark viewed"), image: "checkmark" }]
      : card.column === "done" && card.thread.latestRun?.completedAt != null
        ? [{ id: "unread", title: tk(lang, "标为未读", "Mark unread"), image: "envelope.badge" }]
        : []),
    card.column === "archived"
      ? { id: "restore", title: tk(lang, "恢复", "Restore"), image: "arrow.uturn.backward" }
      : {
          id: "archive",
          title: tk(lang, "归档", "Archive"),
          image: "archivebox",
          attributes: { disabled: card.status === "working" },
        },
    pinned
      ? { id: "unpin", title: tk(lang, "取消置顶", "Unpin"), image: "pin.slash" }
      : { id: "pin", title: tk(lang, "置顶", "Pin"), image: "pin" },
    { id: "rename", title: tk(lang, "重命名", "Rename"), image: "square.and.pencil" },
  ];
}

export function KanbanCardView(props: {
  readonly card: KanbanCard;
  readonly project: EnvironmentProject | null;
  readonly environmentLabel: string | null;
  readonly nowMs: number;
  readonly lang: KanbanLang;
  readonly selected: boolean;
  readonly onAction: (card: KanbanCard, action: KanbanCardAction) => void;
}) {
  const { card, lang, project } = props;
  const { thread } = card;
  const title = thread.title.trim() || tk(lang, "无标题", "Untitled");
  const snippet = cardSnippet(card);
  const branch =
    thread.branch && thread.branch !== "main" && thread.branch !== "master" ? thread.branch : null;
  const projectTitle = project?.title ?? tk(lang, "未分类", "No project");
  const age = relativeTime(new Date(card.updatedMs).toISOString(), props.nowMs);
  const status = card.status === "none" ? null : STATUS[card.status];
  const markable = canMarkViewed(card);
  const viewedLabel = tk(lang, "标为已查看", "Mark viewed");
  const menu = cardMenu(card, lang);
  const act = (id: string) => props.onAction(card, id as KanbanCardAction);

  return (
    <View
      className={cn(
        "rounded-[18px] border-continuous border bg-card",
        props.selected ? "border-primary" : "border-border-subtle",
      )}
    >
      <Menu
        shouldOpenOnLongPress
        actions={menu}
        onPressAction={({ nativeEvent }) => act(nativeEvent.event)}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={[
            title,
            status && tk(lang, status.zh, status.en),
            snippet,
            projectTitle,
            age,
          ]
            .filter(Boolean)
            .join(", ")}
          accessibilityState={{ selected: props.selected }}
          accessibilityActions={menu.map((item) => ({ name: item.id!, label: item.title }))}
          onAccessibilityAction={({ nativeEvent }) => act(nativeEvent.actionName)}
          onPress={() => props.onAction(card, "open")}
          className="gap-1.5 px-3.5 py-3 active:opacity-60"
        >
          <Text
            numberOfLines={2}
            className={cn("font-t3-bold text-sm text-foreground", markable && "pr-9")}
          >
            {title}
          </Text>
          {snippet ? (
            <Text numberOfLines={2} className="text-xs text-foreground-muted">
              {snippet}
            </Text>
          ) : null}
          {status || card.openPullRequests > 0 || branch || thread.pinnedAt !== null ? (
            <View className="mt-0.5 flex-row flex-wrap items-center gap-x-2 gap-y-1.5">
              <StatusBadge card={card} lang={lang} />
              {card.openPullRequests > 0 ? (
                <View className="flex-row items-center gap-1">
                  <SymbolView
                    name={PullRequestGlyph.pullRequest}
                    size={12}
                    tintColorClassName="accent-icon-muted"
                  />
                  <Text className="text-3xs text-foreground-muted">{card.openPullRequests}</Text>
                </View>
              ) : null}
              {branch ? (
                <View className="min-w-0 shrink flex-row items-center gap-1">
                  <SymbolView
                    name="arrow.branch"
                    size={12}
                    tintColorClassName="accent-icon-muted"
                  />
                  <Text
                    numberOfLines={1}
                    className="shrink font-mono text-3xs text-foreground-muted"
                  >
                    {branch}
                  </Text>
                </View>
              ) : null}
              {thread.pinnedAt !== null ? (
                <SymbolView name="pin.fill" size={11} tintColorClassName="accent-icon-muted" />
              ) : null}
            </View>
          ) : null}
          <View className="flex-row items-center gap-1.5">
            <ProjectFavicon
              size={14}
              environmentId={thread.environmentId}
              projectTitle={projectTitle}
              workspaceRoot={project?.workspaceRoot ?? null}
              faviconPath={project?.faviconPath ?? null}
              projectIcon={project?.projectIcon ?? null}
            />
            <Text numberOfLines={1} className="min-w-0 shrink text-2xs text-foreground-muted">
              {props.environmentLabel
                ? `${projectTitle} · ${props.environmentLabel}`
                : projectTitle}
            </Text>
            <Text numberOfLines={1} className="ml-auto text-2xs text-foreground-tertiary">
              {age}
            </Text>
          </View>
        </Pressable>
      </Menu>
      {markable ? (
        // Inside the card but outside its button: a nested button is unreachable with VoiceOver.
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${viewedLabel}, ${title}`}
          onPress={() => props.onAction(card, "viewed")}
          className="absolute right-0.5 top-0 size-12 items-center justify-center active:opacity-50"
        >
          <View className="size-8 items-center justify-center rounded-full bg-subtle">
            <SymbolView
              name="checkmark"
              size={14}
              weight="semibold"
              tintColorClassName="accent-icon"
            />
          </View>
        </Pressable>
      ) : null}
    </View>
  );
}
