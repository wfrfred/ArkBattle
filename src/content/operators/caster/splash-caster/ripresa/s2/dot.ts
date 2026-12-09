import type { State as BattleState } from "../../../../../../core/battle/index.js";
import { cardForUnit } from "../../../../../../core/battle/deployment/index.js";
import * as damage from "../../../../../../core/battle/resource/hp/damage/index.js";
import type { Ref } from "../../../../../../core/common/ref.js";
import * as effects from "../../../../../../core/effect/index.js";
import { TICKS_PER_SECOND, nextPeriodicTick } from "../../../../../../core/tick.js";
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
    readonly nextPulse: number;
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
    initialize: (battle) => ({
        nextPulse: battle.tick + TICKS_PER_SECOND,
        cachedAttack: null,
        scale: 0,
    }),
    onTick(battle, self) {
        const { nextPulse, cachedAttack, scale } = self.state;
        if (
            battle.tick < nextPulse ||
            cachedAttack === null ||
            !canReceiveHp(battle, self.ref.host)
        ) {
            return battle;
        }

        battle = effects.setState(battle, effects.ref(self), {
            ...self.state,
            nextPulse: nextPeriodicTick(nextPulse, battle.tick, TICKS_PER_SECOND),
        });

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

        return damage.applyDamage(request, damage.calculateDamage(battle, request, null), null)
            .state;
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
