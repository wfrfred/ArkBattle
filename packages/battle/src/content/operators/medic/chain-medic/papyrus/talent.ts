import { ref } from "../../../../../core/common/ref.js";
import {
    composeEffect,
    componentsOf,
    duration,
    forHost,
    install,
    remove,
    type Definition,
} from "../../../../../core/effect/index.js";
import { barrier, isBarrier } from "../../../../../core/effects/protection/index.js";
import { hasProfession } from "../../../../../core/unit/capability/classification/index.js";
import type { Attachment } from "../projectile.js";
import type { Target } from "../targeting.js";
import type { Parameters } from "./parameters.js";

const parent: Definition<object, Target> = {
    id: "papyrus/healing-barrier",
    group: null,
    initialize: () => ({}),
};

export function attachment(talent: Parameters["talent"], shieldScale: number): Attachment {
    return (battle, source, target, attack) => {
        const unit = target.get(battle);
        if (
            unit === undefined ||
            !hasProfession(unit) ||
            unit.definition.profession.base === "TOKEN" ||
            unit.definition.profession.base === "TRAP"
        ) {
            return battle;
        }

        const existing = forHost(battle, target).find(
            (effect) => effect.definition.id === parent.id && effect.lifecycle !== "ENDING",
        );
        let amount = attack * talent.scale * shieldScale;

        if (existing !== undefined) {
            const reference = ref(existing);
            const component = componentsOf(battle, reference)
                .filter(isBarrier)
                .find(() => true);
            amount = Math.max(amount, component?.state.amount ?? 0);
            battle = remove(battle, reference, "REPLACED");
        }

        return install(battle, target, composeEffect(parent, [barrier(amount)]), {
            source,
            enabled: true,
            scopes: [],
            resistable: false,
            durable: false,
            expiration: duration(talent.durationTicks),
        }).state;
    };
}
