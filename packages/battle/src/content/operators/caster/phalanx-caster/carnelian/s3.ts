import { cardForUnit } from "../../../../../core/battle/deployment/index.js";
import { sourceOutput } from "../../../../../core/battle/resource/hp/damage/index.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import { ref } from "../../../../../core/common/ref.js";
import * as effects from "../../../../../core/effect/index.js";
import { TICKS_PER_SECOND } from "../../../../../core/tick.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import { setTiles } from "../../../../../core/unit/capability/range/index.js";
import { compose, setHook, removeHook, update, type Unit } from "../../../../../core/unit/index.js";
import { createAttack } from "./attack.js";
import { mode } from "./mode.js";
import type { Parameters } from "./parameters.js";

const id = "carnelian/mark";
const mark: effects.StackDefinition<object, Unit> = {
    id,
    group: {
        id,
        type: "STACK",
        merge: (current) => current + 1,
        maxCount: 5,
        maxEffectiveCount: 5,
        expirationPolicy: "END",
        refreshAtMax: false,
        partition: (battle, source) =>
            source === null ? null : (cardForUnit(battle, source) ?? source),
    },
    initialize: () => ({}),
};

export function createS3(
    parameters: Parameters,
    skill: Extract<Parameters["skill"], { type: "S3" }>,
) {
    const attack = createAttack("carnelian/feast", (battle, source, target, active, charged) => {
        if (!charged) {
            return battle;
        }

        return effects.install(battle, target, mark, {
            stackCount: 1,
            source,
            scopes: [ref(active)],
            expiration: { type: "INFINITE" },
            enabled: true,
            resistable: false,
            durable: false,
        }).state;
    });
    const definition = mode(parameters, attack.id, {
        onStart(battle, host, self) {
            battle = update(battle, host, setTiles(skill.range));

            if (!self.state.charged) {
                return battle;
            }

            return update(
                battle,
                host,
                setHook(sourceOutput, {
                    id,
                    priority: 0,
                    invoke(battle, { request }, amount) {
                        const effect = effects
                            .forHost(battle, request.target)
                            .find(
                                (e) =>
                                    e.definition === mark &&
                                    e.lifecycle === "ACTIVE" &&
                                    e.source === request.source,
                            );
                        const count =
                            effect && effects.hasStack(effect) ? effects.stacks(effect) : 0;

                        return { state: battle, value: amount * (1 + skill.damage * count) };
                    },
                }),
            );
        },
        onTick(battle, host, self) {
            const elapsed = battle.tick - self.startedAtTick;
            if (elapsed % TICKS_PER_SECOND !== 0) {
                return battle;
            }

            const ramp = Math.min(20, elapsed / TICKS_PER_SECOND) / 20;

            return update(
                battle,
                host,
                offense.setAttackContribution({
                    id,
                    group: null,
                    value: [modifier({ multiplier: skill.attack * ramp })],
                }),
            );
        },
        onEnd(battle, host, self) {
            battle = update(
                battle,
                host,
                compose(
                    setTiles(parameters.range),
                    offense.removeAttackContribution(id),
                    removeHook(sourceOutput, id),
                ),
            );

            if (self.state.charged) {
                for (const effect of effects
                    .all(battle)
                    .filter((e) => e.definition === mark)
                    .toArray()) {
                    battle = effects.remove(battle, ref(effect), "SKILL_ENDED");
                }
            }

            return battle;
        },
    });

    return { attack, definition };
}
