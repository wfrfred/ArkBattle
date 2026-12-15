import { create as modifier } from "../../../../../core/common/modifier.js";
import { ref } from "../../../../../core/common/ref.js";
import { advance, periodic, type PeriodicTimer } from "../../../../../core/common/timer.js";
import * as effects from "../../../../../core/effect/index.js";
import { sluggish } from "../../../../../core/effects/abnormal/index.js";
import { TICKS_PER_SECOND } from "../../../../../core/tick.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import { hasSide } from "../../../../../core/unit/capability/classification/index.js";
import { hasOffense, resolveAttack } from "../../../../../core/unit/capability/offense/index.js";
import { setTiles } from "../../../../../core/unit/capability/range/index.js";
import type { Definition } from "../../../../../core/unit/capability/skill/index.js";
import {
    hasTargetable,
    allowsRestrictions,
} from "../../../../../core/unit/capability/targetable/capability.js";
import * as vitality from "../../../../../core/unit/capability/vitality/index.js";
import * as units from "../../../../../core/unit/index.js";
import { resetAttack } from "../../../../common/actions/attack.js";
import { contactAura } from "../../../../common/aura.js";
import type { Parameters } from "./parameters.js";
import { enemy, inField, prison, setPrisonEnabled } from "./talent.js";
import type { Suzuran } from "./unit.js";

type Ally = units.Unit & vitality.Vitality;

function recovery(ratio: number) {
    const child: effects.Definition<PeriodicTimer, Ally> = {
        id: "suzuran/fox-fire-recovery",
        group: null,
        initialize: () => periodic(TICKS_PER_SECOND),
        onTick(battle, self) {
            const { timer, triggered } = advance(self.state, 1);
            battle = effects.setState(battle, ref(self), timer);

            if (!triggered) {
                return battle;
            }

            const source = self.source?.get(battle);
            if (source?.lifecycle !== "ACTIVE" || !hasOffense(source)) {
                return battle;
            }

            return units.update(
                battle,
                self.ref.host,
                vitality.setContribution("recoverySpeed", {
                    id: `@effect/${self.id}/regeneration`,
                    group: null,
                    value: [modifier({ addition: resolveAttack(battle, source) * ratio })],
                }),
            );
        },
        onDisable: (battle, self) =>
            units.update(
                battle,
                self.ref.host,
                vitality.removeContribution("recoverySpeed", `@effect/${self.id}/regeneration`),
            ),
    };

    return contactAura(
        "suzuran/fox-fire-allies",
        child,
        inField,
        (battle, source, target): target is Ally =>
            hasTargetable(target) &&
            vitality.living(target) &&
            hasSide(target) &&
            source.side.value === target.side.value &&
            allowsRestrictions(battle, source)(target),
    );
}

export function createS3(
    skill: Extract<Parameters["skill"], { type: "S3" }>,
    talent: Parameters["prison"],
    normal: Pick<actions.Definition, "id">,
): Definition<object, object, Suzuran> {
    const slow = contactAura("suzuran/fox-fire-enemies", sluggish, inField, enemy);
    const auras = [slow, recovery(skill.regeneration)];
    if (talent !== null) {
        auras.push(prison(talent, skill.amplification));
    }

    return {
        id: skill.id,
        sp: skill.sp,
        initialize: (state) => ({ state, value: {} }),
        activation: {
            trigger: "MANUAL",
            startup: null,
            cost: skill.cost,
            requirement: skill.cost,
            ignoreRestrictions: [],
            initialize: () => ({
                state: {},
                duration: { type: "TIME", durationTicks: skill.durationTicks },
            }),
            onStart(battle, host, active) {
                battle = actions.cancelForUnit(battle, host, "MODE_CHANGED");

                if (ref(active).get(battle)?.lifecycle !== "ACTIVE") {
                    return battle;
                }

                battle = units.update(battle, host, setTiles(skill.range));
                battle = setPrisonEnabled(battle, host, false);

                for (const aura of auras) {
                    if (ref(active).get(battle)?.lifecycle !== "ACTIVE") {
                        break;
                    }

                    battle = effects.install(battle, host, aura, {
                        source: host,
                        scopes: [ref(active)],
                        enabled: true,
                        resistable: false,
                        durable: false,
                        expiration: { type: "INFINITE" },
                    }).state;
                }

                return battle;
            },
            onEnd(battle, host) {
                const owner = host.get(battle)!;
                battle = units.update(battle, host, setTiles(owner.definition.range.tiles));

                if (owner.lifecycle !== "ACTIVE") {
                    return battle;
                }

                return resetAttack(setPrisonEnabled(battle, host, true), host, normal);
            },
        },
    };
}
