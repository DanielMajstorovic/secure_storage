package org.unibl.etf.securestorage.backend.controllers.dto;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

public record ShareLinkResponse(
        UUID id,
        String token,
        Instant expiresAt,
        boolean passwordProtected,
        long viewCount,
        boolean active,
        Instant createdAt,
        String ownerEncryptedShareKey,
        String ownerShareKeyIv,
        String encryptedShareName,
        String shareNameIv,
        List<ShareItemResponse> items
) {
    public record ShareItemResponse(
            UUID itemId,
            UUID fileId,
            String encryptedName,
            String nameIv,
            String encryptedFileKey,
            String fileKeyIv,
            Long fileSize,
            String extension,
            String fileType,
            boolean folder
    ) {}
}
