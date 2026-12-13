import type { State } from "../../../../../core/battle/index.js";
import * as damage from "../../../../../core/battle/resource/hp/damage/index.js";
import type { Ref } from "../../../../../core/common/ref.js";
import { secondsToTicks } from "../../../../../core/tick.js";
import { resolveAttack } from "../../../../../core/unit/capability/offense/index.js";
import type { Vitality } from "../../../../../core/unit/capability/vitality/index.js";
import type { Unit } from "../../../../../core/unit/index.js";
import { createAttack } from "../attack.js";
import { dealWithInjury, isInBurst } from "../trait.js";
import type { Mantra } from "./unit.js";

export const timing = {
    type: "SCALED",
    beginTicks: 0,
    durationTicks: 48,
    triggers: [{ type: "RELEASE", offsetTicks: 13 }],
    minScale: 0.1,
    maxScale: 1,
} as const;

export const projectile = {
    id: "projectile_chr_mantra",
    speedPerSecond: 15,
    lifetimeTicks: secondsToTicks(10),
};

export function createNormal() {
    return createAttack<Mantra>({ id: "normal-attack", maxTargets: 1, timing, projectile });
}

export type Target = Unit & Vitality;

export interface Shot {
    readonly power: number;
    readonly attackHit: damage.AttackHit | null;
}

export function request(
    battle: State,
    host: Ref<Mantra>,
    target: Ref<Target>,
    shot: Shot,
    type: "ARTS" | "ELEMENTAL",
    multiplier: number,
) {
    const source = host.get(battle);

    return damage.createRequest({
        source: source === undefined ? null : host,
        target,
        attackHit: shot.attackHit,
        applyWay: "RANGED",
        parameters: {
            type,
            attack: {
                power: source === undefined ? shot.power : resolveAttack(battle, source),
                multiplier,
            },
        },
    });
}

export function neuralHit(
    battle: State,
    host: Ref<Mantra>,
    target: Ref<Target>,
    shot: Shot,
    scale: number,
    skill: { readonly epRatio: number; readonly elementScale: number },
) {
    const arts = request(battle, host, target, shot, "ARTS", scale);
    battle = dealWithInjury(battle, arts, "NEURAL", skill.epRatio).state;
    const victim = target.get(battle);
    if (victim?.lifecycle !== "ACTIVE" || !isInBurst(victim, "NEURAL")) {
        return battle;
    }

    return damage.deal(battle, request(battle, host, target, shot, "ELEMENTAL", skill.elementScale))
        .state;
}
