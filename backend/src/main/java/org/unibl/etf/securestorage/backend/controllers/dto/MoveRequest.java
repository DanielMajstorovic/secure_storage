package org.unibl.etf.securestorage.backend.controllers.dto;

import jakarta.validation.constraints.NotEmpty;

import java.util.List;
import java.util.UUID;

public record MoveRequest(
        @NotEmpty List<UUID> ids,
        UUID targetParentId
) {}
