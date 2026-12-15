import {
    initialEffect,
    type InitialEffect,
    type State as BattleState,
} from "../../../../../core/battle/index.js";
import { cardForUnit } from "../../../../../core/battle/deployment/index.js";
import * as observers from "../../../../../core/battle/unit-hook.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import * as effects from "../../../../../core/effect/index.js";
import { spRecover, type SpRecoverDefinition } from "../../../../../core/effects/attribute.js";
import { hasSkill } from "../../../../../core/unit/capability/skill/index.js";
import * as vitality from "../../../../../core/unit/capability/vitality/index.js";
import { all, optional, type Unit } from "../../../../../core/unit/index.js";
import { alliedGroup, removeRosterBonus, setRosterBonus } from "../../../common/roster.js";
import type { Parameters } from "./parameters.js";

const isAbyssal = alliedGroup("abyssal");

interface State {
    readonly recovery: SpRecoverDefinition | null;
}

function attach(battle: BattleState, parent: Ref<effects.Effect<State, null>>, host: Ref<Unit>) {
    const self = parent.get(battle);
    const unit = host.get(battle);
    if (
        self?.lifecycle !== "ACTIVE" ||
        self.state.recovery === null ||
        unit?.lifecycle !== "ACTIVE" ||
        !hasSkill(unit)
    ) {
        return battle;
    }

    const card = cardForUnit(battle, host)?.get(battle);
    if (
        !card ||
        !isAbyssal(card) ||
        effects
            .forHost(battle, host)
            .some((item) => item.definition === self.state.recovery && item.lifecycle !== "ENDING")
    ) {
        return battle;
    }

    return effects.install(battle, ref(unit), self.state.recovery, {
        source: null,
        scopes: [parent],
        expiration: { type: "INFINITE" },
        enabled: true,
        durable: true,
        resistable: false,
    }).state;
}

function depths({
    maxHp,
    recovery,
}: NonNullable<Parameters["abyssal"]>): effects.Definition<State, null> {
    const id = "specter-the-unchained/abyssal-depths";

    return {
        id,
        group: null,
        initialize: () => ({ recovery: recovery === 0 ? null : spRecover(recovery) }),
        onEnable(battle, self) {
            const registration = `@effect/${self.id}/depths`;
            battle = setRosterBonus(battle, registration, isAbyssal, (key) =>
                optional(
                    vitality.hasVitality,
                    vitality.setMaxHpContribution({
                        id: key,
                        group: { id, priority: maxHp },
                        value: [modifier({ multiplier: maxHp })],
                    }),
                ),
            );
            const parent = ref(self);
            if (self.state.recovery === null || parent.get(battle)?.lifecycle !== "ACTIVE") {
                return battle;
            }

            battle = observers.setHook(battle, observers.entered, {
                id: registration,
                priority: 0,
                invoke: (battle, unit) => ({
                    state: attach(battle, parent, ref(unit)),
                    value: undefined,
                }),
            });

            for (const unit of all(battle)) {
                battle = attach(battle, parent, ref(unit));
            }

            return battle;
        },
        onDisable(battle, self) {
            const registration = `@effect/${self.id}/depths`;
            battle = observers.removeHook(battle, observers.entered, registration);
            battle = removeRosterBonus(battle, registration, (key) =>
                optional(vitality.hasVitality, vitality.removeMaxHpContribution(key)),
            );

            if (self.state.recovery !== null) {
                for (const child of effects
                    .all(battle)
                    .filter((effect) => effect.definition === self.state.recovery)
                    .map(ref)) {
                    battle = effects.remove(battle, child);
                }
            }

            return battle;
        },
    };
}

export function createRosterEffects({ abyssal }: Parameters): readonly InitialEffect[] {
    return abyssal === null
        ? []
        : [
              initialEffect({
                  definition: depths(abyssal),
                  expiration: { type: "INFINITE" },
                  enabled: true,
                  durable: false,
                  resistable: false,
              }),
          ];
}
