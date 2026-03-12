package org.unibl.etf.securestorage.backend.controllers.dto;

import java.util.List;

public record FilePageResponse(
        List<FileResponse> content,
        int page,
        int size,
        long totalElements,
        int totalPages
) {}
