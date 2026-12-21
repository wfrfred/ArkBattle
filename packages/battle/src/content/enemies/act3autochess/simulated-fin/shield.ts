import type { State as BattleState } from "../../../../core/battle/index.js";
import type { Ref } from "../../../../core/common/ref.js";
import * as effects from "../../../../core/effect/index.js";
import { receivingEffect } from "../../../../core/effects/damage-receiving.js";
import * as actions from "../../../../core/unit/capability/action/index.js";
import { blockable, type Blockable } from "../../../../core/unit/capability/blocking/index.js";
import { isPresent } from "../../../../core/unit/capability/presence/index.js";
import { ref, type Unit } from "../../../../core/unit/index.js";
import { create, reportStart } from "../../../common/actions/timed.js";
import { periodicPassive } from "../../common/periodic.js";
import type { SimulatedFin } from "./unit.js";

const power: effects.Definition<object, Unit> = {
    id: "simulated-fin/power-atk",
    group: { id: "aceel[power-atk]", type: "UNIQUE" },
    initialize: () => ({}),
};

export function powered(battle: BattleState, host: Ref<Unit>) {
    return effects
        .forHost(battle, host)
        .find((effect) => effect.definition === power && effect.lifecycle === "ACTIVE");
}

function initial(source: Ref<Unit>): effects.Initial {
    return {
        source,
        scopes: [],
        enabled: true,
        expiration: { type: "INFINITE" },
        resistable: false,
        durable: false,
    };
}

export function shield(reduction: number) {
    const protection = receivingEffect(
        "simulated-fin/shield",
        { id: "aceel[shield]", type: "UNIQUE" },
        () => ({}),
        0,
        (state, _self, { basis }, pending) => ({
            state,
            value:
                pending.type === "NORMAL" && (basis.type === "PHYSICAL" || basis.type === "ARTS")
                    ? { ...pending, amount: pending.amount * (1 - reduction) }
                    : pending,
        }),
    );

    function current(battle: BattleState, host: Ref<Unit>) {
        return effects
            .forHost(battle, host)
            .find((effect) => effect.definition === protection && effect.lifecycle === "ACTIVE");
    }

    function breakShield(battle: BattleState, host: Ref<Unit & Blockable>) {
        const active = current(battle, host);
        if (!active || !host.get(battle)?.blockable.relation) {
            return battle;
        }

        battle = effects.remove(battle, ref(active), "BLOCKED");

        return host.get(battle)?.lifecycle === "ACTIVE"
            ? effects.install(battle, host, power, initial(host)).state
            : battle;
    }

    const action = create<object, object, SimulatedFin, "SHIELD">({
        id: "ShieldGen",
        normalAttack: false,
        applyWay: "NONE",
        period: { type: "FIXED", ticks: 0 },
        scalePeriod: (_battle, owner) => actions.resolveAttackPeriod(owner),
        initialize: (state) => ({ state, value: {} }),
        prepare: (state) => ({
            state,
            value: {
                round: {},
                timing: {
                    type: "SCALED",
                    beginTicks: 0,
                    durationTicks: 50,
                    minScale: 0.1,
                    maxScale: 1,
                    triggers: [{ type: "SHIELD", offsetTicks: 26 }],
                },
            },
        }),
        onStart: reportStart,
        onTrigger(battle, host) {
            battle = effects.install(battle, host, protection, initial(host)).state;

            return breakShield(battle, host);
        },
    });

    const hooks = periodicPassive("simulated-fin/shield-provider", 3, (battle, owner) => {
        if (
            !actions.hasAction(owner) ||
            !blockable.hasBlockable(owner) ||
            !isPresent(owner) ||
            owner.blockable.relation ||
            current(battle, ref(owner))
        ) {
            return battle;
        }

        const ability = ref(owner.action.actions.get(action.id)!);
        if (!actions.canStart(battle, ability)) {
            return battle;
        }

        battle = actions.cancelForUnit(battle, ref(owner), action.id);

        return actions.start(battle, ability).state;
    }).set(blockable.acquired, {
        id: "simulated-fin/break-shield",
        priority: 0,
        invoke: (battle, { host }) => ({ state: breakShield(battle, host), value: undefined }),
    });

    return { action, hooks };
}
