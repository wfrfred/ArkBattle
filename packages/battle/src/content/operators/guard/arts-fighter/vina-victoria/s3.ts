import type { State as BattleState } from "../../../../../core/battle/index.js";
import * as targeting from "../../../../../core/battle/targeting/index.js";
import { topK } from "../../../../../core/common/collection/order.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import type { Ref } from "../../../../../core/common/ref.js";
import { fromTiles } from "../../../../../core/geometry/range.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import { blockable } from "../../../../../core/unit/capability/blocking/index.js";
import { side } from "../../../../../core/unit/capability/classification/index.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import { isPresent } from "../../../../../core/unit/capability/presence/index.js";
import { resolveRange } from "../../../../../core/unit/capability/range/index.js";
import * as skills from "../../../../../core/unit/capability/skill/index.js";
import {
    add,
    all,
    compose,
    ref,
    remove,
    update,
    type Unit,
} from "../../../../../core/unit/index.js";
import { inheritOwnership } from "../../../common/summon-owner.js";
import { create, faceTarget, resetAttack } from "../../../../common/actions/attack.js";
import * as startup from "../../../../common/actions/startup.js";
import { hatred, retainPrimary } from "../../../../common/targeting.js";
import { trueDamage, timing } from "./attack.js";
import type { Parameters } from "./parameters.js";
import * as goldenVow from "./summons/golden-vow/unit.js";
import type { VinaVictoria } from "./unit.js";

interface ActivationState {
    readonly summons: readonly Ref<Unit>[];
}

type Skill = Extract<Parameters["skill"], { type: "S3" }>;

function createAttack(area: Parameters["area"], limit: number) {
    const field = fromTiles(area, "RIGHT");
    const ground = targeting.inLayers(["GROUND"]);
    const ally = side("ALLY");
    const category = targeting.inCategories(["DEFAULT", "DEVICE", "OBSTACLE"]);

    function targets(battle: BattleState, source: VinaVictoria) {
        const close = targeting.inRange(source.position, resolveRange(source));
        const nearby = targeting.inRange(source.position, field);
        const candidates = all(battle)
            .filter(targeting.damage(source)(battle))
            .filter(targeting.inCategories(["DEFAULT"]))
            .filter((target) => {
                if (ground(target) && close(target)) {
                    return true;
                }
                if (!blockable.hasBlockable(target)) {
                    return false;
                }

                const owner = target.blockable.relation?.blocker.get(battle);

                return (
                    owner?.lifecycle === "ACTIVE" &&
                    ally(owner) &&
                    category(owner) &&
                    ground(owner) &&
                    isPresent(owner) &&
                    nearby(owner)
                );
            });

        return topK(candidates, limit, hatred(battle)).map(ref);
    }

    return create<VinaVictoria>({
        id: "vina-victoria/s3-attack",
        normalAttack: true,
        applyWay: "MELEE",
        hitType: null,
        period: { type: "ATTACK_SPEED" },
        timing: timing(13),
        select: (battle, host) => ({ state: battle, value: targets(battle, host.get(battle)!) }),
        onStart: faceTarget,
        onRelease(battle, host, self, action) {
            const selected = targets(battle, host.get(battle)!);
            const [first, ...others] = retainPrimary(battle, selected, self.state.round.targets[0]);
            if (first === undefined) {
                return actions.cancel(
                    actions.clearCooldown(battle, action),
                    ref(self),
                    "NO_TARGET",
                );
            }

            return actions.setExecutionState(battle, ref(self), {
                ...self.state,
                round: { ...self.state.round, targets: [first, ...others] },
            });
        },
        output: (battle, host, self) => trueDamage(battle, host, self, self.state.round.targets, 1),
    });
}

export function createS3(skill: Skill, normalAttackId: string, area: Parameters["area"]) {
    const opening = startup.create("vina-victoria/s3-startup", 12);
    const attack = createAttack(area, skill.targets);
    const vow = goldenVow.create(skill.vow);
    const { id, cost, sp } = skill;
    const bonus = compose(
        offense.setAttackContribution({
            id,
            group: null,
            value: [modifier({ multiplier: skill.attack })],
        }),
        actions.setIntervalContribution({
            id,
            group: null,
            value: [modifier({ addition: skill.intervalTicks })],
        }),
    );
    const clear = compose(
        offense.removeAttackContribution(id),
        actions.removeIntervalContribution(id),
    );
    const definition: skills.Definition<object, ActivationState, VinaVictoria> = {
        id,
        sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        activation: {
            trigger: "MANUAL",
            startup: opening.id,
            cost,
            requirement: cost,
            ignoreRestrictions: [],
            initialize: () => ({
                state: { summons: [] },
                duration: { type: "TIME", durationTicks: skill.durationTicks },
            }),
            onStart(battle, host, self) {
                const activation = ref(self);
                battle = resetAttack(update(battle, host, bonus), host, attack);

                for (const offset of area) {
                    const source = host.get(battle);
                    if (
                        source?.lifecycle !== "ACTIVE" ||
                        activation.get(battle)?.lifecycle !== "ACTIVE"
                    ) {
                        break;
                    }

                    const created = goldenVow.prepare(battle, vow, source.occupancy, offset);
                    if (created === null) {
                        continue;
                    }

                    battle = created.state;
                    const active = activation.get(battle);
                    if (active?.lifecycle !== "ACTIVE") {
                        break;
                    }

                    const summon = inheritOwnership(created.value, source);
                    battle = skills.setActivationState(battle, activation, {
                        summons: [...active.state.summons, ref(summon)],
                    });
                    battle = add(battle, summon);
                }

                return battle;
            },
            onEnd(battle, host, self) {
                battle = update(battle, host, clear);

                for (const summon of self.state.summons) {
                    battle = remove(battle, summon, { reason: "SCRIPT" });
                }

                return host.get(battle)?.lifecycle === "ACTIVE"
                    ? resetAttack(battle, host, normalAttackId)
                    : battle;
            },
        },
    };

    return { attack, opening, skill: definition };
}
