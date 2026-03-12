package org.unibl.etf.securestorage.backend.controllers.dto;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

public record PublicShareResponse(
        String token,
        boolean passwordProtected,
        String passwordSalt,
        Instant expiresAt,
        String encryptedShareName,
        String shareNameIv,
        List<PublicShareItemResponse> items
) {
    public record PublicShareItemResponse(
            UUID itemId,
            String encryptedName,
            String nameIv,
            String encryptedFileKey,
            String fileKeyIv,
            String contentIv,
            Long fileSize,
            String extension,
            String fileType,
            boolean folder
    ) {}
}
