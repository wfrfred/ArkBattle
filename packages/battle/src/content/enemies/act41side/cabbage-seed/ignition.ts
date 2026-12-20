import * as effects from "../../../../core/effect/index.js";
import { disarm, forceDisarm, palsying } from "../../../../core/effects/abnormal/index.js";
import { hasEffectiveEffect } from "../../../../core/effects/abnormal/rules.js";
import { Hooks } from "../../../../core/hook.js";
import * as actions from "../../../../core/unit/capability/action/index.js";
import { entered, ref, update, type Unit } from "../../../../core/unit/index.js";
import { reportAction } from "../../../common/actions/event.js";
import { burnMark, canBurn } from "../../mechanics/ignition.js";
import { onFire } from "./projectile.js";

export function ignition(scale: number) {
    const ignite = onFire(scale);
    const cast: actions.Definition = {
        id: "onfire",
        normalAttack: false,
        applyWay: "NONE",
        period: { type: "TIME_RATE", mode: "DELTA", ticks: 0 },
        initialize: (state) => ({ state, value: {} }),
        prepare: (state) => ({ state, value: {} }),
        onStart(battle, host, self) {
            battle = reportAction(battle, self);
            battle = actions.cancelForUnit(
                battle,
                host,
                "IGNITION",
                (_state, context) => context.definition.normalAttack,
            );

            for (const flag of [disarm, forceDisarm]) {
                if (ref(self).get(battle)?.lifecycle !== "ACTIVE") {
                    break;
                }

                battle = effects.install(battle, host, flag, {
                    source: host,
                    scopes: [ref(self)],
                    expiration: { type: "INFINITE" },
                    enabled: true,
                    durable: false,
                    resistable: false,
                }).state;
            }

            return battle;
        },
        onTick: (battle, _host, self) =>
            battle.tick >= self.startedAtTick + 20 ? actions.finish(battle, ref(self)) : battle,
        onEnd(battle, host) {
            const owner = host.get(battle);
            if (owner?.lifecycle !== "ACTIVE") {
                return battle;
            }

            battle = actions.clearCooldown(battle, ref(owner.action.actions.get("normal-attack")!));

            return update(battle, host, ignite);
        },
    };
    const listener: effects.Definition<{ next: number }, Unit & actions.ActionCapability> = {
        id: canBurn,
        group: null,
        initialize: (battle) => ({ next: battle.tick + 6 }),
        onTick(battle, self) {
            if (battle.tick < self.state.next) {
                return battle;
            }

            const host = self.ref.host;
            if (!hasEffectiveEffect(battle, host, burnMark)) {
                return effects.setState(battle, ref(self), { next: battle.tick + 6 });
            }

            const action = host.get(battle)!.action.actions.get(cast)!;
            battle = effects.remove(battle, ref(self));
            battle = effects.removeMatching(
                battle,
                host,
                (e) => e.definition.id === palsying.id,
                "IGNITION",
            );
            const started = actions.start(battle, ref(action));
            if (started.value !== null) {
                return actions.advance(started.state, started.value);
            }

            return host.get(started.state)?.lifecycle === "ACTIVE"
                ? update(started.state, host, ignite)
                : started.state;
        },
    };
    const hooks = Hooks.empty().set(entered, {
        id: canBurn,
        priority: 0,
        invoke(battle, self) {
            if (actions.hasAction(self)) {
                const host = ref(self);
                battle = effects.install(battle, host, listener, {
                    source: host,
                    scopes: [],
                    expiration: { type: "INFINITE" },
                    enabled: true,
                    durable: true,
                    resistable: false,
                }).state;
            }

            return { state: battle, value: undefined };
        },
    });

    return { cast, hooks };
}
