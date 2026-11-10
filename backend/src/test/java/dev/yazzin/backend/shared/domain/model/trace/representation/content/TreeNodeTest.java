package dev.yazzin.backend.shared.domain.model.trace.representation.content;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.catchThrowable;

import dev.yazzin.backend.shared.domain.model.trace.fragment.FragmentId;
import dev.yazzin.backend.support.trace.TraceCollectionTestFactory;
import dev.yazzin.backend.support.trace.TraceCollectionTestFactory.MutableTreeChildren;
import java.util.List;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.EmptySource;
import org.junit.jupiter.params.provider.ValueSource;

@DisplayName("TreeNode label validation and child ownership")
class TreeNodeTest {
    private static final FragmentId FRAGMENT_ID = new FragmentId("TEST_FRAGMENT");

    @Test
    @DisplayName("Clearing the source children does not change the tree node")
    void copiesTreeChildrenDuringConstruction() {
        // Arrange
        MutableTreeChildren fixture = TraceCollectionTestFactory.treeWithMutableChildren();
        List<TreeNode> expectedChildren = List.copyOf(fixture.children());

        // Act
        fixture.children().clear();

        // Assert
        assertThat(fixture.treeNode().children()).containsExactlyElementsOf(expectedChildren);
    }

    @ParameterizedTest
    @EmptySource
    @ValueSource(strings = {" ", "\t"})
    @DisplayName("Rejects blank tree labels during construction")
    void rejectsBlankTreeLabels(String label) {
        // Arrange
        String invalidLabel = label;

        // Act
        Throwable failure = catchThrowable(() -> new TreeNode(FRAGMENT_ID, invalidLabel, List.of()));

        // Assert
        assertThat(failure).isInstanceOf(IllegalArgumentException.class).hasMessageContaining("label");
    }
}
