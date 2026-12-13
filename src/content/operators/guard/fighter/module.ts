import type { State } from "../../../../core/battle/index.js";
import { create as modifier } from "../../../../core/common/modifier.js";
import {
    install,
    type Definition,
    type Effect,
    ref,
    setState,
} from "../../../../core/effect/index.js";
import { entered, update, type Unit } from "../../../../core/unit/index.js";
import { Hooks } from "../../../../core/hook.js";
import * as actions from "../../../../core/unit/capability/action/index.js";
import {
    hpRatio,
    hasVitality,
    type Vitality,
} from "../../../../core/unit/capability/vitality/index.js";

type Host = Unit & actions.ActionCapability & Vitality;

interface Threshold {
    readonly boosted: boolean;
}

export function createModuleY(attackSpeed: number): Definition<Threshold, Host> {
    const id = "fighter/module-y";
    const boost = actions.setSpeedContribution({
        id,
        group: null,
        value: [modifier({ addition: attackSpeed })],
    });
    const clear = actions.removeSpeedContribution(id);

    function refresh(battle: State, self: Effect<Threshold, Host>) {
        const boosted = hpRatio(self.ref.host.get(battle)!) >= 0.5;
        if (boosted === self.state.boosted) {
            return battle;
        }

        return update(
            setState(battle, ref(self), { boosted }),
            self.ref.host,
            boosted ? boost : clear,
        );
    }

    return {
        id,
        group: null,
        initialize: () => ({ boosted: false }),
        onEnable: refresh,
        onTick: refresh,
        onDisable: (battle, self) =>
            update(setState(battle, ref(self), { boosted: false }), self.ref.host, clear),
    };
}

export function moduleYHooks(speed: number | null) {
    if (speed === null) {
        return Hooks.empty();
    }

    const bonus = createModuleY(speed);

    return Hooks.empty().set(entered, {
        id: bonus.id,
        priority: 0,
        invoke(battle, unit) {
            if (hasVitality(unit) && actions.hasAction(unit)) {
                battle = install(battle, ref(unit), bonus, {
                    source: ref(unit),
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
}
