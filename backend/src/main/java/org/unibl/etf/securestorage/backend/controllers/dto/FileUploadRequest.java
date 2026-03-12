package org.unibl.etf.securestorage.backend.controllers.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

import java.util.List;
import java.util.UUID;

public record FileUploadRequest(
        @NotBlank String encryptedName,
        @NotBlank String nameIv,
        @NotBlank String encryptedFileKey,
        @NotBlank String fileKeyIv,
        @NotBlank String contentIv,
        @NotNull Long fileSize,
        String extension,
        String fileType,
        UUID parentId,
        List<String> searchTokenHashes
) {}
