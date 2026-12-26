import type { State as BattleState } from "../../../../core/battle/index.js";
import { create as modifier } from "../../../../core/common/modifier.js";
import type { Ref } from "../../../../core/common/ref.js";
import * as effects from "../../../../core/effect/index.js";
import { secondsToTicks } from "../../../../core/tick.js";
import { blockable } from "../../../../core/unit/capability/blocking/index.js";
import * as offense from "../../../../core/unit/capability/offense/index.js";
import { ref, update, type Unit } from "../../../../core/unit/index.js";
import { periodicPassive } from "../../common/periodic.js";

const id = "wind-instrumentalist/attack-boost";
const interval = secondsToTicks(0.5);

type Host = Unit & offense.Offense;

export function clearBoost(battle: BattleState, host: Ref<Unit>) {
    return effects.removeMatching(
        battle,
        host,
        (effect) => effect.definition.id === id,
        "ATTACK_ENDED",
    );
}

export function crescendo(attackPerStack: number, maxStacks: number) {
    function apply(battle: BattleState, self: effects.StackEffect<object, Host>) {
        return update(
            battle,
            self.ref.host,
            offense.setAttackContribution({
                id,
                group: null,
                value: [modifier({ finalAddition: attackPerStack * effects.stacks(self) })],
            }),
        );
    }

    const boost: effects.StackDefinition<object, Host> = {
        id,
        group: {
            id,
            type: "STACK",
            merge: (current) => current + 1,
            maxCount: maxStacks,
            maxEffectiveCount: null,
            refreshAtMax: false,
            expirationPolicy: "END",
        },
        initialize: () => ({}),
        onEnable: apply,
        onStackChange: (battle, self) =>
            self.lifecycle === "ACTIVE" ? apply(battle, self) : battle,
        onDisable: (battle, self) =>
            update(battle, self.ref.host, offense.removeAttackContribution(id)),
    };

    return periodicPassive("wind-instrumentalist/crescendo", interval, (battle, owner) => {
        if (
            !blockable.hasBlockable(owner) ||
            owner.blockable.relation !== null ||
            !offense.hasOffense(owner)
        ) {
            return battle;
        }

        const host = ref(owner);

        return effects.install(battle, host, boost, {
            stackCount: 1,
            source: host,
            scopes: [],
            expiration: { type: "INFINITE" },
            enabled: true,
            resistable: false,
            durable: false,
        }).state;
    });
}
