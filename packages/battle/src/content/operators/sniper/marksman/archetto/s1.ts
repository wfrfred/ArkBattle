import * as targeting from "../../../../../core/battle/targeting/index.js";
import { topK } from "../../../../../core/common/collection/order.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import * as projectiles from "../../../../../core/projectile/index.js";
import { perSecondToPerTick } from "../../../../../core/tick.js";
import type { Action } from "../../../../../core/unit/capability/action/index.js";
import { resolveAttack } from "../../../../../core/unit/capability/offense/index.js";
import { canReceiveHp } from "../../../../../core/unit/capability/vitality/index.js";
import { currentRoundHit, roundHit, type State } from "../../../../common/actions/attack.js";
import * as replacement from "../../../../common/actions/replacement.js";
import * as projectileEvent from "../../../../common/projectiles/event.js";
import * as tracking from "../../../../common/projectiles/tracking.js";
import { hasTarget } from "../targeting.js";
import { hit, lifetimeTicks, nearby, normal, slot, type Shot, type Target } from "./attack.js";
import type { Parameters } from "./parameters.js";
import type { Archetto } from "./unit.js";

interface Main extends Shot {
    readonly action: Ref<Action<object, State<replacement.Round>>>;
    readonly selectionSource: Archetto;
}

interface Fragment extends tracking.FlightState, Shot {
    readonly source: Ref<Archetto>;
    readonly target: Ref<Target>;
}

type Capabilities = projectiles.Slowable & projectiles.Eliminatable;

function fragment(scale: number) {
    const definition: projectiles.Definition<Fragment, Capabilities> &
        projectiles.Eliminatable["definition"] = {
        id: "projectile_chr_archet_s1_2",
        eliminatable: true,
        target: tracking.target,
        onTick(battle, self) {
            const progress = tracking.advance(
                battle,
                self,
                perSecondToPerTick(6),
                projectiles.resolveMoveScale(self),
                lifetimeTicks,
            );
            battle = projectiles.update(battle, ref(self), {
                position: progress.position,
                state: {
                    ...self.state,
                    destination: progress.destination,
                    elapsedTicks: progress.elapsedTicks,
                },
            });

            return progress.reason === null
                ? battle
                : projectiles.remove(battle, ref(self), progress.reason);
        },
        onEnd(battle, self, reason) {
            const { state } = self;
            if (reason === "ELIMINATED" || !canReceiveHp(battle, state.target)) {
                return battle;
            }

            battle = projectileEvent.impact(battle, self, state.target);

            return hit(battle, state.source, state.target, state, scale);
        },
    };

    return definition;
}

export function createS1(skill: Extract<Parameters["skill"], { type: "S1" }>) {
    const child = fragment(skill.secondaryScale);
    const launch = tracking.standard<Archetto, Target, Main>(
        { id: "projectile_chr_archet_s1", speedPerSecond: 10, lifetimeTicks },
        (battle, self, reason) => {
            if (reason === "ELIMINATED") {
                return battle;
            }

            const { source, target, snapshot } = self.state;
            if (canReceiveHp(battle, target)) {
                battle = projectileEvent.impact(battle, self, target);
            } else if (reason === "ARRIVED") {
                battle = projectileEvent.impact(battle, self, null);
            }
            if (reason === "ARRIVED") {
                const owner = source.get(battle) ?? snapshot.selectionSource;
                const candidates = nearby(battle, owner, self.position).filter(
                    (unit) => ref(unit) !== target,
                );
                const selected = topK(
                    candidates,
                    skill.secondaryCount,
                    targeting.distance(self.position),
                );

                for (const receiver of selected) {
                    const { action } = snapshot;
                    // The normal attack shares the slot, but owns a different native ability.
                    const round = action.get(battle)?.execution?.state.round;
                    const attackHit =
                        round !== undefined && round.data.activation !== null
                            ? currentRoundHit(battle, action)
                            : null;
                    const created = projectiles.initialize<Fragment, Capabilities, typeof child>(
                        battle,
                        {
                            definition: child,
                            position: self.position,
                            side: self.side,
                            move: { contributions: [] },
                            state: {
                                source,
                                target: ref(receiver),
                                destination: receiver.position,
                                elapsedTicks: 0,
                                power: snapshot.power,
                                attackHit,
                            },
                        },
                    );
                    battle = projectileEvent.launch(created.state, created.value, null);
                }
            }

            return hit(battle, source, target, snapshot, skill.scale);
        },
    );

    return replacement.create<object, object, Archetto>({
        ...slot,
        skill,
        normal,
        enhanced: {
            ...normal,
            hasTarget,
            onRelease: replacement.refundSingleTargetOnLoss(skill.cost),
            output(battle, host, self, action) {
                const source = host.get(battle)!;

                return launch(battle, host, self.state.round.targets[0], {
                    action,
                    selectionSource: source,
                    power: resolveAttack(battle, source),
                    attackHit: roundHit(self.state.round),
                }).state;
            },
        },
    });
}
