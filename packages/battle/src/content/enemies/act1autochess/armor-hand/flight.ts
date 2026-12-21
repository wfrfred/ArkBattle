import { targetApplied } from "../../../../core/battle/resource/hp/damage/index.js";
import type { Spawn } from "../../../../core/battle/schedule/index.js";
import type { Ref } from "../../../../core/common/ref.js";
import { Vec2 } from "../../../../core/common/vector.js";
import * as effects from "../../../../core/effect/index.js";
import { Tile, World } from "../../../../core/geometry/coordinate.js";
import * as actions from "../../../../core/unit/capability/action/index.js";
import * as locomotion from "../../../../core/unit/capability/locomotion/index.js";
import { reassign } from "../../../../core/unit/capability/route/index.js";
import { isAlive } from "../../../../core/unit/capability/vitality/index.js";
import { compose, ref, relocate, removing, setHook, update } from "../../../../core/unit/index.js";
import * as timed from "../../../common/actions/timed.js";
import { destination } from "./action.js";
import { impact } from "./impact.js";
import { knockdown } from "./knockdown.js";
import type { Parameters } from "./parameters.js";
import { docked } from "./passive.js";
import { branch, returnHome } from "./return.js";
import type { ArmorHand, Definition } from "./unit.js";

interface Flight {
    readonly remaining: number | null;
}

function countHits(
    host: Ref<ArmorHand>,
    action: Ref<actions.Action<Flight>>,
    down: effects.Definition<object, ArmorHand>,
    durationTicks: number,
) {
    return setHook(targetApplied, {
        id: "armor-hand/hits",
        priority: 0,
        invoke(state, { request }) {
            const remaining = action.get(state)?.state.remaining;
            const owner = host.get(state);
            if (
                !remaining ||
                request.nature === "LOSS" ||
                owner?.lifecycle !== "ACTIVE" ||
                !isAlive(owner)
            ) {
                return { state, value: undefined };
            }

            state = actions.setState(state, action, { remaining: remaining - 1 });

            if (remaining === 1) {
                state = effects.install(state, host, down, {
                    source: host,
                    scopes: [],
                    enabled: true,
                    expiration: effects.duration(durationTicks),
                    resistable: false,
                    durable: false,
                }).state;
            }

            return { state, value: undefined };
        },
    });
}

export function launch(parameters: Parameters, next: () => Definition) {
    const land = impact(parameters);

    return timed.create<Flight, { blink: Spawn; home: Spawn }, ArmorHand, "BLINK">({
        id: "Launch",
        normalAttack: false,
        applyWay: "NONE",
        period: { type: "TIME_RATE", mode: "DELTA", ticks: parameters.cooldownTicks },
        initialize: (state) => ({ state, value: { remaining: null } }),
        scalePeriod: null,
        prepare(state) {
            const blink = branch(state, parameters.blink);
            const home = branch(state, parameters.origin);

            return {
                state,
                value:
                    blink && home
                        ? {
                              round: { blink, home },
                              timing: {
                                  type: "FIXED",
                                  durationTicks: 63,
                                  triggers: [{ type: "BLINK", offsetTicks: 41 }],
                              },
                          }
                        : null,
            };
        },
        onStart: timed.reportStart,
        onEnd: (battle, _host, _self, action) => actions.resetCooldown(battle, action),
        onTrigger(battle, host, self, action) {
            const hand = host.get(battle)!;
            const target = destination(battle, hand);
            const guard = effects
                .forHost(battle, host)
                .find((effect) => effect.definition === docked);
            if (!target || !guard) {
                return battle;
            }

            const { blink, home } = self.state.round;
            const down = knockdown(parameters, home, next);
            battle = effects.remove(battle, ref(guard), "LAUNCH");

            if (host.get(battle)?.lifecycle !== "ACTIVE") {
                return battle;
            }

            battle = actions.setState(battle, action, { remaining: parameters.hits });
            battle = update(
                battle,
                host,
                compose(
                    countHits(host, action, down, parameters.downTicks),
                    setHook(removing, {
                        id: "armor-hand/arrival",
                        priority: 0,
                        invoke(state, { reason }) {
                            const owner = host.get(state);
                            if (reason === "EXIT" && owner && action.get(state)?.state.remaining) {
                                state = land(state, owner);
                                state = returnHome(state, owner, home, next());
                            }

                            return { state, value: undefined };
                        },
                    }),
                    locomotion.setMode("FLY"),
                    reassign(ref(hand.route.main), {
                        ...blink.plan,
                        // A target on the blink tile would otherwise reach the exit during Launch_End.
                        checkpoints: [
                            {
                                type: "WAIT",
                                anchor: "BATTLE",
                                tick: self.state.clock.timing.finishAtTick!,
                                timer: null,
                            },
                            ...blink.plan.checkpoints,
                        ],
                        destination: {
                            type: "EXIT",
                            position: World.toTile(target),
                            requireFinish: true,
                        },
                    }),
                ),
            );

            return relocate(
                battle,
                host,
                Vec2.add(Tile.center(blink.plan.startPosition), blink.offset),
            );
        },
    });
}
