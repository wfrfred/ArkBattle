import type { State as BattleState } from "../../../../core/battle/index.js";
import { assertNonnegativeSafeInteger } from "../../../../core/common/assert.js";
import { create as modifier } from "../../../../core/common/modifier.js";
import type { Ref } from "../../../../core/common/ref.js";
import * as effects from "../../../../core/effect/index.js";
import { Hooks } from "../../../../core/hook.js";
import { secondsToTicks } from "../../../../core/tick.js";
import * as actions from "../../../../core/unit/capability/action/index.js";
import { side } from "../../../../core/unit/capability/classification/index.js";
import * as offense from "../../../../core/unit/capability/offense/index.js";
import { isPresent } from "../../../../core/unit/capability/presence/index.js";
import { living } from "../../../../core/unit/capability/vitality/index.js";
import { all, entered, ref, update, type Unit } from "../../../../core/unit/index.js";
import { isOperator } from "../arena.js";
import { auraSpeed, ensembleId } from "./parameters.js";

export interface Bond {
    readonly stacks: (battle: BattleState, source: Ref<Unit>) => number;
    readonly isBeneficiary: (battle: BattleState, source: Ref<Unit>, target: Ref<Unit>) => boolean;
}

const speed: effects.Definition<object, Unit & actions.ActionCapability> = {
    id: "leithanien-summons/attack-speed",
    group: null,
    initialize: () => ({}),
    onEnable: (battle, self) =>
        update(
            battle,
            self.ref.host,
            actions.setSpeedContribution({
                id: `@effect/${self.id}/speed`,
                group: null,
                value: [modifier({ addition: auraSpeed })],
            }),
        ),
    onDisable: (battle, self) =>
        update(battle, self.ref.host, actions.removeSpeedContribution(`@effect/${self.id}/speed`)),
};

function aura({ isBeneficiary }: Bond): effects.Definition<object, Unit> {
    return {
        id: "leithanien-summons/aura",
        group: null,
        initialize: () => ({}),
        onInstall(battle, self) {
            const source = self.ref.host;
            const operators = all(battle)
                .filter(living)
                .filter(isPresent)
                .filter(side("ALLY"))
                .filter(isOperator)
                .filter(actions.hasAction);

            for (const target of operators) {
                if (isBeneficiary(battle, source, ref(target))) {
                    battle = effects.install(battle, ref(target), speed, {
                        source,
                        scopes: [ref(self)],
                        expiration: { type: "INFINITE" },
                        enabled: true,
                        resistable: false,
                        durable: false,
                    }).state;
                }
            }

            return battle;
        },
    };
}

type Summoned = effects.Effect<{ readonly nextTick: number }, Unit & offense.Offense>;

function summoned({ stacks }: Bond): effects.Definition<Summoned["state"], Unit & offense.Offense> {
    function refresh(battle: BattleState, self: Summoned) {
        const host = self.ref.host;
        const count = stacks(battle, host);
        assertNonnegativeSafeInteger(count, "leithanien bond stacks");
        battle = effects.setState(battle, ref(self), {
            nextTick: battle.tick + secondsToTicks(0.3),
        });

        return update(
            battle,
            host,
            offense.setAttackContribution({
                id: `@effect/${self.id}/attack`,
                group: null,
                value: [modifier({ multiplier: 0.3 + 0.01 * count })],
            }),
        );
    }

    return {
        id: "leithanien-summons/summoned",
        group: null,
        initialize: (battle) => ({ nextTick: battle.tick }),
        onEnable: refresh,
        onTick: (battle, self) =>
            battle.tick >= self.state.nextTick ? refresh(battle, self) : battle,
        onDisable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                offense.removeAttackContribution(`@effect/${self.id}/attack`),
            ),
    };
}

export function leithanienBond(input: Bond): Hooks {
    const bonus = summoned(input);
    const ensembleAura = aura(input);

    return Hooks.empty().set(entered, {
        id: "leithanien-summons/bond",
        priority: 0,
        invoke(battle, self) {
            if (offense.hasOffense(self)) {
                const host = ref(self);
                const initial: effects.Initial = {
                    source: host,
                    scopes: [],
                    expiration: { type: "INFINITE" },
                    enabled: true,
                    resistable: false,
                    durable: false,
                };
                battle = effects.install(battle, host, bonus, initial).state;

                if (self.definition.id === ensembleId) {
                    battle = effects.install(battle, host, ensembleAura, initial).state;
                }
            }

            return { state: battle, value: undefined };
        },
    });
}
