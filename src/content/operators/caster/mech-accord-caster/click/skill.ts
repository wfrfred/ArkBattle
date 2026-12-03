import * as modifier from "../../../../../core/common/modifier.js";
import { ref } from "../../../../../core/common/ref.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import { setTiles } from "../../../../../core/unit/capability/range/index.js";
import type { Definition } from "../../../../../core/unit/capability/skill/index.js";
import { compose, update } from "../../../../../core/unit/index.js";
import * as action from "./action.js";
import type { Parameters } from "./parameters.js";
import type { Click } from "./unit.js";
import type { State as BattleState } from "../../../../../core/battle/index.js";

export function create(
    skill: Parameters["skill"],
    normal: ReturnType<typeof action.create>,
): Definition<object, object, Click> {
    const base = {
        id: skill.id,
        sp: skill.sp,
        initialize: (battle: BattleState) => ({ state: battle, value: {} }),
    };
    const activation = {
        trigger: "MANUAL" as const,
        cost: skill.cost,
        requirement: skill.cost,
        ignoreRestrictions: [],
        initialize: () => ({
            state: {},
            duration: { type: "TIME" as const, durationTicks: skill.durationTicks },
        }),
    };
    const attack = offense.setAttackContribution({
        id: skill.id,
        group: null,
        value: [modifier.create({ multiplier: skill.attackBonus })],
    });
    const remove = offense.removeAttackContribution(skill.id);
    if (skill.type === "ATTACK_UP") {
        return {
            ...base,
            activation: {
                ...activation,
                onStart: (battle, host) => update(battle, host, attack),
                onEnd: (battle, host) => update(battle, host, remove),
            },
        };
    }

    return {
        ...base,
        activation: {
            ...activation,
            onStart(battle, host, active) {
                battle = update(battle, host, compose(attack, setTiles(skill.range)));

                return host.get(battle)?.lifecycle === "ACTIVE" &&
                    ref(active).get(battle)?.lifecycle === "ACTIVE"
                    ? action.reset(battle, host, normal)
                    : battle;
            },
            onEnd(battle, host) {
                battle = action.removeRemote(battle, host, normal);
                const unit = host.get(battle);
                if (unit === undefined) {
                    return battle;
                }

                battle = update(
                    battle,
                    host,
                    compose(remove, setTiles(unit.definition.range.tiles)),
                );

                return host.get(battle) === undefined ? battle : action.reset(battle, host, normal);
            },
        },
    };
}
