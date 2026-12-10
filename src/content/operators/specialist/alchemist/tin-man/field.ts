import { create as modifier } from "../../../../../core/common/modifier.js";
import { ref } from "../../../../../core/common/ref.js";
import type { Definition } from "../../../../../core/effect/index.js";
import { secondsToTicks } from "../../../../../core/tick.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import * as vitality from "../../../../../core/unit/capability/vitality/index.js";
import { update, type Unit } from "../../../../../core/unit/index.js";
import { weaken } from "../../../../../core/effects/attribute.js";
import { attachEffects, installContact, launch } from "../alchemy-unit.js";
import { dotContact } from "../dot.js";
import type { Parameters } from "./parameters.js";
import { talentContacts } from "./talent.js";

type Recipient = Unit & vitality.Vitality;

function regeneration(amount: number): Definition<object, Recipient> {
    return {
        id: "tin-man/regeneration",
        group: null,
        initialize: () => ({}),
        onEnable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                vitality.setContribution("recoverySpeed", {
                    id: `@effect/${self.id}/recovery`,
                    group: null,
                    value: [modifier({ addition: amount })],
                }),
            ),
        onDisable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                vitality.removeContribution("recoverySpeed", `@effect/${self.id}/recovery`),
            ),
    };
}

export function createS1Field(
    skill: Extract<Parameters["skill"], { type: "S1" }>,
    talent: Parameters["talent"],
) {
    const weakness = weaken(skill.weaken);

    return launch(
        {
            id: "projectile_chr_tinman_s1",
            speed: 3,
            radius: skill.radius,
            durationTicks: skill.durationTicks,
            affectsAllies: false,
        },
        attachEffects(
            dotContact("tin-man/dot", skill.damageScale, secondsToTicks(1)),
            (battle, field, target) => {
                const unit = target.get(battle);

                return unit?.lifecycle === "ACTIVE" && offense.hasOffense(unit)
                    ? installContact(battle, field, ref(unit), weakness)
                    : { state: battle, value: null };
            },
            ...talentContacts(talent),
        ),
    );
}

export function createS2Field(
    skill: Extract<Parameters["skill"], { type: "S2" }>,
    talent: Parameters["talent"],
) {
    const enemy = attachEffects(
        dotContact("tin-man/dot", skill.damageScale, secondsToTicks(1)),
        ...talentContacts(talent),
    );
    const ally = attachEffects((battle, field, target) =>
        installContact(
            battle,
            field,
            target,
            regeneration(field.state.attack * skill.recoveryRatio),
        ),
    );

    return launch(
        {
            id: "projectile_chr_tinman_s2",
            speed: 3,
            radius: skill.radius,
            durationTicks: skill.durationTicks,
            affectsAllies: true,
        },
        (battle, field, target) =>
            target.get(battle)!.side.value === field.side
                ? ally(battle, field, target)
                : enemy(battle, field, target),
    );
}
