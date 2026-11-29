import { appendEvents, type State as BattleState } from "../../../../../core/battle/index.js";
import { topK } from "../../../../../core/common/collection/order.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import { forHost } from "../../../../../core/effect/index.js";
import { ATTACK_BEHAVIOR, bind } from "../../../../../core/effects/control.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import { hasVitality, isAlive } from "../../../../../core/unit/capability/vitality/index.js";
import type { Unit } from "../../../../../core/unit/index.js";
import { create as createAttack, faceTarget } from "../../../../common/actions/attack.js";
import * as timing from "../../../../common/actions/timing.js";
import { hatred } from "../../../../common/targeting.js";
import { attackBolt, candidates } from "../../attack.js";
import type { Parameters } from "./parameters.js";
import type { Indigo } from "./unit.js";

export function bound(battle: BattleState, target: Ref<Unit>) {
    return forHost(battle, target).some(
        (effect) => effect.lifecycle === "ACTIVE" && effect.definition === bind,
    );
}

function attackTiming(active: boolean, charging: boolean): timing.Timing {
    return active
        ? { type: "FIXED", windupTicks: 12, recoveryTicks: 0 }
        : {
              type: "ATTACK_SPEED",
              beginTicks: 0,
              durationTicks: 55,
              releaseTicks: charging ? 35 : 25,
              minScale: 0.1,
              maxScale: 1,
          };
}

function targets(battle: BattleState, unit: Indigo, parameters: Parameters) {
    const { skill, talent } = parameters;
    const range =
        unit.skill.activation !== null && skill.type === "LIGHTHOUSE"
            ? skill.range
            : parameters.range;

    return candidates(battle, unit, range).filter(
        (target) => talent === null || !bound(battle, ref(target)),
    );
}

interface Charge {
    readonly energy: number;
}

interface Charging {
    readonly timing: timing.Sample;
    readonly released: boolean;
}

function chargeAction(parameters: Parameters): actions.Definition<Charge, Charging, Indigo> {
    return {
        id: "indigo/charge",
        tags: [ATTACK_BEHAVIOR],
        applyWay: "RANGED",
        period: { type: "ATTACK_SPEED" },
        initialize: (battle) => ({ state: battle, value: { energy: 0 } }),
        prepare(battle, host, action) {
            const unit = host.get(battle)!;

            return {
                state: battle,
                value:
                    action.state.energy >= parameters.maxEnergy ||
                    targets(battle, unit, parameters).some(() => true)
                        ? null
                        : {
                              released: false,
                              timing: timing.sample(
                                  attackTiming(unit.skill.activation !== null, true),
                                  actions.resolveAttackPeriod(unit),
                                  battle.tick,
                              ),
                          },
            };
        },
        onTick(battle, host, self, action) {
            const execution = ref(self);
            let sample = self.state.timing;
            if (
                !self.state.released &&
                sample.releaseAtTick !== null &&
                battle.tick >= sample.releaseAtTick
            ) {
                sample = timing.release(sample, self.startedAtTick, battle.tick);
                battle = actions.setExecutionState(battle, execution, {
                    released: true,
                    timing: sample,
                });
                const permission = actions.dispatchBeforeRelease(battle, execution);
                battle = permission.state;

                const current = action.get(battle);
                if (
                    host.get(battle)?.lifecycle !== "ACTIVE" ||
                    execution.get(battle)?.lifecycle !== "ACTIVE" ||
                    current === undefined
                ) {
                    return battle;
                }
                if (permission.value.type === "INTERRUPT") {
                    const { cooldown } = current;
                    battle = actions.setCooldown(battle, action, {
                        ...cooldown,
                        readyAtTick: Math.max(
                            cooldown.readyAtTick,
                            battle.tick + permission.value.recoveryTicks,
                        ),
                    });

                    return actions.cancel(battle, execution, "INTERRUPTED");
                }

                battle = appendEvents(battle, [
                    { type: "ACTION_RELEASED", sourceUnitId: action.host.id, tick: battle.tick },
                ]);
                battle = actions.dispatchReleased(battle, execution);

                const released = action.get(battle);
                if (
                    host.get(battle)?.lifecycle !== "ACTIVE" ||
                    execution.get(battle)?.lifecycle !== "ACTIVE" ||
                    released === undefined
                ) {
                    return battle;
                }

                const { energy } = released.state;
                battle = actions.setState(battle, action, { energy: energy + 1 });
            }

            return sample.finishAtTick !== null && battle.tick >= sample.finishAtTick
                ? actions.finish(battle, execution)
                : battle;
        },
    };
}

const normalBolt = attackBolt("projectile_chr_indigo", 20);
const lighthouseBolt = attackBolt("projectile_chr_indigo_s1", 20);
const labyrinthBolt = attackBolt("projectile_chr_indigo_s2", 20);
const skillBolts = { LIGHTHOUSE: lighthouseBolt, LABYRINTH: labyrinthBolt };

export function create(parameters: Parameters) {
    const charge = chargeAction(parameters);
    const attack = createAttack<Indigo>({
        id: "normal-attack",
        tags: [ATTACK_BEHAVIOR],
        applyWay: "RANGED",
        period: { type: "ATTACK_SPEED" },
        timing: (battle, host) => attackTiming(host.get(battle)?.skill.activation != null, false),
        onStart: faceTarget,
        select(battle, host) {
            const unit = host.get(battle);

            return {
                state: battle,
                value:
                    unit === undefined
                        ? []
                        : topK(targets(battle, unit, parameters), 1, hatred(battle)).map(ref),
            };
        },
        output(battle, host, self) {
            const unit = host.get(battle)!;
            const target = self.state.targets[0];
            const receiver = target.get(battle);
            if (receiver?.lifecycle !== "ACTIVE" || !hasVitality(receiver) || !isAlive(receiver)) {
                return battle;
            }

            const stored = unit.action.actions.get(charge)!;
            const { energy } = stored.state;
            const skill = unit.skill.activation === null ? null : parameters.skill;
            const multiplier = skill?.type === "LIGHTHOUSE" ? skill.attackScale : 1;
            const launch = skill === null ? normalBolt : skillBolts[skill.type];
            const talent = parameters.talent;
            const control =
                talent === null
                    ? null
                    : {
                          effect: bind,
                          durationTicks: talent.durationTicks,
                          chance:
                              talent.chance * (skill?.type === "LABYRINTH" ? skill.chanceScale : 1),
                      };
            battle = actions.setState(battle, ref(stored), { energy: 0 });

            for (let i = 0; i <= energy; i++) {
                battle = launch(battle, unit, target, multiplier, control);
            }

            return battle;
        },
    });

    return {
        definitions: [attack, charge],
        select(battle: BattleState, unit: Indigo) {
            // Both actions spend the same attack interval, including an interrupted windup.
            const busy = unit.action.actions
                .values()
                .some((a) => a.execution !== null || a.cooldown.readyAtTick > battle.tick);

            return { state: battle, value: busy ? [] : [attack.id, charge.id] };
        },
    };
}
