import { blockedUnits } from "../../../../../../core/battle/blocking/index.js";
import type { State as BattleState } from "../../../../../../core/battle/index.js";
import * as targeting from "../../../../../../core/battle/targeting/index.js";
import { topK } from "../../../../../../core/common/collection/order.js";
import { create as modifier } from "../../../../../../core/common/modifier.js";
import { Tile, World } from "../../../../../../core/geometry/coordinate.js";
import { fromTiles } from "../../../../../../core/geometry/range.js";
import * as projectile from "../../../../../../core/projectile/index.js";
import { secondsToTicks } from "../../../../../../core/tick.js";
import * as actions from "../../../../../../core/unit/capability/action/index.js";
import { blocker } from "../../../../../../core/unit/capability/blocking/index.js";
import * as offense from "../../../../../../core/unit/capability/offense/index.js";
import { resolveRange } from "../../../../../../core/unit/capability/range/index.js";
import type { Definition } from "../../../../../../core/unit/capability/skill/index.js";
import { all, compose, ref, update } from "../../../../../../core/unit/index.js";
import * as projectileEvents from "../../../../../common/projectiles/event.js";
import { create, faceTarget, resetAttack, roundHit } from "../../../../../common/actions/attack.js";
import * as startup from "../../../../../common/actions/startup.js";
import { hatred } from "../../../../../common/targeting.js";
import type { Parameters } from "../parameters.js";
import { explode, snapshot, type Shot } from "../projectile.js";
import { currentToken } from "../summons/unit.js";
import type { Mechanist } from "../unit.js";
import { createRush } from "./rush.js";

type Skill = Extract<Parameters["skill"], { type: "S3" }>;

interface Cross extends Shot {
    readonly elapsedTicks: number;
}

function select(battle: BattleState, source: Mechanist) {
    const eligible = targeting.damage(source)(battle);
    const engaged = blockedUnits(battle, ref(source)).find(eligible);
    if (engaged) {
        return [ref(engaged)];
    }

    const token = currentToken(battle, ref(source));
    const pool = all(battle)
        .filter(targeting.inRange(source.position, resolveRange(source)))
        .concat(() => (token && blocker.hasBlocker(token) ? blockedUnits(battle, ref(token)) : []))
        .distinct(ref)
        .filter(eligible)
        .filter(targeting.inCategories(["DEFAULT"]))
        .filter(targeting.inLayers(["GROUND", "AIR"]));

    return topK(pool, 1, hatred(battle)).map(ref);
}

export function createS3(skill: Skill, normal: { readonly id: string }) {
    const opening = startup.create("mechanist/s3-startup", 8);
    const rush = createRush(skill);
    const range = fromTiles(skill.cross, "RIGHT");
    const delay = secondsToTicks(0.8);

    type CrossDefinition = projectile.Definition<Cross, projectile.Slowable> &
        projectile.Eliminatable["definition"];

    const cross: CrossDefinition = {
        id: "projectile_chr_mcnist_s3",
        eliminatable: true,
        onTick(battle, self) {
            const elapsedTicks = self.state.elapsedTicks + projectile.resolveMoveScale(self);
            if (elapsedTicks < delay) {
                return projectile.update(battle, ref(self), {
                    state: { ...self.state, elapsedTicks },
                });
            }

            battle = projectileEvents.impact(battle, self, null);
            battle = explode(battle, self, range, "ARTS", skill.scale);

            return projectile.remove(battle, ref(self), "ARRIVED");
        },
    };
    const attack = create<Mechanist>({
        id: "mechanist/s3-attack",
        normalAttack: true,
        applyWay: "RANGED",
        hitType: "ARTS",
        period: { type: "ATTACK_SPEED" },
        timing: {
            type: "SCALED",
            beginTicks: 0,
            durationTicks: 90,
            minScale: 0.1,
            maxScale: 1,
            triggers: [{ type: "RELEASE", offsetTicks: 13 }],
        },
        select: (battle, host) => ({ state: battle, value: select(battle, host.get(battle)!) }),
        onStart: faceTarget,
        output(battle, host, self) {
            const target = self.state.round.targets[0].get(battle);
            if (!target) {
                return battle;
            }

            const shot = snapshot(battle, host, roundHit(self.state.round));
            const created = projectile.initialize<Cross, projectile.Slowable, CrossDefinition>(
                battle,
                {
                    definition: cross,
                    side: shot.selectionSource.side.value,
                    move: { contributions: [] },
                    position: Tile.center(World.toTile(target.position)),
                    state: { ...shot, elapsedTicks: 0 },
                },
            );

            return projectileEvents.launch(created.state, created.value, null);
        },
    });
    const begin = compose(
        actions.setIntervalContribution({
            id: skill.id,
            group: null,
            value: [modifier({ addition: skill.intervalTicks })],
        }),
        offense.setAttackContribution({
            id: skill.id,
            group: null,
            value: [modifier({ multiplier: skill.attack })],
        }),
    );
    const end = compose(
        actions.removeIntervalContribution(skill.id),
        offense.removeAttackContribution(skill.id),
    );
    const definition: Definition<object, object, Mechanist> = {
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
                state: {},
                duration: { type: "TIME", durationTicks: skill.durationTicks },
            }),
            onStart(battle, host, self) {
                battle = resetAttack(update(battle, host, begin), host, attack);
                const token = currentToken(battle, host);

                return token && ref(self).get(battle)?.lifecycle === "ACTIVE"
                    ? rush(battle, host, ref(token))
                    : battle;
            },
            onEnd: (battle, host) => resetAttack(update(battle, host, end), host, normal),
        },
    };

    return { attack, opening, skill: definition, onManual: rush };
}
