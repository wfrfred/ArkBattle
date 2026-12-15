import type { State as BattleState } from "../../../../../core/battle/index.js";
import { decrease } from "../../../../../core/battle/resource/hp/index.js";
import * as targeting from "../../../../../core/battle/targeting/index.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import * as effects from "../../../../../core/effect/index.js";
import { fromTiles } from "../../../../../core/geometry/range.js";
import { Hooks } from "../../../../../core/hook.js";
import { hasProfession, side } from "../../../../../core/unit/capability/classification/index.js";
import {
    hasOffense,
    setAttackContribution,
} from "../../../../../core/unit/capability/offense/index.js";
import { hasSkill } from "../../../../../core/unit/capability/skill/index.js";
import { allowsRestrictions } from "../../../../../core/unit/capability/targetable/capability.js";
import { living, type Vitality } from "../../../../../core/unit/capability/vitality/index.js";
import {
    all,
    compose,
    entered,
    ref,
    removeHook,
    setHook,
    update,
    type Unit,
} from "../../../../../core/unit/index.js";
import { contactAura, type ContactAuraEffect } from "../../../../common/aura.js";
import type { Parameters } from "./parameters.js";
import type { recovery } from "./s2.js";

function protection(reduction: number): effects.Definition<object, Unit & Vitality> {
    return {
        id: "vina-victoria/protection",
        group: null,
        initialize: () => ({}),
        onEnable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                setHook(decrease.receiving, {
                    id: `@effect/${self.id}/physical`,
                    priority: 0,
                    invoke(battle, context, pending) {
                        if (
                            pending.type !== "NORMAL" ||
                            context.type !== "DAMAGE" ||
                            context.basis.type !== "PHYSICAL" ||
                            context.request.nature === "LOSS"
                        ) {
                            return { state: battle, value: pending };
                        }

                        return {
                            state: battle,
                            value: { ...pending, amount: pending.amount * (1 - reduction) },
                        };
                    },
                }),
            ),
        onDisable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                removeHook(decrease.receiving, `@effect/${self.id}/physical`),
            ),
    };
}

function activeAllies(battle: BattleState, field: ContactAuraEffect<Unit> | undefined) {
    if (field?.lifecycle !== "ACTIVE") {
        return 0;
    }

    let count = 0;

    for (const child of field.state.contacts.values()) {
        if (child?.get(battle)?.lifecycle === "ACTIVE") {
            count++;
        }
    }

    return count;
}

export function createAura(
    aura: Parameters["aura"],
    area: Parameters["area"],
    recoveryBonus: ReturnType<typeof recovery> | null,
) {
    if (aura === null) {
        return Hooks.empty();
    }

    const id = "vina-victoria/sigh-of-kings";
    const protect = protection(aura.reduction);
    const range = fromTiles(area, "RIGHT");
    const field = contactAura(
        id,
        protect,
        (battle, source: Unit) =>
            all(battle)
                .filter(side("ALLY"))
                .filter((target) => ref(target) !== ref(source))
                .filter(targeting.inRange(source.position, range)),
        (battle, source, target): target is Unit & Vitality =>
            living(target) &&
            hasProfession(target) &&
            target.definition.profession.base !== "TRAP" &&
            targeting.inLayers(["GROUND"])(target) &&
            targeting.inCategories(["DEFAULT", "DEVICE"])(target) &&
            allowsRestrictions(battle, source)(target),
    );

    return Hooks.empty().set(entered, {
        id,
        priority: 0,
        invoke(battle, self) {
            if (!living(self) || !hasOffense(self) || !hasSkill(self)) {
                return { state: battle, value: undefined };
            }

            const host = ref(self);
            const initial: effects.Initial = {
                source: host,
                scopes: [],
                expiration: { type: "INFINITE" },
                resistable: false,
                durable: false,
                enabled: true,
            };
            battle = effects.install(battle, host, protect, initial).state;
            const installed = effects.install(battle, host, field, initial);
            battle = installed.state;
            const parent = installed.value;
            if (parent === null || host.get(battle)?.lifecycle !== "ACTIVE") {
                return { state: battle, value: undefined };
            }

            const count = (battle: BattleState) =>
                activeAllies(battle, effects.get(battle, parent, field));
            const attack = setAttackContribution({
                id,
                group: null,
                value: (battle) => [modifier({ multiplier: aura.attack * count(battle) })],
            });
            const bonus = recoveryBonus === null ? attack : compose(attack, recoveryBonus(count));

            return { state: update(battle, host, bonus), value: undefined };
        },
    });
}
