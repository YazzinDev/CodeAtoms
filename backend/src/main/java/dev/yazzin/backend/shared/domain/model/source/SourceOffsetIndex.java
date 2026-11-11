package dev.yazzin.backend.shared.domain.model.source;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Objects;
import java.util.Optional;

/**
 * Indexes one source text for UTF-16 highlights and line/column locations.
 * Code-point boundaries are converted to UTF-16 offsets for consistent results.
 */
public final class SourceOffsetIndex {
    private final int sourceLength;
    private final int[] lineStarts;
    private final int[] codePointOffsets;

    /** Indexes line and code-point boundaries once for the original source text. */
    public SourceOffsetIndex(String sourceCode) {
        Objects.requireNonNull(sourceCode, "sourceCode");

        sourceLength = sourceCode.length();

        // Keep line starts in the UTF-16 coordinates used by the source text.
        List<Integer> starts = new ArrayList<>(List.of(0));

        for (int offset = 0; offset < sourceLength; offset++) {
            char character = sourceCode.charAt(offset);
            if (character != '\r' && character != '\n') {
                continue;
            }
            // CRLF occupies two offsets but starts only one new line.
            if (character == '\r' && offset + 1 < sourceLength && sourceCode.charAt(offset + 1) == '\n') {
                offset++;
            }
            starts.add(offset + 1);
        }
        lineStarts = starts.stream().mapToInt(Integer::intValue).toArray();

        // Map code-point boundaries to the same coordinates for parser locations.
        int codePointCount = sourceCode.codePointCount(0, sourceLength);
        codePointOffsets = new int[codePointCount + 1];
        int utf16Offset = 0;
        for (int index = 0; index < codePointCount; index++) {
            codePointOffsets[index] = utf16Offset;
            utf16Offset += Character.charCount(sourceCode.codePointAt(utf16Offset));
        }
        codePointOffsets[codePointCount] = utf16Offset;
    }

    /** Converts zero-based code-point boundaries with an exclusive end into an inclusive UTF-16 span. */
    public Optional<SourceSpan> spanFromCodePoints(int startOffset, int endOffsetExclusive) {
        Objects.checkFromToIndex(startOffset, endOffsetExclusive, codePointOffsets.length - 1);
        return span(codePointOffsets[startOffset], codePointOffsets[endOffsetExclusive]);
    }

    /** Locates a code-point boundary in the original UTF-16 source text. */
    public SourcePosition positionFromCodePoints(int offset) {
        Objects.checkIndex(offset, codePointOffsets.length);
        return position(codePointOffsets[offset]);
    }

    /**
     * Converts zero-based UTF-16 boundaries with an exclusive end into an inclusive highlight range.
     * Empty ranges, including EOF, have no character to highlight and return no span.
     */
    public Optional<SourceSpan> span(int startOffset, int endOffsetExclusive) {
        Objects.checkFromToIndex(startOffset, endOffsetExclusive, sourceLength);
        return startOffset == endOffsetExclusive
                ? Optional.empty()
                : Optional.of(new SourceSpan(startOffset, endOffsetExclusive - 1));
    }

    /**
     * Turns a zero-based UTF-16 offset into a one-based line/column so users can locate the error.
     * EOF is accepted to report errors such as a missing closing brace.
     */
    public SourcePosition position(int offset) {
        Objects.checkFromToIndex(offset, offset, sourceLength);
        int searchResult = Arrays.binarySearch(lineStarts, offset);
        int lineIndex;
        if (searchResult >= 0) {
            lineIndex = searchResult;
        } else {
            // No exact match: binarySearch returns -(nextLineIndex + 1).
            // -searchResult - 1 decodes that index. Another -1 selects the preceding line (-searchResult
            // - 2).
            // Example: lineStarts [0, 10, 20], offset 14 -> searchResult = -(2 + 1) = -3.
            // nextLineIndex = -(-3) - 1 = 2
            int nextLineIndex = -searchResult - 1;
            // lineIndex = 2 - 1 = 1 -> start offset 10.
            lineIndex = nextLineIndex - 1;
        }
        int line = lineIndex + 1;
        // Subtract the line start to get the local offset, then count columns from 1: 14 - 10 + 1 = 5.
        int column = offset - lineStarts[lineIndex] + 1;
        return new SourcePosition(line, column);
    }
}
