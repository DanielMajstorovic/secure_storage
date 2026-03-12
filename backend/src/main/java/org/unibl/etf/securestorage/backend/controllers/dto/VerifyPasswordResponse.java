package org.unibl.etf.securestorage.backend.controllers.dto;

import java.util.List;

public record VerifyPasswordResponse(
        String encryptedShareKey,
        String shareKeyIv,
        String encryptedShareName,
        String shareNameIv,
        List<PublicShareResponse.PublicShareItemResponse> items
) {}
