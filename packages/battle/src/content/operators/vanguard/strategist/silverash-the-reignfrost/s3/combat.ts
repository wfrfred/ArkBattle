import type { State as BattleState } from "../../../../../../core/battle/index.js";
import { blockedUnits } from "../../../../../../core/battle/blocking/index.js";
import * as targeting from "../../../../../../core/battle/targeting/index.js";
import { topK } from "../../../../../../core/common/collection/order.js";
import type { Ref } from "../../../../../../core/common/ref.js";
import * as effects from "../../../../../../core/effect/index.js";
import {
    invisibleImmunity,
    invisibleRestriction,
    camouflageRestriction,
} from "../../../../../../core/effects/visibility.js";
import { fromTiles, type Range } from "../../../../../../core/geometry/range.js";
import { resolveAttackPeriod } from "../../../../../../core/unit/capability/action/index.js";
import { blocker } from "../../../../../../core/unit/capability/blocking/index.js";
import type { Occupancy } from "../../../../../../core/unit/capability/occupancy/index.js";
import type * as skills from "../../../../../../core/unit/capability/skill/index.js";
import { resolveRange } from "../../../../../../core/unit/capability/range/index.js";
import { all, ref, type Unit } from "../../../../../../core/unit/index.js";
import { create, roundHit } from "../../../../../common/actions/attack.js";
import { hatred } from "../../../../../common/targeting.js";
import type { Parameters } from "../parameters.js";
import type { SilverAsh } from "../unit.js";
import { launcher } from "./projectile.js";

type Skill = Extract<Parameters["skill"], { type: "S3" }>;

export type Origin = Unit & Occupancy;

function targets(battle: BattleState, source: SilverAsh, origin: Origin, range: Range) {
    const valid = targeting.damage(source)(battle);
    const ranged = all(battle)
        .filter(valid)
        .filter(targeting.inCategories(["DEFAULT"]))
        .filter(targeting.inLayers(["GROUND", "AIR"]))
        .filter(targeting.inRange(origin.position, range));

    return blocker.hasBlocker(origin)
        ? blockedUnits(battle, ref(origin))
              .filter(valid)
              .concat(() => ranged)
        : ranged;
}

export function combat(skill: Skill) {
    const fire = launcher(skill, "projectile_chr_svash2_s3_bird_self");

    return create<SilverAsh>({
        id: "silverash-the-reignfrost/s3-attack",
        normalAttack: true,
        applyWay: "MELEE",
        period: { type: "ATTACK_SPEED" },
        hitType: "PHYSICAL",
        timing: {
            type: "SCALED",
            beginTicks: 0,
            durationTicks: 36,
            minScale: 0,
            maxScale: 1,
            triggers: [{ type: "RELEASE", offsetTicks: 15 }],
        },
        select(battle, host) {
            const source = host.get(battle)!;
            const candidates = targets(battle, source, source, resolveRange(source));

            return { state: battle, value: topK(candidates, 1, hatred(battle)).map(ref) };
        },
        output(battle, host, self) {
            const source = host.get(battle)!;

            return fire(battle, source, source, roundHit(self.state.round));
        },
    });
}

export const markId = "silverash-the-reignfrost/eye-mark";

export function reveal(
    battle: BattleState,
    host: Ref<SilverAsh>,
    origin: Origin,
    range: Range,
    scope: Ref<effects.Effect> | skills.ActivationRef,
) {
    const enemies = all(battle)
        .filter(
            targeting.damage(
                host.get(battle)!,
                (restriction) =>
                    restriction === invisibleRestriction || restriction === camouflageRestriction,
            )(battle),
        )
        .filter(targeting.inCategories(["DEFAULT"]))
        .filter(targeting.inLayers(["GROUND", "AIR"]))
        .filter(targeting.inRange(origin.position, range));

    for (const enemy of enemies) {
        battle = effects.install(battle, ref(enemy), invisibleImmunity, {
            source: host,
            scopes: [],
            enabled: true,
            resistable: false,
            durable: false,
            expiration: effects.duration(30),
        }).state;

        if (scope.get(battle)?.lifecycle !== "ACTIVE") {
            break;
        }
    }

    return battle;
}

interface Coordination {
    readonly nextReveal: number;
    readonly progress: number;
}

export function eyeMark(
    skill: Skill,
    host: Ref<SilverAsh>,
): effects.Definition<Coordination, Origin> {
    const fire = launcher(skill, "projectile_chr_svash2_s3_bird");

    return {
        id: markId,
        group: null,
        initialize: (battle) => ({ nextReveal: battle.tick, progress: 1 }),
        onTick(battle, self) {
            const identity = ref(self);
            const origin = self.ref.host.get(battle)!;
            const { nextReveal, progress } = self.state;
            const due = battle.tick >= nextReveal;
            if (due) {
                battle = reveal(
                    battle,
                    host,
                    origin,
                    fromTiles(skill.range, origin.occupancy.direction),
                    identity,
                );

                if (identity.get(battle)?.lifecycle !== "ACTIVE") {
                    return battle;
                }
            }

            const owner = host.get(battle)!;
            const current = self.ref.host.get(battle)!;
            const advanced = progress >= 1 ? 1 : progress + 1 / resolveAttackPeriod(owner);
            const ready =
                advanced >= 1 - 1e-8 &&
                targets(
                    battle,
                    owner,
                    current,
                    fromTiles(skill.range, current.occupancy.direction),
                ).some(() => true);
            battle = effects.setState(battle, identity, {
                nextReveal: due ? nextReveal + 15 : nextReveal,
                progress: ready ? Math.max(0, advanced - 1) : Math.min(1, advanced),
            });

            return ready ? fire(battle, owner, current, null) : battle;
        },
    };
}
