import type { State as BattleState } from "../../../../../../core/battle/index.js";
import { cardForUnit } from "../../../../../../core/battle/deployment/index.js";
import * as damage from "../../../../../../core/battle/resource/hp/damage/index.js";
import type { Ref } from "../../../../../../core/common/ref.js";
import { advance, periodic, type PeriodicTimer } from "../../../../../../core/common/timer.js";
import * as effects from "../../../../../../core/effect/index.js";
import { TICKS_PER_SECOND } from "../../../../../../core/tick.js";
import { hasOffense, resolveAttack } from "../../../../../../core/unit/capability/offense/index.js";
import {
    canReceiveHp,
    type Vitality,
} from "../../../../../../core/unit/capability/vitality/index.js";
import type { Unit } from "../../../../../../core/unit/index.js";
import type { Ripresa } from "../unit.js";
import type { Parameters } from "../parameters.js";

type Target = Unit & Vitality;

type Skill = Extract<Parameters["skill"], { type: "S2" }>;

interface Dot {
    readonly timer: PeriodicTimer;
    readonly cachedAttack: number | null;
    readonly scale: number;
}

const definition: effects.Definition<Dot, Target> = {
    id: "ripresa/s2-dot",
    group: {
        id: "ripresa/s2-dot",
        type: "EXTEND",
        partition: (battle, source) =>
            source === null ? null : (cardForUnit(battle, source) ?? source),
    },
    initialize: () => ({
        timer: periodic(TICKS_PER_SECOND),
        cachedAttack: null,
        scale: 0,
    }),
    onTick(battle, self) {
        const { timer, triggered } = advance(self.state.timer, 1);
        battle = effects.setState(battle, effects.ref(self), { ...self.state, timer });
        const { cachedAttack, scale } = self.state;
        if (!triggered || cachedAttack === null || !canReceiveHp(battle, self.ref.host)) {
            return battle;
        }

        const request = damage.createRequest({
            attackHit: null,
            source: null,
            killer: self.source,
            target: self.ref.host,
            applyWay: "RANGED",
            attackType: "BUFF",
            parameters: {
                type: "ARTS",
                attack: { power: cachedAttack, multiplier: scale },
            },
        });

        return damage.deal(battle, request).state;
    },
};

export function apply(
    battle: BattleState,
    source: Ref<Ripresa>,
    target: Ref<Target>,
    skill: Skill,
): BattleState {
    const installed = effects.install(battle, target, definition, {
        source,
        scopes: [],
        resistable: false,
        durable: false,
        expiration: { type: "DEADLINE", tick: battle.tick + skill.dotTicks },
        enabled: true,
    });
    battle = installed.state;

    if (installed.value === null) {
        return battle;
    }

    const dot = effects.get(battle, installed.value, definition);
    if (dot === undefined) {
        return battle;
    }

    // EXTEND retains the original source and pulse phase; refreshing its snapshot is a separate operation.
    const retained = dot.source?.get(battle);
    const power =
        retained !== undefined && hasOffense(retained)
            ? resolveAttack(battle, retained)
            : dot.state.cachedAttack;

    return effects.setState(battle, effects.ref(dot), {
        ...dot.state,
        cachedAttack: power,
        scale: skill.dotScale,
    });
}
