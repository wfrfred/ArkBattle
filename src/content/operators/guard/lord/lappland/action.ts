import type { Result, State as BattleState } from "../../../../../core/battle/index.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import { install } from "../../../../../core/effect/index.js";
import { ATTACK_BEHAVIOR, silence } from "../../../../../core/effects/abnormal/index.js";
import { fragile } from "../../../../../core/effects/protection/damage.js";
import type { Execution } from "../../../../../core/unit/capability/action/index.js";
import { resolveAttack } from "../../../../../core/unit/capability/offense/index.js";
import {
    hasVitality,
    isAlive,
    type Vitality,
} from "../../../../../core/unit/capability/vitality/index.js";
import type { Unit } from "../../../../../core/unit/index.js";
import {
    createPrepared,
    faceTarget,
    type Prepared,
    type State,
} from "../../../../common/actions/attack.js";
import type { AttackSpeedTiming } from "../../../../common/actions/timing.js";
import { createBolt } from "../../../../common/projectiles/bolt.js";
import { impact, selectTargets, type Hit } from "../action.js";
import type { Parameters } from "./parameters.js";
import type { Lappland } from "./unit.js";

type Swing = Omit<Hit, "power">;

const ranged: AttackSpeedTiming = {
    type: "ATTACK_SPEED",
    beginTicks: 0,
    durationTicks: 40,
    triggers: [{ type: "RELEASE", offsetTicks: 18 }],
    minScale: 0.1,
    maxScale: 1,
};
const melee: AttackSpeedTiming = {
    ...ranged,
    durationTicks: 35,
    triggers: [{ type: "RELEASE", offsetTicks: 14 }],
};
const skillRanged: AttackSpeedTiming = {
    ...ranged,
    triggers: [{ type: "RELEASE", offsetTicks: 17 }],
};

export function createAttack(parameters: Parameters) {
    const { skill, rangedScale, silenceTicks, fragile: weakness } = parameters;
    const active =
        skill.type === "S2" ? (unit: Lappland) => unit.skill.activation !== null : () => false;
    const effects = [
        ...(silenceTicks === 0 ? [] : [{ definition: silence, ticks: silenceTicks }]),
        ...(weakness === null
            ? []
            : [{ definition: fragile(weakness.ratio), ticks: weakness.durationTicks }]),
    ];

    function hitTarget(
        battle: BattleState,
        host: Ref<Lappland>,
        target: Ref<Unit & Vitality>,
        hit: Hit,
    ) {
        for (const { definition, ticks } of effects) {
            const receiver = target.get(battle);
            if (receiver?.lifecycle !== "ACTIVE" || !isAlive(receiver)) {
                return battle;
            }

            battle = install(battle, target, definition, {
                source: host.get(battle) === undefined ? null : host,
                scopes: [],
                resistable: false,
                expiration: { type: "DEADLINE", tick: battle.tick + ticks },
                enabled: true,
            }).state;
        }

        return impact(battle, host, target, hit);
    }

    const bolt = createBolt("projectile_whitew_atk", 10, hitTarget);
    const skillBolt = createBolt("projectile_whitew_s2", 6, hitTarget);

    return createPrepared<object, Swing, Lappland>({
        id: "normal-attack",
        tags: [ATTACK_BEHAVIOR],
        period: { type: "ATTACK_SPEED" },
        applyWay: "ALL",
        initialize: (battle) => ({ state: battle, value: {} }),
        prepare(battle, host): Result<Prepared<Swing>> {
            const source = host.get(battle)!;
            const skillActive = active(source);
            const targets = selectTargets(battle, source, skillActive ? 2 : 1);
            const blocked = source.blocker.relations.some(
                (relation) => relation.blocked === targets[0],
            );

            const rangedTiming = skillActive ? skillRanged : ranged;

            return {
                state: battle,
                value: {
                    targets,
                    timing: blocked ? melee : rangedTiming,
                    data: {
                        way: blocked ? "MELEE" : "RANGED",
                        type: skillActive ? "ARTS" : "PHYSICAL",
                        scale: blocked || skillActive ? 1 : rangedScale,
                    },
                },
            };
        },
        onStart: faceTarget,
        output(battle, host, execution: Execution<State<Swing>>) {
            const { way, type } = execution.state.data;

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
                    ...execution.state.data,
                    power: resolveAttack(battle, source),
                };
                battle =
                    way === "MELEE"
                        ? hitTarget(battle, host, ref(receiver), hit)
                        : (type === "ARTS" ? skillBolt : bolt)(battle, host, ref(receiver), hit);
            }

            return battle;
        },
    });
}
