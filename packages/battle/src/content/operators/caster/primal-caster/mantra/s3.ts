import type { State } from "../../../../../core/battle/index.js";
import * as targeting from "../../../../../core/battle/targeting/index.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import type { Ref } from "../../../../../core/common/ref.js";
import { Vec2 } from "../../../../../core/common/vector.js";
import * as effects from "../../../../../core/effect/index.js";
import { applyParalysis } from "../../../../../core/effects/abnormal/index.js";
import { Tile, World } from "../../../../../core/geometry/coordinate.js";
import { secondsToTicks } from "../../../../../core/tick.js";
import {
    hasProfession,
    hasSide,
} from "../../../../../core/unit/capability/classification/index.js";
import {
    setAttackContribution,
    removeAttackContribution,
} from "../../../../../core/unit/capability/offense/index.js";
import {
    resolveRange,
    resolveRangeTiles,
    setTiles,
} from "../../../../../core/unit/capability/range/index.js";
import * as skills from "../../../../../core/unit/capability/skill/index.js";
import { allowsRestrictions } from "../../../../../core/unit/capability/targetable/capability.js";
import {
    all,
    compose,
    ref,
    removeHook,
    setHook,
    update,
    type Unit,
} from "../../../../../core/unit/index.js";
import {
    createPrepared,
    faceTarget,
    resetAttack,
    roundHit,
} from "../../../../common/actions/attack.js";
import * as startup from "../../../../common/actions/startup.js";
import { entryAura } from "../../../../common/aura.js";
import { releaseArts, selectTargets } from "../attack.js";
import { timing, type createNormal } from "./attack.js";
import { overflow } from "./overflow.js";
import type { Parameters } from "./parameters.js";
import type { Mantra } from "./unit.js";

type Skill = Extract<Parameters["skill"], { type: "S3" }>;

type Activation = skills.Activation<{ readonly triggers: number }>;

function trigger(battle: State, host: Ref<Mantra>, activation: Ref<Activation>, skill: Skill) {
    const active = activation.get(battle);
    const source = host.get(battle);
    if (
        active?.lifecycle !== "ACTIVE" ||
        source?.lifecycle !== "ACTIVE" ||
        active.state.triggers >= skill.maxTriggers
    ) {
        return battle;
    }

    const { tile, direction } = source.occupancy;
    if (direction === null) {
        return battle;
    }

    const tiles = resolveRangeTiles(source).map((offset) =>
        Vec2.add(tile, Tile.rotate(offset, direction)),
    );
    // Both assignment nodes ignore TargetFree and test root tiles, independently of aura contact.
    const targets = all(battle)
        .filter(targeting.damage(source, () => true)(battle))
        .filter(targeting.inCategories(["DEFAULT"]))
        .filter(targeting.inLayers(["GROUND", "AIR"]))
        .filter((target) =>
            tiles.some((position) => Vec2.equal(position, World.toTile(target.position))),
        )
        .map(ref)
        .toArray();
    if (targets.length === 0) {
        return battle;
    }

    battle = skills.setActivationState(battle, activation, { triggers: active.state.triggers + 1 });

    for (const target of targets) {
        battle = applyParalysis(battle, target, skill.layers);
    }

    return battle;
}

function allies(host: Ref<Mantra>, activation: Ref<Activation>, skill: Skill) {
    type Ally = Unit & skills.SkillCapability;

    const listener = {
        id: "mantra/ally",
        group: null,
        initialize: () => ({}),
        onEnable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                setHook(skills.activationStarted, {
                    id: `@effect/${self.id}/skill`,
                    priority: 0,
                    invoke: (current) => ({
                        state: trigger(current, host, activation, skill),
                        value: undefined,
                    }),
                }),
            ),
        onDisable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                removeHook(skills.activationStarted, `@effect/${self.id}/skill`),
            ),
    } satisfies effects.Definition<object, Ally>;

    return entryAura("mantra/allies", listener, (battle, _source, target): target is Ally => {
        const source = host.get(battle);

        return (
            source !== undefined &&
            ref(target) !== host &&
            hasSide(target) &&
            target.side.value === source.side.value &&
            hasProfession(target) &&
            target.definition.profession.base !== "TOKEN" &&
            target.definition.profession.base !== "TRAP" &&
            skills.hasSkill(target) &&
            targeting.inCategories(["DEFAULT"])(target) &&
            targeting.inLayers(["GROUND", "AIR"])(target) &&
            allowsRestrictions(battle, source)(target) &&
            targeting.inRange(source.position, resolveRange(source))(target)
        );
    });
}

