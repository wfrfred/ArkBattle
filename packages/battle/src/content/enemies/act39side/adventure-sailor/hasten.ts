import { create as modifier } from "../../../../core/common/modifier.js";
import * as effects from "../../../../core/effect/index.js";
import { secondsToTicks } from "../../../../core/tick.js";
import * as locomotion from "../../../../core/unit/capability/locomotion/index.js";
import { ref, update, type Unit } from "../../../../core/unit/index.js";
import { periodicPassive } from "../../common/periodic.js";

export const releasedPassenger: effects.Definition<object, Unit> = {
    id: "cnnon/released-passenger",
    group: null,
    initialize: () => ({}),
};

export function hasten(scale: number, durationTicks: number) {
    const id = "adventure-sailor/hasten";
    const speed = locomotion.setSpeedContribution({
        id,
        group: null,
        value: [modifier({ finalScaler: scale })],
    });
    const clear = locomotion.removeSpeedContribution(id);
    const boost: effects.Definition<object, Unit & locomotion.Locomotion> = {
        id,
        group: { id, type: "EXTEND" },
        initialize: () => ({}),
        onEnable: (battle, self) => update(battle, self.ref.host, speed),
        onDisable: (battle, self) => update(battle, self.ref.host, clear),
    };

    return periodicPassive(
        "adventure-sailor/check-release",
        secondsToTicks(0.3),
        (battle, owner) => {
            const host = ref(owner);
            const released = effects
                .forHost(battle, host)
                .find(
                    (effect) =>
                        effect.definition === releasedPassenger && effect.lifecycle === "ACTIVE",
                );
            if (released === undefined) {
                return battle;
            }

            battle = effects.remove(battle, effects.ref(released), "CONSUMED");
            const sailor = host.get(battle);
            if (sailor?.lifecycle !== "ACTIVE" || !locomotion.hasLocomotion(sailor)) {
                return battle;
            }

            return effects.install(battle, ref(sailor), boost, {
                source: host,
                scopes: [],
                expiration: effects.duration(durationTicks),
                enabled: true,
                resistable: false,
                durable: false,
            }).state;
        },
    );
}
