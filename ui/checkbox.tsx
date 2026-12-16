// A round checkbox: a ring at rest, the accent with a tick when done. `onChange` gets its view, to send a wave from.
import type { ViewRef } from "nsh";
import { Checkbox as BaseCheckbox } from "nsh/base";
import { motion } from "./motion";
import { Icon } from "./icon";

export function Checkbox(props: { checked: boolean; label: string; testID?: string; onChange: (checked: boolean, box: ViewRef) => void }) {
  let box!: ViewRef;
  return (
    <BaseCheckbox
      ref={box}
      testID={props.testID}
      checked={props.checked}
      accessibilityLabel={props.label}
      hitSlop={12}
      onChange={({ checked }) => props.onChange(checked, box)}
      class={motion.press}
      indicatorClass={`size-6 items-center justify-center rounded-full border-2 border-input checked:border-primary checked:bg-primary ${motion.colors}`}
      indicator={props.checked ? <Icon name="check" size="sm" color="primary-foreground" /> : undefined}
    />
  );
}
