import { appendEvents, type State as BattleState } from "../../../../core/battle/index.js";
import { ref } from "../../../../core/common/ref.js";
import { ATTACK_BEHAVIOR } from "../../../../core/effects/abnormal/index.js";
import * as actions from "../../../../core/unit/capability/action/index.js";
import * as timeline from "../../../common/actions/timeline.js";
import type { SingleAttackTiming } from "../../../common/actions/attack.js";
import type { Operator } from "../../common/unit.js";

export interface Charge {
    readonly energy: number;
}

export interface Charging {
    readonly timing: timeline.Sample<"RELEASE">;
    readonly released: boolean;
}

export function chargeAction<H extends Operator & actions.ActionCapability>(
    id: string,
    maxEnergy: number,
    hasTarget: (battle: BattleState, host: H) => boolean,
    chargeTiming: (host: H) => SingleAttackTiming,
): actions.Definition<Charge, Charging, H> {
    return {
        id,
        tags: [ATTACK_BEHAVIOR],
        applyWay: "RANGED",
        period: { type: "ATTACK_SPEED" },
        initialize: (battle) => ({ state: battle, value: { energy: 0 } }),
        prepare(battle, host, action) {
            const unit = host.get(battle)!;

            if (action.state.energy >= maxEnergy || hasTarget(battle, unit)) {
                return { state: battle, value: null };
            }

            const definition = chargeTiming(unit);

            return {
                state: battle,
                value: {
                    released: false,
                    timing:
                        definition.type === "FIXED"
                            ? timeline.sample(definition, battle.tick)
                            : timeline.sample(
                                  definition,
                                  actions.resolveAttackPeriod(unit),
                                  battle.tick,
                              ),
                },
            };
        },
        onTick(battle, host, self, action) {
            const execution = ref(self);
            let sample = self.state.timing;
            if (sample.beginUntilTick !== null && battle.tick >= sample.beginUntilTick) {
                const unit = host.get(battle)!;
                sample = timeline.advance(
                    sample,
                    actions.resolveAttackPeriod(unit),
                    self.startedAtTick,
                    battle.tick,
                );
                battle = actions.setExecutionState(battle, execution, {
                    ...self.state,
                    timing: sample,
                });
            }

            if (
                !self.state.released &&
                sample.schedule !== null &&
                battle.tick >= sample.schedule[0].atTick
            ) {
                sample = timeline.enterTail(sample, self.startedAtTick, battle.tick);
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
