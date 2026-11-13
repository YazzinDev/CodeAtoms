import type { FragmentTextMapping } from "../../../domain/model/representation/content/FragmentTextMapping";
import type { RepresentationContent } from "../../../domain/model/representation/content/RepresentationContent";
import type { TextContent } from "../../../domain/model/representation/content/TextContent";
import type { TextRange } from "../../../domain/model/representation/content/TextRange";
import type { TreeContent } from "../../../domain/model/representation/content/TreeContent";
import type { TreeNode } from "../../../domain/model/representation/content/TreeNode";
import type {
  FragmentTextMappingDbDto,
  RepresentationContentDbDto,
  TextContentDbDto,
  TextRangeDbDto,
  TreeContentDbDto,
  TreeNodeDbDto,
} from "../dto/RepresentationContentDbDto";

/**
 * Bidirectional mapper translating between representation content domain objects and browser database records.
 */
export const RepresentationContentDbMapper = {
  toDomain(dto: RepresentationContentDbDto): RepresentationContent {
    if ("text" in dto) {
      return this.textContentToDomain(dto);
    }
    return this.treeContentToDomain(dto);
  },

  toDbDto(domain: RepresentationContent): RepresentationContentDbDto {
    if ("text" in domain) {
      return this.textContentToDbDto(domain);
    }
    return this.treeContentToDbDto(domain);
  },

  textRangeToDomain(dto: TextRangeDbDto): TextRange {
    return {
      startOffset: dto.startOffset,
      endOffset: dto.endOffset,
    };
  },

  textRangeToDbDto(domain: TextRange): TextRangeDbDto {
    return {
      startOffset: domain.startOffset,
      endOffset: domain.endOffset,
    };
  },

  fragmentTextMappingToDomain(dto: FragmentTextMappingDbDto): FragmentTextMapping {
    return {
      fragmentId: dto.fragmentId,
      ranges: dto.ranges.map((range) => this.textRangeToDomain(range)),
    };
  },

  fragmentTextMappingToDbDto(domain: FragmentTextMapping): FragmentTextMappingDbDto {
    return {
      fragmentId: domain.fragmentId,
      ranges: domain.ranges.map((range) => this.textRangeToDbDto(range)),
    };
  },

  textContentToDomain(dto: TextContentDbDto): TextContent {
    return {
      text: dto.text,
      ...(dto.syntax !== undefined ? { syntax: dto.syntax } : {}),
      lineNumberMappings: dto.lineNumberMappings.map((fragmentLineNumberMapping) => ({
        ...fragmentLineNumberMapping,
      })),
      fragmentTextMappings: dto.fragmentTextMappings.map((mapping) =>
        this.fragmentTextMappingToDomain(mapping),
      ),
    };
  },

  textContentToDbDto(domain: TextContent): TextContentDbDto {
    return {
      text: domain.text,
      ...(domain.syntax !== undefined ? { syntax: domain.syntax } : {}),
      lineNumberMappings: domain.lineNumberMappings.map((fragmentLineNumberMapping) => ({
        ...fragmentLineNumberMapping,
      })),
      fragmentTextMappings: domain.fragmentTextMappings.map((mapping) =>
        this.fragmentTextMappingToDbDto(mapping),
      ),
    };
  },

  treeNodeToDomain(dto: TreeNodeDbDto): TreeNode {
    return {
      fragmentId: dto.fragmentId,
      label: dto.label,
      children: dto.children.map((child) => this.treeNodeToDomain(child)),
    };
  },

  treeNodeToDbDto(domain: TreeNode): TreeNodeDbDto {
    return {
      fragmentId: domain.fragmentId,
      label: domain.label,
      children: domain.children.map((child) => this.treeNodeToDbDto(child)),
    };
  },

  treeContentToDomain(dto: TreeContentDbDto): TreeContent {
    return {
      roots: dto.roots.map((root) => this.treeNodeToDomain(root)),
    };
  },

  treeContentToDbDto(domain: TreeContent): TreeContentDbDto {
    return {
      roots: domain.roots.map((root) => this.treeNodeToDbDto(root)),
    };
  },
};
