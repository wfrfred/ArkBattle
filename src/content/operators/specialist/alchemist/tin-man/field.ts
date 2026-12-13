import { ref } from "../../../../../core/common/ref.js";
import { secondsToTicks } from "../../../../../core/tick.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import { weaken } from "../../../../../core/effects/attribute.js";
import { circle, attachEffects, installContact, launch } from "../alchemy-unit.js";
import { dotContact } from "../dot.js";
import { regeneration } from "../regeneration.js";
import type { Parameters } from "./parameters.js";
import { talentContacts } from "./talent.js";

export function createS1Field(
    skill: Extract<Parameters["skill"], { type: "S1" }>,
    talent: Parameters["talent"],
) {
    const weakness = weaken(skill.weaken);

    return launch(
        {
            id: "projectile_chr_tinman_s1",
            speed: 3,
            area: circle(skill.radius),
            cacheScale: 1,
            layers: ["GROUND"],
            durationTicks: skill.durationTicks,
            recipients: "ENEMIES",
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
            regeneration("tin-man/regeneration", field.state.attack * skill.recoveryRatio),
        ),
    );

    return launch(
        {
            id: "projectile_chr_tinman_s2",
            speed: 3,
            area: circle(skill.radius),
            cacheScale: 1,
            layers: ["GROUND"],
            durationTicks: skill.durationTicks,
            recipients: "BOTH",
        },
        (battle, field, target) =>
            target.get(battle)!.side.value === field.side
                ? ally(battle, field, target)
                : enemy(battle, field, target),
    );
}
