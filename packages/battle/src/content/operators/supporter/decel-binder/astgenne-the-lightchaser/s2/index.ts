import type { State } from "../../../../../../core/battle/index.js";
import * as targeting from "../../../../../../core/battle/targeting/index.js";
import { chain, topK } from "../../../../../../core/common/collection/order.js";
import { ref } from "../../../../../../core/common/ref.js";
import { secondsToTicks } from "../../../../../../core/tick.js";
import * as actions from "../../../../../../core/unit/capability/action/index.js";
import { resolveAttack } from "../../../../../../core/unit/capability/offense/index.js";
import { hasRoute, remainingDistance } from "../../../../../../core/unit/capability/route/index.js";
import * as skills from "../../../../../../core/unit/capability/skill/index.js";
import { canReceiveHp } from "../../../../../../core/unit/capability/vitality/index.js";
import type { Unit } from "../../../../../../core/unit/index.js";
import {
    faceTarget,
    roundHit,
    type ScaledAttackTiming,
} from "../../../../../common/actions/attack.js";
import * as replacement from "../../../../../common/actions/replacement.js";
import * as projectileEvents from "../../../../../common/projectiles/event.js";
import * as tracking from "../../../../../common/projectiles/tracking.js";
import { hatred } from "../../../../../common/targeting.js";
import { selectTargets, volley } from "../../action.js";
import { enemies, inModeRange, strike, timing, type Snapshot, type Target } from "../action.js";
import type { Parameters } from "../parameters.js";
import type { Astgenne } from "../unit.js";
import { harpoon } from "./harpoon.js";

type Skill = Extract<Parameters["skill"], { type: "S2" }>;

function primaries(battle: State, owner: Astgenne, count: number) {
    const distance = (unit: Unit) =>
        hasRoute(unit) ? (remainingDistance(battle, unit) ?? -1) : -1;

    return topK(
        inModeRange(battle, owner),
        count,
        chain((a: Unit, b: Unit) => distance(b) - distance(a), hatred(battle)),
    ).map(ref);
}

function projectile(skill: Skill) {
    const link = harpoon(skill);

    return tracking.standard<Astgenne, Target, Snapshot>(
        { id: "projectile_chr_halo2_s2", speedPerSecond: 10, lifetimeTicks: secondsToTicks(10) },
        (battle, self, reason) => {
            if (reason === "ELIMINATED") {
                return battle;
            }

            const { source, target, snapshot } = self.state;
            if (canReceiveHp(battle, target)) {
                battle = projectileEvents.impact(battle, self, target);
            } else if (reason === "ARRIVED") {
                battle = projectileEvents.impact(battle, self, null);
            }

            const point = self.position;
            const owner = source.get(battle);
            if (owner?.lifecycle === "ACTIVE" && reason === "ARRIVED") {
                // LinkOther's collider is smaller than ability_range_radius on the skill.
                const nearby = enemies(battle, owner)
                    .filter((unit) => ref(unit) !== target)
                    .filter(
                        targeting.inRange(point, [{ type: "CIRCLE", offset: [0, 0], radius: 1 }]),
                    );
                const targets = topK(
                    nearby,
                    skill.links,
                    chain(targeting.distance(point), hatred(battle)),
                ).map(ref);
                const child = {
                    attack: resolveAttack(battle, owner),
                    attackHit: snapshot.attackHit,
                };

                for (const other of targets) {
                    battle = link(battle, source, other, point, child);
                }
            }

            return strike(battle, source, target, snapshot, skill.slowTicks, skill.scale, "RANGED");
        },
    );
}

export function createS2(skill: Skill, normalTiming: ScaledAttackTiming, slowTicks: number) {
    const launch = projectile(skill);
    const normal = volley("projectile_chr_halo2", slowTicks, 1);
    const enhancedTiming = timing(57, 19);

    return replacement.create<object, object, Astgenne>({
        id: "normal-attack",
        normalAttack: true,
        period: { type: "ATTACK_SPEED" },
        applyWay: "RANGED",
        initialize: (battle) => ({ state: battle, value: {} }),
        skill,
        normal: {
            prepare: (battle, host) => ({
                state: battle,
                value: {
                    targets: selectTargets(battle, host.get(battle)!, 1),
                    hitType: "ARTS",
                    timing: normalTiming,
                    data: {},
                },
            }),
            onStart: faceTarget,
            output: normal.output,
        },
        enhanced: {
            hasTarget: (battle, owner) => primaries(battle, owner, skill.maxTargets).length > 0,
            prepare: (battle, host) => ({
                state: battle,
                value: {
                    targets: primaries(battle, host.get(battle)!, skill.maxTargets),
                    hitType: "ARTS",
                    timing: enhancedTiming,
                    data: {},
                },
            }),
            onStart: faceTarget,
            onRelease(battle, host, self, action) {
                if (self.state.round.targets.some((target) => canReceiveHp(battle, target))) {
                    return battle;
                }

                const active = self.state.round.data.activation?.get(battle);
                const refund = active?.lifecycle === "ACTIVE" ? active.cost : 0;
                battle = actions.clearCooldown(battle, action);
                battle = actions.cancel(battle, ref(self), "NO_TARGET");

                return refund > 0 && host.get(battle)?.lifecycle === "ACTIVE"
                    ? skills.modify(battle, host, refund, true).state
                    : battle;
            },
            output(battle, host, self) {
                const attackHit = roundHit(self.state.round);

                for (const target of self.state.round.targets) {
                    const owner = host.get(battle);
                    if (
                        owner?.lifecycle !== "ACTIVE" ||
                        ref(self).get(battle)?.lifecycle !== "ACTIVE"
                    ) {
                        break;
                    }

                    battle = launch(battle, host, target, {
                        attack: resolveAttack(battle, owner),
                        attackHit,
                    }).state;
                }

                return battle;
            },
        },
    });
}
