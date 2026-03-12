package org.unibl.etf.securestorage.backend.controllers.dto;

import jakarta.validation.constraints.NotBlank;

public record SetRecoveryKeyRequest(
        @NotBlank String recoveryEncryptedMasterKey,
        @NotBlank String recoveryIv
) {}
