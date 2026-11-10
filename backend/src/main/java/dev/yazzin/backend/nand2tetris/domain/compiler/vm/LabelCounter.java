package dev.yazzin.backend.nand2tetris.domain.compiler.vm;

/** Shares label numbering across subroutines and modules of one compilation. */
final class LabelCounter {
    private int nextIndex;

    /** Reserves an index before nested statements can request their own labels. */
    int takeNextIndex() {
        return nextIndex++;
    }
}
