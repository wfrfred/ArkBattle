import * as targeting from "../../../../core/battle/targeting/index.js";
import { topK } from "../../../../core/common/collection/order.js";
import { ref, type Ref } from "../../../../core/common/ref.js";
import { Vec2 } from "../../../../core/common/vector.js";
import * as effects from "../../../../core/effect/index.js";
import { bind, silenceableAction } from "../../../../core/effects/abnormal/index.js";
import { resetCooldown } from "../../../../core/unit/capability/action/index.js";
import { rank, side, type Sided } from "../../../../core/unit/capability/classification/index.js";
import { fromVector, hasFacing, turn } from "../../../../core/unit/capability/facing/index.js";
import { hasLocomotion } from "../../../../core/unit/capability/locomotion/index.js";
import { isPresent } from "../../../../core/unit/capability/presence/index.js";
import { hasSkill, modify } from "../../../../core/unit/capability/skill/index.js";
import { allowsRestrictions } from "../../../../core/unit/capability/targetable/capability.js";
import { living } from "../../../../core/unit/capability/vitality/index.js";
import { all, remove, type Unit } from "../../../../core/unit/index.js";
import * as timed from "../../../common/actions/timed.js";
import { hatred } from "../../../common/targeting.js";
import { grabOffsetTicks, type Parameters } from "./parameters.js";

const captureId = "simulated-black-cloud/captured";

function captured(gain: number) {
    const effect: effects.Definition<object, Unit> = {
        id: captureId,
        group: { id: captureId, type: "UNIQUE" },
        initialize: () => ({}),
        onEnd(battle, self) {
            const source = self.source?.get(battle);
            const target = self.ref.host.get(battle);
            if (
                source?.lifecycle !== "ACTIVE" ||
                !hasSkill(source) ||
                target?.lifecycle !== "ACTIVE"
            ) {
                return battle;
            }

            battle = modify(battle, ref(source), gain, false).state;

            return remove(battle, self.ref.host, { reason: "DEATH", killer: ref(source) });
        },
    };

    return effects.composeEffect(effect, [bind]);
}

interface Capture {
    readonly targets: readonly [Ref<Unit>, ...Ref<Unit>[]];
}

export function createGrab({
    rangeRadius,
    captureRadiusScale,
    durationTicks,
    grabCooldown,
    gain,
}: Parameters) {
    const trap = captured(gain);
    const radius = rangeRadius * captureRadiusScale;
    const grab = timed.create<object, Capture, Sided, "GRAB">({
        id: "KillOthers",
        normalAttack: false,
        applyWay: "NONE",
        period: { type: "TIME_RATE", mode: "DELTA", ticks: grabCooldown },
        scalePeriod: null,
        initialize: (battle) => ({ state: battle, value: {} }),
        prepare(battle, host) {
            const source = host.get(battle)!;
            const candidates = all(battle)
                .filter(living)
                .filter(isPresent)
                .filter(side(source.side.value))
                .filter(rank(["NORMAL"]))
                .filter(targeting.inCategories(["DEFAULT"]))
                .filter(targeting.inLayers(["AIR"]))
                .filter(
                    targeting.inRange(source.position, [
                        { type: "CIRCLE", offset: [0, 0], radius },
                    ]),
                )
                .filter(allowsRestrictions(battle, source))
                .filter(
                    (target) =>
                        target.ref.id !== host.id &&
                        hasLocomotion(target) &&
                        target.locomotion.mode === "FLY" &&
                        !effects
                            .forHost(battle, ref(target))
                            .some((e) => e.definition.id === captureId && e.lifecycle === "ACTIVE"),
                );
            const [first, ...others] = topK(candidates, 3, hatred(battle)).map(ref);

            return {
                state: battle,
                value:
                    first === undefined
                        ? null
                        : {
                              timing: {
                                  type: "FIXED",
                                  durationTicks,
                                  triggers: [{ type: "GRAB", offsetTicks: grabOffsetTicks }],
                              },
                              round: { targets: [first, ...others] },
                          },
            };
        },
        onStart(battle, host, self) {
            battle = timed.reportStart(battle, host, self);
            const source = host.get(battle)!;
            const target = self.state.round.targets[0].get(battle)!;
            const direction = fromVector(Vec2.sub(target.position, source.position));
            if (hasFacing(source) && direction !== null) {
                battle = turn(battle, ref(source), direction);
            }

            return effects.install(battle, host, bind, {
                source: host,
                scopes: [ref(self)],
                expiration: { type: "INFINITE" },
                enabled: true,
                resistable: false,
                durable: false,
            }).state;
        },
        onTrigger(battle, host, self) {
            for (const target of self.state.round.targets) {
                if (ref(self).get(battle)?.lifecycle !== "ACTIVE") {
                    break;
                }
                if (target.get(battle)?.lifecycle !== "ACTIVE") {
                    continue;
                }

                battle = effects.install(battle, target, trap, {
                    source: host,
                    scopes: [],
                    expiration: effects.duration(durationTicks),
                    enabled: true,
                    resistable: false,
                    durable: false,
                }).state;
            }

            return battle;
        },
        onEnd: (battle, _host, _self, action) => resetCooldown(battle, action),
    });

    return silenceableAction(grab, "BLOCK_START");
}
