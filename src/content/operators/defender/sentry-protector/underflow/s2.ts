import type { State as BattleState } from "../../../../../core/battle/index.js";
import * as damage from "../../../../../core/battle/resource/hp/damage/index.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import { Vec2 } from "../../../../../core/common/vector.js";
import { duration, install } from "../../../../../core/effect/index.js";
import { sluggish } from "../../../../../core/effects/abnormal/index.js";
import { Direction } from "../../../../../core/geometry/direction.js";
import { turn } from "../../../../../core/unit/capability/facing/index.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import { setTiles } from "../../../../../core/unit/capability/range/index.js";
import type { Definition } from "../../../../../core/unit/capability/skill/index.js";
import type { Ref } from "../../../../../core/common/ref.js";
import { canReceiveHp, type Vitality } from "../../../../../core/unit/capability/vitality/index.js";
import { compose, ref, update, type Unit } from "../../../../../core/unit/index.js";
import { create, resetAttack, roundHit } from "../../../../common/actions/attack.js";
import * as startup from "../../../../common/actions/startup.js";
import { targets } from "../targeting.js";
import type { Parameters } from "./parameters.js";
import type { Attachment } from "./talent.js";
import type { Underflow } from "./unit.js";

type Skill = Extract<Parameters["skill"], { type: "S2" }>;

function select(
    battle: BattleState,
    source: Underflow,
    count: number,
): readonly Ref<Unit & Vitality>[] {
    const direction = Direction.vector(source.occupancy.direction ?? source.facing.direction);
    const compare = (left: Unit, right: Unit) =>
        Vec2.dot(Vec2.sub(left.position, right.position), direction);

    return targets(battle, source, count, compare);
}

export function createS2(skill: Skill, normal: { readonly id: string }, attach: Attachment) {
    const attack = create<Underflow>({
        id: "underflow/s2-attack",
        normalAttack: true,
        applyWay: "MELEE",
        period: { type: "ATTACK_SPEED" },
        hitType: "PHYSICAL",
        timing: {
            type: "SCALED",
            beginTicks: 0,
            durationTicks: 36,
            minScale: 0.1,
            maxScale: 1,
            triggers: [{ type: "RELEASE", offsetTicks: 1 }],
        },
        select: (battle, host) => ({ state: battle, value: select(battle, host.get(battle)!, 1) }),
        onStart(battle, host) {
            const source = host.get(battle)!;

            return turn(battle, host, source.occupancy.direction === "LEFT" ? "LEFT" : "RIGHT");
        },
        output(battle, host, self) {
            const original = self.state.round.targets[0];
            const selected = select(battle, host.get(battle)!, skill.maxTargets);

            // The native melee release retains the initial target in the last slot if still alive.
            const receivers =
                canReceiveHp(battle, original) && !selected.includes(original)
                    ? [...selected.slice(0, -1), original]
                    : selected;

            for (const target of receivers) {
                const source = host.get(battle);
                if (
                    source?.lifecycle !== "ACTIVE" ||
                    ref(self).get(battle)?.lifecycle !== "ACTIVE"
                ) {
                    break;
                }
                if (!canReceiveHp(battle, target)) {
                    continue;
                }

                battle = attach(battle, host, target);

                if (!canReceiveHp(battle, target)) {
                    continue;
                }

                battle = install(battle, target, sluggish, {
                    source: host,
                    scopes: [],
                    resistable: false,
                    durable: false,
                    expiration: duration(skill.sluggishTicks),
                    enabled: true,
                }).state;
                const current = host.get(battle);
                if (
                    current?.lifecycle !== "ACTIVE" ||
                    ref(self).get(battle)?.lifecycle !== "ACTIVE" ||
                    !canReceiveHp(battle, target)
                ) {
                    continue;
                }

                const request = damage.createRequest({
                    source: host,
                    target,
                    attackHit: roundHit(self.state.round),
                    applyWay: "MELEE",
                    parameters: {
                        type: "PHYSICAL",
                        attack: { power: offense.resolveAttack(battle, current) },
                    },
                });
                battle = damage.applyDamage(
                    request,
                    damage.calculateDamage(battle, request, null),
                    null,
                ).state;
            }

            return battle;
        },
    });

    const opening = startup.create("underflow/s2-startup", 5);
    const begin = compose(
        offense.setAttackContribution({
            id: skill.id,
            group: null,
            value: [modifier({ multiplier: skill.attack })],
        }),
        actions.setSpeedContribution({
            id: skill.id,
            group: null,
            value: [modifier({ addition: skill.speed })],
        }),
        setTiles(skill.range),
    );
    const end = compose(
        offense.removeAttackContribution(skill.id),
        actions.removeSpeedContribution(skill.id),
    );

    const definition: Definition<object, object, Underflow> = {
        id: skill.id,
        sp: skill.sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        activation: {
            trigger: "MANUAL",
            startup: opening.id,
            cost: skill.cost,
            requirement: skill.cost,
            ignoreRestrictions: [],
            initialize: () => ({
                state: {},
                duration: { type: "TIME", durationTicks: skill.durationTicks },
            }),
            onStart(battle, host) {
                return resetAttack(update(battle, host, begin), host, attack);
            },
            onEnd(battle, host) {
                const source = host.get(battle)!;

                return resetAttack(
                    update(battle, host, compose(end, setTiles(source.definition.range.tiles))),
                    host,
                    normal,
                );
            },
        },
    };

    return { attack, opening, skill: definition };
}
