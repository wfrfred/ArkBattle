import type { State as BattleState } from "../../../../core/battle/index.js";
import * as damage from "../../../../core/battle/resource/hp/damage/index.js";
import { inLayers, inCategories } from "../../../../core/battle/targeting/index.js";
import { create as modifier } from "../../../../core/common/modifier.js";
import { advance, periodic, type PeriodicTimer } from "../../../../core/common/timer.js";
import { setState, type Definition } from "../../../../core/effect/index.js";
import { hasEffectiveEffect } from "../../../../core/effects/abnormal/rules.js";
import { areHostile, hasSide } from "../../../../core/unit/capability/classification/index.js";
import * as skills from "../../../../core/unit/capability/skill/index.js";
import { allowsRestrictions } from "../../../../core/unit/capability/targetable/capability.js";
import { living, type Vitality } from "../../../../core/unit/capability/vitality/index.js";
import { optional, ref, update, type Unit } from "../../../../core/unit/index.js";
import { contactAura } from "../../../common/aura.js";
import { circle } from "../../common/aura.js";
import type { Parameters } from "./parameters.js";

export const mark = "enemy_lrcmra[originum][mark]";

const auraId = "sinful-chimera/originium";

export function hasOriginiumAura(battle: BattleState, self: Unit) {
    return hasEffectiveEffect(battle, ref(self), { id: auraId });
}

export function originiumAura({ damage: power, recovery }: Parameters) {
    const pollution: Definition<PeriodicTimer, Unit & Vitality> = {
        id: mark,
        group: { id: mark, type: "DEFAULT", priority: 0 },
        initialize: () => periodic(15),
        onEnable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                optional(
                    skills.hasSkill,
                    skills.setSpContribution("recoveryMultiplier", {
                        id: `@effect/${self.id}/recovery`,
                        group: null,
                        value: [modifier({ addition: recovery })],
                    }),
                ),
            ),
        onDisable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                optional(
                    skills.hasSkill,
                    skills.removeSpContribution(
                        "recoveryMultiplier",
                        `@effect/${self.id}/recovery`,
                    ),
                ),
            ),
        onTick(battle, self) {
            const { timer, triggered } = advance(self.state, 1);
            battle = setState(battle, ref(self), timer);

            if (!triggered) {
                return battle;
            }

            return damage.deal(
                battle,
                damage.createRequest({
                    source: null,
                    target: self.ref.host,
                    attackHit: null,
                    attackType: "BUFF",
                    applyWay: "NONE",
                    nature: "ENVIRONMENT",
                    hitRecovery: false,
                    parameters: { type: "TRUE", attack: { power } },
                }),
            ).state;
        },
    };

    return contactAura(
        auraId,
        pollution,
        circle(1.2),
        (battle, source, target): target is Unit & Vitality =>
            ref(source) !== ref(target) &&
            living(target) &&
            hasSide(target) &&
            inLayers(["GROUND"])(target) &&
            inCategories(["DEFAULT"])(target) &&
            (!areHostile(source, target) || allowsRestrictions(battle, source)(target)),
    );
}
