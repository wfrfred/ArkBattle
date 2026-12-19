import type { AttackHit } from "../../../../../core/battle/resource/damage.js";
import type { State as BattleState } from "../../../../../core/battle/index.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import * as projectile from "../../../../../core/projectile/index.js";
import { perSecondToPerTick, secondsToTicks } from "../../../../../core/tick.js";
import { resolveAttack } from "../../../../../core/unit/capability/offense/index.js";
import { canReceiveHp, type Vitality } from "../../../../../core/unit/capability/vitality/index.js";
import type { Unit } from "../../../../../core/unit/index.js";
import * as projectileEvent from "../../../../common/projectiles/event.js";
import * as tracking from "../../../../common/projectiles/tracking.js";
import type { Operator } from "../../../common/unit.js";
import { splash, type Impact } from "../aftershock.js";
import type { Parameters } from "./parameters.js";
import { sluggishAttachment } from "./talent.js";

type Target = Unit & Vitality;

interface ShotState extends tracking.FlightState, Impact {
    readonly target: Ref<Target>;
    readonly aftershockAt: number | null;
}

const radius = 0.9;
const speed = perSecondToPerTick(10);
const flightTicks = secondsToTicks(3);
const delay = secondsToTicks(0.15);

type Definition = projectile.Definition<ShotState, projectile.Slowable> &
    projectile.Eliminatable["definition"];

export function launcher({ aftershocks, talent }: Parameters) {
    const attach = talent === null ? undefined : sluggishAttachment(talent);

    function hit(battle: BattleState, self: projectile.Projectile<ShotState>, scale: number) {
        return splash(battle, self, radius, ["GROUND"], scale, attach);
    }

    const definition: Definition = {
        id: "projectile_chr_greyy2",
        eliminatable: true,
        target: (_battle, self) => (self.state.aftershockAt === null ? self.state.target : null),
        onTick(battle, self) {
            const identity = ref(self);
            if (self.state.aftershockAt !== null) {
                return battle.tick >= self.state.aftershockAt
                    ? projectile.remove(battle, identity, "ARRIVED")
                    : battle;
            }

            const delta = projectile.resolveMoveScale(self);
            const progress = tracking.advance(battle, self, speed, delta, flightTicks);

            const reached = progress.reason === "ARRIVED";
            battle = projectile.update(battle, identity, {
                position: progress.position,
                state: {
                    ...self.state,
                    destination: progress.destination,
                    elapsedTicks: progress.elapsedTicks,
                    aftershockAt: reached ? battle.tick + delay : null,
                },
            });

            if (progress.reason === "EXPIRED") {
                return projectile.remove(battle, identity, "EXPIRED");
            }

            if (!reached) {
                return battle;
            }

            battle = projectileEvent.impact(battle, self, null, progress.position);

            return hit(battle, identity.get(battle)!, 1);
        },
        onEnd(battle, self, reason) {
            if (reason === "ELIMINATED") {
                return battle;
            }
            if (self.state.aftershockAt === null) {
                battle = projectileEvent.impact(battle, self, null);
                battle = hit(battle, self, 1);
            }

            for (let index = 0; index < aftershocks.count; index++) {
                battle = hit(battle, self, aftershocks.scale);
            }

            return battle;
        },
    };

    return (
        battle: BattleState,
        source: Ref<Operator>,
        target: Ref<Target>,
        attackHit: AttackHit,
    ) => {
        const owner = source.get(battle);
        const victim = target.get(battle);
        if (
            owner?.lifecycle !== "ACTIVE" ||
            victim === undefined ||
            !canReceiveHp(battle, target)
        ) {
            return battle;
        }

        const result = projectile.initialize<ShotState, projectile.Slowable, Definition>(battle, {
            definition,
            move: { contributions: [] },
            side: owner.side.value,
            position: owner.position,
            state: {
                target,
                source,
                selectionSource: owner,
                attackHit,
                attack: resolveAttack(battle, owner),
                destination: victim.position,
                elapsedTicks: 0,
                aftershockAt: null,
            },
        });

        return projectileEvent.launch(result.state, result.value, source);
    };
}
