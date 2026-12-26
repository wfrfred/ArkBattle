import type { State as BattleState } from "../../../../../core/battle/index.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import type { Ref } from "../../../../../core/common/ref.js";
import { Hooks } from "../../../../../core/hook.js";
import { hasSide } from "../../../../../core/unit/capability/classification/index.js";
import {
    hasOffense,
    setPenetrationContribution,
} from "../../../../../core/unit/capability/offense/index.js";
import { entered, ref, update, type Unit } from "../../../../../core/unit/index.js";
import { blockedAttack, rebirth } from "../module.js";
import type { Parameters } from "./parameters.js";
import { hasCombo, pulse } from "./pulse.js";

function strike(battle: BattleState, self: Unit, attack: NonNullable<Parameters["appearance"]>) {
    if (!hasSide(self) || !hasOffense(self)) {
        return battle;
    }

    const host = ref(self);

    return pulse(battle, host, host, attack, hasCombo(battle, self, "ENTRY"));
}

export function hooks({ appearance, penetration, blockedScale, rebirth: revival }: Parameters) {
    let hooks = blockedScale === null ? Hooks.empty() : blockedAttack(blockedScale);
    if (penetration !== 0) {
        const id = "nearl-the-radiant-knight/dawn";
        const bonus = setPenetrationContribution("PHYSICAL", "proportional", {
            id,
            group: null,
            value: [modifier({ addition: penetration })],
        });
        hooks = hooks.set(entered, {
            id,
            priority: 1,
            invoke: (battle, self) => ({
                state: hasOffense(self) ? update(battle, ref(self), bonus) : battle,
                value: undefined,
            }),
        });
    }
    if (appearance !== null) {
        hooks = hooks.set(entered, {
            id: "nearl-the-radiant-knight/appearance",
            // The passive S2 attack bonus must already be active.
            priority: -1,
            invoke: (battle, self) => ({
                state: strike(battle, self, appearance),
                value: undefined,
            }),
        });
    }
    if (revival !== null) {
        const extra = revival.pulse;
        const onRevive =
            extra === null
                ? undefined
                : (battle: BattleState, host: Ref<Unit>) =>
                      strike(battle, host.get(battle)!, extra);
        hooks = hooks.merge(rebirth(revival, 0, onRevive));
    }

    return hooks;
}
