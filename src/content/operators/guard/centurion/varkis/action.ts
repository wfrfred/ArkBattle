import * as healing from "../../../../../core/battle/resource/hp/healing/index.js";
import { ATTACK_BEHAVIOR } from "../../../../../core/effects/control.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import { resolveCapacity } from "../../../../../core/unit/capability/blocking/blocker/index.js";
import * as skills from "../../../../../core/unit/capability/skill/index.js";
import { isAlive, resolveMaxHp } from "../../../../../core/unit/capability/vitality/index.js";
import { ref } from "../../../../../core/unit/index.js";
import { createWithState, faceTarget } from "../../../../common/actions/attack.js";
import { sample, type AttackSpeedTiming } from "../../../../common/actions/timing.js";
import { normalAttack } from "../../../../common/output.js";
import { selectNormalMeleeTargets } from "../../../targeting.js";
import type { Parameters } from "./parameters.js";
import type { Varkis } from "./unit.js";

const normalTiming: AttackSpeedTiming = {
    type: "ATTACK_SPEED",
    beginTicks: 0,
    durationTicks: 36,
    releaseTicks: 17,
    minScale: 0.1,
    maxScale: 1,
};
const s1Timing: AttackSpeedTiming = { ...normalTiming, releaseTicks: 14 };

interface Swing {
    readonly type: "STARTING" | "NORMAL" | "S1" | "S2";
    readonly activation: skills.ActivationRef | null;
    readonly hit: number;
}

export function createAttack({ skill }: Parameters) {
    return createWithState<object, Swing, Varkis>({
        id: "normal-attack",
        tags: [ATTACK_BEHAVIOR],
        period: { type: "ATTACK_SPEED" },
        applyWay: "MELEE",
        timing: normalTiming,
        initialize: (battle) => ({ state: battle, value: {} }),
        prepare: (battle) => ({
            state: battle,
            value: { type: "STARTING", activation: null, hit: 0 },
        }),
        select(battle, host) {
            const unit = host.get(battle);

            const begin = unit?.skill.activation?.startedAtTick;
            const enteringSkill =
                skill.type === "S2" && begin !== undefined && battle.tick < begin + 10;

            return {
                state: battle,
                value:
                    unit === undefined || enteringSkill
                        ? []
                        : selectNormalMeleeTargets(
                              battle,
                              unit,
                              unit.range.tiles,
                              Math.max(1, resolveCapacity(unit.definition.blocker, unit.blocker)),
                              (left, right) => left.ref.id - right.ref.id,
                          ),
            };
        },
        onStart(battle, host, swing) {
            const unit = host.get(battle);
            if (unit === undefined) {
                return battle;
            }

            const activated =
                skill.type === "S1"
                    ? skills.activate(battle, ref(unit.skill), null)
                    : { state: battle, value: null };
            battle = activated.state;
            const current = host.get(battle);
            const self = ref(swing).get(battle);
            if (current?.lifecycle !== "ACTIVE" || self?.lifecycle !== "ACTIVE") {
                return activated.value === null ? battle : skills.finish(battle, activated.value);
            }

            let type: Swing["type"] = "NORMAL";
            if (activated.value !== null) {
                type = "S1";
            } else if (skill.type === "S2" && current.skill.activation !== null) {
                type = "S2";
            }

            let targets = self.state.targets;
            if (type === "S1") {
                const selected = selectNormalMeleeTargets(
                    battle,
                    current,
                    current.range.tiles,
                    Math.max(1, resolveCapacity(current.definition.blocker, current.blocker)),
                );
                const first = selected[0];
                if (first !== undefined) {
                    targets = [first, ...selected.slice(1)];
                }
            }

            battle = actions.setExecutionState(battle, ref(self), {
                ...self.state,
                targets,
                timing:
                    type === "S1"
                        ? sample(s1Timing, actions.resolveAttackPeriod(current), self.startedAtTick)
                        : self.state.timing,
                data: { type, activation: activated.value, hit: 0 },
            });

            const started = ref(self).get(battle);

            return started?.lifecycle === "ACTIVE" ? faceTarget(battle, host, started) : battle;
        },
        output(battle, host, self) {
            const source = host.get(battle);
            if (source?.lifecycle !== "ACTIVE" || !isAlive(source)) {
                return battle;
            }

            const { type } = self.state.data;
            if (type === "S2" && skill.type === "S2") {
                const request: healing.Request = {
                    source: host,
                    target: host,
                    parameters: {
                        power:
                            resolveMaxHp(source.definition.vitality, source.vitality) *
                            skill.healingRatio,
                        multiplier: 1,
                    },
                };
                battle = healing.applyHealing(
                    request,
                    healing.calculateHealing(battle, request, null),
                    null,
                ).state;
            }
            for (const target of self.state.targets) {
                if (
                    ref(self).get(battle)?.lifecycle !== "ACTIVE" ||
                    host.get(battle)?.lifecycle !== "ACTIVE"
                ) {
                    break;
                }

                battle = normalAttack(
                    battle,
                    host,
                    target,
                    "MELEE",
                    "PHYSICAL",
                    type === "S1" || type === "S2" ? skill.attackScale : 1,
                ).state;
            }

            return battle;
        },
        afterOutput(battle, _host, self) {
            const data = self.state.data;
            if (data.type !== "S1" || data.hit === 2) {
                return battle;
            }

            const timing = self.state.timing;

            return actions.setExecutionState(battle, ref(self), {
                ...self.state,
                released: false,
                timing: {
                    ...timing,
                    releaseAtTick:
                        self.startedAtTick + (timing.durationTicks * (15 + data.hit)) / 36,
                },
                data: { ...data, hit: data.hit + 1 },
            });
        },
        onEnd: (battle, _host, self) =>
            self.state.data.activation === null
                ? battle
                : skills.finish(battle, self.state.data.activation),
    });
}
