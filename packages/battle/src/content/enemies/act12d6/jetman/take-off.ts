import { create as modifier } from "../../../../core/common/modifier.js";
import { advance, periodic, type PeriodicTimer } from "../../../../core/common/timer.js";
import * as effects from "../../../../core/effect/index.js";
import { blockFree, silenceableAction } from "../../../../core/effects/abnormal/index.js";
import { unbalanceImmunity } from "../../../../core/effects/protection/index.js";
import { secondsToTicks } from "../../../../core/tick.js";
import * as action from "../../../../core/unit/capability/action/index.js";
import * as layer from "../../../../core/unit/capability/layer/index.js";
import * as locomotion from "../../../../core/unit/capability/locomotion/index.js";
import { compose, ref, update } from "../../../../core/unit/index.js";
import type { Parameters } from "./parameters.js";
import type { Jetman } from "./unit.js";

const initial = { scopes: [], enabled: true, resistable: false, durable: false } as const;
const slow: effects.Definition<object, Jetman> = {
    id: "jetman/slow",
    group: null,
    initialize: () => ({}),
    onEnable: (battle, self) =>
        update(
            battle,
            self.ref.host,
            locomotion.setSpeedContribution({
                id: self.definition.id,
                group: null,
                value: [modifier({ finalScaler: 0.1 })],
            }),
        ),
    onDisable: (battle, self) =>
        update(battle, self.ref.host, locomotion.removeSpeedContribution(self.definition.id)),
};
const landing = effects.composeEffect({ ...slow, id: "jetman/landing" }, [blockFree]);

const id = "jetman/flight";

export function isFlying(self: Jetman) {
    return self.layer.contributions.some((entry) => entry.id === id);
}

function flight(speedBonus: number) {
    const airborne: effects.Definition<object, Jetman> = {
        id,
        group: null,
        initialize: () => ({}),
        onEnable(battle, self) {
            const host = self.ref.host;
            battle = action.cancelForUnit(
                battle,
                host,
                id,
                (_, { definition }) => definition.normalAttack,
            );

            return update(
                battle,
                host,
                compose(
                    layer.setContribution({
                        id,
                        group: { id: "layer", priority: 0 },
                        value: "AIR",
                    }),
                    locomotion.setSpeedContribution({
                        id,
                        group: null,
                        value: [modifier({ multiplier: speedBonus })],
                    }),
                    action.setRestriction({
                        id,
                        group: null,
                        value: { allows: (_, { definition }) => !definition.normalAttack },
                    }),
                ),
            );
        },
        onDisable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                compose(
                    layer.removeContribution(id),
                    locomotion.removeSpeedContribution(id),
                    action.removeRestriction(id),
                ),
            ),
        onEnd(battle, self, reason) {
            const host = self.ref.host;
            if (reason !== "EXPIRED" || host.get(battle)?.lifecycle !== "ACTIVE") {
                return battle;
            }

            return effects.install(battle, host, landing, {
                ...initial,
                source: host,
                expiration: effects.duration(secondsToTicks(1.333)),
            }).state;
        },
    };

    return effects.composeEffect(airborne, [blockFree, unbalanceImmunity]);
}

export function takeOff({ cooldownTicks, flightTicks, speedBonus }: Parameters) {
    const flying = flight(speedBonus);
    const detector: effects.Definition<PeriodicTimer, Jetman> = {
        id: "jetman/detector",
        group: null,
        initialize: () => periodic(secondsToTicks(0.33)),
        onTick(battle, self) {
            const host = self.ref.host;
            const { timer, triggered } = advance(self.state, 1);
            if (!triggered || host.get(battle)!.blockable.relation === null) {
                return effects.setState(battle, ref(self), timer);
            }

            battle = effects.remove(battle, ref(self), "TAKE_OFF");
            battle = effects.install(battle, host, flying, {
                ...initial,
                source: host,
                expiration: effects.duration(flightTicks),
            }).state;

            return effects.install(battle, host, slow, {
                ...initial,
                source: host,
                expiration: effects.duration(secondsToTicks(1.5)),
            }).state;
        },
    };
    const skill: action.Definition<object, object, Jetman> = {
        id: "take-off",
        normalAttack: false,
        applyWay: "NONE",
        period: { type: "TIME_RATE", mode: "DELTA", ticks: cooldownTicks },
        initialize: (state) => ({ state, value: {} }),
        prepare: (state) => ({ state, value: {} }),
        onStart(battle, host) {
            if (effects.forHost(battle, host).some((effect) => effect.definition === detector)) {
                return battle;
            }

            return effects.install(battle, host, detector, {
                ...initial,
                source: host,
                expiration: { type: "INFINITE" },
            }).state;
        },
        onTick: (battle, _host, self) => action.finish(battle, ref(self)),
    };

    return silenceableAction(skill, "BLOCK_START");
}
