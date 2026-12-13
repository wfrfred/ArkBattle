import type { State as BattleState } from "../../../../../core/battle/index.js";
import { heal } from "../../../../../core/battle/resource/hp/healing/index.js";
import * as targeting from "../../../../../core/battle/targeting/index.js";
import { topK } from "../../../../../core/common/collection/order.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import * as effects from "../../../../../core/effect/index.js";
import { hasProfession, side } from "../../../../../core/unit/capability/classification/index.js";
import { resolveAttack } from "../../../../../core/unit/capability/offense/index.js";
import { isPresent } from "../../../../../core/unit/capability/presence/index.js";
import { resolveRange } from "../../../../../core/unit/capability/range/index.js";
import * as skills from "../../../../../core/unit/capability/skill/index.js";
import { allowsRestrictions } from "../../../../../core/unit/capability/targetable/capability.js";
import { canReceiveHp, living } from "../../../../../core/unit/capability/vitality/index.js";
import { all, type Unit } from "../../../../../core/unit/index.js";
import type { Parameters } from "./parameters.js";
import type { Toska } from "./unit.js";

function operator(unit: Unit) {
    return (
        hasProfession(unit) &&
        unit.definition.profession.base !== "TOKEN" &&
        unit.definition.profession.base !== "TRAP"
    );
}

export function allies(battle: BattleState, source: Toska) {
    return all(battle)
        .filter(living)
        .filter(isPresent)
        .filter(side("ALLY"))
        .filter(operator)
        .filter(targeting.inCategories(["DEFAULT"]))
        .filter(targeting.inLayers(["GROUND"]))
        .filter(allowsRestrictions(battle, source));
}

export function inRange(source: Toska) {
    return targeting.inRange(source.position, resolveRange(source));
}

export function hasActiveSkill<U extends Unit>(unit: U): unit is U & skills.SkillCapability {
    if (!skills.hasSkill(unit)) {
        return false;
    }

    const activation = unit.skill.definition.activation;

    return activation !== null && activation.trigger !== "PASSIVE";
}

export const imprint: effects.Definition<object, Toska> = {
    id: "toska/imprint",
    group: { id: "toska/imprint", type: "EXTEND" },
    initialize: () => ({}),
};

export function talents({ recovery, imprint: unlocked }: Parameters) {
    function applied(battle: BattleState, source: Ref<Toska>) {
        if (!unlocked || !canReceiveHp(battle, source)) {
            return battle;
        }

        return effects.install(battle, source, imprint, {
            source,
            scopes: [],
            expiration: { type: "INFINITE" },
            enabled: true,
            resistable: false,
            durable: false,
        }).state;
    }

    function triggered(battle: BattleState, source: Ref<Toska>) {
        if (!recovery || !canReceiveHp(battle, source)) {
            return battle;
        }

        battle = skills.modify(battle, source, recovery.sp, false).state;
        const unit = source.get(battle);
        if (!unit || !living(unit)) {
            return battle;
        }

        const eligible = all(battle)
            .filter(targeting.healing(unit)(battle))
            .filter(operator)
            .filter(targeting.inCategories(["DEFAULT"]))
            .filter(targeting.inLayers(["GROUND"]))
            .filter(inRange(unit));
        const [target] = topK(
            eligible,
            1,
            (a, b) => targeting.hpRatio(a, b) || b.ref.id - a.ref.id,
        );

        return target
            ? heal(battle, {
                  source,
                  target: ref(target),
                  parameters: { power: resolveAttack(battle, unit), multiplier: recovery.heal },
              }).state
            : battle;
    }

    return { applied, triggered };
}

export type Talents = ReturnType<typeof talents>;
