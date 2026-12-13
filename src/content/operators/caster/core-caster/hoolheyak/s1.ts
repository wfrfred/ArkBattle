import { topK } from "../../../../../core/common/collection/order.js";
import { ref } from "../../../../../core/common/ref.js";
import * as effects from "../../../../../core/effect/index.js";
import { resolveAttack } from "../../../../../core/unit/capability/offense/index.js";
import { canReceiveHp } from "../../../../../core/unit/capability/vitality/index.js";
import type { Unit } from "../../../../../core/unit/index.js";
import { roundHit } from "../../../../common/actions/attack.js";
import * as replacement from "../../../../common/actions/replacement.js";
import * as singleTarget from "../../../../common/projectiles/single-target.js";
import { hatred } from "../../../../common/targeting.js";
import { candidates } from "../attack.js";
import { impact, normalDefinition, timing, type Snapshot } from "./attack.js";
import type { Parameters } from "./parameters.js";
import type { Hoolheyak } from "./unit.js";

const mark: effects.Definition<object, Unit> = {
    id: "hoolheyak/sole-target",
    group: { id: "hoolheyak/sole-target", type: "UNIQUE", partition: (_battle, source) => source },
    initialize: () => ({}),
};

export function createS1(
    skill: Extract<Parameters["skill"], { type: "S1" }>,
    silenceTicks: number,
) {
    const normal = normalDefinition(silenceTicks);
    const launch = singleTarget.create<Hoolheyak, Snapshot>(
        { id: "projectile_chr_heyak_s1", speedPerSecond: 12, lifetimeTicks: 300 },
        (battle, host, target, snapshot) => {
            const marker = effects
                .forHost(battle, target)
                .find(
                    (effect) =>
                        effect.definition === mark &&
                        effect.source === host &&
                        effect.lifecycle === "ACTIVE",
                );
            if (marker !== undefined) {
                battle = effects.remove(battle, ref(marker));
            }

            return impact(
                battle,
                host,
                target,
                snapshot,
                skill.scale,
                marker ? skill.levitateTicks : 0,
                silenceTicks,
            );
        },
    );

    return replacement.create<object, object, Hoolheyak>({
        ...normal,
        skill,
        normal,
        enhanced: {
            ...normal,
            hasTarget: (battle, source) => candidates(battle, source).some(() => true),
            prepare(state, host) {
                const targets = topK(candidates(state, host.get(state)!), 2, hatred(state)).map(
                    ref,
                );

                return { state, value: { hitType: "ARTS", timing, targets, data: {} } };
            },
            output(battle, host, self) {
                const { round } = self.state;
                const targets = round.targets.filter((target) => canReceiveHp(battle, target));
                if (targets.length === 1) {
                    battle = effects.install(battle, targets[0]!, mark, {
                        source: host,
                        scopes: [],
                        enabled: true,
                        resistable: false,
                        durable: true,
                        expiration: { type: "INFINITE" },
                    }).state;
                }
                for (const target of targets) {
                    const source = host.get(battle);
                    if (
                        source?.lifecycle !== "ACTIVE" ||
                        ref(self).get(battle)?.lifecycle !== "ACTIVE"
                    ) {
                        break;
                    }

                    battle = launch(battle, host, target, {
                        power: resolveAttack(battle, source),
                        hit: roundHit(round),
                    });
                }

                return battle;
            },
        },
    });
}
