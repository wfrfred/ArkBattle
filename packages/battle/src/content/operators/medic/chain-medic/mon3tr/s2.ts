import type { State } from "../../../../../core/battle/index.js";
import { inLayers, inRange } from "../../../../../core/battle/targeting/index.js";
import { ref } from "../../../../../core/common/ref.js";
import * as effects from "../../../../../core/effect/index.js";
import * as projectiles from "../../../../../core/projectile/index.js";
import { secondsToTicks } from "../../../../../core/tick.js";
import { resolveRange } from "../../../../../core/unit/capability/range/index.js";
import type { Definition } from "../../../../../core/unit/capability/skill/index.js";
import { createPrepared, resetAttack } from "../../../../common/actions/attack.js";
import * as startup from "../../../../common/actions/startup.js";
import { behavior } from "../action.js";
import { launcher, type Attachment, type Chain } from "../projectile.js";
import { normalTargets, recipients, type Target } from "../targeting.js";
import { createNormal, healingChain, slot, timing } from "./attack.js";
import type { Parameters } from "./parameters.js";
import { ownsReconstruction } from "./summons/identity.js";
import type { Mon3tr } from "./unit.js";

function echo(chain: Chain): Attachment {
    const launch = launcher("projectile_chr_monstr_s2_extra", chain, 1, (battle) => battle);

    return (battle, source, target) => {
        const token = target.get(battle);
        const owner = source?.get(battle);
        if (
            !source ||
            owner?.lifecycle !== "ACTIVE" ||
            !token ||
            !ownsReconstruction(owner, token)
        ) {
            return battle;
        }

        const delay: effects.Definition<object, Target> = {
            id: "mon3tr/overload-echo",
            group: null,
            initialize: () => ({}),
            onEnd(battle, self, reason) {
                const origin = self.ref.host.get(battle);
                if (reason !== "EXPIRED" || origin?.lifecycle !== "ACTIVE") {
                    return battle;
                }

                const shot = launch(battle, source, self.ref.host);

                return shot.value
                    ? projectiles.update(shot.state, shot.value, { position: origin.position })
                    : shot.state;
            },
        };

        return effects.install(battle, target, delay, {
            source,
            scopes: [source],
            enabled: true,
            durable: false,
            resistable: false,
            expiration: { type: "DEADLINE", tick: battle.tick + secondsToTicks(0.6) },
        }).state;
    };
}

export function createS2(
    parameters: Parameters,
    skill: Extract<Parameters["skill"], { type: "S2" }>,
) {
    const normal = createNormal(parameters);
    const opening = startup.create("mon3tr/overload-begin", 8);
    const chain = healingChain(parameters.chain);
    const attack = createPrepared<object, object, Mon3tr>({
        ...slot,
        id: "mon3tr/overload",
        ...behavior<object, Mon3tr>(
            {
                projectileId: "projectile_chr_monstr_s2",
                chain,
                healingScale: 1,
                attach: echo(chain),
            },
            timing(20),
            (battle, source) => {
                const token = recipients(battle, source, ownsReconstruction)
                    .filter(inLayers(["GROUND"]))
                    .filter(inRange(source.position, resolveRange(source)))
                    .find((target) => ownsReconstruction(source, target));

                return token ? [ref(token)] : normalTargets(battle, source);
            },
        ),
    });
    const definition: Definition<object, object, Mon3tr> = {
        id: skill.id,
        sp: skill.sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        activation: {
            trigger: "MANUAL",
            startup: opening.id,
            ignoreRestrictions: [],
            cost: skill.cost,
            requirement: skill.cost,
            initialize: () => ({
                state: {},
                duration: { type: "TIME", durationTicks: skill.durationTicks },
            }),
            onStart: (battle, host) => resetAttack(battle, host, attack),
            onEnd: (battle, host) => resetAttack(battle, host, normal),
        },
    };

    return {
        skill: definition,
        action: {
            definitions: [normal, opening, attack],
            select: (battle: State, self: Mon3tr) => ({
                state: battle,
                value: [self.skill.activation?.lifecycle === "ACTIVE" ? attack.id : normal.id],
            }),
        },
    };
}
