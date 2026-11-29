import { ATTACK_BEHAVIOR } from "../../../../../core/effects/control.js";
import type { Ref } from "../../../../../core/common/ref.js";
import * as modifier from "../../../../../core/common/modifier.js";
import { secondsToTicks } from "../../../../../core/tick.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import { turn } from "../../../../../core/unit/capability/facing/index.js";
import { resolveAttack } from "../../../../../core/unit/capability/offense/index.js";
import { setTiles } from "../../../../../core/unit/capability/range/index.js";
import * as skills from "../../../../../core/unit/capability/skill/index.js";
import { compose, ref, update, type Unit } from "../../../../../core/unit/index.js";
import { createWithState, faceTarget } from "../../../../common/actions/attack.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import type { Operator } from "../../../operator.js";
import { baseUnit } from "../../../standard.js";
import * as healing from "./healing.js";
import { create as createRestore } from "./restore.js";
import { operatorId, type Parameters } from "./parameters.js";

export type Chestnut = Operator &
    actions.ActionCapability<Chestnut> &
    skills.SkillCapability<Chestnut>;

interface Sequence {
    last: Ref<Unit> | null;
    activation: skills.ActivationRef | null;
}

function action(parameters: Parameters) {
    const focused = (self: Chestnut) =>
        parameters.skill.type === "FOCUS" && self.skill.activation !== null;

    return createWithState<Sequence, object, Chestnut>({
        id: "normal-heal",
        tags: [ATTACK_BEHAVIOR],
        period: { type: "ATTACK_SPEED" },
        applyWay: "RANGED",
        initialize: (state) => ({ state, value: { last: null, activation: null } }),
        prepare: (state) => ({ state, value: {} }),
        timing: (battle, host) => {
            const focus = focused(host.get(battle)!);

            return {
                type: "ATTACK_SPEED",
                beginTicks: 0,
                durationTicks: focus ? 30 : 70,
                releaseTicks: focus ? 19 : 25,
                minScale: 0.1,
                maxScale: 1,
            };
        },
        select(battle, host) {
            const self = host.get(battle)!;

            return { state: battle, value: healing.targets(battle, self, self.range.tiles, false) };
        },
        onStart: faceTarget,
        output(battle, host, execution, action) {
            const self = host.get(battle)!;
            const target = execution.state.targets[0];
            const activation = self.skill.activation === null ? null : ref(self.skill.activation);
            const last = action.get(battle)!.state;
            const focus = focused(self);
            const repeat = focus && last.activation === activation && last.last === target;
            battle = actions.setState(battle, action, { last: target, activation });
            let launch = healing.normal;
            if (focus) {
                launch = repeat ? healing.repeat : healing.focus;
            }

            return launch(battle, host, target, {
                attack: resolveAttack(battle, self),
                scale:
                    repeat && parameters.skill.type === "FOCUS" ? parameters.skill.repeatScale : 1,
                ratio: parameters.ratio,
            });
        },
    });
}

function focusSkill(selected: Extract<Parameters["skill"], { type: "FOCUS" }>) {
    const activation = {
        trigger: selected.trigger,
        requirement: selected.cost,
        cost: selected.cost,
        ignoreRestrictions: [],
    };

    return {
        id: selected.id,
        sp: selected.sp,
        initialize: (state) => ({ state, value: {} }),
        activation: {
            ...activation,
            initialize: () => ({
                state: {},
                duration: { type: "TIME", durationTicks: secondsToTicks(selected.duration) },
            }),
            onStart(battle, host, self) {
                battle = actions.cancelForUnit(battle, host, "INTERRUPTED");
                const current = host.get(battle);
                if (
                    current?.lifecycle !== "ACTIVE" ||
                    ref(self).get(battle)?.lifecycle !== "ACTIVE"
                ) {
                    return battle;
                }

                const direction = current.occupancy.direction;
                if (direction === "LEFT" || direction === "RIGHT") {
                    battle = turn(battle, host, direction, "FORCED");
                }

                if (
                    host.get(battle)?.lifecycle !== "ACTIVE" ||
                    ref(self).get(battle)?.lifecycle !== "ACTIVE"
                ) {
                    return battle;
                }

                return update(
                    battle,
                    host,
                    compose(
                        actions.setSpeedContribution({
                            id: selected.id,
                            group: null,
                            value: [modifier.create({ addition: selected.speed })],
                        }),
                        setTiles(selected.range),
                    ),
                );
            },
            onEnd(battle, host) {
                battle = actions.cancelForUnit(battle, host, "INTERRUPTED");

                const current = host.get(battle);

                return current === undefined
                    ? battle
                    : update(
                          battle,
                          host,
                          compose(
                              actions.removeSpeedContribution(selected.id),
                              setTiles(current.definition.range.tiles),
                          ),
                      );
            },
        },
    } satisfies skills.Definition<object, object, Chestnut>;
}

export function create(parameters: Parameters) {
    const normal = action(parameters);
    const combat =
        parameters.skill.type === "RESTORE"
            ? createRestore(parameters, parameters.skill)
            : { action: null, skill: focusSkill(parameters.skill) };

    return {
        ...baseUnit(
            operatorId,
            { profession: "MEDIC", subProfession: "WANDERING_MEDIC" },
            parameters,
        ),
        action: {
            ...actionAttributes(
                parameters.attributes.attackSpeed,
                parameters.attributes.baseAttackTime,
            ),
            definitions: combat.action === null ? [normal] : [normal, combat.action],
            select: (state, self) => ({
                state,
                value:
                    parameters.skill.type === "RESTORE" && self.skill.activation !== null
                        ? []
                        : [normal.id],
            }),
        },
        skill: { definition: combat.skill },
        hooks: healing.outputHooks(parameters),
    } satisfies Chestnut["definition"];
}
