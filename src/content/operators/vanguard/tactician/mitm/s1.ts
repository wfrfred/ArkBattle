import { dp } from "../../../../../core/battle/deployment/index.js";
import * as damage from "../../../../../core/battle/resource/hp/damage/index.js";
import * as targeting from "../../../../../core/battle/targeting/index.js";
import { fromTiles } from "../../../../../core/geometry/range.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import { resolveAttack } from "../../../../../core/unit/capability/offense/index.js";
import * as skills from "../../../../../core/unit/capability/skill/index.js";
import { all, ref } from "../../../../../core/unit/index.js";
import { roundHit, createRelease, resetAttack } from "../../../../common/actions/attack.js";
import { isLive, selfDestruct } from "../rally-point.js";
import type { Skill } from "./parameters.js";
import { mainCar } from "./summons/query.js";
import type { Mitm } from "./unit.js";

interface Cast {
    readonly activation: skills.ActivationRef;
}

export function createS1(skill: Extract<Skill, { type: "S1" }>, normal: { readonly id: string }) {
    const cast = createRelease<object, Cast, Mitm>({
        id: "mitm/cast-s1",
        normalAttack: false,
        applyWay: "NONE",
        period: { type: "FIXED", ticks: 0 },
        initialize: (battle) => ({ state: battle, value: {} }),
        prepare(battle, host) {
            const active = host.get(battle)?.skill.activation;

            return {
                state: battle,
                value:
                    active?.lifecycle !== "ACTIVE"
                        ? null
                        : {
                              hitType: "PHYSICAL",
                              timing: {
                                  type: "SCALED",
                                  beginTicks: 0,
                                  durationTicks: 30,
                                  minScale: 0.1,
                                  maxScale: null,
                                  triggers: [{ type: "RELEASE", offsetTicks: 11 }],
                              },
                              data: { activation: ref(active) },
                          },
            };
        },
        onStart: (battle) => dp.modify(battle, skill.dp),
        output(battle, host, self) {
            const car = mainCar(battle, host);
            if (car === undefined || !isLive(battle, car)) {
                return battle;
            }

            const source = host.get(battle)!;
            const targets = all(battle)
                .filter(targeting.damage(source)(battle))
                .filter(targeting.inCategories(["DEFAULT"]))
                .filter(targeting.inLayers(["GROUND"]))
                .filter(
                    targeting.inRange(car.get(battle)!.position, fromTiles(skill.area, "RIGHT")),
                )
                .map(ref)
                .toArray();

            for (const target of targets) {
                const current = host.get(battle);
                if (current?.lifecycle !== "ACTIVE") {
                    return battle;
                }

                const request = damage.createRequest({
                    attackHit: roundHit(self.state.round),
                    source: host,
                    target,
                    applyWay: "NONE",
                    parameters: {
                        type: "PHYSICAL",
                        attack: {
                            power: resolveAttack(battle, current),
                            multiplier: skill.damageScale,
                        },
                    },
                });
                battle = damage.applyDamage(
                    request,
                    damage.calculateDamage(battle, request, null),
                    null,
                ).state;
            }

            return selfDestruct(battle, car);
        },
        onEnd(battle, _host, self, _action, end) {
            const { activation } = self.state.round.data;

            return end.type === "FINISHED"
                ? skills.finish(battle, activation)
                : skills.cancel(battle, activation, end.reason);
        },
    });
    const definition = {
        id: skill.id,
        sp: skill.sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        activation: {
            trigger: "MANUAL",
            startup: null,
            cost: skill.cost,
            requirement: skill.cost,
            ignoreRestrictions: [],
            initialize: () => ({ state: {}, duration: { type: "INFINITE" } }),
            onStart(battle, host, active) {
                battle = resetAttack(battle, host, cast);
                const source = host.get(battle);
                if (
                    source?.lifecycle !== "ACTIVE" ||
                    ref(active).get(battle)?.lifecycle !== "ACTIVE"
                ) {
                    return battle;
                }

                const started = actions.start(battle, ref(source.action.actions.get(cast)!));

                return started.value === null
                    ? skills.cancel(started.state, ref(active), "INTERRUPTED")
                    : started.state;
            },
            onEnd(battle, host, active) {
                const execution = host.get(battle)?.action.actions.get(cast)?.execution;
                if (
                    execution?.lifecycle === "ACTIVE" &&
                    execution.state.round.data.activation === ref(active)
                ) {
                    battle = actions.cancel(battle, ref(execution), "MODE_CHANGED");
                }

                const current = host.get(battle);

                return current?.lifecycle === "ACTIVE"
                    ? actions.clearCooldown(battle, ref(current.action.actions.get(normal.id)!))
                    : battle;
            },
        },
    } satisfies skills.Definition<object, object, Mitm>;

    return { cast, skill: definition };
}
