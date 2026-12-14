import type { State as BattleState } from "../../../core/battle/index.js";
import { create as modifier } from "../../../core/common/modifier.js";
import * as effects from "../../../core/effect/index.js";
import { blockFree } from "../../../core/effects/abnormal/index.js";
import { Hooks } from "../../../core/hook.js";
import * as action from "../../../core/unit/capability/action/index.js";
import { setSpeedContribution } from "../../../core/unit/capability/locomotion/index.js";
import {
    shiftable,
    unbalance,
    type Shiftable,
} from "../../../core/unit/capability/shifting/index.js";
import { compose, ref, removeHook, tick, update, type Unit } from "../../../core/unit/index.js";

type Host = Unit & Shiftable & action.ActionCapability;

export function speedMode(scale: number): action.Definition<object, object, Shiftable> {
    return {
        id: "switch",
        normalAttack: false,
        applyWay: "NONE",
        period: { type: "FIXED", ticks: 0 },
        initialize: (state) => ({ state, value: {} }),
        prepare: (state, host) => ({
            state,
            value: shiftable.isUnbalanced(host.get(state)!) ? null : {},
        }),
        onStart(battle, host) {
            return action.cancelForUnit(
                battle,
                host,
                "SPEED_MODE",
                (_state, context) => context.definition.normalAttack,
            );
        },
        onTick: (battle, _host, self) =>
            battle.tick - self.startedAtTick >= 50 ? action.finish(battle, ref(self)) : battle,
        onEnd(battle, host) {
            if (host.get(battle)?.lifecycle !== "ACTIVE") {
                return battle;
            }

            const id = "frost-featherbeast/speed";
            battle = update(
                battle,
                host,
                compose(
                    setSpeedContribution({
                        id,
                        group: null,
                        value: [modifier({ finalScaler: scale })],
                    }),
                    action.setRestriction({ id, group: null, value: { allows: () => false } }),
                ),
            );

            return effects.install(battle, host, blockFree, {
                source: host,
                scopes: [],
                expiration: { type: "INFINITE" },
                enabled: true,
                resistable: false,
                durable: false,
            }).state;
        },
    };
}

export function afterUnbalance(skill: ReturnType<typeof speedMode>) {
    const id = "frost-featherbeast/after-unbalance";

    function attempt(battle: BattleState, owner: Host) {
        const ability = owner.action.actions.get(skill)!;
        const started = action.start(battle, ref(ability));

        return {
            state:
                started.value === null
                    ? started.state
                    : action.advance(started.state, started.value),
            success: started.value !== null,
        };
    }

    const retry: effects.Definition<{ next: number }, Host> = {
        id: "frost-featherbeast/retry",
        group: null,
        initialize: (battle) => ({ next: battle.tick + 3 }),
        onTick(battle, self) {
            if (battle.tick < self.state.next) {
                return battle;
            }

            const result = attempt(battle, self.ref.host.get(battle)!);

            return result.success
                ? effects.remove(result.state, ref(self))
                : effects.setState(result.state, ref(self), { next: battle.tick + 3 });
        },
    };
    const waiting: effects.Definition<object, Host> = {
        id,
        group: null,
        initialize: () => ({}),
        onEnd(battle, self, reason) {
            const host = self.ref.host;
            const owner = host.get(battle);
            if (reason !== "CANCELLED" || owner?.lifecycle !== "ACTIVE") {
                return battle;
            }

            const result = attempt(battle, owner);

            return result.success
                ? result.state
                : effects.install(result.state, host, retry, {
                      source: host,
                      scopes: [],
                      expiration: { type: "INFINITE" },
                      enabled: true,
                      resistable: false,
                      durable: true,
                  }).state;
        },
    };

    return Hooks.empty().set(tick, {
        id,
        priority: 0,
        invoke(battle, previous) {
            const self = ref(previous).get(battle)!;
            if (
                shiftable.hasShiftable(self) &&
                action.hasAction(self) &&
                self.shiftable.unbalance?.lifecycle === "ACTIVE"
            ) {
                const host = ref(self);
                battle = update(battle, host, removeHook(tick, id));
                battle = effects.install(battle, host, waiting, {
                    source: host,
                    scopes: [unbalance.ref(self.shiftable.unbalance)],
                    expiration: { type: "INFINITE" },
                    enabled: true,
                    resistable: false,
                    durable: true,
                }).state;
            }

            return { state: battle, value: undefined };
        },
    });
}
