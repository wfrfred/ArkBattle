import type { State as BattleState } from "../../../../../core/battle/index.js";
import * as damage from "../../../../../core/battle/resource/hp/damage/index.js";
import { inRange } from "../../../../../core/battle/targeting/index.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import * as effects from "../../../../../core/effect/index.js";
import { slowDown } from "../../../../../core/effects/abnormal/index.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import { resolveAttack } from "../../../../../core/unit/capability/offense/index.js";
import { hasOccupancy } from "../../../../../core/unit/capability/occupancy/index.js";
import { hasRange } from "../../../../../core/unit/capability/range/index.js";
import type { Definition } from "../../../../../core/unit/capability/skill/index.js";
import { canReceiveHp } from "../../../../../core/unit/capability/vitality/index.js";
import { all, ref, update } from "../../../../../core/unit/index.js";
import {
    createPrepared,
    faceTarget,
    resetAttack,
    roundHit,
} from "../../../../common/actions/attack.js";
import * as startup from "../../../../common/actions/startup.js";
import { presentEnemy } from "../../../../common/targeting.js";
import { ownerOf } from "../../../common/summon-owner.js";
import { belongsTo } from "../owner.js";
import { isLive, isRallyPoint } from "../rally-point.js";
import { borrowedRange } from "../range.js";
import { skillTargets } from "./attack.js";
import { periodicIncome } from "./income.js";
import type { Skill } from "./parameters.js";
import { coverage, isFriend } from "./summons/unit.js";
import type { Closure } from "./unit.js";

function borrowedRanges(battle: BattleState, source: Closure) {
    const owner = ownerOf(battle, ref(source));
    const ranges = [];

    for (const unit of all(battle).filter(hasRange).filter(hasOccupancy)) {
        if (unit === source || unit.range.tiles.length === 0) {
            continue;
        }
        if (isRallyPoint(unit) && belongsTo(unit, owner) && isLive(battle, ref(unit))) {
            ranges.push(coverage(unit));
        } else if (isFriend(battle, ref(source), unit)) {
            ranges.push(inRange(unit.position, borrowedRange(unit)));
        }
    }

    return ranges;
}

export function createS3(skill: Extract<Skill, { type: "S3" }>, normal: string) {
    const opening = startup.create("closure/s3-opening", 15);
    const slow = slowDown({
        key: "closure/qed",
        ratioPerStack: skill.slowDown,
        maxStacks: skill.maxStacks,
    });
    const attack = createPrepared<{ readonly rounds: number }, object, Closure>({
        id: "closure/s3-attack",
        normalAttack: true,
        applyWay: "RANGED",
        period: { type: "ATTACK_SPEED" },
        initialize: (battle) => ({ state: battle, value: { rounds: 0 } }),
        prepare(battle, host, self) {
            const source = host.get(battle)!;
            const extra = Math.min(
                skill.extraTargets,
                Math.floor(self.state.rounds / skill.roundsPerTarget),
            );

            return {
                state: battle,
                value: {
                    hitType: "PHYSICAL",
                    data: {},
                    targets: skillTargets(
                        battle,
                        source,
                        1 + extra,
                        borrowedRanges(battle, source),
                    ),
                    timing: {
                        type: "SCALED",
                        beginTicks: 0,
                        durationTicks: 15,
                        triggers: [{ type: "RELEASE", offsetTicks: 4 }],
                        minScale: 0,
                        maxScale: 1,
                    },
                },
            };
        },
        onStart: faceTarget,
        output(battle, host, self, action) {
            battle = actions.setState(battle, action, {
                rounds: action.get(battle)!.state.rounds + 1,
            });
            const { round } = self.state;

            for (const target of round.targets) {
                if (ref(self).get(battle)?.lifecycle !== "ACTIVE") {
                    break;
                }
                if (!canReceiveHp(battle, target)) {
                    continue;
                }

                battle = damage.deal(
                    battle,
                    damage.createRequest({
                        source: host,
                        target,
                        attackHit: roundHit(round),
                        applyWay: "RANGED",
                        parameters: {
                            type: "PHYSICAL",
                            attack: {
                                power: resolveAttack(battle, host.get(battle)!),
                                multiplier: skill.scale,
                            },
                        },
                    }),
                ).state;
                const recipient = target.get(battle);
                if (recipient !== undefined && presentEnemy(recipient)) {
                    battle = effects.install(battle, target, slow, {
                        source: host,
                        scopes: [],
                        expiration: effects.duration(skill.slowTicks),
                        enabled: true,
                        resistable: true,
                        durable: false,
                    }).state;
                }
            }

            return battle;
        },
    });

    const interval = actions.setIntervalContribution({
        id: skill.id,
        group: null,
        value: [modifier({ addition: skill.intervalChangeTicks })],
    });
    const definition: Definition<object, object, Closure> = {
        id: skill.id,
        sp: skill.sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        activation: {
            trigger: "MANUAL",
            startup: opening.id,
            cost: skill.cost,
            requirement: skill.cost,
            ignoreRestrictions: [],
            initialize: () => ({
                state: {},
                duration: { type: "TIME", durationTicks: skill.durationTicks },
            }),
            onStart(battle, host) {
                const current = host.get(battle)!.action.actions.get(attack)!;
                battle = actions.setState(battle, ref(current), { rounds: 0 });

                return resetAttack(update(battle, host, interval), host, attack);
            },
            onTick: (battle, _host, active) =>
                periodicIncome(battle, active, skill.intervalTicks, skill.periodicDp),
            onEnd(battle, host, active, _skill, end) {
                if (end.type === "FINISHED") {
                    battle = periodicIncome(battle, active, skill.intervalTicks, skill.periodicDp);
                }

                return resetAttack(
                    update(battle, host, actions.removeIntervalContribution(skill.id)),
                    host,
                    normal,
                );
            },
        },
    };

    return { opening, attack, skill: definition };
}
