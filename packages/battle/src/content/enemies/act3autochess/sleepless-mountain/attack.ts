import type { State as BattleState } from "../../../../core/battle/index.js";
import * as damage from "../../../../core/battle/resource/hp/damage/index.js";
import * as targeting from "../../../../core/battle/targeting/index.js";
import { topK } from "../../../../core/common/collection/order.js";
import type { Ref } from "../../../../core/common/ref.js";
import * as effects from "../../../../core/effect/index.js";
import {
    frozenDefinitions,
    isFrozen,
    isSilenced,
} from "../../../../core/effects/abnormal/index.js";
import { camouflageRestriction } from "../../../../core/effects/visibility.js";
import type { WorldPosition } from "../../../../core/geometry/coordinate.js";
import type { Range } from "../../../../core/geometry/range.js";
import { secondsToTicks } from "../../../../core/tick.js";
import { cancel } from "../../../../core/unit/capability/action/index.js";
import { resolveAttack } from "../../../../core/unit/capability/offense/index.js";
import { canReceiveHp, type Vitality } from "../../../../core/unit/capability/vitality/index.js";
import { all, ref, removeHook, setHook, update, type Unit } from "../../../../core/unit/index.js";
import {
    create,
    createPrepared,
    faceTarget,
    roundHit,
    type AttackTiming,
} from "../../../common/actions/attack.js";
import { impact } from "../../../common/projectiles/event.js";
import * as tracking from "../../../common/projectiles/tracking.js";
import { hatred, melee } from "../../../common/targeting.js";
import { restartTimer } from "./mode.js";
import type { Parameters } from "./parameters.js";
import type { SleeplessMountain } from "./unit.js";

export function frozenBreak(scale: number): effects.Definition<object, Unit> {
    const id = "sleepless-mountain/frozen-break";

    const invoke: damage.SourceFormulaHook["invoke"] = (battle, { request }, value) => {
        if (!isFrozen(battle, request.target)) {
            return { state: battle, value };
        }

        const attack = { ...value.attack, multiplier: value.attack.multiplier * scale };
        battle = effects.removeMatching(
            battle,
            request.target,
            (effect) =>
                frozenDefinitions.some(({ id }) =>
                    effects.containsDefinition(effect.definition, id),
                ),
            "FROZEN_BREAK",
        );

        return { state: battle, value: { ...value, attack } };
    };

    return {
        id,
        group: null,
        initialize: () => ({}),
        onEnable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                setHook(damage.sourceFormula, {
                    id: `@effect/${self.id}/${id}`,
                    priority: 0,
                    invoke,
                }),
            ),
        onDisable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                removeHook(damage.sourceFormula, `@effect/${self.id}/${id}`),
            ),
    };
}

type Target = Ref<Unit & Vitality>;

interface Shot {
    readonly launcher: SleeplessMountain;
    readonly power: number;
    readonly attackHit: damage.AttackHit;
}

function range(radius: number): Range {
    return [{ type: "CIRCLE", offset: [0, 0], radius }];
}

function timing(offsetTicks: number): AttackTiming {
    return {
        type: "SCALED",
        beginTicks: 0,
        minScale: 0.1,
        maxScale: 1,
        durationTicks: 60,
        triggers: [{ type: "RELEASE", offsetTicks }],
    };
}

function splash(
    battle: BattleState,
    shot: Shot,
    primary: Target,
    applyWay: "MELEE" | "RANGED",
    center: WorldPosition | null,
    radius: number,
) {
    const host = ref(shot.launcher);
    const targets = [primary];
    if (center) {
        const others = all(battle)
            .filter(
                targeting.damage(
                    host.get(battle) ?? shot.launcher,
                    (rule) => applyWay === "RANGED" && rule === camouflageRestriction,
                )(battle),
            )
            .filter(targeting.inCategories(["DEFAULT"]))
            .filter(targeting.inLayers(["GROUND"]))
            .filter(targeting.inRange(center, range(radius)))
            .map(ref)
            .filter((target) => target !== primary);

        targets.push(...others);
    }

    for (const target of targets) {
        const owner = host.get(battle);
        if (
            !canReceiveHp(battle, target) ||
            (applyWay === "MELEE" && owner?.lifecycle !== "ACTIVE")
        ) {
            continue;
        }

        const active = owner?.lifecycle === "ACTIVE";
        const power = active ? resolveAttack(battle, owner) : shot.power;
        battle = damage.deal(
            battle,
            damage.createRequest({
                source: active ? host : null,
                killer: host,
                target,
                applyWay,
                attackHit: shot.attackHit,
                parameters: { type: "ARTS", attack: { power } },
            }),
        ).state;
    }

    return battle;
}

