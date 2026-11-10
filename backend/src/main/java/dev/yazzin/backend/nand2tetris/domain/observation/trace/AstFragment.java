package dev.yazzin.backend.nand2tetris.domain.observation.trace;

import dev.yazzin.backend.nand2tetris.domain.model.jack.ast.nodes.AstNode;
import dev.yazzin.backend.shared.domain.model.trace.fragment.Fragment;

/** An AST fragment with the exact node object used during compilation. */
public record AstFragment(Fragment fragment, AstNode node) {}
