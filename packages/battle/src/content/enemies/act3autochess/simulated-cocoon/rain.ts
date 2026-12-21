import type { State as BattleState } from "../../../../core/battle/index.js";
import * as targeting from "../../../../core/battle/targeting/index.js";
import { create as modifier } from "../../../../core/common/modifier.js";
import type { Ref } from "../../../../core/common/ref.js";
import * as effects from "../../../../core/effect/index.js";
import * as actions from "../../../../core/unit/capability/action/index.js";
import { living } from "../../../../core/unit/capability/vitality/index.js";
import { all, optional, update, type Unit } from "../../../../core/unit/index.js";
import * as timed from "../../../common/actions/timed.js";
import { contactAura } from "../../../common/aura.js";
import { arenaSide } from "../arena.js";
import { candidates, sides } from "./action.js";
import type { Enhanced } from "./parameters.js";
import { poison } from "./poison.js";
import type { SimulatedCocoon } from "./unit.js";

type Side = (typeof sides)[number];

function opposite(side: Side): Side {
    return side === "LEFT" ? "RIGHT" : "LEFT";
}

const ids = {
    LEFT: "simulated-cocoon/rain-left",
    RIGHT: "simulated-cocoon/rain-right",
};

export function rainingSide(battle: BattleState, host: Ref<Unit>): Side | null {
    return (
        sides.find((side) =>
            effects
                .forHost(battle, host)
                .some(
                    (effect) => effect.lifecycle === "ACTIVE" && effect.definition.id === ids[side],
                ),
        ) ?? null
    );
}

function area(side: Side, rain: Enhanced["rain"]) {
    const id = "acspider[sk-poison-area]";
    const debuff = poison(id, { id, type: "DEFAULT", priority: 0 }, rain.power, rain.intervalTicks);

    return contactAura(
        ids[side],
        {
            ...debuff,
            onEnable: (battle, self) =>
                update(
                    battle,
                    self.ref.host,
                    optional(
                        actions.hasAction,
                        actions.setSpeedContribution({
                            id: `@effect/${self.id}/rain`,
                            group: null,
                            value: [modifier({ addition: rain.speed })],
                        }),
                    ),
                ),
            onDisable: (battle, self) =>
                update(
                    battle,
                    self.ref.host,
                    optional(
                        actions.hasAction,
                        actions.removeSpeedContribution(`@effect/${self.id}/rain`),
                    ),
                ),
        },
        (battle, source: SimulatedCocoon) =>
            all(battle)
                .filter(targeting.damage(source, () => true)(battle))
                .filter(targeting.inCategories(["DEFAULT"]))
                .filter(targeting.inLayers(["GROUND", "AIR"]))
                .filter((target) => arenaSide(battle, target.position) === side),
        (_battle, _source, target) => living(target),
    );
}

export function acidRain(rain: Enhanced["rain"]) {
    const areas = { LEFT: area("LEFT", rain), RIGHT: area("RIGHT", rain) };

    return timed.create<{ next: Side }, { side: Side }, SimulatedCocoon, "RAIN">({
        id: "AcidRain",
        normalAttack: false,
        applyWay: "NONE",
        period: { type: "TIME_RATE", mode: "DELTA", ticks: rain.cooldownTicks },
        scalePeriod: null,
        initialize: (state) => ({ state, value: { next: "LEFT" } }),
        prepare(battle, host, self) {
            const owner = host.get(battle)!;
            const { next } = self.state;
            const side = candidates(battle, owner, next).some(() => true) ? next : opposite(next);

            return {
                state: battle,
                value: {
                    round: { side },
                    timing: {
                        type: "FIXED",
                        durationTicks: 55,
                        triggers: [{ type: "RAIN", offsetTicks: 55 }],
                    },
                },
            };
        },
        onStart: timed.reportStart,
        onTrigger(battle, host, self, action) {
            const { side } = self.state.round;
            battle = actions.setState(battle, action, { next: opposite(side) });

            return effects.install(battle, host, areas[side], {
                source: host,
                scopes: [],
                enabled: true,
                resistable: false,
                durable: false,
                expiration: effects.duration(rain.durationTicks),
            }).state;
        },
        onEnd: (battle, _host, _self, action) => actions.resetCooldown(battle, action),
    });
}
