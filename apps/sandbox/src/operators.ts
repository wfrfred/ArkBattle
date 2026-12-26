import type { InitialCard, InitialDeploymentEffect } from "arkbattle/core/battle/index.js";
import type { TilePosition } from "arkbattle/core/geometry/coordinate.js";
import { selectRange } from "arkbattle/content/operators/common/parameters/range.js";
import { selectSkill } from "arkbattle/content/operators/common/parameters/skill.js";
import { nonemptyString, record } from "arkbattle/data/json.js";
import { catalog, content } from "virtual:arkbattle-content";
import type { OperatorSelection } from "./catalog.js";

export { catalog };

export interface OperatorEntry {
    readonly id: string;
    readonly label: string;
    readonly selection: OperatorSelection;
    readonly skillId: string;
    readonly card: InitialCard;
    readonly effects: readonly InitialDeploymentEffect[];
    readonly skillPreview?: readonly TilePosition[];
    readonly extraLabels?: Readonly<Record<string, string>>;
    readonly effectPreviews?: ReadonlyMap<string, readonly TilePosition[]>;
}

export async function loadOperator(selection: OperatorSelection): Promise<OperatorEntry> {
    const { id } = selection;
    const operator = await content.loadOperator(id);
    const { tables } = operator;
    const { card, effects } = operator.resolve(selection);
    const character = record(tables.characters[id], id);
    const skill = selectSkill(character, tables, selection);
    const extraLabels: Record<string, string> = {};
    const effectPreviews = new Map<string, readonly TilePosition[]>();
    for (const [key, token] of Object.entries(tables.characters)) {
        if (key === id) {
            continue;
        }
        const entry = record(token, key);
        if (key === "token_10018_robrta_mach") {
            extraLabels[key] = "造型仪";
            effectPreviews.set(key, selectRange(entry, tables.ranges, selection.elite));
        } else {
            extraLabels[key] = nonemptyString(entry.name, key);
        }
    }

    return {
        id,
        label: nonemptyString(character.name, id),
        selection,
        skillId: skill.id,
        card,
        effects,
        ...(skill.level.range === null ? {} : { skillPreview: skill.level.range }),
        extraLabels,
        effectPreviews,
    };
}
