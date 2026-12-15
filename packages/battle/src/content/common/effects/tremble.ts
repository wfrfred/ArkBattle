import { type State as BattleState } from "../../../core/battle/index.js";
import type { Ref } from "../../../core/common/ref.js";
import { allowsEnable, install } from "../../../core/effect/index.js";
import { available } from "../../../core/lifetime/index.js";
import { tremble } from "../../../core/effects/abnormal/index.js";
import * as actions from "../../../core/unit/capability/action/index.js";
import { blockable } from "../../../core/unit/capability/blocking/index.js";
import { ref, type Unit } from "../../../core/unit/index.js";

export function applyTremble(
    battle: BattleState,
    source: Ref<Unit>,
    target: Ref<Unit>,
    ticks: number,
) {
    const installed = install(battle, target, tremble, {
        source,
        scopes: [],
        resistable: false,
        durable: false,
        expiration: { type: "DEADLINE", tick: battle.tick + ticks },
        enabled: true,
    });
    battle = installed.state;
    const current = target.get(battle);
    if (
        current?.lifecycle !== "ACTIVE" ||
        !actions.hasAction(current) ||
        !blockable.hasBlockable(current) ||
        current.blockable.relation === null ||
        installed.value?.get(battle)?.lifecycle !== "ACTIVE"
    ) {
        return battle;
    }

    // This interruption belongs to the actual disarmed_combat buff program,
    // not the basic tremble restriction.
    return actions.cancelForUnit(battle, ref(current), "INTERRUPTED", (battle, context) => {
        const effect = installed.value?.get(battle);

        return (
            context.self.lifecycle === "ACTIVE" &&
            context.definition.id === context.self.definition.action.engagementAttack &&
            blockable.hasBlockable(context.self) &&
            context.self.blockable.relation !== null &&
            effect?.lifecycle === "ACTIVE" &&
            available(battle, ref(effect)) &&
            allowsEnable(battle, { self: effect })
        );
    });
}
