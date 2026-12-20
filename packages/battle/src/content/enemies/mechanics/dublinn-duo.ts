import * as targeting from "../../../core/battle/targeting/index.js";
import { install, reconcile, type Definition } from "../../../core/effect/index.js";
import { hasEffectiveEffect } from "../../../core/effects/abnormal/rules.js";
import { Hooks } from "../../../core/hook.js";
import {
    groupTag,
    hasSide,
    side,
    type Sided,
} from "../../../core/unit/capability/classification/index.js";
import { allowsRestrictions } from "../../../core/unit/capability/targetable/capability.js";
import { living } from "../../../core/unit/capability/vitality/index.js";
import { entered, ref, type Unit } from "../../../core/unit/index.js";
import { contactAura } from "../../common/aura.js";
import { auraOnEntry, circle } from "../common/aura.js";

export const guardMask = "duholy_mask";

export const shadowMask = "dushdo_mask";

const partner: Definition<object, Unit> = {
    id: "dublinn-duo/partner",
    group: null,
    initialize: () => ({}),
    onEnable: (battle, self) => reconcile(battle, self.ref.host),
    onDisable: (battle, self) => reconcile(battle, self.ref.host),
};

export function duo<S extends object>(
    mask: typeof guardMask | typeof shadowMask,
    radius: number,
    trait: Definition<S, Unit & Sided>,
): Hooks {
    const matches = groupTag(mask);
    const aura = contactAura(
        "dublinn-duo/pair",
        partner,
        circle(radius),
        (battle, source, target): target is Unit =>
            matches(target) &&
            side(source.side.value)(target) &&
            living(target) &&
            targeting.inCategories(["DEFAULT"])(target) &&
            targeting.inLayers(["GROUND", "AIR"])(target) &&
            allowsRestrictions(battle, source)(target),
    );
    const paired: Definition<S, Unit & Sided> = {
        ...trait,
        canEnable: (battle, self) => hasEffectiveEffect(battle, self.ref.host, partner),
    };

    return auraOnEntry(aura).set(entered, {
        id: trait.id,
        priority: 0,
        invoke(battle, self) {
            if (hasSide(self)) {
                const host = ref(self);
                battle = install(battle, host, paired, {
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
}
