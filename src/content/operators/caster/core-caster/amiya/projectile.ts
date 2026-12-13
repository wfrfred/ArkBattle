import type { State } from "../../../../../core/battle/index.js";
import * as damage from "../../../../../core/battle/resource/hp/damage/index.js";
import type { Ref } from "../../../../../core/common/ref.js";
import { TICKS_PER_SECOND } from "../../../../../core/tick.js";
import { resolveAttack } from "../../../../../core/unit/capability/offense/index.js";
import { canReceiveHp, type Vitality } from "../../../../../core/unit/capability/vitality/index.js";
import type { Unit } from "../../../../../core/unit/index.js";
import * as singleTarget from "../../../../common/projectiles/single-target.js";
import type { Amiya } from "./unit.js";

type Target = Ref<Unit & Vitality>;

interface Snapshot {
    readonly attack: number;
    readonly hit: damage.AttackHit;
}

function impact(
    battle: State,
    host: Ref<Amiya>,
    target: Target,
    snapshot: Snapshot,
    type: "ARTS" | "TRUE",
    multiplier: number,
) {
    const source = host.get(battle);
    const power = source === undefined ? snapshot.attack : resolveAttack(battle, source);

    return damage.deal(
        battle,
        damage.createRequest({
            source: source === undefined ? null : host,
            killer: host,
            target,
            applyWay: "RANGED",
            attackHit: snapshot.hit,
            parameters: { type, attack: { power, multiplier } },
        }),
    ).state;
}

export function artsProjectile(id: string, scale: number) {
    const launch = singleTarget.create<Amiya, Snapshot>(
        { id, warmupTicks: 0.15 * TICKS_PER_SECOND, flightTicks: 0.15 * TICKS_PER_SECOND },
        (battle, host, target, snapshot) => impact(battle, host, target, snapshot, "ARTS", scale),
    );

    return (battle: State, host: Ref<Amiya>, target: Target, hit: damage.AttackHit) => {
        const source = host.get(battle);

        return source?.lifecycle === "ACTIVE" && canReceiveHp(battle, target)
            ? launch(battle, host, target, { attack: resolveAttack(battle, source), hit })
            : battle;
    };
}

const launchChimera = singleTarget.create<Amiya, Snapshot>(
    { id: "projectile_amiya_s3", speedPerSecond: 10, lifetimeTicks: 300 },
    (battle, host, target, snapshot) => impact(battle, host, target, snapshot, "TRUE", 1),
);

export function chimeraProjectile(
    battle: State,
    host: Ref<Amiya>,
    target: Target,
    hit: damage.AttackHit,
) {
    const source = host.get(battle)!;

    return launchChimera(battle, host, target, { attack: resolveAttack(battle, source), hit });
}
