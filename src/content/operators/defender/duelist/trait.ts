import type { State as BattleState } from "../../../../core/battle/index.js";
import { create as modifier } from "../../../../core/common/modifier.js";
import { Hooks } from "../../../../core/hook.js";
import { blocker } from "../../../../core/unit/capability/blocking/index.js";
import * as offense from "../../../../core/unit/capability/offense/index.js";
import * as skills from "../../../../core/unit/capability/skill/index.js";
import * as vitality from "../../../../core/unit/capability/vitality/index.js";
import { entered, compose, ref, update, type Unit } from "../../../../core/unit/index.js";

function isBlocking(self: Unit): boolean {
    return blocker.hasBlocker(self) && self.blocker.relations.length > 0;
}

export function hooks(nonblockingRecovery: number | null): Hooks {
    const id = "duelist/sp-recovery";
    const change =
        nonblockingRecovery === null
            ? skills.setRestriction("recoveryRestrictions", {
                  id,
                  group: null,
                  value: { allows: (_battle, { self }) => isBlocking(self) },
              })
            : skills.setSpContribution("recoveryMultiplier", {
                  id,
                  group: null,
                  value: (_battle, self) =>
                      isBlocking(self) ? [] : [modifier({ addition: nonblockingRecovery })],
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

export function blockingBonus(bonus: { readonly attack: number; readonly defense: number } | null) {
    if (bonus === null) {
        return Hooks.empty();
    }

    const id = "duelist/blocking-bonus";

    const contribution = (amount: number) => {
        const increase = [modifier({ multiplier: amount })];

        return {
            id,
            group: null,
            value: (_battle: BattleState, self: Unit) => (isBlocking(self) ? increase : []),
        };
    };

    const change = compose(
        offense.setAttackContribution(contribution(bonus.attack)),
        vitality.setContribution("defense", contribution(bonus.defense)),
    );

    return Hooks.empty().set(entered, {
        id,
        priority: 0,
        invoke: (battle, self) => ({
            state:
                offense.hasOffense(self) && vitality.hasVitality(self)
                    ? update(battle, ref(self), change)
                    : battle,
            value: undefined,
        }),
    });
}