const launch = tracking.standard<SleeplessMountain, Unit & Vitality, Shot>(
    {
        id: "projectile_enemy_acsgnt",
        speedPerSecond: 10,
        lifetimeTicks: secondsToTicks(5),
    },
    (battle, self, reason) => {
        const { target, snapshot } = self.state;

        if (reason === "ELIMINATED") {
            return battle;
        }
        if (reason === "ARRIVED") {
            battle = impact(battle, self, canReceiveHp(battle, target) ? target : null);

            return splash(battle, snapshot, target, "RANGED", self.position, 1.1);
        }

        return splash(battle, snapshot, target, "RANGED", null, 1.1);
    },
);

export function ranged(parameters: Parameters) {
    return create<SleeplessMountain>({
        id: "normal-attack",
        normalAttack: true,
        applyWay: "RANGED",
        period: { type: "ATTACK_SPEED" },
        hitType: "ARTS",
        timing: timing(22),
        onStart: faceTarget,
        select(battle, host) {
            const owner = host.get(battle)!;
            const targets = all(battle)
                .filter(targeting.damage(owner)(battle))
                .filter(targeting.inCategories(["DEFAULT"]))
                .filter(targeting.inLayers(["GROUND", "AIR"]))
                .filter(targeting.inRange(owner.position, range(parameters.range)));

            return { state: battle, value: topK(targets, 1, hatred(battle)).map(ref) };
        },
        output(battle, host, self) {
            const launcher = host.get(battle)!;
            const { round } = self.state;

            return launch(battle, host, round.targets[0], {
                launcher,
                power: resolveAttack(battle, launcher),
                attackHit: roundHit(round),
            }).state;
        },
    });
}

export function seatedAttack({ powerRange, meleeRange, idleTicks }: Parameters) {
    return createPrepared<object, object, SleeplessMountain>({
        id: "sleepless-mountain/seated-attack",
        normalAttack: true,
        applyWay: "MELEE",
        period: { type: "ATTACK_SPEED" },
        initialize: (state) => ({ state, value: {} }),
        prepare(battle, host) {
            const owner = host.get(battle)!;
            const frozen = all(battle)
                .filter(targeting.damage(owner)(battle))
                .filter(targeting.inCategories(["DEFAULT"]))
                .filter(targeting.inLayers(["GROUND"]))
                .filter(targeting.inRange(owner.position, range(powerRange)))
                .filter((target) => isFrozen(battle, ref(target)));
            const preferred = isSilenced(battle, host)
                ? undefined
                : topK(frozen, 1, hatred(battle))[0];
            const targets = preferred
                ? [ref(preferred)]
                : melee(battle, owner, range(meleeRange), 1);

            return {
                state: battle,
                value:
                    targets.length === 0
                        ? null
                        : {
                              timing: timing(24),
                              hitType: "ARTS",
                              data: {},
                              targets,
                              ...(preferred && { variant: "PowerAttack" }),
                          },
            };
        },
        onStart: faceTarget,
        onRelease(battle, _host, self) {
            return canReceiveHp(battle, self.state.round.targets[0])
                ? battle
                : cancel(battle, ref(self), "TARGET_ABSENT");
        },
        output(battle, host, self) {
            const launcher = host.get(battle)!;
            const { round } = self.state;
            const primary = round.targets[0];

            return splash(
                battle,
                {
                    launcher,
                    power: resolveAttack(battle, launcher),
                    attackHit: roundHit(round),
                },
                primary,
                "MELEE",
                launcher.position,
                round.variant ? powerRange : meleeRange,
            );
        },
        afterOutput: (battle, host) => restartTimer(battle, host, idleTicks),
    });
}
