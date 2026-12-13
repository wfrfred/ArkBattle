import * as damage from "../../../../../core/battle/resource/hp/damage/index.js";
import * as targeting from "../../../../../core/battle/targeting/index.js";
import * as effects from "../../../../../core/effect/index.js";
import { bind, bindImmunity, hasImmunity } from "../../../../../core/effects/abnormal/index.js";
import { secondsToTicks } from "../../../../../core/tick.js";
import { hasSide } from "../../../../../core/unit/capability/classification/index.js";
import { hasOffense, resolveAttack } from "../../../../../core/unit/capability/offense/index.js";
import { canReceiveHp } from "../../../../../core/unit/capability/vitality/index.js";
import {
    all,
    ref,
    setHook,
    removeHook,
    removing,
    update,
    type Unit,
} from "../../../../../core/unit/index.js";
import * as replacement from "../../../../common/actions/replacement.js";
import * as singleTarget from "../../../../common/projectiles/single-target.js";
import { definition, hasTarget, impact, selectTargets, type Hit, type Swing } from "../action.js";
import { normalBehavior, timing } from "./attack.js";
import type { Parameters } from "./parameters.js";
import type { Qiubai } from "./unit.js";

function explosion(
    scale: number,
): effects.Definition<{ readonly immuneAtDeparture: boolean }, Unit> {
    return {
        id: "qiubai/feather",
        group: null,
        initialize: () => ({ immuneAtDeparture: false }),
        onEnable(battle, self) {
            const timer = ref(self);

            return update(
                battle,
                timer.host,
                setHook(removing, {
                    id: `@effect/${self.id}/bind-immunity`,
                    priority: 0,
                    invoke(battle) {
                        // The host is already ENDING here. Its immunity providers are torn down before onEnd.
                        const immuneAtDeparture = effects
                            .forHost(battle, timer.host)
                            .some(
                                (effect) =>
                                    effect.definition.id === bindImmunity.id &&
                                    effect.lifecycle === "ACTIVE",
                            );

                        return {
                            state: effects.setState(battle, timer, { immuneAtDeparture }),
                            value: undefined,
                        };
                    },
                }),
            );
        },
        onDisable: (battle, self) =>
            update(battle, self.ref.host, removeHook(removing, `@effect/${self.id}/bind-immunity`)),
        onEnd(battle, self) {
            const source = self.source?.get(battle);
            const center = self.ref.host.get(battle);
            if (
                source?.lifecycle !== "ACTIVE" ||
                !hasSide(source) ||
                !hasOffense(source) ||
                center === undefined ||
                self.state.immuneAtDeparture ||
                hasImmunity(battle, self.ref.host, bindImmunity)
            ) {
                return battle;
            }

            const host = ref(source);
            const targets = all(battle)
                .filter(targeting.damage(source)(battle))
                .filter(targeting.inCategories(["DEFAULT"]))
                .filter(targeting.inLayers(["GROUND", "AIR"]))
                .filter(
                    targeting.inRange(center.position, [
                        { type: "CIRCLE", offset: [0, 0], radius: 1.7 },
                    ]),
                )
                .map(ref)
                .toArray();

            for (const target of targets) {
                const current = host.get(battle);
                if (current?.lifecycle !== "ACTIVE") {
                    break;
                }

                if (!canReceiveHp(battle, target)) {
                    continue;
                }

                battle = damage.deal(
                    battle,
                    damage.createRequest({
                        source: host,
                        target,
                        applyWay: "NONE",
                        attackType: "SPLASH",
                        attackHit: null,
                        parameters: {
                            type: "ARTS",
                            attack: { power: resolveAttack(battle, current), multiplier: scale },
                        },
                    }),
                ).state;
            }

            return battle;
        },
    };
}

export function createS1(skill: Extract<Parameters["skill"], { type: "S1" }>, rangedScale: number) {
    const normal = normalBehavior(rangedScale);
    const timer = explosion(skill.splashScale);
    const enhanced = definition<Qiubai, Swing, Hit>({
        id: normal.id,
        type: "PHYSICAL",
        prepare: (battle, host) => ({
            state: battle,
            value: {
                hitType: "PHYSICAL",
                targets: selectTargets(battle, host.get(battle)!, 1),
                timing,
                data: { way: "RANGED", scale: 1 },
            },
        }),
        sample: (battle, _swing, hit) => ({ state: battle, value: hit }),
        impact,
        launch: singleTarget.create<Qiubai, Hit>(
            {
                id: "projectile_chr_qiubai_s1",
                speedPerSecond: 10,
                lifetimeTicks: secondsToTicks(1),
            },
            (battle, host, target, hit) => {
                const initial: effects.Initial = {
                    source: host,
                    scopes: [],
                    expiration: effects.duration(skill.bindTicks),
                    enabled: true,
                    durable: false,
                    resistable: false,
                };
                battle = effects.install(battle, target, timer, initial).state;
                battle = effects.install(battle, target, bind, initial).state;

                return impact(battle, host, target, hit);
            },
        ),
    });

    return replacement.create<object, Swing, Qiubai>({
        ...normal,
        skill,
        normal,
        enhanced: {
            ...enhanced,
            hasTarget,
            onRelease: replacement.refundSingleTargetOnLoss(skill.cost),
        },
    });
}
