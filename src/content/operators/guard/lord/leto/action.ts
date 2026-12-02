import type { State as BattleState } from "../../../../../core/battle/index.js";
import { topK } from "../../../../../core/common/collection/order.js";
import type { Ref } from "../../../../../core/common/ref.js";
import { ATTACK_BEHAVIOR } from "../../../../../core/effects/control.js";
import { fromTiles } from "../../../../../core/geometry/range.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import { resolveAttack } from "../../../../../core/unit/capability/offense/index.js";
import { hasVitality, type Vitality } from "../../../../../core/unit/capability/vitality/index.js";
import { ref, type Unit } from "../../../../../core/unit/index.js";
import { createWithState, faceTarget } from "../../../../common/actions/attack.js";
import { sample, type AttackSpeedTiming } from "../../../../common/actions/timing.js";
import { normalDamage } from "../../../../common/output.js";
import { createBolt } from "../../../../common/projectiles/bolt.js";
import { hatred, rangeDamageCandidates } from "../../../../common/targeting.js";
import { blockedMeleeCandidates } from "../../../targeting.js";
import type { Parameters } from "./parameters.js";
import type { Leto } from "./unit.js";

const ranged: AttackSpeedTiming = {
    type: "ATTACK_SPEED",
    beginTicks: 0,
    durationTicks: 39,
    releaseTicks: 10,
    minScale: 0.1,
    maxScale: null,
};
const meleeOrSkill: AttackSpeedTiming = { ...ranged, releaseTicks: 14 };

interface Swing {
    readonly way: "MELEE" | "RANGED";
    readonly skillActive: boolean;
}

interface Hit {
    readonly power: number;
    readonly scale: number;
    readonly way: "MELEE" | "RANGED";
}

function select(battle: BattleState, unit: Leto, count: number) {
    const blocked = blockedMeleeCandidates(battle, unit).take(count).toArray();
    const direction = unit.occupancy.direction;
    const candidates = rangeDamageCandidates(battle, unit, {
        origin: unit.position,
        range: direction === null ? [] : fromTiles(unit.range.tiles, direction),
        layers: ["GROUND", "AIR"],
        categories: ["DEFAULT"],
    });
    const selected = new Set<Ref<Unit>>(blocked.map(ref));

    return [
        ...blocked.map(ref),
        ...topK(
            candidates.filter((candidate) => !selected.has(ref(candidate))),
            count - blocked.length,
            hatred(battle),
        ).map(ref),
    ];
}

function impact(battle: BattleState, host: Ref<Leto>, target: Ref<Unit & Vitality>, hit: Hit) {
    const source = host.get(battle);
    if (hit.way === "MELEE" && source?.lifecycle !== "ACTIVE") {
        return battle;
    }

    const current = source === undefined ? null : host;

    return normalDamage(battle, {
        source: current,
        killer: current,
        target,
        type: "PHYSICAL",
        applyWay: hit.way,
        power: source === undefined ? hit.power : resolveAttack(battle, source),
        multiplier: hit.scale,
    }).state;
}

export function createAttack(parameters: Parameters) {
    const { skill, rangedScale } = parameters;
    const bolt = createBolt("projectile_chr_leto", 10, impact);
    const skillBolt = createBolt("projectile_chr_leto_s2", 10, impact);

    return createWithState<object, Swing, Leto>({
        id: "normal-attack",
        tags: [ATTACK_BEHAVIOR],
        period: { type: "ATTACK_SPEED" },
        applyWay: "ALL",
        timing: ranged,
        initialize: (battle) => ({ state: battle, value: {} }),
        prepare: (battle) => ({ state: battle, value: { way: "RANGED", skillActive: false } }),
        select(battle, host) {
            const unit = host.get(battle);

            return {
                state: battle,
                value:
                    unit === undefined
                        ? []
                        : select(
                              battle,
                              unit,
                              skill.type === "S2" && unit.skill.activation !== null
                                  ? skill.count
                                  : 1,
                          ),
            };
        },
        onStart(battle, host, self) {
            const source = host.get(battle);
            if (source === undefined) {
                return battle;
            }

            const skillActive = skill.type === "S2" && source.skill.activation !== null;
            const isMelee = source.blocker.relations.some(
                (relation) => relation.blocked === self.state.targets[0],
            );
            battle = actions.setExecutionState(battle, ref(self), {
                ...self.state,
                timing: sample(
                    skillActive || isMelee ? meleeOrSkill : ranged,
                    actions.resolveAttackPeriod(source),
                    self.startedAtTick,
                ),
                data: { way: isMelee ? "MELEE" : "RANGED", skillActive },
            });

            return faceTarget(battle, host, self);
        },
        output(battle, host, self) {
            const { way, skillActive } = self.state.data;

            for (const target of self.state.targets) {
                const source = host.get(battle);
                const receiver = target.get(battle);
                if (
                    source?.lifecycle !== "ACTIVE" ||
                    ref(self).get(battle)?.lifecycle !== "ACTIVE"
                ) {
                    break;
                }
                if (receiver?.lifecycle !== "ACTIVE" || !hasVitality(receiver)) {
                    continue;
                }

                const hit = {
                    power: resolveAttack(battle, source),
                    way,
                    scale: way === "MELEE" || skillActive ? 1 : rangedScale,
                };
                battle =
                    way === "MELEE"
                        ? impact(battle, host, ref(receiver), hit)
                        : (skillActive ? skillBolt : bolt)(battle, host, ref(receiver), hit);
            }

            return battle;
        },
    });
}
