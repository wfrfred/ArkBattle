import { create as modifier } from "../../../../../core/common/modifier.js";
import { duration, install } from "../../../../../core/effect/index.js";
import { resistance, stun } from "../../../../../core/effects/abnormal/index.js";
import { blocker } from "../../../../../core/unit/capability/blocking/index.js";
import * as skills from "../../../../../core/unit/capability/skill/index.js";
import * as vitality from "../../../../../core/unit/capability/vitality/index.js";
import { compose, update } from "../../../../../core/unit/index.js";
import { resetAttack } from "../../../../common/actions/attack.js";
import * as startup from "../../../../common/actions/startup.js";
import { createNormal } from "./attack.js";
import type { Parameters } from "./parameters.js";
import type { Aurora } from "./unit.js";

export function createS1(skill: Extract<Parameters["skill"], { type: "S1" }>, normal: string) {
    const action = createNormal("aurora/s1-attack", {
        type: "SCALED",
        beginTicks: 0,
        durationTicks: 50,
        triggers: [{ type: "RELEASE", offsetTicks: 14 }],
        minScale: 0.1,
        maxScale: null,
    });
    const opening = startup.create("aurora/s1-startup", 15);
    const start = compose(
        vitality.setContribution("defense", {
            id: skill.id,
            group: null,
            value: [modifier({ multiplier: skill.defense })],
        }),
        blocker.setCapacityContribution({
            id: skill.id,
            group: null,
            value: [{ type: "ADD", value: skill.blockCapacity }],
        }),
    );
    const end = compose(
        vitality.removeContribution("defense", skill.id),
        blocker.removeCapacityContribution(skill.id),
    );
    const protection = resistance(skill.resistanceRatio);

    const definition: skills.Definition<object, object, Aurora> = {
        id: skill.id,
        sp: skill.sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        activation: {
            trigger: "MANUAL",
            startup: opening.id,
            requirement: skill.cost,
            cost: skill.cost,
            ignoreRestrictions: [],
            initialize: () => ({
                state: {},
                duration: { type: "TIME", durationTicks: skill.durationTicks },
            }),
            onStart(battle, host, self) {
                battle = update(battle, host, start);
                const active = skills.ref(self);
                if (active.get(battle)?.lifecycle !== "ACTIVE") {
                    return battle;
                }

                battle = install(battle, host, protection, {
                    source: host,
                    scopes: [active],
                    resistable: false,
                    durable: false,
                    enabled: true,
                    expiration: { type: "INFINITE" },
                }).state;

                if (active.get(battle)?.lifecycle !== "ACTIVE") {
                    return battle;
                }

                return resetAttack(battle, host, action);
            },
            onEnd(battle, host) {
                // The activation scope has already removed this skill's resistance.
                battle = resetAttack(update(battle, host, end), host, normal);

                return host.get(battle)?.lifecycle === "ACTIVE"
                    ? install(battle, host, stun, {
                          source: host,
                          scopes: [],
                          resistable: true,
                          durable: false,
                          expiration: duration(skill.stunTicks),
                          enabled: true,
                      }).state
                    : battle;
            },
        },
    };

    return { action, opening, skill: definition };
}
