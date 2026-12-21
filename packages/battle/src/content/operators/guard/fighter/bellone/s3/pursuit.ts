import { emitContentEvent, type State } from "../../../../../../core/battle/index.js";
import { ref, type Ref } from "../../../../../../core/common/ref.js";
import * as effects from "../../../../../../core/effect/index.js";
import {
    removing,
    removeHook,
    setHook,
    update,
    type Unit,
} from "../../../../../../core/unit/index.js";
import * as actions from "../../../../../../core/unit/capability/action/index.js";
import { rank } from "../../../../../../core/unit/capability/classification/index.js";
import * as skills from "../../../../../../core/unit/capability/skill/index.js";
import { hasVitality } from "../../../../../../core/unit/capability/vitality/index.js";
import type { Pursuit } from "../card.js";
import type { S3 } from "../parameters.js";
import type { Bellone } from "../unit.js";
import { flightStarted } from "./event.js";
import { move, select } from "./movement.js";

export const flightTicks = 6;

const reselect: effects.Definition<object, Unit> = {
    id: "bellone/reselect",
    group: { id: "bellone/reselect", type: "UNIQUE" },
    initialize: () => ({}),
};
const listener: effects.Definition<object, Unit> = {
    id: "bellone/watch",
    group: { id: "bellone/watch", type: "EXTEND", partition: (_battle, source) => source },
    initialize: () => ({}),
    onEnable(battle, self) {
        return update(
            battle,
            self.ref.host,
            setHook(removing, {
                id: `@effect/${self.id}/watch`,
                priority: 0,
                invoke(battle, { unit, reason }) {
                    const owner = self.source!;
                    if (
                        reason === "DEATH" &&
                        hasVitality(unit) &&
                        unit.vitality.health.hp === 0 &&
                        owner.get(battle)?.lifecycle === "ACTIVE"
                    ) {
                        battle = effects.install(battle, owner, reselect, {
                            source: owner,
                            scopes: [],
                            expiration: { type: "INFINITE" },
                            enabled: true,
                            durable: false,
                            resistable: false,
                        }).state;
                    }

                    return { state: battle, value: undefined };
                },
            }),
        );
    },
    onDisable: (battle, self) =>
        update(battle, self.ref.host, removeHook(removing, `@effect/${self.id}/watch`)),
};

export function watch(ticks: number) {
    const eligible = rank(["ELITE", "BOSS"]);

    return (battle: State, host: Ref<Bellone>, target: Ref<Unit>) => {
        const active = host.get(battle)!.skill.activation;
        if (active?.lifecycle !== "ACTIVE") {
            return battle;
        }
        for (const item of effects.all(battle)) {
            if (item.definition === listener && item.source === host && item.ref.host !== target) {
                battle = effects.remove(battle, ref(item));
            }
        }

        if (!eligible(target.get(battle)!)) {
            return battle;
        }

        return effects.install(battle, target, listener, {
            source: host,
            scopes: [ref(active)],
            expiration: effects.duration(ticks),
            enabled: true,
            durable: false,
            resistable: false,
        }).state;
    };
}

export function beginFlight(
    battle: State,
    host: Ref<Bellone>,
    active: skills.Activation<Pursuit>,
    first: boolean,
) {
    if (!first && !select(battle, host.get(battle)!, active.state)) {
        return battle;
    }

    battle = skills.setActivationState(battle, ref(active), {
        ...active.state,
        flight: { first, tick: battle.tick + flightTicks },
    });
    battle = update(
        battle,
        host,
        actions.setRestriction({
            id: "bellone/flight",
            group: null,
            value: { allows: () => false },
        }),
    );

    battle = actions.cancelForUnit(battle, host, "MODE_CHANGED");

    return host.get(battle)?.lifecycle === "ACTIVE"
        ? emitContentEvent(battle, flightStarted, { host })
        : battle;
}

export function advance(
    battle: State,
    host: Ref<Bellone>,
    active: skills.Activation<Pursuit>,
    skill: S3,
) {
    const { flight, checkAt, idle } = active.state;
    if (flight) {
        return battle.tick >= flight.tick ? move(battle, host, active.state, active) : battle;
    }

    const signal = effects
        .forHost(battle, host)
        .find((e) => e.definition === reselect && e.lifecycle === "ACTIVE");
    if (signal) {
        battle = effects.remove(battle, ref(signal));

        return beginFlight(battle, host, active, false);
    }

    if (battle.tick < checkAt) {
        return battle;
    }

    const count = idle + 1;
    battle = skills.setActivationState(battle, ref(active), {
        ...active.state,
        checkAt: battle.tick + skill.interval,
        idle: count,
    });

    if (count < skill.checks) {
        return battle;
    }

    return beginFlight(battle, host, ref(active).get(battle)!, false);
}
