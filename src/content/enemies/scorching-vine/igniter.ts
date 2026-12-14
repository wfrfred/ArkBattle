import * as targeting from "../../../core/battle/targeting/index.js";
import type { Definition } from "../../../core/effect/index.js";
import { hasEffectiveEffect } from "../../../core/effects/abnormal/rules.js";
import { side, type Sided } from "../../../core/unit/capability/classification/index.js";
import { allowsRestrictions } from "../../../core/unit/capability/targetable/capability.js";
import { living } from "../../../core/unit/capability/vitality/index.js";
import { all, ref, type Unit } from "../../../core/unit/index.js";
import { contactAura } from "../../common/aura.js";
import { auraOnEntry } from "../common/aura.js";

export const canBurn = "enemy_ftsjc[can_burn]";

export const burnMark: Definition<object, Unit> = {
    id: "enemy_ftsjc[burn_mark]",
    group: null,
    initialize: () => ({}),
};

export const igniter = auraOnEntry(
    contactAura(
        "scorching-vine/ignition",
        burnMark,
        (battle) =>
            all(battle).filter((target) =>
                hasEffectiveEffect(battle, ref(target), { id: canBurn }),
            ),
        (battle, source: Unit & Sided, target): target is Unit =>
            side(source.side.value)(target) &&
            living(target) &&
            targeting.inCategories(["DEFAULT"])(target) &&
            targeting.inLayers(["GROUND"])(target) &&
            allowsRestrictions(battle, source)(target),
    ),
);
