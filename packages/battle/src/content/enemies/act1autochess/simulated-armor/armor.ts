import * as effects from "../../../../core/effect/index.js";
import { blockFree, selfBind } from "../../../../core/effects/abnormal/index.js";
import { receivingEffect } from "../../../../core/effects/damage-receiving.js";
import { undead } from "../../../../core/effects/protection/index.js";
import { Hooks } from "../../../../core/hook.js";
import { secondsToTicks } from "../../../../core/tick.js";
import { hasVitality, hpRatio } from "../../../../core/unit/capability/vitality/index.js";
import { entered, ref, type Unit } from "../../../../core/unit/index.js";
import { periodicPassive } from "../../common/periodic.js";
import type { Parameters } from "./parameters.js";

const stationary = effects.composeEffect(selfBind, [blockFree]);

function initial(owner: Unit): effects.Initial {
    return {
        source: ref(owner),
        scopes: [],
        expiration: { type: "INFINITE" },
        enabled: true,
        resistable: false,
        durable: false,
    };
}

const passive = Hooks.empty().set(entered, {
    id: "simulated-armor/passive",
    priority: 0,
    invoke(battle, self) {
        if (hasVitality(self)) {
            const host = ref(self);
            battle = effects.install(battle, host, stationary, initial(self)).state;
            battle = effects.install(battle, host, undead, initial(self)).state;
        }

        return { state: battle, value: undefined };
    },
});

export function armor({ threshold, reduction }: Parameters) {
    const core = receivingEffect(
        "simulated-armor/core",
        { id: "acstmk_t_1[core]", type: "UNIQUE" },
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
    const check = periodicPassive("simulated-armor/check", secondsToTicks(0.3), (battle, owner) => {
        if (!hasVitality(owner)) {
            return battle;
        }

        const host = ref(owner);
        const active = effects.forHost(battle, host).find((effect) => effect.definition === core);
        if (hpRatio(owner) < threshold) {
            return active ? battle : effects.install(battle, host, core, initial(owner)).state;
        }

        return active ? effects.remove(battle, ref(active), "RECOVERED") : battle;
    });

    return passive.merge(check);
}
