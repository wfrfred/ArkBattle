import { inCategories, inLayers } from "../../../../../core/battle/targeting/index.js";
import { beforeReceive } from "../../../../../core/battle/resource/hp/damage/index.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import * as effects from "../../../../../core/effect/index.js";
import { isCold, isFrozen, resistance } from "../../../../../core/effects/abnormal/index.js";
import { fragile } from "../../../../../core/effects/damage.js";
import { Hooks } from "../../../../../core/hook.js";
import {
    groupTag,
    hasSide,
    side,
} from "../../../../../core/unit/capability/classification/index.js";
import { hasOccupancy } from "../../../../../core/unit/capability/occupancy/index.js";
import {
    hasOffense,
    setAttackContribution,
    removeAttackContribution,
} from "../../../../../core/unit/capability/offense/index.js";
import { isPresent } from "../../../../../core/unit/capability/presence/index.js";
import { allowsRestrictions } from "../../../../../core/unit/capability/targetable/capability.js";
import { hasRange } from "../../../../../core/unit/capability/range/index.js";
import { living, type Vitality } from "../../../../../core/unit/capability/vitality/index.js";
import * as units from "../../../../../core/unit/index.js";
import { entryAura } from "../../../../common/aura.js";
import { enemyAura } from "../aura.js";
import { recoveryField, moduleOutput } from "../trait.js";
import type { Parameters } from "./parameters.js";

type Target = units.Unit & Vitality;

function iceField(ice: NonNullable<Parameters["ice"]>) {
    const coldGate: effects.Definition<object, Target> = {
        id: "gnosis/cold",
        group: null,
        initialize: () => ({}),
    };
    const frozenGate: effects.Definition<object, Target> = {
        id: "gnosis/frozen",
        group: null,
        initialize: () => ({}),
        canEnable: (battle, self) => isFrozen(battle, self.ref.host),
    };
    const cold = effects.composeEffect(coldGate, [fragile("GENERAL", ice.cold)]);
    const frozen = effects.composeEffect(frozenGate, [fragile("GENERAL", ice.frozen)]);
    const contact: effects.Definition<{ readonly cold: Ref<effects.Effect> | null }, Target> = {
        id: "gnosis/ice-contact",
        group: null,
        initialize: () => ({ cold: null }),
        onEnable(battle, self) {
            const host = self.ref.host;
            const parent = ref(self);
            const initial: effects.Initial = {
                source: self.source,
                scopes: [parent],
                expiration: { type: "INFINITE" },
                enabled: true,
                durable: false,
                resistable: false,
            };
            const { state, value: coldRef } = effects.install(battle, host, cold, {
                ...initial,
                enabled: isCold(battle, host),
            });
            battle = state;

            if (parent.get(battle)?.lifecycle !== "ACTIVE") {
                return battle;
            }

            battle = effects.setState(battle, parent, { cold: coldRef });
            battle = effects.install(battle, host, frozen, initial).state;

            if (parent.get(battle)?.lifecycle !== "ACTIVE") {
                return battle;
            }

            // Cold does not notify other effects on every change. Refresh before the receiving round is fixed.
            return units.update(
                battle,
                host,
                units.setHook(beforeReceive, {
                    id: `@effect/${self.id}/ice`,
                    priority: 0,
                    invoke: (current, _context, pending) => ({
                        state: coldRef
                            ? effects.setEnabled(current, coldRef, isCold(current, host))
                            : current,
                        value: pending,
                    }),
                }),
            );
        },
        onTick: (battle, self) =>
            self.state.cold
                ? effects.setEnabled(battle, self.state.cold, isCold(battle, self.ref.host))
                : battle,
        onDisable: (battle, self) =>
            units.update(
                battle,
                self.ref.host,
                units.removeHook(beforeReceive, `@effect/${self.id}/ice`),
            ),
    };

    return enemyAura("gnosis/ice-field", contact, living);
}

function fellowship(
    talent: NonNullable<Parameters["kjerag"]>,
): effects.Definition<object, units.Unit> {
    const resist = resistance(talent.resistance);
    const kjerag = groupTag("kjerag");
    const ally = side("ALLY");
    const field = entryAura(
        "gnosis/fellowship",
        {
            id: "gnosis/kjerag",
            group: null,
            initialize: () => ({}),
            onInstall(battle, self) {
                return effects.install(battle, self.ref.host, resist, {
                    source: self.source,
                    scopes: [ref(self)],
                    expiration: { type: "INFINITE" },
                    enabled: true,
                    durable: false,
                    resistable: false,
                }).state;
            },
            onEnable: (battle, self) =>
                units.update(
                    battle,
                    self.ref.host,
                    units.optional(
                        hasOffense,
                        setAttackContribution({
                            id: `@effect/${self.id}/attack`,
                            group: null,
                            value: [modifier({ multiplier: talent.attack })],
                        }),
                    ),
                ),
            onDisable: (battle, self) =>
                units.update(
                    battle,
                    self.ref.host,
                    units.optional(
                        hasOffense,
                        removeAttackContribution(`@effect/${self.id}/attack`),
                    ),
                ),
        },
        (battle, source, target): target is units.Unit =>
            ally(target) &&
            kjerag(target) &&
            isPresent(target) &&
            inCategories(["DEFAULT"])(target) &&
            inLayers(["GROUND", "AIR"])(target) &&
            allowsRestrictions(battle, source)(target),
    );

    return {
        id: "gnosis/fellowship-delay",
        group: null,
        initialize: () => ({}),
        onEnd(battle, self, reason) {
            const host = self.ref.host;

            return reason === "EXPIRED" && host.get(battle)?.lifecycle === "ACTIVE"
                ? effects.install(battle, host, field, {
                      source: host,
                      scopes: [],
                      expiration: { type: "INFINITE" },
                      enabled: true,
                      resistable: false,
                      durable: false,
                  }).state
                : battle;
        },
    };
}

export function hooks({ ice, kjerag, recovery, weaken }: Parameters) {
    const iceAura = ice === null ? null : iceField(ice);
    const recoveryAura = recovery === null ? null : recoveryField(recovery);
    const delay = kjerag === null ? null : { effect: fellowship(kjerag), ticks: kjerag.delay };
    const initial = weaken === null ? Hooks.empty() : moduleOutput(weaken);
    if (!iceAura && !recoveryAura && !delay) {
        return initial;
    }

    return initial.set(units.entered, {
        id: "gnosis/fields",
        priority: 0,
        invoke(battle, unit) {
            if (!hasSide(unit) || !hasRange(unit) || !hasOccupancy(unit)) {
                return { state: battle, value: undefined };
            }

            const host = ref(unit);
            const input: effects.Initial = {
                source: host,
                scopes: [],
                expiration: { type: "INFINITE" },
                enabled: true,
                resistable: false,
                durable: false,
            };

            for (const aura of [iceAura, recoveryAura]) {
                if (aura && host.get(battle)?.lifecycle === "ACTIVE") {
                    battle = effects.install(battle, host, aura, input).state;
                }
            }
            if (delay && host.get(battle)?.lifecycle === "ACTIVE") {
                battle = effects.install(battle, host, delay.effect, {
                    ...input,
                    expiration: effects.duration(delay.ticks),
                }).state;
            }

            return { state: battle, value: undefined };
        },
    });
}
