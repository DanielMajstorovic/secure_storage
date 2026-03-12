package org.unibl.etf.securestorage.backend.controllers.dto;

import jakarta.validation.constraints.NotEmpty;

import java.util.List;

public record SearchRequest(
        @NotEmpty List<String> tokenHashes
) {}
