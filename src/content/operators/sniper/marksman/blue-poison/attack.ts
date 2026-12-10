import type { AttackHit } from "../../../../../core/battle/resource/damage.js";
import type { State as BattleState } from "../../../../../core/battle/index.js";
import * as damage from "../../../../../core/battle/resource/hp/damage/index.js";
import type { Ref } from "../../../../../core/common/ref.js";
import { secondsToTicks } from "../../../../../core/tick.js";
import { resolveAttack } from "../../../../../core/unit/capability/offense/index.js";
import { canReceiveHp, type Vitality } from "../../../../../core/unit/capability/vitality/index.js";
import type { Unit } from "../../../../../core/unit/index.js";
import {
    roundHit,
    faceTarget,
    type AttackRound,
    type PreparedAttackDefinition,
    type ScaledAttackTiming,
    type SingleScaledAttackTiming,
} from "../../../../common/actions/attack.js";
import * as singleTarget from "../../../../common/projectiles/single-target.js";
import { targets } from "../targeting.js";
import type { Parameters } from "./parameters.js";
import { createTalent } from "./talent.js";
import type { BluePoison } from "./unit.js";

export const normalTiming: SingleScaledAttackTiming = {
    type: "SCALED",
    beginTicks: 0,
    durationTicks: 30,
    minScale: 0.1,
    maxScale: 1,
    triggers: [{ type: "RELEASE", offsetTicks: 15 }],
};

export const slot = {
    id: "normal-attack",
    normalAttack: true,
    applyWay: "RANGED",
    period: { type: "ATTACK_SPEED" },
    initialize: (battle: BattleState) => ({ state: battle, value: {} }),
} as const;

export function createLaunch(talent: Parameters["talent"], scale: number) {
    const attach = createTalent(talent, scale);
    const launch = singleTarget.create<
        BluePoison,
        { readonly power: number; readonly attackHit: AttackHit }
    >(
        { id: "projectile_bluep", speedPerSecond: 10, lifetimeTicks: secondsToTicks(5) },
        (battle, host, target, snapshot) => {
            battle = attach?.(battle, host, target) ?? battle;

            if (!canReceiveHp(battle, target)) {
                return battle;
            }

            const attacker = host.get(battle);
            const request = damage.createRequest({
                attackHit: snapshot.attackHit,
                source: attacker === undefined ? null : host,
                target,
                applyWay: "RANGED",
                parameters: {
                    type: "PHYSICAL",
                    attack: {
                        power:
                            attacker === undefined
                                ? snapshot.power
                                : resolveAttack(battle, attacker),
                        multiplier: scale,
                    },
                },
            });

            return damage.applyDamage(request, damage.calculateDamage(battle, request, null), null)
                .state;
        },
    );

    return (
        battle: BattleState,
        host: Ref<BluePoison>,
        receivers: readonly Ref<Unit & Vitality>[],
        attackHit: AttackHit,
    ) => {
        const power = resolveAttack(battle, host.get(battle)!);

        for (const target of receivers) {
            battle = launch(battle, host, target, { power, attackHit });
        }

        return battle;
    };
}

export type Launch = ReturnType<typeof createLaunch>;

export function volley(
    launch: Launch,
    count: number,
    timing: ScaledAttackTiming,
    receivers: (
        locked: AttackRound<object>["targets"],
        segmentIndex: number,
    ) => readonly Ref<Unit & Vitality>[],
) {
    return {
        prepare: (battle, host) => ({
            state: battle,
            value: {
                hitType: "PHYSICAL",
                targets: targets(battle, host.get(battle)!, count),
                timing,
                data: {},
            },
        }),
        onStart: faceTarget,
        output: (battle, host, self, _action, segmentIndex) =>
            launch(
                battle,
                host,
                receivers(self.state.round.targets, segmentIndex),
                roundHit(self.state.round),
            ),
    } satisfies Pick<
        PreparedAttackDefinition<object, object, BluePoison>,
        "prepare" | "onStart" | "output"
    >;
}

export function normal(launch: Launch) {
    return volley(launch, 1, normalTiming, (locked) => locked);
}
