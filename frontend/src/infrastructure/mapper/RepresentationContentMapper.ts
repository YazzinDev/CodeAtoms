import type { FragmentTextMapping } from "../../domain/model/representation/content/FragmentTextMapping";
import type { RepresentationContent } from "../../domain/model/representation/content/RepresentationContent";
import type { TextContent } from "../../domain/model/representation/content/TextContent";
import type { TextRange } from "../../domain/model/representation/content/TextRange";
import type { TreeContent } from "../../domain/model/representation/content/TreeContent";
import type { TreeNode } from "../../domain/model/representation/content/TreeNode";
import type {
  FragmentTextMappingDto,
  RepresentationContentDto,
  TextContentDto,
  TextRangeDto,
  TreeContentDto,
  TreeNodeDto,
} from "../dto/RepresentationContentDto";

/**
 * Bidirectional mapper translating between representation content domain objects and their DTO equivalents.
 */
export const RepresentationContentMapper = {
  toDomain(dto: RepresentationContentDto): RepresentationContent {
    if ("text" in dto) {
      return this.textContentToDomain(dto);
    }
    return this.treeContentToDomain(dto);
  },

  toDto(domain: RepresentationContent): RepresentationContentDto {
    if ("text" in domain) {
      return this.textContentToDto(domain);
    }
    return this.treeContentToDto(domain);
  },

  textRangeToDomain(dto: TextRangeDto): TextRange {
    return {
      startOffset: dto.startOffset,
      endOffset: dto.endOffset,
    };
  },

  textRangeToDto(domain: TextRange): TextRangeDto {
    return {
      startOffset: domain.startOffset,
      endOffset: domain.endOffset,
    };
  },

  fragmentTextMappingToDomain(dto: FragmentTextMappingDto): FragmentTextMapping {
    return {
      fragmentId: dto.fragmentId,
      ranges: dto.ranges.map((range) => this.textRangeToDomain(range)),
    };
  },

  fragmentTextMappingToDto(domain: FragmentTextMapping): FragmentTextMappingDto {
    return {
      fragmentId: domain.fragmentId,
      ranges: domain.ranges.map((range) => this.textRangeToDto(range)),
    };
  },

  textContentToDomain(dto: TextContentDto): TextContent {
    return {
      text: dto.text,
      fragmentMappings: dto.fragmentMappings.map((mapping) =>
        this.fragmentTextMappingToDomain(mapping),
      ),
    };
  },

  textContentToDto(domain: TextContent): TextContentDto {
    return {
      text: domain.text,
      fragmentMappings: domain.fragmentMappings.map((mapping) =>
        this.fragmentTextMappingToDto(mapping),
      ),
    };
  },

  treeNodeToDomain(dto: TreeNodeDto): TreeNode {
    return {
      fragmentId: dto.fragmentId,
      label: dto.label,
      children: dto.children.map((child) => this.treeNodeToDomain(child)),
    };
  },

  treeNodeToDto(domain: TreeNode): TreeNodeDto {
    return {
      fragmentId: domain.fragmentId,
      label: domain.label,
      children: domain.children.map((child) => this.treeNodeToDto(child)),
    };
  },

  treeContentToDomain(dto: TreeContentDto): TreeContent {
    return {
      roots: dto.roots.map((root) => this.treeNodeToDomain(root)),
    };
  },

  treeContentToDto(domain: TreeContent): TreeContentDto {
    return {
      roots: domain.roots.map((root) => this.treeNodeToDto(root)),
    };
  },
};
