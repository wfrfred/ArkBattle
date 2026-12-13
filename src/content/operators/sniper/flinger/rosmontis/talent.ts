import type { State as BattleState } from "../../../../../core/battle/index.js";
import * as rng from "../../../../../core/battle/rng.js";
import * as observers from "../../../../../core/battle/unit-hook.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import * as effects from "../../../../../core/effect/index.js";
import { untargetableRestriction } from "../../../../../core/effects/visibility.js";
import { Hooks } from "../../../../../core/hook.js";
import { profession, side } from "../../../../../core/unit/capability/classification/index.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import { isPresent } from "../../../../../core/unit/capability/presence/index.js";
import {
    allowsRestrictions,
    hasTargetable,
} from "../../../../../core/unit/capability/targetable/capability.js";
import { living } from "../../../../../core/unit/capability/vitality/index.js";
import { all, entered, update, type Unit } from "../../../../../core/unit/index.js";
import type { Parameters } from "./parameters.js";

type Recipient = Unit & offense.Offense;

interface Stability {
    readonly active: boolean;
    readonly chosen: Ref<Recipient> | "SPENT" | null;
}

const caster = profession(["CASTER"], false);

function stability(attack: number): effects.Definition<Stability, Recipient> {
    function refresh(battle: BattleState, self: effects.Effect<Stability, Recipient>) {
        const source = self.ref.host.get(battle);
        if (source?.lifecycle !== "ACTIVE" || self.lifecycle !== "ACTIVE") {
            return battle;
        }

        const casters = all(battle)
            .filter(caster)
            .filter(side("ALLY"))
            .filter(living)
            .filter(isPresent)
            .toArray();
        const active = casters.length > 0;
        const id = `@effect/${self.id}/attack`;
        const bonus = offense.setAttackContribution({
            id,
            group: null,
            value: [modifier({ multiplier: attack })],
        });
        let chosen = self.state.chosen;
        if (active !== self.state.active) {
            battle = update(
                battle,
                self.ref.host,
                active ? bonus : offense.removeAttackContribution(id),
            );
        }
        if (chosen && chosen !== "SPENT" && !casters.some((unit) => unit.ref === chosen)) {
            if (chosen.get(battle)) {
                battle = update(battle, chosen, offense.removeAttackContribution(id));
            }

            chosen = "SPENT";
        }
        if (!active) {
            chosen = null;
        } else if (!chosen) {
            const allows = allowsRestrictions(
                battle,
                source,
                (restriction) => restriction === untargetableRestriction,
            );
            const candidates = casters
                .filter(offense.hasOffense)
                .filter(hasTargetable)
                .filter(allows);
            if (!self.state.active && candidates.length > 1) {
                const roll = rng.int(battle, candidates.length);
                battle = roll.state;
                chosen = ref(candidates[roll.value]!);
            } else if (candidates[0]) {
                chosen = ref(candidates[0]);
            }
            if (chosen) {
                battle = update(battle, chosen, bonus);
            }
        }

        return active === self.state.active && chosen === self.state.chosen
            ? battle
            : effects.setState(battle, ref(self), { active, chosen });
    }

    return {
        id: "rosmontis/stability",
        group: null,
        initialize: () => ({ active: false, chosen: null }),
        onEnable(battle, self) {
            const identity = ref(self);
            const observer = {
                id: `@effect/${self.id}/casters`,
                priority: 0,
                invoke(current: BattleState) {
                    const live = identity.get(current);

                    return { state: live ? refresh(current, live) : current, value: undefined };
                },
            };
            battle = observers.setHook(battle, observers.entered, observer);
            battle = observers.setHook(battle, observers.removed, observer);

            return refresh(battle, self);
        },
        onTick: refresh,
        onDisable(battle, self) {
            const id = `@effect/${self.id}/casters`;
            battle = observers.removeHook(battle, observers.entered, id);
            battle = observers.removeHook(battle, observers.removed, id);
            const clear = offense.removeAttackContribution(`@effect/${self.id}/attack`);
            const { chosen } = self.state;
            if (chosen && chosen !== "SPENT" && chosen.get(battle)) {
                battle = update(battle, chosen, clear);
            }

            battle = update(battle, self.ref.host, clear);

            return effects.setState(battle, ref(self), { active: false, chosen: null });
        },
    };
}

export function talents(parameters: Parameters) {
    const aura = parameters.stability ? stability(parameters.stability) : null;
    if (!parameters.penetration && !aura) {
        return Hooks.empty();
    }

    return Hooks.empty().set(entered, {
        id: "rosmontis/talents",
        priority: 0,
        invoke(battle, self) {
            if (!offense.hasOffense(self)) {
                return { state: battle, value: undefined };
            }

            const host = ref(self);
            battle = update(
                battle,
                host,
                offense.setPenetrationContribution("PHYSICAL", "fixed", {
                    id: "rosmontis/penetration",
                    group: null,
                    value: [modifier({ addition: parameters.penetration })],
                }),
            );

            if (aura) {
                battle = effects.install(battle, host, aura, {
                    source: host,
                    scopes: [],
                    enabled: true,
                    durable: true,
                    resistable: false,
                    expiration: { type: "INFINITE" },
                }).state;
            }

            return { state: battle, value: undefined };
        },
    });
}
