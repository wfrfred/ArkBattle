import type { State as BattleState } from "../../../../../core/battle/index.js";
import * as damage from "../../../../../core/battle/resource/hp/damage/index.js";
import { topK } from "../../../../../core/common/collection/order.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import * as projectiles from "../../../../../core/projectile/index.js";
import { secondsToTicks } from "../../../../../core/tick.js";
import { resolveAttack } from "../../../../../core/unit/capability/offense/index.js";
import {
    isPresent,
    disappeared,
    hasPresence,
} from "../../../../../core/unit/capability/presence/index.js";
import type { ActivationRef } from "../../../../../core/unit/capability/skill/index.js";
import { canReceiveHp } from "../../../../../core/unit/capability/vitality/index.js";
import {
    update,
    compose,
    optional,
    removing,
    setHook,
    removeHook,
} from "../../../../../core/unit/index.js";
import * as projectileEvent from "../../../../common/projectiles/event.js";
import { createPrepared, faceTarget, roundHit } from "../../../../common/actions/attack.js";
import { endActivation } from "../../../../common/actions/paid-cast.js";
import { blockedScale } from "../module.js";
import type { Snapshot } from "../projectile.js";
import { attackCandidates, blastArea } from "../targeting.js";
import { afterShell, stunTarget, type Target } from "./attack.js";
import { manual } from "./cast.js";
import type { Parameters } from "./parameters.js";
import type { W } from "./unit.js";

type Skill = Extract<Parameters["skill"], { type: "S3" }>;

interface Bomb extends Snapshot<W> {
    readonly carrier: Ref<Target>;
    readonly deadline: number;
}

function bomb(skill: Skill, scale: number, killSp: number): projectiles.Definition<Bomb> {
    return {
        id: "projectile_chr_cqbw_s3",
        target: (_battle, self) => self.state.carrier,
        onEnter(battle, self) {
            const id = `@projectile/${self.id}/detonate`;
            const shot = ref(self);

            const invoke = (state: BattleState) => {
                const { position } = self.state.carrier.get(state)!;
                state = projectiles.update(state, shot, { position });

                return { state: projectiles.remove(state, shot, "EXPLICIT"), value: undefined };
            };

            return update(
                battle,
                self.state.carrier,
                compose(
                    setHook(removing, { id, priority: 0, invoke }),
                    optional(hasPresence, setHook(disappeared, { id, priority: 0, invoke })),
                ),
            );
        },
        onTick(battle, self) {
            const target = self.state.carrier.get(battle);
            if (target === undefined || !isPresent(target)) {
                return projectiles.remove(battle, ref(self), "EXPLICIT");
            }

            battle = projectiles.update(battle, ref(self), { position: target.position });

            return battle.tick >= self.state.deadline
                ? projectiles.remove(battle, ref(self), "EXPIRED")
                : battle;
        },
        onEnd(battle, self, reason) {
            const { carrier, selectionSource, cachedAttack, attackHit } = self.state;
            const launcher = ref(selectionSource);
            const target = carrier.get(battle);
            if (target !== undefined) {
                const id = `@projectile/${self.id}/detonate`;
                battle = update(
                    battle,
                    carrier,
                    compose(
                        removeHook(removing, id),
                        optional(hasPresence, removeHook(disappeared, id)),
                    ),
                );
            }

            if (reason === "ELIMINATED") {
                return battle;
            }

            const origin = target?.position ?? self.position;
            battle = projectileEvent.impact(battle, self, null, origin);

            for (const victim of blastArea(
                battle,
                launcher.get(battle) ?? selectionSource,
                origin,
                1.2,
            )) {
                if (!canReceiveHp(battle, victim)) {
                    continue;
                }

                battle = stunTarget(battle, launcher, victim, skill.stunTicks);

                if (!canReceiveHp(battle, victim)) {
                    continue;
                }

                const active = launcher.get(battle)?.lifecycle === "ACTIVE";
                const multiplier =
                    skill.scale * (active ? blockedScale(victim.get(battle)!, scale) : 1);
                const request = damage.createRequest({
                    source: null,
                    killer: active ? launcher : null,
                    target: victim,
                    attackHit,
                    applyWay: "RANGED",
                    parameters: { type: "PHYSICAL", attack: { power: cachedAttack, multiplier } },
                });
                battle = afterShell(damage.deal(battle, request), launcher, killSp);
            }

            return battle;
        },
    };
}

export function createS3(skill: Skill, scale: number, killSp: number) {
    const definition = bomb(skill, scale, killSp);
    const action = createPrepared<object, { readonly activation: ActivationRef }, W>({
        id: "w/d12",
        normalAttack: false,
        applyWay: "RANGED",
        period: { type: "FIXED", ticks: 0 },
        initialize: (state) => ({ state, value: {} }),
        prepare(state, host) {
            const unit = host.get(state)!;
            const active = unit.skill.activation;
            if (active?.lifecycle !== "ACTIVE") {
                return { state, value: null };
            }

            const targets = topK(
                attackCandidates(state, unit),
                skill.count,
                (a, b) => b.vitality.health.hp - a.vitality.health.hp,
            ).map(ref);

            return {
                state,
                value: {
                    targets,
                    hitType: "PHYSICAL",
                    timing: {
                        type: "FIXED",
                        durationTicks: 58,
                        triggers: [{ type: "RELEASE", offsetTicks: 15 }],
                    },
                    data: { activation: ref(active) },
                },
            };
        },
        onStart: faceTarget,
        output(battle, host, self) {
            const attackHit = roundHit(self.state.round);

            for (const carrier of self.state.round.targets) {
                const selectionSource = host.get(battle);
                if (
                    selectionSource?.lifecycle !== "ACTIVE" ||
                    ref(self).get(battle)?.lifecycle !== "ACTIVE"
                ) {
                    break;
                }

                const target = carrier.get(battle);
                if (!target || !canReceiveHp(battle, carrier) || !isPresent(target)) {
                    continue;
                }

                const created = projectiles.initialize<Bomb, object, typeof definition>(battle, {
                    definition,
                    position: target.position,
                    side: selectionSource.side.value,
                    state: {
                        carrier,
                        selectionSource,
                        attackHit,
                        cachedAttack: resolveAttack(battle, selectionSource),
                        deadline: battle.tick + secondsToTicks(3),
                    },
                });
                battle = projectileEvent.launch(created.state, created.value, null);
            }

            return battle;
        },
        onEnd: (battle, _host, self, _action, end) =>
            endActivation(battle, self.state.round.data.activation, end),
    });

    return manual(skill, action);
}
