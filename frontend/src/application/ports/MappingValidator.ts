import type { MappingValidationResult } from "../model/MappingValidationResult";
import type { VmHackMapping } from "../model/VmHackMapping";

export interface MappingValidator {
  validate(mapping: VmHackMapping, signal: AbortSignal): Promise<MappingValidationResult>;
}
