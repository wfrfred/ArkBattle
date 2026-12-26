import type { State as BattleState } from "../../../../../../core/battle/index.js";
import { cardForUnit } from "../../../../../../core/battle/deployment/index.js";
import * as cards from "../../../../../../core/battle/deployment/deck/card/index.js";
import { at } from "../../../../../../core/battlefield/occupancy.js";
import { ref, type Ref } from "../../../../../../core/common/ref.js";
import * as effects from "../../../../../../core/effect/index.js";
import { forceDisarm } from "../../../../../../core/effects/abnormal/index.js";
import { blocker } from "../../../../../../core/unit/capability/blocking/index.js";
import { deploymentOf } from "../../../../../../core/unit/capability/classification/index.js";
import * as skills from "../../../../../../core/unit/capability/skill/index.js";
import { update } from "../../../../../../core/unit/index.js";
import { resetAttack } from "../../../../../common/actions/attack.js";
import { isOperator } from "../../../../common/roster.js";
import { activeOwner, summoner } from "../../../../common/summon-owner.js";
import { isLive } from "../../rally-point.js";
import type { Parameters } from "../parameters.js";
import { rhine } from "../talent.js";
import type { Main, Memory } from "./flow.js";
import { applyImprint, sample, imprintId } from "./imprint.js";

const transition: effects.Definition<object, Main> = {
    id: "muelsyse/change",
    group: null,
    initialize: () => ({}),
    onEnable: (battle, self) =>
        update(
            battle,
            self.ref.host,
            skills.setRestriction("activationRestrictions", {
                id: `@effect/${self.id}/change`,
                group: null,
                value: { allows: () => false },
            }),
        ),
    onDisable: (battle, self) =>
        update(
            battle,
            self.ref.host,
            skills.removeRestriction("activationRestrictions", `@effect/${self.id}/change`),
        ),
};

const change = effects.composeEffect(transition, [forceDisarm]);

const deny: cards.DeploymentBehavior = { canDeploy: () => false, deploy: (battle) => battle };

interface Window {
    readonly cards: readonly Ref<cards.Card>[];
}

export function createCopy(
    flow: Parameters["flow"],
    clear: (battle: BattleState, host: Ref<Main>) => BattleState,
): skills.Definition<Memory, Window, Main> {
    const { id: skillId, sp, durationTicks } = flow.window;

    function selection(host: Ref<Main>, active: skills.ActivationRef): cards.DeploymentBehavior {
        return {
            canDeploy(battle, { card, tilePosition, direction }) {
                const donor = card.get(battle);

                return (
                    direction !== null &&
                    active.get(battle)?.lifecycle === "ACTIVE" &&
                    isLive(battle, host) &&
                    summoner(battle, host.get(battle)!) !== undefined &&
                    at(battle.battlefield, tilePosition)?.occupant === host &&
                    donor !== undefined &&
                    isOperator(donor) &&
                    cards.isInHand(battle, donor)
                );
            },
            deploy(battle, { card, direction }) {
                if (direction === null) {
                    return battle;
                }

                const snapshot = cards.queryUnit(battle, card, (dummy, unit) =>
                    sample(dummy, unit, direction, flow.scale),
                );
                if (!snapshot) {
                    return battle;
                }

                const matching = rhine(card.get(battle)!);
                battle = resetAttack(battle, host, "normal-attack");
                battle = clear(battle, host);

                if (active.get(battle)?.lifecycle !== "ACTIVE") {
                    return battle;
                }

                battle = applyImprint(battle, host, snapshot, matching ? card : null);

                if (active.get(battle)?.lifecycle !== "ACTIVE" || !isLive(battle, host)) {
                    return battle;
                }

                battle = effects.install(battle, host, change, {
                    source: host,
                    scopes: [],
                    enabled: true,
                    durable: false,
                    resistable: false,
                    expiration: { type: "DEADLINE", tick: battle.tick + 20 },
                }).state;
                battle = skills.finish(battle, active);
                const owner = cardForUnit(battle, host)?.get(battle)?.owner ?? null;
                const source = activeOwner(battle, owner)?.get(battle);
                if (matching && flow.copySp && source && skills.hasSkill(source)) {
                    battle = skills.modify(battle, ref(source), flow.copySp, false).state;
                }

                return battle;
            },
        };
    }

    return {
        id: skillId,
        sp,
        initialize: (battle) => ({
            state: battle,
            value: { enteredAt: battle.tick, copy: null, donor: null, casts: 0 },
        }),
        onEnter(battle, host) {
            battle = update(
                battle,
                host,
                blocker.setCapacityContribution({
                    id: imprintId,
                    group: null,
                    value: [{ type: "ADD", value: flow.block }],
                }),
            );

            if (!flow.firstSp) {
                return battle;
            }

            const deployment = deploymentOf(host.get(battle)!);
            const card = cardForUnit(battle, host);

            return deployment &&
                card &&
                deployment.get(battle)!.history.find((entry) => entry.card === card)?.unit === host
                ? skills.modify(battle, host, flow.firstSp, false).state
                : battle;
        },
        activation: {
            trigger: "MANUAL",
            startup: null,
            ignoreRestrictions: [],
            accepts(battle, host) {
                const source = summoner(battle, host.get(battle)!)?.get(battle);

                return (
                    source !== undefined &&
                    deploymentOf(host.get(battle)!) !== null &&
                    isLive(battle, host) &&
                    (!skills.hasSkill(source) || source.skill.activation === null)
                );
            },
            initialize(battle, host) {
                const deployment = deploymentOf(host.get(battle)!);

                return {
                    state: {
                        cards: deployment
                            ? cards.all(battle, deployment).map(cards.ref).toArray()
                            : [],
                    },
                    duration: { type: "TIME", durationTicks },
                };
            },
            onStart(battle, host, self) {
                const copy = selection(host, ref(self));

                for (const card of self.state.cards) {
                    battle = cards.setDeploymentContribution(
                        battle,
                        card,
                        `muelsyse/copy/${host.id}`,
                        10,
                        isOperator(card.get(battle)!) ? copy : deny,
                    );
                }

                return battle;
            },
            operations: { STOP: (battle, _host, self) => skills.finish(battle, ref(self)) },
            onEnd(battle, host, self) {
                for (const card of self.state.cards) {
                    if (card.get(battle)) {
                        battle = cards.removeDeploymentContribution(
                            battle,
                            card,
                            `muelsyse/copy/${host.id}`,
                        );
                    }
                }

                return battle;
            },
        },
    };
}
