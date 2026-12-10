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

export type Healed = (battle: BattleState, target: Ref<Unit & Vitality>) => BattleState;

export interface TrackingHealParameters<H extends Unit & Sided & Offense> {
    readonly timing: SingleAttackTiming;
    readonly projectile: singleTarget.Parameters;
    readonly multiplier: number;
    readonly select: AttackDefinition<H>["select"];
    readonly onHealed?: Healed;
}

export function createTrackingHeal<H extends Unit & Sided & Offense>({
    timing,
    projectile,
    multiplier,
    select,
    onHealed,
}: TrackingHealParameters<H>) {
    const launch = singleTarget.create<Unit & ActionCapability & H, { readonly power: number }>(
        projectile,
        (battle, host, target, snapshot) => {
            const source = host.get(battle);
            const request = {
                source: source === undefined ? null : host,
                target,
                parameters: {
                    power: source === undefined ? snapshot.power : resolveAttack(battle, source),
                    multiplier,
                },
            };
            const result = healing.applyHealing(
                request,
                healing.calculateHealing(battle, request, null),
                null,
            );

            return result.value.type === "APPLIED" && onHealed !== undefined
                ? onHealed(result.state, target)
                : result.state;
        },
    );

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
