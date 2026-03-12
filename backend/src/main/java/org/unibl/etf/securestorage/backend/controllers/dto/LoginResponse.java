package org.unibl.etf.securestorage.backend.controllers.dto;

public record LoginResponse(
        String encryptedMasterKey,
        String iv,
        String salt
) {}
