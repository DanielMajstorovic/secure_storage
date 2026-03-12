package org.unibl.etf.securestorage.backend.controllers.dto;

import jakarta.validation.constraints.NotBlank;

public record VerifyPasswordRequest(
        @NotBlank String passwordHash
) {}
