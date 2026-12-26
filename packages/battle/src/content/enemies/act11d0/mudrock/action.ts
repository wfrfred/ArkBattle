import type { State as BattleState } from "../../../../core/battle/index.js";
import { create as modifier } from "../../../../core/common/modifier.js";
import type { Ref } from "../../../../core/common/ref.js";
import * as effects from "../../../../core/effect/index.js";
import * as offense from "../../../../core/unit/capability/offense/index.js";
import { canReceiveHp } from "../../../../core/unit/capability/vitality/index.js";
import { update, type Unit } from "../../../../core/unit/index.js";
import { create } from "../../../common/actions/attack.js";
import { meleeOutput } from "../../../common/actions/melee.js";
import { blockerStrike, type Host } from "../../common/attack.js";

const id = "mudrock/charge";

export function chargeCount(battle: BattleState, host: Ref<Unit>): number {
    const charge = effects
        .forHost(battle, host)
        .find((effect) => effect.definition.id === id && effect.lifecycle === "ACTIVE");

    return charge && effects.hasStack(charge) ? effects.stacks(charge) : 0;
}

export function createNormal(attackBonus: number) {
    function apply(battle: BattleState, self: effects.StackEffect<object, Unit & offense.Offense>) {
        return update(
            battle,
            self.ref.host,
            offense.setAttackContribution({
                id: `@effect/${self.id}/attack`,
                group: null,
                value: [modifier({ multiplier: effects.stacks(self) * attackBonus })],
            }),
        );
    }

    const charge: effects.StackDefinition<object, Unit & offense.Offense> = {
        id,
        group: {
            id,
            type: "STACK",
            merge: (current) => current + 1,
            maxCount: 6,
            maxEffectiveCount: null,
            refreshAtMax: false,
            expirationPolicy: "END",
        },
        initialize: () => ({}),
        onEnable: apply,
        onStackChange: (battle, self) =>
            self.lifecycle === "ACTIVE" ? apply(battle, self) : battle,
        onDisable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                offense.removeAttackContribution(`@effect/${self.id}/attack`),
            ),
    };

    return create<Host>({
        ...blockerStrike("normal-attack", "PHYSICAL", {
            durationTicks: 60,
            releaseTicks: 34,
            maxScale: 1,
        }),
        onRelease(battle, host, self) {
            if (!canReceiveHp(battle, self.state.round.targets[0])) {
                return battle;
            }

            return effects.install(battle, host, charge, {
                stackCount: 1,
                source: host,
                scopes: [],
                expiration: { type: "INFINITE" },
                enabled: true,
                resistable: false,
                durable: false,
            }).state;
        },
        output: meleeOutput("PHYSICAL"),
    });
}
