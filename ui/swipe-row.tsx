// A row with swipe actions: right reveals Complete, left reveals Edit and Delete (Delete outermost). The drag is
// native (`pan` drives an animated value on the UI thread); JS only decides where the row settles on release.
import { batch, createAnimatedValue, effect, signal, type JSX, View, type ViewRef } from "nsh";
import { Button } from "nsh/base";
import { Icon, type IconName } from "./icon";
import { ACTION_WIDTH, settle, type SwipeFull } from "./swipe";

// One row open at a time: the id of the open row, or "".
const openId = signal("");

export function SwipeRow(props: {
  id: string;
  testID: string;
  /** `from`: the view of the Complete action, to send a wave from. */
  onComplete: (from: ViewRef) => void;
  onEdit: () => void;
  onDelete: () => void;
  children?: JSX.Element;
}) {
  const x = createAnimatedValue(0);
  const rested = signal(0);
  let width = 0;
  const moveTo = (to: number) => {
    batch(() => {
      openId.set(to === 0 ? (openId() === props.id ? "" : openId()) : props.id);
      rested.set(to);
    });
    return x.spring(to, { stiffness: 300, damping: 30 });
  };
  const close = () => void moveTo(0);
  effect(() => {
    if (openId() !== props.id && rested() !== 0) close();
  });
  let completeAction!: ViewRef;
  const complete = () => props.onComplete(completeAction);
  const act = (run: () => void) => () => {
    close();
    run();
  };
  const finish = (full: SwipeFull) => void moveTo(full === "complete" ? width : -width).then(() => (full === "complete" ? complete() : props.onDelete()));

  return (
    <View class="overflow-hidden bg-card" testID={props.testID} onLayout={(e) => (width = e.bounds.size.width)}>
      <View ref={completeAction} class="absolute inset-y-1 left-0 flex-row">
        <Action icon="check" label="Complete" enabled={rested() > 0} testID={`${props.testID}-complete`} class="bg-swipe-complete" onPress={act(complete)} />
      </View>
      <View class="absolute inset-y-1 right-0 flex-row gap-2">
        <Action icon="edit" label="Edit" enabled={rested() < 0} testID={`${props.testID}-edit`} class="bg-swipe-edit" onPress={act(props.onEdit)} />
        <Action icon="trash" label="Delete" enabled={rested() < 0} testID={`${props.testID}-delete`} class="bg-swipe-delete" onPress={act(props.onDelete)} />
      </View>
      <View
        class="bg-card"
        accessibilityActions={[
          { name: "complete", label: "Complete" },
          { name: "edit", label: "Edit" },
          { name: "delete", label: "Delete" },
        ]}
        onAccessibilityAction={(e) => ({ complete, edit: props.onEdit, delete: props.onDelete } as Record<string, () => void>)[e.actionName]?.()}
        pan={{ x }}
        panActivation={{ activeOffsetX: 10, failOffsetY: 10 }}
        style={{ transform: [{ translateX: x }] }}
        onPanStart={() => x.extractOffset()}
        onPanEnd={(e) => {
          x.flattenOffset();
          const { to, full } = settle(rested(), e.translation.x, width);
          if (full) finish(full);
          else void moveTo(to);
        }}
      >
        <Button testID={`${props.testID}-row`} onPress={close} class="items-stretch">
          {props.children}
        </Button>
      </View>
    </View>
  );
}

function Action(props: { enabled: boolean; icon: IconName; label: string; testID: string; class: string; onPress: () => void }) {
  return (
    <Button
      testID={props.testID}
      accessibilityLabel={props.label}
      disabled={!props.enabled}
      onPress={props.onPress}
      class={`items-center justify-center rounded-xl ${props.class}`}
      style={{ width: ACTION_WIDTH }}
    >
      <Icon name={props.icon} size="lg" color="swipe-ink" />
    </Button>
  );
}
