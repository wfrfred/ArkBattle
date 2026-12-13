import * as damage from "../../../../../core/battle/resource/hp/damage/index.js";
import {
    sourceApplied,
    type AppliedHook,
} from "../../../../../core/battle/resource/hp/healing/index.js";
import * as targeting from "../../../../../core/battle/targeting/index.js";
import { topK } from "../../../../../core/common/collection/order.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import type * as skills from "../../../../../core/unit/capability/skill/index.js";
import { all, update, setHook, removeHook } from "../../../../../core/unit/index.js";
import { resetAttack } from "../../../../common/actions/attack.js";
import { hatred } from "../../../../common/targeting.js";
import type { Parameters } from "./parameters.js";
import type { Haruka } from "./unit.js";

type Fireflies = Extract<Parameters["skill"], { type: "S2" }>;

function splash(host: Ref<Haruka>, key: skills.ActivationRef, s: Fireflies): AppliedHook {
    return {
        id: "haruka/splash",
        priority: 0,
        invoke(battle, { request, received }) {
            const owner = host.get(battle),
                origin = request.target.get(battle);
            if (received.amount <= 0 || owner?.lifecycle !== "ACTIVE" || !origin) {
                return { state: battle, value: undefined };
            }

            const targets = topK(
                all(battle)
                    .filter(targeting.damage(owner)(battle))
                    .filter(targeting.inCategories(["DEFAULT"]))
                    .filter(targeting.inLayers(["GROUND", "AIR"]))
                    .filter(
                        targeting.inRange(origin.position, [
                            { type: "CIRCLE", offset: [0, 0], radius: s.radius },
                        ]),
                    ),
                s.enemies,
                hatred(battle),
            ).map(ref);

            for (const target of targets) {
                if (key.get(battle)?.lifecycle !== "ACTIVE") {
                    break;
                }

                const hit = damage.createRequest({
                    source: host,
                    target,
                    attackHit: null,
                    applyWay: "NONE",
                    parameters: {
                        type: "ARTS",
                        attack: { power: received.amount * s.scale },
                    },
                });
                battle = damage.apply(damage.output(damage.formula(battle, hit, null))).state;
            }

            return { state: battle, value: undefined };
        },
    };
}

export function createS2(s: Fireflies, startup: string): skills.Definition<object, object, Haruka> {
    return {
        id: s.id,
        sp: s.sp,
        initialize: (state) => ({ state, value: {} }),
        activation: {
            trigger: "MANUAL",
            startup,
            cost: s.cost,
            requirement: s.cost,
            ignoreRestrictions: [],
            initialize: (battle, host) => ({
                state: {},
                duration: host.get(battle)!.skill.activated
                    ? { type: "INFINITE" }
                    : { type: "TIME", durationTicks: s.durationTicks },
            }),
            onStart(battle, host, active) {
                const attack = active.duration.type === "INFINITE" ? s.attack : s.firstAttack;
                battle = update(
                    battle,
                    host,
                    offense.setAttackContribution({
                        id: s.id,
                        group: null,
                        value: [modifier({ multiplier: attack })],
                    }),
                );
                battle = update(battle, host, setHook(sourceApplied, splash(host, ref(active), s)));

                return resetAttack(battle, host, "normal-heal");
            },
            onEnd(battle, host) {
                battle = update(battle, host, removeHook(sourceApplied, "haruka/splash"));
                battle = update(battle, host, offense.removeAttackContribution(s.id));

                return resetAttack(battle, host, "normal-attack");
            },
        },
    };
}
