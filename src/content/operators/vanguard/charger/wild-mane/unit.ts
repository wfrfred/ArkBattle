import { dp } from "../../../../../core/battle/deployment/index.js";
import { targetKilled } from "../../../../../core/battle/resource/hp/decrease.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import type { Ref } from "../../../../../core/common/ref.js";
import type { State as BattleState } from "../../../../../core/battle/index.js";
import { Vec2 } from "../../../../../core/common/vector.js";
import { Direction } from "../../../../../core/geometry/direction.js";
import { ATTACK_BEHAVIOR } from "../../../../../core/effects/control.js";
import { Hooks } from "../../../../../core/hook.js";
import * as action from "../../../../../core/unit/capability/action/index.js";
import { hasClassification } from "../../../../../core/unit/capability/classification/index.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import * as range from "../../../../../core/unit/capability/range/index.js";
import {
    push,
    shifter,
    shiftable,
    type Shifter,
} from "../../../../../core/unit/capability/shifting/index.js";
import * as skills from "../../../../../core/unit/capability/skill/index.js";
import { compose, entered, ref, update } from "../../../../../core/unit/index.js";
import { create as createAttack, faceTarget } from "../../../../common/actions/attack.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import { normalAttack } from "../../../../common/output.js";
import type { Operator } from "../../../operator.js";
import { baseUnit } from "../../../standard.js";
import { selectNormalMeleeTargets } from "../../../targeting.js";
import { operatorId, type Parameters } from "./parameters.js";
import { reduceGuardCosts } from "./talent.js";

export type WildMane = Operator &
    Shifter &
    action.ActionCapability<WildMane> &
    skills.SkillCapability<WildMane>;

function createSkill(skill: Parameters["skill"]): skills.Definition<object, object, WildMane> {
    const { id, sp, trigger, cost, durationTicks, speed, charge } = skill;

    return {
        id,
        sp: charge === null ? null : sp,
        initialize: (state) => ({ state, value: {} }),
        activation: {
            trigger,
            requirement: cost,
            cost,
            ignoreRestrictions: [],
            initialize: () => ({ state: {}, duration: { type: "TIME", durationTicks } }),
            onStart(state, host) {
                state = update(
                    state,
                    host,
                    charge === null
                        ? action.setSpeedContribution({
                              id,
                              group: null,
                              value: [modifier({ addition: speed })],
                          })
                        : compose(
                              offense.setAttackContribution({
                                  id,
                                  group: null,
                                  value: [modifier({ multiplier: charge.attack })],
                              }),
                              range.setTiles(charge.range),
                          ),
                );

                return charge === null ? state : resetAttack(state, host, "charge-attack");
            },
            onEnd(state, host) {
                const current = host.get(state);
                state =
                    current === undefined
                        ? state
                        : update(
                              state,
                              host,
                              charge === null
                                  ? action.removeSpeedContribution(id)
                                  : compose(
                                        offense.removeAttackContribution(id),
                                        range.setTiles(current.definition.range.tiles),
                                    ),
                          );

                return charge === null ? state : resetAttack(state, host, "normal-attack");
            },
        },
    };
}

function resetAttack(battle: BattleState, host: Ref<WildMane>, id: string): BattleState {
    battle = action.cancelForUnit(battle, host, "MODE_CHANGED");
    const current = host.get(battle);

    return current?.lifecycle === "ACTIVE"
        ? action.clearCooldown(battle, action.ref(current.action.actions.get(id)!))
        : battle;
}

function attack(force: number | null) {
    return createAttack<WildMane>({
        id: force === null ? "normal-attack" : "charge-attack",
        tags: [ATTACK_BEHAVIOR],
        period: { type: "ATTACK_SPEED" },
        applyWay: "MELEE",
        timing: {
            type: "ATTACK_SPEED",
            beginTicks: 0,
            durationTicks: force === null ? 30 : 36,
            releaseTicks: force === null ? 9 : 15,
            minScale: 0.1,
            maxScale: 2,
        },
        onStart: faceTarget,
        select(battle, host) {
            const current = host.get(battle);

            return {
                state: battle,
                value:
                    current === undefined
                        ? []
                        : selectNormalMeleeTargets(battle, current, current.range.tiles, 1),
            };
        },
        output(battle, host, execution) {
            const target = execution.state.targets[0];
            const current = target.get(battle);
            const attacker = host.get(battle);
            // The active buff determines force before the damage settles.
            if (
                force !== null &&
                current?.lifecycle === "ACTIVE" &&
                shiftable.hasShiftable(current) &&
                attacker?.lifecycle === "ACTIVE" &&
                shifter.hasShifter(attacker) &&
                attacker.occupancy.direction !== null
            ) {
                const radial = Vec2.sub(current.position, attacker.position);
                const direction = Direction.vector(attacker.occupancy.direction);
                const distance = Vec2.length(radial);
                const projection = radial[0] * direction[0] + radial[1] * direction[1];
                const aligned = distance > 0.25 && projection >= Math.SQRT1_2 * distance;
                battle = push(battle, ref(attacker), ref(current), {
                    forceLevel: force - (aligned ? 0 : 2),
                    direction: aligned ? direction : radial,
                }).state;
            }

            return host.get(battle)?.lifecycle === "ACTIVE" &&
                action.ref(execution).get(battle)?.lifecycle === "ACTIVE"
                ? normalAttack(battle, host, target, "MELEE", "PHYSICAL").state
                : battle;
        },
    });
}

export function create(parameters: Parameters) {
    const { attributes, skill, fullRefund, killDp, talent } = parameters;
    const normal = attack(null);
    const charge = skill.charge === null ? null : attack(skill.charge.force);

    return {
        ...baseUnit(operatorId, { profession: "VANGUARD", subProfession: "CHARGER" }, parameters),
        deployable: {
            retreatRestrictions: [],
            refund: { rate: 1, limit: fullRefund ? "DEPLOYMENT_COST" : "BASE_COST" },
        },
        shifter: { baseForceLevel: { default: 0, min: null, max: null } },
        action: {
            ...actionAttributes(attributes.attackSpeed, attributes.baseAttackTime),
            definitions: charge === null ? [normal] : [normal, charge],
            select: (battle, self) => ({
                state: battle,
                value: [
                    charge !== null && self.skill.activation?.lifecycle === "ACTIVE"
                        ? charge.id
                        : normal.id,
                ],
            }),
        },
        skill: { definition: createSkill(skill) },
        hooks: Hooks.empty()
            .set(entered, {
                id: "wild-mane/forward",
                priority: 0,
                invoke: (state, self) => ({
                    state: reduceGuardCosts(state, self, talent),
                    value: undefined,
                }),
            })
            .set(targetKilled, {
                id: "wild-mane/kill-dp",
                priority: 0,
                invoke: (state, { unit }) => ({
                    state:
                        hasClassification(unit) && unit.definition.classification.side === "ENEMY"
                            ? dp.modify(state, killDp)
                            : state,
                    value: undefined,
                }),
            }),
    } satisfies WildMane["definition"];
}
