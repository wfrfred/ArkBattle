import {
    emitContentEvent,
    type State as BattleState,
    type Result,
} from "../../../core/battle/index.js";
import type { Ref } from "../../../core/common/ref.js";
import type { Unit } from "../../../core/unit/index.js";
import * as actions from "../../../core/unit/capability/action/index.js";
import type {
    ActionCapability,
    ActionCallback,
    Definition,
    Execution,
    ExecutionCallback,
} from "../../../core/unit/capability/action/index.js";
import { actionBodyStarted, reportAction } from "./event.js";
import * as timeline from "./timeline.js";
import type { FixedTiming, Timing, Sample } from "./timeline.js";

export type ActionHeader = Pick<Definition, "id" | "normalAttack" | "applyWay" | "period">;

export interface ActionSlot<P extends object> extends ActionHeader {
    readonly initialize: (battle: BattleState) => Result<P>;
}

export interface Clock<K extends string> {
    readonly timing: Sample<K>;
    readonly started: boolean;
    readonly nextTrigger: number;
}

export interface State<R extends object, K extends string> {
    readonly clock: Clock<K>;
    readonly round: R;
}

export function reportStart(
    battle: BattleState,
    _host: Ref<Unit>,
    self: Execution<State<object, string>>,
): BattleState {
    return reportAction(battle, self, self.state.clock.timing.timeFactor);
}

export interface Prepared<R extends object, K extends string> {
    readonly timing: Timing<K>;
    readonly round: R;
}

export interface Program<
    P extends object,
    R extends object,
    H extends object,
    K extends string,
> extends ActionSlot<P> {
    readonly onStart?: ExecutionCallback<P, State<R, K>, H>;
    readonly onTrigger: (
        ...args: [...Parameters<ExecutionCallback<P, State<R, K>, H>>, trigger: K, index: number]
    ) => BattleState;
    readonly canFinish?: ExecutionCallback<P, State<R, K>, H, boolean>;
    readonly onEnd?: Definition<P, State<R, K>, H>["onEnd"];
}

type Prepare<
    P extends object,
    R extends object,
    H extends object,
    K extends string,
    T,
> = ActionCallback<P, State<R, K>, H, Result<(Prepared<R, K> & { readonly timing: T }) | null>>;

export type TimedDefinition<
    P extends object,
    R extends object,
    H extends object,
    K extends string,
> = Program<P, R, H, K> &
    (
        | {
              readonly scalePeriod: null;
              readonly prepare: Prepare<P, R, H, K, FixedTiming<K>>;
          }
        | {
              readonly scalePeriod: (
                  battle: BattleState,
                  unit: Unit & ActionCapability & H,
              ) => number;
              readonly prepare: Prepare<P, R, H, K, Timing<K>>;
          }
    );

export function create<P extends object, R extends object, H extends object, K extends string>(
    definition: TimedDefinition<P, R, H, K>,
): Definition<P, State<R, K>, H> {
    return {
        id: definition.id,
        normalAttack: definition.normalAttack,
        applyWay: definition.applyWay,
        period: definition.period,
        initialize: definition.initialize,
        prepare(battle, host, self) {
            const prepared = definition.prepare(battle, host, self);
            battle = prepared.state;
            const unit = host.get(battle);
            if (
                prepared.value === null ||
                unit?.lifecycle !== "ACTIVE" ||
                actions.ref(self).get(battle) === undefined
            ) {
                return { state: battle, value: null };
            }

            const { timing, round } = prepared.value;
            timeline.validate(timing);
            const sampled =
                timing.type === "FIXED"
                    ? timeline.sample(timing, battle.tick)
                    : timeline.sample(timing, definition.scalePeriod!(battle, unit), battle.tick);

            return {
                state: battle,
                value: {
                    clock: { timing: sampled, started: false, nextTrigger: 0 },
                    round,
                },
            };
        },
        onTick(battle, host, self, action) {
            const identity = actions.ref(self);
            if (!self.state.clock.started) {
                battle = actions.setExecutionState(battle, identity, {
                    ...self.state,
                    clock: { ...self.state.clock, started: true },
                });
                battle =
                    definition.onStart?.(battle, host, identity.get(battle)!, action) ?? battle;
            }

            for (;;) {
                const current = identity.get(battle);
                if (current?.lifecycle !== "ACTIVE") {
                    return battle;
                }

                const unit = host.get(battle);
                if (unit?.lifecycle !== "ACTIVE") {
                    return actions.cancel(battle, identity, "SOURCE_ABSENT");
                }

                const { clock } = current.state;
                const { timing, nextTrigger } = clock;
                const beginUntilTick = timing.beginUntilTick;

                if (beginUntilTick !== null) {
                    if (battle.tick < beginUntilTick) {
                        return battle;
                    }

                    const body = timeline.advance(
                        timing,
                        definition.scalePeriod!(battle, unit),
                        current.startedAtTick,
                        battle.tick,
                    );
                    battle = actions.setExecutionState(battle, identity, {
                        ...current.state,
                        clock: { ...clock, timing: body },
                    });
                    battle = emitContentEvent(battle, actionBodyStarted, {
                        execution: identity,
                        actionId: definition.id,
                        normalAttack: definition.normalAttack,
                        timeFactor: body.timeFactor,
                    });
                    continue;
                }

                const schedule = timing.schedule!;
                const trigger = schedule[nextTrigger];

                if (trigger === undefined) {
                    return timing.finishAtTick !== null &&
                        battle.tick >= timing.finishAtTick &&
                        (definition.canFinish?.(battle, host, current, action) ?? true)
                        ? actions.finish(battle, identity)
                        : battle;
                }
                if (battle.tick < trigger.atTick) {
                    return battle;
                }

                battle = actions.setExecutionState(battle, identity, {
                    ...current.state,
                    clock: {
                        ...clock,
                        nextTrigger: nextTrigger + 1,
                        timing:
                            nextTrigger + 1 === schedule.length
                                ? timeline.enterTail(timing, current.startedAtTick, battle.tick)
                                : timing,
                    },
                });

                battle = definition.onTrigger(
                    battle,
                    host,
                    identity.get(battle)!,
                    action,
                    trigger.type,
                    nextTrigger,
                );
            }
        },
        ...(definition.onEnd === undefined ? {} : { onEnd: definition.onEnd }),
    };
}
