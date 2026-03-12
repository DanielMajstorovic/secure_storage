package org.unibl.etf.securestorage.backend.controllers.dto;

public record PresignedUrlResponse(
        String url,
        String storageKey
) {}
