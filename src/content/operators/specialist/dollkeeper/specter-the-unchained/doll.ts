import * as damage from "../../../../../core/battle/resource/hp/damage/index.js";
import * as targeting from "../../../../../core/battle/targeting/index.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import * as effects from "../../../../../core/effect/index.js";
import { fromTiles } from "../../../../../core/geometry/range.js";
import { TICKS_PER_SECOND } from "../../../../../core/tick.js";
import type { Sided } from "../../../../../core/unit/capability/classification/index.js";
import * as locomotion from "../../../../../core/unit/capability/locomotion/index.js";
import { hasOffense, resolveAttack } from "../../../../../core/unit/capability/offense/index.js";
import * as skills from "../../../../../core/unit/capability/skill/index.js";
import type { Vitality } from "../../../../../core/unit/capability/vitality/index.js";
import { all, optional, update, type Unit } from "../../../../../core/unit/index.js";
import { contactAura } from "../../../../common/aura.js";
import { formHooks } from "../trait.js";
import type { Parameters } from "./parameters.js";

function current({
    speedScale,
    damageScale,
}: Parameters["doll"]): effects.Definition<{ readonly since: number }, Unit & Vitality> {
    return {
        id: "specter-the-unchained/current",
        group: null,
        initialize: (battle) => ({ since: battle.tick }),
        onEnable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                optional(
                    locomotion.hasLocomotion,
                    locomotion.setSpeedContribution({
                        id: `@effect/${self.id}/slow`,
                        group: null,
                        value: [modifier({ finalScaler: speedScale })],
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
            const elapsed = battle.tick - self.state.since;
            if (elapsed < 27 || (elapsed - 27) % TICKS_PER_SECOND !== 0) {
                return battle;
            }

            const source = self.source?.get(battle);
            if (source?.lifecycle !== "ACTIVE" || !hasOffense(source)) {
                return battle;
            }

            return damage.deal(
                battle,
                damage.createRequest({
                    source: self.source,
                    target: self.ref.host,
                    attackHit: null,
                    attackType: "BUFF",
                    applyWay: "NONE",
                    hitRecovery: false,
                    parameters: {
                        type: "ARTS",
                        attack: { power: resolveAttack(battle, source), multiplier: damageScale },
                    },
                }),
            ).state;
        },
    };
}

export function hooks({ area, doll }: Parameters) {
    const range = fromTiles(area, "RIGHT");
    const aura = contactAura(
        "specter-the-unchained/embrace",
        current(doll),
        (battle, source: Unit & Sided) =>
            all(battle)
                .filter(targeting.inCategories(["DEFAULT"]))
                .filter(targeting.inLayers(["GROUND"]))
                .filter(targeting.inRange(source.position, range)),
        (battle, source, target): target is Unit & Vitality =>
            targeting.damage(source)(battle)(target),
    );

    return formHooks({
        durationTicks: doll.durationTicks,
        range: area,
        attackBonus: doll.attackBonus,
        maxHpBonus: doll.maxHpBonus,
        enterTicks: 60,
        returnTicks: 60,
        onForm(battle, host, form) {
            if (form === "BODY") {
                return doll.returnSp === 0
                    ? battle
                    : skills.modify(battle, host, doll.returnSp, false).state;
            }

            if (form !== "DOLL") {
                return battle;
            }

            return effects.install(battle, host, aura, {
                source: host,
                scopes: [],
                expiration: { type: "INFINITE" },
                enabled: true,
                resistable: false,
                durable: false,
            }).state;
        },
    });
}
