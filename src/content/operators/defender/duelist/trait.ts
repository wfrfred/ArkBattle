import type { State as BattleState } from "../../../../core/battle/index.js";
import { create as modifier } from "../../../../core/common/modifier.js";
import { blocked } from "../../../../core/battle/blocking/index.js";
import { blocker } from "../../../../core/unit/capability/blocking/index.js";
import * as skills from "../../../../core/unit/capability/skill/index.js";
import { Hooks } from "../../../../core/hook.js";
import { entered, ref, update, type Unit } from "../../../../core/unit/index.js";

function isBlocking(battle: BattleState, self: Unit): boolean {
    return blocker.hasBlocker(self) && blocked(battle, ref(self)).length > 0;
}

export function hooks(nonblockingRecovery: number | null): Hooks {
    const id = "duelist/sp-recovery";
    const change =
        nonblockingRecovery === null
            ? skills.setRestriction("recoveryRestrictions", {
                  id,
                  group: null,
                  value: { allows: (battle, { self }) => isBlocking(battle, self) },
              })
            : skills.setSpContribution("recoveryMultiplier", {
                  id,
                  group: null,
                  value: (battle, self) =>
                      isBlocking(battle, self)
                          ? []
                          : [modifier({ multiplier: nonblockingRecovery })],
              });

    return Hooks.empty().set(entered, {
        id,
        priority: 0,
        invoke(battle, self) {
            return {
                state: skills.hasSkill(self) ? update(battle, ref(self), change) : battle,
                value: undefined,
            };
        },
    });
}
