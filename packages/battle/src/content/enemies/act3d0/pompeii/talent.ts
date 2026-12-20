import * as damage from "../../../../core/battle/resource/hp/damage/index.js";
import * as targeting from "../../../../core/battle/targeting/index.js";
import { create as modifier } from "../../../../core/common/modifier.js";
import { advance, periodic, type PeriodicTimer } from "../../../../core/common/timer.js";
import * as effects from "../../../../core/effect/index.js";
import { suppressWhile } from "../../../../core/effects/abnormal/index.js";
import { Hooks } from "../../../../core/hook.js";
import * as actions from "../../../../core/unit/capability/action/index.js";
import { blockable } from "../../../../core/unit/capability/blocking/index.js";
import { hasSide } from "../../../../core/unit/capability/classification/index.js";
import { canReceiveHp, hpRatio, living } from "../../../../core/unit/capability/vitality/index.js";
import { all, ref, tick, update, type Unit } from "../../../../core/unit/index.js";
import type { Parameters } from "./parameters.js";

function eruption({ intervalTicks, power }: Parameters["eruption"]) {
    const id = "pompeii/eruption";
    const blast: effects.Definition<PeriodicTimer, Unit> = {
        id,
        group: null,
        initialize: () => periodic(intervalTicks),
        onTick(battle, self) {
            const { triggered, timer } = advance(self.state, 1);
            battle = effects.setState(battle, ref(self), timer);

            if (!triggered) {
                return battle;
            }

            const source = self.ref.host;
            const owner = source.get(battle)!;
            if (!hasSide(owner)) {
                return battle;
            }

            const targets = all(battle)
                .filter(targeting.damage(owner)(battle))
                .filter(targeting.inCategories(["DEFAULT"]))
                .filter(targeting.inLayers(["GROUND"]))
                .filter(
                    targeting.inRange(owner.position, [
                        { type: "CIRCLE", offset: [0, 0], radius: 1.4 },
                    ]),
                )
                .map(ref)
                .toArray();

            for (const target of targets) {
                if (source.get(battle)?.lifecycle !== "ACTIVE") {
                    break;
                }

                if (!canReceiveHp(battle, target)) {
                    continue;
                }

                battle = damage.deal(
                    battle,
                    damage.createRequest({
                        source,
                        target,
                        attackHit: null,
                        applyWay: "NONE",
                        attackType: "SPLASH",
                        parameters: { type: "ARTS", attack: { power } },
                    }),
                ).state;
            }

            return battle;
        },
    };
    const enabled = suppressWhile(blast, ["STUN", "FROZEN", "LEVITATE"]);

    return Hooks.empty()
        .set(blockable.acquired, {
            id,
            priority: 0,
            invoke(battle, { host }) {
                return {
                    state: effects.install(battle, host, enabled, {
                        source: host,
                        scopes: [],
                        expiration: { type: "INFINITE" },
                        enabled: true,
                        durable: false,
                        resistable: false,
                    }).state,
                    value: undefined,
                };
            },
        })
        .set(blockable.released, {
            id,
            priority: 0,
            invoke(battle, { host }) {
                return {
                    state: effects.removeMatching(
                        battle,
                        host,
                        (e) => e.definition === enabled,
                        "UNBLOCKED",
                    ),
                    value: undefined,
                };
            },
        });
}

export function talent(parameters: Parameters) {
    const id = "pompeii/haste";
    const boost = actions.setSpeedContribution({
        id,
        group: null,
        value: [modifier({ addition: parameters.speedBonus })],
    });
    const clear = actions.removeSpeedContribution(id);

    return eruption(parameters.eruption).set(tick, {
        id,
        priority: 0,
        invoke(battle, previous) {
            const self = ref(previous).get(battle)!;
            if (living(self) && actions.hasAction(self)) {
                battle = update(
                    battle,
                    ref(self),
                    hpRatio(self) <= parameters.threshold ? boost : clear,
                );
            }

            return { state: battle, value: undefined };
        },
    });
}
