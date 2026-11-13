import type { FragmentTextMapping } from "../../../domain/model/representation/content/FragmentTextMapping";
import type { RepresentationContent } from "../../../domain/model/representation/content/RepresentationContent";
import type { TextContent } from "../../../domain/model/representation/content/TextContent";
import type { TextRange } from "../../../domain/model/representation/content/TextRange";
import type { TreeContent } from "../../../domain/model/representation/content/TreeContent";
import type { TreeNode } from "../../../domain/model/representation/content/TreeNode";
import type {
  FragmentTextMappingApiDto,
  RepresentationContentApiDto,
  TextContentApiDto,
  TextRangeApiDto,
  TreeContentApiDto,
  TreeNodeApiDto,
} from "../dto/RepresentationContentApiDto";

/**
 * Bidirectional mapper translating between representation content domain objects and their DTO equivalents.
 */
export const RepresentationContentApiMapper = {
  toDomain(dto: RepresentationContentApiDto): RepresentationContent {
    if ("text" in dto) {
      return this.textContentToDomain(dto);
    }
    return this.treeContentToDomain(dto);
  },

  toApiDto(domain: RepresentationContent): RepresentationContentApiDto {
    if ("text" in domain) {
      return this.textContentToApiDto(domain);
    }
    return this.treeContentToApiDto(domain);
  },

  textRangeToDomain(dto: TextRangeApiDto): TextRange {
    return {
      startOffset: dto.startOffset,
      endOffset: dto.endOffset,
    };
  },

  textRangeToApiDto(domain: TextRange): TextRangeApiDto {
    return {
      startOffset: domain.startOffset,
      endOffset: domain.endOffset,
    };
  },

  fragmentTextMappingToDomain(dto: FragmentTextMappingApiDto): FragmentTextMapping {
    return {
      fragmentId: dto.fragmentId,
      ranges: dto.ranges.map((range) => this.textRangeToDomain(range)),
    };
  },

  fragmentTextMappingToApiDto(domain: FragmentTextMapping): FragmentTextMappingApiDto {
    return {
      fragmentId: domain.fragmentId,
      ranges: domain.ranges.map((range) => this.textRangeToApiDto(range)),
    };
  },

  textContentToDomain(dto: TextContentApiDto): TextContent {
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

  textContentToApiDto(domain: TextContent): TextContentApiDto {
    return {
      text: domain.text,
      ...(domain.syntax !== undefined ? { syntax: domain.syntax } : {}),
      lineNumberMappings: domain.lineNumberMappings.map((fragmentLineNumberMapping) => ({
        ...fragmentLineNumberMapping,
      })),
      fragmentTextMappings: domain.fragmentTextMappings.map((mapping) =>
        this.fragmentTextMappingToApiDto(mapping),
      ),
    };
  },

  treeNodeToDomain(dto: TreeNodeApiDto): TreeNode {
    return {
      fragmentId: dto.fragmentId,
      label: dto.label,
      children: dto.children.map((child) => this.treeNodeToDomain(child)),
    };
  },

  treeNodeToApiDto(domain: TreeNode): TreeNodeApiDto {
    return {
      fragmentId: domain.fragmentId,
      label: domain.label,
      children: domain.children.map((child) => this.treeNodeToApiDto(child)),
    };
  },

  treeContentToDomain(dto: TreeContentApiDto): TreeContent {
    return {
      roots: dto.roots.map((root) => this.treeNodeToDomain(root)),
    };
  },

  treeContentToApiDto(domain: TreeContent): TreeContentApiDto {
    return {
      roots: domain.roots.map((root) => this.treeNodeToApiDto(root)),
    };
  },
};
