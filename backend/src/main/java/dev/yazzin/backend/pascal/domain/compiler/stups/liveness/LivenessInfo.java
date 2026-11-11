package dev.yazzin.backend.pascal.domain.compiler.stups.liveness;

import java.util.HashSet;
import java.util.Set;

public class LivenessInfo {
    public Set<String> use = new HashSet<>();
    public Set<String> def = new HashSet<>();

    public LivenessInfo() {}

    public LivenessInfo(Set<String> use, Set<String> def) {
        if (use != null) this.use.addAll(use);
        if (def != null) this.def.addAll(def);
    }

    public LivenessInfo combine(LivenessInfo other) {
        if (other == null) return this;
        use.addAll(other.use);
        def.addAll(other.def);
        return this;
    }
}
