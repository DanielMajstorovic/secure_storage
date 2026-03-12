package org.unibl.etf.securestorage.backend.controllers.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;

public record ResetWithRecoveryRequest(
        @NotBlank @Email String email,
        @NotBlank String code,
        @NotBlank String encryptedMasterKey,
        @NotBlank String iv,
        @NotBlank String salt,
        @NotBlank String hak,
        @NotBlank String recoveryEncryptedMasterKey,
        @NotBlank String recoveryIv
) {}
