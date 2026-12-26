import type { State as BattleState } from "../../../core/battle/index.js";
import { inLayers } from "../../../core/battle/targeting/index.js";
import { ref, type Ref } from "../../../core/common/ref.js";
import * as effects from "../../../core/effect/index.js";
import { side } from "../../../core/unit/capability/classification/index.js";
import { living } from "../../../core/unit/capability/vitality/index.js";
import { remove, type Unit } from "../../../core/unit/index.js";
import { contactAura } from "../../common/aura.js";
import { auraOnEntry, circle } from "../common/aura.js";

export const soul: effects.Definition<object, Unit> = {
    id: "soul-vortex/soul",
    group: null,
    initialize: () => ({}),
};

const stored: effects.StackDefinition<object, Unit> = {
    id: "soul-vortex/stored",
    group: {
        id: "soul-vortex/stored",
        type: "STACK",
        merge: (current) => current + 1,
        maxCount: 3,
        maxEffectiveCount: null,
        refreshAtMax: false,
        expirationPolicy: "END",
    },
    initialize: () => ({}),
};

function reserves(battle: BattleState, host: Ref<Unit>) {
    const effect = effects
        .forHost(battle, host)
        .find((e) => e.definition === stored && e.lifecycle === "ACTIVE");

    return effect && effects.hasStack(effect) ? effect : undefined;
}

export function soulCount(battle: BattleState, host: Ref<Unit>) {
    return reserves(battle, host)?.stackCount ?? 0;
}

export function consumeSouls(battle: BattleState, host: Ref<Unit>, amount: 1 | "ALL") {
    const effect = reserves(battle, host);
    if (effect === undefined) {
        return battle;
    }

    return amount === "ALL"
        ? effects.remove(battle, ref(effect))
        : effects.decreaseStack(battle, ref(effect), 1);
}

function mark(battle: BattleState, target: Ref<Unit>) {
    return effects
        .forHost(battle, target)
        .find((effect) => effect.definition === soul && effect.lifecycle === "ACTIVE");
}

const contact: effects.Definition<object, Unit> = {
    id: "soul-vortex/capture",
    group: null,
    initialize: () => ({}),
    onEnable(battle, self) {
        const host = self.source;
        if (host === null || soulCount(battle, host) >= 3) {
            return battle;
        }

        const marker = mark(battle, self.ref.host);
        if (!marker) {
            return battle;
        }

        // Storing a soul can synchronously bring another collector into range.
        battle = effects.setEnabled(battle, ref(marker), false);
        const result = effects.install(battle, host, stored, {
            stackCount: 1,
            source: host,
            scopes: [],
            expiration: { type: "INFINITE" },
            enabled: true,
            resistable: false,
            durable: false,
        });

        const stack = result.value;
        if (stack === null) {
            return effects.setEnabled(result.state, ref(marker), true);
        }
        if (
            stack.get(result.state)?.lifecycle !== "ACTIVE" ||
            self.ref.host.get(result.state)?.lifecycle !== "ACTIVE"
        ) {
            battle = effects.decreaseStack(result.state, stack, 1);

            return effects.setEnabled(battle, ref(marker), true);
        }

        return remove(result.state, self.ref.host, { reason: "DEATH", killer: host });
    },
};

export const captureSoul = auraOnEntry(
    contactAura(
        "soul-vortex/collection",
        contact,
        circle(0.25),
        (battle, source, target): target is Unit =>
            side(source.side.value)(target) &&
            living(target) &&
            inLayers(["GROUND"])(target) &&
            mark(battle, ref(target)) !== undefined,
    ),
);
