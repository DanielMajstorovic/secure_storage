package org.unibl.etf.securestorage.backend.controllers.dto;

import jakarta.validation.constraints.NotBlank;

public record ChangePasswordRequest(
        @NotBlank String oldDak,
        @NotBlank String encryptedMasterKey,
        @NotBlank String iv,
        @NotBlank String salt,
        @NotBlank String hak
) {}
