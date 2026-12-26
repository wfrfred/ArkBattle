import type { State as BattleState } from "../../../../core/battle/index.js";
import { create as modifier } from "../../../../core/common/modifier.js";
import * as effects from "../../../../core/effect/index.js";
import { Hooks } from "../../../../core/hook.js";
import * as vitality from "../../../../core/unit/capability/vitality/index.js";
import { compose, ref, update, type Unit } from "../../../../core/unit/index.js";
import { periodicPassive } from "../../common/periodic.js";
import type { Parameters } from "./parameters.js";

type Host = Unit & vitality.Vitality;

export function coldShield(shield: Parameters["shield"]): Hooks {
    function apply(battle: BattleState, self: effects.StackEffect<object, Host>) {
        const id = `@effect/${self.id}/shield`;

        return update(
            battle,
            self.ref.host,
            compose(
                vitality.setContribution("defense", {
                    id,
                    group: null,
                    value: [modifier({ multiplier: self.stackCount * shield.defense })],
                }),
                vitality.setContribution("resistance", {
                    id,
                    group: null,
                    value: [modifier({ addition: self.stackCount * shield.resistance })],
                }),
            ),
        );
    }

    const id = "delegation-shieldbearer/shield";
    const stacks: effects.StackDefinition<object, Host> = {
        id,
        group: {
            id,
            type: "STACK",
            merge: (current) => current + 1,
            maxCount: shield.limit,
            maxEffectiveCount: null,
            expirationPolicy: "END",
            refreshAtMax: false,
        },
        initialize: () => ({}),
        onEnable: apply,
        onStackChange: (battle, self) =>
            self.lifecycle === "ACTIVE" ? apply(battle, self) : battle,
        onDisable(battle, self) {
            const key = `@effect/${self.id}/shield`;

            return update(
                battle,
                self.ref.host,
                compose(
                    vitality.removeContribution("defense", key),
                    vitality.removeContribution("resistance", key),
                ),
            );
        },
    };

    return periodicPassive(
        "delegation-shieldbearer/cold",
        shield.intervalTicks,
        (battle, owner) => {
            if (!vitality.hasVitality(owner)) {
                return battle;
            }

            const host = ref(owner);

            return effects.install(battle, host, stacks, {
                stackCount: 1,
                source: host,
                scopes: [],
                expiration: { type: "INFINITE" },
                enabled: true,
                resistable: false,
                durable: false,
            }).state;
        },
    );
}
