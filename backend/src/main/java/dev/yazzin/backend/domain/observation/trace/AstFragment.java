package dev.yazzin.backend.domain.observation.trace;

import dev.yazzin.backend.domain.model.nand2tetris.jack.ast.nodes.AstNode;
import dev.yazzin.backend.domain.model.shared.trace.fragment.Fragment;

/** An AST fragment with the exact node object used during compilation. */
public record AstFragment(Fragment fragment, AstNode node) {}
