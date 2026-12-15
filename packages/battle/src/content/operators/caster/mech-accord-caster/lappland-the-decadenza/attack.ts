import type { State } from "../../../../../core/battle/index.js";
import * as rng from "../../../../../core/battle/rng.js";
import * as targeting from "../../../../../core/battle/targeting/index.js";
import { get } from "../../../../../core/battlefield/map/map.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import * as effects from "../../../../../core/effect/index.js";
import { createFear } from "../../../../../core/effects/abnormal/index.js";
import type { Action } from "../../../../../core/unit/capability/action/index.js";
import { hasProfession } from "../../../../../core/unit/capability/classification/index.js";
import { hasRoute } from "../../../../../core/unit/capability/route/index.js";
import { living, type Vitality } from "../../../../../core/unit/capability/vitality/index.js";
import { all, type Unit } from "../../../../../core/unit/index.js";
import type { SingleScaledAttackTiming } from "../../../../common/actions/attack.js";
import { hole } from "../../../../terrain/definition.js";
import {
    artsHit,
    createNormal as normalAttack,
    createProjectile,
    createVolley,
    snapshotAttack,
    type Hit,
} from "../attack.js";
import { createLocks, lockedTarget, type LockScope, type RemoteDrones } from "../remote.js";
import type { Parameters } from "./parameters.js";
import { extraSlot, silenceTarget, stacks } from "./talent.js";
import type { Lappland } from "./unit.js";

export type Slots = RemoteDrones<Lappland>;

const fear = createFear(
    (battle, position) => get(battle.battlefield.map, position, hole) !== undefined,
);

export function frighten(
    battle: State,
    host: Ref<Lappland>,
    target: Ref<Unit>,
    ticks: number,
    chance: number,
) {
    const victim = target.get(battle);
    if (!victim || !living(victim) || hasProfession(victim)) {
        return battle;
    }
    if (chance < 1) {
        const roll = rng.chance(battle, chance);
        if (!roll.value) {
            return roll.state;
        }

        battle = roll.state;
    }

    return hasRoute(victim)
        ? effects.install(battle, ref(victim), fear, {
              source: host.get(battle) === undefined ? null : host,
              scopes: [],
              enabled: true,
              durable: false,
              resistable: true,
              expiration: effects.duration(ticks),
          }).state
        : battle;
}

export function eligible(battle: State, unit: Lappland, target: Ref<Unit>) {
    const receiver = lockedTarget(battle, unit, target);

    return receiver && targeting.inLayers(["GROUND", "AIR"])(receiver) ? receiver : undefined;
}

export function candidates(battle: State, unit: Lappland) {
    return all(battle)
        .filter(targeting.damage(unit)(battle))
        .filter(targeting.inCategories(["DEFAULT"]))
        .filter(targeting.inLayers(["GROUND", "AIR"]));
}

export function droneHit(parameters: Parameters): Hit<Lappland> {
    return (battle, host, target, snapshot) => {
        battle = artsHit(battle, host, target, snapshot);

        return silenceTarget(battle, host, target, parameters);
    };
}

export function timing(
    durationTicks: number,
    offsetTicks: number,
    maxScale: number | null,
): SingleScaledAttackTiming {
    return {
        type: "SCALED",
        beginTicks: 0,
        durationTicks,
        triggers: [{ type: "RELEASE", offsetTicks }],
        minScale: 0.1,
        maxScale,
    };
}

const normalTiming = timing(39, 12, null);

export function createNormal(
    parameters: Parameters,
    normalSlots: number,
    bodyId: string,
    activeTiming: SingleScaledAttackTiming,
    active: (battle: State, unit: Lappland) => boolean,
    initialize: () => Slots,
) {
    const fireBody = createProjectile<Lappland>(bodyId, artsHit);
    const volley = createVolley<Lappland, Slots>(
        "projectile_chr_whitw2",
        [
            "projectile_chr_whitw2_funnel_1",
            "projectile_chr_whitw2_funnel_2",
            "projectile_chr_whitw2_funnel_3",
        ],
        artsHit,
        droneHit(parameters),
    );

    return normalAttack<Lappland, Slots>(
        initialize,
        (battle, unit, target, action, attackHit) => {
            const host = ref(unit);

            return active(battle, unit)
                ? fireBody(battle, host, target, snapshotAttack(battle, unit, 1, attackHit))
                : volley(
                      battle,
                      unit,
                      target,
                      action,
                      attackHit,
                      stacks(battle, host, parameters),
                      normalSlots + extraSlot(battle, host, parameters),
                  );
        },
        (battle, host) => (active(battle, host.get(battle)!) ? activeTiming : normalTiming),
    );
}

export function activeSkill(_battle: State, unit: Lappland) {
    return unit.skill.activation?.lifecycle === "ACTIVE";
}

export function independent(
    parameters: Parameters,
    baseSlots: number,
    projectilePrefix: string,
    hit: Hit<Lappland>,
    retain: (battle: State, unit: Lappland, target: Ref<Unit>) => (Unit & Vitality) | undefined,
    select: (battle: State, unit: Lappland) => Iterable<Unit>,
) {
    const ids = Array.from(
        { length: baseSlots + 1 },
        (_, slot) => `${projectilePrefix}${slot + 1}`,
    );
    const { initialize, acquire } = createLocks<Lappland>(
        (battle, host) => stacks(battle, host, parameters),
        ids,
        hit,
        retain,
    );

    function random(battle: State, unit: Lappland) {
        const { state, value } = rng.sample(battle, select(battle, unit), 1);

        return { state, value: value[0] ? ref(value[0]) : null };
    }
    function fill(
        battle: State,
        host: Ref<Lappland>,
        action: Ref<Action<Slots>>,
        scope: LockScope,
    ) {
        const count = baseSlots + extraSlot(battle, host, parameters);

        for (let slot = 0; slot < count; slot++) {
            battle = acquire(battle, host, action, scope, slot, random);
        }

        return battle;
    }

    return { initialize, fill };
}
