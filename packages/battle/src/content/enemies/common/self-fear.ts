import { get } from "../../../core/battlefield/map/map.js";
import { assertNonnegativeNumber } from "../../../core/common/assert.js";
import { secondsToTicks } from "../../../core/tick.js";
import { create as modifier } from "../../../core/common/modifier.js";
import { duration, install, type Definition } from "../../../core/effect/index.js";
import { createFear } from "../../../core/effects/abnormal/index.js";
import { Hooks } from "../../../core/hook.js";
import * as locomotion from "../../../core/unit/capability/locomotion/index.js";
import { hasRoute } from "../../../core/unit/capability/route/index.js";
import { hpRatio, living } from "../../../core/unit/capability/vitality/index.js";
import { ref, removeHook, tick, update, type Unit } from "../../../core/unit/index.js";
import { hole } from "../../terrain/definition.js";
import { value, type Blackboard } from "../../../data/blackboard.js";

const fear = createFear(
    (battle, position) => get(battle.battlefield.map, position, hole) !== undefined,
);

function speedUp(scale: number): Definition<object, Unit & locomotion.Locomotion> {
    const id = "sankta-wing/speed-up";
    const boost = locomotion.setSpeedContribution({
        id,
        group: null,
        value: [modifier({ finalScaler: scale })],
    });
    const clear = locomotion.removeSpeedContribution(id);

    return {
        id,
        group: { id, type: "DEFAULT", priority: -1 },
        initialize: () => ({}),
        onEnable: (battle, self) => update(battle, self.ref.host, boost),
        onDisable: (battle, self) => update(battle, self.ref.host, clear),
    };
}

export function readSelfFear(board: Blackboard) {
    const fearDuration = value(board, "SelfFear.fear");
    const speedDuration = value(board, "SelfFear.speed_duration");
    const speedScale = value(board, "SelfFear.move_speed");
    assertNonnegativeNumber(fearDuration, "SelfFear.fear");
    assertNonnegativeNumber(speedDuration, "SelfFear.speed_duration");
    assertNonnegativeNumber(speedScale, "SelfFear.move_speed");

    return {
        fearTicks: secondsToTicks(fearDuration),
        speedTicks: secondsToTicks(speedDuration),
        speedScale,
    };
}

export function selfFear({
    fearTicks,
    speedTicks,
    speedScale,
}: ReturnType<typeof readSelfFear>): Hooks {
    const id = "sankta-wing/self-fear";
    const speed = speedUp(speedScale);

    return Hooks.empty().set(tick, {
        id,
        priority: 0,
        invoke(battle, previous) {
            const self = ref(previous).get(battle)!;
            if (!living(self) || hpRatio(self) > 0.5 || !hasRoute(self)) {
                return { state: battle, value: undefined };
            }

            const host = ref(self);
            battle = update(battle, host, removeHook(tick, id));
            battle = install(battle, host, speed, {
                source: host,
                scopes: [],
                expiration: duration(speedTicks),
                enabled: true,
                resistable: false,
                durable: false,
            }).state;
            battle = install(battle, host, fear, {
                source: host,
                scopes: [],
                expiration: duration(fearTicks),
                enabled: true,
                resistable: true,
                durable: false,
            }).state;

            return { state: battle, value: undefined };
        },
    });
}
