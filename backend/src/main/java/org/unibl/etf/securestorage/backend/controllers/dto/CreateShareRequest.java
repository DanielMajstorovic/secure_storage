package org.unibl.etf.securestorage.backend.controllers.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;

import java.util.List;
import java.util.UUID;

public record CreateShareRequest(
        @NotEmpty List<ShareItemRequest> items,
        String expiresIn,
        String passwordHash,
        String passwordSalt,
        String encryptedShareKey,
        String shareKeyIv,
        String ownerEncryptedShareKey,
        String ownerShareKeyIv,
        String encryptedShareName,
        String shareNameIv
) {
    public record ShareItemRequest(
            @NotNull UUID fileId,
            @NotBlank String encryptedFileKey,
            @NotBlank String fileKeyIv
    ) {}
}
