import type { State as BattleState } from "../../../../../core/battle/index.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import * as effects from "../../../../../core/effect/index.js";
import { Direction } from "../../../../../core/geometry/direction.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import type { ActivationRef } from "../../../../../core/unit/capability/skill/index.js";
import * as vitality from "../../../../../core/unit/capability/vitality/index.js";
import { createAttack } from "./attack.js";
import { cooperation, firewall } from "./firewall.js";
import { createMode, openingTicks } from "./mode.js";
import type { Parameters } from "./parameters.js";
import type { benefits } from "./recovery.js";
import type { Yu } from "./unit.js";

type Benefits = ReturnType<typeof benefits>;

export function createS3(
    skill: Extract<Parameters["skill"], { type: "S3" }>,
    normal: string,
    personal: Benefits,
    shared: Benefits,
) {
    const attack = createAttack("yu/s3-attack", "PHYSICAL");
    const opening: actions.Definition<object, ActivationRef, Yu> = {
        id: "yu/ignite",
        normalAttack: false,
        applyWay: "NONE",
        period: { type: "FIXED", ticks: 0 },
        initialize: (battle) => ({ state: battle, value: {} }),
        prepare(battle, host) {
            const active = host.get(battle)!.skill.activation;

            return { state: battle, value: active?.lifecycle === "ACTIVE" ? ref(active) : null };
        },
        onTick: (battle, _host, self) =>
            battle.tick >= self.startedAtTick + openingTicks
                ? actions.finish(battle, ref(self))
                : battle,
    };

    function setPersonal(battle: BattleState, host: Ref<Yu>, enabled: boolean) {
        for (const effect of effects.forHost(battle, host)) {
            if (personal.some((aura) => effect.definition === aura)) {
                battle = effects.setEnabled(battle, ref(effect), enabled);
            }
        }

        return battle;
    }

    return {
        attack,
        ...createMode(skill, normal, attack.id, {
            opening,
            activationOf: (active) => active,
            bonus: vitality.setContribution("defense", {
                id: skill.id,
                group: null,
                value: [modifier({ multiplier: skill.defense })],
            }),
            clear: vitality.removeContribution("defense", skill.id),
            onEnter(battle, host, active) {
                battle = setPersonal(battle, host, false);
                const source = host.get(battle);
                if (source?.lifecycle !== "ACTIVE" || active.get(battle)?.lifecycle !== "ACTIVE") {
                    return battle;
                }

                const initial = {
                    source: host,
                    scopes: [active],
                    expiration: { type: "INFINITE" },
                    enabled: true,
                    durable: true,
                    resistable: false,
                } satisfies effects.Initial;

                const origin = source.occupancy.tile;
                const forward = Direction.vector(
                    source.occupancy.direction ?? source.facing.direction,
                );

                for (const aura of [...shared, cooperation(host, origin, forward, skill.burn)]) {
                    battle = effects.install(battle, host, aura, initial).state;

                    if (active.get(battle)?.lifecycle !== "ACTIVE") {
                        return battle;
                    }
                }

                return effects.install(
                    battle,
                    host,
                    firewall(origin, forward, skill.probability),
                    initial,
                ).state;
            },
            onLeave: (battle, host) =>
                host.get(battle)?.lifecycle === "ACTIVE" ? setPersonal(battle, host, true) : battle,
        }),
    };
}
