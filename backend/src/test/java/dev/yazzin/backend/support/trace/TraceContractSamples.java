package dev.yazzin.backend.support.trace;

import dev.yazzin.backend.shared.domain.model.trace.fragment.FragmentId;
import dev.yazzin.backend.shared.domain.model.trace.relation.RelationId;

/** Shared names describe the transport examples without positional JSON lookups. */
public final class TraceContractSamples {
    public static final String CONTRACT_RESOURCE_DIRECTORY = "/trace-contract/";
    public static final String FIXTURE_COMMENT = "// contract fixture";
    public static final String WINDOWS_LINE_ENDING = "\r\n";
    public static final String TARGET_TEXT = "x";
    public static final String EXPRESSION_OPERANDS_TEXT = "push constant 2\npush constant 3";
    public static final String EXPRESSION_OPERATOR_TEXT = "add";
    public static final FragmentId JACK_TARGET = new FragmentId("J_TARGET");
    public static final FragmentId VM_EXPRESSION = new FragmentId("V_EXPR");
    public static final FragmentId LEFT_OPERAND = new FragmentId("LEFT");
    public static final FragmentId RIGHT_OPERAND = new FragmentId("RIGHT");
    public static final FragmentId OPTIMIZED_LEFT_OPERAND = new FragmentId("NEW_LEFT");
    public static final FragmentId OPTIMIZED_RIGHT_OPERAND = new FragmentId("NEW_RIGHT");
    public static final RelationId SYNTHESIZED_RETURN_VALUE = new RelationId("SYNTHESIZE_ZERO");
    public static final RelationId JACK_CONTAINMENT = new RelationId("J_BLOCK_CONTAINS");
    public static final RelationId MANY_TO_MANY_OPTIMIZATION = new RelationId("MANY_TO_MANY");
    public static final RelationId ELIMINATION = new RelationId("ELIMINATION");
    public static final RelationId INSERTION = new RelationId("INSERTION");
    public static final FragmentId INSERTED_FRAGMENT = new FragmentId("INSERTED");
    public static final int ILLUSTRATIVE_SOURCE_LINE = 1;

    private TraceContractSamples() {}
}
