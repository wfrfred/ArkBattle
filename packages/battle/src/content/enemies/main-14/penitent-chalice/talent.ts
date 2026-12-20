import * as damage from "../../../../core/battle/resource/hp/damage/index.js";
import * as targeting from "../../../../core/battle/targeting/index.js";
import { forHost } from "../../../../core/effect/index.js";
import { receivingEffect } from "../../../../core/effects/damage-receiving.js";
import { side } from "../../../../core/unit/capability/classification/index.js";
import { hasLocomotion } from "../../../../core/unit/capability/locomotion/index.js";
import { isPresent } from "../../../../core/unit/capability/presence/index.js";
import { allowsRestrictions } from "../../../../core/unit/capability/targetable/capability.js";
import { living, type Vitality } from "../../../../core/unit/capability/vitality/index.js";
import { ref, type Unit } from "../../../../core/unit/index.js";
import { contactAura } from "../../../common/aura.js";
import { auraOnEntry, circle } from "../../common/aura.js";
import { enemyId, type Parameters } from "./parameters.js";

export function sharing({ radius, retainedScale }: Parameters) {
    const id = "penitent-chalice/share";
    const child = receivingEffect(
        id,
        null,
        () => ({}),
        -3000,
        (battle, self, _context, pending) => {
            const protectedUnit = self.ref.host.get(battle);
            const chalice = self.source?.get(battle);
            if (
                pending.type !== "NORMAL" ||
                protectedUnit === undefined ||
                !hasLocomotion(protectedUnit) ||
                protectedUnit.locomotion.mode !== "WALK" ||
                chalice === undefined ||
                !living(chalice) ||
                !isPresent(chalice)
            ) {
                return { state: battle, value: pending };
            }

            const amount = pending.amount * retainedScale;
            const power = Math.abs(pending.amount - amount);
            if (power > 0) {
                const transfer = damage.createRequest({
                    source: ref(chalice),
                    target: ref(chalice),
                    applyWay: "NONE",
                    attackHit: null,
                    hitRecovery: false,
                    parameters: { type: "TRUE", attack: { power } },
                });
                const formulated = damage.formula(battle, transfer, transfer.source, {
                    exclude: [[damage.sourceFormula, null]],
                });
                battle = damage.apply(damage.output(formulated)).state;
            }

            return { state: battle, value: { ...pending, amount } };
        },
    );

    return auraOnEntry(
        contactAura(
            "penitent-chalice/aura",
            child,
            circle(radius),
            (battle, source, target): target is Unit & Vitality =>
                side(source.side.value)(target) &&
                living(target) &&
                target.definition.id !== enemyId &&
                targeting.inLayers(["GROUND"])(target) &&
                targeting.inCategories(["DEFAULT"])(target) &&
                allowsRestrictions(battle, source)(target) &&
                !forHost(battle, ref(target)).some(
                    (effect) => effect.definition.id === id && effect.lifecycle !== "ENDING",
                ),
        ),
    );
}
