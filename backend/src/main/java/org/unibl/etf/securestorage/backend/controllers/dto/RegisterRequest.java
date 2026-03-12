package org.unibl.etf.securestorage.backend.controllers.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;

public record RegisterRequest(
        @NotBlank @Email String email,
        @NotBlank String encryptedMasterKey,
        @NotBlank String iv,
        @NotBlank String salt,
        @NotBlank String hak
) {}
