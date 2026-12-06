import { secondsToTicks } from "../../../../../core/tick.js";
import { setTiles } from "../../../../../core/unit/capability/range/index.js";
import { turn } from "../../../../../core/unit/capability/facing/index.js";
import * as modifier from "../../../../../core/common/modifier.js";
import { ATTACK_BEHAVIOR } from "../../../../../core/effects/abnormal/index.js";
import type { Ref } from "../../../../../core/common/ref.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import { resolveAttack } from "../../../../../core/unit/capability/offense/index.js";
import * as skills from "../../../../../core/unit/capability/skill/index.js";
import { compose, ref, update, type Unit } from "../../../../../core/unit/index.js";
import { createPrepared, faceTarget, resetAttack } from "../../../../common/actions/attack.js";
import { targets } from "../targeting.js";
import * as singleTarget from "../../../../common/projectiles/single-target.js";
import { receive, type Snapshot } from "../healing.js";
import { launchNormal } from "./attack.js";
import type { Parameters } from "./parameters.js";
import type { Chestnut } from "./unit.js";

const launchFocus = singleTarget.create<Chestnut, Snapshot>(
    { id: "projectile_chr_chnut_2", speedPerSecond: 7, lifetimeTicks: secondsToTicks(10) },
    receive,
);

const launchRepeat = singleTarget.create<Chestnut, Snapshot>(
    { id: "projectile_chr_chnut_3", speedPerSecond: 7, lifetimeTicks: secondsToTicks(10) },
    receive,
);

interface Sequence {
    last: Ref<Unit> | null;
    activation: skills.ActivationRef | null;
}

function focused(parameters: Parameters, selected: Extract<Parameters["skill"], { type: "S2" }>) {
    const focused = (self: Chestnut) => self.skill.activation !== null;

    return createPrepared<Sequence, object, Chestnut>({
        id: "normal-heal",
        tags: [ATTACK_BEHAVIOR],
        period: { type: "ATTACK_SPEED" },
        applyWay: "RANGED",
        initialize: (state) => ({ state, value: { last: null, activation: null } }),
        prepare(battle, host) {
            const self = host.get(battle)!;
            const selected = targets(battle, self, self.range.tiles, false);
            if (selected.length === 0) {
                return { state: battle, value: null };
            }

            const focus = focused(self);

            return {
                state: battle,
                value: {
                    targets: selected,
                    timing: {
                        type: "SCALED",
                        beginTicks: 0,
                        durationTicks: focus ? 30 : 70,
                        triggers: [{ type: "RELEASE", offsetTicks: focus ? 19 : 25 }],
                        minScale: 0.1,
                        maxScale: 1,
                    },
                    data: {},
                },
            };
        },
        onStart: faceTarget,
        output(battle, host, execution, action) {
            const self = host.get(battle)!;
            const target = execution.state.round.targets[0];
            const activation = self.skill.activation === null ? null : ref(self.skill.activation);
            const last = action.get(battle)!.state;
            const focus = focused(self);
            const repeat = focus && last.activation === activation && last.last === target;
            battle = actions.setState(battle, action, { last: target, activation });
            let launch = launchNormal;
            if (focus) {
                launch = repeat ? launchRepeat : launchFocus;
            }

            return launch(battle, host, target, {
                attack: resolveAttack(battle, self),
                scale: repeat ? selected.repeatScale : 1,
                ratio: parameters.ratio,
            });
        },
    });
}

function focusSkill(selected: Extract<Parameters["skill"], { type: "S2" }>) {
    const activation = {
        trigger: "MANUAL" as const,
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
                duration: { type: "TIME", durationTicks: selected.durationTicks },
            }),
            onStart(battle, host, self) {
                battle = resetAttack(battle, host, "normal-heal");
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
                battle = resetAttack(battle, host, "normal-heal");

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

export function createS2(
    parameters: Parameters,
    selected: Extract<Parameters["skill"], { type: "S2" }>,
) {
    return { action: focused(parameters, selected), skill: focusSkill(selected) };
}
