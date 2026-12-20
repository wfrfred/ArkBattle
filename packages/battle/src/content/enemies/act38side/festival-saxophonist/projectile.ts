import * as damage from "../../../../core/battle/resource/hp/damage/index.js";
import type { Ref } from "../../../../core/common/ref.js";
import { duration, install, type Definition } from "../../../../core/effect/index.js";
import * as projectile from "../../../../core/projectile/index.js";
import { perSecondToPerTick } from "../../../../core/tick.js";
import * as actions from "../../../../core/unit/capability/action/index.js";
import { resolveAttack, type Offense } from "../../../../core/unit/capability/offense/index.js";
import { canReceiveHp, type Vitality } from "../../../../core/unit/capability/vitality/index.js";
import { ref, type Unit } from "../../../../core/unit/index.js";
import * as projectileEvent from "../../../common/projectiles/event.js";
import * as tracking from "../../../common/projectiles/tracking.js";
import { deal } from "../../common/elemental-damage.js";
import type { Parameters } from "./parameters.js";

export interface Link extends tracking.State {
    readonly source: Ref<Unit & Offense>;
    readonly target: Ref<Unit & Vitality>;
    readonly cast: actions.ExecutionRef;
    readonly nextHit: number | null;
    readonly attackHit: damage.AttackHit;
}

export function lasso({ hitTicks, scale, burn }: Parameters["fire"]): projectile.Definition<Link> {
    return {
        id: "projectile_enemy_cnvsax",
        target: tracking.target,
        onTick(battle, self) {
            const { source, target, cast, nextHit, attackHit } = self.state;
            const owner = source.get(battle);
            const receiver = target.get(battle);
            if (owner?.lifecycle !== "ACTIVE" || cast.get(battle)?.lifecycle !== "ACTIVE") {
                return projectile.remove(battle, ref(self), "SOURCE_UNAVAILABLE");
            }
            if (!receiver || !canReceiveHp(battle, target)) {
                return projectile.remove(battle, ref(self), "EXPLICIT");
            }
            if (nextHit === null) {
                const progress = tracking.move(battle, self, perSecondToPerTick(10), 1);
                if (!progress.reached) {
                    return projectile.update(battle, ref(self), { position: progress.position });
                }

                battle = projectileEvent.impact(battle, self, target, receiver.position);
            } else if (battle.tick < nextHit) {
                return projectile.update(battle, ref(self), { position: receiver.position });
            }

            battle = projectile.update(battle, ref(self), {
                position: receiver.position,
                state: { ...self.state, nextHit: battle.tick + hitTicks },
            });
            const power = resolveAttack(battle, owner);
            battle = damage.deal(
                battle,
                damage.createRequest({
                    source,
                    target,
                    attackHit,
                    applyWay: "RANGED",
                    parameters: { type: "ARTS", attack: { power, multiplier: scale } },
                }),
            ).state;

            return deal(battle, source, target, "BURN", power * burn);
        },
        onEnd(battle, self) {
            const { cast } = self.state;

            if (cast.get(battle)?.lifecycle !== "ACTIVE") {
                return battle;
            }

            const tail: Definition<object, Unit> = {
                id: "festival-saxophonist/skill-end",
                group: null,
                initialize: () => ({}),
                onEnd: (state, _effect, reason) =>
                    reason === "EXPIRED" && cast.get(state)?.lifecycle === "ACTIVE"
                        ? actions.finish(state, cast)
                        : state,
            };
            const result = install(battle, cast.host, tail, {
                source: cast.host,
                scopes: [cast],
                enabled: true,
                resistable: false,
                durable: true,
                expiration: duration(5),
            });

            return result.value === null ? actions.finish(result.state, cast) : result.state;
        },
    };
}
