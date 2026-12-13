import { create as modifier } from "../../../../../core/common/modifier.js";
import { ref } from "../../../../../core/common/ref.js";
import { composeEffect, install } from "../../../../../core/effect/index.js";
import { dodge } from "../../../../../core/effects/protection/index.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import { setTiles } from "../../../../../core/unit/capability/range/index.js";
import type { Definition } from "../../../../../core/unit/capability/skill/index.js";
import { compose, update } from "../../../../../core/unit/index.js";
import { createPrepared, resetAttack } from "../../../../common/actions/attack.js";
import { behavior, slot } from "../../direct-healing.js";
import { timing } from "./attack.js";
import { aura, resistance } from "./aura.js";
import type { Parameters } from "./parameters.js";
import type { Nightingale } from "./unit.js";

export function createS3(skill: Extract<Parameters["skill"], { type: "S3" }>) {
    const attack = createPrepared<object, object, Nightingale>({
        ...slot,
        id: "nightingale/sanctuary-heal",
        ...behavior<Nightingale>(timing, 1, skill.limit),
    });
    const bonus = compose(
        setTiles(skill.range),
        offense.setAttackContribution({
            id: skill.id,
            group: null,
            value: [modifier({ multiplier: skill.attack })],
        }),
    );
    const field = aura(
        "nightingale/sanctuary-field",
        composeEffect(
            resistance("nightingale/sanctuary", modifier({ multiplier: skill.resistance }), null),
            [dodge(skill.dodge, ["ARTS"])],
        ),
    );
    const definition: Definition<object, object, Nightingale> = {
        id: skill.id,
        sp: skill.sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        activation: {
            trigger: "MANUAL",
            startup: null,
            requirement: skill.cost,
            cost: skill.cost,
            ignoreRestrictions: [],
            initialize: () => ({
                state: {},
                duration: { type: "TIME", durationTicks: skill.durationTicks },
            }),
            onStart(battle, host, active) {
                battle = resetAttack(battle, host, attack);

                if (ref(active).get(battle)?.lifecycle !== "ACTIVE") {
                    return battle;
                }

                battle = update(battle, host, bonus);

                if (ref(active).get(battle)?.lifecycle !== "ACTIVE") {
                    return battle;
                }

                return install(battle, host, field, {
                    source: host,
                    scopes: [ref(active)],
                    expiration: { type: "INFINITE" },
                    enabled: true,
                    resistable: false,
                    durable: false,
                }).state;
            },
            onEnd(battle, host) {
                battle = resetAttack(battle, host, slot.id);
                const unit = host.get(battle);

                return unit?.lifecycle === "ACTIVE"
                    ? update(
                          battle,
                          host,
                          compose(
                              offense.removeAttackContribution(skill.id),
                              setTiles(unit.definition.range.tiles),
                          ),
                      )
                    : battle;
            },
        },
    };
    const select: NonNullable<Nightingale["definition"]["action"]["select"]> = (battle, self) => ({
        state: battle,
        value: [self.skill.activation?.lifecycle === "ACTIVE" ? attack.id : slot.id],
    });

    return { attack, skill: definition, select };
}