function createAction(skill: Skill) {
    const release = releaseArts<Mantra>({
        id: "projectile_chr_mantra_s3",
        speedPerSecond: 18,
        lifetimeTicks: secondsToTicks(10),
    });

    return createPrepared<object, skills.ActivationRef, Mantra>({
        id: "mantra/s3-attack",
        normalAttack: true,
        applyWay: "RANGED",
        period: { type: "ATTACK_SPEED" },
        initialize: (battle) => ({ state: battle, value: {} }),
        prepare(battle, host) {
            const source = host.get(battle)!;
            const active = source.skill.activation;
            if (active?.lifecycle !== "ACTIVE") {
                return { state: battle, value: null };
            }

            return {
                state: battle,
                value: {
                    targets: selectTargets(battle, source, skill.maxTargets),
                    hitType: "ARTS",
                    data: ref(active),
                    timing: {
                        ...timing,
                        triggers: [{ type: "RELEASE", offsetTicks: 14 }],
                    },
                },
            };
        },
        onStart: faceTarget,
        output(battle, host, { state: { round } }) {
            const source = host.get(battle)!;

            for (const target of selectTargets(battle, source, skill.maxTargets)) {
                if (round.data.get(battle)?.lifecycle !== "ACTIVE") {
                    break;
                }

                battle = release(battle, host, target, roundHit(round));
            }

            return battle;
        },
    });
}

export function createS3(skill: Skill, normal: ReturnType<typeof createNormal>) {
    const opening = startup.create("mantra/s3-startup", 10);
    const action = createAction(skill);
    const enter = compose(
        setTiles(skill.range),
        setAttackContribution({
            id: skill.id,
            group: null,
            value: [modifier({ multiplier: skill.attack })],
        }),
    );
    const definition: skills.Definition<object, Activation["state"], Mantra> = {
        id: skill.id,
        sp: skill.sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        activation: {
            trigger: "MANUAL",
            startup: opening.id,
            requirement: skill.cost,
            cost: skill.cost,
            ignoreRestrictions: [],
            initialize: () => ({
                state: { triggers: 0 },
                duration: { type: "TIME", durationTicks: skill.durationTicks },
            }),
            onStart(battle, host, self) {
                const activation = ref(self);
                battle = resetAttack(battle, host, action);

                if (activation.get(battle)?.lifecycle !== "ACTIVE") {
                    return battle;
                }

                battle = update(battle, host, enter);
                const initial: effects.Initial = {
                    source: host,
                    scopes: [activation],
                    enabled: true,
                    durable: false,
                    resistable: false,
                    expiration: { type: "INFINITE" },
                };
                battle = effects.install(battle, host, overflow(host, skill), initial).state;

                return activation.get(battle)?.lifecycle === "ACTIVE"
                    ? effects.install(battle, host, allies(host, activation, skill), initial).state
                    : battle;
            },
            onTick: (battle, host, self) =>
                battle.tick === self.startedAtTick + secondsToTicks(0.1)
                    ? trigger(battle, host, ref(self), skill)
                    : battle,
            onEnd(battle, host) {
                const source = host.get(battle)!;
                battle = update(
                    battle,
                    host,
                    compose(
                        setTiles(source.definition.range.tiles),
                        removeAttackContribution(skill.id),
                    ),
                );

                return resetAttack(battle, host, normal);
            },
        },
    };

    return { opening, action, skill: definition };
}
