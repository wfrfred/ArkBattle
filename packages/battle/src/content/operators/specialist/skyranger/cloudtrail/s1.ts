import { ref } from "../../../../../core/common/ref.js";
import { install } from "../../../../../core/effect/index.js";
import { dodge } from "../../../../../core/effects/protection/index.js";
import { createNormal } from "./attack.js";
import { createFlight } from "./flight.js";
import type { Parameters } from "./parameters.js";

export function createS1(skill: Extract<Parameters["skill"], { type: "S1" }>) {
    const evade = dodge(skill.dodge, ["PHYSICAL"]);

    return createFlight(
        skill,
        createNormal("cloudtrail/flight-attack"),
        { trigger: "PASSIVE", cost: 0, requirement: 0 },
        (battle, host, active) =>
            install(battle, host, evade, {
                source: host,
                scopes: [ref(active)],
                enabled: true,
                resistable: false,
                durable: false,
                expiration: { type: "INFINITE" },
            }).state,
    );
}
