package org.unibl.etf.securestorage.backend.controllers.dto;

import java.time.Instant;
import java.util.UUID;

public record FileResponse(
        UUID id,
        UUID parentId,
        boolean folder,
        String encryptedName,
        String nameIv,
        String encryptedFileKey,
        String fileKeyIv,
        String contentIv,
        Long fileSize,
        String extension,
        String fileType,
        Instant createdAt
) {}
