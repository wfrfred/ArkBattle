import type { State as BattleState } from "../../../core/battle/index.js";
import * as healing from "../../../core/battle/resource/hp/healing/index.js";
import type { Ref } from "../../../core/common/ref.js";
import type { ActionCapability } from "../../../core/unit/capability/action/index.js";
import type { Sided } from "../../../core/unit/capability/classification/index.js";
import { resolveAttack, type Offense } from "../../../core/unit/capability/offense/index.js";
import type { Vitality } from "../../../core/unit/capability/vitality/index.js";
import type { Unit } from "../../../core/unit/index.js";
import {
    create as attack,
    faceTarget,
    type AttackDefinition,
    type SingleAttackTiming,
} from "../../common/actions/attack.js";
import * as singleTarget from "../../common/projectiles/single-target.js";

export interface HealSnapshot {
    readonly power: number;
}

export interface TrackingHealParameters<H extends Unit & Sided & Offense> {
    readonly timing: SingleAttackTiming;
    readonly projectile: singleTarget.Parameters;
    readonly multiplier: number;
    readonly select: AttackDefinition<H>["select"];
}

export function healOnHit(
    battle: BattleState,
    host: Ref<Unit & Offense>,
    target: Ref<Unit & Vitality>,
    snapshot: HealSnapshot,
    multiplier: number,
) {
    const source = host.get(battle);

    return healing.heal(battle, {
        source: source === undefined ? null : host,
        target,
        parameters: {
            power: source === undefined ? snapshot.power : resolveAttack(battle, source),
            multiplier,
        },
    });
}

export function createTrackingHeal<H extends Unit & Sided & Offense>({
    timing,
    projectile,
    multiplier,
    select,
}: TrackingHealParameters<H>) {
    const launch = singleTarget.create<Unit & ActionCapability & H, HealSnapshot>(
        projectile,
        (battle, host, target, snapshot) =>
            healOnHit(battle, host, target, snapshot, multiplier).state,
    );

    return createHealAction<H>(timing, select, launch);
}

export function createHealAction<H extends Unit & Sided & Offense>(
    timing: SingleAttackTiming,
    select: AttackDefinition<H>["select"],
    launch: ReturnType<typeof singleTarget.create<Unit & ActionCapability & H, HealSnapshot>>,
) {
    return attack<H>({
        id: "normal-heal",
        normalAttack: true,
        applyWay: "NONE",
        hitType: null,
        period: { type: "ATTACK_SPEED" },
        timing,
        select,
        onStart: faceTarget,
        output: (battle, host, execution) =>
            launch(battle, host, execution.state.round.targets[0], {
                power: resolveAttack(battle, host.get(battle)!),
            }),
    });
}
