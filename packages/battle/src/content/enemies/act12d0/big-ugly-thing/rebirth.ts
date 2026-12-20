import * as damage from "../../../../core/battle/resource/hp/damage/index.js";
import * as targeting from "../../../../core/battle/targeting/index.js";
import { create as modifier } from "../../../../core/common/modifier.js";
import * as effects from "../../../../core/effect/index.js";
import { stun } from "../../../../core/effects/abnormal/index.js";
import { perSecondToPerTick, secondsToTicks } from "../../../../core/tick.js";
import * as actions from "../../../../core/unit/capability/action/index.js";
import { blockable } from "../../../../core/unit/capability/blocking/index.js";
import { setSpeedContribution } from "../../../../core/unit/capability/locomotion/index.js";
import { hasOffense, resolveAttack } from "../../../../core/unit/capability/offense/index.js";
import { canReceiveHp, setContribution } from "../../../../core/unit/capability/vitality/index.js";
import { all, compose, ref, update } from "../../../../core/unit/index.js";
import { periodicFixedHpLoss } from "../../../common/effects/hp-loss.js";
import { rebirth, type Host } from "../../mechanics/rebirth.js";
import type { Parameters } from "./parameters.js";
import type { BigUglyThing } from "./unit.js";

function explosion({ scale, stunTicks }: Parameters["bomb"]): effects.Definition<object, Host> {
    return {
        id: "big-ugly-thing/bomb",
        group: null,
        initialize: () => ({}),
        onEnd(battle, self, reason) {
            const host = self.ref.host;
            const source = host.get(battle);
            if (reason !== "EXPIRED" || source?.lifecycle !== "ACTIVE" || !hasOffense(source)) {
                return battle;
            }

            const targets = all(battle)
                .filter(targeting.damage(source)(battle))
                .filter(targeting.inCategories(["DEFAULT"]))
                .filter(targeting.inLayers(["GROUND"]))
                .filter(
                    targeting.inRange(source.position, [
                        { type: "CIRCLE", offset: [0, 0], radius: 3 },
                    ]),
                )
                .map(ref)
                .toArray();
            const power = resolveAttack(battle, source);

            for (const target of targets) {
                if (!canReceiveHp(battle, target)) {
                    continue;
                }

                battle = damage.deal(
                    battle,
                    damage.createRequest({
                        source: host,
                        target,
                        attackHit: null,
                        applyWay: "MELEE",
                        parameters: { type: "PHYSICAL", attack: { power, multiplier: scale } },
                    }),
                ).state;

                if (canReceiveHp(battle, target)) {
                    battle = effects.install(battle, target, stun, {
                        source: host,
                        scopes: [],
                        expiration: effects.duration(stunTicks),
                        enabled: true,
                        resistable: true,
                        durable: false,
                    }).state;
                }
            }

            return battle;
        },
    };
}

const id = "big-ugly-thing/bird";

export function isBird(self: BigUglyThing) {
    return self.locomotion.speed.contributions.some((entry) => entry.id === id);
}

export function eject({ rebirthTicks, bomb, bird }: Parameters) {
    const restriction = { id, group: null, value: { allows: () => false } };
    const bonus = (addition: number) => ({ id, group: null, value: [modifier({ addition })] });
    const run = compose(
        actions.setRestriction(restriction),
        blockable.setRestriction(restriction),
        setSpeedContribution(bonus(perSecondToPerTick(bird.speed))),
        setContribution("defense", bonus(bird.defense)),
        setContribution("resistance", bonus(bird.resistance)),
    );
    const blast = explosion(bomb);
    const loss = { id, group: null, ...periodicFixedHpLoss(bird.loss, secondsToTicks(1)) };

    return rebirth({
        ticks: rebirthTicks,
        ratio: 1,
        rechargeRatio: 0.5,
        onStart: (battle, host, scope) =>
            effects.install(battle, host, blast, {
                source: host,
                scopes: [scope],
                expiration: { type: "DEADLINE", tick: battle.tick + secondsToTicks(2.17) },
                enabled: true,
                durable: true,
                resistable: false,
            }).state,
        onReturn: (battle, host) =>
            effects.install(update(battle, host, run), host, loss, {
                source: null,
                scopes: [],
                expiration: { type: "INFINITE" },
                enabled: true,
                durable: true,
                resistable: false,
            }).state,
    });
}
