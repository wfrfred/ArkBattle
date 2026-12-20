import * as effects from "../../../../core/effect/index.js";
import { stun, suppressWhile } from "../../../../core/effects/abnormal/index.js";
import { Hooks } from "../../../../core/hook.js";
import * as action from "../../../../core/unit/capability/action/index.js";
import * as layer from "../../../../core/unit/capability/layer/index.js";
import { shiftable, type Shiftable } from "../../../../core/unit/capability/shifting/index.js";
import { compose, entered, ref, update, type Unit } from "../../../../core/unit/index.js";
import { reportAction } from "../../../common/actions/event.js";

type Host = Unit & layer.Layer & Shiftable & action.ActionCapability;

const id = "sea-skimmer/flight";
const airborne: effects.Definition<object, Host> = {
    id,
    group: null,
    initialize: () => ({}),
    onEnable: (battle, self) =>
        update(
            battle,
            self.ref.host,
            compose(
                layer.setContribution({ id, group: { id: "layer", priority: 0 }, value: "AIR" }),
                shiftable.setRestriction({ id, group: null, value: { allows: () => false } }),
            ),
        ),
    onDisable(battle, self) {
        const host = self.ref.host;
        battle = update(
            battle,
            host,
            compose(layer.removeContribution(id), shiftable.removeRestriction(id)),
        );

        if (host.get(battle)?.lifecycle !== "ACTIVE" || self.lifecycle === "ENDING") {
            return battle;
        }

        // The normal mode has no Fly ability to resume after the control expires.
        battle = effects.remove(battle, ref(self), "MODE_CHANGED");
        battle = action.cancelForUnit(battle, host, "MODE_CHANGED");

        return effects.install(battle, host, stun, {
            source: host,
            scopes: [],
            expiration: effects.duration(15),
            enabled: true,
            resistable: true,
            durable: false,
        }).state;
    },
};

export const flight = suppressWhile(airborne, ["STUN", "FROZEN", "GROUND_BOUND"]);

export const takeOff = Hooks.empty().set(entered, {
    id,
    priority: 0,
    invoke(battle, self) {
        if (layer.hasLayer(self) && shiftable.hasShiftable(self) && action.hasAction(self)) {
            const host = ref(self);
            battle = effects.install(battle, host, flight, {
                source: host,
                scopes: [],
                expiration: { type: "INFINITE" },
                enabled: true,
                resistable: false,
                durable: true,
            }).state;
        }

        return { state: battle, value: undefined };
    },
});

export const recovery: action.Definition<{ spent: boolean }> = {
    id: "RecoverAnim",
    normalAttack: false,
    applyWay: "NONE",
    period: { type: "FIXED", ticks: 0 },
    initialize: (state) => ({ state, value: { spent: false } }),
    prepare: (state, _host, self) => ({ state, value: self.state.spent ? null : {} }),
    onStart(battle, _host, self, ability) {
        battle = reportAction(battle, self);

        return action.setState(battle, ability, { spent: true });
    },
    onTick: (battle, _host, self) =>
        battle.tick - self.startedAtTick >= 20 ? action.finish(battle, ref(self)) : battle,
};
