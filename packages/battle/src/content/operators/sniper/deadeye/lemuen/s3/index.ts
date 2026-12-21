import type { State as BattleState } from "../../../../../../core/battle/index.js";
import { topK } from "../../../../../../core/common/collection/order.js";
import { ref, type Ref } from "../../../../../../core/common/ref.js";
import * as actions from "../../../../../../core/unit/capability/action/index.js";
import * as skills from "../../../../../../core/unit/capability/skill/index.js";
import { removing, setHook, update } from "../../../../../../core/unit/index.js";
import * as ammo from "../../../../../common/actions/ammo.js";
import { faceTarget, resetAttack } from "../../../../../common/actions/attack.js";
import * as startup from "../../../../../common/actions/startup.js";
import * as timed from "../../../../../common/actions/timed.js";
import { compare } from "../../targeting.js";
import { available, type Normal, type Target } from "../attack.js";
import type { Lemuen } from "../unit.js";
import { bombardment, clear, mark, type Marker, type Skill } from "./bombardment.js";

interface Salvo {
    readonly closing: boolean;
    readonly marks: readonly Marker[];
    readonly visited: readonly Ref<Target>[];
}

const empty: Salvo = { closing: false, marks: [], visited: [] };

export const closingId = "lemuen/s3-closing";

export function isClosing(self: Lemuen) {
    const state = self.action.actions.get(closingId)?.state;

    return state !== undefined && "closing" in state && state.closing === true;
}

function choose(battle: BattleState, source: Lemuen, visited: readonly Ref<Target>[]) {
    const targets = available(battle, source);
    const order = compare(battle);
    const [fresh] = topK(
        targets.filter((unit) => !visited.includes(ref(unit))),
        1,
        order,
    );

    return fresh ?? topK(targets, 1, order)[0];
}

export function createS3(skill: Skill, normal: Normal) {
    const opening = startup.create("lemuen/s3-opening", 8);
    const fire = bombardment(skill);
    const closing = timed.create<Salvo, object, Lemuen, "FIRE">({
        id: closingId,
        normalAttack: true,
        applyWay: "NONE",
        period: { type: "FIXED", ticks: 0 },
        initialize: (battle) => ({ state: battle, value: empty }),
        scalePeriod: null,
        prepare: (battle) => ({
            state: battle,
            value: {
                round: {},
                timing: {
                    type: "FIXED",
                    durationTicks: 60,
                    triggers: [{ type: "FIRE", offsetTicks: 0 }],
                },
            },
        }),
        onStart: timed.reportStart,
        onTrigger(battle, host, _self, action) {
            const { marks } = action.get(battle)!.state;
            battle = actions.setState(battle, action, { ...empty, closing: true });

            return fire(battle, host.get(battle)!, marks);
        },
        onEnd(battle, host, _self, action) {
            battle = clear(battle, action.get(battle)!.state.marks);
            battle = actions.setState(battle, action, empty);
            battle = update(
                battle,
                host,
                skills.removeRestriction("activationRestrictions", closingId),
            );
            const unit = host.get(battle);

            return unit?.lifecycle === "ACTIVE"
                ? actions.clearCooldown(battle, ref(unit.action.actions.get(normal)!))
                : battle;
        },
    });
    const lock = ammo.create<Lemuen>({
        id: "lemuen/s3-lock",
        normalAttack: true,
        applyWay: "RANGED",
        period: { type: "FIXED", ticks: skill.interval },
        ammoPerAction: 1,
        spareable: true,
        consumeAt: "RELEASE",
        checkAt: "AFTER_OUTPUT",
        prepare(battle, host) {
            const source = host.get(battle)!;
            const target = choose(
                battle,
                source,
                source.action.actions.get(closing)!.state.visited,
            );

            return {
                state: battle,
                value: target
                    ? {
                          timing: {
                              type: "FIXED",
                              durationTicks: 3,
                              triggers: [{ type: "RELEASE", offsetTicks: 3 }],
                          },
                          targets: [ref(target)],
                          hitType: "PHYSICAL",
                      }
                    : null,
            };
        },
        onRelease(battle, host, self, action) {
            const source = host.get(battle)!;
            const salvo = source.action.actions.get(closing)!;
            const { visited, marks } = salvo.state;
            const selected = choose(battle, source, visited);
            if (!selected) {
                return actions.cancel(battle, ref(self), "TARGET_LOST");
            }

            const target = ref(selected);
            battle = actions.setExecutionState(battle, ref(self), {
                ...self.state,
                round: { ...self.state.round, targets: [target] },
            });
            const result = mark(battle, source, target, action);

            return actions.setState(result.state, ref(salvo), {
                closing: false,
                marks: [...marks, result.value],
                visited: visited.includes(target) ? [target] : [...visited, target],
            });
        },
        output: faceTarget,
    });
    const definition: skills.Definition<object, object, Lemuen> = {
        id: skill.id,
        sp: skill.sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        onEnter: (battle, host) =>
            update(
                battle,
                host,
                setHook(removing, {
                    id: "lemuen/clear-marks",
                    priority: 0,
                    invoke(battle) {
                        const marks = host.get(battle)!.action.actions.get(closing)!.state.marks;

                        return { state: clear(battle, marks), value: undefined };
                    },
                }),
            ),
        activation: {
            trigger: "MANUAL",
            startup: opening.id,
            requirement: skill.cost,
            cost: skill.cost,
            ignoreRestrictions: [],
            initialize: () => ({ state: {}, duration: { type: "AMMO", amount: skill.amount } }),
            operations: { STOP: (battle, _host, active) => skills.finish(battle, ref(active)) },
            onStart: (battle, host) => resetAttack(battle, host, lock),
            onEnd(battle, host, _self, _skill, end) {
                battle = actions.cancelForUnit(battle, host, "MODE_CHANGED");
                const source = host.get(battle);
                if (source?.lifecycle !== "ACTIVE") {
                    return battle;
                }

                const salvo = source.action.actions.get(closing)!;
                if (end.type === "CANCELLED") {
                    battle = clear(battle, salvo.state.marks);

                    return actions.setState(battle, ref(salvo), empty);
                }

                battle = actions.setState(battle, ref(salvo), { ...salvo.state, closing: true });

                return update(
                    battle,
                    host,
                    skills.setRestriction("activationRestrictions", {
                        id: closingId,
                        group: null,
                        value: { allows: () => false },
                    }),
                );
            },
        },
    };

    function select(battle: BattleState, self: Lemuen) {
        if (isClosing(self)) {
            return { state: battle, value: [closing.id] };
        }

        return { state: battle, value: self.skill.activation ? [lock.id] : null };
    }

    return { definition, actions: [opening, lock, closing], select };
}
