import type { State as BattleState } from "../../../../../core/battle/index.js";
import type { AttackHit } from "../../../../../core/battle/resource/damage.js";
import * as targeting from "../../../../../core/battle/targeting/index.js";
import { topK } from "../../../../../core/common/collection/order.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import * as projectiles from "../../../../../core/projectile/index.js";
import { perSecondToPerTick, secondsToTicks } from "../../../../../core/tick.js";
import { resolveAttack } from "../../../../../core/unit/capability/offense/index.js";
import { canReceiveHp } from "../../../../../core/unit/capability/vitality/index.js";
import { all } from "../../../../../core/unit/index.js";
import * as projectileEvent from "../../../../common/projectiles/event.js";
import * as tracking from "../../../../common/projectiles/tracking.js";
import type { Combat, Shot } from "./attack.js";
import type { Parameters } from "./parameters.js";
import type { Target } from "./talent.js";
import type { Viy } from "./unit.js";

interface Flight extends tracking.State, Shot {
    readonly host: Ref<Viy>;
    readonly selectionSource: Viy;
    readonly target: Ref<Target>;
    readonly remaining: number;
    readonly hits: ReadonlyMap<Ref<Target>, number>;
    readonly readyAt: number;
}

type Capabilities = projectiles.Slowable & projectiles.Eliminatable;

export function bounce(skill: Extract<Parameters["skill"], { type: "S3" }>, combat: Combat) {
    const definition: projectiles.Definition<Flight, Capabilities> &
        projectiles.Eliminatable["definition"] = {
        id: "projectile_chr_veen_s3",
        eliminatable: true,
        target: tracking.target,
        onTick(battle, self) {
            const identity = ref(self);
            const { host, target, hits, remaining, selectionSource, readyAt } = self.state;
            const first = hits.size === 0;
            const { position, destination, reached } = tracking.move(
                battle,
                self,
                perSecondToPerTick(first ? 10 : 6),
                projectiles.resolveMoveScale(self),
            );
            battle = projectiles.update(battle, identity, {
                position,
                state: { ...self.state, destination },
            });

            if (!reached || battle.tick < readyAt) {
                return battle;
            }
            if (canReceiveHp(battle, target)) {
                battle = projectileEvent.impact(battle, self, target, position);
                battle = combat.contact(
                    battle,
                    host,
                    target,
                    self.state,
                    first ? skill.first : skill.bounce,
                    1,
                    "NONE",
                );

                if (identity.get(battle)?.lifecycle !== "ACTIVE") {
                    return battle;
                }
            }

            if (remaining === 1) {
                return projectiles.remove(battle, identity, "ARRIVED");
            }

            const history = new Map(hits).set(target, (hits.get(target) ?? 0) + 1);
            const nearby = all(battle)
                .filter(targeting.damage(host.get(battle) ?? selectionSource)(battle))
                .filter(targeting.inCategories(["DEFAULT"]))
                .filter(targeting.inLayers(["GROUND", "AIR"]))
                .filter(
                    targeting.inRange(position, [{ type: "CIRCLE", offset: [0, 0], radius: 1.7 }]),
                );
            const distance = targeting.distance(position);
            const next = topK(
                nearby,
                1,
                (a, b) => (history.get(ref(a)) ?? 0) - (history.get(ref(b)) ?? 0) || distance(a, b),
            )[0];

            return next === undefined
                ? projectiles.remove(battle, identity, "ARRIVED")
                : projectiles.update(battle, identity, {
                      state: {
                          ...self.state,
                          target: ref(next),
                          destination: next.position,
                          remaining: remaining - 1,
                          hits: history,
                          readyAt: battle.tick + secondsToTicks(0.5),
                      },
                  });
        },
    };

    return (
        battle: BattleState,
        host: Ref<Viy>,
        target: Ref<Target>,
        energy: number,
        attackHit: AttackHit,
    ) => {
        const unit = host.get(battle)!;
        const remaining =
            1 + Math.floor(energy / combat.merge) * skill.mergeHits + (energy % combat.merge);
        const created = projectiles.initialize<Flight, Capabilities, typeof definition>(battle, {
            definition,
            side: unit.side.value,
            position: unit.position,
            move: { contributions: [] },
            state: {
                host,
                selectionSource: unit,
                target,
                destination: target.get(battle)!.position,
                remaining,
                attack: resolveAttack(battle, unit),
                attackHit,
                hits: new Map(),
                readyAt: battle.tick,
            },
        });

        return projectileEvent.launch(created.state, created.value, host);
    };
}
