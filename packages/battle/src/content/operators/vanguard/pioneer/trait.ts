import { create as modifier } from "../../../../core/common/modifier.js";
import { Hooks } from "../../../../core/hook.js";
import { blocker } from "../../../../core/unit/capability/blocking/index.js";
import * as offense from "../../../../core/unit/capability/offense/index.js";
import * as vitality from "../../../../core/unit/capability/vitality/index.js";
import { compose, entered, ref, update } from "../../../../core/unit/index.js";

export function blockedAttributes(attack: number, defense: number): Hooks {
    const id = "pioneer/blocked-attributes";
    const atk = [modifier({ multiplier: attack })];
    const def = [modifier({ multiplier: defense })];
    const change = compose(
        offense.setAttackContribution({
            id,
            group: null,
            value: (_battle, self) =>
                blocker.hasBlocker(self) && self.blocker.relations.length > 0 ? atk : [],
        }),
        vitality.setContribution("defense", {
            id,
            group: null,
            value: (_battle, self) =>
                blocker.hasBlocker(self) && self.blocker.relations.length > 0 ? def : [],
        }),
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
