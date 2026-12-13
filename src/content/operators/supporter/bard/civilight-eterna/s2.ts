import { sourceOutput } from "../../../../../core/battle/resource/hp/damage/index.js";
import { ref } from "../../../../../core/common/ref.js";
import * as effects from "../../../../../core/effect/index.js";
import { bind } from "../../../../../core/effects/abnormal/index.js";
import { update, setHook, removeHook } from "../../../../../core/unit/index.js";
import { attack } from "../sampling.js";
import { initial, nearby, type Song } from "../trait.js";
import { launch, ordinary, offensive } from "./dust.js";
import type { Parameters } from "./parameters.js";

export function createS2(
    skill: Extract<Parameters["skill"], { type: "S2" }>,
    dust: Parameters["dust"],
): Song {
    const id = "civilight-eterna/bind";

    return {
        trigger: "MANUAL",
        startup: null,
        ignoreRestrictions: [],
        cost: skill.cost,
        requirement: skill.cost,
        initialize: () => ({
            state: {},
            duration: { type: "TIME", durationTicks: skill.durationTicks },
        }),
        onStart(battle, host, self) {
            battle = update(
                battle,
                host,
                setHook(sourceOutput, {
                    id,
                    priority: 0,
                    invoke(state, { request }, value) {
                        const applied = effects.install(state, request.target, bind, {
                            ...initial(host, []),
                            resistable: true,
                            expiration: effects.duration(skill.bindTicks),
                        });

                        return { state: applied.state, value };
                    },
                }),
            );
            battle = effects.install(
                battle,
                host,
                attack(host, nearby, skill.attack),
                initial(host, [ref(self)]),
            ).state;

            return ref(self).get(battle)?.lifecycle === "ACTIVE"
                ? launch(battle, host, dust, offensive(skill))
                : battle;
        },
        onEnd(battle, host) {
            battle = update(battle, host, removeHook(sourceOutput, id));

            return launch(battle, host, dust, {
                ...ordinary(dust),
                radius: skill.radius,
                destination: 1,
                speed: 1,
            });
        },
    };
}
