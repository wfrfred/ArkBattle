import { compose, optional, type Change } from "../../unit/change.js";
import * as elemental from "../../unit/capability/elemental/capability.js";
import type { DamageRestriction } from "../../unit/capability/elemental/restriction.js";
import * as targetable from "../../unit/capability/targetable/capability.js";
import * as vitality from "../../unit/capability/vitality/capability.js";
import type { Restriction as VitalityRestriction } from "../../unit/capability/vitality/restriction.js";
import type { Unit } from "../../unit/unit.js";
import { untargetableRestriction } from "../visibility.js";

export function createInvincibilityRestrictions() {
    const target: targetable.Restriction = { allows: untargetableRestriction.allows };
    const hpDamage: VitalityRestriction = {
        allows: (_battle, { request }) => request.nature === "LOSS",
    };
    const epDamage: DamageRestriction = { allows: () => false };

    return {
        target,
        hpDamage,
        epDamage,
        change: (id: string, enabled: boolean): Change<Unit> =>
            compose(
                optional(
                    targetable.hasTargetable,
                    enabled
                        ? targetable.setRestriction({ id, value: target, group: null })
                        : targetable.removeRestriction(id),
                ),
                optional(
                    elemental.hasElemental,
                    enabled
                        ? elemental.setRestriction("damageRestrictions", {
                              id,
                              value: epDamage,
                              group: null,
                          })
                        : elemental.removeRestriction("damageRestrictions", id),
                ),
                optional(
                    vitality.hasVitality,
                    enabled
                        ? vitality.setRestriction({ id, value: hpDamage, group: null })
                        : vitality.removeRestriction(id),
                ),
            ),
    };
}

export const {
    target: invincibleRestriction,
    hpDamage: invincibleHpDamageRestriction,
    epDamage: invincibleEpDamageRestriction,
    change: invincibilityRestrictions,
} = createInvincibilityRestrictions();
