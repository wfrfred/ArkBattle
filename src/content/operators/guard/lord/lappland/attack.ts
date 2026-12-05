import type { State as BattleState } from "../../../../../core/battle/index.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import { ATTACK_BEHAVIOR } from "../../../../../core/effects/abnormal/index.js";
import { resolveAttack } from "../../../../../core/unit/capability/offense/index.js";
import {
    hasVitality,
    isAlive,
    type Vitality,
} from "../../../../../core/unit/capability/vitality/index.js";
import type { Unit } from "../../../../../core/unit/index.js";
import { createPrepared, faceTarget } from "../../../../common/actions/attack.js";
import type { SingleAttackSpeedTiming } from "../../../../common/actions/timing.js";
import { createBolt } from "../../../../common/projectiles/bolt.js";
import { impact, selectTargets, type Hit } from "../action.js";
import type { Talent } from "./talent.js";
import type { Lappland } from "./unit.js";

interface AttackMode {
    readonly id: string;
    readonly count: number;
    readonly damageType: Hit["type"];
    readonly ranged: {
        readonly timing: SingleAttackSpeedTiming;
        readonly scale: number;
        readonly projectileId: string;
        readonly speed: number;
    };
}

type Swing = Pick<Hit, "way">;

const meleeTiming: SingleAttackSpeedTiming = {
    type: "ATTACK_SPEED",
    beginTicks: 0,
    durationTicks: 35,
    triggers: [{ type: "RELEASE", offsetTicks: 14 }],
    minScale: 0.1,
    maxScale: 1,
};

export function createNormal(rangedScale: number, talent: Talent) {
    return createAttack(
        {
            id: "normal-attack",
            count: 1,
            damageType: "PHYSICAL",
            ranged: {
                timing: {
                    type: "ATTACK_SPEED",
                    beginTicks: 0,
                    durationTicks: 40,
                    triggers: [{ type: "RELEASE", offsetTicks: 18 }],
                    minScale: 0.1,
                    maxScale: 1,
                },
                scale: rangedScale,
                projectileId: "projectile_whitew_atk",
                speed: 10,
            },
        },
        talent,
    );
}

export function createAttack(mode: AttackMode, talent: Talent) {
    function hitTarget(
        battle: BattleState,
        host: Ref<Lappland>,
        target: Ref<Unit & Vitality>,
        hit: Hit,
    ) {
        battle = talent(battle, host, target);
        const receiver = target.get(battle);

        return receiver?.lifecycle === "ACTIVE" && isAlive(receiver)
            ? impact(battle, host, target, hit)
            : battle;
    }

    const launch = createBolt(mode.ranged.projectileId, mode.ranged.speed, hitTarget);

    return createPrepared<object, Swing, Lappland>({
        id: mode.id,
        tags: [ATTACK_BEHAVIOR],
        period: { type: "ATTACK_SPEED" },
        applyWay: "ALL",
        initialize: (battle) => ({ state: battle, value: {} }),
        prepare(battle, host) {
            const source = host.get(battle)!;
            const targets = selectTargets(battle, source, mode.count);
            const blocked = source.blocker.relations.some(
                (relation) => relation.blocked === targets[0],
            );

            return {
                state: battle,
                value: {
                    targets,
                    timing: blocked ? meleeTiming : mode.ranged.timing,
                    data: { way: blocked ? "MELEE" : "RANGED" },
                },
            };
        },
        onStart: faceTarget,
        output(battle, host, execution) {
            const { way } = execution.state.data;
            const scale = way === "MELEE" ? 1 : mode.ranged.scale;

            for (const target of execution.state.targets) {
                const source = host.get(battle);
                const receiver = target.get(battle);
                if (
                    source?.lifecycle !== "ACTIVE" ||
                    ref(execution).get(battle)?.lifecycle !== "ACTIVE"
                ) {
                    break;
                }
                if (receiver?.lifecycle !== "ACTIVE" || !hasVitality(receiver)) {
                    continue;
                }

                const hit: Hit = {
                    way,
                    type: mode.damageType,
                    power: resolveAttack(battle, source),
                    scale,
                };

                battle =
                    way === "MELEE"
                        ? hitTarget(battle, host, ref(receiver), hit)
                        : launch(battle, host, ref(receiver), hit);
            }

            return battle;
        },
    });
}
