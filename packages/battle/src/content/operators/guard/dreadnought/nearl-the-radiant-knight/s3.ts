import { blockerOf } from "../../../../../core/battle/blocking/index.js";
import * as damage from "../../../../../core/battle/resource/hp/damage/index.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import type { Ref } from "../../../../../core/common/ref.js";
import { Tile } from "../../../../../core/geometry/coordinate.js";
import { Hooks } from "../../../../../core/hook.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import { blockable } from "../../../../../core/unit/capability/blocking/index.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import { resolveRange, setTiles } from "../../../../../core/unit/capability/range/index.js";
import * as skills from "../../../../../core/unit/capability/skill/index.js";
import * as vitality from "../../../../../core/unit/capability/vitality/index.js";
import {
    add,
    compose,
    initialize,
    ref,
    remove,
    update,
    type Unit,
} from "../../../../../core/unit/index.js";
import { inheritOwnership } from "../../../common/summon-owner.js";
import {
    createPrepared,
    faceTarget,
    resetAttack,
    roundHit,
} from "../../../../common/actions/attack.js";
import { melee } from "../../../../common/targeting.js";
import { timing } from "./attack.js";
import type { Parameters } from "./parameters.js";
import { hasCombo } from "./pulse.js";
import * as sun from "./summons/blazing-sun/unit.js";
import type { Nearl } from "./unit.js";

interface AttackState {
    readonly sword: Ref<Unit> | null;
}

function createAttack() {
    const attackTiming = timing(15);

    return createPrepared<AttackState, object, Nearl>({
        id: "nearl-the-radiant-knight/s3-attack",
        normalAttack: true,
        period: { type: "ATTACK_SPEED" },
        applyWay: "MELEE",
        initialize: (battle) => ({ state: battle, value: { sword: null } }),
        prepare(battle, host) {
            const source = host.get(battle)!;

            return {
                state: battle,
                value: {
                    timing: attackTiming,
                    data: {},
                    hitType: null,
                    targets: melee(battle, source, resolveRange(source), 1),
                },
            };
        },
        onStart: faceTarget,
        output(battle, host, self, action) {
            const target = self.state.round.targets[0];
            if (!vitality.canReceiveHp(battle, target)) {
                return battle;
            }

            const enemy = target.get(battle)!;
            const blocker = blockable.hasBlockable(enemy)
                ? blockerOf(battle, ref(enemy))
                : undefined;
            const sword = action.get(battle)!.state.sword;
            const type = blocker === host || blocker === sword ? "TRUE" : "PHYSICAL";
            const request = damage.createRequest({
                source: host,
                target,
                attackHit: roundHit(self.state.round),
                applyWay: "MELEE",
                parameters: {
                    type,
                    attack: { power: offense.resolveAttack(battle, host.get(battle)!) },
                },
            });

            return damage.deal(battle, request).state;
        },
    });
}

export function createS3(parameters: Extract<Parameters["skill"], { type: "S3" }>, normal: string) {
    const { id, attack, defense, range, cost, sp, durationTicks, sword } = parameters;
    const action = createAttack();
    const start = compose(
        setTiles(range),
        offense.setAttackContribution({
            id,
            group: null,
            value: [modifier({ multiplier: attack })],
        }),
        vitality.setContribution("defense", {
            id,
            group: null,
            value: [modifier({ multiplier: defense })],
        }),
    );
    const skill: skills.Definition<object, object, Nearl> = {
        id,
        sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        activation: {
            trigger: "MANUAL",
            startup: null,
            requirement: cost,
            cost,
            ignoreRestrictions: [],
            initialize: () => ({ state: {}, duration: { type: "TIME", durationTicks } }),
            onStart(battle, host, self) {
                battle = resetAttack(update(battle, host, start), host, action);
                const owner = host.get(battle);
                if (
                    owner?.lifecycle !== "ACTIVE" ||
                    ref(self).get(battle)?.lifecycle !== "ACTIVE"
                ) {
                    return battle;
                }

                const tile = sun.selectTile(battle, owner);
                if (tile === null) {
                    return battle;
                }

                const created = initialize(battle, {
                    definition: sun.create(sword, host, hasCombo(battle, owner, "CURRENT")),
                    position: Tile.center(tile),
                    hooks: Hooks.empty(),
                    initial: { occupancy: { tile, direction: owner.occupancy.direction } },
                });
                // Publish ownership before the sword's entry damage can end this activation.
                const current = owner.action.actions.get(action)!;
                battle = actions.setState(created.state, ref(current), {
                    sword: ref(created.value),
                });

                return add(battle, inheritOwnership(created.value, owner));
            },
            onEnd(battle, host) {
                const owner = host.get(battle)!;
                const current = owner.action.actions.get(action)!;
                const summoned = current.state.sword;
                battle = actions.setState(battle, ref(current), { sword: null });
                battle = update(
                    battle,
                    host,
                    compose(
                        setTiles(owner.definition.range.tiles),
                        offense.removeAttackContribution(id),
                        vitality.removeContribution("defense", id),
                    ),
                );

                if (summoned?.get(battle)?.lifecycle === "ACTIVE") {
                    battle = remove(battle, summoned, { reason: "SCRIPT" });
                }

                return host.get(battle)?.lifecycle === "ACTIVE"
                    ? resetAttack(battle, host, normal)
                    : battle;
            },
        },
    };

    return { action, skill };
}
