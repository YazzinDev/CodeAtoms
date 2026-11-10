package dev.yazzin.backend.nand2tetris.domain.model.vm;

import lombok.NonNull;

/** Keeps a module's identity and typed instructions together with its rendered VM text. */
public record RenderedVmModule(
        @NonNull VmModule module, @NonNull String text) {}
