import type { State as BattleState } from "../../../../core/battle/index.js";
import { ref, type Ref } from "../../../../core/common/ref.js";
import * as actions from "../../../../core/unit/capability/action/index.js";
import { allows } from "../../../../core/restriction.js";
import { reportAction } from "../../../common/actions/event.js";
import * as timed from "../../../common/actions/timed.js";
import type { Operator } from "../../common/unit.js";
import { targets } from "./targeting.js";

export interface Parameters {
    readonly capacity: number;
    readonly extraOnEmpty: number;
    readonly scale: number;
}

type Mode = "ATTACK" | "RELOAD_ATTACK" | "REPLACEMENT" | "RELOAD";

interface Magazine {
    readonly count: number;
    readonly session: Mode | null;
    readonly reloadFlagUntil: number | null;
}

type Hunter = Operator & actions.ActionCapability;

const reloadTicks = 48;

export function createMagazine<H extends Hunter>({ capacity, extraOnEmpty }: Parameters) {
    const reload: actions.Definition<Magazine, timed.State<object, "LOAD">, H> = timed.create<
        Magazine,
        object,
        H,
        "LOAD"
    >({
        id: "hunter/reload",
        normalAttack: true,
        applyWay: "NONE",
        period: { type: "FIXED", ticks: reloadTicks },
        initialize: (battle) => ({
            state: battle,
            value: { count: capacity, session: null, reloadFlagUntil: null },
        }),
        scalePeriod: null,
        prepare(battle, host, self) {
            return {
                state: battle,
                value:
                    available(battle, host.get(battle)!) &&
                    self.state.count < capacity &&
                    (self.state.count === 0 || targets(battle, host.get(battle)!).length === 0)
                        ? {
                              timing: {
                                  type: "FIXED",
                                  durationTicks: reloadTicks,
                                  triggers: [{ type: "LOAD", offsetTicks: reloadTicks }],
                              },
                              round: {},
                          }
                        : null,
            };
        },
        onStart(battle, host, self) {
            const variant = continues(host.get(battle)!, "RELOAD") ? "RELOAD_NEXT" : "RELOAD";

            return enter(reportAction(battle, self, 1, variant), host, "RELOAD");
        },
        onTrigger(battle, _host, _self, action) {
            const state = action.get(battle)!.state;

            return actions.setState(battle, action, {
                ...state,
                count: Math.min(capacity, state.count + 1 + (state.count === 0 ? extraOnEmpty : 0)),
            });
        },
        onEnd(battle, _host, _self, action, end) {
            const state = action.get(battle)!.state;

            return actions.setState(battle, action, {
                ...state,
                session: end.type === "FINISHED" ? "RELOAD" : null,
                reloadFlagUntil: battle.tick + 6,
            });
        },
    });

    function current(self: Hunter) {
        return self.action.actions.get(reload)!;
    }

    function available(battle: BattleState, self: Hunter): boolean {
        return !self.action.actions
            .values()
            .some((a) => a.execution !== null || a.cooldown.readyAtTick > battle.tick);
    }

    function canShoot(battle: BattleState, self: Hunter): boolean {
        return current(self).state.count > 0 && targets(battle, self).length > 0;
    }

    function normalMode(battle: BattleState, self: Hunter): "ATTACK" | "RELOAD_ATTACK" {
        const { session, reloadFlagUntil } = current(self).state;

        return session === "RELOAD_ATTACK" ||
            (reloadFlagUntil !== null && battle.tick < reloadFlagUntil)
            ? "RELOAD_ATTACK"
            : "ATTACK";
    }

    function continues(self: Hunter, mode: Mode): boolean {
        return current(self).state.session === mode;
    }

    function enter(battle: BattleState, host: Ref<Hunter>, mode: Mode) {
        const action = current(host.get(battle)!);

        return actions.setState(battle, ref(action), {
            ...action.state,
            session: mode,
            reloadFlagUntil: null,
        });
    }

    function consume(battle: BattleState, host: Ref<Hunter>) {
        const action = current(host.get(battle)!);

        return actions.setState(battle, ref(action), {
            ...action.state,
            count: action.state.count - 1,
        });
    }

    function leave(battle: BattleState, host: Ref<Hunter>) {
        const action = current(host.get(battle)!);

        return actions.setState(battle, ref(action), {
            ...action.state,
            session: null,
            reloadFlagUntil: null,
        });
    }

    function select<P extends object, E extends object>(shoot: actions.Definition<P, E, H>) {
        return (battle: BattleState, self: H) => {
            // Both alternatives share one opportunity, even after an interrupted round.
            if (!available(battle, self)) {
                return { state: battle, value: [] };
            }

            const action = current(self);
            const candidate = canShoot(battle, self) ? shoot : null;
            const selected = candidate ?? (action.state.count < capacity ? reload : null);

            if (
                selected !== null &&
                allows(battle, { self, definition: selected }, self.action.restrictions)
            ) {
                return { state: battle, value: [selected.id] };
            }

            const { session, reloadFlagUntil } = action.state;
            const remainingFlag =
                reloadFlagUntil !== null && reloadFlagUntil > battle.tick ? reloadFlagUntil : null;

            return {
                state:
                    session === null && reloadFlagUntil === remainingFlag
                        ? battle
                        : actions.setState(battle, ref(action), {
                              ...action.state,
                              session: null,
                              reloadFlagUntil: remainingFlag,
                          }),
                value: [],
            };
        };
    }

    return { reload, available, canShoot, normalMode, continues, enter, consume, leave, select };
}

export type Program<H extends Hunter> = ReturnType<typeof createMagazine<H>>;
