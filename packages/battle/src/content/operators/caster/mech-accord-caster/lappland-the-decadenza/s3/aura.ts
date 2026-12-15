import * as damage from "../../../../../../core/battle/resource/hp/damage/index.js";
import { inRange } from "../../../../../../core/battle/targeting/index.js";
import { create as modifier } from "../../../../../../core/common/modifier.js";
import { ref, type Ref } from "../../../../../../core/common/ref.js";
import * as effects from "../../../../../../core/effect/index.js";
import type { Range } from "../../../../../../core/geometry/range.js";
import { TICKS_PER_SECOND } from "../../../../../../core/tick.js";
import * as locomotion from "../../../../../../core/unit/capability/locomotion/index.js";
import { resolveAttack } from "../../../../../../core/unit/capability/offense/index.js";
import type { Activation } from "../../../../../../core/unit/capability/skill/index.js";
import { living, type Vitality } from "../../../../../../core/unit/capability/vitality/index.js";
import { optional, update, type Unit } from "../../../../../../core/unit/index.js";
import { contactAura } from "../../../../../common/aura.js";
import { candidates } from "../attack.js";
import type { Parameters } from "../parameters.js";
import { silenceTarget } from "../talent.js";
import type { Lappland } from "../unit.js";
import type { Pack, Skill } from "./wolf.js";

export function createAura(
    parameters: Parameters,
    skill: Skill,
    host: Ref<Lappland>,
    activation: Ref<Activation<Pack>>,
) {
    const id = "lappland-the-decadenza/wolf-contact";
    const area: Range = [{ type: "CIRCLE", offset: [0, 0], radius: skill.radius }];
    const child: effects.Definition<{ readonly next: number }, Unit & Vitality> = {
        id,
        group: { id, type: "DEFAULT", priority: -skill.slow },
        initialize: (battle) => ({ next: battle.tick }),
        onEnable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                optional(
                    locomotion.hasLocomotion,
                    locomotion.setSpeedContribution({
                        id: `@effect/${self.id}/slow`,
                        group: null,
                        value: [modifier({ multiplier: skill.slow })],
                    }),
                ),
            ),
        onDisable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                optional(
                    locomotion.hasLocomotion,
                    locomotion.removeSpeedContribution(`@effect/${self.id}/slow`),
                ),
            ),
        onTick(battle, self) {
            if (battle.tick < self.state.next) {
                return battle;
            }

            const unit = host.get(battle);
            if (unit?.lifecycle !== "ACTIVE" || activation.get(battle)?.lifecycle !== "ACTIVE") {
                return battle;
            }

            const target = self.ref.host;
            battle = effects.setState(battle, ref(self), { next: battle.tick + TICKS_PER_SECOND });
            const request = damage.createRequest({
                source: host,
                target,
                attackHit: null,
                applyWay: "NONE",
                parameters: {
                    type: "ARTS",
                    attack: { power: resolveAttack(battle, unit), multiplier: skill.damageScale },
                },
            });

            return silenceTarget(damage.deal(battle, request).state, host, target, parameters);
        },
    };

    return contactAura(
        "lappland-the-decadenza/wolf-pack",
        child,
        (battle, unit: Lappland) => {
            const wolves = activation.get(battle)?.state.wolves ?? [];
            const contacts = wolves.flatMap((wolf) => {
                const current = wolf.get(battle);

                return current?.lifecycle === "ACTIVE" ? [inRange(current.position, area)] : [];
            });

            return candidates(battle, unit).filter((target) =>
                contacts.some((touches) => touches(target)),
            );
        },
        (_battle, _source, target): target is Unit & Vitality => living(target),
    );
}
