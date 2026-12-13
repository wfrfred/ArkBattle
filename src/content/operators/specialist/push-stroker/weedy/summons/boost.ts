import { inRange } from "../../../../../../core/battle/targeting/index.js";
import { create as modifier } from "../../../../../../core/common/modifier.js";
import { ref } from "../../../../../../core/common/ref.js";
import * as effects from "../../../../../../core/effect/index.js";
import { fromTiles } from "../../../../../../core/geometry/range.js";
import * as offense from "../../../../../../core/unit/capability/offense/index.js";
import * as skills from "../../../../../../core/unit/capability/skill/index.js";
import { update, type Unit } from "../../../../../../core/unit/index.js";
import { contactAura } from "../../../../../common/aura.js";
import { activeOwner, type Owner } from "../../../../common/summon-owner.js";
import type { Cannon } from "../parameters.js";

type Recipient = offense.Offense & skills.SkillCapability;

export function boost(owner: Owner, parameters: NonNullable<Cannon["boost"]>) {
    const resolve = activeOwner(owner);
    const { attack, intervalTicks, sp } = parameters;
    const area = fromTiles(parameters.range, "RIGHT");

    return contactAura<{ readonly nextTick: number }, Unit, Recipient>(
        "water-cannon/boost",
        {
            id: "weedy/cannon-boost",
            group: null,
            initialize: (battle) => ({ nextTick: battle.tick + intervalTicks }),
            onEnable: (battle, self) =>
                update(
                    battle,
                    self.ref.host,
                    offense.setAttackContribution({
                        id: `@effect/${self.id}/attack`,
                        group: null,
                        value: [modifier({ multiplier: attack })],
                    }),
                ),
            onDisable: (battle, self) =>
                update(
                    battle,
                    self.ref.host,
                    offense.removeAttackContribution(`@effect/${self.id}/attack`),
                ),
            onTick(battle, self) {
                if (battle.tick < self.state.nextTick) {
                    return battle;
                }

                battle = effects.setState(battle, ref(self), {
                    nextTick: battle.tick + intervalTicks,
                });

                return skills.recover(battle, self.ref.host, "EXTERNAL", sp).state;
            },
        },
        (battle, source) => {
            const target = resolve(battle)?.get(battle);

            return target && inRange(source.position, area)(target) ? [target] : [];
        },
        (_battle, _source, target): target is Unit & Recipient =>
            skills.hasSkill(target) && offense.hasOffense(target),
    );
}
