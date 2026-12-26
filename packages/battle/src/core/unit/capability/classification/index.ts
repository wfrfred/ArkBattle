export {
    areHostile,
    hasSideDefinition,
    hasSide,
    side,
    type Definition as SideDefinition,
    type State as SideState,
    type Sided,
} from "./side.js";

export {
    PROFESSIONS,
    type BaseProfession,
    type Profession,
    type ProfessionPair,
    type SubProfession,
} from "./professions.js";

export {
    hasProfessionDefinition,
    hasProfession,
    profession,
    subProfession,
    type ProfessionDefinition,
    type State as ProfessionState,
    type ProfessionCapability,
} from "./profession.js";

export {
    RANKS,
    hasRankDefinition,
    hasRank,
    rank,
    type Rank,
    type Definition as RankDefinition,
    type State as RankState,
    type Ranked,
} from "./rank.js";

export {
    hasTagsDefinition,
    hasTags,
    groupTag,
    filterTag,
    type Definition as TagsDefinition,
    type State as TagsState,
    type Tags,
} from "./tags.js";

export {
    hasOwnershipDefinition,
    hasOwnership,
    setOwnership,
    deploymentOf,
    belongsTo,
    sameDeployment,
    type Definition as OwnershipDefinition,
    type State as OwnershipState,
    type Ownership,
} from "./ownership.js";
