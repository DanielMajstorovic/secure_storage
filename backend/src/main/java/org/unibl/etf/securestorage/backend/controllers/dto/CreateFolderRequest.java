package org.unibl.etf.securestorage.backend.controllers.dto;

import jakarta.validation.constraints.NotBlank;

import java.util.List;
import java.util.UUID;

public record CreateFolderRequest(
        @NotBlank String encryptedName,
        @NotBlank String nameIv,
        String encryptedFileKey,
        String fileKeyIv,
        UUID parentId,
        List<String> searchTokenHashes
) {}
