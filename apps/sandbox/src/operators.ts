import { initialCard, type InitialCard, type InitialEffect } from "arkbattle/core/battle/index.js";
import type { TilePosition } from "arkbattle/core/geometry/coordinate.js";
import { selectSkill } from "arkbattle/content/operators/common/parameters/skill.js";
import { nonemptyString, record } from "arkbattle/data/json.js";
import { catalog, loaders } from "virtual:sandbox-operators";
import type { OperatorSelection } from "./catalog.js";

export { catalog };

export interface OperatorEntry {
    readonly id: string;
    readonly label: string;
    readonly selection: OperatorSelection;
    readonly skillId: string;
    readonly card: InitialCard;
    readonly effects: readonly InitialEffect[];
    readonly skillPreview?: readonly TilePosition[];
    readonly extraLabels?: Readonly<Record<string, string>>;
    readonly effectPreviews?: ReadonlyMap<string, readonly TilePosition[]>;
}

export async function loadOperator(selection: OperatorSelection): Promise<OperatorEntry> {
    const { id } = selection;
    const load = loaders.get(id);
    if (!load) {
        throw new RangeError(`未知干员 ${id}`);
    }
    const content = await load();
    const { tables, tokenId } = content;
    const params = content.resolve(selection, tables);
    const character = record(tables.characters[id], id);
    const skill = selectSkill(character, tables, selection);
    const extraLabels: Record<string, string> = {};
    for (const [key, token] of Object.entries(tables.characters)) {
        if (key !== id) {
            extraLabels[key] = nonemptyString(record(token, key).name, key);
        }
    }
    const effectPreviews = new Map<string, readonly TilePosition[]>();
    if (params.machine && tokenId) {
        extraLabels[tokenId] = "造型仪";
        effectPreviews.set(tokenId, params.machine.range);
    }

    return {
        id,
        label: nonemptyString(character.name, id),
        selection,
        skillId: skill.id,
        card: initialCard({
            definition: content.createCard(params),
            unitDefinition: content.create(params),
        }),
        effects: content.createRosterEffects?.(params) ?? [],
        ...(skill.level.range === null ? {} : { skillPreview: skill.level.range }),
        extraLabels,
        effectPreviews,
    };
}
