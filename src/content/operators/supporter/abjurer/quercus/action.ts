import { ref } from "../../../../../core/common/ref.js";
import * as skills from "../../../../../core/unit/capability/skill/index.js";
import * as abjurer from "../action.js";

const timing = {
    type: "ATTACK_SPEED",
    beginTicks: 0,
    durationTicks: 50,
    triggers: [{ type: "RELEASE", offsetTicks: 27 }],
    minScale: 0.1,
    maxScale: 1,
} as const;

export function normal() {
    return abjurer.normal("projectile_quercu", 10, timing);
}
export function restore(healScale: number, releaseTicks: number, sp: number) {
    const onHealed: abjurer.Healed | undefined =
        sp === 0
            ? undefined
            : (battle, target) => {
                  const recipient = target.get(battle);

                  return recipient !== undefined && skills.hasSkill(recipient)
                      ? skills.recover(battle, ref(recipient), "EXTERNAL", sp).state
                      : battle;
              };

    return abjurer.restore(
        "projectile_quercu_heal",
        5,
        { ...timing, triggers: [{ type: "RELEASE", offsetTicks: releaseTicks }] },
        healScale,
        onHealed,
    );
}
