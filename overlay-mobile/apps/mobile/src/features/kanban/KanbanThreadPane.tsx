import { StackActions, useNavigation } from "@react-navigation/native";

import { InspectorPanes } from "../layout/inspector-host";
import { ThreadInspectorPreview } from "../threads/thread-inspector-preview";
import type { ThreadInspectorTarget } from "../threads/thread-inspector-navigation";
import { ThreadRouteScreen } from "../threads/ThreadRouteScreen";

export interface KanbanThreadRef {
  readonly environmentId: string;
  readonly threadId: string;
}

/** A live thread beside the board, with its own bar, composer and approvals. */
export function KanbanThreadPane(props: {
  readonly thread: KanbanThreadRef;
  readonly onOpen: (thread: KanbanThreadRef) => void;
  readonly onClose: () => void;
}) {
  const navigation = useNavigation();
  const { thread } = props;
  const open = (target: ThreadInspectorTarget) => {
    if (target.type === "thread") {
      props.onOpen({ environmentId: target.environmentId, threadId: target.threadId });
      return;
    }
    // Previews and devices need the thread's own screen, which has an inspector for them.
    navigation.dispatch(StackActions.push("Thread", { ...thread, inspector: target }));
  };
  return (
    <InspectorPanes
      onClose={props.onClose}
      content={{
        active: "thread",
        resetKeys: [thread.environmentId, thread.threadId],
        panes: [
          {
            key: "thread",
            render: () => (
              <ThreadInspectorPreview
                target={{ type: "thread", ...thread }}
                onClose={props.onClose}
                onOpen={open}
                renderThread={(screen) => <ThreadRouteScreen {...screen} />}
              />
            ),
          },
        ],
      }}
    />
  );
}
