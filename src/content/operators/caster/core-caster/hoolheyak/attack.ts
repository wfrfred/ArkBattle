import type { State } from "../../../../../core/battle/index.js";
import * as damage from "../../../../../core/battle/resource/hp/damage/index.js";
import type { Ref } from "../../../../../core/common/ref.js";
import * as effects from "../../../../../core/effect/index.js";
import {
    applyLevitate,
    hasImmunity,
    levitateImmunity,
    silence,
} from "../../../../../core/effects/abnormal/index.js";
import { resolveAttack } from "../../../../../core/unit/capability/offense/index.js";
import type { Vitality } from "../../../../../core/unit/capability/vitality/index.js";
import type { Unit } from "../../../../../core/unit/index.js";
import {
    createPrepared,
    faceTarget,
    roundHit,
    type PreparedAttackDefinition,
    type ScaledAttackTiming,
} from "../../../../common/actions/attack.js";
import * as singleTarget from "../../../../common/projectiles/single-target.js";
import { selectTarget } from "../attack.js";
import { airborne } from "./talent.js";
import type { Hoolheyak } from "./unit.js";

export interface Snapshot {
    readonly power: number;
    readonly hit: damage.AttackHit;
}

export function impact(
    battle: State,
    host: Ref<Hoolheyak>,
    target: Ref<Unit & Vitality>,
    snapshot: Snapshot,
    scale: number,
    levitateTicks: number,
    silenceTicks: number,
) {
    if (levitateTicks > 0 && !hasImmunity(battle, target, levitateImmunity)) {
        battle = applyLevitate(battle, target, host, levitateTicks);
    }

    const victim = target.get(battle);
    if (silenceTicks > 0 && victim?.lifecycle === "ACTIVE" && airborne(victim)) {
        battle = effects.install(battle, target, silence, {
            source: host,
            scopes: [],
            enabled: true,
            resistable: false,
            durable: false,
            expiration: effects.duration(silenceTicks),
        }).state;
    }

    const source = host.get(battle);

    return damage.deal(
        battle,
        damage.createRequest({
            source: source === undefined ? null : host,
            killer: host,
            target,
            applyWay: "RANGED",
            attackHit: snapshot.hit,
            parameters: {
                type: "ARTS",
                attack: {
                    power: source === undefined ? snapshot.power : resolveAttack(battle, source),
                    multiplier: scale,
                },
            },
        }),
    ).state;
}

export const timing: ScaledAttackTiming = {
    type: "SCALED",
    beginTicks: 0,
    durationTicks: 48,
    triggers: [{ type: "RELEASE", offsetTicks: 12 }],
    minScale: 0.1,
    maxScale: 1.2,
};

export function normalDefinition(
    silenceTicks: number,
): PreparedAttackDefinition<object, object, Hoolheyak> {
    const launch = singleTarget.create<Hoolheyak, Snapshot>(
        { id: "projectile_chr_heyak", speedPerSecond: 12, lifetimeTicks: 300 },
        (battle, host, target, snapshot) =>
            impact(battle, host, target, snapshot, 1, 0, silenceTicks),
    );

    return {
        id: "normal-attack",
        normalAttack: true,
        period: { type: "ATTACK_SPEED" },
        applyWay: "RANGED",
        initialize: (state) => ({ state, value: {} }),
        onStart: faceTarget,
        prepare(state, host) {
            return {
                state,
                value: {
                    hitType: "ARTS",
                    timing,
                    targets: selectTarget(state, host.get(state)!),
                    data: {},
                },
            };
        },
        output(battle, host, self) {
            const { round } = self.state;
            const target = round.targets[0];

            return launch(battle, host, target, {
                hit: roundHit(round),
                power: resolveAttack(battle, host.get(battle)!),
            });
        },
    };
}

export function createNormal(silenceTicks: number) {
    return createPrepared(normalDefinition(silenceTicks));
}
