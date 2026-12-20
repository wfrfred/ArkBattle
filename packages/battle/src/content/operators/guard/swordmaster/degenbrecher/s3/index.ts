import { emitContentEvent } from "../../../../../../core/battle/index.js";
import type { AttackHit } from "../../../../../../core/battle/resource/hp/damage/index.js";
import * as targeting from "../../../../../../core/battle/targeting/index.js";
import { topK } from "../../../../../../core/common/collection/order.js";
import { ref } from "../../../../../../core/common/ref.js";
import * as effects from "../../../../../../core/effect/index.js";
import { frozenImmunity, stunImmunity } from "../../../../../../core/effects/abnormal/index.js";
import { invincible } from "../../../../../../core/effects/protection/index.js";
import { fromTiles } from "../../../../../../core/geometry/range.js";
import { secondsToTicks } from "../../../../../../core/tick.js";
import { Hooks } from "../../../../../../core/hook.js";
import { all } from "../../../../../../core/unit/index.js";
import {
    combatStarted,
    setExecutionState,
} from "../../../../../../core/unit/capability/action/index.js";
import { hasOffense, sampleHit } from "../../../../../../core/unit/capability/offense/index.js";
import { hasTargetable } from "../../../../../../core/unit/capability/targetable/capability.js";
import { canReceiveHp } from "../../../../../../core/unit/capability/vitality/index.js";
import { createRelease, roundHit } from "../../../../../common/actions/attack.js";
import { skillStageStarted } from "../../../../../common/actions/event.js";
import { endActivation } from "../../../../../common/actions/paid-cast.js";
import * as startup from "../../../../../common/actions/startup.js";
import { hasMelee, hatred, melee } from "../../../../../common/targeting.js";
import { castSlot, clearNormalCooldown, manualCast, type Cast } from "../../cast.js";
import { slash } from "../attack.js";
import type { Parameters } from "../parameters.js";
import type { Degenbrecher } from "../unit.js";
import { createHarpoon } from "./harpoon.js";

interface Sequence extends Cast {
    readonly rangedHit: AttackHit | null;
}

const layers = ["GROUND", "AIR"] as const;
const loopTicks = 95;

export function createS3(skill: Extract<Parameters["skill"], { type: "S3" }>) {
    const opening = startup.create("degenbrecher/s3-begin", 8);
    const pull = createHarpoon("projectile_chr_blkkgt_s3", skill.force, 0);
    const finish = createHarpoon("projectile_chr_blkkgt_s3[end]", skill.endForce, skill.endScale);
    const events = [
        ...Array.from({ length: 10 }, (_, index) => ({
            kind: "SLASH",
            offsetTicks: secondsToTicks(index * skill.interval),
        })),
        ...Array.from({ length: 3 }, (_, index) => ({
            kind: "PULL",
            offsetTicks: secondsToTicks(index * skill.pullInterval),
        })),
        { kind: "END", offsetTicks: loopTicks },
        { kind: "FINISH", offsetTicks: loopTicks + 10 },
    ].sort((a, b) => a.offsetTicks - b.offsetTicks);
    const cast = createRelease<object, Sequence, Degenbrecher>({
        ...castSlot,
        id: "degenbrecher/s3-cast",
        applyWay: "ALL",
        prepare(battle, host) {
            const active = host.get(battle)!.skill.activation;
            if (active?.lifecycle !== "ACTIVE") {
                return { state: battle, value: null };
            }

            return {
                state: battle,
                value: {
                    hitType: "PHYSICAL",
                    data: { activation: ref(active), rangedHit: null },
                    timing: {
                        type: "FIXED",
                        durationTicks: loopTicks + 47,
                        triggers: [
                            { type: "RELEASE", offsetTicks: 0 },
                            { type: "OUTPUT", offsetTicks: 0 },
                            ...events.slice(2).map(({ offsetTicks }) => ({
                                type: "OUTPUT" as const,
                                offsetTicks,
                            })),
                        ],
                    },
                },
            };
        },
        output(battle, host, self, _action, index) {
            const { round } = self.state;
            const source = host.get(battle)!;
            const range = fromTiles(skill.range, source.occupancy.direction);
            const { kind } = events[index]!;
            if (kind === "SLASH") {
                const targets = melee(battle, source, range, skill.count, hatred(battle), layers);

                return slash(battle, host, ref(self), targets, {
                    attackHit: roundHit(round),
                    family: "SKILL",
                    scale: skill.scale,
                });
            }
            if (kind === "END") {
                battle = emitContentEvent(battle, skillStageStarted, {
                    activation: round.data.activation,
                    index: 1,
                });
                const hit = sampleHit(battle, source, "PHYSICAL");

                return setExecutionState(hit.state, ref(self), {
                    ...self.state,
                    round: { ...round, data: { ...round.data, rangedHit: hit.value } },
                });
            }

            const launch = kind === "PULL" ? pull : finish;
            const targets = topK(
                all(battle)
                    .filter(targeting.damage(source)(battle))
                    .filter(targeting.inCategories(["DEFAULT"]))
                    .filter(targeting.inLayers(layers))
                    .filter(targeting.inRange(source.position, range)),
                skill.count,
                hatred(battle),
            ).map(ref);

            for (const target of targets) {
                if (ref(self).get(battle)?.lifecycle !== "ACTIVE") {
                    break;
                }
                if (canReceiveHp(battle, target)) {
                    battle = launch(battle, host, target, round.data.rangedHit!);
                }
            }

            return battle;
        },
        onEnd: (battle, _host, self, _action, end) =>
            endActivation(battle, self.state.round.data.activation, end),
    });

    const hooks = Hooks.empty().set(combatStarted, {
        id: "degenbrecher/flurry",
        priority: 0,
        invoke(battle, { source, execution }) {
            const owner = source.get(battle)!;
            const self = owner.action.actions.get(cast)?.execution;
            if (!self || ref(self) !== execution || !hasOffense(owner) || !hasTargetable(owner)) {
                return { state: battle, value: undefined };
            }

            const host = ref(owner);
            const { round } = self.state;
            const hit = sampleHit(battle, owner, "PHYSICAL");
            battle = setExecutionState(hit.state, ref(self), {
                ...self.state,
                round: { ...round, data: { ...round.data, rangedHit: hit.value } },
            });

            for (const definition of [invincible, stunImmunity, frozenImmunity]) {
                if (execution.get(battle)?.lifecycle !== "ACTIVE") {
                    break;
                }

                battle = effects.install(battle, host, definition, {
                    source: host,
                    scopes: [execution],
                    expiration: { type: "DEADLINE", tick: self.startedAtTick + loopTicks },
                    enabled: true,
                    resistable: false,
                    durable: false,
                }).state;
            }

            return { state: battle, value: undefined };
        },
    });

    return {
        cast,
        hooks,
        opening,
        skill: manualCast(skill, cast, {
            startup: opening.id,
            onEnd: clearNormalCooldown,
            accepts(battle, host) {
                const source = host.get(battle)!;

                return hasMelee(
                    battle,
                    source,
                    fromTiles(skill.range, source.occupancy.direction),
                    layers,
                );
            },
        }),
    };
}
